import { assetURL, avatar, buttonLink, dateLabel, escape, icon, pageTitle, personName, photo, shopBracket } from "./components.js";
import { japanTime, shiftForDate } from "./schedule.js";
import { trField } from "./i18n.js";
import { diaryVotesKey, followButton, readFollows, readVotes, shareLink, svgIcons, syncFollowButtons, toggleFollow, toggleVote } from "./social.js";

/* v43: freshness — the dataset's latest posting day is derived from the
   diary data itself (max date string; format is MM/DD HH:MM so string
   order is chronological within the dataset). Posts on that day carry
   the existing NEW badge; no dates or counts are invented. */
function latestDiaryDay(diary) {
  let max = "";
  for (const post of diary ?? []) if (post.date > max) max = post.date;
  return max.slice(0, 5);
}

function isLatestPost(post, context) {
  const day = latestDiaryDay(context.diary);
  return day !== "" && post.date.slice(0, 5) === day;
}

function newBadge(context) {
  return `<span class="badge badge--new diary-new">${context.t("new")}</span>`;
}

function diaryDate(date) {
  const parts = /^(\d{2})\/(\d{2})\s+(\d{2}:\d{2})$/.exec(date);
  if (!parts) return escape(date);
  const [, month, day, time] = parts;
  return `<time datetime="${month}-${day}">${month}/${day}</time> <time datetime="${time}">${time}</time>`;
}

/* v19: diary author names are stored Japanese; non-ja locales use authorTr
   (built from the cast roster / transcription). */
function authorName(post, member, lang) {
  if (lang === "ja") return post.author;
  return post.authorTr?.[lang] ?? (member ? personName(member, lang) : post.author);
}

function diaryPhoto(post, t) {
  return /^D-\d+\.jpg$/.test(post.photo) ? assetURL(`assets/diary/${post.photo}`) : null;
}

function diaryPost(post, context, castIds, heading) {
  const { t, url, lang } = context;
  const source = diaryPhoto(post, t);
  const bodyText = trField(post, "body", lang);
  const characters = Array.from(bodyText);
  const limit = 105;
  const summary = characters.length > limit
    ? `${characters.slice(0, limit).join("").trimEnd()}…` : bodyText;
  const member = context.members.find(({ id }) => id === post.castId);
  const author = escape(authorName(post, member, lang));
  return `<li><article class="diary-card" data-diary-id="${escape(post.id)}">
    ${source ? `<button type="button" class="diary-picture" data-action="diaryViewerOpen" data-post="${escape(post.id)}"
      aria-label="${escape(t("diaryViewer"))}"><img class="photo-image" src="${escape(source)}"
      alt="${escape(t("diaryPhotoAlt", { author: authorName(post, member, lang) }))}" loading="lazy" decoding="async"></button>` : ""}
    <div class="diary-copy">
      <header>
        <${heading}>${escape(trField(post, "title", lang))}</${heading}>
        <div class="diary-meta">
          ${castIds.has(post.castId)
            ? `<a href="${escape(url("detail", { cast: post.castId }))}" data-route>${author}</a>${member ? shopBracket(member, context) : ""}`
            : `<span>${author}</span>`}
          <span class="diary-date">${diaryDate(post.date)}</span>
          ${isLatestPost(post, context) ? newBadge(context) : ""}
        </div>
      </header>
      <p class="diary-excerpt">${escape(summary)}</p>
      <a class="diary-more" href="${escape(url("diarypost", { post: post.id }))}" data-route>${t("diaryExpand")} ›</a>
    </div>
  </article></li>`;
}

export function diaryFeed(posts, context, heading = "h2") {
  const castIds = new Set(context.members.map(({ id }) => id));
  return `<ul class="diary-feed">${posts.map((post) => diaryPost(post, context, castIds, heading)).join("")}</ul>`;
}

export function diaryPage(context) {
  const { diary, t } = context;
  /* v43: latest-day highlight — the three newest posts of the dataset's
     latest posting day, shown first with the NEW badge and that day's
     date (both from the data / existing i18n keys only). */
  const day = latestDiaryDay(diary);
  const latest = day
    ? diary.filter((post) => post.date.slice(0, 5) === day)
        .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3)
    : [];
  return `<main id="main" class="container content-page feed-container">
    ${pageTitle(t("diaryTitle"), `<strong class="directory-count">${t("diaryCount", { count: diary.length })}</strong>`)}
    ${diary.some((post) => diaryPhoto(post)) ? `<p class="diary-viewer-bar"><button type="button" class="button button--dark" data-action="diaryViewerOpen">${t("diaryViewer")}</button></p>` : ""}
    ${latest.length ? `<section class="diary-latest"><h2>${newBadge(context)} ${t("diaryPostedLabel")}: ${escape(day)}</h2>${diaryFeed(latest, context, "h3")}</section>` : ""}
    ${diary.length ? diaryFeed(diary, context)
      : `<p class="empty-state">${t("diaryEmpty")}</p>`}
  </main>`;
}

function shiftInfo(post, member, day) {
  if (!member) return null;
  const parts = /^(\d{2})\/(\d{2})\s+(\d{2}:\d{2})$/.exec(post.date);
  if (!parts) return null;
  const year = Number(day.date.slice(0, 4));
  let iso = `${year}-${parts[1]}-${parts[2]}`;
  if (iso > day.date) iso = `${year - 1}-${parts[1]}-${parts[2]}`;
  const probe = (isoDate) => shiftForDate(member, japanTime(new Date(`${isoDate}T12:00:00+09:00`)));
  const sameDay = probe(iso);
  if (sameDay) return { iso, shift: sameDay, nearest: false };
  for (let offset = 1; offset <= 14; offset++) {
    for (const sign of [1, -1]) {
      const probeDate = new Date(`${iso}T12:00:00+09:00`);
      probeDate.setUTCDate(probeDate.getUTCDate() + offset * sign);
      const candidate = probeDate.toISOString().slice(0, 10);
      const shift = probe(candidate);
      if (shift) return { iso: candidate, shift, nearest: true };
    }
  }
  return null;
}

/* v26: author follow + like/bad votes + share for diary posts. Votes store
   only the viewer's own choice under their own key (never counts). The
   page-level follow button uses the shared followToggle action; the
   viewer uses in-place diaryFollow so the slideshow is not destroyed. */
function diaryVoteButtons(post, context, votes) {
  const { t } = context;
  const vote = votes[post.id] ?? null;
  return `<span class="diary-votes">
    <button type="button" class="diary-vote${vote === "like" ? " is-on" : ""}" data-action="diaryVote" data-vote="like" data-post="${escape(post.id)}" aria-pressed="${vote === "like"}" aria-label="${escape(t("like"))}">${svgIcons.thumbUp}<span>${escape(t("like"))}</span></button>
    <button type="button" class="diary-vote${vote === "bad" ? " is-on" : ""}" data-action="diaryVote" data-vote="bad" data-post="${escape(post.id)}" aria-pressed="${vote === "bad"}" aria-label="${escape(t("bad"))}">${svgIcons.thumbDown}<span>${escape(t("bad"))}</span></button>
    <button type="button" class="diary-vote diary-share" data-action="diaryShare" data-post="${escape(post.id)}" aria-label="${escape(t("share"))}">${svgIcons.share}<span>${escape(t("share"))}</span></button>
  </span>`;
}

/* v29: TikTok-style right rail for diary photos (viewer slides and the
   post page photo). Avatar (tap = cast detail) carries the follow toggle
   as a small round badge under it — plus when not following, check when
   following — mirroring the reel rail. Like / bad / share are icon-only
   circles; votes never show counts, only the viewer's own state. */
function diaryRail(post, member, context, votes, follows) {
  const { t, url, lang } = context;
  const vote = votes[post.id] ?? null;
  const name = member ? authorName(post, member, lang) : "";
  const active = member ? follows.has(member.id) : false;
  return `<div class="diary-rail">
    ${member ? `<div class="diary-rail-follow">
      <a class="diary-rail-avatar" href="${escape(url("detail", { cast: member.id }))}" data-route aria-label="${escape(name)}">${avatar(member, lang)}</a>
      <button type="button" class="diary-rail-badge${active ? " is-on" : ""}" data-action="diaryFollow" data-cast="${escape(member.id)}"
        aria-pressed="${active}" aria-label="${escape(t(active ? "following" : "follow"))} · ${escape(name)}">
        <span class="follow-state-icon" aria-hidden="true">${active ? svgIcons.check : svgIcons.plus}</span>
      </button>
    </div>` : ""}
    <button type="button" class="diary-rail-action diary-rail-vote${vote === "like" ? " is-on" : ""}" data-action="diaryVote" data-vote="like" data-post="${escape(post.id)}" aria-pressed="${vote === "like"}" aria-label="${escape(t("like"))}">${svgIcons.thumbUp}</button>
    <button type="button" class="diary-rail-action diary-rail-vote${vote === "bad" ? " is-on" : ""}" data-action="diaryVote" data-vote="bad" data-post="${escape(post.id)}" aria-pressed="${vote === "bad"}" aria-label="${escape(t("bad"))}">${svgIcons.thumbDown}</button>
    <button type="button" class="diary-rail-action" data-action="diaryShare" data-post="${escape(post.id)}" aria-label="${escape(t("share"))}">${svgIcons.share}</button>
  </div>`;
}

export function diaryPostPage(context) {
  const { diary, post: postId, members, shops, t, lang, url, day } = context;
  const post = diary.find(({ id }) => id === postId);
  if (!post) {
    return `<main id="main" class="container content-page feed-container">
      ${pageTitle(t("diaryTitle"))}
      <p class="empty-state">${t("diaryEmpty")}</p>
      <p><a class="back-link" href="${escape(url("diary"))}" data-route>‹ ${t("diaryTitle")}</a></p>
    </main>`;
  }
  const member = members.find(({ id }) => id === post.castId);
  const shop = shops.find(({ id }) => id === post.shopId);
  const source = diaryPhoto(post, t);
  const shift = shiftInfo(post, member, day);
  const related = diary.filter((entry) => entry.castId === post.castId && entry.id !== post.id)
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const shopName = shop ? (typeof shop.name === "string" ? shop.name : shop.name[lang] ?? shop.name.en) : "";
  return `<main id="main" class="container content-page feed-container diary-post-page">
    <a class="back-link" href="${escape(url("diary"))}" data-route>‹ ${t("diaryTitle")}</a>
    <article class="diary-post">
      <h1 id="page-title" tabindex="-1">${escape(trField(post, "title", lang))}</h1>
      <div class="diary-post-meta">
        ${member
          ? `<a href="${escape(url("detail", { cast: member.id }))}" data-route>${escape(authorName(post, member, lang))}</a>${shopBracket(member, context)}`
          : `<span>${escape(authorName(post, member, lang))}</span>`}
        <span>${t("diaryPostedLabel")}: ${diaryDate(post.date)}</span>
        ${isLatestPost(post, context) ? newBadge(context) : ""}
        ${shop && !member ? `<a href="${escape(url("shop", { shop: shop.id }))}" data-route>${escape(shopName)}</a>` : ""}
      </div>
      ${source ? `<div class="diary-post-photo"><img class="photo-image" src="${escape(source)}"
        alt="${escape(t("diaryPhotoAlt", { author: authorName(post, member, lang) }))}" loading="eager" decoding="async">
        ${diaryRail(post, member, context, readVotes(diaryVotesKey), readFollows())}
      </div>` : `<div class="diary-social">
        ${member ? followButton(member, context) : ""}
        ${diaryVoteButtons(post, context, readVotes(diaryVotesKey))}
      </div>`}
      <p class="diary-post-body">${escape(trField(post, "body", lang))}</p>
      ${shift ? `<section class="panel diary-shift"><h2>${t(shift.nearest ? "diaryShiftNearest" : "diaryShiftDay")}</h2>
        <p><time datetime="${shift.iso}">${escape(dateLabel(shift.iso, lang, { weekday: "short", month: "short", day: "numeric" }))}</time>
        <strong>${escape(shift.shift.start)}–${escape(shift.shift.end)}</strong></p></section>`
      : member ? `<section class="panel diary-shift diary-shift--none"><h2>${t("diaryShiftDay")}</h2>
        <p class="muted">${t("diaryShiftNone")}</p></section>` : ""}
      ${member ? `<section class="panel diary-cast">
        <a class="diary-cast-link" href="${escape(url("detail", { cast: member.id }))}" data-route>
          ${photo({ src: member.media.photos[0], alt: t("photoAlt", { name: personName(member, lang) }), label: t("photo"), shape: "square" })}
          <span class="diary-cast-name">${escape(personName(member, lang))}${shopBracket(member, context)}</span>
        </a>
        ${buttonLink(url("detail", { cast: member.id }), t("diaryViewCast"), "dark")}
      </section>` : ""}
    </article>
    ${related.length ? `<section class="region-list"><h2>${t("diaryRelated")}</h2>${diaryFeed(related, context, "h3")}</section>` : ""}
  </main>`;
}

/* ---------- Photo diary slideshow viewer (reel-style, one photo at a time) ---------- */

let activeViewer;
const viewerAutoMs = 3200;

function viewerPosts(context) {
  return context.diary.filter((post) => diaryPhoto(post));
}

function viewerMarkup(context) {
  const { t, url, lang } = context;
  const votes = readVotes(diaryVotesKey);
  const follows = readFollows();
  return `<dialog class="diary-viewer" aria-label="${t("diaryViewer")}">
    <div class="diary-viewer-track">${viewerPosts(context).map((post) => {
      const member = context.members.find(({ id }) => id === post.castId);
      return `<section class="diary-viewer-slide">
      <img class="diary-viewer-photo" src="${escape(diaryPhoto(post))}"
        alt="${escape(t("diaryPhotoAlt", { author: authorName(post, member, lang) }))}" loading="lazy" decoding="async">
      <span class="diary-viewer-caption">
        <span class="diary-viewer-post-title">${escape(trField(post, "title", lang))}</span>
        <span class="diary-viewer-author">${member
          ? `<a href="${escape(url("detail", { cast: member.id }))}" data-route>${escape(authorName(post, member, lang))}</a>${shopBracket(member, context)}`
          : `<span>${escape(authorName(post, member, lang))}</span>`}</span>
        <a class="diary-viewer-more" href="${escape(url("diarypost", { post: post.id }))}" data-route>${t("diaryExpand")} ›</a>
      </span>
      ${diaryRail(post, member, context, votes, follows)}
    </section>`;
    }).join("")}</div>
    <div class="diary-viewer-controls">
      <button type="button" data-action="diaryViewerClose" class="diary-viewer-close" aria-label="${t("close")}">×</button>
      <button type="button" data-action="diaryViewerAuto" aria-label="${t("pause")}">${icon("pause")}</button>
    </div>
    <div class="diary-viewer-steps">
      <button type="button" data-action="diaryViewerPrevious" aria-label="${t("previous")}">↑</button>
      <button type="button" data-action="diaryViewerNext" aria-label="${t("next")}">↓</button>
    </div>
  </dialog>`;
}

function syncViewer() {
  if (!activeViewer) return;
  const { dialog, track, t, auto } = activeViewer;
  if (!dialog.open || !track.clientHeight) return;
  const slides = track.children;
  const index = Math.min(slides.length - 1, Math.max(0, Math.round(track.scrollTop / track.clientHeight)));
  activeViewer.index = index;
  dialog.querySelector('[data-action="diaryViewerPrevious"]').disabled = index === 0;
  dialog.querySelector('[data-action="diaryViewerNext"]').disabled = index === slides.length - 1;
  const toggle = dialog.querySelector('[data-action="diaryViewerAuto"]');
  toggle.setAttribute("aria-label", t(auto ? "pause" : "play"));
  toggle.innerHTML = icon(auto ? "pause" : "play");
}

function moveViewer(offset, wrap = false) {
  if (!activeViewer) return;
  const { track } = activeViewer;
  const count = track.children.length;
  let target = activeViewer.index + offset;
  if (wrap) target = (target + count) % count;
  target = Math.min(count - 1, Math.max(0, target));
  activeViewer.expectIndex = target;
  track.scrollTo({ top: target * track.clientHeight, behavior: "smooth" });
}

function stopViewerAuto() {
  if (!activeViewer) return;
  activeViewer.auto = false;
  if (activeViewer.timer) clearInterval(activeViewer.timer);
  activeViewer.timer = null;
}

function startViewerAuto() {
  if (!activeViewer) return;
  stopViewerAuto();
  activeViewer.auto = true;
  activeViewer.timer = setInterval(() => {
    if (!activeViewer || !activeViewer.dialog.isConnected || document.hidden) return;
    moveViewer(1, true);
  }, viewerAutoMs);
}

function openViewer(control, context) {
  const posts = viewerPosts(context);
  if (!posts.length) return;
  if (activeViewer) {
    if (activeViewer.dialog.isConnected) return;
    /* Navigating via a link inside the viewer re-renders the app, which
       removes the dialog without firing its close event. Drop the stale
       state so the viewer can be opened again. */
    stopViewerAuto();
    document.body.classList.remove("diary-viewer-open");
    activeViewer = null;
  }
  const index = Math.max(0, posts.findIndex(({ id }) => id === control.dataset.post));
  control.closest("#app").insertAdjacentHTML("beforeend", viewerMarkup(context));
  const dialog = document.querySelector(".diary-viewer");
  const track = dialog.querySelector(".diary-viewer-track");
  activeViewer = { dialog, track, index, auto: false, timer: null, t: context.t, expectIndex: index };
  dialog.showModal();
  document.body.classList.add("diary-viewer-open");
  track.scrollTop = index * track.clientHeight;
  startViewerAuto();
  syncViewer();
  dialog.querySelector(".diary-viewer-close").focus();
  track.addEventListener("scroll", () => {
    if (!activeViewer || !track.clientHeight) return;
    const current = Math.min(track.children.length - 1,
      Math.max(0, Math.round(track.scrollTop / track.clientHeight)));
    if (activeViewer.expectIndex != null) {
      /* Programmatic move in flight: only clear the marker once it lands. */
      if (current === activeViewer.expectIndex) activeViewer.expectIndex = null;
    } else if (activeViewer.auto) {
      /* A scroll we did not start is the user swiping: pause auto-advance. */
      stopViewerAuto();
    }
    syncViewer();
  }, { passive: true });
  track.addEventListener("click", (event) => {
    if (!activeViewer || event.target.closest("a, button")) return;
    moveViewer(1);
    if (activeViewer.auto) startViewerAuto();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    stopViewerAuto();
    moveViewer(event.key === "ArrowDown" ? 1 : -1);
    syncViewer();
  });
  dialog.addEventListener("close", () => {
    if (activeViewer?.dialog !== dialog) return;
    stopViewerAuto();
    dialog.remove();
    activeViewer = null;
    document.body.classList.remove("diary-viewer-open");
    control.focus({ preventScroll: true });
  }, { once: true });
}

function syncDiaryVoteButtons(postId, result) {
  document.querySelectorAll(`[data-action="diaryVote"][data-post="${postId}"]`).forEach((button) => {
    const on = result === button.dataset.vote;
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-pressed", String(on));
  });
}

export function diaryAction(action, control, context) {
  if (action === "diaryFollow") {
    const castId = control.dataset.cast;
    if (!/^FX-\d{3}$/.test(castId ?? "")) return true;
    const now = toggleFollow(castId, context);
    syncFollowButtons(castId, now, context);
    return true;
  }
  if (action === "diaryVote") {
    const result = toggleVote(diaryVotesKey, control.dataset.post, control.dataset.vote);
    syncDiaryVoteButtons(control.dataset.post, result);
    return true;
  }
  if (action === "diaryShare") {
    const post = context.diary?.find(({ id }) => id === control.dataset.post);
    const shareURL = new URL(context.url("diarypost", { post: control.dataset.post }), location.href).href;
    shareLink(shareURL, post ? trField(post, "title", context.lang) : "", () => {
      const label = control.querySelector("span:last-child");
      if (label) {
        const original = label.textContent;
        label.textContent = context.t("linkCopied");
        setTimeout(() => { label.textContent = original; }, 1600);
      }
    });
    return true;
  }
  if (action === "diaryViewerOpen") {
    openViewer(control, context);
  } else if (activeViewer) {
    if (action === "diaryViewerClose") {
      activeViewer.dialog.close();
      return true;
    }
    if (action === "diaryViewerPrevious" || action === "diaryViewerNext") {
      stopViewerAuto();
      moveViewer(action === "diaryViewerNext" ? 1 : -1);
    } else if (action === "diaryViewerAuto") {
      if (activeViewer.auto) stopViewerAuto();
      else startViewerAuto();
    } else return false;
    syncViewer();
  } else return false;
  return true;
}
