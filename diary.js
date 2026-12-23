import { assetURL, buttonLink, dateLabel, escape, pageTitle, personName, photo, shopBracket } from "./components.js";
import { japanTime, shiftForDate } from "./schedule.js";

function diaryDate(date) {
  const parts = /^(\d{2})\/(\d{2})\s+(\d{2}:\d{2})$/.exec(date);
  if (!parts) return escape(date);
  const [, month, day, time] = parts;
  return `<time datetime="${month}-${day}">${month}/${day}</time> <time datetime="${time}">${time}</time>`;
}

function diaryPhoto(post, t) {
  return /^D-\d+\.jpg$/.test(post.photo) ? assetURL(`assets/diary/${post.photo}`) : null;
}

function diaryPost(post, context, castIds, heading) {
  const { t, url } = context;
  const source = diaryPhoto(post, t);
  const characters = Array.from(post.body);
  const limit = 105;
  const summary = characters.length > limit
    ? `${characters.slice(0, limit).join("").trimEnd()}…` : post.body;
  const author = escape(post.author);
  const member = context.members.find(({ id }) => id === post.castId);
  return `<li><article class="diary-card" data-diary-id="${escape(post.id)}">
    ${source ? `<div class="diary-picture"><img class="photo-image" src="${escape(source)}"
      alt="${escape(t("diaryPhotoAlt", { author: post.author }))}" loading="lazy" decoding="async"></div>` : ""}
    <div class="diary-copy">
      <header>
        <${heading}>${escape(post.title)}</${heading}>
        <div class="diary-meta">
          ${castIds.has(post.castId)
            ? `<a href="${escape(url("detail", { cast: post.castId }))}" data-route>${author}</a>${member ? shopBracket(member, context) : ""}`
            : `<span>${author}</span>`}
          <span class="diary-date">${diaryDate(post.date)}</span>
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
  return `<main id="main" class="container content-page feed-container">
    ${pageTitle(t("diaryTitle"), `<strong class="directory-count">${t("diaryCount", { count: diary.length })}</strong>`)}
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
      <h1 id="page-title" tabindex="-1">${escape(post.title)}</h1>
      <div class="diary-post-meta">
        ${member
          ? `<a href="${escape(url("detail", { cast: member.id }))}" data-route>${escape(post.author)}</a>${shopBracket(member, context)}`
          : `<span>${escape(post.author)}</span>`}
        <span>${t("diaryPostedLabel")}: ${diaryDate(post.date)}</span>
        ${shop && !member ? `<a href="${escape(url("shop", { shop: shop.id }))}" data-route>${escape(shopName)}</a>` : ""}
      </div>
      ${source ? `<div class="diary-post-photo"><img class="photo-image" src="${escape(source)}"
        alt="${escape(t("diaryPhotoAlt", { author: post.author }))}" loading="eager" decoding="async"></div>` : ""}
      <p class="diary-post-body">${escape(post.body)}</p>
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
