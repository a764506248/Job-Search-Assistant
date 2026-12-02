pipeline {
  agent { label 'jsa-builder' }
  options {
    skipDefaultCheckout(true)
    disableConcurrentBuilds()
    timestamps()
    timeout(time: 90, unit: 'MINUTES')
    buildDiscarder(logRotator(numToKeepStr: '30', artifactNumToKeepStr: '10'))
  }
  parameters {
    gitParameter(name: 'BRANCH', type: 'PT_BRANCH', branchFilter: 'origin/(.*)',
      defaultValue: 'main', selectedValue: 'DEFAULT', sortMode: 'ASCENDING_SMART',
      quickFilterEnabled: true, useRepository: 'https://github.com/a764506248/Job-Search-Assistant.git',
      description: '选择要发布的 GitHub 分支，无需选择 Commit')
    choice(name: 'COMPONENT', choices: ['all', 'web', 'backend'], description: '全部 / 仅前端 / 仅后端（含执行器）')
    choice(name: 'ACTION', choices: ['check', 'deploy', 'rollback'], description: '仅验证 / 发布线上 / 回滚上一次成功版本')
  }
  environment {
    REPOSITORY = 'https://github.com/a764506248/Job-Search-Assistant.git'
    IMAGE_BASE = 'ghcr.io/a764506248/job-search-assistant'
    DEPLOY_HOST = '118.89.134.100'
    DEPLOY_PORT = '22'
    DEPLOY_DIR = '/opt/job-search-assistant'
    PUBLIC_URL = 'https://jsazhushou.cn'
  }
  stages {
    stage('准备任务') {
      steps {
        deleteDir()
        sh 'mkdir -p artifacts'
        script {
          env.RELEASE_ACTION = params.ACTION ?: 'check'
          env.RELEASE_COMPONENT = params.COMPONENT ?: 'all'
          env.RELEASE_BRANCH = params.BRANCH ?: 'main'
          if (!(env.RELEASE_ACTION in ['check', 'deploy', 'rollback'])) error('未知发布操作')
          if (!(env.RELEASE_COMPONENT in ['all', 'web', 'backend'])) error('未知发布范围')
          env.REVISION = '0000000000000000000000000000000000000000'
          env.RELEASE_TAG = "rollback-${env.BUILD_NUMBER}"
          currentBuild.description = "${env.RELEASE_COMPONENT} · ${env.RELEASE_ACTION}"
        }
      }
    }
    stage('发布前检查') {
      when { expression { env.RELEASE_ACTION == 'deploy' } }
      steps {
        withCredentials([
          usernamePassword(credentialsId: 'jsa-ghcr-push', usernameVariable: 'REGISTRY_USER', passwordVariable: 'REGISTRY_TOKEN'),
          sshUserPrivateKey(credentialsId: 'jsa-production-ssh', keyFileVariable: 'DEPLOY_KEY', usernameVariable: 'DEPLOY_USER'),
          file(credentialsId: 'jsa-production-known-hosts', variable: 'DEPLOY_KNOWN_HOSTS')
        ]) {
          sh '''set +x
test -n "$REGISTRY_USER" && test -n "$REGISTRY_TOKEN"
test -s "$DEPLOY_KEY" && test -s "$DEPLOY_KNOWN_HOSTS"
'''
        }
      }
    }
    stage('拉取所选分支') {
      when { expression { env.RELEASE_ACTION != 'rollback' } }
      steps {
        dir('source') {
          checkout scmGit(branches: [[name: "refs/heads/${env.RELEASE_BRANCH}"]],
            userRemoteConfigs: [[url: env.REPOSITORY,
              refspec: "+refs/heads/${env.RELEASE_BRANCH}:refs/remotes/origin/${env.RELEASE_BRANCH}"]],
            extensions: [cloneOption(noTags: true, shallow: true, depth: 1, honorRefspec: true)])
          script {
            env.REVISION = sh(script: 'git rev-parse HEAD', returnStdout: true).trim()
            def stamp = sh(script: 'date -u +%Y%m%d%H%M%S', returnStdout: true).trim()
            env.RELEASE_TAG = "ci-${env.REVISION.take(12)}-${stamp}-${env.BUILD_NUMBER}"
            currentBuild.description = "${env.RELEASE_BRANCH} · ${env.RELEASE_COMPONENT} · ${env.RELEASE_ACTION} · ${env.REVISION.take(12)}"
          }
        }
      }
    }
    stage('检查与测试') {
      when { expression { env.RELEASE_ACTION != 'rollback' } }
      steps { sh 'sh /opt/jsa-ci/scripts/check.sh "$RELEASE_COMPONENT"' }
    }
    stage('构建镜像') {
      when { expression { env.RELEASE_ACTION != 'rollback' } }
      steps { sh 'sh /opt/jsa-ci/scripts/build.sh "$RELEASE_COMPONENT"' }
    }
    stage('推送镜像') {
      when { expression { env.RELEASE_ACTION == 'deploy' } }
      steps {
        withCredentials([usernamePassword(credentialsId: 'jsa-ghcr-push', usernameVariable: 'REGISTRY_USER', passwordVariable: 'REGISTRY_TOKEN')]) {
          sh 'sh /opt/jsa-ci/scripts/push.sh "$RELEASE_COMPONENT"'
        }
      }
    }
    stage('部署与健康检查') {
      when { expression { env.RELEASE_ACTION != 'check' } }
      steps {
        withCredentials([
          sshUserPrivateKey(credentialsId: 'jsa-production-ssh', keyFileVariable: 'DEPLOY_KEY', usernameVariable: 'DEPLOY_USER'),
          file(credentialsId: 'jsa-production-known-hosts', variable: 'DEPLOY_KNOWN_HOSTS')
        ]) {
          sh 'sh /opt/jsa-ci/scripts/deploy.sh "$RELEASE_ACTION" "$RELEASE_COMPONENT"'
        }
      }
    }
  }
  post {
    always {
      archiveArtifacts(artifacts: 'artifacts/**', allowEmptyArchive: true)
      junit(testResults: 'artifacts/pytest.xml', allowEmptyResults: true)
    }
  }
}
