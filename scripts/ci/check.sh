#!/bin/sh
set -eu
prefix=${DOCKER_HUB_PREFIX:-docker.io}
cache=/home/jenkins/agent/.jsa-cache
mkdir -p "$cache/npm" "$cache/pip"
case "$1" in all|web|backend) ;; *) exit 2;; esac
if [ "$1" = all ] || [ "$1" = web ]; then
  docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -e NPM_CONFIG_CACHE=/cache \
    -v "$cache/npm:/cache" \
    -v "$PWD/source:/workspace" -w /workspace "$prefix/library/node:22-bookworm-slim" \
    sh -ec 'npm ci --workspace @job-search-assistant/web --include-workspace-root; npm run build:web'
fi
if [ "$1" = all ] || [ "$1" = backend ]; then
  docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -e JSA_ENV=local -e PIP_CACHE_DIR=/cache \
    -v "$cache/pip:/cache" \
    -v "$PWD/source:/workspace" -v "$PWD/artifacts:/artifacts" \
    -w /workspace/apps/local-service "$prefix/library/python:3.12-slim" \
    sh -ec 'python -m venv /tmp/test-env; /tmp/test-env/bin/pip install -e . "pytest>=8.4,<9" "httpx>=0.28,<1" "ruff>=0.12,<1"; /tmp/test-env/bin/ruff check src tests; /tmp/test-env/bin/pytest -q --junitxml=/artifacts/pytest.xml'
fi
