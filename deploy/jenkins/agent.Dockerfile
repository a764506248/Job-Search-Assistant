ARG DOCKER_HUB_PREFIX=docker.io
FROM ${DOCKER_HUB_PREFIX}/library/docker:29-cli AS dockercli
FROM ${DOCKER_HUB_PREFIX}/jenkins/ssh-agent:jdk21
USER root
COPY --from=dockercli /usr/local/bin/docker /usr/local/bin/docker
COPY --from=dockercli /usr/local/libexec/docker/cli-plugins /usr/local/libexec/docker/cli-plugins
RUN mkdir -p /home/jenkins/agent && chown jenkins:jenkins /home/jenkins/agent
