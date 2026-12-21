# Doomscrollinator 1.2.0

Your thumbs are on paid leave. 💀

## Updating from 1.0 or 1.1

1. Extract the ZIP into the **same folder** you loaded in Chrome. Replace the old files. Make sure the folder still contains manifest.json at the top level.
2. Visit `chrome://extensions`, find Doomscrollinator and click the circular **Reload** button. Check that the card shows **1.2.0**. This version adds no permissions beyond those in 1.1.
3. Refresh your open video tabs. Start a video on TikTok’s For You or Following feed. At 1× it should advance after one complete play.

Loading a second copy from another folder can cause double scrolling. If you already did that, disable the old copy.

## First install on desktop Chrome

Extract the ZIP into a folder you plan to keep. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing manifest.json. Refresh any open video tabs. Pin the extension for quick access to the pixel skull.

## Controls

Click the skull to toggle auto-scroll globally or by platform. All four start enabled on a fresh install. Your existing platform and replay preferences carry over when you update in place.

**Plays per video** selects one play, two plays or three plays before advancing. A hidden tab or a focused comment box suspends scrolling. A paused video does not trigger an advance.

## Ad skipper

On by default. Doomscrollinator looks for ad markers and English or Vietnamese ad labels on the currently playing clip. When it detects one, it scrolls ahead without waiting for the video to finish or replay. The master switch and each site’s switch also apply to Ad skipper. Turn off Ad skipper to keep normal end-of-video scrolling.

Unlike an ad blocker, the extension lets ads load. You may see or hear the beginning of an ad. It can only advance inside the four supported feeds below. It never blocks ads on other sites or regular YouTube. Ads with missing or unfamiliar labels may play normally, and the extension cannot skip a sponsor segment within a creator’s video.

## Supported desktop views

- YouTube Shorts. Regular watch pages are ignored.
- TikTok’s home, For You, Following and Friends feeds. Individual video viewers need a way to go to the next clip.
- Instagram Reels and individual reels with navigation.
- Facebook Reels and individual reels with navigation.

Home feeds on Instagram and Facebook, Stories, live streams and photo slideshows without a normal video ending are outside the scope of this version. Site layouts can vary by language and account.

## If a clip repeats

Check that the popup recognizes the site and the play count is 1×. Click outside comment fields. Allow a few seconds for a fallback if a navigation button does nothing. If it still fails, reopen the popup and note the status at the bottom. A “Couldn’t advance” message means the extension tried to advance but the feed didn’t move. Try one manual scroll. If reporting a problem, include the site, feed name, interface language, and popup status. No account details needed.

On TikTok and Reels, the extension looks for a changed clip or visible movement before counting a scroll. On Shorts it counts navigation commands. The count resets when the page reloads.

## Privacy

The four desktop domains are included so the extension can recognize a feed opened without reloading the page. Only switch and play-count preferences are saved locally. No browsing log, remote scripts, analytics, or network requests from the extension.

To retire the Doomscrollinator, choose **Remove** at `chrome://extensions`. Your thumbs have been reinstated.
