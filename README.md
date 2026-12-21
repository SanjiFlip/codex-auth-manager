# Codex Auth Manager

[![构建检查](https://github.com/SanjiFlip/codex-auth-manager/actions/workflows/ci.yml/badge.svg)](https://github.com/SanjiFlip/codex-auth-manager/actions/workflows/ci.yml)
[![版本 v0.8.1](https://img.shields.io/badge/version-0.8.1-blue)](https://github.com/SanjiFlip/codex-auth-manager/releases/tag/v0.8.1)
[![许可证 MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

在 Windows 和 macOS 上管理多个 Codex 登录，查看每个账号的剩余额度，按需切换并重启 Codex。Windows 版还可分开管理 Antigravity 的本机和 WSL 登录。

[下载安装包](#下载安装包) · [首次使用](#首次使用-codex) · [悬浮窗与托盘](#悬浮窗与托盘) · [更新日志](CHANGELOG.md) · [验证记录](docs/VALIDATION.md)

> 非 OpenAI 官方产品。当前为预览版。切换账号会重启 Codex，请先保存任务，重启后在官方应用中核对身份。下方截图均来自隔离演示，使用合成账号和用量。

![Codex 账号页，显示当前登录、每周剩余额度、今日统计和四个已保存账号](docs/images/accounts.png)

## 下载安装包

**v0.8.1 预览版** 修复了悬浮窗额度刷新问题。点击右上角的刷新按钮即可同步当前账号的官方额度。已过期的额度显示为「—」。[查看更新日志](CHANGELOG.md)

| 平台 | 系统要求 | 安装包 |
| --- | --- | --- |
| Windows x64 | Windows 10 / 11 | [EXE 安装程序](https://github.com/SanjiFlip/codex-auth-manager/releases/download/v0.8.1/Codex-Auth-Manager-Setup-0.8.1-x64.exe) |
| macOS Apple Silicon | macOS 14+，M 系列芯片 | [DMG](https://github.com/SanjiFlip/codex-auth-manager/releases/download/v0.8.1/Codex-Auth-Manager-0.8.1-arm64.dmg) · [ZIP](https://github.com/SanjiFlip/codex-auth-manager/releases/download/v0.8.1/Codex-Auth-Manager-0.8.1-arm64.zip) |
| macOS Intel | macOS 14+，Intel 芯片 | [DMG](https://github.com/SanjiFlip/codex-auth-manager/releases/download/v0.8.1/Codex-Auth-Manager-0.8.1-x64.dmg) · [ZIP](https://github.com/SanjiFlip/codex-auth-manager/releases/download/v0.8.1/Codex-Auth-Manager-0.8.1-x64.zip) |

[发布说明](https://github.com/SanjiFlip/codex-auth-manager/releases/tag/v0.8.1) · [所有版本](https://github.com/SanjiFlip/codex-auth-manager/releases)

Windows 为未签名预览版；Mac 仅作本机 ad-hoc 签名，未进行 Apple Developer ID 签名和公证。Mac 下载后把应用拖到 Applications；若被 Gatekeeper 拦截，请在确认下载来源后使用系统「隐私与安全性」中的打开选项，不要关闭系统安全保护。

更新前从托盘或 macOS 菜单栏完全退出旧版管理工具。Windows 运行安装程序并选择原安装目录；Mac 将新版应用替换到 Applications。跨设备迁移请使用加密导出 / 导入，不要直接复制账户库。

## 首次使用 Codex

请先安装 Codex 桌面应用。添加账号和查询官方额度还需安装 Codex CLI，可在终端运行 `codex --version` 确认可用。

1. 在「应用设置」检查凭据管理。切换要求 `cli_auth_credentials_store = "file"`，点击启用会先备份配置；程序启动不自动修改此设置。系统钥匙串凭据需要重新授权，不能自动迁移。
2. 点击「保存当前账号」，或通过「添加账号」在官方浏览器授权。添加只保存，不自动替换当前账号；浏览器可能自动选择已有会话，请核对身份。
3. 保存当前任务后，点击「切换并重启」。正常退出超时会停止，不默认强杀 Codex；写入或启动失败会先确认停止再恢复凭据。
4. 在重启后的 Codex 账号菜单核对实际身份。文件身份校验与进程启动检查不等于桌面端在线登录成功。
5. 点击「同步官方额度」更新官方快照。统计汇总本机最近 7 天，不代表其他设备或某一个账号的全部用量。

外部登录只更新当前身份显示，不会自动加入已保存列表。删除当前账号仅移除本工具保存的记录，不会登出 Codex；该登录会显示为“尚未保存”，后续切换不会将它重新加入。

## 悬浮窗与托盘

在 Codex 账号页点击「悬浮窗」，或左键点击 Windows 托盘图标。选择另一个账号后，顶部显示待切换目标，额度区仍标明当前账号。点击「切换并重启 Codex」并确认，才会切换登录。

| Pro 周额度 | Plus 双额度 | 账号选择 |
| --- | --- | --- |
| ![周剩余额度和恢复时间](docs/images/meter-weekly.png) | ![深色悬浮窗中的五小时和每周额度](docs/images/meter-plus.png) | ![账号列表与周剩余额度](docs/images/meter-picker.png) |

- **调节窗口**　拖动标题栏移动，拖动边缘调整大小。移到屏幕左右边缘后可点「收起」，将鼠标移回边缘展开。图钉按钮控制置顶。
- **刷新额度**　点击悬浮窗右上角的刷新按钮，查询当前已保存账号的官方额度并更新本机用量。悬浮窗可见时，每 10 秒读取一次本地记录，数据可能略有延迟。底部标明主额度的来源和采样时间。
- **区分统计范围**　额度与可用重置次数属于当前账号。今日 Tokens 和会话数统计本机所有账号。「—」表示没有可用数据，和 0% 不同。
- **管理后台运行**　关闭主窗口会隐藏窗口。如需完全退出，请使用 Windows 托盘或 macOS 菜单栏中的退出命令。

### Windows 右键快捷面板

右键点击通知区域的管理器图标，查看当前账号和周剩余额度，也可打开主窗口、显示或隐藏悬浮窗、设置开机启动。切换账号和重启 Codex 都会先请求确认。方向键用于选择，Esc 返回或关闭面板。macOS 保留原生菜单。

| 快捷面板 | 深色模式 | 切换确认 |
| --- | --- | --- |
| ![Windows 托盘右键面板](docs/images/tray.png) | ![托盘面板跟随深色主题](docs/images/tray-dark.png) | ![确认切换前提示保存任务](docs/images/tray-confirm.png) |

## 桌面工作区

点击左上角的侧栏图标可折叠导航。右上角可隐藏邮箱、切换明暗主题。邮箱模糊仅用于减少屏幕展示时的暴露，悬停可查看原文，分享截图前仍需检查账号名称和路径。在带搜索框的页面按 **Ctrl + F** 或 **⌘ + F** 可直接定位搜索。

<details>
<summary><strong>账号、订阅和用量</strong></summary>

账号列表显示套餐、授权状态、剩余额度和快照时间。按名称或邮箱搜索，也可以只看待授权账号。通过每行的「···」重命名、刷新套餐或移除账号。移除前需要确认。

![折叠导航和隐藏邮箱后的账号列表](docs/images/accounts-private.png)

「订阅额度」支持单独或批量查询官方快照。Pro、Pro Lite、Pro Max 默认显示周额度，可在应用设置开启五小时展示。开关只控制显示，实际额度以官方返回为准。

![按账号比较剩余额度和恢复时间](docs/images/quotas.png)

「用量概览」按本机日志汇总近 7 天的 Tokens、会话和模型分布。CSV 包含每日、模型和总计汇总，未记录完整的子项留空，不包含账号、会话正文或本机路径。

![七天用量趋势、模型分布和 Token 构成](docs/images/statistics.png)

</details>

<details>
<summary><strong>Antigravity 本机与 WSL 账号（仅 Windows）</strong></summary>

在页面顶部选择 Windows 或已注册的 WSL 发行版。在对应环境完成 Google 官方登录，再点击「保存当前账号」。不同环境分别保存账号和备份。WSL 支持 Antigravity Desktop 的统一登录文件，使用经典登录文件时请通过官方登录切换。

切换前请保存任务，并退出共享凭据的其他 CLI。若切换中断，请按页面提示恢复备份。原独立切换器与此工具共用账号库，请避免同时使用。详见 [Antigravity 使用说明](docs/ANTIGRAVITY.md)。

![Antigravity 环境选择、账号列表及备份恢复入口](docs/images/antigravity.png)

</details>

<details>
<summary><strong>蒸馏工作台、记忆库与 Skills</strong></summary>

勾选本机项目中的会话消息，预览将要发送的素材与模型调用计划，确认后通过当前登录的 Codex CLI 生成草稿。整项目勾选包含筛选外和折叠的已读取会话，请先检查选择范围。蒸馏需要联网并消耗账号额度，支持自动分批、暂停和断点续跑。

| 蒸馏工作台 | 记忆库 |
| --- | --- |
| ![选择会话并配置生成方式](docs/images/distillation.png) | ![按类型、项目和状态检索条目](docs/images/memory.png) |

草稿和记忆由系统加密保存在本机，跨账号共用。可审阅、编辑和导出 Markdown，不会自动安装 Skill 或改写 Codex 原生记忆。详见 [蒸馏与记忆说明](docs/KNOWLEDGE.md)。

Skills 支持管理本机技能、组合场景分组、预览和安装 GitHub 仓库中的技能。新技能先入库，启用配置后请重启 Codex。私有来源需要对应仓库的只读权限。**翻译默认关闭**，主动翻译会把所选文本发给勾选的第三方服务，原文件保持不变。详见 [Skills 使用与翻译说明](docs/SKILLS.md) 和 [界面与性能记录](docs/UI_PERFORMANCE.md)。

![Skills 技能库、场景分组和商店入口](docs/images/skills-library.png)

</details>

<details>
<summary><strong>环境体检、操作记录与设置</strong></summary>

添加或切换失败时，先查看「环境体检」中的凭据模式、当前身份、快照和日志状态。「操作记录」只保留本次启动以来的结果。应用设置可管理开机启动、隐私、明暗主题、加密迁移和版本检查。检查更新由用户发起，不自动安装。

| 环境体检 | 应用设置 |
| --- | --- |
| ![本机检查与排障建议](docs/images/diagnostics.png) | ![分区设置与隐私开关](docs/images/settings.png) |

</details>

## 从源码运行

需要 Windows 10 / 11 或 macOS 14+、Node.js 22 或更高版本、npm 与 Git。

```powershell
git clone https://github.com/SanjiFlip/codex-auth-manager.git
cd codex-auth-manager
npm ci
npm start
```

- 演示：`npm run demo`，使用独立演示数据，没有真实账号 IPC。
- Windows 构建：`npm run dist`，输出到 `release/`。
- macOS 构建：在 Mac 上运行 `npm run dist:mac`，生成 arm64 / x64 的 DMG 与 ZIP。
- 安装：构建后运行 `release/Codex Auth Manager Setup 0.8.1.exe`；更新时先退出旧版管理工具，再选择原安装目录。
- 免安装：构建后使用 `release/win-unpacked/` 整个目录，不能只复制 EXE。

Git 源码目录不包含构建产物，安装包通过本仓库 Releases 提供。

历史隔离协议与配置验证基线为 `codex-cli 0.160.0`（同时通过 0.159.2 检查），具体版本和日期见[验证记录](docs/VALIDATION.md)。Windows 支持 Store / MSIX 安装；macOS 支持安装在 /Applications 或 ~/Applications 下的 Codex.app / ChatGPT.app。

macOS 支持从 PATH、`/opt/homebrew/bin`、`/usr/local/bin`、`~/.local/bin` 查找 Codex CLI。Finder 启动的应用不会自动继承交互式 shell 配置；仅安装在 nvm 私有目录中的 CLI 需要加入应用可见的 PATH，或安装到上述可发现目录。

## 数据与限制

- 独立账户库：`%APPDATA%/codex-auth-manager`；DPAPI 加密依赖相同 Windows 用户。Mac 账户库位于 `~/Library/Application Support/codex-auth-manager`，Keychain 加密依赖当前 macOS 用户。索引含邮箱、名称等身份元数据。
- Codex 文件模式的 auth.json 仍是敏感凭据；前端不会收到原始 access / refresh token。
- 登录完成与查询退出后清理临时凭据；在线查询由官方 CLI app-server 发起，不使用第三方额度代理。
- 删除仅删除本工具保存记录，保留当前 Codex 登录。加密迁移文件采用独立迁移密码。
- 不提供云同步、遥测或上游自动更新。操作记录目前只保留本次工具会话。
- 本机统计中的缓存输入和推理输出属于子项，不能再次加进总量。
- 断电、系统崩溃或第三方同时修改文件不具备完整事务恢复保证。
- 未完成真实用户浏览器授权及实际 Codex 在线身份的端到端验收。曾报告的闪退未复现，不能断言所有崩溃原因已排除。
- Windows 安装包未签名；macOS 仅 ad-hoc 签名，未做 Developer ID 签名与公证。

## 开发验证

```powershell
npm run check
npm test
npx electron scripts/smoke-electron.js
npx electron scripts/account-display-smoke.js
npx electron scripts/realtime-smoke.js
npx electron scripts/design-smoke.js
```

Windows 打包验证：

```sh
npm run dist
node scripts/packaged-smoke.js
npx electron scripts/tray-smoke.js --packaged release
npx electron scripts/antigravity-smoke.js --packaged release
```

macOS 打包验证：

```sh
npm run dist:mac
npx electron scripts/window-lifecycle-smoke.js --packaged
npx electron scripts/knowledge-smoke.js --packaged
node scripts/mac-packaged-smoke.js
```

GitHub Actions 在 Windows 运行语法和单元测试，在两种 macOS 架构运行单元、原生窗口、隔离账号及打包应用检查。完整检查入口见 [贡献说明](CONTRIBUTING.md)。

浏览器演示预览使用 `scripts/preview-server.js`，通过环境变量 `CAM_PREVIEW_PORT` 选择端口；UI 验证脚本使用 4318。`scripts/ui-smoke.js` 使用独立演示数据。

验证证据见 [VALIDATION](docs/VALIDATION.md)。参考版本见 [REFERENCE_REVIEW](docs/REFERENCE_REVIEW.md)。MIT 版权与借鉴范围见 [THIRD_PARTY](docs/THIRD_PARTY.md) 和 [LICENSE](LICENSE)。

## 参与开发与安全

本项目基于 GboyCode/CodexAuth 的 Electron 与加密管理能力，参考 Mintimate/codex-auth-switch 的登录、额度和环境检查流程。早期实现范围见 [历史功能对照](docs/FEATURE_MATRIX.md)，当前行为以本页和 [更新日志](CHANGELOG.md) 为准。

由 [SanjiFlip](https://github.com/SanjiFlip) 维护。使用问题或功能建议请通过 [Issues](https://github.com/SanjiFlip/codex-auth-manager/issues) 提交，附上版本、系统、复现步骤和脱敏截图。安全问题请按 [安全说明](SECURITY.md) 私密报告，不要公开凭据。

请先阅读 [贡献说明](CONTRIBUTING.md) 和 [安全说明](SECURITY.md)。源码采用 MIT 许可，并保留上游版权。
