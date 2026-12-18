# PixVerse for DeepSeek Harness

Generate PixVerse videos from a conversation and track them in the right sidebar.
The sidebar also includes playable examples, reusable prompts, and your account
balance.

When a video is ready, use **Copy link**, **Open in browser**, or **Download**
on the result card or in task details. On supported DSH hosts, nested PTC
queries can also supply the card. If an old message opens the sidebar browser
and shows a warning, open the existing video externally instead of generating it again.

## 3-step quick start

Use DSH Desktop with Git available. PixVerse v1.1.2 supports exactly
`0.2.1-rc.4`, `0.3.0-rc.3` and `0.3.0-rc.4`. If Discover reports an
incompatible version (including `0.3.0-rc.2`), switch to a listed Desktop
version and refresh Discover. The plugin downloads
and verifies the runtime for your platform on first use. No separate Python,
PixVerse CLI or npm installation is required.

**Already using a ZIP or registry package?** [Back up your data and remove the old copy first](#updating-and-moving-from-a-previous-installation).

1. **Add the PixVerse index.** In **Plugins → Installed → Experimental plugins**,
   enable **Custom plugin indexes** to show **Discover**. In **Discover**, choose
   **Add index source**. If you already have a source, open the index menu and
   choose **Manage index sources…**. Paste this URL and select **Add**.

   ```text
   https://raw.githubusercontent.com/PixVerseAI/enterprise/dsh-index/index.json
   ```

2. **Install and enable PixVerse.** Select **PixVerse Enterprise → PixVerse**.
   Verify the repository `github.com/PixVerseAI/enterprise` and folder `plugin/dsh`.
   Install the plugin and check that **Plugins → Installed** shows
   `@pixverse-ai/dsh-pixverse` as enabled.
3. **Connect your account.** In the left sidebar, open **PixVerse → Home → Set up**.
   Enter your PixVerse Platform production OpenAPI key in the panel and select
   **Save**. Keep the key out of chat. Check **Current source**, **Active region**
   and the credit balance before starting a paid task.

If the index fails to load, check that you can reach `raw.githubusercontent.com`
and that the URL ends in `/dsh-index/index.json`. If installation fails, check
that DSH can run Git and reach GitHub. For runtime downloads, see [Distribution](#distribution).

## Generate your first video

Send “Use PixVerse to generate a 5-second aerial shot of a desert sunset.”
Review the estimated credits in the confirmation card. Only confirm if you
want to spend credits. Follow progress under **Tasks**, then play the result
or select **Open video**.

## Creation card

Choose a starter or an example in a conversation with a connected account. If the current draft contains text, media, or changed settings, confirm before replacing it. Change supported fields and review the ordered inputs before sending. The host reads the PV1 message and resolves source slots locally. Local media is staged in memory for up to one hour. Re-select files after a restart. Existing native attachments and pending interactions use the native editor. Close the card to return to plain text. A failed card estimate stops submission.

Use **Edit again** beside Copy on a sent creation card to open a copy in the bottom composer. Save the current draft or discard it before switching. The original task stays intact. Resending appends a new request with a new cost confirmation. For references, add up to seven images, drag to reorder, and select a name to insert its reference at the cursor. Replace expired local media before resending.

## Updating and moving from a previous installation

For a Git installation, keep the index configured. In **Discover**, select
**PixVerse Enterprise**, refresh and open **PixVerse**. If a newer compatible
version is listed, select it and confirm the update. Check the installed
version under **Plugins → Installed**. DSH reads versions from the index.
Publishing a Git tag alone does not add a version to Discover.

For a ZIP or registry installation, change sources once.

1. Keep the original directory for rollback. Back up the private PixVerse
   data directory and the desktop profile's local overrides securely. The
   default ZIP data directory is `~/.dsh/pixverse`. A custom `historyFile`
   determines the directory for the key, region, owner records and receipts.
2. Finish active uploads and save drafts. Disable and uninstall the
   old PixVerse directory or registry entry under **Plugins**. Leave its data
   directory intact. The two packages declare the same component.
3. [Install from Discover](#3-step-quick-start) in the same Desktop profile.
   Retain any local overrides for the `pixverse` row, including `envFile` if used.
   If `DSH_HOME` points elsewhere, set
   `historyFile` to the old absolute path before enabling the plugin, or
   restore the entire private data directory under that DSH home.
4. Enable the Git plugin and check the region, key source and task IDs.
   Restart Desktop if it still displays an old panel. To roll back, remove
   the Git plugin and restore the original installation. Keep only one enabled.

The panel warns about a legacy `@local/dsh-pixverse` link or override when
it can inspect the profile. If the warning persists after uninstalling, close
Desktop and check the profile's `node_modules/@local/dsh-pixverse` symlink,
`package.json` and `pnpm-workspace.yaml`. Back up the profile before removing
only confirmed obsolete entries. Keep the link target and private data intact.
The plugin never removes them automatically.

## Cost estimate and confirmation

A standard template can override the requested model or duration. Check the
platform task and billing records for actual usage. A workflow estimate does
not verify access. For `400012`, check the region, account and template
permissions and retain the trace ID.

Local validation failures stop before submission. For an explicit concurrency
rejection (`500044`) on a single quoted task, wait for another task to finish,
then choose **重新报价** to review a fresh estimate and confirm again.
For an unknown result, check tasks and credits before resubmitting. Never
repeat a whole batch after partial success.

Core video generation, batch generation, and template generation run a free
cost estimate (`preflight`). DSH shows the estimated credits for the request.
For a batch, it also shows the estimate for each task and the total. Selecting
**确认提交** approves the displayed request. The plugin checks the estimate again
and asks for confirmation if the price changes. It stops before submission if
you cancel, approval expires, availability checks fail, the estimate is
unavailable, or the connection changes. The platform response reports the
actual credits charged. Legacy editing, speaker-driven generation, and music
video operations show a live credit estimate before submission.
Mask selection and subject replacement each
require approval.

## Sidebar

- **Tasks** shows the history recorded by this installation for the active
  region. Combine task type, status, and task ID or prompt search. Records
  without a recognized type appear under **Other**. Audio & avatars and
  One-click production have their own filters. Open a 76px card to play its
  result, read the full prompt, or refresh the task. Returning restores the
  filters, scroll position, and focus. The grid uses one column in narrow
  sidebars and two from a 608px content width. **Refresh all** shows a check
  when every refresh and the final readback succeed.
- **Examples** starts with all examples and uses the populated categories
  in the Tasks catalog order. The catalog includes V6 samples, V6 Max samples
  with a verified V6 recreation recipe, and examples without a recorded model. Select a cover to view the
  video, original input media, settings, and prompt where available. Returning
  to the list restores the list position.
- **Settings** shows the effective key source and region with a link to its Platform site. **Clear local key** removes the key saved
  from the sidebar. Check the current source after clearing to see whether
  another configured key is active. Saving reports the effective source and
  region after the Host reads the current configuration again.

Home offers text, image and editing starters and a playable template. Choose PixVerse from the + menu to bring in your text. Save drafts on Home for the current session and connection. Staged media may need to be selected again. Use Edit queued to update a waiting item in place. If it leaves the queue, save a separate copy. No video is submitted until you send it and confirm the charge.
Only tasks attributable to the active account and region appear on Home. Older region-only entries remain under Tasks.
On hosts without the left navigation service, the composer shortcut and status remain available.
If the right sidebar is unavailable, use the separate task and example Dock above the composer. It uses the
available width up to 760px. When the sidebar is below 240px, widen it with the
divider or open it in full screen. When playback fails, use **Reload video**
inside the media area or open the original. Reloading requests the same media
and preserves the task and its completion status.

Select **Recreate in chat** to fill a draft and preview its original materials.
Edit any prompt or spoken text shown in the draft, then send it. PixVerse
imports the official originals and requests DSH confirmation. The original
sample may use V6 Max when V6 supports the same operation. Edited, spoken,
and music-video examples show the current estimate before asking for
approval. [Recreate integration notes](docs/RECREATE.zh-CN.md)

## Conversation tools

| Tool | Purpose | Availability |
|---|---|---|
| `pixverse_generate_video` | Generate from text, one image, first and last frames, or multiple reference images. | Estimate and confirm before submission |
| `pixverse_generate_batch` | Review the cost of a batch of generation tasks and confirm the whole batch once. | Estimate and confirm before submission |
| `pixverse_template` | List templates, generate from a standard or workflow template, or query a workflow result. | Generation requires an estimate and confirmation |
| `pixverse_quote` | Estimate credits for one or more generation or template requests. | Free estimate |
| `pixverse_recreate_example` | Recreate a supported official example from the user's sent draft. | Imports official materials and requires approval before generation |
| `pixverse_get_video` | Query a video task once for its status and result URL. | Available |
| `pixverse_balance` | Check the current account's credit balance. | Available |
| `pixverse_upload_asset` | Upload a local image, video, or audio file for use in a task. | Available |
| `pixverse_voice` | List system and custom TTS voices, clone a voice, or delete a custom voice. | Voice creation is billed separately and requires approval |
| `pixverse_avatar` | Animate a character image with uploaded audio or text and a TTS voice. | Approval required |
| `pixverse_lipsync` | Match the mouth movements in a generated or uploaded video to uploaded audio or text and a TTS voice. | Approval required |
| `pixverse_edit_video` | Extend, expand, upscale, mimic motion, generate sound effects, or swap a character. | Approval required |
| `pixverse_agent` | Generate a music video (`mv`). | Approval required |
| `pixverse_mask` | Fetch a keyframe and selectable masks for character swap. | Separate approval required |

For an image avatar, prepare an uploaded image ID. For lip sync, prepare one
source video ID from a previous generation or one media ID from a video upload.
For either tool, the voice input is an uploaded audio ID or a TTS voice ID and
spoken text. Use `pixverse_voice` with `action=list` to find available voices.

## Account and task scope

The PixVerse Platform account linked to your Key owns the output. The task
panel shows its locally recorded history for the active region. Overseas
(`global`) and domestic (`cn`) Keys, assets, and task IDs belong to separate
regions. To find a workflow template output by its task ID, use
`pixverse_template` with `action=get`. Model, duration, and aspect ratio
combinations are validated by the PixVerse Platform.

## Installation and development reference

The DSH host sends a single typed request to the verified Enterprise CLI per
operation. The CLI validates the inputs, sends the request and returns JSON.
It connects over HTTPS to
`app-api.pixverse.ai` (overseas) or `app-api.pixverseai.cn` (domestic).
Account usage history is not exposed by this plugin.

### Configuration

| Field | Default | Meaning |
|---|---|---|
| `region` | `global` | Initial region, `global` or `cn`. |
| `apiKey` | empty | Key configured on the plugin row. |
| `envFile` | empty | Local KEY=VALUE file containing `PIXVERSE_OPENAPI_KEY`. |
| `baseUrl` | empty | Legacy setting. Only the official URL of the selected region is accepted. |
| `timeoutMs` | `120000` | Default per-request timeout in milliseconds. |
| `historyFile` | `$DSH_HOME/pixverse/tasks.json` | Local task history. DSH home defaults to `~/.dsh`. |
| `enablePanel` | `true` | Start the panel bridge. |

Key precedence is plugin-row `apiKey`, process environment
`PIXVERSE_OPENAPI_KEY`, the panel-stored Key, then `envFile`. The panel stores
its Key beside the history file with mode `0600`.

### Panel bridge

The panel calls owner-only DSH Fetch routes relative to the current Host.
The paths below use the `/api` prefix. No separate HTTP listener is opened.
Legacy `panelPort` values are ignored. Set `enablePanel: false` to disable
these routes. Give separate instances distinct DSH homes or history paths
when their local accounts and task data must be isolated.

| Route | Method | Purpose |
|---|---|---|
| `/pixverse/state` | GET | Account summary and local history for the active region. |
| `/pixverse/runtime` | GET / POST | Read progress or retry a failed initialization without submitting a task. |
| `/pixverse/refresh?id=<videoId>` | POST | Query one existing task and update history. |
| `/pixverse/showcase` | GET | Read packaged examples. |
| `/pixverse/key` | GET | Read the effective Key source with a masked hint. |
| `/pixverse/key` | POST | Save a production Key locally and check its region. |
| `/pixverse/key` | DELETE | Clear the panel-stored Key and resolve the effective source. |
| `/pixverse/region` | POST | Select the effective region manually. |
| `/pixverse/log` | GET | Read local bridge and client diagnostics. |
| `/pixverse/client` | GET | Read the version reported by the loaded client. |

Approved submissions return a task ID. The panel periodically refreshes
in-progress tasks while visible. `pixverse_get_video` performs one status query.
Server errors surface with the available platform error code and trace ID.

### Distribution

The plugin reuses the verified v1.1.1 runtime archives. [Version 1.1.1](https://github.com/PixVerseAI/enterprise/releases/tag/dsh-v1.1.1) provides macOS arm64 and x64 runtimes with ad hoc signatures and no
notarization, plus an unsigned Windows x64 runtime. The x64 runtimes were tested
under Rosetta on Apple silicon and under emulation on Windows 11 Arm.
Native x64 desktop testing is pending. Follow your operating system's security guidance.

The Git commit in the index pins each runtime's release version, compressed size,
SHA-256 and extracted file tree. Allow HTTPS access to GitHub and
`release-assets.githubusercontent.com`. The runtime cache under
`$DSH_HOME/pixverse/runtimes` (default `~/.dsh/pixverse/runtimes`) survives updates.
The panel shows download progress, installation and failure reasons. Check
connectivity or move only the damaged digest directory shown in the error
aside. Select **Retry** to initialize again. This never resubmits a task.
Keep the attribution in `showcase.json` with any redistribution.
See [release preparation](https://github.com/PixVerseAI/enterprise/blob/main/docs/development.md#native-dsh-development).
