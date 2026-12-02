import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('remote_release', Path(__file__).with_name('remote_release.py'))
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)
SHA = 'a' * 40


class FakeHost:
    def __init__(self):
        self.calls = []
        self.images = {'web': 'old-web:1', 'local-service': 'old-api:1',
                       'automation-runner': 'old-api:1'}
        self.fail_up = False

    def __call__(self, args, cwd):
        self.calls.append(args)
        if 'ps' in args:
            return args[-1]
        if '--format={{.Config.Image}}' in args:
            return 'mutable-tag:changed'
        if '--format={{.Image}}' in args:
            return self.images[args[-1]]
        if '--format={{.State.Running}}' in args:
            return 'true'
        if any('org.opencontainers.image.revision' in arg for arg in args):
            return SHA
        if '--format={{json .RepoDigests}}' in args:
            return json.dumps([args[-1].rsplit(':', 1)[0] + '@sha256:' + 'b' * 64])
        if 'up' in args:
            if self.fail_up:
                self.fail_up = False
                raise RuntimeError('Container unhealthy')
            self.images = {s: v['image'] for s, v in json.loads(
                (cwd / '.jenkins-release/active.compose.json').read_text())['services'].items()}
        return ''


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.root = Path(self.directory.name)
        self.host = FakeHost()
        self.runner = release.Release(self.root, self.host, lambda: None)
        self.backups = []
        self.runner.database_backup = self.backups.append

    def tearDown(self):
        self.directory.cleanup()

    def test_web_publish_preserves_backend_and_pins_digest(self):
        result = self.runner.run('deploy', 'web', 'ci-test', SHA)
        self.assertEqual(result['images']['local-service'], 'old-api:1')
        self.assertIn('@sha256:', result['images']['web'])
        self.assertEqual(self.backups, [])
        up = next(args for args in self.host.calls if 'up' in args)
        self.assertEqual(up[-1], 'web')
        self.assertNotIn('postgres', up)

    def test_backend_updates_runner_and_backs_up_before_up(self):
        result = self.runner.run('deploy', 'backend', 'ci-test', SHA)
        self.assertEqual(result['images']['local-service'], result['images']['automation-runner'])
        self.assertEqual(result['images']['web'], 'old-web:1')
        self.assertEqual(len(self.backups), 1)
        self.assertEqual(sum('pull' in args for args in self.host.calls), 1)

    def test_unhealthy_container_restores_previous_runtime_images(self):
        self.host.fail_up = True
        with self.assertRaisesRegex(RuntimeError, 'unhealthy'):
            self.runner.run('deploy', 'web', 'ci-test', SHA)
        self.assertEqual(self.host.images['web'], 'old-web:1')
        self.assertFalse(self.runner.previous.exists())

    def test_failed_public_http_check_rolls_back(self):
        checks = iter([False, True])
        def probe():
            if not next(checks):
                raise RuntimeError('HTTP verification failed')
        self.runner.probe = probe
        with self.assertRaisesRegex(RuntimeError, 'HTTP verification'):
            self.runner.run('deploy', 'web', 'ci-test', SHA)
        self.assertEqual(self.host.images['web'], 'old-web:1')

    def test_database_backup_failure_does_not_replace_running_apps(self):
        def fail(_):
            raise RuntimeError('backup failed')
        self.runner.database_backup = fail
        with self.assertRaisesRegex(RuntimeError, 'backup failed'):
            self.runner.run('deploy', 'backend', 'ci-test', SHA)
        self.assertFalse(any('up' in args for args in self.host.calls))
        self.assertFalse(self.runner.override.exists())

    def test_wrong_registry_revision_rejected_before_deploy(self):
        original = self.runner.execute
        def wrong(args, cwd):
            if any('org.opencontainers.image.revision' in arg for arg in args):
                return 'c' * 40
            return original(args, cwd)
        self.runner.execute = wrong
        with self.assertRaisesRegex(RuntimeError, 'revision'):
            self.runner.run('deploy', 'web', 'ci-test', SHA)
        self.assertFalse(any('up' in args for args in self.host.calls))

    def test_rollback_preserves_unselected_services(self):
        release.write_json(self.runner.previous, {'images': {
            'web': 'previous-web:0', 'local-service': 'previous-api:0',
            'automation-runner': 'previous-api:0'}})
        result = self.runner.run('rollback', 'web', 'ci-unused', SHA)
        self.assertEqual(result['images']['web'], 'previous-web:0')
        self.assertEqual(result['images']['local-service'], 'old-api:1')
        self.assertFalse(any('pull' in args for args in self.host.calls))

    def test_bad_parameters_rejected_without_docker_calls(self):
        for component, tag, sha in [('postgres', 'ci-test', SHA),
                                   ('web', 'bad;command', SHA),
                                   ('web', 'ci-test', 'main')]:
            with self.assertRaises(ValueError):
                self.runner.run('deploy', component, tag, sha)
        self.assertEqual(self.host.calls, [])


if __name__ == '__main__':
    unittest.main()
