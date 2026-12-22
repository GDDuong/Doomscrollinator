(() => {
  "use strict";
  const platform = location.hostname.replace(/^www\./, "").split(".")[0];
  if (!Object.hasOwn(doomSites, platform)) return;
  const youtube = platform === "youtube";
  const tiktok = platform === "tiktok";
  const reel = "ytd-reel-video-renderer";
  const post = tiktok
    ? 'article[data-scroll-index], article, [data-e2e="recommend-list-item-container"], [data-e2e="feed-item"]'
    : 'article, [role="article"]';
  const item = youtube ? reel : post;
  let settings, current = null, pending = null, retry = null, poll = null;
  let lastInput = -Infinity, blockedUntil = 0, count = 0, stalled = null;

  function supported() {
    const path = location.pathname;
    switch (platform) {
      case "youtube": return /^\/shorts(?:\/|$)/.test(path);
      case "tiktok":
        return /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:foryou|following|friends)?\/?$/i.test(path)
          || /^\/@[^/]+\/video\/\d+\/?$/.test(path);
      case "instagram":
        return /^\/reels\/?$/.test(path) || /^\/(?:[\w.]+\/)?reels?\/[\w-]+\/?$/.test(path)
          && !/^\/reels\/(?:audio|trending|create)\/?$/.test(path);
      case "facebook": return /^\/(?:reels\/?|reels?\/\d+\/?)$/.test(path);
    }
    return false;
  }

  function editing() {
    const field = document.activeElement?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]');
    if (!field) return false;
    return !(tiktok && field.tagName === "INPUT" && ["range", "checkbox", "radio", "button"].includes(field.type));
  }

  function enabled() {
    return chrome.runtime?.id && settings?.enabled && settings[platform] &&
      supported() && !document.hidden &&
      !editing();
  }

  function eligible() {
    return enabled() && retry === null && performance.now() >= blockedUntil;
  }

  function visibleArea(el, allowFaded = false) {
    if (!el.isConnected || el.closest("[hidden]") ||
        ((youtube || !(el instanceof HTMLVideoElement)) && el.closest('[aria-hidden="true"]')) ||
        !el.checkVisibility({opacityProperty: !allowFaded, visibilityProperty: true})) return 0;
    const {left, right, top, bottom, width, height} = el.getBoundingClientRect();
    const w = Math.min(innerWidth, right) - Math.max(0, left);
    const h = Math.min(innerHeight, bottom) - Math.max(0, top);
    if (w <= 0 || h <= 0 || h < Math.min(height, innerHeight) * 0.5 ||
        w < Math.min(width, innerWidth) * 0.5) return 0;
    return w * h;
  }

  // Only the foreground player should advance. The feeds preload other videos.
  function foreground(video, includeAds = false) {
    const area = visibleArea(video);
    if (!area || (!includeAds && video.closest('.ad-showing, .ad-interrupting'))) return false;
    const selected = youtube && document.querySelector(reel + '[is-active] video');
    if (selected && visibleArea(selected)) return video === selected;
    if (youtube && document.querySelector('ytd-shorts video') && !video.closest('ytd-shorts')) return false;
    const modal = !youtube && document.querySelector('[data-e2e="browse-video"] video, [role="dialog"] video');
    if (modal && visibleArea(modal) && !(tiktok && modal.paused && !video.paused)) return video === modal;
    const inFeed = tiktok && (video.closest(item) || video.closest('[data-e2e="feed-video"]'));
    if (area < Math.min(32000, innerWidth * innerHeight / 5)) return false;
    for (const other of document.querySelectorAll("video")) {
      if (other === video || (inFeed && !other.closest(item) && !other.closest('[data-e2e="feed-video"]'))) continue;
      if (tiktok && other.paused && (!video.paused || (video.ended && video === current?.video))) continue;
      if (visibleArea(other) > area * 1.05) return false;
    }
    return true;
  }

  // Only examine the active clip's own UI. Never search the whole page for
  // "Ad" or a phrase in a caption, comment, or neighboring preloaded video.
  const adMarkers = {
    youtube: 'ytd-ad-slot-renderer, ytd-reel-player-overlay-ad-renderer, .ytp-ad-player-overlay, .ytp-ad-badge, .ytp-ad-text-overlay',
    tiktok: '[data-e2e="ad-tag"], [data-e2e="ttam-ads-cta"], [data-e2e="ad-label"]',
    instagram: 'a[href^="https://www.facebook.com/ads/"], a[href^="/ads/about/"], a[href^="/ads/why_am_i_seeing_this_ad/"]',
    facebook: 'a[href^="/ads/about/"], a[href^="/ads/why_am_i_seeing_this_ad/"], a[href^="https://www.facebook.com/ads/about/"]'
  };
  const adWords = new Set(["ad", "sponsored", "advertisement", "quảng cáo", "được tài trợ", "đã tài trợ"]);
  const ignoredText = [
    '[contenteditable="true"]', '[role="textbox"]', 'textarea', 'h1', 'h2', 'h3',
    '[data-e2e*="comment"]', '[data-e2e*="desc"]', '[data-e2e*="author"]',
    'ytd-comments', 'ytd-comment-thread-renderer', '#description', '#video-title',
    '[aria-label="Comments" i]', '[aria-label="Bình luận" i]', '[role="listitem"]',
    'aside', 'nav', 'a[href^="/@"]'
  ].join(",");
  function labelMatches(text) {
    return text && text.length < 48 && adWords.has(text.normalize("NFC")
      .replace(/[\u200B-\u200F\u2060\uFEFF]/g, "").trim().replace(/\s+/g," ").toLowerCase());
  }

  function adScope(v) {
    const card = v.closest(item);
    if (card) return card;
    // Some Reels viewers wrap a video and its overlay in plain divs.
    let scope = null;
    for (let el = v.parentElement, depth = 0; el && depth < 12; el = el.parentElement, depth++) {
      if (el === document.body || el.matches('main, [role="main"], html') ||
          el.querySelectorAll("video").length > 1) break;
      scope = el;
      if (el.matches('[role="dialog"], [data-e2e="browse-video"]')) break;
    }
    return scope;
  }

  function adVisible(v) {
    if (youtube && v.closest('.ad-showing, .ad-interrupting')) return true;
    const scope = adScope(v);
    if (!scope) return false;
    if (youtube && scope.matches('[is-ad]:not([is-ad="false"]), [ad-showing]:not([ad-showing="false"])')) return true;
    const local = el => {
      const owner = el.closest(item);
      const excluded = el.closest(ignoredText);
      return (!owner || owner === scope) && !(excluded && excluded !== scope && scope.contains(excluded)) &&
        !!visibleArea(el);
    };
    for (const marker of scope.querySelectorAll(adMarkers[platform])) {
      if (local(marker)) return true;
    }
    const labels = youtube || tiktok
      ? '[aria-label], [class*="AdLabel"], [class*="AdBadge"], .yt-badge-shape__text, yt-badge-shape'
      : '[aria-label], span, bdi, [dir="auto"]';
    for (const el of scope.querySelectorAll(labels)) {
      if (!labelMatches(el.getAttribute("aria-label")) && !labelMatches(el.textContent)) continue;
      if (el.closest('a[href]') && !el.closest('a[href*="/ads/"]')) continue;
      if (local(el)) return true;
    }
    return false;
  }

  let attemptedAd = null, nextAdCheck = 0;
  function tryAd(v) {
    if (!settings.skipAds || pending !== null || v.paused || v.ended ||
        performance.now() - lastInput < 400 || sameClip(attemptedAd, v)) return;
    if (!foreground(v, true) || !adVisible(v)) return;
    if (!sameClip(current, v)) { restoreLoop(current); current = null; }
    const state = {video:v, path:location.pathname, source:v.currentSrc,
      card:v.closest(item), id:cardId(v), ad:true};
    // Confirm the label still belongs to this clip after the feed settles.
    pending = setTimeout(() => {
      pending = null;
      if (!eligible() || !settings.skipAds || !sameClip(state, v) || v.paused ||
          !foreground(v, true) || !adVisible(v)) return;
      restoreLoop(current);
      current = null;
      attemptedAd = state;
      blockedUntil = performance.now() + 550;
      advance(state);
    }, 160);
  }

  // Match navigation controls, including labels on a nested SVG. A generic
  // "Next" can belong to a photo carousel, so exclude unrelated controls.
  const nextLabels = ["Next reel", "Next video", "Go to next video", "Navigate to next reel",
    "Video tiếp theo", "Thước phim tiếp theo", "Reel tiếp theo", "Cuộn phim tiếp theo",
    "Đi đến video tiếp theo", "Đi tới thước phim tiếp theo"];
  const labelSelector = nextLabels.map(label => '[aria-label="' + label + '" i]').join(",");
  const downSelector = ['Down chevron', 'Chevron down', 'Arrow down', 'Scroll down',
    'Mũi tên xuống', 'Cuộn xuống', 'Navigate to next', 'Go to next reel']
    .map(label => '[aria-label="' + label + '" i]').join(",");

  function nextControl(v) {
    const selectors = youtube
      ? ['#navigation-button-down button, button#navigation-button-down, ytd-shorts button[aria-label="Next video" i], ytd-shorts button[aria-label="Video tiếp theo" i]']
      : tiktok
        ? (location.pathname.includes("/video/") ?
          ['[data-e2e="arrow-right"], [data-e2e="arrow-down"]', '[data-e2e="feed-navigation-next"]', labelSelector] :
          ['[data-e2e="feed-navigation-next"]', '[data-e2e="arrow-down"], [data-e2e="arrow-right"]', labelSelector])
        : [labelSelector, downSelector];
    const dialog = v.closest('[role="dialog"]');
    const generic = '[aria-label="Next" i], [aria-label="Tiếp" i], [aria-label="Tiếp theo" i]';
    if (!youtube && !tiktok) selectors.push(generic);
    for (const selector of selectors) {
      const matches = [...document.querySelectorAll(selector)];
      for (const el of matches) {
        const clickable = 'button, [role="button"]';
        const control = el.closest(clickable) || el.querySelector?.(clickable) || el;
        // Some feeds fade their own next control when the pointer is idle.
        // Only accept that case for a unique, on-screen feed navigation control.
        const feedButton = matches.length === 1 && (selector === '[data-e2e="feed-navigation-next"]' || youtube);
        if (typeof control.click !== "function" || !visibleArea(control, feedButton)) continue;
        if (!youtube && !tiktok && (control.closest('nav, [role="navigation"], [role="menu"], [role="listbox"]')
            || (dialog && !dialog.contains(control)))) continue;
        if (selector === generic) {
          // Require a paired Previous / Next control stacked vertically in
          // the viewer. Excludes horizontal carousels and other Next buttons.
          const r = control.getBoundingClientRect();
          const previous = (dialog || document).querySelectorAll(
            '[aria-label="Previous" i], [aria-label="Trước" i], [aria-label="Quay lại" i]');
          if (r.width > 96 || r.left < innerWidth * .5 || ![...previous].some(prev => {
            const up = prev.closest('button, [role="button"]') || prev;
            if (!visibleArea(up)) return false;
            const b = up.getBoundingClientRect();
            return Math.abs(b.left - r.left) < 15 && b.bottom <= r.top + 3 && r.top - b.bottom < 125;
          })) continue;
        }
        const link = control.closest('a[href]');
        if (link && !/^\/reels?\//.test(link.pathname)) continue;
        return control;
      }
    }
  }

  function adjacent(v) {
    const selector = youtube ? reel : v.closest("article") ? "article" :
      tiktok && v.closest('[data-e2e="feed-video"]') ? '[data-e2e="feed-video"]' : post;
    const card = v.closest(selector);
    if (card) {
      let next = card.nextElementSibling;
      while (next && !next.matches(selector)) next = next.nextElementSibling;
      if (!next && !youtube) {
        const scope = card.closest('[role="dialog"], main, [role="main"]') || document;
        const cards = [...scope.querySelectorAll(selector)];
        const index = cards.indexOf(card);
        if (index >= 0) next = cards[index + 1];
      }
      if (next && next.getBoundingClientRect().top > card.getBoundingClientRect().top + 20) return next;
    }
    if (youtube) return null;

    // Some Reels layouts preload the next video without any article wrappers.
    const scope = v.closest('[role="dialog"], main, [role="main"]') || document;
    const rect = v.getBoundingClientRect();
    let best, top = Infinity;
    for (const candidate of scope.querySelectorAll("video")) {
      if (candidate === v) continue;
      const b = candidate.getBoundingClientRect();
      if (b.width < rect.width * .6 || b.height < rect.height * .55 ||
          Math.abs((b.left + b.right) - (rect.left + rect.right)) > rect.width * .6 ||
          b.top < rect.bottom - 25 || b.top - rect.bottom > innerHeight * .8) continue;
      if (b.top < top) { best = candidate; top = b.top; }
    }
    return best;
  }

  function scrollFeed(v) {
    // Only scroll a vertical player container. Never scroll the comments or
    // the whole document when an individual post has no next item.
    for (let el = v.parentElement; el && el !== document.body; el = el.parentElement) {
      if (el.clientHeight < innerHeight * .45 || el.scrollHeight - el.clientHeight - el.scrollTop < 30) continue;
      const style = getComputedStyle(el);
      if (!/^(auto|scroll)$/.test(style.overflowY)) continue;
      if (!/^(y|both|block)/.test(style.scrollSnapType) &&
          !(tiktok && !location.pathname.includes("/video/") && el.querySelector('article[data-scroll-index], [data-e2e="feed-video"]'))) continue;
      // Move only this site's snap container. No wheel or keyboard events.
      el.scrollTo({top: el.scrollTop + el.clientHeight, behavior: "instant"});
      return true;
    }
    return false;
  }

  function cardId(v) {
    if (tiktok) {
      const wrapper = v.closest('[id^="xgwrapper-"]');
      const match = wrapper?.id?.match(/^xgwrapper-\d+-(\d+)$/);
      if (match) return "tt:" + match[1];
    }
    return v.closest("article[data-scroll-index]")?.getAttribute("data-scroll-index");
  }

  // Stats require a different playing clip. A dispatched key, attempted click
  // or small movement on its own does not constitute a successful ad skip.
  let verification = null;
  function cancelVerification() {
    clearTimeout(verification);
    verification = null;
  }

  function remainingTime(video) {
    const {duration, currentTime, playbackRate} = video;
    if (!Number.isFinite(duration) || !Number.isFinite(currentTime) || currentTime < 0 ||
        !Number.isFinite(playbackRate) || playbackRate <= 0 || duration <= 0) return null;
    const ms = Math.round(1000 * (duration - currentTime) / playbackRate);
    return ms > 86400000 ? null : Math.max(0, ms);
  }

  function verifySkip(state, ms) {
    cancelVerification();
    if (!settings.saveStats || state.reported || ms === 0) return;
    const started = performance.now();
    function check() {
      verification = null;
      const elapsed = performance.now() - started;
      if (elapsed > 2200 || !enabled() || !settings.saveStats || !settings.skipAds ||
          (ms !== null && elapsed >= ms)) return;
      const previous = state.video;
      for (const player of document.querySelectorAll("video")) {
        if (player.paused || player.ended || !foreground(player, true)) continue;
        const changed = player !== previous || (player.currentSrc && player.currentSrc !== state.source) ||
          (cardId(player) != null && cardId(player) !== state.id);
        if (!changed) continue;
        // Ignore a second overlapping video if the original is still playing.
        if (player !== previous && previous.isConnected && !previous.paused && foreground(previous, true)) continue;
        state.reported = true;
        chrome.runtime.sendMessage({type:"confirmed-skip", site:platform, ms}).catch(() => {});
        return;
      }
      verification = setTimeout(check, 160);
    }
    verification = setTimeout(check, 160);
  }

  // Never queue a second navigation if the first moved the feed. A button
  // click can be ignored, especially on layouts that only support scroll snap.
  function advance(state, wait = 0) {
    const v = state.video;
    const button = nextControl(v);
    if (button && (button.disabled || button.getAttribute("aria-disabled") === "true")) {
      if (!tiktok) return;
      if (wait >= 2) { stalled = state; return; }
      retry = setTimeout(() => {
        retry = null;
        if (!enabled() || !sameClip(state, v) || !foreground(v, state.ad)) return;
        if (state.ad && (!settings.skipAds || !adVisible(v))) return;
        advance(state, wait + 1);
      }, 350 * (wait + 1));
      return;
    }
    const start = v.getBoundingClientRect().top;
    const steps = [];
    if (button) steps.push(() => { button.click(); return true; });
    steps.push(() => {
      const next = adjacent(v);
      if (!next) return false;
      next.scrollIntoView({block:"center", inline:"nearest", behavior:"instant"});
      return true;
    });
    if (!youtube) steps.push(() => scrollFeed(v));


    function attempt() {
      while (steps.length) {
        const step = steps.shift();
        const remaining = state.ad ? remainingTime(v) : null;
        if (!step()) continue;
        if (state.ad) verifySkip(state, remaining);
        if (youtube) { count++; return; }
        retry = setTimeout(() => {
          retry = null;
          if (!enabled()) return;
          if (state.reported || !sameClip(state, v) || !v.isConnected || !foreground(v, state.ad) ||
              Math.abs(v.getBoundingClientRect().top - start) > 28) {
            count++;
            stalled = null;
            return;
          }
          if (state.ad && (!settings.skipAds || !adVisible(v))) return;
          if (v.paused && !v.ended && !(tiktok && state.ended)) return;
          attempt();
        }, 900);
        return;
      }
      stalled = state;
    }
    attempt();
  }

  function reset() {
    restoreLoop(current);
    clearTimeout(retry);
    retry = null;
    clearTimeout(pending);
    pending = null;
    current = null;
  }

  function sameClip(state, video) {
    if (state?.video !== video || state.path !== location.pathname || state.id !== cardId(video)) return false;
    // A renewed blob URL does not change a stable TikTok video ID.
    if (tiktok && !state.ad && state.id?.startsWith("tt:")) return true;
    return state.source === video.currentSrc && state.card === video.closest(item);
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
        foreground(v) && (!v.paused || v.ended || (tiktok && state.ended));
      reset();
      if (!valid) return;
      blockedUntil = performance.now() + 550;
      advance(state);
    }, 150);
  }

  // A looping HTML video normally suppresses "ended". For the final pass
  // only, let Chrome emit that event, then put the original loop flag back.
  // TikTok can also restart videos itself, independent of the HTML loop flag.
  function restoreLoop(state) {
    if (!state?.restoreLoop) return;
    state.restoreLoop = false;
    state.video.loop = true;
  }

  function tiktokProgress(state, now, type) {
    const v = state.video;
    const duration = v.duration;
    const rate = v.playbackRate;
    const clock = performance.now();
    // A drag can jump from the last frame to the first. Track its actual
    // lifetime instead of ignoring every loop shortly after a click.
    const canWrap = !state.dragging && clock >= (state.rewindUntil ?? 0);
    const elapsed = Math.max(0, (clock - (state.sampledAt ?? clock)) / 1000);
    const slack = Math.min(1.8, Math.max(.55, elapsed + .12)) * rate;
    const edge = Math.min(duration * .30, slack);
    const prior = state.time;
    state.time = now;
    state.sampledAt = clock;

    if (now > duration / 2) state.ended = false;
    // Remember a backward jump even if "timeupdate" arrives before "seeking"
    // or the player sits paused at zero while it buffers. Don't advance on
    // the paused frame itself. A drag or rewind disarms this candidate.
    if (prior >= duration - edge && now <= edge && canWrap && !state.ended) {
      state.restartAt = clock;
      state.restartLimit = edge;
    }
    if (!canWrap || now > (state.restartLimit ?? 0) || clock - state.restartAt > 5000) {
      state.restartAt = undefined;
    }
    if (state.restartAt !== undefined && !v.paused && !v.seeking && type !== "seeking") {
      state.restartAt = undefined;
      if (foreground(v)) finished(state, true);
      return;
    }
    if (v.loop && !v.paused && !v.seeking && duration - now <= 1.5 * rate &&
        state.plays + 1 >= settings.plays && foreground(v)) {
      v.loop = false;
      state.restoreLoop = true;
    }
  }

  function sample(event) {
    const v = event.target;
    if (!(v instanceof HTMLVideoElement)) return;
    if (event.type === "emptied" || event.type === "loadedmetadata") {
      if (current?.video === v && (youtube || !sameClip(current, v))) reset();
      return;
    }
    if (!eligible()) return;
    if (event.type === "playing" && settings.skipAds) tryAd(v);
    const actualEnd = tiktok && event.type === "ended" && v.ended && sameClip(current, v);
    if (!actualEnd && (!Number.isFinite(v.duration) || v.duration <= 0 || v.playbackRate <= 0)) return;
    if (v !== current?.video && v.paused && !v.ended) return;
    // Limit layout reads during playback to candidate changes and boundaries.
    if (!sameClip(current, v) && !foreground(v)) return;
    if (!sameClip(current, v)) {
      if (pending !== null && !current) return;
      reset();
      current = {video: v, path: location.pathname, source: v.currentSrc,
        card: v.closest(item), id: cardId(v), time: 0, plays: 0, ended: false, resetAt: -Infinity};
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
    if (tiktok) {
      // A deliberate seek back into the clip supersedes a queued advance.
      if (pending !== null && state.plays >= settings.plays &&
          (state.dragging || performance.now() < state.rewindUntil) &&
          event.type === "seeking" && now < v.duration * .9) {
        clearTimeout(pending);
        pending = null;
        state.plays--;
        state.ended = false;
      }
      if (state.ended && now < v.duration * .5) state.ended = false;
      tiktokProgress(state, now, event.type);
      return;
    }
    if (state.ended && now < v.duration * 0.5) state.ended = false;

    // Native loop=true skips "ended". Require a jump across the end/start
    // boundary, while playing, with no recent user scrub.
    const tail = Math.min(v.duration * 0.32, Math.max(0.48, v.playbackRate * 0.4));
    const crossed = state.time >= v.duration - tail && now <= tail;
    const wrapped = crossed && !v.paused && performance.now() - lastInput > 650;
    if (!youtube && crossed && v.paused && event.type === "seeking" && performance.now() - lastInput > 650) {
      state.resetAt = performance.now();
    }
    const resumed = !v.paused && now <= tail && performance.now() - state.resetAt < 500 &&
      performance.now() - lastInput > 650;
    if (!v.paused || now > tail) state.resetAt = -Infinity;
    state.time = now;
    if ((wrapped || resumed) && foreground(v)) finished(state, true);
  }

  for (const type of ["timeupdate", "playing", "seeking", "seeked", "ended", "emptied", "loadedmetadata"]) {
    document.addEventListener(type, sample, true);
  }
  function userInput(event) {
    if (!event.isTrusted) return;
    cancelVerification();
    lastInput = performance.now();
    stalled = null;
    const navigation = event.type === "wheel" ||
      ["ArrowDown", "ArrowUp", "PageDown", "PageUp"].includes(event.key);
    if (tiktok && !navigation) {
      const release = event.type === "pointerup" || event.type === "pointercancel";
      // A release can follow an actual ended event. Keep that navigation.
      if (!release && (retry !== null || (pending !== null && !current?.plays))) reset();
      if (!current) return;
      const v = current.video;
      if (event.type === "pointerdown") {
        current.dragging = true;
        current.restartAt = undefined;
      } else if (release) {
        current.dragging = false;
        // Start from the user's chosen position, even when seeked is delayed.
        if (pending === null && !v.ended && sameClip(current, v)) {
          current.time = v.currentTime;
          current.sampledAt = performance.now();
          current.rewindUntil = 0;
          if (enabled() && Number.isFinite(v.duration) && v.duration > 0)
            tiktokProgress(current, v.currentTime, "release");
        }
      } else if (event.type === "keydown") {
        // Only backwards seeks can masquerade as a loop.
        const rewind = ["ArrowLeft", "Home", "j", "J", "0"].includes(event.key);
        current.rewindUntil = rewind ? lastInput + 650 : 0;
        if (rewind) current.restartAt = undefined;
      }
      return;
    }
    if (retry !== null || pending !== null || navigation) reset();
  }
  for (const type of ["pointerdown", "pointerup", "wheel", "keydown", tiktok ? "pointercancel" : "touchstart"]) {
    document.addEventListener(type, userInput, {capture: true, passive: true});
  }
  if (tiktok) window.addEventListener("blur", () => {
    if (current) current.dragging = false;
  });
  document.addEventListener("yt-navigate-start", reset, true);
  document.addEventListener("visibilitychange", () => { cancelVerification(); reset(); }, true);
  window.addEventListener("pagehide", () => { cancelVerification(); reset(); });
  window.addEventListener("popstate", reset);

  // Some players suppress media events or rewind without sending "ended".
  // Sample the playing clip as a backup if the site suppresses events.
  function monitor() {
    if (!chrome.runtime?.id) { restoreLoop(current); clearInterval(poll); return; }
    if (tiktok && current?.restoreLoop && (!enabled() || !sameClip(current, current.video) ||
        !visibleArea(current.video))) restoreLoop(current);
    if (!eligible() || pending !== null) return;
    const v = current?.video;
    if (settings.skipAds && performance.now() >= nextAdCheck) {
      nextAdCheck = performance.now() + 400;
      const active = v && !v.paused && foreground(v, true) ? v :
        [...document.querySelectorAll("video")].find(el => !el.paused && foreground(el, true));
      if (active) {
        if (!sameClip(attemptedAd, active)) attemptedAd = null;
        tryAd(active);
      }
      if (pending !== null) return;
    }
    if (youtube) return;
    if (v?.ended && !current.ended && sameClip(current, v) && foreground(v)) {
      sample({type: "ended", target: v});
      return;
    }
    if (v && v.isConnected && !v.paused && sameClip(current, v) && visibleArea(v)) {
      sample({type: "poll", target: v});
      return;
    }
    for (const player of document.querySelectorAll("video")) {
      if (!player.paused && foreground(player)) {
        sample({type: "poll", target: player});
        return;
      }
    }
  }

  async function reload() {
    cancelVerification();
    reset();
    stalled = null;
    attemptedAd = null;
    nextAdCheck = 0;
    clearInterval(poll);
    settings = readDoomSettings(await chrome.storage.local.get(doomDefaults));
    settings.skipAds = settings.skipAds && settings["ads_" + platform];
    settings.plays = settings["plays_" + platform] || settings.plays;
    if ((!youtube || settings.skipAds) && settings.enabled && settings[platform]) poll = setInterval(monitor, youtube ? 400 : tiktok ? 160 : 220);
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.saveStats && settings) {
      cancelVerification();
      settings.saveStats = changes.saveStats.newValue !== false;
    }
    if (Object.keys(changes).some(key => key !== "saveStats" && Object.hasOwn(doomDefaults, key))) reload();
  });
  function feedStatus() {
    if (!tiktok || !supported()) return null;
    if (editing()) return "Waiting for text input to finish";
    if (retry !== null || pending !== null) return "Advancing";
    if (!current || !sameClip(current, current.video) || !foreground(current.video, true)) return "Waiting for player";
    const v = current.video;
    if (v.paused && !v.ended) return "Paused";
    if (!Number.isFinite(v.duration)) return "Waiting for duration";
    return "Play " + Math.min(settings.plays, current.plays + 1) + "/" + settings.plays +
      " · " + Math.floor(v.currentTime) + "s / " + Math.ceil(v.duration) + "s";
  }
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type === "doom-status") respond({platform, supported: supported(), count, detail: feedStatus(),
      stalled: !!stalled && sameClip(stalled, stalled.video) && !!visibleArea(stalled.video)});
  });
  reload();
})();
