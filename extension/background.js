"use strict";
importScripts("settings.js", "stats.js");

// Only this worker writes counters. Serializing read/modify/write operations
// prevents concurrent tabs from overwriting each other's increments.
let queue = Promise.resolve();
async function updateStats(message, sender) {
  if (message.type === "reset-stats") {
    if (sender.url !== chrome.runtime.getURL("options.html")) return false;
    await chrome.storage.local.remove("skipStats");
    return true;
  }
  if (sender.frameId !== 0 || !sender.tab || !Object.hasOwn(doomSites, message.site)) return false;
  const {protocol, hostname} = new URL(sender.url);
  if (protocol !== "https:" || hostname.replace(/^www\./, "") !== message.site + ".com") return false;
  const ms = message.ms;
  if (ms !== null && (!Number.isSafeInteger(ms) || ms <= 0 || ms > 86400000)) return false;
  const data = await chrome.storage.local.get({...doomDefaults, skipStats:null});
  const cfg = readDoomSettings(data);
  if (!cfg.enabled || !cfg.skipAds || !cfg["ads_" + message.site] || !cfg[message.site] || !cfg.saveStats) return false;
  const skipStats = readStats(data.skipStats);
  const row = skipStats[message.site];
  row.ads++;
  if (ms === null) row.unknown++;
  else row.ms += ms;
  await chrome.storage.local.set({skipStats});
  return true;
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !["confirmed-skip", "reset-stats"].includes(message?.type)) return;
  queue = queue.then(() => updateStats(message, sender)).catch(() => false);
  queue.then(ok => reply({ok})).catch(() => {});
  return true;
});
