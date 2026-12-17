# PixVerse API CLI / MCP

English | [简体中文](README.zh-CN.md)

**PixVerse V7** turns a prompt, a single image, or a mix of images, video and audio into a shot. Direct it from your terminal with the CLI or from an AI assistant over MCP. Both use the same `pixverse-api` skill.

https://github.com/user-attachments/assets/defa4254-485b-497d-b55a-5117644019fc

Watch three ways to direct a shot with PixVerse V7 in 100 seconds. The demo pairs simulated agent conversations with three Playground clips.

[Try the CLI](#cli-quick-start) · [Connect MCP](#mcp-quick-start) · [Explore 12 examples](skills/pixverse-api/references/showcase.md) · [Upgrade to 1.0](docs/installation.md#upgrade-to-10)

## What’s new in 1.0

CLI `1.0.0` adds `video quote` for credit estimates and `media verify-audio` for audio checks.
It restores `video mask` and `video swap`. Each step can charge credits. Confirm each action
separately. Remote MCP releases independently. Refresh the connected server's tool list to check availability.

The [native DeepSeek Harness plugin](plugin/dsh/README.md) installs through a Git-backed
DSH index and downloads a verified CLI runtime on first use. The plugin is in private
testing. The Windows x64 runtime has been tested under emulation on Windows 11 Arm.
Native x64 desktop testing and the public index are still pending.

| Start with | CLI | MCP | Default model |
|---|---|---|---|
| Text | `video generate` | `video_generate` | V7 |
| One image | `video from-image` | `video_from_image` | V7 |
| Multiple references | `video fusion` | `video_fusion` | V7 |
| First and last frames | `video f2v` | `video_f2v` | V6 |
| An existing clip to extend | `video extend` | `video_extend` | V6 |

**Check V7 access before upgrading.** If your account receives `FEATURE_ACCESS_DENIED` for V7, the request stops. To keep a V6 workflow, including negative prompts or multi-clip generation, explicitly set `--model v6` in the CLI or `"model": "v6"` in MCP. See the [upgrade notes](docs/installation.md#upgrade-to-10) for retired commands and how to refresh the shared skill.

You can also expand or upscale a shot, add sound, match motion, sync speech, and create avatars or music videos. See the [CLI guide](docs/cli.md) and [MCP guide](docs/mcp.md) for templates, voices, uploads, credits and task status.

## Install with an AI assistant

Give your assistant this request:

> Install https://github.com/PixVerseAI/enterprise for me.

By default, this installs the **CLI and the shared `pixverse-api` skill**. Explicitly ask to connect MCP to get **remote MCP and the same skill**. The skill works with either integration.

For an MCP request, the assistant should clone this repository and run `python3 scripts/install_mcp.py`. This configures its client and installs the original skill together; it must not write a substitute skill. Without an explicit service choice, the installer uses `global`, regardless of your message's language.

See the [installation guide](docs/installation.md) for client skill directories, overrides, and new-session checks.

## CLI quick start

Requires Python 3.10+ and [uv](https://docs.astral.sh/uv/getting-started/installation/). Clone the repository, then run from its root:

```bash
git clone https://github.com/PixVerseAI/enterprise.git
cd enterprise
python3 scripts/install.py
pixverse-api --help
```

Provide your API key through `PIXVERSE_OPENAPI_KEY` in your local environment, then check your balance:

```bash
pixverse-api --json account balance
```

The CLI uses the production API at `https://app-api.pixverse.ai` by default. Keep keys out of chat and source control.

### Generate your first V7 shot

With V7 access, this command submits **one paid request** for a three-second clip. Leaving out `--model` selects V7.

```bash
pixverse-api --json video generate --quality 480p --duration 3 \
  --prompt "A red canoe glides across a mountain lake at dawn. The camera follows the ripples."
```

Check the returned `video_id` with `pixverse-api --json video get --id <video_id>`. Reuse that ID while the task is running. See the [CLI guide](docs/cli.md) for image uploads, Fusion and task results.

## MCP quick start

Connect to **https://app-api.pixverse.ai/opanapi/mcp** with a client supporting **Streamable HTTP** and custom headers. No local MCP server or CLI installation is required.

Clone the repository and run its MCP-only installer with Python 3.10+:

```bash
git clone https://github.com/PixVerseAI/enterprise.git
cd enterprise
python3 scripts/install_mcp.py
```

The installer supports WorkBuddy, DeepSeek Harness, OpenCode, and Pi, including their native configuration directories. For DeepSeek, add the active profile, for example `--profile headless`. It installs the complete original `pixverse-api` skill without installing the CLI. Set `PIXVERSE_OPENAPI_KEY` in the client process's environment, then start a new session and check tool discovery and skill loading. Ask it to check your balance when you want to verify authentication; discovering tools alone does not verify the key.

See the [MCP guide](docs/mcp.md) for client configuration, tool schemas, and task handling.

## Examples and documentation

- [Showcase](skills/pixverse-api/references/showcase.md) — original assets, prompts, settings, and example videos.
- [Installation guide](docs/installation.md)
- [CLI guide](docs/cli.md)
- [MCP guide](docs/mcp.md)
- [Development guide](docs/development.md)
- [Platform API documentation](https://docs.platform.pixverse.ai/)

Generation may consume credits. A submitted task is not a completed video; query the returned task ID before reporting a result.
