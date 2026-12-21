const byId = id => document.getElementById(id);
let tab;
function renderStatus() {
  const on = byId("enabled").checked;
  const ready = on && tab?.supported && byId(tab.platform).checked;
  byId("quip").textContent = on ? "Your thumbs are on paid leave." : "Your thumbs are back on duty.";
  document.querySelector("footer").classList.toggle("ready", !!ready);
  const site = tab?.platform === "youtube" ? "YouTube Shorts" : "TikTok";
  byId("status").textContent = !on ? "Auto-scroll is off" :
    !tab?.supported ? "Open Shorts or TikTok to start" :
    !ready ? site + " is switched off" :
    site + " active  ·  " + tab.count + (tab.count === 1 ? " scroll" : " scrolls") + " this session";
}
async function load() {
  const settings = readDoomSettings(await chrome.storage.local.get(doomDefaults));
  for (const key of ["enabled", "youtube", "tiktok"]) byId(key).checked = settings[key];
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
