# Doomscrollinator

Your thumbs are on paid leave. 💀

## Install in desktop Chrome

1. Extract the ZIP into a folder you plan to keep. On Windows, use **Extract All**.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked**. Select the extracted folder that contains `manifest.json`.
4. Refresh any open YouTube or TikTok tabs. Open a Short or a TikTok feed and start a video.
5. For quick access, open Chrome’s Extensions menu and pin Doomscrollinator.

Chrome loads this extension from that folder. If you move or delete it, you’ll have to load it again.

## Controls

Auto-scroll starts **on** for both sites. Click the pixel skull in Chrome’s toolbar to switch everything off or disable just one site. **Plays per video** controls how many times a clip plays before advancing. Choose 1× for one play, 2× for a replay or 3× for “wait, what did I just watch?”

The popup shows how many scroll commands the extension has sent since this page loaded. A site can ignore a command. Reloading the tab resets the counter.

## Where it works

- YouTube Shorts at `/shorts/`. Regular YouTube watch pages are ignored.
- TikTok’s desktop home, For You, Following and Friends feeds, plus individual video pages with a next control.
- A visible, finite video must finish or loop back to the beginning. The extension waits while the tab is hidden or you’re typing in a text field. Pausing a video does not trigger a scroll.
- Live streams and photo slideshows without a normal video ending are outside the scope of this version.

If a clip repeats unexpectedly, check the popup switches and play count, click the page outside any comment box, and refresh. Disable any other automatic scrolling feature if clips get skipped. Some layouts hide the next button or ignore simulated key presses. Both platforms can change their page layouts.

## Privacy and removal

Only your four preferences are saved locally. No history, accounts, telemetry, network requests or remote scripts. The extension loads on the two desktop sites so it can detect navigation into a feed without a full page reload. It uses Chrome’s storage permission.

Remove it from `chrome://extensions` using **Remove**. Your thumbs have been reinstated.
