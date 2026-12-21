# Writing a Doomscrollinator update

A joke can open the update. Readers should be able to tell what changed, why it matters and how to check it without getting the joke.

## Commits and pushes

Use a specific subject, then leave a blank line and write a body that explains the problem, the change and its effect. Include the relevant checks and any behavior you still need to confirm. For a push with several commits, summarize the combined effect in the last commit body or the pull request description. Keep the details of each change in its own commit.

For example, the TikTok fix could read like this.

```text
Keep TikTok advancing after a forward seek

A click near the end of a video suppressed loop detection for 650 ms.
Track progress-bar drags and backward seeks separately so releasing
the pointer no longer cancels a completed play.

The For You and Following simulations cover forward seeks, manual
rewinds and replay counts. Live TikTok still needs a manual check.
```

## Releases

1. Compare the tag with the previous release and add the version to [CHANGELOG.md](CHANGELOG.md), newest first.
2. Keep the funny title or opening line. Follow it with concrete changes, fixes and limitations. Explain user-visible behavior before implementation details.
3. Mention changed permissions, storage and migration steps when relevant. Distinguish simulated checks from tests on live feeds.
4. Link to the comparison and commit. Include the exact ZIP name, installation steps and SHA-256 checksum.
5. After publishing, verify the download, tag and Latest or Legacy label. Add a comment to a published commit if it needs more context, keeping its original link intact.
