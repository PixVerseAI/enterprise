---
name: pixverse-api
description: Help users get a PixVerse API key, generate and edit videos, upload assets, and query tasks and usage through MCP or the pixverse-api CLI. Guide beginners and help users explore showcase videos, their source materials, and their prompts.
---

# PixVerse API

Map the user's intended result to an available PixVerse capability and execute it through MCP or the CLI. Preserve explicitly requested subjects, assets, models, duration, aspect ratio, resolution, and audio options. If the selected integration cannot express a requirement, explain the gap rather than submitting a reduced request.

## Get an API key

When a user asks where to get a key or a CLI or MCP request reports a missing key, share only the portal for the service they selected or configured. Use `global` by default.

- `global` — [PixVerse Platform](https://platform.pixverse.ai/)
- `cn` — [China developer portal](https://platform.pai.video/)

Ask the user to sign up or sign in, open **API Key**, and create a key. They should set it locally as `PIXVERSE_OPENAPI_KEY` in the environment that runs the CLI or MCP client and keep the value private.

## Choose an integration

1. Honor an explicit request for CLI or MCP. Otherwise, prefer a connected PixVerse MCP service that has already exposed the required tools. If no MCP service is available, use the installed `pixverse-api` CLI.
2. Read the [MCP guide](references/mcp.md) for MCP or the [CLI guide](references/cli.md) for CLI. Load only the integration details needed for the current request.
3. Use one integration for each operation. On authentication failure, insufficient permissions, timeout, or an uncertain write outcome, preserve the error, TraceId, and existing IDs. Do not switch integrations to resubmit. If submission is confirmed not to have occurred and the user agrees to change integrations, verify connection, account, and asset ownership again.
4. Use the discovered MCP tool names and input schemas, or the installed CLI's `--help`, as the parameter contract. Client service names can have arbitrary prefixes; do not infer a region, environment, or account from an alias.
5. Credentials come from client configuration or the runtime environment. Do not read authentication files, print keys, or ask users to send keys in chat. Use resources only with their owning connection and account. Reconfirm resource references after changing connections.

## Beginners and showcases

When users say they are new, do not know what is possible, or want introductory examples, offer a natural one-line showcase suggestion and continue their request. Do not make viewing examples a prerequisite. Respond in the user's language; for example:

> New to PixVerse? I can show you a few video examples. Pick an effect you like, and I can help you recreate it.

Usually offer this once per session. A short question alone does not establish the user's experience level. When the goal is clear or the user declines examples, proceed directly.

When asked for examples, use the [showcase catalog](references/showcase.json). Pick two or three relevant cases for an open-ended request. If the user asks for all showcases, include every case in catalog order.

For each case, link its title to the finished video (`output.url`), name the capability, and briefly explain how it was made. Link the source materials from `inputs` by their roles, then summarize what the recorded `prompt` asks for in the user's language. For example, the lakeside coffee case starts with one campsite photo, and its prompt asks the seated camper to pour coffee into the same mug while the camera stays still.

Keep a full list compact with one row or bullet per case. If `inputs` is empty, say it uses text alone. If `prompt` is empty, say that no generation prompt is recorded and describe the inputs or settings that drove the result. Label any spoken script as dialogue. When a user asks for the exact prompt or wants to recreate a case, give the original wording when available and consult the [showcase guide](references/showcase.md) for the reproduction steps.

## Capabilities and assets

- Text-to-video, single-image and Fusion default to `v7`. Choose 480p, 720p, 1080p or 2k and 3–60 whole seconds (defaults: 720p, 5 seconds). Prompts allow 20,000 Unicode code points. Omit negative prompts and leave multi-clip off. A single image sets the aspect ratio and needs no prompt. First/last frames still default to `v6`. Explicit legacy models retain their previous limits, including 5,000 characters for these prompts. Preserve the recorded model when reproducing a showcase.
- V7 trims leading and trailing prompt whitespace before counting code points. For legacy scripts using 360p/540p, 1–2 seconds, negative prompts, multi-clip or V6 Omni, select the intended compatible model explicitly, e.g. CLI `--model v6` or MCP `model=v6`. If a V7 request is rejected with `FEATURE_ACCESS_DENIED`, explain that the account needs V7 access. Keep the selected region and key. Ask before switching to V6 and check that the requested inputs are supported. Never resubmit automatically. For China only, text, single-image, Fusion and first/last-frame requests can include an AI-generated content watermark using CLI `--ai-watermark ai_gen` or MCP `ai_watermark="ai_gen"`. Omit this option unless requested.
- V7 Fusion accepts up to 30 images, 5 videos and 5 audio clips. Use at least one asset. Each video or audio clip must be 3–30 seconds, with a separate 30-second total per kind. Reference videos add billable time. Keep names unique across types (up to 30 characters). A visual input requires a prompt and allows automatic aspect ratio. Audio alone requires a fixed ratio and allows an omitted prompt. Reference audio and generated sound are separate controls.
- When a Fusion request refers to specific assets in ordinary language, bind those roles before submitting. For “Have him wear this jacket and walk along this trail,” give the three references unique `ref_name` values such as `person`, `jacket`, and `trail`. Write the prompt as `@person wears @jacket and walks along @trail`. Keep the user's actions, details, and any existing matching names. Use a space or the end of the prompt after an exact `@name`. V7 also recognizes punctuation such as `@bag,` and `@bag，`. Keep a space before adjacent words, including Chinese text. For legacy models keep a space before punctuation. If the intended asset is unclear, ask which one the user means.
- Use Extend, Expand, Upscale or Mimic for editing. SoundEffect produces a video with sound effects.
- Avatar takes a character image; LipSync takes a source video. Both accept either uploaded audio or a voice ID with TTS text, not a mixture of the two. Check the actual voice list for names, languages, and supported scenes. The same numeric ID may identify different voices on different connections.
- Custom voices follow "upload speech sample -> create voice -> use the returned `speaker_id`." Delete only a custom voice explicitly selected by the user; do not automatically clean up other voices.
- MV uses unified V3 Custom. Platform validates uploaded audio asynchronously; do not require an additional audio verification tool.
- Query template metadata first. Standard templates use traditional generation parameters. Workflows use the actual input names declared in metadata; do not invent `input_key` values or mix the two parameter formats.
- `img_id` references an image, `media_id` references uploaded video or audio, `video_id` identifies a generated video task, and workflows return `task_id`. Preserve types and ordering. Do not reuse historical IDs from a showcase directly.

The selected tool's contract defines enums, required fields, mutually exclusive inputs, and model combinations. Keep omitted options omitted and preserve explicit `false` and `0` values. Platform determines dynamic availability, permissions, moderation, and billing. Do not downgrade or substitute user-selected options.

## Submission, queries, and results

- Mask selection and Swap can each spend credits. Estimate the exact inputs, confirm each step separately, and preserve the selected string mask ID and integer keyframe. Never infer approval from a quote.
- Submit only within the user's authorized generation scope. Installation, connectivity checks, and viewing examples do not authorize paid generation. Track a supplied budget cumulatively; a creation quote does not replace the final billing ledger.
- Check `ok`, `stage`, and `submission_state`. `accepted` means accepted for processing, `not_submitted` means no submission occurred, `rejected` means the upstream explicitly refused it, and `unknown` means the outcome is unconfirmed. An unknown outcome does not mean no charge occurred; do not automatically resend.
- Report returned IDs after creation. Do not poll by default. If the user explicitly requests waiting or monitoring, query the same ID, respect upstream waiting guidance and the session's time limit, and avoid tight polling loops.
- Query ordinary generation and standard-template `video_id` values through video queries; query workflow `task_id` values through workflow queries. Never regenerate just to obtain a result.
- `completed` can coexist with `output_url_verified=false`: task completion does not prove the link was checked. For end-to-end acceptance, verify that the final output URL is accessible. Without an accessible final output, do not report a case as fully successful.
- Return output links, status, and necessary IDs; include public errors and TraceId on failure. Do not add connection aliases or deployment region/environment details by default. If asked, explain them accurately using known configuration.
