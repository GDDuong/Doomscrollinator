"use strict";
const byId = id => document.getElementById(id);
const switches = ["enabled", "skipAds", "saveStats", ...Object.keys(doomSites)];
const dialog = byId("confirm");
let operation;

function paintSettings(data) {
  const values = readDoomSettings(data);
  for (const key of switches) byId(key).checked = values[key];
  document.querySelector('input[value="' + values.plays + '"]').checked = true;
  byId("adNote").hidden = !values.skipAds;
  byId("quip").textContent = values.enabled ? "Your thumbs are on paid leave." : "Your thumbs are back on duty.";
  byId("trackingHelp").textContent = values.saveStats ?
    "Only totals are stored. Turn this off to pause counting and keep your existing stats." :
    "Counting is paused. Your previous totals will stay here until you reset them.";
}

function paintStats(raw) {
  const rows = readStats(raw);
  const total = sumStats(rows);
  for (const [key, row] of Object.entries({...rows, total})) {
    byId(key+"Ads").textContent = row.ads.toLocaleString();
    byId(key+"Time").textContent = formatTime(row.ms);
  }
  byId("missing").hidden = total.unknown === 0;
  byId("missing").textContent = total.unknown.toLocaleString() +
    (total.unknown === 1 ? " ad had" : " ads had") + " no usable duration. These skips add no time to the estimate.";
}

async function load() {
  const data = await chrome.storage.local.get({...doomDefaults, skipStats:null});
  paintSettings(data);
  paintStats(data.skipStats);
}

async function save(action, success) {
  try {
    await action();
    byId("saveStatus").textContent = success;
  } catch {
    byId("saveStatus").textContent = "Couldn’t save. Try again.";
    await load();
  }
}

document.addEventListener("change", ({target}) => {
  if (!switches.includes(target.id) && target.name !== "plays") return;
  const patch = target.name === "plays" ? {plays:Number(target.value)} : {[target.id]:target.checked};
  save(() => chrome.storage.local.set(patch), "Saved on this device");
});

function ask(resetStats) {
  operation = resetStats ? "stats" : "settings";
  byId("question").textContent = resetStats ? "Reset statistics?" : "Restore default settings?";
  byId("explain").textContent = resetStats ?
    "This permanently clears the ad counts and time saved for all four platforms. Your settings stay the same." :
    "All switches will turn on and plays per video will return to 1×. Your statistics stay the same.";
  byId("yes").textContent = resetStats ? "Reset statistics" : "Restore defaults";
  dialog.returnValue = "cancel";
  dialog.showModal();
}
byId("clear").addEventListener("click", () => ask(true));
byId("restore").addEventListener("click", () => ask(false));
dialog.addEventListener("close", () => {
  if (dialog.returnValue !== "yes") return;
  if (operation === "settings") save(() => chrome.storage.local.set({...doomDefaults}), "Defaults restored");
  else save(async () => {
    const response = await chrome.runtime.sendMessage({type:"reset-stats"});
    if (!response?.ok) throw Error("Reset failed");
    paintStats(null);
  }, "Statistics reset");
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.skipStats) paintStats(changes.skipStats.newValue);
  if (Object.keys(changes).some(key => Object.hasOwn(doomDefaults,key))) {
    chrome.storage.local.get(doomDefaults).then(paintSettings);
  }
});
load().catch(() => {byId("saveStatus").textContent = "Couldn’t load preferences. Reload this page.";});
