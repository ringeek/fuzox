import { assetURL, escape, fromPrice, icon, personName, photoSource, rating, shopBracket } from "./components.js";
import { shiftForDate } from "./schedule.js";

let viewport;
let carouselTimer;
let activeReel;
const visibleTiles = new Set();
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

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
  return `<dialog class="reel-dialog" aria-label="${t("reel")}">
    <div class="reel-track">${feed.shorts.filter(hasVideo).map((clip) => { const m = context.members?.find(({ id }) => id === clip.cast); return `<section class="reel-slide">
      ${clipVisual(clip, m)}
      <span class="reel-caption"><a href="${escape(url("detail", { cast: clip.cast }))}" data-route>${escape(clipName(clip, context))}</a>${m ? shopBracket(m, context) : ""}</span>
    </section>`; }).join("")}</div>
    <div class="reel-controls">
      <button type="button" data-action="reelClose" class="reel-close" aria-label="${t("close")}">×</button>
      <button type="button" data-action="reelPause" aria-label="${t("pause")}">${icon("pause")}</button>
      <button type="button" data-action="reelMute" aria-label="${t("muted")}" hidden>${icon("volume")}</button>
    </div>
    <div class="reel-steps">
      <button type="button" data-action="reelPrevious" aria-label="${t("previous")}">↑</button>
      <button type="button" data-action="reelNext" aria-label="${t("next")}">↓</button>
    </div>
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
  const { dialog, track, t, paused, muted } = activeReel;
  if (!dialog.open || !track.clientHeight) return;
  const slides = track.children;
  const index = Math.min(slides.length - 1, Math.max(0, Math.round(track.scrollTop / track.clientHeight)));
  if (activeReel.playingIndex !== index) {
    updatePlayback(slides[activeReel.playingIndex], false, true, true);
    activeReel.playingIndex = index;
  }
  updatePlayback(slides[index], !paused && !document.hidden, muted);
  preloadSlide(slides[index - 1]);
  preloadSlide(slides[index + 1]);
  const button = dialog.querySelector('[data-action="reelPause"]');
  button.setAttribute("aria-label", t(paused ? "play" : "pause"));
  button.innerHTML = icon(paused ? "play" : "pause");
  dialog.querySelector('[data-action="reelPrevious"]').disabled = index === 0;
  dialog.querySelector('[data-action="reelNext"]').disabled = index === slides.length - 1;
  const sound = dialog.querySelector('[data-action="reelMute"]');
  sound.hidden = !slides[index].querySelector("video");
  sound.setAttribute("aria-label", t(muted ? "muted" : "unmuted"));
  activeReel.index = index;
}

function moveReel(offset) {
  const { track, index } = activeReel;
  track.scrollTo({ top: (index + offset) * track.clientHeight, behavior: reduced.matches ? "instant" : "smooth" });
}

function openReel(control, context) {
  const index = context.feed.shorts.filter(hasVideo).findIndex(({ id }) => id === control.dataset.clip);
  if (index < 0 || activeReel) return;
  control.closest("#app").insertAdjacentHTML("beforeend", reelMarkup(context));
  const dialog = document.querySelector(".reel-dialog");
  const track = dialog.querySelector(".reel-track");
  activeReel = { dialog, track, index, paused: false, muted: true, t: context.t };
  dialog.showModal();
  document.body.classList.add("reel-open");
  track.scrollTop = index * track.clientHeight;
  syncPreviews();
  syncReel();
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
    if (action === "reelMute") activeReel.muted = !activeReel.muted;
    syncReel();
  } else return false;
  return true;
}

document.addEventListener("visibilitychange", () => {
  syncPreviews();
  syncReel();
});
