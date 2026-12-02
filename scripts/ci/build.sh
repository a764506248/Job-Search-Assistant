#!/bin/sh
set -eu
case "$1" in all|web|backend) ;; *) exit 2;; esac
prefix=${DOCKER_HUB_PREFIX:-docker.io}
case "$prefix" in *[!a-zA-Z0-9./:_-]*|'') exit 2;; esac
printf '[registry."docker.io"]\n  mirrors = ["%s"]\n' "$prefix" > artifacts/buildkitd.toml
docker buildx inspect jsa-builder >/dev/null 2>&1 || docker buildx create \
  --name jsa-builder --driver docker-container \
  --driver-opt "image=$prefix/moby/buildkit:buildx-stable-1" \
  --buildkitd-config artifacts/buildkitd.toml
if [ "$1" = all ] || [ "$1" = web ]; then
  # The native build stage avoids emulated Node/npm on Apple Silicon, even
  # when building an older branch whose Dockerfile predates BUILDPLATFORM.
  sed 's/^FROM node:22-alpine AS build$/FROM --platform=$BUILDPLATFORM node:22-alpine AS build/' source/apps/web/Dockerfile > artifacts/web.Dockerfile
  docker buildx build --builder jsa-builder --platform linux/amd64 --load \
    -f artifacts/web.Dockerfile --build-arg "VITE_APP_VERSION=$RELEASE_TAG" \
    --label "org.opencontainers.image.revision=$REVISION" \
    -t "$IMAGE_BASE-web:$RELEASE_TAG" source
fi
if [ "$1" = all ] || [ "$1" = backend ]; then
  docker buildx build --builder jsa-builder --platform linux/amd64 --load \
    --build-arg "JSA_APP_VERSION=$RELEASE_TAG" --label "org.opencontainers.image.revision=$REVISION" \
    -t "$IMAGE_BASE-local-service:$RELEASE_TAG" source/apps/local-service
fi
printf '{"revision":"%s","tag":"%s","component":"%s"}\n' "$REVISION" "$RELEASE_TAG" "$1" > artifacts/build.json
