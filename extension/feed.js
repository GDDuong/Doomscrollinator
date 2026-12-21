(() => {
  "use strict";
  const youtube = /(^|\.)youtube\.com$/.test(location.hostname);
  const platform = youtube ? "youtube" : "tiktok";
  const reel = "ytd-reel-video-renderer";
  const post = "article, [data-e2e='recommend-list-item-container'], [data-e2e='feed-item']";
  const nextButton = youtube
    ? '#navigation-button-down button, button#navigation-button-down, ytd-shorts button[aria-label="Next video" i], ytd-shorts button[aria-label="Video tiếp theo" i]'
    : 'button[data-e2e="arrow-right"], button[data-e2e="arrow-down"], button[aria-label="Next video" i], button[aria-label="Video tiếp theo" i], button[aria-label="Go to next video" i]';
  let settings, current = null, pending = null;
  let lastInput = -Infinity, blockedUntil = 0, count = 0;

  function supported() {
    return youtube ? /^\/shorts(?:\/|$)/.test(location.pathname)
      : /^\/(?:foryou|following|friends)?\/?$/.test(location.pathname)
        || /^\/@[^/]+\/video\/\d+\/?$/.test(location.pathname);
  }

  function eligible() {
    return chrome.runtime?.id && settings?.enabled && settings[platform] &&
      supported() && !document.hidden && performance.now() >= blockedUntil &&
      !document.activeElement?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]');
  }

  function visibleArea(el) {
    if (!el.isConnected || el.closest('[hidden], [aria-hidden="true"]') ||
        !el.checkVisibility({opacityProperty: true, visibilityProperty: true})) return 0;
    const {left, right, top, bottom, width, height} = el.getBoundingClientRect();
    const w = Math.min(innerWidth, right) - Math.max(0, left);
    const h = Math.min(innerHeight, bottom) - Math.max(0, top);
    if (w <= 0 || h <= 0 || h < Math.min(height, innerHeight) * 0.5 ||
        w < Math.min(width, innerWidth) * 0.5) return 0;
    return w * h;
  }

  // Only the foreground player should advance. Both sites preload other videos.
  function foreground(video) {
    const area = visibleArea(video);
    if (!area || video.closest('.ad-showing, .ad-interrupting')) return false;
    const selected = youtube && document.querySelector(reel + '[is-active] video');
    if (selected && visibleArea(selected)) return video === selected;
    if (youtube && document.querySelector('ytd-shorts video') && !video.closest('ytd-shorts')) return false;
    const modal = !youtube && document.querySelector('[data-e2e="browse-video"] video, [role="dialog"] video');
    if (modal && visibleArea(modal)) return video === modal;
    if (area < Math.min(32000, innerWidth * innerHeight / 5)) return false;
    for (const other of document.querySelectorAll("video")) {
      if (other !== video && visibleArea(other) > area * 1.05) return false;
    }
    return true;
  }

  function advance(video) {
    const button = [...document.querySelectorAll(nextButton)].find(el => visibleArea(el));
    if (button) {
      if (button.disabled || button.getAttribute("aria-disabled") === "true") return false;
      button.click();
      return true;
    }

    // Layouts without navigation buttons often use a vertical snap container.
    const selector = youtube ? reel : video.closest('article') ? 'article' : post;
    const card = video.closest(selector);
    if (card) {
      let next = card.nextElementSibling;
      while (next && !next.matches(selector)) next = next.nextElementSibling;
      // A virtualized feed may put each article inside a separate wrapper.
      if (!next && !youtube && selector === "article") {
        const root = card.closest("main, [role='main']") || document;
        const articles = [...root.querySelectorAll("article")];
        const index = articles.indexOf(card);
        if (index >= 0) next = articles[index + 1];
      }
      if (next && next.getBoundingClientRect().top > card.getBoundingClientRect().top + 20) {
        next.scrollIntoView({block: "center", inline: "nearest", behavior: "instant"});
        return true;
      }
    }
    // Some builds expose navigation only via shortcuts. Never target a text field.
    if (!document.body) return false;
    for (const type of ["keydown", "keyup"]) {
      document.body.dispatchEvent(new KeyboardEvent(type, {
        key: "ArrowDown", code: "ArrowDown", keyCode: 40, which: 40,
        bubbles: true, cancelable: true, composed: true
      }));
    }
    return true;
  }

  function reset() {
    clearTimeout(pending);
    pending = null;
    current = null;
  }

  function sameClip(state, video) {
    return state?.video === video && state.path === location.pathname &&
      state.source === video.currentSrc && state.card === video.closest(youtube ? reel : post);
  }

  function finished(state, wrapped) {
    if (pending !== null) return;
    state.plays++;
    if (state.plays < settings.plays) {
      // A looping player already started the next pass.
      if (!wrapped && state.video.ended) {
        state.video.currentTime = 0;
        state.video.play().catch(() => {}); // Leave playback to the user if blocked.
      }
      return;
    }
    // Give built-in auto-advance and manual navigation time to change the clip.
    pending = setTimeout(() => {
      const v = state.video;
      const valid = current === state && sameClip(state, v) && eligible() &&
        foreground(v) && !(v.paused && !v.ended);
      reset();
      if (!valid) return;
      blockedUntil = performance.now() + 550;
      if (advance(v)) count++;
    }, 150);
  }

  function sample(event) {
    const v = event.target;
    if (!(v instanceof HTMLVideoElement)) return;
    if (event.type === "emptied" || event.type === "loadedmetadata") {
      if (current?.video === v) reset();
      return;
    }
    if (!eligible() || !Number.isFinite(v.duration) || v.duration <= 0 || v.playbackRate <= 0) return;
    if (v !== current?.video && v.paused && !v.ended) return;
    // Limit layout reads during playback to candidate changes and boundaries.
    if (!sameClip(current, v) && !foreground(v)) return;
    if (!sameClip(current, v)) {
      reset();
      current = {video: v, path: location.pathname, source: v.currentSrc,
        card: v.closest(youtube ? reel : post), time: 0, plays: 0, ended: false};
    }
    const state = current;
    const now = v.currentTime;
    if (event.type === "ended") {
      if (!foreground(v)) return;
      if (!state.ended) {
        state.ended = true;
        state.time = 0;
        finished(state, false);
      }
      return;
    }
    if (v.ended) return;
    if (state.ended && now < v.duration * 0.5) state.ended = false;

    // Native loop=true skips "ended". Require a jump across the end/start
    // boundary, while playing, with no recent user scrub.
    const tail = Math.min(v.duration * 0.32, Math.max(0.48, v.playbackRate * 0.4));
    const wrapped = state.time >= v.duration - tail && now <= tail &&
      !v.paused && performance.now() - lastInput > 650;
    state.time = now;
    if (wrapped && foreground(v)) finished(state, true);
  }

  for (const type of ["timeupdate", "playing", "seeking", "seeked", "ended", "emptied", "loadedmetadata"]) {
    document.addEventListener(type, sample, true);
  }
  function userInput(event) {
    if (!event.isTrusted) return;
    lastInput = performance.now();
    if (pending !== null || event.type === "wheel" ||
        ["ArrowDown", "ArrowUp", "PageDown", "PageUp"].includes(event.key)) reset();
  }
  for (const type of ["pointerdown", "pointerup", "wheel", "keydown", "touchstart"]) {
    document.addEventListener(type, userInput, {capture: true, passive: true});
  }
  for (const type of ["visibilitychange", "yt-navigate-start"]) document.addEventListener(type, reset, true);
  window.addEventListener("pagehide", reset);
  window.addEventListener("popstate", reset);

  async function reload() {
    reset();
    settings = readDoomSettings(await chrome.storage.local.get(doomDefaults));
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && Object.keys(changes).some(key => key in doomDefaults)) reload();
  });
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type === "doom-status") respond({platform, supported: supported(), count});
  });
  reload();
})();
