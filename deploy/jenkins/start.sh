#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
mkdir -p .runtime/secrets
printf '%s' "${JENKINS_JAVA_OPTIONS:-}" > .runtime/jenkins-java-options
if [ ! -f .runtime/secrets/admin-password ]; then
  openssl rand -hex 24 > .runtime/secrets/admin-password
fi
if [ ! -f .runtime/secrets/agent-key ]; then
  ssh-keygen -q -t ed25519 -N '' -C jsa-jenkins-local-agent -f .runtime/secrets/agent-key
fi
printf 'JENKINS_AGENT_SSH_PUBKEY=%s\n' "$(cat .runtime/secrets/agent-key.pub)" > .runtime/compose.env
case "${DOCKER_HUB_PREFIX:-dockerproxy.net}" in *[!a-zA-Z0-9./:_-]*|'') echo 'Invalid Docker image prefix' >&2; exit 2;; esac
printf 'DOCKER_HUB_PREFIX=%s\n' "${DOCKER_HUB_PREFIX:-dockerproxy.net}" >> .runtime/compose.env
case "${DOCKER_HUB_MIRROR:-https://dockerproxy.net}" in https://*) ;; *) echo 'Docker mirror must use HTTPS' >&2; exit 2;; esac
printf 'DOCKER_HUB_MIRROR=%s\n' "${DOCKER_HUB_MIRROR:-https://dockerproxy.net}" >> .runtime/compose.env
docker compose --env-file .runtime/compose.env build
docker compose --env-file .runtime/compose.env up -d docker workspace-init agent
# Capture the host key through Docker's local control channel, not unauthenticated SSH.
attempt=0
until docker compose --env-file .runtime/compose.env exec -T agent \
    sh -c 'cat /etc/ssh/ssh_host_ed25519_key.pub' > .runtime/secrets/agent-host-key.next 2>/dev/null; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 60 ]; then echo 'Agent did not start' >&2; exit 1; fi
  sleep 2
done
mv .runtime/secrets/agent-host-key.next .runtime/secrets/agent-host-key
# Jenkins runs as uid 1000 in the container; these are only local bootstrap secrets.
# Keep the parent directory private on the host while allowing container reads.
chmod 755 .runtime/secrets
chmod 644 .runtime/secrets/admin-password .runtime/secrets/agent-key .runtime/secrets/agent-host-key
docker compose --env-file .runtime/compose.env up -d --force-recreate controller
printf 'Jenkins: http://127.0.0.1:18080/\nUser: admin\nPassword file: %s/.runtime/secrets/admin-password\n' "$PWD"
