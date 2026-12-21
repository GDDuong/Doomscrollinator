const doomDefaults = Object.freeze({ enabled: true, youtube: true, tiktok: true, plays: 1 });

function readDoomSettings(values) {
  const settings = { ...doomDefaults };
  for (const key of ["enabled", "youtube", "tiktok"]) {
    if (typeof values[key] === "boolean") settings[key] = values[key];
  }
  if ([1, 2, 3].includes(values.plays)) settings.plays = values.plays;
  return settings;
}
