---
name: pixverse-api-cli
description: Use the pixverse-api CLI to upload assets, query balances, generate and edit videos, and run unified V3 MV on the selected production Platform API.
---

# PixVerse API CLI

This file is the command guide bundled with the CLI package. The repository's shared `pixverse-api` skill provides business guidance for both CLI and MCP. When installing a skill for an AI assistant, install the complete shared skill directory, including its references.

Use the installed `pixverse-api`. The root option `--region global|cn` selects the production API and defaults to `global`; the CLI does not read a region environment variable. Supply the API key only through `PIXVERSE_OPENAPI_KEY`. Users configure credentials in their runtime environment. Do not read authentication files, print keys, or put keys in command arguments or documents. Use resources belonging to the same region and account.

Read the subcommand's `--help` first. Put global `--region`, `--json`, and `--timeout` options before the subcommand. Successful JSON goes to stdout and errors to stderr. Exit code 2 means a configuration/input error; 1 means a request error or terminal task failure.

## Choose a command

- Use `media verify-audio` for an optional uploaded audio check. Estimate and confirm `video mask` and `video swap` separately. Preserve the selected mask string and its keyframe, including zero.

- Estimate credits with `video quote` using the exact planned inputs, including V7 Fusion video references. A quote never submits a task or grants permission to spend credits.
- Balance/uploads: `account balance`, `image upload`, and `media upload`. Upload with exactly one of `--file` or `--url`. URLs must use HTTPS with the default port or port 443, without embedded credentials, fragments, or whitespace. Vendor domains are not restricted.
- Usage: `account usage` queries consumption/refund entries for the current key. Supply start-time/end-time on the first page; timestamps use UTC+8 for `cn` and UTC for `global`, with an inclusive start and exclusive end. Platform validates the date ordering and time window. Repeat creation-type/credits-status as needed, request one page at a time, and pass only the unchanged cursor for subsequent pages.
- Video templates: `template list` queries video templates and supports template-id/mode/page/page-size. `template generate --id` reads metadata before submitting and supports video-only outputs. Standard templates require model/duration/quality and one image or ordered repeated img-id values. Workflows use repeated input JSON objects, each with input_key and exactly one of text/img_id/video_media_id/source_video_id/audio_media_id. Platform validates text defaults and dynamic input_limit rules. Query available templates first, do not invent node keys, and do not fall back across regions.
- T2V and single-image generation support webhook-id. Only compatible legacy models accept negative prompts. Do not replace omitted options with explicit defaults.
- Basic generation: `video generate` (T2V), `video from-image` (I2V), `video f2v`, and `video fusion`. Use V7 for text, single image and Fusion by default.
- Sound effects: `video sound-effect` takes exactly one video source and optional sound-effect-content and original-sound switches. Do not supply a model or resolution.
- Editing: `video extend`, `video expand`, `video upscale`, `video mimic`.
- Speaking characters: `video lipsync` and `video avatar`. Supply either `--audio-media-id` or both `--tts-speaker-id` and `--tts-content`. Avatar supports 360p/540p/720p/1080p and an optional prompt of up to 2048 characters. Avatar TTS requires 30-200 Unicode code points; Platform validates the actual text.
- Check voice names and languages with `voice list` in the active region.
- Custom voices: upload a speech sample of at most 30 seconds, then call `voice create --name ... --audio-media-id ...`. `voice list --type custom|system|all --scene avatar|lip_sync` uses the new voice list and preview fields. Omitted type defaults to all, with 20 entries per page; page-size supports only 10/20/50/100. Use the returned `custom_` voice ID for LipSync/Avatar TTS. `voice delete --speaker-id ...` deletes only the explicitly selected custom voice and does not retry automatically.
- MV: `agent mv` uses `vibe_mv_v3_custom`. Submit directly after uploading audio; asynchronous audio validation depends on the target backend deployment. Character images, Custom style images, lyric timestamps, and preserve-outfit are supported.

## Resources and parameters

Provide exactly one video source: `--source-video-id` or `--video-media-id`.

Text-to-video, single-image and Fusion default to `v7`. Choose 480p, 720p, 1080p or 2k and 3–60 whole seconds (defaults: 720p, 5 seconds). Prompts allow 20,000 Unicode code points. Omit negative prompts and leave multi-clip off. A single image sets the aspect ratio and needs no prompt. First/last frames still default to `v6`. Explicit legacy models retain their previous limits, including 5,000 characters for these prompts. Preserve the recorded model when reproducing a showcase.

V7 trims leading and trailing prompt whitespace before counting code points. For legacy scripts using 360p/540p, 1–2 seconds, negative prompts, multi-clip or V6 Omni, select the intended compatible model explicitly, e.g. `--model v6`. If a V7 request is rejected with `FEATURE_ACCESS_DENIED`, explain that the account needs V7 access. Keep the selected region and key. Ask before switching to V6 and check that the requested inputs are supported. Never resubmit automatically. For China only, text, single-image, Fusion and first/last-frame requests can include an AI-generated content watermark using `--ai-watermark ai_gen`. Omit this option unless requested.

V7 Fusion accepts up to 30 images, 5 videos and 5 audio clips. Use at least one asset. Each video or audio clip must be 3–30 seconds, with a separate 30-second total per kind. Reference videos add billable time. Keep names unique across types (up to 30 characters). A visual input requires a prompt and allows automatic aspect ratio. Audio alone requires a fixed ratio and allows an omitted prompt. Reference audio and generated sound are separate controls.

For V7 Fusion, repeat `--audio-ref '{"audio_media_id":31,"ref_name":"music"}'` for uploaded audio. Combine with `--video-ref` and `--image-ref` as needed. Omit `--reference-mode`. For legacy Omni video use `--model v6 --reference-mode omni --duration 0`.

When the user describes how specific assets should interact, use named references and rewrite those asset mentions in the prompt. For a person, jacket, and trail, pass the corresponding IDs with `ref_name` values `person`, `jacket`, and `trail`, and send `@person wears @jacket and walks along @trail`. Keep explicit names and creative details. Use a space or the end of the prompt after an exact `@name`. V7 also recognizes punctuation such as `@bag,` and `@bag，`. Keep a space before adjacent words, including Chinese text. For legacy models keep a space before punctuation.

MV accepts at most one character image and one style image. Style images apply only to Custom, which requires at least one reference image. The server validates new styles; do not substitute an outdated enum for the user's selection. A lyrics file has the form `{"words":[{"start":0,"end":0.5,"word":"Hello"}]}`. start/end must be finite nonnegative numbers. Platform validates ordering, non-overlap, word counts, and alignment with the actual audio duration. Explicit `--no-caption`, `--no-lip-sync`, and `--no-preserve-outfit` preserve false.

## Submission and queries

Creation can consume production credits and requires user authorization. A response with `submission=accepted` and `response.Resp.video_id` indicates acceptance. By default, report only the ID; query proactively only when the user requests waiting or monitoring. Use `pixverse-api --region <selected-region> --json video get --id <video_id>` with the region used for creation, or the returned `query_command`. Do not recreate the task.

Workflow template creation returns `response.Resp.task_id`. Query it with `pixverse-api --region <selected-region> --json template get --id <task_id>`; do not treat task_id as video_id. Successful video links appear in output_urls, with output_url also provided for a single link. Template access does not expand scope to image/mixed outputs or previously excluded agents.

`task_status` normalizes both ordinary numeric statuses and agent running/succeeded/failed statuses. Successful results use `output_url`, while response preserves the original protocol. `output_url_verified=false` means the CLI did not probe the link; do not claim the output is accessible. A network timeout may occur after task creation, so do not directly retry writes. `Resp.credits` does not replace the final billing ledger.

JSON also includes `stage` and `submission_state`: local validation or template discovery failure is `not_submitted`, explicit Platform business refusal is `rejected`, a confirmed write is `accepted`, and uncertain outcomes such as write timeouts or successful responses without valid IDs are `unknown`. Read-only operations use `not_applicable`. Unknown does not mean unaccepted or uncharged; do not resend directly. Terminal failures return `ok=false` and exit code 1. Input errors include the field, constraint, and allowed values. Public upstream errors are retained in error.response with sensitive information redacted.

The CLI validates only its packaged public contract. Platform handles model availability, counts, permissions, moderation, billing, and dynamic template rules. Do not downgrade models or omit user requirements.
