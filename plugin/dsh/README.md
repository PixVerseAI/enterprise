# PixVerse for DeepSeek Harness

Turn a quiet afternoon into blue hour in eight seconds. In DeepSeek Harness,
you choose the first and last frames and tell PixVerse what happens in between.

| First frame · afternoon | Last frame · blue hour |
| --- | --- |
| ![Flower shop in daylight](https://media.pixverse.ai/openapi%2F8184b180-1982-4959-8bf2-e1b9668105ae_69ff311e7e4434e235b82c3188352583_auto.png) | ![The same shop with its lights on](https://media.pixverse.ai/openapi%2Fc95566eb-33d8-4899-b494-7853702e0b9b_e9053a0618d0cb2e05bc4814df754409_auto.png) |

[Watch the 8-second shot](https://media.pixverse.ai/openapi%2F3a4bc830-aed1-44d1-b4ba-198420add93b.mp4) · [Try it in DSH](#generate-your-first-video)

## 3-step quick start

Use DSH Desktop `0.2.1-rc.4`, `0.3.0-rc.3`, or `0.3.0-rc.4` with Git installed.
If you installed PixVerse from a ZIP or registry, [migrate first](#updating-and-moving-from-a-previous-installation).

1. In **Plugins → Installed → Experimental plugins**, enable **Custom plugin indexes**.
   Open **Discover → Add index source** and paste this URL.

   ```text
   https://raw.githubusercontent.com/PixVerseAI/enterprise/dsh-index/index.json
   ```

2. Select **PixVerse Enterprise → PixVerse**, then install and enable it.
   On first use, the plugin downloads and verifies the runtime. No separate CLI or Python setup is needed.
3. Open **PixVerse → Home → Set up**. Save your PixVerse Platform production
   OpenAPI key there, never in chat. Check the active region and balance.

## Generate your first video

In a chat, open **PixVerse → Home → Use template**. Both photos are already
on the flower shop card. Try changing the prompt to this:

> Keep the camera still. As daylight fades, switch on the lanterns one by one.
> Wait a beat, then let a warm glow spill from the windows onto the pavement.

Choose **8 seconds**, send the card, and review the credit estimate.
Confirm to start. Open **Tasks** to watch the result, copy its link, or download it.

For a second take, choose **Edit again** and try “Start with the windows.
Save the lanterns for the last second.” Both versions stay in **Tasks**.
You’ll see a new estimate before you confirm.

## Try a different shot

| Start with | Try this in chat | Example |
| --- | --- | --- |
| Just a sentence | “Use PixVerse to follow a car down a desert road as the sun slips behind the hills.” | [Sunset drive](https://media.pixverse.ai/openapi%2F15d6be23-046c-4efe-ba25-67eec1b2f497.mp4) |
| One photo | “Animate this campsite photo. Slowly pour coffee into the mug. Keep the lake and tent still.” | [Lakeside coffee](https://media.pixverse.ai/openapi%2F152e8504-ce1e-46a6-ae08-316fcbb0cbc1.mp4) |
| Three references | “Show this hiker wearing this orange jacket on this mountain trail.” | [Mountain hike](https://media.pixverse.ai/openapi%2F2396b6f7-a134-4ff0-8249-c7579c2fb43e.mp4) |

In **PixVerse → Examples**, choose **Use in chat** to load the materials and
prompt together. Replace a reference to see how it changes the shot.

For a **Workflow template**, ask in chat: “Find a pet template that takes
a photo and a name. Show me the inputs and cost before generating.”
Available templates vary by region.

## If you get stuck

- **Voice unavailable?** Choose a voice from the list or upload audio. In all regions,
  image avatars need 30–200 characters for text-to-speech.
- **Duration rejected?** Check the template’s listed length and adjust the duration.
- **No result yet?** Check **Tasks** and credit usage before resending. A new
  request can cost credits even if the first video is still processing.

## Updating and moving from a previous installation

For an **index install**, refresh **PixVerse Enterprise** in Discover and select **Update**.

For a **ZIP or registry install**, save drafts and back up `~/.dsh/pixverse` and your profile
settings. If you use a custom `historyFile`, back up its directory instead.
Disable and uninstall the old plugin, keep its data, then follow the
[quick start](#3-step-quick-start) in the same profile. Enable only one copy.

Keep the attribution in `showcase.json` when redistributing the plugin.

[Runtime and platform notes](https://github.com/PixVerseAI/enterprise/releases/tag/dsh-v1.1.1) · [Development guide](https://github.com/PixVerseAI/enterprise/blob/main/docs/development.md#native-dsh-development)
