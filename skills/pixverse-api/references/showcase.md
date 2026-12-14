# PixVerse Showcase

Browse original example videos, input assets, prompts, and recorded settings. Videos and the music preview play directly on GitHub; images use PixVerse CDN URLs. Original media URLs are retained in [showcase data](showcase.json).

## Choose an example

| No. | Example | CLI | MCP |
|---|---|---|---|
| SC-01 | <a href="#sc-01-desert-road-at-sunset">Desert road at sunset</a> | `video generate` | `video_generate` |
| SC-02 | <a href="#sc-02-lakeside-camping-coffee">Lakeside camping coffee</a> | `video from-image` | `video_from_image` |
| SC-03 | <a href="#sc-03-flower-shop-from-day-to-night">Flower shop from day to night</a> | `video f2v` | `video_f2v` |
| SC-04 | <a href="#sc-04-mountain-hiking-with-three-references">Mountain hiking with three references</a> | `video fusion` | `video_fusion` |
| SC-05 | <a href="#sc-05-continue-shaping-a-pottery-cup">Continue shaping a pottery cup</a> | `video extend` | `video_extend` |
| SC-06 | <a href="#sc-06-widen-a-lighthouse-coastline">Widen a lighthouse coastline</a> | `video expand` | `video_expand` |
| SC-08 | <a href="#sc-08-improve-the-animation-resolution">Improve the animation resolution</a> | `video upscale` | `video_upscale` |
| SC-09 | <a href="#sc-09-add-gentle-rain-sounds">Add gentle rain sounds</a> | `video sound-effect` | `video_sound_effect` |
| SC-12 | <a href="#sc-12-animate-a-character-with-a-dance-reference">Animate a character with a dance reference</a> | `video mimic` | `video_mimic` |
| SC-13 | <a href="#sc-13-a-short-lifestyle-message">A short lifestyle message</a> | `video lipsync` | `video_lipsync` |
| SC-14 | <a href="#sc-14-a-welcoming-brand-introduction">A welcoming brand introduction</a> | `video avatar` | `video_avatar` |
| SC-16 | <a href="#sc-16-midnight-haunts-music-video">Midnight Haunts music video</a> | `agent mv` | `agent_mv` |

## Recreate an example

- Read only the selected example. Complete recorded settings are available in [showcase data](showcase.json), under its case ID.
- Download the linked input assets and upload them to the active account. Use the new IDs returned by that connection. Historical account-bound IDs and webhook IDs are omitted.
- Recorded settings use historical Platform field names and are not ready-to-submit MCP arguments. Map them through the connected tool's input schema or the installed CLI's `--help`; preserve explicit `false`, zero, reference names, and input order.
- Obtain a current voice for TTS.
- Known request fields are preserved; missing historical fields are not invented. Original files, prompts, settings, and output videos are retained. A new run may differ, even with the same seed.
- Viewing examples does not authorize generation. Submit only within the user's requested scope and budget, and retain accepted task IDs when querying results.

## Examples

## SC-01 Desert road at sunset

CLI: `pixverse-api video generate` · MCP: `video_generate`

### Inputs

Text only; no input media.

### Original prompt

> A single continuous cinematic wide shot of one vintage off-road vehicle driving steadily along a winding desert road at sunset. The vehicle remains on the road with realistic wheel contact, distant dunes stay stable, a modest trail of dust follows behind. Smooth tracking camera, natural golden light. No cuts, no other vehicles or people, no text or logos.

### Recorded settings

```json
{
  "negative_prompt": "",
  "model": "v6-max",
  "aspect_ratio": "16:9",
  "quality": "720p",
  "duration": 8,
  "motion_mode": "normal",
  "seed": 661002,
  "water_mark": false,
  "generate_audio_switch": false
}
```

### Original example video

https://github.com/user-attachments/assets/b3691e2e-10b8-405c-8b42-ac06ae758a4f

## SC-02 Lakeside camping coffee

CLI: `pixverse-api video from-image` · MCP: `video_from_image`

### Inputs

![Camp image](https://media.pixverse.ai/openapi%2Fdb61b438-68d5-4740-a409-61c4a48e0c5e_747fd35610f63e434951214e17b21177_auto.png)

### Original prompt

> Animate this exact lakeside camp photo in one continuous locked camera shot. The same seated camper slowly tilts the same metal coffee pot and pours a thin coherent stream into the same mug on the table, then returns the pot upright. Preserve the hands, mug handle, tent, lake and mountains, realistic gravity, no sudden object changes, no extra people, no text.

### Recorded settings

```json
{
  "negative_prompt": "",
  "model": "v6-max",
  "quality": "720p",
  "duration": 8,
  "motion_mode": "normal",
  "seed": 661004,
  "water_mark": false,
  "generate_audio_switch": false
}
```

### Original example video

https://github.com/user-attachments/assets/520867da-94eb-415d-a80f-4fa796b70ea2

## SC-03 Flower shop from day to night

CLI: `pixverse-api video f2v` · MCP: `video_f2v`

### Inputs

![First frame](https://media.pixverse.ai/openapi%2F8184b180-1982-4959-8bf2-e1b9668105ae_69ff311e7e4434e235b82c3188352583_auto.png)

![Last frame](https://media.pixverse.ai/openapi%2Fc95566eb-33d8-4899-b494-7853702e0b9b_e9053a0618d0cb2e05bc4814df754409_auto.png)

### Original prompt

> One seamless locked-off shot of the same flower shop. Daylight gradually fades through dusk into blue-hour night while the existing shop interior lights and wall lanterns gently illuminate, arriving precisely at the final frame. Keep door, windows, plants, flowers, awning, architecture and camera composition stable. No people, no cuts, no text.

### Recorded settings

```json
{
  "negative_prompt": "",
  "model": "v6",
  "quality": "720p",
  "duration": 8,
  "motion_mode": "normal",
  "seed": 661007,
  "water_mark": false,
  "generate_audio_switch": false,
  "play_bgm": false
}
```

### Original example video

https://github.com/user-attachments/assets/dd295117-d037-4883-9eab-58d886f1bcb9

## SC-04 Mountain hiking with three references

CLI: `pixverse-api video fusion` · MCP: `video_fusion`

### Inputs

![Person reference: person](https://media.pixverse.ai/openapi%2F0f159618-0097-421b-aaed-29592ceb050d_17fa6bd96bc37909ec2b1d15b592de61_auto.png)

![Jacket reference: item](https://media.pixverse.ai/openapi%2F45956e7e-015a-4957-8aa5-279f1c8eaa1d_7b01f4de536ea2f2ff2127e55588c48d_auto.png)

![Location reference: place](https://media.pixverse.ai/openapi%2Fd1b1acd6-f407-468b-aa99-82fe4decbaab_494ee7d153c9b61818af5c119a892762_auto.png)

### Original prompt

> At @place , @person wears @item and walks slowly along the gravel path near the wooden railing, then gently turns toward the camera. Preserve his face, curly hair, body shape, the burnt-orange jacket with charcoal zippers, and the distant mountain landscape. Stable realistic footing and natural movement, one continuous shot, no other people, no logos or text.

### Recorded settings

```json
{
  "negative_prompt": "",
  "model": "v6",
  "quality": "720p",
  "duration": 8,
  "seed": 661011,
  "water_mark": false,
  "generate_audio_switch": false,
  "image_references": [
    {
      "ref_name": "person"
    },
    {
      "ref_name": "item"
    },
    {
      "ref_name": "place"
    }
  ],
  "aspect_ratio": "16:9"
}
```

### Original example video

https://github.com/user-attachments/assets/5fa1626a-dc35-4a7c-87eb-223ee15c7b78

## SC-05 Continue shaping a pottery cup

CLI: `pixverse-api video extend` · MCP: `video_extend`

### Inputs

https://github.com/user-attachments/assets/d01a64d3-9f72-41e0-ba76-4594af5d333e

### Original prompt

> Continue the same uninterrupted close shot for five seconds. The same potter gently refines the same one clay cup on the same spinning wheel. Both hands maintain physically plausible contact; the continuous circular rim slowly becomes smooth and even. Preserve one cup, correct fingers, wheel rotation direction, body, studio, lighting and camera position throughout. Natural slow movements, no cuts or added objects.

### Recorded settings

```json
{
  "model": "v6",
  "duration": 5,
  "quality": "720p",
  "motion_mode": "normal",
  "generate_audio_switch": false,
  "water_mark": false,
  "seed": 631102,
  "negative_prompt": "extra fingers, fused hands, floating hands, broken cup, extra cups, warped rim, reversed wheel, jump cut, text, logos"
}
```

### Original example video

https://github.com/user-attachments/assets/93917274-02ea-43d2-b9c5-58de327aadcb

## SC-06 Widen a lighthouse coastline

CLI: `pixverse-api video expand` · MCP: `video_expand`

### Inputs

https://github.com/user-attachments/assets/1003b4da-0a15-4f0c-9eae-0bed23c851b3

No generation prompt was supplied in the recorded request.

### Recorded settings

```json
{
  "quality": "720p",
  "aspect_ratio": "16:9"
}
```

- No prompt or seed was supplied in the recorded request.

### Original example video

https://github.com/user-attachments/assets/bcf2daed-b29e-4872-a7b8-7395c9d8ba02

## SC-08 Improve the animation resolution

CLI: `pixverse-api video upscale` · MCP: `video_upscale`

### Inputs

https://github.com/user-attachments/assets/9c423403-da08-40a5-8695-444934f9d170

No generation prompt was supplied in the recorded request.

### Recorded settings

```json
{
  "seed": 731201
}
```

- This is the original API upscale result, not the locally downscaled 720p derivative.

### Original example video

https://github.com/user-attachments/assets/ffeb68fe-134e-4fd3-99c7-fdac4c92d219

## SC-09 Add gentle rain sounds

CLI: `pixverse-api video sound-effect` · MCP: `video_sound_effect`

### Inputs

https://github.com/user-attachments/assets/f6a87eb7-d08f-4628-96e8-6ebc96824a98

### Original prompt

> Natural rainfall pattering softly against the window glass and outside on wet ground, gentle rain ambience and a faint breeze in the garden. Continuous realistic sound, no thunder, speech or music.

### Recorded settings

```json
{
  "original_sound_switch": false,
  "seed": 631202,
  "water_mark": false
}
```

### Original example video

https://github.com/user-attachments/assets/f5b6e4b9-5720-4ac9-a3b9-ac64ca653537

## SC-12 Animate a character with a dance reference

CLI: `pixverse-api video mimic` · MCP: `video_mimic`

### Inputs

![Target character](https://media.pixverse.ai/openapi%2F0825d910-3ae6-4f48-a871-0c92f069f806_46ed42e912199da640160b154340d39b_auto.png)

https://github.com/user-attachments/assets/bf6111d7-f0d9-446b-9b56-756ad98cccf2

No generation prompt was supplied in the recorded request.

### Recorded settings

```json
{
  "quality": "720p",
  "water_mark": false
}
```

- No prompt was used. The original optional request fields were not fully retained; a response seed is not treated as an explicit request seed.

### Original example video

https://github.com/user-attachments/assets/bc15204f-31b2-42f0-9198-427e997f10f9

## SC-13 A short lifestyle message

CLI: `pixverse-api video lipsync` · MCP: `video_lipsync`

### Inputs

https://github.com/user-attachments/assets/8a223b71-7b4e-4be3-ab78-590f0c0e1596

### Original speech text

> A gentle morning routine can make the whole day feel different. Open the curtains, take a deep breath, and leave a little time for something you love.

### Recorded settings

```json
{
  "water_mark": false
}
```

- The original voice was Lyan. Query a currently available voice instead of copying its historical numeric ID.

### Original example video

https://github.com/user-attachments/assets/e3b27969-e6b7-4621-b7df-45da9bc8983e

## SC-14 A welcoming brand introduction

CLI: `pixverse-api video avatar` · MCP: `video_avatar`

### Inputs

![Presenter image](https://media.pixverse.ai/openapi%2F97428e1f-8bb7-4796-adc0-52b502630d28_eb4efbb4ec17f473072afd67e124734e_auto.png)

### Original prompt

> The presenter looks into the camera and speaks naturally with a welcoming expression, gentle small nods, natural blinks and restrained gestures; keep her face unobstructed and preserve the original person, clothing and background.

### Recorded settings

```json
{
  "water_mark": false
}
```

The original Chinese speech text is retained verbatim in [showcase data](showcase.json).

- The original demo uses Chinese TTS and the historical Jessica Anne Bogart voice. Query a suitable voice on the active connection; the original full request was not retained.

### Original example video

https://github.com/user-attachments/assets/8fc6c4ce-0b21-4983-a17c-4cb38c5cbb7c

## SC-16 Midnight Haunts music video

CLI: `pixverse-api agent mv` · MCP: `agent_mv`

### Inputs

![Character reference](https://media.pixverse.ai/openapi%2Fc40a2ad3-97c6-4077-aa49-9545a1576105_5c06cd2cbbeb139efcb7ff5ab24e0068_auto.png)

Music reference preview (unmute to listen). For reproduction, use the original MP3 in [showcase data](showcase.json).

https://github.com/user-attachments/assets/e177583c-8aab-4087-a229-5831800f1d89

### Original prompt

> A playful spooky Halloween music video featuring the reference character and a moonlit ghost parade.

### Recorded settings

```json
{
  "mv_agent_type": "vibe_mv_v3_custom",
  "mv_style": "Midnight Haunts",
  "music_style": "",
  "lip_sync_switch": true,
  "preserve_outfit": true,
  "caption_switch": false,
  "instrumental_switch": false,
  "quality": "720p",
  "aspect_ratio": "9:16",
  "seed": 20261030,
  "water_mark": false
}
```

- V3 Custom music video. Audio verification is asynchronous; no separate verification tool is required. Style availability is validated by Platform.

### Original example video

https://github.com/user-attachments/assets/9f17f892-a36b-463f-ac31-33c1721986ef

## Video templates

The original collection has no video-template example. Discover available templates and their required inputs before proposing a template case. No example video is claimed here.
