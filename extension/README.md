# Doomscrollinator 1.4.0

Your thumbs are on paid leave. 💀

## Updating from an earlier version

1. Extract the ZIP into the **same folder** you loaded in Chrome. Replace the old files. Make sure the folder still contains manifest.json at the top level.
2. Visit `chrome://extensions`, find Doomscrollinator and click the circular **Reload** button. Check that the card shows **1.4.0**. This version adds no permissions beyond those in 1.2.
3. Refresh your open video tabs. Start a video on TikTok’s For You or Following feed. At 1× it should advance after one complete play.

Loading a second copy from another folder can cause double scrolling. If you already did that, disable the old copy.

## What changed in 1.4.0

Open **Settings** from the popup. The Auto-scroll switch above the categories controls all feeds without clearing your settings.

- **Platforms** controls which feeds advance. Restore default settings resets preferences across all categories, keeping your statistics.
- **Playback** sets the default play count and optional exceptions. Choose **Use default** to follow the popup again.
- **Ad skipper** has its own master switch and one switch per enabled platform. Disabling a platform pauses skipping there and preserves its preference.
- **Statistics** shows local totals, estimated time saved and controls for pausing or resetting counters.

## Earlier TikTok fixes in 1.3.1

Fast-forwarding on TikTok no longer suppresses end detection. You can drag the progress bar near the end or skip ahead with the keyboard. Rewinding to the start does not count as watching a full pass.

TikTok can restart a clip while it is still buffering. The extension now remembers the restart across that pause and checks the current clip ID when the player is reused. On the final requested play, it temporarily switches off native looping near the end of the video so a normal playback end can be detected. It restores the loop flag on exit or cancellation.

All four sites use their own navigation controls or the next item in the feed. There is no simulated keyboard or mouse-wheel fallback. If the extension cannot find usable navigation, it leaves the page alone and reports the problem in the popup.

## First install on desktop Chrome

Extract the ZIP into a folder you plan to keep. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing manifest.json. Refresh any open video tabs. Pin the extension for quick access to the pixel skull.

## Controls

Click the skull to toggle auto-scroll globally or by platform. All four start enabled on a fresh install. Your existing platform and replay preferences carry over when you update in place.

**Plays per video** selects one play, two plays or three plays before advancing. A hidden tab or a focused comment box suspends scrolling. A paused video does not trigger an advance.

## Ad skipper

On by default. Doomscrollinator looks for ad markers and English or Vietnamese ad labels on the currently playing clip. When it detects one, it scrolls ahead without waiting for the video to finish or replay. The master switch and each site’s switch also apply to Ad skipper. Turn off Ad skipper to keep normal end-of-video scrolling.

Unlike an ad blocker, the extension lets ads load. You may see or hear the beginning of an ad. It can only advance inside the four supported feeds below. It never blocks ads on other sites or regular YouTube. Ads with missing or unfamiliar labels may play normally, and the extension cannot skip a sponsor segment within a creator’s video.

## Settings and statistics

The popup shows your all-time ad count and estimated time saved. Select **Settings** to see the totals for each platform, change preferences, pause counting, or reset the counters. Chrome also opens this page through the extension’s **Options** command.

The totals start at zero with version 1.3. Existing scroll commands from earlier versions were never saved. The session counter at the bottom of the popup remains separate.

- An ad skip counts once the extension sees a different clip playing shortly after its navigation attempt. Ignored clicks, ordinary auto-scrolls and manual swipes do not earn credit. Slow-loading transitions or a site reusing an indistinguishable player can cause undercounts.
- Estimated time saved equals the remaining ad duration divided by the playback rate at the successful attempt. If 24 seconds remain at 2×, the estimate adds 12 seconds. Unknown durations contribute one confirmed skip and no time. The estimate measures avoided ad playback, not a reduction in overall screen time.
- **Save statistics on this device** is on by default. Turn it off to pause counting while keeping current totals. **Reset statistics** clears totals for all platforms after confirmation. **Restore default settings** preserves totals and re-enables counting.
- All totals belong to this installation in this Chrome profile. Reload the same unpacked folder to keep them. A Web Store installation has separate extension storage from a typical unpacked installation.

## Supported desktop views

- YouTube Shorts. Regular watch pages are ignored.
- TikTok’s home, For You, Following and Friends feeds. Individual video viewers need a way to go to the next clip.
- Instagram Reels and individual reels with navigation.
- Facebook Reels and individual reels with navigation.

Home feeds on Instagram and Facebook, Stories, live streams and photo slideshows without a normal video ending are outside the scope of this version. Site layouts can vary by language and account.

## Checking TikTok

Open a video in For You or Following, use 1× and open the popup. The bottom line updates while the popup is open.

- **Play 1/1** with a moving timer means the player is being tracked. With 2× or 3×, the first loops are intentional.
- **Waiting for player** means the extension has not identified an active visible video yet.
- **Waiting for text input to finish** means the comment or search box still has focus.
- **Advancing** means a navigation action is underway. **Couldn’t advance** means the site did not expose a usable next control or the feed stayed in place.

If two auto-scroll tools are enabled, disable one to avoid competing navigation. After updating an unpacked extension, reload the website tab too.

## If a clip repeats

Check that the popup recognizes the site and the play count is 1×. Click outside comment fields. Allow a few seconds for a fallback if a navigation button does nothing. If it still fails, reopen the popup and note the status at the bottom. Try one manual scroll. If reporting a problem, include the site, feed name, interface language, and popup status. No account details needed.

On TikTok and Reels, the extension looks for a changed clip or visible movement before counting a scroll. On Shorts it counts navigation commands. The count resets when the page reloads.

## Privacy

The four desktop domains are included so the extension can recognize a feed opened without reloading the page. Only preferences and aggregate counters for each platform are saved locally. See PRIVACY.md for details. No browsing log, remote scripts, analytics, or network requests from the extension.

To retire the Doomscrollinator, choose **Remove** at `chrome://extensions`. Your thumbs have been reinstated.
