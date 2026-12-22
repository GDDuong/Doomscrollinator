const byId = id => document.getElementById(id);
let tab, preferences;
function renderStatus() {
  const on = byId("enabled").checked;
  byId("adNote").hidden = !byId("skipAds").checked;
  const siteSkip = preferences?.["ads_"+tab?.platform];
  byId("adNote").textContent = tab?.supported && siteSkip === false
    ? "Skipping is off for " + doomSites[tab.platform] + ". Change it in Settings → Ad skipper. Ads still load."
    : "Unlike an ad blocker, this scrolls past ads in the four feeds only. Ads still load, including on regular YouTube.";
  const ready = on && tab?.supported && byId(tab.platform).checked;
  byId("quip").textContent = on ? "Your thumbs are on paid leave." : "Your thumbs are back on duty.";
  document.querySelector("footer").classList.toggle("ready", !!ready);
  const site = doomSites[tab?.platform];
  byId("status").textContent = !on ? "Auto-scroll is off" :
    !tab?.supported ? "Open Shorts, TikTok or Reels to start" :
    !ready ? site + " is switched off" :
    tab.stalled ? site + " · Couldn’t advance. Check the Next button." :
    tab.detail ? site + " · " + tab.detail + " · " + tab.count + (tab.count === 1 ? " scroll" : " scrolls") :
    site + " active  ·  " + tab.count + (tab.count === 1 ? " scroll" : " scrolls") + " this session";
}
async function load() {
  const settings = readDoomSettings(await chrome.storage.local.get(doomDefaults));
  preferences = settings;
  for (const key of ["enabled", "skipAds", ...Object.keys(doomSites)]) byId(key).checked = settings[key];
  document.querySelector('input[value="' + settings.plays + '"]').checked = true;
  const [active] = await chrome.tabs.query({active:true, currentWindow:true});
  if (active?.id != null) {
    try {
      tab = await chrome.tabs.sendMessage(active.id, {type:"doom-status"});
    } catch { /* Unrelated tab or open before installation. */ }
  }
  renderStatus();
}

document.addEventListener("change", async ({target}) => {
  const patch = target.name === "plays" ? {plays:Number(target.value)} : {[target.id]:target.checked};
  renderStatus();
  try {
    await chrome.storage.local.set(patch);
  } catch {
    await load();
    byId("status").textContent = "Couldn’t save. Please try again.";
  }
});
load();
// Refresh just the status while the popup is open. No playback data is stored.
async function refreshStatus() {
  if (tab?.platform !== "tiktok") return;
  const [active] = await chrome.tabs.query({active:true, currentWindow:true});
  if (!active?.id) return;
  try {
    tab = await chrome.tabs.sendMessage(active.id, {type:"doom-status"});
    renderStatus();
  } catch { /* The user may have navigated or reloaded. */ }
}
setInterval(refreshStatus, 1000);

function paintStats(raw) {
  const totals = sumStats(readStats(raw));
  byId("totalAds").textContent = totals.ads.toLocaleString();
  byId("totalTime").textContent = formatTime(totals.ms, true);
  byId("totalTime").title = formatTime(totals.ms) + " of estimated ad playback avoided";
}
chrome.storage.local.get("skipStats").then(data => paintStats(data.skipStats));
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.skipStats) paintStats(changes.skipStats.newValue);
  if (Object.keys(changes).some(key => Object.hasOwn(doomDefaults, key))) load();
});
byId("settings").addEventListener("click", () => chrome.runtime.openOptionsPage());
