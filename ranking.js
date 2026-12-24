import { breadcrumbs, escape, fromPrice, genreSlugOf, homeSegment, pageTitle, personName, photo, photoSource, rating, shopBracket } from "./components.js";
import { bookingTimes, shiftForDate } from "./schedule.js";
import { noPhoto } from "./directory.js";
import { localLabel, prioritizeShops, shopPriceRange } from "./shops.js";

export const rankingPeriods = ["today", "week", "overall"];

/* v24: ranking rebuilt as a single vertical list in two parts, following
   the reference layout structure: the top five are wide banner cards
   (photo on the right, rank shown as an oversized ghost number behind the
   info column, rank chip + name + bracket + rating/shift + price, with the
   Book button in normal flow), and ranks six and below are compact rows
   (rank badge, square thumbnail, info, price + Book on the right).
   Rank 1 is a taller hero banner; ranks 2-5 share one banner size.
   Names are never truncated: they wrap inside the info column. */

function favButton(member, context) {
  const { t, wallet } = context;
  const name = personName(member, context.lang);
  const active = wallet.favorites.includes(member.id);
  return `<button type="button" class="fav-button${active ? " is-active" : ""}"
    data-action="favoriteToggle" data-cast="${escape(member.id)}"
    aria-pressed="${active}"
    aria-label="${t(active ? "saved" : "save")} · ${escape(name)}">
    <span aria-hidden="true">${active ? "♥" : "♡"}</span>
  </button>`;
}

function bookButton(member, shift, context) {
  const { t, url, wallet, day } = context;
  const earliest = shift && bookingTimes(member, day.date, day, wallet.reservations)[0];
  const canBook = context.bookingAlways || (member.features?.featuredBooking && earliest);
  if (!canBook) return "";
  return `<a class="card-book rk-book" href="${escape(url("booking", { cast: member.id, date: day.date }))}" data-route>
    <span class="book-mark" aria-hidden="true">F</span>${t("book")}
  </a>`;
}

export function castRankCard(member, rank, context) {
  const { t, lang, url } = context;
  const name = personName(member, lang);
  const shift = shiftForDate(member, context.day);
  const range = shift ? `${shift.start}–${shift.end}` : t("off");
  const source = member.media.photos.find(photoSource) ?? noPhoto;
  const meta = `<div class="rk-meta">${rating(member, context)}<span class="rk-shift">${escape(range)}</span></div>`;
  const foot = `<div class="rk-foot"><span class="rk-price">${escape(fromPrice(member.prices, context))}</span>${bookButton(member, shift, context)}</div>`;
  if (rank <= 5) {
    return `<article class="rk-card rk-banner${rank === 1 ? " rk-banner--hero" : ""}">
      <div class="rk-info">
        <span class="rk-ghost" aria-hidden="true">${rank}</span>
        <span class="rk-chip">No.${rank}</span>
        <h3 class="rk-name"><a href="${escape(url("detail", { cast: member.id }))}" data-route>${escape(name)}</a></h3>
        ${shopBracket(member, context)}
        ${meta}
        ${foot}
      </div>
      <a class="rk-photo" href="${escape(url("detail", { cast: member.id }))}" data-route aria-label="${escape(name)}">
        ${photo({ src: source, alt: "", label: t("photo"), shape: "square" })}
      </a>
      ${favButton(member, context)}
    </article>`;
  }
  return `<article class="rk-card rk-row">
    <span class="rk-badge" aria-hidden="true">${rank}</span>
    <a class="rk-thumb" href="${escape(url("detail", { cast: member.id }))}" data-route aria-label="${escape(name)}">
      ${photo({ src: source, alt: "", label: t("photo"), shape: "square" })}
    </a>
    <div class="rk-row-info">
      <h3 class="rk-name"><a href="${escape(url("detail", { cast: member.id }))}" data-route>${escape(name)}</a></h3>
      ${shopBracket(member, context)}
      ${meta}
    </div>
    <div class="rk-side">
      ${favButton(member, context)}
      <span class="rk-price">${escape(fromPrice(member.prices, context))}</span>
      ${bookButton(member, shift, context)}
    </div>
  </article>`;
}

function shopRankCard(shop, rank, context) {
  const { t, lang, url } = context;
  const title = localLabel(shop.name, lang);
  const source = shop.photos.find(photoSource);
  const meta = `<div class="rk-meta">
      <span class="rk-area">${escape(localLabel(shop.area, lang))}</span>
      <a class="shop-genre" href="${escape(context.url("genre", { genre: genreSlugOf(shop) }))}" data-route>${escape(localLabel(shop.genre, lang))}</a>
      ${shop.reviewCount > 0 ? rating(shop, context) : ""}
    </div>`;
  const foot = `<div class="rk-foot"><span class="rk-price">${escape(shopPriceRange(shop, lang) ?? "")}</span>
    <span class="rk-count">${escape(t("countCast", { count: shop.cast.length }))}</span></div>`;
  if (rank <= 5) {
    return `<article class="rk-card rk-banner${rank === 1 ? " rk-banner--hero" : ""}">
      <div class="rk-info">
        <span class="rk-ghost" aria-hidden="true">${rank}</span>
        <span class="rk-chip">No.${rank}</span>
        <h3 class="rk-name"><a href="${escape(url("shop", { shop: shop.id }))}" data-route>${escape(title)}</a></h3>
        ${meta}
        ${foot}
      </div>
      <a class="rk-photo" href="${escape(url("shop", { shop: shop.id }))}" data-route aria-label="${escape(title)}">
        ${photo({ src: source, alt: "", label: t("photo"), shape: "square" })}
      </a>
    </article>`;
  }
  return `<article class="rk-card rk-row">
    <span class="rk-badge" aria-hidden="true">${rank}</span>
    <a class="rk-thumb" href="${escape(url("shop", { shop: shop.id }))}" data-route aria-label="${escape(title)}">
      ${photo({ src: source, alt: "", label: t("photo"), shape: "square" })}
    </a>
    <div class="rk-row-info">
      <h3 class="rk-name"><a href="${escape(url("shop", { shop: shop.id }))}" data-route>${escape(title)}</a></h3>
      ${meta}
    </div>
    <div class="rk-side">
      <span class="rk-price">${escape(shopPriceRange(shop, lang) ?? "")}</span>
      <span class="rk-count">${escape(t("countCast", { count: shop.cast.length }))}</span>
    </div>
  </article>`;
}

export function rankingPage(context) {
  const { t, target, period, url, members, shops } = context;
  const tabs = (options, label, active) => `<nav class="ranking-tabs" aria-label="${t(label)}">
    ${options.map(([key, title, params]) => `<a class="chip" data-route data-stay="ranking" href="${escape(url("ranking", params))}"
      ${key === active ? 'aria-current="page"' : ""}>${t(title)}</a>`).join("")}
  </nav>`;
  const byRating = (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount || a.id.localeCompare(b.id);
  const ranked = [...(target === "shops" ? shops : members)].sort((a, b) =>
    (period === "overall" ? 0 : (b.activity?.[period] ?? 0) - (a.activity?.[period] ?? 0)) || byRating(a, b));
  const entries = (target === "shops" ? prioritizeShops(ranked) : ranked).slice(0, 12);
  return `<main id="main" class="container content-page feed-container">
    ${breadcrumbs(context, [homeSegment(context), [null, t("ranking")]])}
    ${pageTitle(t("ranking"))}
    ${tabs([["cast", "cast", { target: "cast", period }], ["shops", "shopTarget", { target: "shops", period }]], "target", target)}
    ${tabs(rankingPeriods.map((key) => [key, `rank${key[0].toUpperCase()}${key.slice(1)}`, { target, period: key }]), "period", period)}
    <ol class="rank-list rk-list" data-ranking="${target}">
      ${entries.map((item, index) => `<li class="rank-entry rk-entry">
        <span class="sr-only">${t("rankNumber", { rank: index + 1 })}</span>
        ${target === "shops" ? shopRankCard(item, index + 1, context) : castRankCard(item, index + 1, context)}</li>`).join("")}
    </ol>
  </main>`;
}
