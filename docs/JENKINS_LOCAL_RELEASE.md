# 本地 Jenkins 发布

## 用户流程

选择 GitHub 分支 → 选择 `all` / `web` / `backend` → 选择“验证 / 发布 / 回滚” → 执行。

发布任务已由启动配置创建，显示名为“Job Search Assistant 发布”，入口为 `http://127.0.0.1:18080/job/job-search-assistant-release/`，无需再新建任务。点击“Build with Parameters”，选择 `BRANCH`、`COMPONENT`，将 `ACTION` 设为 `deploy` 后执行。默认 `check` 只检查和构建。发布所需凭据会在拉取、测试和构建之前检查，避免耗时构建完成后才发现缺少配置。

不需要用户输入 Commit 或镜像标签。任务开始时自动记录所选远程分支的具体提交，生成独立镜像版本。回滚从服务器的上一成功发布记录取镜像，不拉取 GitHub、不重新构建，分支选项在回滚时不使用。

## 本地需要什么

- 已启动的 Docker Desktop（支持 Compose、Buildx）。本机无需单独安装 Java、Node 或 Python 来运行 Jenkins；它们在容器中。
- 能访问 Docker Hub、Jenkins 更新中心、GitHub、GHCR、npm 和 PyPI 的网络。
- 首次准备建议给 Docker 预留约 4 GiB 内存和 15 GiB 磁盘作为起点；实际占用取决于镜像和缓存。Mac 休眠或 Docker 停止时不能执行任务，已经在线的网站不受影响。
- 本机只绑定 `127.0.0.1:18080`，不用公网端口或 Webhook。任务手动触发。

## 启动

在仓库根目录运行：

```sh
sh deploy/jenkins/start.sh
```

脚本生成独立的本地管理员密码和仅供本地构建节点使用的 SSH 密钥，存放在被 Git 忽略的 `deploy/jenkins/.runtime/`。这些数据不进入应用镜像或 Git。首次凭据：用户名 `admin`，密码读取脚本输出的 `admin-password` 文件。不要把密码或生产私钥发到聊天中。

访问 `http://127.0.0.1:18080/`。重新运行 start.sh 会重建控制器容器以加载最新配置，但保留 Jenkins 数据卷。它会中断正在运行的 Jenkins 任务，请在空闲时执行。不要使用 `down -v` 清空数据卷。

控制器只读挂载本工作区的流水线与启动配置；运行期间请保留这个工作区，迁移安装位置时需在新位置重新运行启动脚本更新挂载路径。

首次镜像和插件下载可能需要时间。Docker Hub TLS/EOF 或超时时，先检查 Docker Desktop 的代理与网络；不能把 TLS 校验关闭或换成来源不明的镜像。

### 国内 Docker Hub 加速

启动脚本默认使用本机实测可用的 `dockerproxy.net`，为公共 Docker Hub 镜像添加同名域名前缀。控制器、构建节点、Docker 工具、测试容器和 BuildKit 均使用该配置；独立 DinD 守护进程也配置对应 mirror，不改动宿主机 Docker Desktop 设置，不重启其他项目容器。切换时核对控制器、SSH 节点、Docker CLI 三个镜像的索引摘要，与 Docker Hub 官方返回的摘要一致；Docker 拉取时还会校验内容摘要。实测中该源有短时高速、大文件后半段降速的情况，不保证长期速度或可用性。必要时可通过可用代理从官方仓库预先下载并导入镜像到本地，再构建 Jenkins；正式配置不依赖排障时的临时代理进程。Jenkins 插件、npm、PyPI 属于不同下载渠道，Docker 镜像加速不会自动解决它们的网络问题。

如需更换公共镜像前缀，可在启动时设置 `DOCKER_HUB_PREFIX`；同时设置 `DOCKER_HUB_MIRROR` 控制独立 DinD 的 HTTPS mirror URL。两个值会写入本次 Compose 环境文件。更换已有构建节点的 BuildKit mirror 时需要重新创建专用 builder，已有 builder 不会因为环境变量变化自动更新配置。DaoCloud 备用示例：

```sh
DOCKER_HUB_PREFIX=m.daocloud.io/docker.io DOCKER_HUB_MIRROR=https://docker.m.daocloud.io sh deploy/jenkins/start.sh
```

GHCR 仍是项目发布产物的正式仓库，生产凭据不会发送到公共 Docker Hub 加速源。加速服务可能有白名单和缓存延迟，具体可用性应以实际拉取目标镜像为准。

服务入口：[DockerProxy](https://dockerproxy.net/)，备用服务说明：[DaoCloud public-image-mirror](https://github.com/DaoCloud/public-image-mirror)。

插件更新中心或其重定向镜像不可达时，可用 `JENKINS_JAVA_OPTIONS` 给插件安装单独指定 Java HTTP/HTTPS 代理。例如本机代理端口为 7897 时：

```sh
JENKINS_JAVA_OPTIONS='-Dhttps.proxyHost=host.docker.internal -Dhttps.proxyPort=7897 -Dhttp.proxyHost=host.docker.internal -Dhttp.proxyPort=7897' sh deploy/jenkins/start.sh
```

此配置经 BuildKit 临时挂载传入安装步骤，不保存为镜像环境变量，不修改全局代理；代理地址变化也不会使已经成功完成的插件安装层失去缓存。

插件二进制默认从华为云 `https://mirrors.huaweicloud.com/jenkins/plugins` 下载，版本元数据仍来自 Jenkins 官方，并保留 SHA256 校验。可通过 `JENKINS_UC_DOWNLOAD_URL` 更换插件二进制源。需要让国内插件源直连、仅将官方元数据走代理时，可在上述 Java 选项后追加 `-Dhttp.nonProxyHosts=mirrors.huaweicloud.com|localhost|127.*`。

测试容器共用独立构建节点数据卷中的 npm/pip 下载缓存；应用 Dockerfile 将版本参数放在依赖安装之后，避免每次更换发布版本都重新安装全部依赖。选择旧分支时仍按旧分支自己的 Dockerfile 构建，缓存收益取决于该分支的实现。

## 发布界面

任务名称：`job-search-assistant-release`。

| 参数 | 选择 |
|---|---|
| BRANCH | 远程分支下拉，支持搜索，默认 main |
| COMPONENT | all：全部；web：仅前端；backend：后端服务和执行器 |
| ACTION | check：检查、测试与本地镜像构建；deploy：通过后推送、发布；rollback：恢复之前成功版本 |

首次没有 SCM 历史时，Git Parameter 的参数校验会拒绝尚未发现的分支。安装配置会自动排队一次默认 main 的 `check`（不推送、不部署），完成源码 checkout 后初始化远程分支选项。即使后续测试失败，已完成的 checkout 也会提供 SCM 信息。已有 SCM 记录或已有任务在运行/排队时，启动不会重复排队。首次 GitHub 拉取本身失败时，修复网络后重新运行启动脚本即可重试初始化。源码只浅拉取所选分支的最新提交，不拉取其他分支和标签。

Pipeline 定义和发布脚本通过只读挂载从本工作区加载；选择分支决定发布的应用源码，不会要求该分支已经包含 Jenkinsfile。因此可以发布旧分支。只有你信任的仓库分支应进入发布任务。更新流水线配置后，在 Jenkins 空闲时重新运行启动脚本加载。

任务启动参数在 `jenkins.yaml` 中声明，以保留重启后的分支和范围选择界面；`Jenkinsfile` 同时声明运行时参数。修改参数时需同步两处的名称、类型和默认值。

## 发布前要配置的凭据

在 Jenkins → Manage Jenkins → Credentials → System → Global 添加：

| ID | 类型 | 内容 |
|---|---|---|
| jsa-ghcr-push | Username with password | 用户名为 GitHub 用户，密码为可向项目 GHCR 包写入的 Token |
| jsa-production-ssh | SSH Username with private key | 部署用户与专用私钥；当前服务器为 118.89.134.100，目录 /opt/job-search-assistant |
| jsa-production-known-hosts | Secret file | 已核验的服务器 SSH known_hosts 条目，用于严格主机身份验证 |

GHCR 使用 GitHub personal access token (classic)，至少需要 `write:packages`，并且账号具有目标包的写入权限。将 Token 填入 Jenkins 凭据的 Password，或从本机私密文件导入，不要写进代码或聊天。参考：[GitHub Container registry 认证说明](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry#authenticating-with-a-personal-access-token-classic)。

仓库当前公开，源码读取不需要 Token。GHCR 镜像如设为私有，服务器也需事先具备拉取权限。所有生产凭据只在推送/部署阶段注入，不写进 Jenkinsfile 或打印到日志。当前实现不会自动复制本机个人私钥进 Jenkins。

本地构建节点凭据由启动钩子单独创建/更新 `local-builder-ssh`，不会通过 JCasC 替换整个凭据列表，因此手动添加的生产凭据会保留在 Jenkins 数据卷中。

2026-12-02 本机实例已配置三项发布凭据。`jsa-production-ssh` 与 `jsa-production-known-hosts` 的目标是 `root@118.89.134.100`，使用经用户授权新建的 Jenkins 专用 ED25519 密钥；服务器公钥条目带 `restrict` 限制，并保留原有授权。Jenkins 构建节点已完成只读 SSH 验收（SUCCESS）。`jsa-ghcr-push` 已核对账号 `a764506248` 和 `write:packages` 权限，并通过构建节点的 GHCR 登录验收（SUCCESS）。Token 保存在 Jenkins 凭据库，验收时使用的临时 Docker 登录配置在结束时删除。本次验收未推送应用镜像或更新线上应用。

`check` 不需要这些生产凭据，不推送镜像或连接生产服务器。部署目的地固定在 Jenkinsfile 的 environment 中，用户无需填写。将来更换服务器时同步更新目的地与可信主机凭据。

## 架构与边界

- 控制器没有执行器；独立 SSH 构建节点运行任务。构建节点与控制器通过专用本地密钥连接，并通过本地 Docker 控制通道读取并核验节点主机公钥。
- 独立 Docker-in-Docker 守护进程通过 TLS 提供构建能力，未挂载宿主机 docker.sock。DinD 使用 privileged，需要 Docker Desktop 的相应支持；只用于这个受信任的项目。
- 构建节点和 DinD 在相同路径共享工作区，避免远程 Docker 的 bind mount 读不到源码。
- 前端 Node 构建阶段使用 BUILDPLATFORM 原生运行，产物打包进 linux/amd64 镜像，避免 Mac ARM 上模拟 Node 的历史问题。后端 linux/amd64 构建仍需 Docker Desktop 的架构模拟支持，首次需实际验证。
- GitHub Actions 原有任务保留，不调用它来代替 Jenkins 构建，也不修改现有业务页面。

## 部署、回滚与数据

可信的 `scripts/ci/remote_release.py` 通过 SSH 的 stdin 在服务器运行，只管理 web、local-service、automation-runner。后端服务和执行器一起更新。不会执行 compose down，不重建数据库、不覆盖 .env、不同步本地 deploy-data 到服务器。

部署前记录运行容器实际的本地 Image ID（避免同名标签被覆盖后回滚到错误镜像），拉取本次构建镜像，核对 revision 标签并解析不可变 digest。后端/全部更新前执行 PostgreSQL 备份并使用 pg_restore 验证归档；备份失败则不更新容器。

发布状态保存在服务器 `/opt/job-search-assistant/.jenkins-release/`：

- `active.compose.json`：固定本次运行镜像的 Compose 覆盖文件。
- `previous.json`：上一成功版本的镜像引用。
- `history/`：每次操作的原镜像、结果、后端更新前的数据库归档。

执行 Docker 容器健康检查、运行状态检查及首页/API/鉴权/生产 docs 的公开 HTTP 验收。失败则恢复受影响服务原镜像，保持本次失败，不把失败发布标为成功；回滚本身失败会在日志和归档中明确报错。应用回滚不自动恢复数据库，数据库结构变更必须保持向后兼容，必要时由人工使用备份恢复。

手工运维时也要带上同一个覆盖文件，避免基础 Compose 的旧镜像重新生效：

```sh
docker compose -f docker-compose.server.yml -f docker-compose.server.https.yml \
  -f .jenkins-release/active.compose.json ps
```

发布不覆盖服务器 Nginx、证书和站点数据。要发布的应用分支自身应包含所需 SEO 静态文件和网站验证文件；流水线不会把旧线上热修复偷偷拼接进新代码。发布前先检查 main 是否已合入这些改动。

## 验证

```sh
python3 -m unittest discover -s scripts/ci -p 'test_*.py' -v
```

自动测试覆盖分范围更新、后端与执行器同步、镜像 digest/revision 约束、备份失败不发布、健康/公开 HTTP 失败时回滚，以及参数校验。

2026-12-02 已完成：8 项发布逻辑测试、Shell/YAML/Compose 检查、77 个插件下载安装校验、JCasC 加载、Pipeline 在线语法校验、SSH 构建节点在线、TLS Docker 访问与共享工作区读写、main 分支浅拉取和 Commit 记录、分支下拉返回 9 个远程分支，以及移除临时代理后的重启、参数保留和节点重连。初始化验收任务在完整检查/镜像构建前主动停止，状态为 ABORTED；这不代表完整构建已通过。

仍需完成：main 的完整 check 任务（真实前后端测试和镜像构建），以及受控发布与回滚。发布凭据已齐全，但尚未向 GHCR 推送应用镜像，也未执行线上应用发布。

参考：[Jenkins Docker 安装](https://www.jenkins.io/doc/book/installing/docker/)、[控制器隔离](https://www.jenkins.io/doc/book/security/controller-isolation/)、[Git Parameter](https://plugins.jenkins.io/git-parameter)。
