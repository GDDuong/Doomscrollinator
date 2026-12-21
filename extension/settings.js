const doomSites = Object.freeze({
  youtube: "YouTube Shorts",
  tiktok: "TikTok",
  instagram: "Instagram Reels",
  facebook: "Facebook Reels"
});
const doomDefaults = Object.freeze({
  enabled: true, saveStats: true, skipAds: true, youtube: true, tiktok: true, instagram: true, facebook: true, plays: 1
});

function readDoomSettings(values) {
  const settings = { ...doomDefaults };
  for (const key of ["enabled", "saveStats", "skipAds", ...Object.keys(doomSites)]) {
    if (typeof values[key] === "boolean") settings[key] = values[key];
  }
  if ([1, 2, 3].includes(values.plays)) settings.plays = values.plays;
  return settings;
}
