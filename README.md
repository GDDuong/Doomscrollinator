<div align="center">
  <img src="extension/icons/128.png" alt="A pixel skull with red horns and lime green eyes" width="96">
  <h1>Doomscrollinator</h1>
  <p><strong>Automating the one physical activity you had left.</strong></p>
  <p><a href="https://github.com/GDDuong/Doomscrollinator/releases/latest"><strong>Download latest release</strong></a> · <a href="https://github.com/GDDuong/Doomscrollinator/releases">All releases</a> · <a href="extension/PRIVACY.md">Privacy</a></p>
</div>

I got tired of scrolling through short videos, so I asked AI to help me make the problem worse. 💀

Doomscrollinator is a desktop Chrome extension that moves to the next video when the current one finishes. It works with **YouTube Shorts, TikTok, Instagram Reels and Facebook Reels**. Regular YouTube videos are safe. You can still watch a three-hour Minecraft storage tutorial in peace.

## Yes, I vibe-coded this

**I used ChatGPT and OpenAI Codex throughout development.** I came up with Doomscrollinator, chose the features and tested it in my browser. AI wrote much of the extension code, helped debug it, wrote automated tests and documentation, and set up the GitHub Actions release workflow.

My biggest contribution to quality assurance was being too impatient to watch an entire TikTok. 💀 I dragged the progress bar to the end and noticed that auto-scroll stopped working. That clue helped us track down a 650 ms window where the extension ignored loops after any input. Codex changed the logic and added tests for fast-forwarding and rewinding.

The [automated tests](tests/) simulate feeds. They can catch bugs like that one, but a site update can still break things on your account. If something goes wrong, [tell me what you clicked](https://github.com/GDDuong/Doomscrollinator/issues/new). Apparently that part matters.

**Does AI watch my feed?** No. Doomscrollinator runs locally in Chrome. It uses the page’s video player and controls to decide when to scroll. It doesn’t send your videos or viewing history to an AI service. See the [privacy notes](extension/PRIVACY.md).

## Give your thumbs the day off

1. Download the **Doomscrollinator-vX.Y.Z.zip** asset from [Releases](https://github.com/GDDuong/Doomscrollinator/releases/latest). Extract it somewhere permanent.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the extracted folder containing `manifest.json`. If you cloned this repo, select the [extension](extension/) folder.
4. Refresh your open video tabs, pin the little skull and play a video.

**Updating?** Replace the files in the folder you already loaded, hit **Reload** on the extension card and refresh the video tabs. Two copies of Doomscrollinator will fight over the same video. Neither one has a job to get back to.

## Choose your level of commitment

| Plays per video | What you tell yourself |
| --- | --- |
| 1× | “I’ll just watch one.” |
| 2× | “Wait, what did he say?” |
| 3× | “I’m learning the choreography.” |

Click the skull to change the play count, switch individual platforms on or off, or shut the whole thing down. Pausing a clip, switching tabs or typing a comment suspends auto-scroll.

### Settings

The master switch above the categories pauses auto-scroll and ad skipping without clearing your choices.

- **Platforms** — Turn each feed on or off.
- **Playback** — Choose a default in the popup or Settings. Give individual feeds their own play count or select **Use default** to follow the popup again.
- **Ad skipper** — Set the master switch and choose which feeds skip ads. You can keep scrolling on TikTok while letting its ads play.
- **Statistics** — Review estimated time saved and skips per feed. Pause counting or reset totals independently of playback.

### Ad skipper

Enabled by default. When Doomscrollinator spots an ad, it tries to scroll past it. The ad still loads, and you might hear the opening line of a mobile game ad before it disappears. The feature only runs inside the four supported feeds. It leaves regular YouTube, other sites and sponsor segments inside creator videos alone.

### Statistics, for tax purposes

**Settings** shows confirmed ad skips and estimated time saved by platform. If an ad had 24 seconds left and you were watching at 2× speed, you get 12 seconds back. If the duration is unknown, you get credit for the skip and zero seconds.

What you do with those 12 seconds is your business. We both know it’s another video.

Preferences and totals stay in your Chrome profile. You can pause counting or reset the stats. No account, server or viewing history required. See the [privacy notes](extension/PRIVACY.md). For questions about this GitHub build, [open an issue](https://github.com/GDDuong/Doomscrollinator/issues).

## Help, I’ve seen this TikTok seven times

Check that you picked **1×**. Then open the popup and look at the bottom line. The timer should move while the clip plays. If it says **Waiting for player**, refresh the page. If it says **Couldn’t advance**, check whether the site’s Next button works and disable any other auto-scroller.

Yes, you can drag the progress bar to the last second to test it. We know you weren’t going to watch the full 47-part story time. 💀

Version 1.3.1 keeps tracking after fast-forwarding, handles delayed TikTok restarts and uses the sites’ own controls and feed elements. It sends no simulated keys or wheel events. Sites change their layouts, so bugs can still happen. [Report one](https://github.com/GDDuong/Doomscrollinator/issues/new) with your Chrome version, the feed, your play count and the popup status. Please leave out private account details.

## The fossil record

Read the [full changelog](CHANGELOG.md) for fixes, permissions, known limitations and technical notes on each release commit.

| Version | What happened |
| --- | --- |
| [v1.4.0](https://github.com/GDDuong/Doomscrollinator/releases/tag/v1.4.0) | Cleaner popup, four settings categories and per-platform ad and replay controls. |
| [v1.3.1](https://github.com/GDDuong/Doomscrollinator/releases/tag/v1.3.1) | TikTok learned to let go. Direct feed navigation and live playback status. |
| [v1.3.0](https://github.com/GDDuong/Doomscrollinator/releases/tag/v1.3.0) · Legacy | Added a settings page and a scoreboard for avoided ads. |
| [v1.2.0](https://github.com/GDDuong/Doomscrollinator/releases/tag/v1.2.0) · Legacy | Added Ad skipper. |
| [v1.1.0](https://github.com/GDDuong/Doomscrollinator/releases/tag/v1.1.0) · Legacy | Added Instagram and Facebook Reels. Updated TikTok navigation. |
| [v1.0.0](https://github.com/GDDuong/Doomscrollinator/releases/tag/v1.0.0) · Legacy | YouTube Shorts and TikTok. The beginning of the end. |

## Run the checks

See [Contributing](CONTRIBUTING.md) for how to document a commit, push or release.

With Node.js 20 or newer, run these from the repo root. No dependency install needed.

```sh
node tests/feed.cjs
node tests/tiktok.cjs
node tests/popup.cjs
node tests/worker.cjs
```

These tests simulate browser events, layouts and Chrome storage. Live feeds can differ by account, language and site update.

## Uninstall

Go to `chrome://extensions` and click **Remove**. Your thumbs will be notified of their return to work.
