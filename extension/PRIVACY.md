# Doomscrollinator privacy policy

Applies to version 1.3.1.

Doomscrollinator advances short-form video feeds on YouTube Shorts, TikTok, Instagram Reels and Facebook Reels. It can scroll past detected advertising and estimate how much ad playback you avoided.

## What the extension processes

The extension runs on the desktop domains of the four supported sites so it can detect when you open a feed without reloading the page. It uses the current page address to check whether the view is supported. It examines visible page elements, video sources and playback state, navigation controls and ad labels to decide when to scroll. It checks whether a text field is active and listens for manual navigation and tab visibility changes so it can cancel automatic actions. It does not record what you type.

The popup requests the active tab’s extension status and session scroll count. On TikTok it also displays the current playback position and play number while open. This information is not saved. For a confirmed ad skip, the extension passes the platform name and estimated remaining time, if known, to its local extension worker. Chrome provides the worker with the sending tab’s address, which it uses to validate the source.

## Local storage and controls

Doomscrollinator uses Chrome’s local extension storage for your switches, play count and aggregate statistics per platform. Statistics include the number of confirmed skips, estimated time saved and the count of skips without a usable duration. Statistics are enabled by default. It does not keep a history of individual ads, viewed videos, page addresses or keystrokes.

The current feed state and session scroll count are held in memory and cleared when the page unloads. Preferences and totals persist locally across browser sessions. To stop adding to the totals, turn off **Save statistics on this device** in Settings. To erase them, choose **Reset statistics** and confirm. Removing the extension clears its local extension storage.

## Sharing and network use

Doomscrollinator does not send preferences, browsing information or statistics to its developer, analytics services or third parties. It uses no external backend, advertising SDK or remote code. It does not sell personal data. The supported websites continue to process normal video playback and navigation under their own policies. Ad skipper scrolls past ads and does not prevent ads from loading.

## Contact

For questions about this policy, use the developer contact listed on Doomscrollinator’s Chrome Web Store listing.
