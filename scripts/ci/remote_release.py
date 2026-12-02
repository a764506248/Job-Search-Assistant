#!/usr/bin/env python3
"""Runs over SSH on the deployment host. Standard library only; never restores DBs."""
import fcntl
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request

ROOT = Path('/opt/job-search-assistant')
BASE = 'ghcr.io/a764506248/job-search-assistant'
SERVICES = ('web', 'local-service', 'automation-runner')


def selected(component):
    return {'web': ['web'], 'backend': ['local-service', 'automation-runner'],
            'all': list(SERVICES)}[component]


def command(args, cwd):
    # Commands can contain database connection environment references, never log
    # expanded secrets or print compose config to Jenkins.
    result = subprocess.run(args, cwd=cwd, check=True, text=True,
                            stdout=subprocess.PIPE, stderr=sys.stderr,
                            stdin=subprocess.DEVNULL)
    return result.stdout.strip()


def write_json(path, value):
    temporary = path.with_suffix('.tmp')
    temporary.write_text(json.dumps(value, indent=2) + '\n')
    temporary.replace(path)


class Release:
    def __init__(self, root=ROOT, execute=command, probe=None):
        self.root, self.execute = root, execute
        self.state = root / '.jenkins-release'
        self.state.mkdir(mode=0o700, exist_ok=True)
        self.override = self.state / 'active.compose.json'
        self.previous = self.state / 'previous.json'
        self.probe = probe or self.http_checks

    def docker(self, *args):
        return self.execute(['docker', *args], self.root)

    def compose(self, *args, override=True):
        argv = ['compose', '--project-name', 'job-search-assistant',
                '-f', 'docker-compose.server.yml']
        if (self.root / 'docker-compose.server.https.yml').exists():
            argv += ['-f', 'docker-compose.server.https.yml']
        if override and self.override.exists():
            argv += ['-f', str(self.override)]
        return self.docker(*argv, *args)

    def current(self):
        images = {}
        for service in SERVICES:
            cid = self.compose('ps', '-q', service)
            if not cid or '\n' in cid:
                raise RuntimeError(f'Expected one running {service} container')
            # The original tag may have been overwritten since this container
            # started. Its actual local image ID is the rollback reference.
            images[service] = self.docker('inspect', '--format={{.Image}}', cid)
        return images

    def activate(self, images):
        write_json(self.override, {'services': {s: {'image': images[s]} for s in SERVICES}})

    def up(self, services):
        self.compose('config', '--quiet')
        self.compose('up', '-d', '--no-deps', '--no-build', '--pull', 'never',
                     '--wait', '--wait-timeout', '120', *services)
        # The runner has no Docker HEALTHCHECK; at least ensure it stays running.
        for service in services:
            cid = self.compose('ps', '-q', service)
            state = self.docker('inspect', '--format={{.State.Running}}', cid)
            if state != 'true':
                raise RuntimeError(f'{service} stopped after deployment')

    def database_backup(self, directory):
        directory.mkdir(mode=0o700, exist_ok=True)
        path = directory / 'postgres.dump'
        argv = ['docker', 'compose', '--project-name', 'job-search-assistant',
                '-f', 'docker-compose.server.yml', 'exec', '-T', 'postgres',
                'sh', '-c', 'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc']
        with path.open('wb') as stream:
            subprocess.run(argv, cwd=self.root, stdout=stream, check=True,
                           stdin=subprocess.DEVNULL)
        path.chmod(0o600)
        if path.stat().st_size == 0:
            raise RuntimeError('Empty database backup')
        # Verify archive format with the exact pg_restore version from postgres.
        with path.open('rb') as stream:
            subprocess.run(['docker', 'compose', '--project-name', 'job-search-assistant',
                            '-f', 'docker-compose.server.yml', 'exec', '-T', 'postgres',
                            'pg_restore', '--list'], cwd=self.root, stdin=stream,
                           stdout=subprocess.DEVNULL, check=True)

    @staticmethod
    def http_checks():
        for path, expected in [('/', 200), ('/v1/health', 200), ('/v1/profile', 401),
                               ('/docs', 404), ('/redoc', 404), ('/openapi.json', 404)]:
            try:
                with urllib.request.urlopen('https://jsazhushou.cn' + path,
                                            timeout=20) as response:
                    status = response.status
            except urllib.error.HTTPError as error:
                status = error.code
            if status != expected:
                raise RuntimeError(f'HTTP verification failed: {path} {status}')

    def run(self, action, component, tag, revision):
        if action not in ('deploy', 'rollback') or component not in ('all', 'web', 'backend'):
            raise ValueError('Invalid release operation')
        if not re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}', tag):
            raise ValueError('Invalid image tag')
        if not re.fullmatch(r'[a-f0-9]{40}', revision):
            raise ValueError('Invalid git revision')
        affected = selected(component)
        before = self.current()
        desired = dict(before)
        release_id = f'{time.time_ns()}-{action}-{component}'
        archive = self.state / 'history' / release_id
        archive.mkdir(parents=True, mode=0o700)
        write_json(archive / 'before.json', {'images': before})
        if action == 'rollback':
            prior = json.loads(self.previous.read_text())['images']
            for service in affected:
                desired[service] = prior[service]
                # A prior deployment may have used a server-local hotfix image.
                self.docker('image', 'inspect', desired[service])
        else:
            for service in affected:
                name = 'web' if service == 'web' else 'local-service'
                image = f'{BASE}-{name}:{tag}'
                desired[service] = image
            for image in set(desired[s] for s in affected):
                self.docker('pull', image)
                image_revision = self.docker('image', 'inspect',
                    '--format={{index .Config.Labels "org.opencontainers.image.revision"}}', image)
                if image_revision != revision:
                    raise RuntimeError('Registry image revision does not match selected branch build')
                digests = json.loads(self.docker('image', 'inspect', '--format={{json .RepoDigests}}', image))
                pinned = next((d for d in digests or [] if d.startswith(image.rsplit(':', 1)[0] + '@sha256:')), None)
                if not pinned:
                    raise RuntimeError('Missing immutable registry digest')
                for service in affected:
                    if desired[service] == image:
                        desired[service] = pinned
        if component in ('backend', 'all'):
            # Schema migrations may run during startup; preserve a recovery copy.
            # Application rollback never automatically restores this database.
            self.database_backup(archive)
        try:
            self.activate(desired)
            self.up(affected)
            self.probe()
        except Exception:
            self.activate(before)
            try:
                self.up(affected)
                self.probe()
            except Exception as rollback_error:
                write_json(archive / 'result.json', {'status': 'rollback-failed',
                           'error': str(rollback_error), 'images': before})
                raise RuntimeError(f'Automatic rollback failed; inspect {archive}') from rollback_error
            write_json(archive / 'result.json', {'status': 'failed-rolled-back', 'images': before})
            raise
        result = {'status': 'success', 'action': action, 'component': component,
                  'revision': revision if action == 'deploy' else None,
                  'tag': tag if action == 'deploy' else None, 'images': desired,
                  'previousImages': before, 'releaseId': release_id}
        write_json(self.previous, {'images': before})
        write_json(archive / 'result.json', result)
        return result


if __name__ == '__main__':
    os.umask(0o077)
    release = Release()
    with (release.state / 'release.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        result = release.run(*sys.argv[1:])
    print(json.dumps(result))
