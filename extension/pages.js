"use strict";
const pages = ["platforms", "playback", "ads", "stats"];
function showPage() {
  const hash = location.hash.slice(1);
  const selected = pages.includes(hash) ? hash : pages[0];
  for (const name of pages) {
    const active = selected === name;
    document.getElementById(name).hidden = !active;
    document.getElementById("nav-" + name).setAttribute("aria-current", active ? "page" : "false");
  }
}
window.addEventListener("hashchange", showPage);
showPage();
