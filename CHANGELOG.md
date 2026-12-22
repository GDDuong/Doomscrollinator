# Doomscrollinator changelog

[Download the latest version](https://github.com/GDDuong/Doomscrollinator/releases/latest) · [All releases and ZIP checksums](https://github.com/GDDuong/Doomscrollinator/releases)

## [v1.4.0](https://github.com/GDDuong/Doomscrollinator/releases/tag/v1.4.0) · My settings needed a settings page

I organized the one part of my screen time I could control. 💀

### Redesigned popup and settings

- Check the active tab, switch platforms, set the default replay count and view skip totals in a compact popup.
- Open Settings to find **Platforms**, **Playback**, **Ad skipper** and **Statistics**. The Auto-scroll switch above the categories pauses all feeds while remembering your preferences.
- Statistics now has its own page with a breakdown by platform, estimates for time saved and separate controls to pause counting or erase totals.

### Per-platform controls

- Leave Ad skipper on globally and opt out on individual platforms without disrupting normal scrolling. Turning a platform off pauses its ad skipping too. Switching it back on restores its prior choice.
- Override the default play count on any feed. For example, play Shorts once and TikTok twice. Choose **Use default** to follow the popup again.
- Ad skipper still scrolls past detected ads after they load. It has no effect on regular YouTube or other websites.

### Upgrading and verification

- Update in place to preserve existing switches, play count and local totals. Each platform starts with ad skipping allowed under the existing master switch and inherits the default play count. No new Chrome permissions.
- Passed 273 feed simulations and 46 TikTok simulations plus popup, category navigation, settings and storage tests. These checks do not verify live platform layouts.

[Compare v1.3.1 with v1.4.0](https://github.com/GDDuong/Doomscrollinator/compare/v1.3.1...v1.4.0)

## [v1.3.1](https://github.com/GDDuong/Doomscrollinator/releases/tag/v1.3.1) · I have already seen this TikTok

You can finally fast-forward to the last second to check if this thing works. 💀

### Fixed on TikTok

- **Fast-forwarding near the end.** A 650 ms pause in loop detection after every input could hide the end of a video. Dragging the progress bar or skipping forward with the keyboard now keeps end detection active. Releasing the pointer after the clip ends no longer cancels a queued advance.
- **Rewinds and replay counts.** A manual drag back to the start should keep you on the clip. Seeking forward preserves the selected number of plays. Typing in a comment still suspends scrolling, while focusing a volume slider no longer does.
- **Buffering and reused players.** The extension remembers a restart while playback buffers at zero. It checks TikTok’s clip identity so a new video in the same player does not inherit the previous video’s pending advance.
- **Native looping.** Near the end of the final requested play, the extension can temporarily turn off the player’s loop flag so Chrome reports the end. It restores the flag on completion or cancellation.

### Navigation and diagnostics

All four platforms now use site controls, adjacent feed items or the feed’s own scrolling container. The simulated Down Arrow fallback is gone. If TikTok’s Next button is temporarily disabled, the extension retries before reporting a stall.

The popup shows TikTok’s current play number and playback time, along with states such as **Paused**, **Advancing** and **Couldn’t advance**. No new permissions are required.

### Verification

261 general feed simulations and 46 TikTok-specific simulations passed, along with popup, settings and storage checks. These tests use simulated pages. Live TikTok layouts remain unverified.

[Compare v1.3.0 with v1.3.1](https://github.com/GDDuong/Doomscrollinator/compare/v1.3.0...v1.3.1) · [Technical notes on the commit](https://github.com/GDDuong/Doomscrollinator/commit/be1098e46988f39a20c798bc8e2f19f7151fbb28#commitcomment-216348804)

## [v1.3.0](https://github.com/GDDuong/Doomscrollinator/releases/tag/v1.3.0) · Legacy · The receipt for your free time

You saved 12 seconds. We both know where they went. 💀

### Added

- **Settings page.** Open Settings from the popup or Chrome’s extension options. Manage the four feeds, plays per video, Ad skipper and statistics in one place.
- **Ad statistics.** The popup shows all-time confirmed skips and estimated playback time saved. Settings breaks the totals down by platform. These totals survive browser restarts and stay separate from the tab’s session counter.
- **Storage controls.** Pause counting without losing existing totals, reset the statistics after confirmation, or restore default preferences while keeping the counters.

### How the numbers work

A skip counts only when a different foreground clip starts playing after the attempt. A failed click, manual swipe or ordinary end-of-video scroll earns no credit. Slow transitions may go uncounted.

The estimate divides the remaining ad duration by playback speed. Skipping 24 seconds at 2× adds 12 seconds. If duration is unavailable, a confirmed skip adds one to the count and zero seconds.

### Privacy and migration

Chrome stores aggregate totals locally. No viewing history is recorded. Counters start at zero because earlier versions did not save ad events. No additional permissions are required.

[Compare v1.2.0 with v1.3.0](https://github.com/GDDuong/Doomscrollinator/compare/v1.2.0...v1.3.0) · [Technical notes on the commit](https://github.com/GDDuong/Doomscrollinator/commit/519433aca1100ccc7da3c043c8e7bac511cb732f#commitcomment-216348793)

## [v1.2.0](https://github.com/GDDuong/Doomscrollinator/releases/tag/v1.2.0) · Legacy · Skip ad any%

The mobile game still gets to say “Wait!” 💀

### Added

- **Ad skipper** starts on for Shorts, TikTok, Instagram Reels and Facebook Reels. When the current clip is marked as an ad, the extension tries to advance immediately, even if you selected multiple plays.
- A separate popup switch lets you keep automatic playback scrolling while turning off ad skipping. The master switch and platform switches still apply.
- The detector checks visible platform markers and English or Vietnamese labels such as “Sponsored” and “Quảng cáo”. It checks the active video again before moving, and excludes common caption, comment and profile areas to reduce false skips.

### What still plays

An ad can load and start playing before the extension scrolls past it. This feature does not block network requests, affect regular YouTube videos or run on other sites. Unlabelled ads and sponsor segments inside a creator’s video can still play.

No additional Chrome permissions are required. This build does not yet keep ad totals.

[Compare v1.1.0 with v1.2.0](https://github.com/GDDuong/Doomscrollinator/compare/v1.1.0...v1.2.0) · [Technical notes on the commit](https://github.com/GDDuong/Doomscrollinator/commit/5f9193c13f7e26662df13b59a8ccc51b54b651a1#commitcomment-216348787)

## [v1.1.0](https://github.com/GDDuong/Doomscrollinator/releases/tag/v1.1.0) · Legacy · Two more ways to lose an afternoon

Two more apps, still only one bedtime. 💀

### Added

- **Instagram Reels and Facebook Reels.** Auto-scroll now covers the desktop Reels viewers and individual reels with navigation controls. Each new platform has its own switch in the popup.
- **More navigation options.** The extension can find a Next control by its label, move to the next video card or scroll the feed’s own container. This version still uses the Down Arrow shortcut as a last resort.

### Fixed

- TikTok’s For You and Following feeds could stay on the same clip after a navigation attempt. The extension now checks whether the clip changed or visibly moved before trying another method.
- TikTok and Reels now sample playback when the site misses a media event. Manual navigation cancels pending retries to reduce double skips.
- The session counter on TikTok and Reels now looks for movement or a clip change. Shorts still counts commands.

### Upgrading from v1.0.0

Chrome may ask for access to Instagram and Facebook. Both new switches start on. Updating in place preserves the original site switches and play count.

[Compare v1.0.0 with v1.1.0](https://github.com/GDDuong/Doomscrollinator/compare/v1.0.0...v1.1.0) · [Technical notes on the commit](https://github.com/GDDuong/Doomscrollinator/commit/d1f16aaa47bb7a963e86794de1918e0c3a71329e#commitcomment-216348784)

## [v1.0.0](https://github.com/GDDuong/Doomscrollinator/releases/tag/v1.0.0) · Legacy · The thumbs resign

Your thumbs are on paid leave. 💀

### First release

- **YouTube Shorts and TikTok.** Automatically move to the next clip when the visible video finishes or loops. The YouTube integration runs on Shorts and leaves regular watch pages alone. TikTok support covers the desktop home, For You, Following and Friends feeds, plus individual videos with a way to advance.
- **Playback controls.** Choose one, two or three plays per video. Use the toolbar popup to pause the extension everywhere or switch off either platform independently. Chrome saves these preferences locally.
- **Playback safeguards.** Ignore preloaded videos in the background. Suspend scrolling in hidden tabs and while you type in a text field. Pausing a clip alone won’t advance the feed.
- **Session counter.** The popup counts navigation commands since the page loaded. A command can count even if the site ignores it. Refreshing the page clears the count.

### Compatibility

This Manifest V3 build needs local storage and access to YouTube and TikTok. It expects a video with a finite duration. Live streams and photo-only posts lack that end signal. Some newer TikTok layouts ignore the original navigation method.

The downloadable ZIP was repacked from the saved v1.0.0 files.

[Browse the initial source](https://github.com/GDDuong/Doomscrollinator/tree/v1.0.0) · [Technical notes on the commit](https://github.com/GDDuong/Doomscrollinator/commit/656dc89b1da77c4477fa0b90540a23efd49d9306#commitcomment-216348780)
