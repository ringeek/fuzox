import { assetURL, avatar, escape, fromPrice, icon, personName, photoSource, rating, shopBracket } from "./components.js";
import { shiftForDate } from "./schedule.js";

let viewport;
let carouselTimer;
let activeReel;
const visibleTiles = new Set();
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

/* Reel likes are the viewer's own state only (no counts exist in the data),
   kept in localStorage so the ON/OFF state survives revisits. */
const likesKey = "fuzox.likes.v1";
function readLikes() {
  try {
    const parsed = JSON.parse(localStorage.getItem(likesKey) ?? "[]");
    return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : []);
  } catch { return new Set(); }
}
function writeLikes(likes) {
  try { localStorage.setItem(likesKey, JSON.stringify([...likes])); } catch {}
}

const actionIcons = {
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
  bookmark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3H7c-1.1 0-2 .9-2 2v16l7-3 7 3V5c0-1.1-.9-2-2-2z"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/></svg>',
};

function clipName(clip, { members, lang }) {
  const member = members?.find(({ id }) => id === clip.cast);
  return member ? personName(member, lang) : "";
}

const hasVideo = (clip) => /^SC-\d{3,}\.(mp4|webm)$/.test(clip.video ?? "");

/* Web delivery uses the optimized encodes in feed.json (clip.web: silent,
   faststart, roughly a third of the original size) with a poster still
   (clip.poster) shown until the first frame renders. The original files stay
   on disk untouched and are only a fallback when no web encode is listed. */
const videoFile = (clip) => clip.web ?? clip.video;
const posterAttr = (clip) => clip.poster ? ` poster="${assetURL(`assets/shorts/${clip.poster}`)}"` : "";

function clipVisual(clip, member) {
  const video = hasVideo(clip)
    ? `<video data-src="${assetURL(`assets/shorts/${videoFile(clip)}`)}"${posterAttr(clip)} muted loop playsinline preload="none" aria-hidden="true"></video>`
    : "";
  const photoPath = !video && member ? photoSource(member.media?.photos?.[0]) : null;
  const photoImg = photoPath
    ? `<img class="clip-photo" src="${photoPath}" alt="" loading="lazy" aria-hidden="true">`
    : "";
  return `<span class="clip-visual clip-tone-${Number(clip.tone) % 6}" aria-hidden="true">
    ${photoImg}<span class="clip-motion"></span>${video}
  </span>`;
}

function clipTile(clip, context) {
  const member = context.members?.find(({ id }) => id === clip.cast);
  const name = clipName(clip, context) || context.t("video");
  const shift = member && context.day ? shiftForDate(member, context.day) : null;
  const range = shift ? `${shift.start}–${shift.end}` : context.t("off");
  const inner = `
    ${clipVisual(clip, member)}
    <span class="clip-caption">
      <span class="clip-line clip-line--head">${member?.area ? `<span class="area-pill">${escape(context.t(member.area))}</span>` : ""}<span class="clip-name">${escape(name)}</span>${member ? shopBracket(member, context) : ""}</span>
      ${member ? `<span class="clip-line clip-line--meta">${rating(member, context)}</span>
      <span class="clip-line clip-line--meta">${escape(range)}</span>
      <span class="clip-line clip-line--price">${escape(fromPrice(member.prices, context))}</span>` : ""}
    </span>`;
  /* Video tiles open the full-screen reel (starting at that clip); the reel
     caption keeps the link through to the cast detail page. Photo-only tiles
     keep the direct link to the cast detail page. */
  if (hasVideo(clip)) {
    return `<button type="button" class="short-card" data-action="reelOpen" data-clip="${escape(clip.id)}"
    aria-label="${escape(context.t("shortFor", { name }))}">${inner}
  </button>`;
  }
  return `<a class="short-card" href="${escape(context.url("detail", { cast: clip.cast }))}" data-route
    aria-label="${escape(context.t("shortFor", { name }))}">${inner}
  </a>`;
}

export function clipWall(context) {
  const clips = context.feed?.shorts ?? [];
  if (!clips.length) return "";
  return `<section class="short-wall" aria-label="${context.t("shorts")}">
    ${clips.map((clip) => clipTile(clip, context)).join("")}
  </section>`;
}

export function clipStrip(context) {
  const clips = context.feed.shorts;
  if (!clips.length) return "";
  return `<section class="feed-strip"><h2>${context.t("shorts")}</h2>
    <div class="short-strip">${clips.map((clip) => clipTile(clip, context)).join("")}</div>
  </section>`;
}

function updatePlayback(container, shouldPlay, muted = true, release = false) {
  if (!container) return;
  const video = container.querySelector("video");
  if (video) {
    video.muted = muted;
    if (shouldPlay) {
      if (!video.hasAttribute("src")) video.src = video.dataset.src;
      if (video.paused) video.play().catch(() => {});
    } else {
      if (!video.paused) video.pause();
      if (release && video.hasAttribute("src")) {
        video.removeAttribute("src");
        video.load();
      }
    }
  }
  container.classList.toggle("is-playing", shouldPlay);
}

function syncPreviews() {
  for (const tile of visibleTiles) updatePlayback(tile, !activeReel && !document.hidden);
}

function positionCarousel(carousel, index, behavior = "smooth") {
  const track = carousel.querySelector(".banner-track");
  const slide = track.children[index];
  if (!slide) return;
  const start = slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;
  track.scrollTo({ left: start, behavior: reduced.matches ? "instant" : behavior });
}

export function installMedia(root) {
  viewport?.disconnect();
  clearInterval(carouselTimer);
  for (const tile of visibleTiles) updatePlayback(tile, false, true, !tile.isConnected);
  visibleTiles.clear();
  if (activeReel && !activeReel.dialog.isConnected) {
    clearInterval(activeReel.progressTimer);
    clearTimeout(activeReel.toastTimer);
    activeReel = null;
    document.body.classList.remove("reel-open");
  }
  const header = root.querySelector(".site-header")?.offsetHeight ?? 0;
  const bottom = root.querySelector(".mobile-nav")?.offsetHeight ?? 0;
  viewport = new IntersectionObserver((entries) => {
    for (const { target, intersectionRatio } of entries) {
      const visible = intersectionRatio >= .35;
      target.dataset.visible = String(visible);
      if (!target.classList.contains("short-card")) continue;
      if (visible) visibleTiles.add(target);
      else visibleTiles.delete(target);
      updatePlayback(target, visible && !activeReel && !document.hidden, true, !visible);
    }
  }, { rootMargin: `-${header}px 0px -${bottom}px 0px`, threshold: .35 });
  root.querySelectorAll(".short-card, .banner-carousel").forEach((item) => viewport.observe(item));

  const carousel = root.querySelector(".banner-carousel");
  if (!carousel) return;
  const track = carousel.querySelector(".banner-track");
  const slides = [...track.children];
  const dots = [...carousel.querySelectorAll(".carousel-dot")];
  let current = slides.length > 1 ? 1 : 0;
  const markCurrent = () => dots.forEach((dot, index) => dot.setAttribute("aria-current", String(index === current)));
  markCurrent();
  positionCarousel(carousel, current, "instant");
  track.addEventListener("scroll", () => {
    const center = track.scrollLeft + track.clientWidth / 2;
    current = slides.reduce((best, slide, index) => {
      const distance = (item) => Math.abs(item.offsetLeft + item.offsetWidth / 2 - center);
      return distance(slide) < distance(slides[best]) ? index : best;
    }, current);
    markCurrent();
  }, { passive: true });
  carouselTimer = setInterval(() => {
    if (slides.length < 2 || reduced.matches || activeReel || document.hidden || carousel.dataset.visible !== "true"
      || carousel.matches(":hover, :focus-within")) return;
    positionCarousel(carousel, (current + 1) % slides.length);
  }, 5200);
}

function reelMarkup(context) {
  const { t, feed, url } = context;
  const likes = readLikes();
  const favorites = context.wallet?.favorites ?? [];
  return `<dialog class="reel-dialog" aria-label="${t("reel")}">
    <div class="reel-track">${feed.shorts.filter(hasVideo).map((clip) => {
      const m = context.members?.find(({ id }) => id === clip.cast);
      const name = clipName(clip, context);
      const liked = likes.has(clip.id);
      const saved = favorites.includes(clip.cast);
      return `<section class="reel-slide">
      ${clipVisual(clip, m)}
      <span class="reel-caption"><a class="reel-cast" href="${escape(url("detail", { cast: clip.cast }))}" data-route>${m ? avatar(m, context.lang) : ""}<span class="reel-cast-name">${escape(name)}</span></a>${m ? shopBracket(m, context) : ""}</span>
      <div class="reel-actions">
        <button type="button" class="reel-action reel-action--like${liked ? " is-on" : ""}" data-action="reelLike" data-clip="${escape(clip.id)}" aria-pressed="${liked}" aria-label="${escape(t(liked ? "liked" : "like"))} · ${escape(name)}">${actionIcons.heart}<span class="reel-action-label">${escape(t(liked ? "liked" : "like"))}</span></button>
        <button type="button" class="reel-action reel-action--save${saved ? " is-on" : ""}" data-action="reelSave" data-cast="${escape(clip.cast)}" aria-pressed="${saved}" aria-label="${escape(t(saved ? "saved" : "save"))} · ${escape(name)}">${actionIcons.bookmark}<span class="reel-action-label">${escape(t(saved ? "saved" : "save"))}</span></button>
        <button type="button" class="reel-action reel-action--share" data-action="reelShare" data-cast="${escape(clip.cast)}" aria-label="${escape(t("share"))} · ${escape(name)}">${actionIcons.share}<span class="reel-action-label">${escape(t("share"))}</span></button>
      </div>
      <span class="reel-progress" aria-hidden="true"><span class="reel-progress-fill"></span></span>
    </section>`; }).join("")}</div>
    <div class="reel-controls">
      <button type="button" data-action="reelClose" class="reel-close" aria-label="${t("close")}">×</button>
      <button type="button" data-action="reelPause" aria-label="${t("pause")}">${icon("pause")}</button>
    </div>
    <div class="reel-steps">
      <button type="button" data-action="reelPrevious" aria-label="${t("previous")}">↑</button>
      <button type="button" data-action="reelNext" aria-label="${t("next")}">↓</button>
    </div>
    <div class="reel-toast" role="status"></div>
  </dialog>`;
}

/* Start downloading a reel slide's video without playing it, so swiping to
   an adjacent slide begins playback immediately instead of waiting on the
   network. The browser cache keeps re-visits cheap. */
function preloadSlide(slide) {
  const video = slide?.querySelector("video");
  if (video && !video.hasAttribute("src") && video.dataset.src) {
    video.preload = "auto";
    video.src = video.dataset.src;
  }
}

function syncReel() {
  if (!activeReel) return;
  const { dialog, track, t, paused } = activeReel;
  if (!dialog.open || !track.clientHeight) return;
  const slides = track.children;
  const index = Math.min(slides.length - 1, Math.max(0, Math.round(track.scrollTop / track.clientHeight)));
  if (activeReel.playingIndex !== index) {
    updatePlayback(slides[activeReel.playingIndex], false, true, true);
    const oldFill = slides[activeReel.playingIndex]?.querySelector(".reel-progress-fill");
    if (oldFill) oldFill.style.width = "0";
    activeReel.playingIndex = index;
  }
  updatePlayback(slides[index], !paused && !document.hidden);
  preloadSlide(slides[index - 1]);
  preloadSlide(slides[index + 1]);
  const button = dialog.querySelector('[data-action="reelPause"]');
  button.setAttribute("aria-label", t(paused ? "play" : "pause"));
  button.innerHTML = icon(paused ? "play" : "pause");
  dialog.querySelector('[data-action="reelPrevious"]').disabled = index === 0;
  dialog.querySelector('[data-action="reelNext"]').disabled = index === slides.length - 1;
  activeReel.index = index;
  updateProgress();
}

function moveReel(offset) {
  const { track, index } = activeReel;
  track.scrollTo({ top: (index + offset) * track.clientHeight, behavior: reduced.matches ? "instant" : "smooth" });
}

function updateProgress() {
  if (!activeReel) return;
  const slide = activeReel.track.children[activeReel.index];
  const fill = slide?.querySelector(".reel-progress-fill");
  if (!fill) return;
  const video = slide.querySelector("video");
  const ratio = video && Number.isFinite(video.duration) && video.duration > 0
    ? Math.min(1, Math.max(0, video.currentTime / video.duration)) : 0;
  fill.style.width = `${ratio * 100}%`;
}

function showReelToast(message) {
  if (!activeReel) return;
  const toast = activeReel.dialog.querySelector(".reel-toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("is-show");
  clearTimeout(activeReel.toastTimer);
  activeReel.toastTimer = setTimeout(() => toast.classList.remove("is-show"), 1800);
}

function popAction(button) {
  button.classList.remove("is-pop");
  void button.offsetWidth;
  button.classList.add("is-pop");
  setTimeout(() => button.classList.remove("is-pop"), 420);
}

/* Keep every favorite control for a cast in sync after the reel's save
   button changes the wallet: the cards behind the dialog and the detail
   page button are updated in place (a full render would destroy the reel). */
function syncFavoriteButtons(castId, saved, context) {
  document.querySelectorAll(`[data-action="favoriteToggle"][data-cast="${castId}"]`).forEach((button) => {
    button.classList.toggle("is-active", saved);
    button.setAttribute("aria-pressed", String(saved));
    const label = button.getAttribute("aria-label") ?? "";
    const suffix = label.includes(" · ") ? label.slice(label.indexOf(" · ")) : "";
    button.setAttribute("aria-label", `${context.t(saved ? "saved" : "save")}${suffix}`);
    const heart = button.querySelector("span");
    if (heart) heart.textContent = saved ? "♥" : "♡";
  });
  if (context.view === "detail" && context.cast === castId) {
    const button = document.querySelector('[data-action="favorite"]');
    if (button) {
      button.setAttribute("aria-pressed", String(saved));
      button.textContent = context.t(saved ? "saved" : "save");
    }
  }
  document.querySelectorAll(`[data-action="reelSave"][data-cast="${castId}"]`).forEach((button) => {
    button.classList.toggle("is-on", saved);
    button.setAttribute("aria-pressed", String(saved));
    const label = button.querySelector(".reel-action-label");
    if (label) label.textContent = context.t(saved ? "saved" : "save");
  });
}

function toggleLike(control, context) {
  const clipId = control.dataset.clip;
  const likes = readLikes();
  const liked = !likes.has(clipId);
  if (liked) likes.add(clipId); else likes.delete(clipId);
  writeLikes(likes);
  const clip = context.feed?.shorts.find(({ id }) => id === clipId);
  const name = clip ? clipName(clip, context) : "";
  control.classList.toggle("is-on", liked);
  control.setAttribute("aria-pressed", String(liked));
  control.setAttribute("aria-label", `${context.t(liked ? "liked" : "like")} · ${name}`);
  const label = control.querySelector(".reel-action-label");
  if (label) label.textContent = context.t(liked ? "liked" : "like");
  if (liked) popAction(control);
}

function toggleSave(control, context) {
  const castId = control.dataset.cast;
  if (!/^FX-\d{3}$/.test(castId ?? "")) return;
  let saved = false;
  context.transact((state) => {
    saved = !state.favorites.includes(castId);
    state.favorites = saved ? [...state.favorites, castId] : state.favorites.filter((id) => id !== castId);
  }).then(() => {
    syncFavoriteButtons(castId, saved, context);
    if (saved) popAction(control);
  });
}

async function shareClip(control, context) {
  const castId = control.dataset.cast;
  const clip = context.feed?.shorts.find(({ cast }) => cast === castId);
  const name = clip ? clipName(clip, context) : "";
  const shareURL = new URL(context.url("detail", { cast: castId }), location.href).href;
  if (navigator.share) {
    try { await navigator.share({ title: name || "FUZOX", url: shareURL }); } catch {}
    return;
  }
  try {
    await navigator.clipboard.writeText(shareURL);
    showReelToast(context.t("linkCopied"));
  } catch {
    const area = document.createElement("textarea");
    area.value = shareURL;
    document.body.append(area);
    area.select();
    try { document.execCommand("copy"); showReelToast(context.t("linkCopied")); } catch {}
    area.remove();
  }
}

function openReel(control, context) {
  const index = context.feed.shorts.filter(hasVideo).findIndex(({ id }) => id === control.dataset.clip);
  if (index < 0 || activeReel) return;
  control.closest("#app").insertAdjacentHTML("beforeend", reelMarkup(context));
  const dialog = document.querySelector(".reel-dialog");
  const track = dialog.querySelector(".reel-track");
  activeReel = { dialog, track, index, paused: false, t: context.t };
  dialog.showModal();
  document.body.classList.add("reel-open");
  track.scrollTop = index * track.clientHeight;
  syncPreviews();
  syncReel();
  activeReel.progressTimer = setInterval(updateProgress, 200);
  dialog.querySelector(".reel-close").focus();
  track.addEventListener("scroll", () => {
    if (activeReel && Math.round(track.scrollTop / track.clientHeight) !== activeReel.index) syncReel();
  }, { passive: true });
  track.addEventListener("click", (event) => {
    if (!activeReel || event.target.closest("a, button")) return;
    activeReel.paused = !activeReel.paused;
    syncReel();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    moveReel(event.key === "ArrowDown" ? 1 : -1);
  });
  dialog.addEventListener("close", () => {
    if (activeReel?.dialog !== dialog) return;
    clearInterval(activeReel.progressTimer);
    clearTimeout(activeReel.toastTimer);
    updatePlayback(track.children[activeReel.playingIndex], false, true, true);
    dialog.remove();
    activeReel = null;
    document.body.classList.remove("reel-open");
    syncPreviews();
    control.focus({ preventScroll: true });
  }, { once: true });
}

export function mediaAction(action, control, context) {
  if (action === "carousel") {
    positionCarousel(control.closest(".banner-carousel"), Number(control.dataset.index));
  } else if (action === "reelOpen") {
    openReel(control, context);
  } else if (activeReel) {
    if (action === "reelClose") {
      activeReel.dialog.close();
      return true;
    }
    if (action === "reelPrevious" || action === "reelNext") moveReel(action === "reelNext" ? 1 : -1);
    if (action === "reelPause") activeReel.paused = !activeReel.paused;
    if (action === "reelLike") toggleLike(control, context);
    if (action === "reelSave") toggleSave(control, context);
    if (action === "reelShare") shareClip(control, context);
    syncReel();
  } else return false;
  return true;
}

document.addEventListener("visibilitychange", () => {
  syncPreviews();
  syncReel();
});
