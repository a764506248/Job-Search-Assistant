#!/bin/sh
set -eu
case "$1" in all|web|backend) ;; *) exit 2;; esac
export DOCKER_CONFIG
DOCKER_CONFIG=$(mktemp -d)
trap 'rm -rf "$DOCKER_CONFIG"' EXIT HUP INT TERM
printf '%s' "$REGISTRY_TOKEN" | docker login ghcr.io --username "$REGISTRY_USER" --password-stdin
if [ "$1" = all ] || [ "$1" = web ]; then docker push "$IMAGE_BASE-web:$RELEASE_TAG"; fi
if [ "$1" = all ] || [ "$1" = backend ]; then docker push "$IMAGE_BASE-local-service:$RELEASE_TAG"; fi
