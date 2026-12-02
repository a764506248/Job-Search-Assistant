#!/bin/sh
set -eu
case "$1" in deploy|rollback) ;; *) exit 2;; esac
case "$2" in all|web|backend) ;; *) exit 2;; esac
# No arbitrary shell fragments are interpolated into the remote command.
case "$DEPLOY_DIR" in /opt/job-search-assistant) ;; *) echo 'Unexpected deploy directory' >&2; exit 2;; esac
case "$DEPLOY_HOST" in *[!a-zA-Z0-9.-]*|'') exit 2;; esac
case "$DEPLOY_PORT" in *[!0-9]*|'') exit 2;; esac
case "$DEPLOY_USER" in *[!a-zA-Z0-9_-]*|'') exit 2;; esac
case "$RELEASE_TAG" in *[!a-zA-Z0-9_.-]*|'') exit 2;; esac
case "$REVISION" in *[!a-f0-9]*|'') exit 2;; esac
ssh -i "$DEPLOY_KEY" -o BatchMode=yes -o StrictHostKeyChecking=yes \
  -o "UserKnownHostsFile=$DEPLOY_KNOWN_HOSTS" -o ConnectTimeout=15 \
  -p "$DEPLOY_PORT" "$DEPLOY_USER@$DEPLOY_HOST" \
  "python3 - '$1' '$2' '$RELEASE_TAG' '$REVISION'" \
  < /opt/jsa-ci/scripts/remote_release.py > artifacts/deployment.json
