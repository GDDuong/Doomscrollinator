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

## Automated publishing

Pushes to main and manual runs of **Test and release Doomscrollinator** run the tests and build a seven-day preview artifact. Only a pushed version tag publishes a release. The workflow uses GitHub’s built-in token.

1. Update the version in `extension/manifest.json` and any version-specific installation instructions.
2. Add a section to the top of `CHANGELOG.md`. Write the joke and details yourself. The workflow takes the title after the middle dot and copies the section up to the next level-two heading. It adds installation steps and the actual ZIP checksum automatically.

```markdown
## v1.3.2 · My thumb filed for unemployment

One last swipe for old times’ sake. 💀

### Fixed

- Describe the old behavior, who experienced it and what happens now.

### Verification

- Describe the checks you ran and any remaining limitations.
```

3. Commit and push to main. Check the **release-preview** artifact for the intended commit in Actions. Open the inner extension ZIP to check that the manifest is at its root.
4. From that same commit, run `git tag v1.3.2` and `git push origin v1.3.2`, substituting your actual version. Push the tag separately if you already pushed main.

A mismatched tag, missing changelog entry or failed test stops publication. Existing releases are never overwritten. For a local preview run `python3 scripts/package.py` from the repository root. Keep the generated dist folder out of commits.
