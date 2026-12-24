import { locale } from "./i18n.js";
import { timeZone } from "./schedule.js";

const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escape(value) {
  return String(value).replace(/[&<>"']/g, (character) => entities[character]);
}

export function assetURL(path) {
  return new URL(`./${path}`, import.meta.url).pathname;
}

export function icon(name) {
  return `<span class="icon icon--${name}" aria-hidden="true"></span>`;
}

export function dateLabel(value, lang, options = { dateStyle: "full" }) {
  const date = typeof value === "string" ? new Date(`${value}T12:00:00+09:00`) : value;
  return new Intl.DateTimeFormat(locale[lang], { timeZone, ...options }).format(date);
}

export function currency(amount, lang) {
  return new Intl.NumberFormat(locale[lang], {
    style: "currency",
    currency: "JPY",
  }).format(amount);
}

export function totalPrice(prices) {
  return prices.course + prices.nomination + prices.travel;
}

export function fromPrice(prices, { lang, t }) {
  const amount = totalPrice(prices);
  return t("price", {
    amount: lang === "ja" ? new Intl.NumberFormat(locale.ja).format(amount) : currency(amount, lang),
  });
}

export function personName(member, lang) {
  return member.name[lang] ?? member.name.en;
}

export function memberShop(member, shops) {
  return shops?.find((shop) => Array.isArray(shop.cast) && shop.cast.includes(member.id)) ?? null;
}

export function shopDisplayName(shop, lang) {
  if (!shop) return "";
  return typeof shop.name === "string" ? shop.name : shop.name?.[lang] ?? shop.name?.en ?? "";
}

/* Name suffix: （Shop name） where the shop name jumps to the shop page.
   Rendered as a span (not an <a>) so it can live inside card/tile anchors
   without invalid nested links; app.js handles [data-shop-link] clicks. */
export function shopBracket(member, context) {
  const shop = memberShop(member, context.shops);
  if (!shop) return "";
  return `<span class="shop-bracket">（<span class="shop-link" data-shop-link="${escape(shop.id)}" role="link" tabindex="0">${escape(shopDisplayName(shop, context.lang))}</span>）</span>`;
}

export function shopBracketText(member, context) {
  const shop = memberShop(member, context.shops);
  return shop ? `（${shopDisplayName(shop, context.lang)}）` : "";
}

export function photoSource(src) {
  const folder = /^NOPHOTO-\d{2}\.(webp|jpg|png)$/.test(src ?? "") ? "cast"
    : /^FX-\d{3}-\d{2}\.(webp|jpg|png)$/.test(src ?? "") ? "cast"
    : /^GD-\d{3}\.(webp|jpg|png)$/.test(src ?? "") ? "goods"
    : /^SH-\d{3}-\d{2}\.(webp|jpg|png)$/.test(src ?? "") ? "shops" : null;
  return folder ? assetURL(`assets/${folder}/${src}`) : null;
}

/* v30: grid/avatar-sized renditions of cast photos live in
   assets/cast-thumbs/<name>.webp (width 480, generated from the originals).
   Detail galleries keep using the original files via photoSource. */
export function photoThumbSource(src) {
  if (!/^(?:NOPHOTO-\d{2}|FX-\d{3}-\d{2})\.(webp|jpg|png)$/.test(src ?? "")) return null;
  return assetURL(`assets/cast-thumbs/${src.replace(/\.(webp|jpg|png)$/, ".webp")}`);
}

export function photo({ src, alt, label, shape = "portrait", loading = "lazy", thumb = false }) {
  const path = (thumb ? photoThumbSource(src) : null) ?? photoSource(src);
  const image = path
    ? `<img class="photo-image" src="${path}" alt="${escape(alt ?? label)}" loading="${loading}">`
    : "";
  return `<div class="photo photo--${shape}">
    <span class="photo-placeholder" aria-hidden="true">${icon("photo")}<span>${escape(label)}</span></span>
    ${image}
  </div>`;
}

export function avatar(member, lang, small = false) {
  const path = photoThumbSource(member.media.photos[0]) ?? photoSource(member.media.photos[0]);
  const initial = Array.from(personName(member, lang).trim())[0] ?? "F";
  return `<span class="chat-avatar ${small ? "chat-avatar--small" : ""}" aria-hidden="true">
    <span>${escape(initial)}</span>${path ? `<img class="photo-image" src="${path}" alt="">` : ""}
  </span>`;
}

export function rating(member, { t }) {
  const score = member.rating.toFixed(1);
  const description = t(member.reviewCount === 1 ? "ratingOne" : "rating", {
    rating: score,
    count: member.reviewCount,
  });
  return `<span class="rating">
    <span class="sr-only">${escape(description)}</span>
    <span class="rating-star" aria-hidden="true">★</span>
    <strong aria-hidden="true">${score}</strong>
    <span class="rating-count" aria-hidden="true">(${member.reviewCount})</span>
  </span>`;
}

export function priceTable(prices, { t, lang }) {
  return `<table class="price-table"><tbody>
    ${["course", "nomination", "travel"].map((key) => `
      <tr><th scope="row">${t(key)}</th><td>${currency(prices[key], lang)}</td></tr>
    `).join("")}
    <tr class="price-total"><th scope="row">${t("total")}</th><td>${currency(totalPrice(prices), lang)}</td></tr>
  </tbody></table>`;
}

export function cleanEventText(text) {
  if (!text) return "";
  let value = String(text).replace(/\r\n?/g, "\n");
  value = value.replace(/^\s*id="[^"]*">\s*/, "");
  value = value.replace(/^\s*[?？]+\s*(?=[【『「])/, "");
  value = value.replace(/\n{3,}/g, "\n\n");
  return value.trim();
}

export function cleanEventTitle(text) {
  if (!text) return "";
  return String(text).replace(/\s*[?？]\s*$/, "").trim();
}

export function dedupeEventBody(title, body) {
  if (!title || !body) return body;
  const lines = body.split("\n");
  const first = (lines[0] ?? "").trim().replace(/^[?？]\s*/, "").replace(/\s*[?？]\s*$/, "");
  if (first && first === title) return lines.slice(1).join("\n").trim();
  return body;
}

export function priceGroups(shop) {
  const rows = shop?.priceTable ?? [];
  const labelOf = (row) => row.label?.ja ?? row.label?.en ?? "";
  const isCourse = (row) => /\d+\s*(分|min)/i.test(labelOf(row)) || /\d+\s*min/i.test(row.label?.en ?? "");
  const isDiscount = (row) => /割/.test(labelOf(row)) || /discount/i.test(row.label?.en ?? "");
  return {
    courses: rows.filter((row) => isCourse(row) && !isDiscount(row)),
    discounts: rows.filter((row) => isCourse(row) && isDiscount(row)),
    extras: rows.filter((row) => !isCourse(row)),
  };
}

export function buttonLink(url, text, kind = "primary") {
  return `<a class="button button--${kind}" href="${escape(url)}" data-route>${escape(text)}</a>`;
}

export function pageTitle(text, inside = "") {
  return `<div class="page-title"><h1 id="page-title" tabindex="-1">${escape(text)}</h1>${inside}</div>`;
}
