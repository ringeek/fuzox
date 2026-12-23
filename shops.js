import { buttonLink, currency, escape, pageTitle, personName, photo, photoSource, priceTable, rating } from "./components.js";
import { diaryFeed } from "./diary.js";
import { castCard, sortCastEntries, sortControl } from "./directory.js";
import { shiftForDate, shiftStatus } from "./schedule.js";

const featuredOrder = ["osaka-casabianca", "osaka-aiconnect-umeda", "osaka-aiconnect"];

export function localLabel(labels, lang) {
  return typeof labels === "string" ? labels : labels?.[lang] ?? labels?.en ?? "";
}

export function prioritizeShops(shops) {
  const priority = (shop) => {
    if (!shop.featured) return featuredOrder.length + 1;
    const order = featuredOrder.indexOf(shop.id);
    return order < 0 ? featuredOrder.length : order;
  };
  return [...shops].sort((a, b) => priority(a) - priority(b));
}

export function shopPriceRange(shop, lang) {
  const base = shop.prices?.course;
  if (!Number.isFinite(base)) return undefined;
  return shop.maxPrice > base ? `${currency(base, lang)}–${currency(shop.maxPrice, lang)}` : currency(base, lang);
}

export function shopCard(shop, context) {
  const { lang, t, url } = context;
  const title = localLabel(shop.name, lang);
  const source = shop.photos.find(photoSource);
  return `<li class="shop-card v4-shop-card${source ? "" : " shop-card--text"}" data-shop-id="${escape(shop.id)}"><article aria-label="${escape(title)}">
    <a href="${escape(url("shop", { shop: shop.id }))}" data-route class="shop-card-link">
      ${source ? photo({ src: source, alt: title, label: t("photo"), shape: "wide" }) : ""}
      <div class="shop-card-copy">
        <strong>${escape(title)}</strong>
        <span>${escape(localLabel(shop.area, lang))}</span>
        <span class="shop-genre">${escape(localLabel(shop.genre, lang))}</span>
        ${shop.reviewCount > 0 ? rating(shop, context) : ""}
        <span class="shop-card-price">${shopPriceRange(shop, lang) ?? ""}</span>
        <span>${t("countCast", { count: shop.cast.length })}</span>
      </div>
    </a>
  </article></li>`;
}

export function featuredShopSection(shops, context) {
  const featured = prioritizeShops(shops.filter((shop) => shop.featured));
  if (!featured.length) return "";
  return `<section class="featured-shops">
    <div class="feed-strip-title"><h2>${context.t("featuredShops")}</h2>
      <a href="${escape(context.url("shops"))}" data-route>${context.t("nationalShops")} ›</a></div>
    <ul class="shop-grid v4-shop-grid">${featured.map((shop) => shopCard(shop, context)).join("")}</ul>
  </section>`;
}

function shopList(context) {
  const { region, regionGroups, shops, t, lang, url } = context;
  const registered = new Set(shops.map((item) => item.prefecture));
  const choices = regionGroups.flatMap((group) => group.prefectures).filter(({ id }) => registered.has(id) || id === region);
  const visible = region ? shops.filter((shop) => shop.prefecture === region) : shops;
  const standard = visible.filter((shop) => !shop.featured);
  const filter = (id, name) => `<a href="${escape(url("shops", { region: id }))}" data-route class="chip"
    ${(region ?? "") === id ? 'aria-current="page"' : ""}>${escape(name)}</a>`;
  return `<main id="main" class="container content-page feed-container">
    ${pageTitle(t("nationalShops"), `<strong class="directory-count">${visible.length}</strong>`)}
    <nav class="area-filters" aria-label="${t("area")}">
      ${filter("", t("allAreas"))}${choices.map((item) => filter(item.id, localLabel(item.name, lang))).join("")}
    </nav>
    ${featuredShopSection(visible, context)}
    ${standard.length ? `<ul class="shop-grid v4-shop-grid">${standard.map((shop) => shopCard(shop, context)).join("")}</ul>` : ""}
    ${visible.length ? "" : `<p class="empty-state">${t("noRegionalShops")}</p>`}
  </main>`;
}

function shopRates(shop, context) {
  const { lang, t } = context;
  const note = localLabel(shop.priceNote, lang);
  const rows = shop.priceTable?.length ? `<table class="price-table"><tbody>
    ${shop.priceTable.map(({ label, price }) => `<tr><th scope="row">${escape(localLabel(label, lang))}</th>
      <td>${currency(price, lang)}</td></tr>`).join("")}</tbody></table>`
    : shop.prices ? priceTable(shop.prices, context) : "";
  const summary = shop.prices ? priceTable(shop.prices, context) : "";
  return rows || note ? `<section class="panel shop-rates"><h2>${t("priceSystem")}</h2>
    ${rows}${summary && !shop.priceTable?.length ? summary : ""}${note ? `<p class="shop-prose muted">${escape(note)}</p>` : ""}</section>` : "";
}

function shopBasics(shop, { lang, t }) {
  const address = localLabel(shop.address, lang);
  const fields = [
    ["shopHours", shop.hours && escape(shop.hours)],
    ["shopPhone", shop.tel && `<a href="tel:${escape(shop.tel.replace(/[^+\d]/g, ""))}">${escape(shop.tel)}</a>`],
    ["shopAddress", address && escape(address)],
    ["area", escape(localLabel(shop.area, lang))],
  ];
  return `<section class="panel"><h2>${t("shopBasics")}</h2><dl class="shop-facts">
    ${fields.filter(([, value]) => value).map(([key, value]) => `<div><dt>${t(key)}</dt><dd>${value}</dd></div>`).join("")}
  </dl></section>`;
}

function shopSchedule(cast, { url, t, lang }) {
  return `<section class="panel shop-schedule"><h2>${t("shopSchedule")}</h2>
    ${cast.length ? `<ul class="shop-shift-list">${cast.map(({ member, shift }) =>
      `<li><a data-route href="${escape(url("detail", { cast: member.id }))}">${escape(personName(member, lang))}</a>
        <span>${escape(shift.start)}–${escape(shift.end)}</span></li>`).join("")}</ul>`
      : `<p class="muted">${t("emptyToday")}</p>`}</section>`;
}

function shopReviews(reviews, context) {
  if (!reviews?.items?.length) return "";
  const { t } = context;
  const items = [...reviews.items].sort((a, b) => b.date.localeCompare(a.date));
  const list = (entries) => `<ol class="shop-reviews-list">${entries.map((entry) =>
    `<li><article>
      <div class="shop-review-meta"><strong>${escape(entry.reviewer)}</strong>
        ${entry.reviewerAge ? `<span>${escape(entry.reviewerAge)}</span>` : ""}
        <time datetime="${escape(entry.date.replaceAll("/", "-"))}">${escape(entry.date)}</time>
        <span class="shop-review-score">★ ${Number(entry.score).toFixed(1)}</span></div>
      ${entry.title ? `<h3>${escape(entry.title)}</h3>` : ""}
      ${entry.castName || entry.usage ? `<p class="muted">${[entry.castName, entry.usage].filter(Boolean).map(escape).join(" · ")}</p>` : ""}
      <p class="shop-prose">${escape(entry.body)}</p>
    </article></li>`).join("")}</ol>`;
  return `<section class="panel shop-reviews"><h2>${t("shopReviews")}</h2>
    <div class="shop-review-summary">${rating({ rating: reviews.rating, reviewCount: reviews.count }, context)}</div>
    ${list(items.slice(0, 20))}
    ${items.length > 20 ? `<details><summary>${t("shopReviewMore")}</summary>${list(items.slice(20))}</details>` : ""}
  </section>`;
}

function shopHero(entry, photos, context) {
  const { t, lang } = context;
  const title = localLabel(entry.name, lang);
  if (!photos.length) return "";
  return `<section class="shop-hero">
    ${photo({ src: photos[0], alt: t("shopPhotoAlt", { name: title, index: 1 }), label: t("photo"), shape: "wide", loading: "eager" })}
    <div class="shop-hero-overlay">
      <span class="shop-hero-genre">${escape(localLabel(entry.genre, lang))}</span>
      <span class="shop-hero-area">${escape(localLabel(entry.area, lang))}</span>
      ${entry.hours ? `<span class="shop-hero-hours">${escape(entry.hours)}</span>` : ""}
      ${entry.reviewCount > 0 ? rating(entry, context) : ""}
    </div>
  </section>
  ${photos.length > 1 ? `<section class="shop-photos" aria-label="${t("photos")}">${photos.slice(1).map((src, index) =>
    `<a href="${escape(photoSource(src))}">${photo({ src, label: t("photo"), alt: t("shopPhotoAlt", { name: title, index: index + 2 }),
      shape: "wide", loading: "lazy" })}</a>`).join("")}</section>` : ""}`;
}

function pickCards(entries, context) {
  return `<ul class="cast-grid pick-strip">${entries.map(({ member, shift }) => castCard(member, shift, context)).join("")}</ul>`;
}

function managerPicks(cast, context) {
  const { t } = context;
  const picks = [...cast]
    .sort((a, b) => Number(Boolean(b.shift)) - Number(Boolean(a.shift))
      || (b.member.rating ?? 0) - (a.member.rating ?? 0)
      || (b.member.reviewCount ?? 0) - (a.member.reviewCount ?? 0))
    .slice(0, 3);
  if (!picks.length) return "";
  return `<section class="region-list shop-picks"><h2>${t("managerPicks")}</h2>
    <p class="muted picks-note">${t("picksNote")}</p>${pickCards(picks, context)}</section>`;
}

function availableNow(cast, context) {
  const { t, day } = context;
  const ready = cast.filter(({ shift }) => shift && shiftStatus(shift, day.time).key === "available");
  if (!ready.length) return "";
  return `<section class="region-list shop-sokuhime"><h2>${t("availableNow")} <span class="directory-count">${ready.length}</span></h2>
    ${pickCards(ready, context)}</section>`;
}

function shopAccess(entry, context) {
  const { t, lang } = context;
  const address = localLabel(entry.address, lang);
  const facts = [
    ["shopAddress", address && escape(address)],
    ["area", escape(localLabel(entry.area, lang))],
    ["shopHours", entry.hours && escape(entry.hours)],
    ["shopPhone", entry.tel && `<a href="tel:${escape(entry.tel.replace(/[^+\d]/g, ""))}">${escape(entry.tel)}</a>`],
  ].filter(([, value]) => value);
  if (!facts.length) return "";
  const mappable = address && !/非公開|delivery only/i.test(address);
  return `<section class="panel shop-access"><h2>${t("access")}</h2><dl class="shop-facts">
    ${facts.map(([key, value]) => `<div><dt>${t(key)}</dt><dd>${value}</dd></div>`).join("")}
    </dl>${mappable ? `<p><a class="back-link" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}"
      target="_blank" rel="noopener">Google Maps ›</a></p>` : ""}</section>`;
}

function shopDetail(context) {
  const { shop, shops, members, day, t, lang, url, regionGroups, diary, reviews } = context;
  const entry = shops.find(({ id }) => id === shop);
  if (!entry) return `<main id="main" class="container content-page feed-container">${pageTitle(t("unavailableShop"))}
    ${buttonLink(url("shops"), t("shops"), "dark")}</main>`;
  const title = localLabel(entry.name, lang);
  const castIds = new Set(entry.cast);
  const cast = members.filter(({ id }) => castIds.has(id)).map((member) => ({ member, shift: shiftForDate(member, day) }));
  cast.sort((a, b) => Number(Boolean(b.shift)) - Number(Boolean(a.shift)));
  const onDuty = cast.filter(({ shift }) => shift).sort((a, b) => a.shift.start.localeCompare(b.shift.start));
  const photos = entry.photos.filter(photoSource);
  const intro = localLabel(entry.features, lang);
  const posts = diary.filter(({ shopId }) => shopId === entry.id).sort((a, b) => b.date.localeCompare(a.date));
  const prefecture = regionGroups.flatMap((group) => group.prefectures).find(({ id }) => id === entry.prefecture);
  const breadcrumb = [
    [url("today"), t("home")],
    [url("shops"), t("nationalShops")],
    [url("region", { region: entry.prefecture }), prefecture ? localLabel(prefecture.name, lang) : t("browseRegions")],
  ];
  return `<main id="main" class="container content-page feed-container shop-page">
    <nav class="shop-breadcrumb" aria-label="${t("breadcrumbs")}">${breadcrumb.map(([href, value]) =>
      `<a href="${escape(href)}" class="back-link" data-route>${escape(value)}</a>`).join("")}</nav>
    ${pageTitle(title)}
    ${shopHero(entry, photos, context)}
    <section class="panel shop-profile">
      <div class="shop-meta"><span>${escape(localLabel(entry.area, lang))}</span>
        <span class="shop-genre">${escape(localLabel(entry.genre, lang))}</span>${entry.reviewCount > 0 ? rating(entry, context) : ""}</div>
      ${intro ? `<p class="shop-prose">${escape(intro)}</p>` : ""}
    </section>
    ${managerPicks(cast, context)}
    ${availableNow(cast, context)}
    ${shopRates(entry, context)}
    ${shopBasics(entry, context)}
    ${cast.length ? shopSchedule(onDuty, context) : ""}
    <section class="region-list shop-cast">
      <div class="section-heading-row"><h2>${t("shopCast")} <span class="directory-count shop-cast-count">${t("countCast", { count: cast.length })}</span>
        <span class="directory-count">${t("onDutyCount", { count: onDuty.length })}</span></h2>
        ${cast.length ? sortControl(context) : ""}</div>
      ${cast.length ? `<ul class="cast-grid">${sortCastEntries(cast, context.ui.castSort).map(({ member, shift }) =>
        castCard(member, shift, { ...context, bookingAlways: true, showDuty: true })).join("")}</ul>`
        : `<p class="empty-state">${t("noRegionalCast")}</p>`}
    </section>
    ${posts.length ? `<section class="region-list shop-diary"><h2>${t("diaryTitle")}</h2>${diaryFeed(posts, context, "h3")}</section>` : ""}
    ${shopReviews(reviews?.[entry.id], context)}
    ${shopAccess(entry, context)}
  </main>`;
}

export function shopPage(context) {
  return context.view === "shops" ? shopList(context) : shopDetail(context);
}
