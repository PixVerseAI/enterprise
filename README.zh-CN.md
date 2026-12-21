# PixVerse API CLI / MCP

[English](README.md) | 简体中文

用 **PixVerse V7** 把一句话、一张图，或一组图片、视频和音频变成镜头。你可以在终端用 CLI 创作，也可以让 AI 助手通过 MCP 完成。两种方式共用 `pixverse-api` Skill。

https://github.com/user-attachments/assets/defa4254-485b-497d-b55a-5117644019fc

用 100 秒看懂 PixVerse V7 的三种创作方式。对话界面为模拟演示，三段成片来自 Playground。

[安装 DSH 插件](#deepseek-harness-插件) · [试用 CLI](#cli-快速开始) · [接入 MCP](#mcp-快速开始) · [浏览 12 个示例](skills/pixverse-api/references/showcase.md) · [升级至 1.0](docs/installation.md#upgrade-to-10)

## 1.0 新特性

CLI `1.0.0` 新增 `video quote` 费用预估和 `media verify-audio` 音频校验，恢复 `video mask` 选遮罩和 `video swap` 主体替换。后两步可分别扣费，调用前请逐步确认。远程 MCP 独立发布，请刷新工具列表确认当前可用能力。

| 创作方式 | CLI | MCP | 默认模型 |
|---|---|---|---|
| 文生视频 | `video generate` | `video_generate` | V7 |
| 单图生视频 | `video from-image` | `video_from_image` | V7 |
| 多模态融合 | `video fusion` | `video_fusion` | V7 |
| 首尾帧 | `video f2v` | `video_f2v` | V6 |
| 视频续写 | `video extend` | `video_extend` | V6 |

**升级前请确认账号有 V7 权限。** 如果 V7 请求返回 `FEATURE_ACCESS_DENIED`，系统会停止，不会自动切换模型重试。要沿用负向提示词、多镜头等 V6 设置，请在 CLI 显式传入 `--model v6`，或在 MCP 中指定 `"model": "v6"`。已移除的命令和共享 Skill 更新方法见[升级说明](docs/installation.md#upgrade-to-10)（英文）。

还支持视频扩画、超分、音效、动作模仿、口型同步、数字人和音乐视频。模板、音色、素材上传、积分和任务查询见 [CLI 指南](docs/cli.md)和 [MCP 指南](docs/mcp.md)。

## DeepSeek Harness 插件

[Agent 快速接入](plugin/dsh/README.zh-CN.md#agent-快速接入) · [人工接入](plugin/dsh/README.zh-CN.md#人工接入) · [使用指南](plugin/dsh/README.zh-CN.md#使用指南)

[花店图文教程](plugin/dsh/README.zh-CN.md#生成第一条视频) · [选择生成模式](plugin/dsh/README.zh-CN.md#选生成模式) · [宣传片与生成偏好](plugin/dsh/README.zh-CN.md#做一支宣传片) · [设置生成预算](plugin/dsh/README.zh-CN.md#设置生成预算)

在 DSH 对话里用两张照片做一段花店亮灯的短片，也可以先看整支宣传片的分镜和报价，再决定是否生成。

先安装 Git，使用 DSH Desktop `0.2.1-rc.4`、`0.3.0-rc.3` 或 `0.3.0-rc.4`。已安装过 PixVerse？请看[更新与迁移](plugin/dsh/README.zh-CN.md#更新与迁移)。

1. 打开「插件 → 已安装 → 实验性插件」，启用「自定义插件索引」。
2. 进入「发现 → 添加索引源」，粘贴下方地址。已有其他来源时，从索引菜单打开「管理索引源」。

   ```text
   https://raw.githubusercontent.com/PixVerseAI/enterprise/dsh-index/index.json
   ```

3. 选中 **PixVerse Enterprise** 后搜索 **PixVerse**，核对来源为 `PixVerseAI/enterprise` 的 `plugin/dsh` 目录，确认安装并启用。
4. 在「PixVerse → 首页 → 去配置」保存生产 OpenAPI Key，核对地域与余额。请勿把 Key 发到聊天里。

「发现」只搜索当前索引。可安装版本以索引为准。首次使用会自动下载并校验运行包，无需另装 Python、CLI 或 MCP。

[完整插件指南](plugin/dsh/README.zh-CN.md) · [运行包与平台支持](https://github.com/PixVerseAI/enterprise/releases/tag/dsh-v1.1.1)

## 让 AI 助手安装

把这句话发给你的助手：

> 帮我安装 https://github.com/PixVerseAI/enterprise 。

默认安装 **CLI 和共享的 `pixverse-api` Skill**。明确要求接入 MCP 时，则配置 **远程 MCP 并安装同一份 Skill**。Skill 同时支持两种接入方式。

安装 MCP 时，助手应克隆本仓库并执行 `python3 scripts/install_mcp.py --region cn`，同时配置客户端和安装仓库原版 Skill，不应自行编写替代品。接入本页服务时请明确选择国内或使用本页命令，中文输入本身不会选择服务地址。

客户端 Skill 目录、路径覆盖和新会话验证见[安装指南](docs/installation.md)（英文）。

## CLI 快速开始

需要 Python 3.10+ 和 [uv](https://docs.astral.sh/uv/getting-started/installation/)。克隆仓库后，在根目录执行：

```bash
git clone https://github.com/PixVerseAI/enterprise.git
cd enterprise
python3 scripts/install.py
pixverse-api --help
```

在本地环境中设置 API Key 变量 `PIXVERSE_OPENAPI_KEY`，然后查询余额：

```bash
pixverse-api --region cn --json account balance
```

使用 `--region cn` 选择生产 API：`https://app-api.pixverseai.cn`。不要把 Key 发到聊天或提交到代码仓库。

### 生成第一个 V7 镜头

已开通 V7 的账号可以运行下面的命令。它会提交**一笔付费任务**，生成 3 秒视频。省略 `--model` 时默认使用 V7。

```bash
pixverse-api --region cn --json video generate --quality 480p --duration 3 \
  --prompt "清晨，一艘红色独木舟划过群山环绕的湖面，镜头沿着船尾的涟漪缓缓推进。"
```

将返回的 `video_id` 代入 `pixverse-api --region cn --json video get --id <video_id>` 查询进度。生成期间请沿用同一个 ID。图片上传、Fusion 和任务结果见 [CLI 指南](docs/cli.md)（英文）。

## MCP 快速开始

通过支持 **Streamable HTTP** 和自定义请求头的客户端，连接 **https://app-api.pixverseai.cn/opanapi/mcp**。无需运行本地 MCP 服务，也无需安装 CLI。

使用 Python 3.10+ 克隆仓库并执行 MCP 专用安装器：

```bash
git clone https://github.com/PixVerseAI/enterprise.git
cd enterprise
python3 scripts/install_mcp.py --region cn
```

安装器支持 WorkBuddy、DeepSeek Harness、OpenCode 和 Pi，遵循各自的原生配置目录。DeepSeek 还需指定当前使用的 profile，例如 `--profile headless`。它会安装完整的原版 `pixverse-api` Skill，不安装 CLI。在客户端进程环境中设置 `PIXVERSE_OPENAPI_KEY`，然后开启新会话检查工具发现和 Skill 加载。需要确认鉴权时再让助手查询余额；仅发现工具不能证明 Key 有效。

客户端配置、工具 Schema 和任务处理说明见 [MCP 指南](docs/mcp.md)（英文）。

## 示例与文档

- [Showcase](skills/pixverse-api/references/showcase.md)：包含原始素材、提示词、参数和成片示例（英文）。
- [安装指南](docs/installation.md)（英文）
- [CLI 指南](docs/cli.md)（英文）
- [MCP 指南](docs/mcp.md)（英文）
- [开发指南](docs/development.md)（英文）
- [开放平台 API 文档](https://docs.platform.pai.video/)

生成任务可能消耗积分。提交成功不代表视频已经完成，应查询返回的任务 ID 后再确认结果。
