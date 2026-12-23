import { assetURL, escape, pageTitle } from "./components.js";

function diaryDate(date) {
  const parts = /^(\d{2})\/(\d{2})\s+(\d{2}:\d{2})$/.exec(date);
  if (!parts) return escape(date);
  const [, month, day, time] = parts;
  return `<time datetime="${month}-${day}">${month}/${day}</time> <time datetime="${time}">${time}</time>`;
}

function diaryPost(post, { t, url }, castIds, heading) {
  const source = /^D-\d+\.jpg$/.test(post.photo) ? assetURL(`assets/diary/${post.photo}`) : null;
  const characters = Array.from(post.body);
  const limit = 105;
  const summary = characters.length > limit
    ? `${characters.slice(0, limit).join("").trimEnd()}…` : post.body;
  const author = escape(post.author);
  return `<li><article class="diary-card" data-diary-id="${escape(post.id)}">
    ${source ? `<div class="diary-picture"><img class="photo-image" src="${escape(source)}"
      alt="${escape(t("diaryPhotoAlt", { author: post.author }))}" loading="lazy" decoding="async"></div>` : ""}
    <div class="diary-copy">
      <header>
        <${heading}>${escape(post.title)}</${heading}>
        <div class="diary-meta">
          ${castIds.has(post.castId)
            ? `<a href="${escape(url("detail", { cast: post.castId }))}" data-route>${author}</a>`
            : `<span>${author}</span>`}
          <span class="diary-date">${diaryDate(post.date)}</span>
        </div>
      </header>
      <details class="diary-details">
        <summary>
          <span class="diary-excerpt">${escape(summary)}</span>
          <span class="diary-expand">${t("diaryExpand")}</span>
          <span class="diary-collapse">${t("diaryCollapse")}</span>
        </summary>
        <p class="diary-body">${escape(post.body)}</p>
      </details>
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
