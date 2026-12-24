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


/* v35: coupons were rebuilt for legibility. The v34 design put thin text
   over a generated background photo and was hard to read, so coupons are
   now solid-colour tickets (portal style): a flat colour field, large
   type, and the deal price set in oversized numerals. No background
   image is used anywhere a coupon appears. */
export function couponVariant(seedText = "") {
  const text = String(seedText);
  if (/夜|深夜|ナイト|night/i.test(text)) return "night";
  if (/プレミアム|VIP|ゴールド|premium|gold/i.test(text)) return "gold";
  let hash = 0;
  for (const ch of text) hash = (hash * 31 + (ch.codePointAt(0) ?? 0)) % 9973;
  return ["pink", "gold", "night"][hash % 3];
}

const couponVariantClass = { pink: "coupon--red", gold: "coupon--cream", night: "coupon--navy" };

function minutesOf(label) {
  const match = /(\d+)\s*(?:分|min)/i.exec(label ?? "");
  return match ? Number(match[1]) : null;
}

/* Best price highlight for a coupon, taken from the shop's real data:
   first an explicit "was → now" pair in the event text, then the shop's
   discount course table, then a minutes/price pair in the event text,
   then a flat discount amount. Returns null when the event carries no
   concrete price (nothing is invented). */
export function couponDeal(shop, event, lang) {
  if (!shop || !event) return null;
  const groups = priceGroups(shop);
  const labelOf = (row) => row.label?.[lang] ?? row.label?.en ?? row.label?.ja ?? "";
  const courseAt = (minutes) => groups.courses.find((row) => minutesOf(labelOf(row)) === minutes);
  const discountAt = (minutes) => groups.discounts.find((row) => minutesOf(labelOf(row)) === minutes);
  const minutesLabel = (minutes) => ({ ja: `${minutes}分`, en: `${minutes} min`, zh: `${minutes}分钟`,
    th: `${minutes} นาที`, ko: `${minutes}분` })[lang] ?? `${minutes} min`;
  const yen = (text) => Number(String(text).replace(/,/g, ""));
  const titleJa = event.title ?? "";
  const text = `${titleJa}\n${event.body ?? ""}`.replace(/\s+/g, " ");
  const pair = /(\d+)\s*分\s*([\d,]+)\s*円\s*(?:➡|→|>>)\s*([\d,]+)\s*円/.exec(text);
  if (pair) {
    const minutes = Number(pair[1]);
    const course = courseAt(minutes);
    return { label: course ? labelOf(course) : minutesLabel(minutes), price: yen(pair[3]),
      was: yen(pair[2]) !== yen(pair[3]) ? yen(pair[2]) : undefined, wasLabel: course ? labelOf(course) : "" };
  }
  const titleMinutes = minutesOf(titleJa);
  const discountRow = (titleMinutes !== null && discountAt(titleMinutes))
    || (/割|discount/i.test(titleJa) && groups.discounts.length ? groups.discounts[0] : null);
  if (discountRow) {
    const minutes = minutesOf(labelOf(discountRow));
    const course = minutes !== null ? courseAt(minutes) : undefined;
    return { label: labelOf(discountRow), price: discountRow.price,
      was: course && course.price !== discountRow.price ? course.price : undefined,
      wasLabel: course ? labelOf(course) : "" };
  }
  const single = /(\d+)\s*分\s*[：:]?\s*([\d,]+)\s*円/.exec(text);
  if (single) {
    const minutes = Number(single[1]);
    const course = courseAt(minutes);
    return { label: course ? labelOf(course) : minutesLabel(minutes), price: yen(single[2]),
      was: course && course.price !== yen(single[2]) ? course.price : undefined,
      wasLabel: course ? labelOf(course) : "" };
  }
  const off = /([\d,]+)\s*円\s*(?:割引|OFF)/i.exec(text) ?? /[￥¥]\s*([\d,]+)\s*割引/.exec(text);
  if (off) return { label: "", off: yen(off[1]) };
  return null;
}

export function couponCard({ title, excerpt = "", rest = "", readMore = "", variant, deal, lang = "en" }) {
  const v = variant || couponVariant(title);
  const dealHtml = deal ? `<p class="coupon-deal">
      ${deal.label ? `<span class="coupon-deal-label">${escape(deal.label)}</span>` : ""}
      ${deal.was ? `<s class="coupon-deal-was">${deal.wasLabel && deal.wasLabel !== deal.label ? `${escape(deal.wasLabel)} ` : ""}${currency(deal.was, lang)}</s>` : ""}
      <strong class="coupon-deal-price">${deal.off ? `−${currency(deal.off, lang)}` : currency(deal.price, lang)}</strong>
    </p>` : "";
  return `<article class="coupon-card discount-card ${couponVariantClass[v] ?? "coupon--red"}">
    <div class="coupon-main">
      <span class="coupon-tag">COUPON</span>
      <h4 class="coupon-title">${escape(title)}</h4>
      ${dealHtml}
      ${excerpt ? `<p class="coupon-body shop-event-body">${escape(excerpt)}</p>` : ""}
      ${rest ? `<details class="coupon-more"><summary>${escape(readMore)}</summary>
        <p class="coupon-body shop-event-body">${escape(rest)}</p></details>` : ""}
    </div>
    <div class="coupon-stub" aria-hidden="true"><span class="coupon-scissors">\u2702</span><span class="coupon-stub-text">COUPON</span></div>
  </article>`;
}

export function buttonLink(url, text, kind = "primary") {
  return `<a class="button button--${kind}" href="${escape(url)}" data-route>${escape(text)}</a>`;
}

/* v36: URL-safe slug for taxonomy (genre / category) pages, derived from
   the English label so it stays stable across locales. */
export function slugify(text) {
  return String(text ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/* v36: one shared breadcrumb component for every public view (the photo
   diary views are the only exception). `segments` is a list of
   [href, label] pairs; the last segment is the current page and renders
   as text, the rest as links. Pass a null href for a plain segment. */
export function breadcrumbs(context, segments) {
  const { t } = context;
  if (!segments?.length) return "";
  return `<nav class="breadcrumbs" aria-label="${t("breadcrumbs")}"><ol class="crumbs">
    ${segments.map(([href, label], index) => {
      const last = index === segments.length - 1;
      return `<li>${last || !href
        ? `<span aria-current="page">${escape(label)}</span>`
        : `<a href="${escape(href)}" data-route>${escape(label)}</a>`}</li>`;
    }).join("")}
  </ol></nav>`;
}

/* The trail every page starts from: the top page. */
export function homeSegment(context) {
  return [context.url("today"), context.t("home")];
}

/* v36: taxonomy keys. A shop's genre and each of its categories get a
   listing page, addressed by a slug built from the English label. */
export function genreSlugOf(shop) {
  return slugify(shop?.genre?.en ?? shop?.genre?.ja ?? "");
}

export function genreShops(shops, slug) {
  return (shops ?? []).filter((shop) => genreSlugOf(shop) === slug);
}

/* [{ slug, labels: { ja, en, zh, th, ko } }] for one shop, index-aligned
   across the locale arrays; entries whose English label cannot form a
   slug are dropped (they stay unlinked plain text at render sites). */
export function categoryPairs(shop) {
  const cats = shop?.categories ?? {};
  const ja = cats.ja ?? [];
  return ja.map((jaName, index) => {
    const labels = {};
    for (const lang of ["ja", "en", "zh", "th", "ko"]) labels[lang] = cats[lang]?.[index];
    labels.ja = jaName;
    return { slug: slugify(cats.en?.[index] ?? ""), labels };
  }).filter((pair) => pair.slug);
}

export function categoryShops(shops, slug) {
  return (shops ?? []).filter((shop) => categoryPairs(shop).some((pair) => pair.slug === slug));
}

export function categoryPair(shops, slug) {
  for (const shop of shops ?? []) {
    const pair = categoryPairs(shop).find((entry) => entry.slug === slug);
    if (pair) return pair;
  }
  return null;
}

export function pageTitle(text, inside = "") {
  return `<div class="page-title"><h1 id="page-title" tabindex="-1">${escape(text)}</h1>${inside}</div>`;
}

/* v39: shop-admin shortcut. Only rendered when this browser/tab holds an
   admin session for the member's own shop (the admin login lives in
   sessionStorage on the same origin). Regular visitors never see it.
   The links leave the SPA and open /admin/ with a deep link to that
   cast's bookings / shifts / profile / reviews. */
export function adminSession() {
  try {
    const raw = sessionStorage.getItem("fuzox.admin.session");
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.shop) return { shopId: parsed.shop, role: parsed.role || "owner" };
    } catch { /* legacy plain-string session */ }
    return { shopId: raw, role: "owner" };
  } catch { return null; }
}

export function adminCastLinks(member, { detail = false } = {}) {
  const session = adminSession();
  if (!session || !member || session.shopId !== member.shopId) return "";
  const href = (view) => escape(`${assetURL("admin/")}?cast=${encodeURIComponent(member.id)}&view=${view}`);
  return `<div class="admin-shortcut"><span class="admin-shortcut-label">店舗管理</span>
    <a href="${href("ledger")}">予約一覧</a><a href="${href("shifts")}">出勤</a><a href="${href("casts")}">キャスト情報</a>${detail ? `<a href="${href("reviews")}">口コミ</a>` : ""}</div>`;
}
