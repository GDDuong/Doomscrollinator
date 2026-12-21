// Shared by the popup, options page and extension service worker.
function readStats(raw) {
  const safe = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
  return Object.fromEntries(Object.keys(doomSites).map(site => {
    const record = raw?.[site];
    const ads = safe(record?.ads);
    return [site, {ads, ms:safe(record?.ms), unknown:Math.min(ads, safe(record?.unknown))}];
  }));
}

function sumStats(stats) {
  const totals = {ads:0, ms:0, unknown:0};
  for (const row of Object.values(stats)) {
    for (const key of Object.keys(totals)) totals[key] += row[key];
  }
  return totals;
}

function formatTime(ms, short = false) {
  if (ms > 0 && ms < 1000) return "<1s";
  const seconds = Math.floor(ms / 1000);
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
  if (h) return h + "h " + m + "m" + (short ? "" : " " + s + "s");
  return (m ? m + "m " : "") + s + "s";
}
