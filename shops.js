import { buttonLink, cleanEventText, cleanEventTitle, currency, dedupeEventBody, escape, pageTitle, personName, photo, photoSource, priceGroups, priceTable, rating, couponCard } from "./components.js";
import { diaryFeed } from "./diary.js";
import { castCard, sortCastEntries, sortControl } from "./directory.js";
import { shiftForDate, shiftStatus } from "./schedule.js";
import { areaLabel, optionLabel, trField } from "./i18n.js";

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

const discountCoursesLabel = { ja: "割引コース", en: "Discount courses", zh: "折扣课程", th: "คอร์สส่วนลด", ko: "할인 코스" };

function shopRates(shop, context) {
  const { lang, t } = context;
  const note = localLabel(shop.priceNote, lang);
  const basicPlay = shop.basicPlay ? `<div class="shop-basic-play"><h3>${escape(localLabel(shop.basicPlay.label, lang))}</h3>
    <p class="shop-prose">${escape(localLabel(shop.basicPlay.text, lang))}</p></div>` : "";
  const groups = priceGroups(shop);
  const table = (rows) => `<table class="price-table"><tbody>
    ${rows.map(({ label, price }) => `<tr><th scope="row">${escape(localLabel(label, lang))}</th>
      <td>${currency(price, lang)}</td></tr>`).join("")}</tbody></table>`;
  const rows = shop.priceTable?.length
    ? `${groups.courses.length ? table(groups.courses) : ""}
      ${groups.discounts.length ? `<div class="pricing-block"><h3>${escape(localLabel(discountCoursesLabel, lang))}</h3>${table(groups.discounts)}</div>` : ""}
      ${groups.extras.length && !shop.fees?.length ? table(groups.extras) : ""}`
    : shop.prices ? priceTable(shop.prices, context) : "";
  const summary = shop.prices ? priceTable(shop.prices, context) : "";
  return rows || note || basicPlay ? `<section class="panel shop-rates"><h2>${t("priceSystem")}</h2>
    ${rows}${summary && !shop.priceTable?.length ? summary : ""}${note ? `<p class="shop-prose muted">${escape(note)}</p>` : ""}${basicPlay}</section>` : "";
}

function shopBasics(shop, { lang, t }) {
  const address = localLabel(shop.address, lang);
  const fields = [
    ["shopHours", shop.hours && escape(shop.hours)],
    ["shopPhone", shop.tel && `<a href="tel:${escape(shop.tel.replace(/[^+\d]/g, ""))}">${escape(shop.tel)}</a>`],
    ["shopAddress", address && escape(address)],
    ["area", escape(localLabel(shop.area, lang))],
  ];
  const rows = [
    ...fields.filter(([, value]) => value).map(([key, value]) => [t(key), value]),
    ...(shop.extraFacts ?? []).map((fact) => [escape(localLabel(fact.label, lang)), escape(localLabel(fact.value, lang))]),
  ];
  return `<section class="panel"><h2>${t("shopBasics")}</h2><dl class="shop-facts">
    ${rows.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("")}
  </dl></section>`;
}

const dutyCountLabel = { ja: "本日出勤", en: "Working today", zh: "今日出勤", th: "เข้าทำงานวันนี้", ko: "오늘 출근" };
const waitingCountLabel = { ja: "待機中", en: "Available now", zh: "待机中", th: "พร้อมให้บริการ", ko: "대기 중" };
const peopleUnit = { ja: "人", en: "", zh: "人", th: " คน", ko: "명" };

function shopSchedule(onDuty, context) {
  const { t, lang, day } = context;
  const waiting = onDuty.filter(({ shift }) => shift && shiftStatus(shift, day.time).key === "available").length;
  return `<section class="panel shop-schedule"><h2>${t("shopSchedule")}</h2>
    <p class="duty-counts"><span class="duty-chip duty-chip--main">${escape(localLabel(dutyCountLabel, lang))} <strong>${onDuty.length}</strong>${escape(localLabel(peopleUnit, lang))}</span>
    <span class="duty-chip">${escape(localLabel(waitingCountLabel, lang))} <strong>${waiting}</strong>${escape(localLabel(peopleUnit, lang))}</span></p>
    ${onDuty.length ? pickCards(onDuty, context) : `<p class="muted">${t("emptyToday")}</p>`}</section>`;
}

function shopReviews(reviews, context) {
  if (!reviews?.items?.length) return "";
  const { t, lang } = context;
  const items = [...reviews.items].sort((a, b) => b.date.localeCompare(a.date));
  const list = (entries) => `<ol class="shop-reviews-list">${entries.map((entry) =>
    `<li><article>
      <div class="shop-review-meta"><strong>${escape(trField(entry, "reviewer", lang))}</strong>
        ${entry.reviewerAge ? `<span>${escape(entry.reviewerAge)}</span>` : ""}
        <time datetime="${escape(entry.date.replaceAll("/", "-"))}">${escape(entry.date)}</time>
        <span class="shop-review-score">★ ${Number(entry.score).toFixed(1)}</span></div>
      ${trField(entry, "title", lang) ? `<h3>${escape(trField(entry, "title", lang))}</h3>` : ""}
      ${entry.castName || entry.usage ? `<p class="muted">${[trField(entry, "castName", lang), trField(entry, "usage", lang)].filter(Boolean).map(escape).join(" · ")}</p>` : ""}
      <p class="shop-prose">${escape(trField(entry, "body", lang))}</p>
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
    photo({ src, label: t("photo"), alt: t("shopPhotoAlt", { name: title, index: index + 2 }),
      shape: "wide", loading: "lazy" })).join("")}</section>` : ""}`;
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

function shopFees(shop, context) {
  const { lang, t } = context;
  if (!shop.fees?.length) return "";
  return `<section class="panel shop-fees"><h2>${t("shopFees")}</h2><table class="price-table"><tbody>
    ${shop.fees.map(({ label, value }) => `<tr><th scope="row">${escape(localLabel(label, lang))}</th>
      <td>${escape(localLabel(value, lang))}</td></tr>`).join("")}</tbody></table></section>`;
}

function shopOptions(shop, context) {
  const { lang, t } = context;
  if (!shop.options?.length) return "";
  const note = localLabel(shop.optionsNote, lang);
  return `<section class="panel shop-options"><h2>${t("shopOptions")}</h2>
    ${shop.options.map(({ price, items }) => `<div class="option-tier">
      <h3>${currency(price, lang)}</h3>
      <ul class="cast-tags">${items.map((item) => `<li>${escape(optionLabel(item, lang))}</li>`).join("")}</ul>
    </div>`).join("")}
    ${note ? `<p class="shop-prose muted">${escape(note)}</p>` : ""}</section>`;
}

function shopTravel(shop, context) {
  const { lang, t } = context;
  const note = localLabel(shop.travelNote, lang);
  if (!shop.travel?.length && !note) return "";
  return `<section class="panel shop-travel"><h2>${t("shopTravel")}</h2>${shop.travel?.length ? `<table class="price-table"><tbody>
    ${shop.travel.map(({ price, areas }) => `<tr><th scope="row">${currency(price, lang)}</th>
      <td>${areas.map((area) => escape(areaLabel(area, lang))).join(lang === "ja" ? "、" : ", ")}</td></tr>`).join("")}</tbody></table>` : ""}
    ${note ? `<p class="shop-prose muted">${escape(note)}</p>` : ""}</section>`;
}

const readMoreLabel = { ja: "続きを読む", en: "Read more", zh: "查看全文", th: "อ่านต่อ", ko: "자세히 보기" };

function shopEvents(shop, context) {
  const { t, lang } = context;
  if (!shop.events?.length) return "";
  return `<section class="panel shop-events"><h2>${t("shopEvents")}</h2>
    ${shop.events.map((event) => {
      const title = cleanEventTitle(trField(event, "title", lang));
      const body = dedupeEventBody(title, cleanEventText(trField(event, "body", lang)));
      const lines = body.split("\n");
      const excerpt = lines.slice(0, 6).join("\n");
      const rest = lines.slice(6).join("\n").trim();
      return couponCard({ title, excerpt, rest, readMore: localLabel(readMoreLabel, lang) });
    }).join("")}</section>`;
}

function shopNotices(shop, context) {
  const { t, lang } = context;
  if (!shop.notices?.length) return "";
  return `<section class="panel shop-notices"><h2>${t("shopNotices")}</h2>
    <ul class="notice-list">${shop.notices.map((notice) => `<li>
      <time datetime="${escape(notice.date.replaceAll("/", "-").replace(" ", "T"))}">${escape(notice.date)}</time>
      <span>${escape(trField(notice, "title", lang))}</span></li>`).join("")}</ul></section>`;
}

function shopTerms(shop, context) {
  const { lang, t } = context;
  const payment = localLabel(shop.paymentNote, lang);
  const cancel = localLabel(shop.cancelPolicy, lang);
  const terms = shop.termsNote ? `<h2>${escape(localLabel(shop.termsNote.label, lang))}</h2>
    <p class="shop-prose">${escape(localLabel(shop.termsNote.text, lang))}</p>` : "";
  if (!payment && !cancel && !terms) return "";
  return `<section class="panel shop-terms">
    ${payment ? `<h2>${t("paymentMethod")}</h2><p class="shop-prose">${escape(payment)}</p>` : ""}
    ${cancel ? `<h2>${t("shopCancelPolicy")}</h2><p class="shop-prose">${escape(cancel)}</p>` : ""}
    ${terms}
  </section>`;
}

function shopHeaderBar(entry, context) {
  const { t, lang, url } = context;
  const fact = (ja) => entry.extraFacts?.find((item) => item.label?.ja === ja);
  const station = fact("最寄駅");
  const tier = fact("料金体系");
  const cells = [
    [t("area"), escape(localLabel(entry.area, lang))],
    [localLabel({ ja: "ジャンル", en: "Genre", zh: "类型", th: "ประเภท", ko: "장르" }, lang), escape(localLabel(entry.genre, lang))],
    [t("shopHours"), entry.hours && escape(entry.hours)],
    station ? [escape(localLabel(station.label, lang)), escape(localLabel(station.value, lang))] : null,
    tier ? [escape(localLabel(tier.label, lang)), escape(localLabel(tier.value, lang))] : null,
    entry.reviewCount > 0 ? [t("shopReviews"), rating(entry, context)] : null,
  ].filter((cell) => cell && cell[1]);
  const range = shopPriceRange(entry, lang);
  const links = [
    range ? `<a class="shop-headerbar-cell shop-headerbar-link" href="${escape(url("shop", { shop: entry.id, tab: "prices" }))}" data-route>
      <span class="shop-headerbar-label">${t("priceSystem")}</span>
      <span class="shop-headerbar-value">${escape(range)}<span class="shop-headerbar-arrow" aria-hidden="true">›</span></span></a>` : "",
    entry.tel ? `<a class="shop-headerbar-cell shop-headerbar-link" href="tel:${escape(entry.tel.replace(/[^+\d]/g, ""))}">
      <span class="shop-headerbar-label">${t("shopPhone")}</span>
      <span class="shop-headerbar-value">${escape(entry.tel)}</span></a>` : "",
  ].join("");
  if (!cells.length && !links) return "";
  return `<div class="shop-headerbar">
    ${cells.map(([label, value]) => `<div class="shop-headerbar-cell">
      <span class="shop-headerbar-label">${label}</span>
      <span class="shop-headerbar-value">${value}</span></div>`).join("")}
    ${links}</div>`;
}

function shopCategories(entry, { lang }) {
  const list = lang === "ja" ? entry.categories?.ja : entry.categories?.en ?? entry.categories?.ja;
  if (!list?.length) return "";
  return `<div class="shop-categories"><h3>${escape(localLabel({ ja: "ジャンル・カテゴリー", en: "Genres & categories", zh: "类型与类别", th: "ประเภทและหมวดหมู่", ko: "장르・카테고리" }, lang))}</h3>
    <ul class="cast-tags">${list.map((item) => `<li>${escape(item)}</li>`).join("")}</ul></div>`;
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
  const hasPrices = Boolean(shopRates(entry, context) || shopFees(entry, context) || shopOptions(entry, context)
    || shopTravel(entry, context) || shopEvents(entry, context) || shopTerms(entry, context));
  const tabs = [
    ["top", t("shopTabTop"), true],
    ["cast", t("shopTabCast"), cast.length > 0],
    ["prices", t("shopTabPrices"), hasPrices],
    ["reviews", t("shopReviews"), Boolean(reviews?.[entry.id]?.items?.length)],
    ["diary", t("diary"), posts.length > 0],
    ["access", t("shopTabAccess"), true],
  ].filter(([, , show]) => show);
  const active = tabs.some(([key]) => key === context.tab) ? context.tab : "top";
  const tabBar = `<nav class="shop-tabs" aria-label="${t("shopTabTop")}">${tabs.map(([key, label]) =>
    `<a href="${escape(url("shop", { shop: entry.id, tab: key }))}" data-route
      ${active === key ? 'aria-current="page"' : ""}>${escape(label)}</a>`).join("")}</nav>`;
  const castSection = `<section class="region-list shop-cast">
      <div class="section-heading-row"><h2>${t("shopCast")} <span class="directory-count shop-cast-count">${t("countCast", { count: cast.length })}</span>
        <span class="directory-count">${t("onDutyCount", { count: onDuty.length })}</span></h2>
        ${cast.length ? sortControl(context) : ""}</div>
      ${cast.length ? `<ul class="cast-grid">${sortCastEntries(cast, context.ui.castSort).map(({ member, shift }) =>
        castCard(member, shift, { ...context, bookingAlways: true, showDuty: true })).join("")}</ul>`
        : `<p class="empty-state">${t("noRegionalCast")}</p>`}
    </section>`;
  const sections = {
    top: `${shopHero(entry, photos, context)}
    <section class="panel shop-profile">
      <div class="shop-meta"><span>${escape(localLabel(entry.area, lang))}</span>
        <span class="shop-genre">${escape(localLabel(entry.genre, lang))}</span>${entry.reviewCount > 0 ? rating(entry, context) : ""}</div>
      ${intro ? `<p class="shop-prose">${escape(intro)}</p>` : ""}
    </section>
    ${shopNotices(entry, context)}
    ${shopEvents(entry, context)}
    ${shopSchedule(onDuty, context)}
    ${availableNow(cast, context)}
    ${managerPicks(cast, context)}
    ${castSection}
    ${shopRates(entry, context)}
    ${shopFees(entry, context)}
    ${shopOptions(entry, context)}
    ${shopTravel(entry, context)}
    ${posts.length ? `<section class="region-list shop-diary"><h2>${t("diaryTitle")}</h2>${diaryFeed(posts.slice(0, 6), context, "h3")}</section>` : ""}
    ${shopReviews(reviews?.[entry.id], context)}
    <div class="shop-bottom-details">
      ${shopBasics(entry, context)}
      ${shopAccess(entry, context)}
      ${shopCategories(entry, context)}
      ${shopTerms(entry, context)}
    </div>`,
    cast: `${cast.length ? shopSchedule(onDuty, context) : ""}${castSection}`,
    prices: `${shopRates(entry, context)}${shopFees(entry, context)}${shopOptions(entry, context)}
    ${shopTravel(entry, context)}${shopTerms(entry, context)}${shopEvents(entry, context)}`,
    reviews: shopReviews(reviews?.[entry.id], context),
    diary: posts.length ? `<section class="region-list shop-diary"><h2>${t("diaryTitle")}</h2>${diaryFeed(posts, context, "h3")}</section>` : "",
    access: `${shopBasics(entry, context)}${shopAccess(entry, context)}`,
  };
  return `<main id="main" class="container content-page feed-container shop-page">
    <nav class="shop-breadcrumb" aria-label="${t("breadcrumbs")}">${breadcrumb.map(([href, value]) =>
      `<a href="${escape(href)}" class="back-link" data-route>${escape(value)}</a>`).join("")}</nav>
    ${pageTitle(title)}
    ${tabBar}
    ${shopHeaderBar(entry, context)}
    ${sections[active]}
  </main>`;
}

export function shopPage(context) {
  return context.view === "shops" ? shopList(context) : shopDetail(context);
}
