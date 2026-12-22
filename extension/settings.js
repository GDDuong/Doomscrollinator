const doomSites = Object.freeze({
  youtube: "YouTube Shorts",
  tiktok: "TikTok",
  instagram: "Instagram Reels",
  facebook: "Facebook Reels"
});
const doomDefaults = Object.freeze({
  ...Object.fromEntries(Object.keys(doomSites).flatMap(site =>
    [["ads_"+site, true], ["plays_"+site, 0]])),
  enabled: true, saveStats: true, skipAds: true, youtube: true, tiktok: true, instagram: true, facebook: true, plays: 1
});

function readDoomSettings(values) {
  const settings = { ...doomDefaults };
  for (const site of Object.keys(doomSites)) {
    const key = "plays_" + site;
    if ([1, 2, 3].includes(values[key])) settings[key] = values[key];
  }
  for (const key of Object.keys(doomDefaults)) {
    if (typeof doomDefaults[key] !== "boolean") continue;
    if (typeof values[key] === "boolean") settings[key] = values[key];
  }
  if ([1, 2, 3].includes(values.plays)) settings.plays = values.plays;
  return settings;
}
