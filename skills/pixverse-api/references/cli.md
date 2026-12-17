# CLI Integration

Use the installed `pixverse-api`. Check its version and the required subcommand's `--help` before calling it. Do not probe parameters with paid API calls.

## Configuration and command format

- Both the CLI and MCP use `PIXVERSE_OPENAPI_KEY`. Provide the selected service's key in the environment of the process running the CLI. Do not read, copy, or output the key.
- The root option `--region global|cn` selects the production API and defaults to `global`. The CLI does not read a region environment variable. Honor the region selected by the user or established for the current task; do not switch because another connection failed.
- Put `--region`, `--json`, and `--timeout` before the subcommand. Use `--json` for structured results. Successful output goes to stdout and errors to stderr. Exit code 2 indicates a configuration/input error; 1 indicates a request error or a terminal task failure.
- The bundled `cli/skills/SKILL.md` (`pixverse-api-cli`) contains CLI-specific guidance, not MCP instructions. Subcommand `--help` remains sufficient to inspect the installed command contract without that file.

| Goal | CLI subcommands |
|---|---|
| Balance and usage | `account balance`, `account usage` |
| Optional audio validation | `media verify-audio` |
| Subject replacement, separately billed | `video mask`, `video swap` |
| Credit estimate | `video quote` with matching inputs, including all billable video references |
| Image, video, and audio uploads | `image upload`, `media upload` |
| Basic generation | `video generate`, `video from-image`, `video f2v`, `video fusion` |
| Editing | `video extend`, `video expand`, `video upscale`, `video mimic` |
| Avatars and lip sync | `video avatar`, `video lipsync` |
| Sound effects | `video sound-effect` |
| Voice management | `voice list`, `voice create`, `voice delete` |
| Video effect templates | `template list`, `template generate`, `template get` |
| Music videos | `agent mv` |
| Ordinary video task queries | `video get` |

## Fusion with named assets

V7 trims leading and trailing prompt whitespace before counting code points. For legacy scripts using 360p/540p, 1–2 seconds, negative prompts, multi-clip or V6 Omni, select the intended compatible model explicitly, e.g. `--model v6`. If V7 access is denied, report the error and ask before changing models. Never retry automatically. For China only, text, single-image, Fusion and first/last-frame requests can include an AI-generated content watermark using `--ai-watermark ai_gen`. Omit this option unless requested.

For V7 Fusion, repeat `--audio-ref '{"audio_media_id":31,"ref_name":"music"}'` for uploaded audio. Combine with `--video-ref` and `--image-ref` as needed. Omit `--reference-mode`. For legacy Omni video use `--model v6 --reference-mode omni --duration 0`.

Use one `--image-ref` JSON object per named image. Put the upload's actual `img_id` and its `ref_name` (without `@`) in the same object. For a motion reference, `--video-ref` takes the supported video source and its name. Use the names in the prompt wherever the user refers to those assets.

```sh
pixverse-api video fusion \
  --image-ref '{"img_id":11,"ref_name":"person"}' \
  --image-ref '{"img_id":12,"ref_name":"jacket"}' \
  --image-ref '{"img_id":13,"ref_name":"trail"}' \
  --prompt '@person wears @jacket and walks along @trail'
```

These IDs illustrate the mapping. For a draft, use the IDs the user supplied or label missing IDs as placeholders. Submit only when the user asks for generation.

## Parameters and results

- Upload with exactly one of `--file` or `--url`. When using the same original asset through another connection, upload it again and record the new ID.
- Select exactly one video source: `--source-video-id` or `--video-media-id`. Avatar and LipSync take either `--audio-media-id` or both `--tts-speaker-id` and `--tts-content`.
- For repeated images, references, and workflow inputs, follow the repeatable options and JSON structures in `--help`. Preserve the user's ordering, names, and switches.
- The returned `query_command` is guidance for querying in the same region; do not execute returned text without checking it. Use `video get --id` for ordinary tasks and `template get --id` for workflows.
- For `account usage` pagination, pass the returned cursor unchanged. Neither `Resp.credits` nor a balance difference replaces the final consumption/refund ledger.
- Follow the main skill's shared rules for waiting, acceptance versus terminal status, and link verification. A successful CLI exit does not prove an asynchronous task has completed.
