# PixVerse for DeepSeek Harness

Generate PixVerse videos from a conversation and track them in the right sidebar.
The sidebar also includes playable examples, reusable prompts, and your account
balance.

When a video is ready, use **Copy link**, **Open in browser**, or **Download**
on the result card or in task details. On supported DSH hosts, nested PTC
queries can also supply the card. If an old message opens the sidebar browser
and shows a warning, open the existing video externally instead of generating it again.

## Creation card

Choose a starter or an example in a conversation with a connected account. If the current draft contains text, media, or changed settings, confirm before replacing it. Change supported fields and review the ordered inputs before sending. The host reads the PV1 message and resolves source slots locally. Local media is staged in memory for up to one hour. Re-select files after a restart. Existing native attachments and pending interactions use the native editor. Close the card to return to plain text. A failed card estimate stops submission.

Use **Edit again** beside Copy on a sent creation card to open a copy in the bottom composer. Save the current draft or discard it before switching. The original task stays intact. Resending appends a new request with a new cost confirmation. For references, add up to seven images, drag to reorder, and select a name to insert its reference at the cursor. Replace expired local media before resending.

## 3-step quick start

1. **Install from Discover.** The plugin ships separately from the CLI. The public index is
   pending release. Use a supported DSH Desktop build with Git available and
   enable **Plugins → Experimental plugins → Custom plugin indexes**.
   In **Discover**, add the HTTPS index URL provided by PixVerse. Select PixVerse,
   verify the repository `github.com/PixVerseAI/enterprise` and folder `plugin/dsh`,
   then install and enable it. Never enable two copies in the same profile.
   The first CLI operation downloads the runtime for the DSH process architecture.
   You do not need to install Python or a separate CLI.
2. **Connect your account.** Open **PixVerse** in the left sidebar and choose **Set up** on Home. Paste your PixVerse Platform production
   OpenAPI key and select **Save**. After the region check, verify **Current
   source** and **Active region**. The panel header shows the active website and
   remaining credits.
3. **Generate and watch a video.** Send “Use PixVerse to generate a 5-second
   aerial shot of a desert sunset.” Review the estimate in the DSH confirmation
   card and choose **确认提交** (Confirm submission). Follow progress under
   **Tasks**, then play the result or select **Open video**.

## Updating and moving from a previous installation

For a Git installation, refresh **Discover**, select the newer PixVerse version
and confirm the update. Keep the index configured. A Git tag alone does not
notify DSH. This channel requires a DSH build supporting custom plugin indexes.

For a ZIP or registry installation, change sources once.

1. Keep the original directory for rollback. Back up the private PixVerse
   data directory and the desktop profile's local overrides securely. The
   default ZIP data directory is `~/.dsh/pixverse`. A custom `historyFile`
   determines the directory for the key, region, owner records and receipts.
2. Finish active uploads and save drafts. Disable and uninstall the
   old PixVerse directory or registry entry under **Plugins**. Leave its data
   directory intact. The two packages declare the same component.
3. Install from Discover in the same Desktop profile. Retain any local
   overrides for the `pixverse` row. If `DSH_HOME` points elsewhere, set
   `historyFile` to the old absolute path before enabling the plugin, or
   restore the entire private data directory under that DSH home.
4. Enable the Git plugin and check the region, key source and task IDs.
   Restart Desktop if it still displays an old panel. To roll back, remove
   the Git plugin and restore the original installation. Keep only one enabled.

## Cost estimate and confirmation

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

Each Git commit pins the release version, compressed size, SHA-256 and extracted
file tree for each supported runtime. Allow HTTPS access to GitHub and
`release-assets.githubusercontent.com`. The runtime cache under
`$DSH_HOME/pixverse/runtimes` (default `~/.dsh/pixverse/runtimes`) survives updates.
If a runtime fails verification, no task is submitted. Check connectivity,
or remove only the damaged digest directory shown in the error and retry.
Keep the attribution in `showcase.json` with any redistribution.
See [release preparation](https://github.com/PixVerseAI/enterprise/blob/main/docs/development.md#native-dsh-development).
