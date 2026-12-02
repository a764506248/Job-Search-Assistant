ARG DOCKER_HUB_PREFIX=docker.io
FROM ${DOCKER_HUB_PREFIX}/jenkins/jenkins:lts-jdk21
COPY plugins.txt /usr/share/jenkins/ref/plugins.txt
ARG JENKINS_UC_DOWNLOAD_URL=https://mirrors.huaweicloud.com/jenkins/plugins
RUN --mount=type=secret,id=jenkins-java-options,env=JAVA_TOOL_OPTIONS \
    jenkins-plugin-cli --verbose --plugin-file /usr/share/jenkins/ref/plugins.txt
