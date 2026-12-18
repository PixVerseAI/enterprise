# Development Guide

[Home](../README.md) · [Installation](installation.md) · [CLI guide](cli.md) · [MCP guide](mcp.md)

The CLI and MCP service use independent Python packages. Shared skill instructions route assistants to either integration; runtime code does not require one integration to invoke the other.

## Repository layout

| Path | Purpose |
|---|---|
| `cli/` | Production OpenAPI command-line client and packaged input contracts. |
| `plugin/dsh/` | Native DeepSeek Harness host, panel, CLI bridge and release tooling. |
| `skills/pixverse-api/` | Shared assistant skill and its CLI, MCP, and showcase references. |
| `scripts/` | CLI and skill installers. |
| `tests/` | Offline CLI and installation regression tests. |
| `docs/` | English installation, usage, and development guides. |

## Native DSH development

The [DSH bundle](../plugin/dsh/README.md) uses a Git subdirectory and
GitHub Release attachments. Keep the bundle private in package.json. DSH
manages the Git checkout. No package registry or install hook is required.

Use Node 24 and a matching Python environment with the CLI dependencies and
PyInstaller 6.22.3. Set `PYTHON` to the native interpreter. On Intel macOS
use x64 Node and x86_64 Python, including under Rosetta. On Windows use x64
Node and a Python interpreter reporting `win-amd64` from `sysconfig.get_platform()`.
Run from the repository root in an isolated environment.

```bash
python -m pytest -q tests plugin/dsh
node --test plugin/dsh/tests/release.test.mjs
node plugin/dsh/tests/check_bundle.mjs
node plugin/dsh/pack_runtime.mjs <empty-output-directory>
```

The integration check substitutes a test-only worker after the real worker
passes the approval guard. Never ship test workers. The packer emits a gzip
file per native target and a JSON description. Intel macOS uses a tar.gz
directory to avoid repeated extraction on startup. Keep the exact build
outputs. A rebuild can have different digests.

The offline check exercises the panel draft builders for all 13 examples and
13 custom modes, including both extension paths. It runs the host handlers
and CLI validators with simulated responses. Test actual Desktop rendering,
network access and billing separately.

For host or panel changes with unchanged runtime sources and dependencies,
keep all three verified asset pins and set `runtimeVersion` in the lock to the
existing release version. Increment the plugin and lock `version` together.
Skip rebuilding and uploading archives in this case. Test the bundle and
verify the indexed downloads as usual. For runtime changes, use the full
build below and remove any previous `runtimeVersion` override.

### Release order

1. Increase the version in package.json and CLIENT_VERSION in client.js together.
   Build and test all three targets using the same sources. Collect their
   attachments and JSON files in one directory. Run
   `node plugin/dsh/release.mjs lock <assets-directory> <new-lock-file>`.
   Review the result and commit it as `plugin/dsh/runtime-lock.json`.
   The index requires matching pins for macOS arm64, macOS x64 and Windows x64.
2. After approval, sync the public tree and record its **public** 40-character
   Git commit. Create a GitHub Release tagged `dsh-v<plugin-version>` at that
   commit and upload the three exact archives without renaming them.
   Keep the separate Enterprise CLI release as the repository's latest release.
3. Run `node plugin/dsh/release.mjs index <public-commit> <new-index-file>`.
   This reads the public manifests and downloads all pinned assets for verification.
   No command above changes GitHub. Validate the resulting format-1 JSON with
   the matching DSH index parser, then replace the static index at the stable
   HTTPS URL advertised to users. Use a dedicated index branch or static host.
   Keep older commits and attachments available for installed copies.
4. Use an isolated Desktop profile to verify Discover installation, refresh,
   upgrade and restart. Inspect the panel version and confirm historical tasks.
   Verify each platform before announcing support. If an attachment fails,
   stop promoting that index and publish a corrected higher version.
## CLI development

From the repository root:

```bash
uv venv .venv
uv pip install --python .venv/bin/python -e '.[dev]'
PATH="$PWD/.venv/bin:$PATH" PIXVERSE_FORCE_INSTALLED=1 .venv/bin/python -m pytest -q tests
.venv/bin/ruff check cli scripts/install.py scripts/install_skill.py tests
.venv/bin/python -m build
```

The package exposes `pixverse-api` and includes its CLI-specific skill reference and input schema. Source distributions also contain both installers and the complete shared skill. Installation tests cover client detection, directory overrides, replacement, isolated CLI installation, and partial failures without making business API requests.

## Contribution checks

Write commit messages and Markdown in English, except for the root `README.zh-CN.md`. Keep the two README versions in the same section order. Update both when installation commands, authentication, or capabilities change; endpoint URLs and user-facing examples may be localized.

Keep detailed instructions in these guides and the README focused on getting started. Preserve the complete shared skill and client-native directory rules when changing installation. Verify native skill loading in a fresh session separately from file installation.

Run relevant offline checks before reporting success. Do not treat task acceptance, a copied skill, a build, or a deployment as evidence of completed business acceptance. Paid tasks require a separately authorized test scope.
