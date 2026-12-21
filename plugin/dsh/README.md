# PixVerse for DeepSeek Harness

English | [简体中文](README.zh-CN.md)

Create a single shot from two photos in DeepSeek Harness (DSH), or ask your agent to plan, generate and edit a complete promo.

| How would you like to start? | Guide |
| --- | --- |
| Ask an agent to install PixVerse | [Agent quick start](#agent-quick-start) · Copy one request |
| Install it yourself | [Manual setup](#manual-setup) · Add the index in Discover |
| Start creating | [Usage guide](#usage-guide) · Make a first video or run a batch |

Choose one setup path. Both require Git and DSH Desktop `0.2.1-rc.4`, `0.3.0-rc.3` or `0.3.0-rc.4`. Already installed? [Check how to update](#updating-and-moving-from-a-previous-installation).

## Agent quick start

Send this to an agent that can operate DSH Desktop on your computer.

```text
Install and enable the PixVerse video plugin in DeepSeek Harness Desktop.
If it is already installed, just report its version and whether it is enabled.
Otherwise, enable custom plugin indexes and add or select this index in Plugins → Discover.
https://raw.githubusercontent.com/PixVerseAI/enterprise/dsh-index/index.json
Verify the source is PixVerseAI/enterprise, folder plugin/dsh.
Install only this plugin. Skip the CLI, skill and MCP.
Report the version and where I can connect my account. Do not read keys or generate videos.
```

Once enabled, [connect your account](#connect-your-account). If your agent cannot operate the desktop, follow the steps below.

## Manual setup

### 3-step quick start

1. **Add the PixVerse index once.** In **Plugins → Installed → Experimental plugins**,
   turn on **Custom plugin indexes**. Open **Discover → Add index source**.
   If you already have a source, use the index menu → **Manage index sources**.
   Paste this URL and select **Add**.

   ```text
   https://raw.githubusercontent.com/PixVerseAI/enterprise/dsh-index/index.json
   ```

2. **Install the plugin.** Select **PixVerse Enterprise**, search for **PixVerse**,
   and check that the source is `PixVerseAI/enterprise`, folder `plugin/dsh`.
   Confirm installation and enable the plugin.
3. [Connect your account](#connect-your-account) and check your balance.

**Can't find PixVerse?** Discover searches the selected index. Select **PixVerse Enterprise** and refresh.

### Connect your account

Whichever path you chose, enter your production OpenAPI key for the selected region in **PixVerse → Home → Set up**. Keep it out of chat. The plugin downloads and verifies its runtime on first use. No separate Python or CLI installation is needed.

**Check your setup.** Verify PixVerse is enabled under **Plugins → Installed**, then check your region and credit balance on the PixVerse home screen. You can do this without generating a video. This guide covers **1.1.9**. Discover may offer an earlier version.

## Usage guide

[Generate your first video](#generate-your-first-video) · [Compare modes](#try-a-different-shot) · [Plan a promo](#choose-generation-preferences) · [Set a budget](#run-a-sequence-on-a-budget)

### Generate your first video

Start with two photos of the same flower shop. Keep the camera still and let
eight seconds pass between afternoon and the moment the lights come on.

| First frame · afternoon | Last frame · blue hour |
| --- | --- |
| ![Flower shop in daylight](./docs/images/flower-shop-day.jpg) | ![The same shop with its lights on](./docs/images/flower-shop-night.jpg) |

[Watch the 8-second shot](https://media.pixverse.ai/openapi%2F3a4bc830-aed1-44d1-b4ba-198420add93b.mp4)

Open **PixVerse → Home → Use template** in a chat. The flower shop card
already has both frames. Try this prompt.

> Keep the camera still. As daylight fades, switch on the lanterns one by one.
> Wait a beat, then let a warm glow spill from the windows onto the pavement.

Choose **8 seconds** and send the card. By default, DSH shows the estimated
cost before you approve the request. Generating a video spends credits. If a session or daily budget covers the request, submission incurs charges automatically without another approval.
Open **Tasks** to watch it, copy its link, or download it.

For another take, choose **Edit again** and try “Start with the windows.
Save the lanterns for the last second.” Sending the new take creates a
separate paid request. Both versions stay in **Tasks**.

### Try a different shot

| Mode | What you control | Example |
| --- | --- | --- |
| Text to video | Describe the scene and camera movement. | [Follow a car into the sunset](https://media.pixverse.ai/openapi%2F15d6be23-046c-4efe-ba25-67eec1b2f497.mp4) |
| Image to video | One photo sets the opening frame. | [Pour coffee at a campsite](https://media.pixverse.ai/openapi%2F152e8504-ce1e-46a6-ae08-316fcbb0cbc1.mp4) |
| First & last | Two photos set the opening and closing frames. | [Take the flower shop from day to night](https://media.pixverse.ai/openapi%2F3a4bc830-aed1-44d1-b4ba-198420add93b.mp4) |
| Multi-reference video | Combine a subject, outfit, place or movement. V7 also accepts video and audio. | [Dress a hiker for the trail](https://media.pixverse.ai/openapi%2F2396b6f7-a134-4ff0-8249-c7579c2fb43e.mp4) |

Choosing several images in **Image to video** brings up a mode picker.
Choose **First & last** for two endpoints or **Multi-reference video** for
creative references. Both keep your prompt and the selected images.
Use **ⓘ** to compare modes, or **Examples → Use in chat** to start from a sample.

### Choose generation preferences

For a new film, start with the brief. You can leave the shots to the agent.

> Plan a 30-second landscape promo for a flower shop, from the first delivery
> to closing time. Use natural light, music and captions. Start with a
> storyboard and stop before generating.

Discuss the subject, length, aspect ratio, style, music and captions in chat.
The agent asks about missing details before planning the shots.

**Generation preferences** appears only if you have never saved your defaults.
Choose the model, resolution and clip audio, then select **Save and continue**.
Saving all three as automatic also completes setup. New projects use your
preferences without asking again, even after a restart. **Plan only** keeps the conversation going without saving or submitting a generation. Change them under
**PixVerse → Settings → Generation preferences**. Existing projects keep
their settings. Clip audio is separate from music added during editing.

Manual creation cards use their displayed settings. V7 omits negative prompts,
so describe what you want to see in the main prompt.

### Run a sequence on a budget

> Use up to 1,000 PixVerse credits in this chat for the planned shots. Tell me
> what you submitted and how many credits remain.

Approve the total in DSH or open **PixVerse → Settings → Generation budget**.
On the first fee card, choose a scope, then submit a preset or custom total.
That authorizes the budget **and runs the current request**.

| Scope | When DSH asks again |
| --- | --- |
| Per request (default) | Before each paid request, including a batch. |
| Session | One total covers this chat. Other chats keep their own approvals. |
| Daily | Chats on this device share a total until local midnight. Daily renewal is off by default. |

**Quotes are free. Generating costs credits.** The agent automatically submits requests covered by your budget without asking again.

For example, imagine you have 3,848 credits left in your daily budget for a 30-second promo.

| Stage | Example cost summary |
| --- | --- |
| Quote | Five 6-second shots, estimated at 960 credits total. No charge yet. |
| Submission | Automatically submitted under the daily budget. Receipts show 960 credits charged and 2,888 remaining. |

To review the plan first, say “Show me the storyboard and quote. Stop before generating.”

The panel shows remaining credits. Adjust the **total** or disable the budget
there. Switching scope replaces the prior authorization. Changing keys or
regions clears it. Estimates are reserved before submission and updated from
receipts. Refunds do not automatically refill the local budget. Check the
platform bill for final charges.

**If pricing is unavailable**, automation pauses by default. The advanced
override requires a second confirmation and permits one unquoted task at a
time during a quote outage. That task can exceed the remaining limit.
Unknown charges or overruns stop further automatic submissions.

## If you get stuck

- **Queue full (500044).** With a budget, a quoted task explicitly rejected
  for capacity is re-quoted and retried up to six times. A changed price,
  cancellation or unknown result stops the sequence. Check **Tasks** before
  resending anything.
- **Where is my edit?** For local editing, ask the agent to export under
  `./pixverse-output` in the current DSH workspace. Other locations may need file approval.
- **Workflow inputs.** Ask “Find a pet template that accepts a photo and a
  name. Show the inputs and price before generating.” Availability varies by region.
- **Voice or duration rejected.** Choose an available voice or upload audio.
  Image avatars accept 30–200 characters for text-to-speech. For a template,
  use a duration it supports.

## Updating and moving from a previous installation

For an **index install**, refresh **PixVerse Enterprise** in Discover and select **Update**.

For a **ZIP or registry install**, save drafts and back up `~/.dsh/pixverse` and your profile
settings. If you use a custom `historyFile`, also back up its directory.
Disable and uninstall the old plugin, keep its data, then follow the
[manual setup steps](#manual-setup) in the same profile. Enable only one copy.

Keep the attribution in `showcase.json` when redistributing the plugin.

[Runtime and platform notes](https://github.com/PixVerseAI/enterprise/releases/tag/dsh-v1.1.1) · [Development guide](https://github.com/PixVerseAI/enterprise/blob/main/docs/development.md#native-dsh-development)
