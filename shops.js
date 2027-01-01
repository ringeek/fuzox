import { assetURL, breadcrumbs, buttonLink, categoryPairs, cleanEventText, cleanEventTitle, currency, dedupeEventBody, escape, genreShops, genreSlugOf, homeSegment, icon, pageTitle, personName, photo, photoSource, photoThumbSource, priceGroups, priceTable, rating, couponCard, couponDeal } from "./components.js";
import { accountText } from "./account-ui.js";
import { castRankCard } from "./ranking.js";
import { diaryFeed } from "./diary.js";
import { castCard, isAvailableNow, sortCastEntries, sortControl } from "./directory.js";
import { shopCourseGachaSection } from "./course-gacha.js";
import { nextDates, shiftForDate } from "./schedule.js";
import { areaLabel, optionLabel, trField } from "./i18n.js";
import { shopContactRows } from "./contact.js";
import { genreDisplayName, genreTagline } from "./guide.js";
import { areaPicker, areaPickerToggle, areasWithShopsNav } from "./area-picker.js";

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

/* v69: aggregate facts for a set of shops, computed only from listed
   data — the shops' own price and review fields, today's shifts and
   diary dates. Shared by the listing pages' summary block and by the
   seo.js meta templates, so the page body and the search snippet
   always quote the same numbers. */
export function listingStats(subset, context) {
  const { members = [], day, diary } = context;
  const courses = subset.map((shop) => shop.prices?.course).filter(Number.isFinite);
  let range = null;
  if (courses.length) {
    const ceilings = subset.map((shop) => shop.maxPrice).filter(Number.isFinite);
    const min = Math.min(...courses);
    const max = ceilings.length ? Math.max(...ceilings) : Math.max(...courses);
    range = { min, max };
  }
  const reviewCount = subset.reduce((sum, shop) => sum + (shop.reviewCount ?? 0), 0);
  const rating = reviewCount
    ? subset.reduce((sum, shop) => sum + (shop.rating ?? 0) * (shop.reviewCount ?? 0), 0) / reviewCount
    : null;
  const byId = new Map(members.map((member) => [member.id, member]));
  const onDuty = new Set();
  for (const shop of subset) {
    for (const id of shop.cast ?? []) {
      const member = byId.get(id);
      if (member && shiftForDate(member, day)) onDuty.add(id);
    }
  }
  let latestDiary = null;
  if (Array.isArray(diary)) {
    const ids = new Set(subset.map((shop) => shop.id));
    for (const post of diary) {
      if (ids.has(post.shopId) && post.date && (!latestDiary || post.date > latestDiary)) latestDiary = post.date;
    }
  }
  return { count: subset.length, range, reviewCount, rating, onDuty: onDuty.size, latestDiary };
}

export function listingStatsLine(subset, context) {
  const { t, lang } = context;
  const stats = listingStats(subset, context);
  const parts = [];
  if (stats.count) parts.push(t("statShops", { count: stats.count }));
  if (stats.range) parts.push(t("statPriceRange", {
    range: stats.range.max > stats.range.min
      ? `${currency(stats.range.min, lang)}–${currency(stats.range.max, lang)}`
      : currency(stats.range.min, lang),
  }));
  if (stats.reviewCount) parts.push(t("statReviews", { count: stats.reviewCount, rating: stats.rating.toFixed(1) }));
  if (stats.onDuty) parts.push(t("onDutyCount", { count: stats.onDuty }));
  if (stats.latestDiary) parts.push(t("statLatestDiary", { date: stats.latestDiary.split(" ")[0] }));
  return parts.join(" · ");
}

export function listingStatsBlock(subset, context) {
  const line = listingStatsLine(subset, context);
  if (!line) return "";
  return `<section class="listing-stats"><h2>${escape(context.t("listingAbout"))}</h2><p>${escape(line)}</p></section>`;
}

/* v69: from a shop, link up to the listing pages that aggregate it —
   its prefecture page, its genre page and the prefecture × genre
   combination page (the last only when that combination has shops),
   so evaluation flows from detail pages into the listings. */
function shopListingLinks(entry, context) {
  const { t, lang, url, shops, regionGroups } = context;
  const prefecture = regionGroups.flatMap((group) => group.prefectures).find(({ id }) => id === entry.prefecture);
  const areaName = prefecture ? localLabel(prefecture.name, lang) : "";
  const genreName = localLabel(entry.genre, lang);
  const comboExists = genreShops(shops, genreSlugOf(entry)).some((shop) => shop.prefecture === entry.prefecture);
  const links = [
    [url("region", { region: entry.prefecture }), areaName || t("browseRegions")],
    [url("genre", { genre: genreSlugOf(entry) }), genreName],
    ...(comboExists ? [[url("combo", { genre: genreSlugOf(entry), region: entry.prefecture }),
      t("listingComboHeading", { area: areaName, genre: genreName })]] : []),
  ];
  return `<section class="region-list shop-listing-links"><h2>${t("browseListings")}</h2>
    <div class="region-links">${links.map(([href, label]) => `<a class="chip" href="${escape(href)}" data-route>${escape(label)}</a>`).join("")}</div>
  </section>`;
}

/* v70: the base course's length in minutes, derived only from the
   shop's own listed data — the price-table row whose price equals the
   base course price, or the explicit baseCourseMinutes field when the
   table carries no row at that price. Shops with neither get no
   minutes annotation; a length is never guessed. */
export function baseCourseMinutes(shop) {
  const base = shop?.prices?.course;
  if (Number.isFinite(base)) {
    for (const row of shop.priceTable ?? []) {
      if (row.price !== base) continue;
      const text = `${row.label?.ja ?? ""} ${row.label?.en ?? ""}`;
      const match = text.match(/(\d+)\s*(?:分|min)/i);
      if (match) return Number(match[1]);
    }
  }
  return Number.isFinite(shop?.baseCourseMinutes) ? shop.baseCourseMinutes : null;
}

/* v70: international-guest badges. A badge exists only when the shop
   data carries the verified "ok" flag (set from public sources, or by
   the shop itself through the admin settings export). Absence of the
   flag means "not confirmed" and shows nothing. */
export function intlBadges(shop, context) {
  const { t } = context;
  const badges = [];
  if (shop.intlGuests === "ok") badges.push(`<span class="intl-badge intl-badge--guests">${escape(t("intlGuestsBadge"))}</span>`);
  if (shop.intlSupport === "ok") badges.push(`<span class="intl-badge intl-badge--support">${escape(t("intlSupportBadge"))}</span>`);
  return badges.length ? `<span class="intl-badges">${badges.join("")}</span>` : "";
}

/* v66: shops without a photo get a designed cover (brand gradient,
   stripe pattern, shop-name typography) in the same 4:3 slot a photo
   would take, instead of an empty white box. The variant is picked
   deterministically from the shop id so neighbouring cards differ. */
function coverVariant(id) {
  let hash = 0;
  for (const ch of String(id)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return hash % 3;
}

/* v67: shop-level "right now" state, shared by the search view's state
   toggles and the shop card's Available pill. Judged only with the
   existing helpers — shiftForDate for today's shift and directory.js
   isAvailableNow (the cast pill's own logic) — so the filter and the
   pills on screen always agree. The member index is cached per members
   array so cards and filtering stay cheap. */
const memberIndexCache = new WeakMap();
function memberIndex(members) {
  let index = memberIndexCache.get(members);
  if (!index) {
    index = new Map((members ?? []).map((member) => [member.id, member]));
    memberIndexCache.set(members, index);
  }
  return index;
}

export function shopCastState(shop, context) {
  const byId = memberIndex(context.members);
  let onDuty = false;
  for (const id of shop.cast ?? []) {
    const member = byId.get(id);
    if (!member) continue;
    const shift = shiftForDate(member, context.day);
    if (!shift) continue;
    onDuty = true;
    if (isAvailableNow(member, shift, context)) return { onDuty, available: true };
  }
  return { onDuty, available: false };
}

export function shopCard(shop, context) {
  const { lang, t, url } = context;
  const title = localLabel(shop.name, lang);
  const source = shop.photos.find(photoSource);
  const cover = source ? "" : `<div class="shop-card-cover shop-card-cover--v${coverVariant(shop.id)}" aria-hidden="true">
        <span class="shop-card-cover-genre">${escape(localLabel(shop.genre, lang))}</span>
        <strong class="shop-card-cover-name">${escape(title)}</strong>
        <span class="shop-card-cover-area">${escape(localLabel(shop.area, lang))}</span>
      </div>`;
  /* v67: the same green Available pill the cast cards carry, shown when
     anyone on this shop's roster is available right now. */
  const availPill = shopCastState(shop, context).available
    ? `<span class="card-earliest card-earliest--available shop-card-avail"><span class="avail-dot" aria-hidden="true"></span>${t("available")}</span>`
    : "";
  /* v70: the price line names the base course's length when the data
     carries it, so a bare yen range is never the whole story. */
  const minutes = baseCourseMinutes(shop);
  const range = shopPriceRange(shop, lang);
  const priceLine = range ? (minutes ? `${t("minutesShort", { minutes })} · ${range}` : range) : "";
  return `<li class="shop-card v4-shop-card${source ? "" : " shop-card--text"}" data-shop-id="${escape(shop.id)}"><article aria-label="${escape(title)}">
    <a href="${escape(url("shop", { shop: shop.id }))}" data-route class="shop-card-link">
      ${source ? photo({ src: source, alt: title, label: t("photo"), shape: "wide" }) : cover}
      ${availPill}
      <div class="shop-card-copy">
        <strong>${escape(title)}</strong>
        <span>${escape(localLabel(shop.area, lang))}</span>
        <span class="shop-genre" data-genre-link="${escape(genreSlugOf(shop))}" role="link" tabindex="0">${escape(localLabel(shop.genre, lang))}</span>
        ${intlBadges(shop, context)}
        ${shop.reviewCount > 0 ? rating(shop, context) : ""}
        <span class="shop-card-price">${priceLine}</span>
        <span>${t("countCast", { count: shop.cast.length })}</span>
      </div>
    </a>
  </article></li>`;
}

/* ---------- v73/v75: portal-style shop block (shared) ----------
   The shop listing block first built for the region pages (v73):
   a one-row photo strip up front, icon-led fact rows (hours, price
   guide, intro), meta chips, a coupon strip and a 3-day availability
   matrix. Every element is derived from the shop's own listed data —
   a shop without photos, events or schedules simply omits that part.
   Prices on the strip come from couponDeal (which only surfaces
   figures actually written in the shop's price table or event texts)
   or from the base course row; no discount is ever invented. The
   matrix counts the roster's real shifts per time band: ◎ = 3 or
   more on duty, ○ = 1-2, − = none (booked shifts do not count as
   available).
   v75: the block moved here from regions.js so every shop listing —
   region pages, the shops search view, genre / category / combo
   pages, the home featured section and shop pages' related shops —
   renders through this one component in the same form. */
const AVAIL_BANDS = [[6, 12], [12, 18], [18, 24], [24, 30]];

function bandMinutes(value) {
  const [hour, minute] = String(value).split(":").map(Number);
  return hour * 60 + (minute || 0);
}

function shopBlockPhotos(roster, context) {
  const { lang, url } = context;
  const withPhotos = roster.filter((member) => (member.media?.photos ?? []).some((name) => photoSource(name)));
  if (!withPhotos.length) return "";
  const tiles = withPhotos.slice(0, 12).map((member) => {
    const name = member.media.photos.find((photoName) => photoSource(photoName));
    const src = photoThumbSource(name) ?? photoSource(name);
    return `<a class="rshop-photo" href="${escape(url("detail", { cast: member.id }))}" data-route>
      <img src="${escape(src)}" alt="${escape(personName(member, lang))}" loading="lazy" decoding="async"></a>`;
  }).join("");
  return `<div class="rshop-photos">${tiles}</div>`;
}

function shopBlockInfo(shop, context) {
  const { t, lang } = context;
  const rows = [];
  if (shop.hours) rows.push(`<p class="rshop-row">${icon("clock")}<span>${escape(shop.hours)}</span></p>`);
  const range = shopPriceRange(shop, lang);
  if (range) {
    const minutes = baseCourseMinutes(shop);
    rows.push(`<p class="rshop-row">${icon("yen")}<span>${minutes ? `${escape(t("minutesShort", { minutes }))} · ` : ""}${escape(range)}</span></p>`);
  }
  const intro = shop.features ? localLabel(shop.features, lang) : "";
  if (intro) rows.push(`<p class="rshop-row rshop-row--intro">${icon("info")}<span>${escape(intro)}</span></p>`);
  return rows.length ? `<div class="rshop-info">${rows.join("")}</div>` : "";
}

function shopBlockDeal(shop, context) {
  const { lang, url } = context;
  const href = escape(url("shop", { shop: shop.id, tab: "prices" }));
  for (const event of shop.events ?? []) {
    const deal = couponDeal(shop, event, lang);
    if (!deal) continue;
    const label = deal.label || cleanEventTitle(event.title ?? "");
    const price = deal.off
      ? `<strong class="rshop-deal-price">−${escape(currency(deal.off, lang))}</strong>`
      : `${deal.was ? `<s class="rshop-deal-was">${deal.wasLabel && deal.wasLabel !== deal.label ? `${escape(deal.wasLabel)} ` : ""}${escape(currency(deal.was, lang))}</s>` : ""}
        <strong class="rshop-deal-price">${escape(currency(deal.price, lang))}</strong>`;
    return `<a class="rshop-deal" href="${href}" data-route>
      <span class="rshop-deal-label">${escape(label)}</span>${price}<span class="rshop-deal-arrow" aria-hidden="true">›</span></a>`;
  }
  const groups = priceGroups(shop);
  const base = groups.courses.find((row) => row.price === shop.prices?.course) ?? groups.courses[0];
  if (!base && !shop.prices?.course) return "";
  /* Shops without a course table fall back to their listed summary
     price (the same figure shopPriceRange shows) — still the shop's
     own data, never an invented course or discount. */
  const label = base ? localLabel(base.label, lang) : context.t("course");
  const price = base ? base.price : shop.prices.course;
  return `<a class="rshop-deal rshop-deal--plain" href="${href}" data-route>
    <span class="rshop-deal-label">${escape(label)}</span>
    <strong class="rshop-deal-price">${escape(currency(price, lang))}</strong><span class="rshop-deal-arrow" aria-hidden="true">›</span></a>`;
}

function shopBlockMatrix(shop, roster, context) {
  const { t, day, url } = context;
  const scheduled = roster.some((member) => member.schedule?.weekly || member.schedule?.dates);
  if (!scheduled) return "";
  const days = nextDates(day, 3);
  const dateLabel = (date) => {
    const [, month, dateNum] = date.split("-").map(Number);
    return `${month}/${dateNum}`;
  };
  const marks = days.map((dayEntry) => {
    const shifts = roster.map((member) => shiftForDate(member, dayEntry)).filter(Boolean);
    return AVAIL_BANDS.map(([from, to]) => {
      const count = shifts.filter((shift) => {
        if (shift.status === "booked") return false;
        const start = bandMinutes(shift.start);
        let end = bandMinutes(shift.end);
        if (end <= start) end += 1440;
        return start < to * 60 && end > from * 60;
      }).length;
      return count >= 3 ? "◎" : count >= 1 ? "○" : "−";
    });
  });
  /* v76: an open cell (◎ / ○) is a link into the shop's booking entry
     for that date (booking itself stays cast-based: the entry lists the
     shop's bookable casts for the date, each with its own Book link).
     A closed cell (−) stays plain text — nothing to book there. */
  const bandLabel = ([from, to]) => `${String(from).padStart(2, "0")}–${String(to).padStart(2, "0")}`;
  const shopName = localLabel(shop.name, context.lang);
  const cells = days.flatMap((dayEntry, dayIndex) => AVAIL_BANDS.map((band, bandIndex) => {
    const mark = marks[dayIndex][bandIndex];
    if (mark === "−") return `<td class="avail-cell avail-cell--none">−</td>`;
    const aria = t("availCellBook", { shop: shopName, date: dateLabel(dayEntry.date), band: bandLabel(band) });
    return `<td class="avail-cell avail-cell--${mark === "◎" ? "many" : "some"}"><a class="avail-cell-link" href="${escape(url("booking", { shop: shop.id, date: dayEntry.date }))}" data-route aria-label="${escape(aria)}">${mark}</a></td>`;
  })).join("");
  const anyOpen = marks.some((row) => row.some((mark) => mark !== "−"));
  return `<div class="rshop-avail"><h4>${icon("calendar")} ${escape(t("availMatrixTitle"))}</h4>
    <table class="avail-matrix"><thead>
      <tr><th scope="col"></th>${days.map((dayEntry) => `<th scope="col" colspan="4">${escape(dateLabel(dayEntry.date))}</th>`).join("")}</tr>
      <tr><th scope="col"></th>${days.map(() => AVAIL_BANDS.map((band) => `<th scope="col">${bandLabel(band)}</th>`).join("")).join("")}</tr>
    </thead><tbody><tr><th scope="row">${escape(shopName)}</th>
      ${cells}
    </tr></tbody></table>
    <p class="avail-legend">${escape(t("availLegend"))}${anyOpen ? ` <span class="avail-hint">${escape(t("availBookHint"))}</span>` : ""}</p></div>`;
}

export function shopBlock(shop, roster, context) {
  const { t, lang, url, wallet } = context;
  const title = localLabel(shop.name, lang);
  const kept = wallet.shopFavorites?.includes(shop.id) ?? false;
  const availPill = shopCastState(shop, context).available
    ? `<span class="card-earliest card-earliest--available shop-card-avail"><span class="avail-dot" aria-hidden="true"></span>${escape(t("available"))}</span>`
    : "";
  return `<li class="shop-card region-shop" data-shop-id="${escape(shop.id)}"><article aria-label="${escape(title)}">
    <div class="rshop-head">
      <div class="rshop-title">
        <h3><a href="${escape(url("shop", { shop: shop.id }))}" data-route>${escape(title)}</a></h3>
        <p class="rshop-sub">${escape(localLabel(shop.genre, lang))} · ${escape(localLabel(shop.area, lang))}</p>
      </div>
      ${availPill}
      <button type="button" class="button ${kept ? "button--dark" : "button--light"} rshop-keep" data-action="shopKeepToggle"
        data-shop="${escape(shop.id)}" aria-pressed="${kept}">${kept ? "✓ " : "☆ "}${escape(t(kept ? "keptShop" : "keepShop"))}</button>
    </div>
    ${shopBlockPhotos(roster, context)}
    ${shopBlockInfo(shop, context)}
    <div class="rshop-chips">
      ${shop.reviewCount > 0 ? `<span class="rshop-chip rshop-chip--reviews">${escape(t("reviewsCountChip", { count: shop.reviewCount }))}</span>` : ""}
      <span class="rshop-chip">${escape(t("countCast", { count: (shop.cast ?? []).length }))}</span>
      ${shop.reviewCount > 0 ? rating(shop, context) : ""}
      ${intlBadges(shop, context)}
    </div>
    ${shopBlockDeal(shop, context)}
    ${shopBlockMatrix(shop, roster, context)}
  </article></li>`;
}

export function shopBlockList(shops, context) {
  const byId = new Map(context.members.map((member) => [member.id, member]));
  const rosterOf = (shop) => (shop.cast ?? []).map((id) => byId.get(id)).filter(Boolean);
  return `<ul class="region-shop-list">${shops.map((shop) => shopBlock(shop, rosterOf(shop), context)).join("")}</ul>`;
}

export function featuredShopSection(shops, context) {
  const featured = prioritizeShops(shops.filter((shop) => shop.featured));
  if (!featured.length) return "";
  return `<section class="featured-shops">
    <div class="feed-strip-title"><h2>${context.t("featuredShops")}</h2>
      <a href="${escape(context.url("shops"))}" data-route>${context.t("nationalShops")} ›</a></div>
    ${shopBlockList(featured, context)}
  </section>`;
}

/* v64: shop search. The shops view is a search view: keyword (shop name,
   any language, partial match), prefecture, genre, course-price bucket
   and sort are all URL conditions (app.js readRoute validates them).
   Price buckets judge the base course price (prices.course); a shop
   without price data never matches a price condition. */
export const shopPriceBuckets = {
  u12000: (course) => course <= 12000,
  to16000: (course) => course > 12000 && course <= 16000,
  o16000: (course) => course > 16000,
};

export function filterShops(shops, conditions) {
  const { region, genre, query, price, avail, duty, district, intl, lang } = conditions;
  const queryText = (query ?? "").trim().toLocaleLowerCase(lang);
  return shops.filter((shop) => {
    if (region && shop.prefecture !== region) return false;
    /* v70: sub-area (district) and verified international-guest
       conditions. The intl condition matches only shops whose data
       carries the verified flag — unconfirmed is never treated as OK. */
    if (district && shop.district !== district) return false;
    if (intl && shop.intlGuests !== "ok") return false;
    if (genre && genreSlugOf(shop) !== genre) return false;
    if (price) {
      const course = shop.prices?.course;
      if (!Number.isFinite(course) || !shopPriceBuckets[price]?.(course)) return false;
    }
    if (queryText && !Object.values(shop.name ?? {})
      .some((name) => String(name).toLocaleLowerCase(lang).includes(queryText))) return false;
    /* v67: state toggles, judged by shopCastState (shared with the card
       pill). Both on = AND. */
    if (avail || duty) {
      const state = shopCastState(shop, conditions);
      if (duty && !state.onDuty) return false;
      if (avail && !state.available) return false;
    }
    return true;
  });
}

export function sortShopResults(shops, { sort, lang }) {
  if (sort === "rating") return [...shops].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0));
  if (sort === "reviews") return [...shops].sort((a, b) => (b.reviewCount ?? 0) - (a.reviewCount ?? 0) || (b.rating ?? 0) - (a.rating ?? 0));
  if (sort === "name") return [...shops].sort((a, b) => localLabel(a.name, lang).localeCompare(localLabel(b.name, lang), lang));
  return prioritizeShops(shops);
}

function shopGenreOptions(shops) {
  const bySlug = new Map();
  for (const shop of shops) {
    const slug = genreSlugOf(shop);
    if (slug && !bySlug.has(slug)) bySlug.set(slug, shop.genre);
  }
  return [...bySlug.entries()].map(([slug, labels]) => ({ slug, labels }));
}

/* v67: the search panel is chip-first, following the large-portal
   pattern. Keyword and sort stay in the form — the chip/toggle
   conditions ride along in hidden inputs so a keyword submit keeps
   them — while area / genre / price / state are chip links that apply
   instantly, and the active conditions are repeated as removable chips
   under the form. The mode tabs put cast search on the same surface.
   v70: the panel gains a district (city / station) chip group under
   the chosen prefecture, a verified international-guests toggle in
   the state group, a plain-language price note, and — on phones — a
   fold: the filter groups start closed behind a Filters button so
   the results begin higher, while the active-condition chips stay
   visible outside the fold. On PC the groups are always shown.
   v71: the flat area chip row is replaced by the shared 47-prefecture
   picker (area-picker.js): listing prefectures first with counts,
   the rest greyed as having no listings, grouped by region block and
   text-filterable. Picking one applies the same region condition
   (and clears the district) the chips used. */
function shopSearchPanel(context) {
  const { t, lang, url, region, genre, query, price, sort, avail, duty, district, intl, shops, regionGroups, curations, ui } = context;
  const genres = shopGenreOptions(shops);
  const base = { region: region ?? undefined, genre: genre ?? undefined,
    query: query || undefined, price: price || undefined, sort: sort || undefined,
    avail: avail || undefined, duty: duty || undefined,
    district: district || undefined, intl: intl || undefined };
  const href = (patch) => escape(url("shops", { ...base, ...patch }));
  const chip = (label, patch, active) => `<a href="${href(patch)}" data-route data-stay="shopFilter"
    class="chip" ${active ? 'aria-current="true"' : ""}>${escape(label)}</a>`;
  /* v68: genre chips carry the type's one-line explanation under the
     name, so a first-time visitor is never faced with a bare genre
     label they cannot decode. v70: in English the main label is the
     guide's plain name, not the industry term. */
  const genreChip = (slug, labels, active) => `<a href="${href({ genre: slug })}" data-route data-stay="shopFilter"
    class="chip chip--explained" ${active ? 'aria-current="true"' : ""}><span class="chip-main">${escape(genreDisplayName(slug, labels, lang))}</span>${genreTagline(slug, lang) ? `<span class="chip-sub">${escape(genreTagline(slug, lang))}</span>` : ""}</a>`;
  const selectedGenre = genre ? genres.find(({ slug }) => slug === genre) : null;
  /* v70: districts of the chosen prefecture that actually carry a
     listed shop — nothing is offered that the data does not have. */
  const districtChoices = region
    ? (curations?.[region]?.districts ?? []).filter((entry) => shops.some((shop) => shop.prefecture === region && shop.district === entry.id))
    : [];
  const selectedDistrict = district ? districtChoices.find(({ id }) => id === district) : null;
  const conditions = [];
  if (query) conditions.push({ label: query, dimension: t("shopKeyword"), patch: { query: undefined } });
  if (region) {
    const pref = regionGroups.flatMap((group) => group.prefectures).find(({ id }) => id === region);
    conditions.push({ label: pref ? localLabel(pref.name, lang) : region, dimension: t("area"), patch: { region: undefined, district: undefined } });
  }
  if (district) conditions.push({ label: selectedDistrict ? localLabel(selectedDistrict.name, lang) : district, dimension: t("district"), patch: { district: undefined } });
  if (genre) {
    const entry = genres.find(({ slug }) => slug === genre);
    conditions.push({ label: entry ? genreDisplayName(entry.slug, entry.labels, lang) : genre, dimension: t("genre"), patch: { genre: undefined } });
  }
  if (price) conditions.push({ label: t(`price_${price}`), dimension: t("priceRange"), patch: { price: undefined } });
  if (avail) conditions.push({ label: t("availableOnly"), dimension: t("filterState"), patch: { avail: undefined } });
  if (duty) conditions.push({ label: t("onDutyOnly"), dimension: t("filterState"), patch: { duty: undefined } });
  if (intl) conditions.push({ label: t("intlGuestsOnly"), dimension: t("filterState"), patch: { intl: undefined } });
  const filtersOpen = Boolean(ui?.shopFiltersOpen);
  return `<nav class="shop-mode-tabs" aria-label="${t("shopSearch")}">
      <a class="shop-mode-tab" href="${href({})}" data-route aria-current="page">${t("searchByShop")}</a>
      <a class="shop-mode-tab" href="${escape(url("roster"))}" data-route>${t("searchByCast")}</a>
    </nav>
    <form class="shop-search" data-form="shopSearch" role="search" aria-label="${t("shopSearch")}">
    <input type="hidden" name="region" value="${escape(region ?? "")}">
    <input type="hidden" name="genre" value="${escape(genre ?? "")}">
    <input type="hidden" name="price" value="${escape(price ?? "")}">
    <input type="hidden" name="avail" value="${escape(avail ?? "")}">
    <input type="hidden" name="duty" value="${escape(duty ?? "")}">
    <input type="hidden" name="district" value="${escape(district ?? "")}">
    <input type="hidden" name="intl" value="${escape(intl ?? "")}">
    <div class="shop-search-fields">
      <label class="field shop-search-keyword">${t("shopKeyword")}<input type="search" name="keyword" maxlength="60"
        value="${escape(query)}" placeholder="${escape(t("shopKeywordPlaceholder"))}"></label>
      <label class="field">${t("sortLabel")}<select name="sort" data-field="shopSort">
        <option value="">${t("shopSortDefault")}</option>
        ${[["rating", "shopSortRating"], ["reviews", "shopSortReviews"], ["name", "shopSortName"]]
          .map(([value, key]) => `<option value="${value}" ${value === sort ? "selected" : ""}>${t(key)}</option>`).join("")}
      </select></label>
    </div>
    <div class="button-row"><button class="button button--primary" type="submit">${t("searchShops")}</button></div>
  </form>
  ${conditions.length ? `<div class="shop-conditions" role="group" aria-label="${t("activeFilters")}">
    <span class="shop-conditions-label">${t("activeFilters")}</span>
    ${conditions.map(({ label, dimension, patch }) => `<a class="chip chip--condition" data-route data-stay="shopFilter"
      href="${href(patch)}" aria-label="${escape(t("removeFilter", { label: dimension }))}">${escape(label)}<span class="chip-x" aria-hidden="true">×</span></a>`).join("")}
    <a class="shop-conditions-clear" data-route href="${escape(url("shops"))}">${t("clearAllFilters")}</a>
  </div>` : ""}
  <button type="button" class="filter-toggle shop-filters-toggle" data-action="shopFilters"
    aria-controls="shop-filters" aria-expanded="${filtersOpen}">${t("filtersToggle")}${conditions.length ? ` (${conditions.length})` : ""}</button>
  <div id="shop-filters" ${filtersOpen ? "" : "hidden"}>
  <div class="shop-filter-groups">
    <div class="shop-chip-group">
      <span class="shop-chip-label">${t("area")}</span>
      <div class="shop-area-row">
        ${areaPickerToggle(context, "shops")}
        ${region ? `<span class="shop-area-current">${escape(localLabel(regionGroups.flatMap((group) => group.prefectures).find(({ id }) => id === region)?.name ?? {}, lang))}</span>` : ""}
      </div>
      ${areaPicker(context, { key: "shops", current: region ?? "", stay: "shopFilter",
        hrefFor: (id) => url("shops", { ...base, region: id, district: undefined }),
        allHref: url("shops", { ...base, region: undefined, district: undefined }) })}
    </div>
    ${districtChoices.length ? `<div class="shop-chip-group">
      <span class="shop-chip-label">${t("district")}</span>
      <div class="chip-row">${chip(t("allDistricts"), { district: undefined }, !district)}${districtChoices.map((entry) => chip(localLabel(entry.name, lang), { district: entry.id }, district === entry.id)).join("")}</div>
    </div>` : ""}
    <div class="shop-chip-group">
      <span class="shop-chip-label">${t("genre")}</span>
      <div class="chip-row">${chip(t("allGenres"), { genre: undefined }, !genre)}${genres.map(({ slug, labels }) => genreChip(slug, labels, genre === slug)).join("")}</div>
      ${selectedGenre && genreTagline(selectedGenre.slug, lang) ? `<p class="shop-genre-hint">${escape(genreTagline(selectedGenre.slug, lang))}
        <a href="${escape(url("guide"))}" data-route>${t("genreAboutCta")} ›</a></p>` : ""}
    </div>
    <div class="shop-chip-group">
      <span class="shop-chip-label">${t("priceRange")}</span>
      <div class="chip-row">${chip(t("allPrices"), { price: undefined }, !price)}${Object.keys(shopPriceBuckets).map((key) => chip(t(`price_${key}`), { price: key }, price === key)).join("")}</div>
      <p class="shop-price-note">${t("priceBasisNote")}</p>
    </div>
    <div class="shop-chip-group">
      <span class="shop-chip-label">${t("filterState")}</span>
      <div class="chip-row">${chip(t("availableOnly"), { avail: avail ? undefined : "1" }, Boolean(avail))}${chip(t("onDutyOnly"), { duty: duty ? undefined : "1" }, Boolean(duty))}${chip(t("intlGuestsOnly"), { intl: intl ? undefined : "1" }, Boolean(intl))}</div>
    </div>
  </div>
  </div>`;
}

function shopList(context) {
  const { region, regionGroups, shops, t, lang, url } = context;
  /* v64: with any search condition on, the result is one flat grid; with
     none, the classic layout (featured section + standard grid) stays.
     v67: the state toggles count as search conditions too.
     v70: so do the district and international-guest conditions. */
  const searching = Boolean(context.query || context.genre || context.price || context.sort || context.avail || context.duty || context.district || context.intl);
  const matched = sortShopResults(filterShops(shops, context), context);
  const standard = searching ? matched : matched.filter((shop) => !shop.featured);
  const prefecture = region ? regionGroups.flatMap((group) => group.prefectures).find(({ id }) => id === region) : null;
  /* v67: the heading follows the "{area} / {genre}" form with the hit
     count always beside it; with neither condition the generic
     directory heading stays. v70: in English the genre segment uses
     the guide's plain name. */
  const genreEntry = context.genre ? shopGenreOptions(shops).find(({ slug }) => slug === context.genre) : null;
  const heading = prefecture && genreEntry
    ? t("shopsTitleAreaGenre", { area: localLabel(prefecture.name, lang), genre: genreDisplayName(genreEntry.slug, genreEntry.labels, lang) })
    : prefecture ? t("shopsTitleArea", { area: localLabel(prefecture.name, lang) })
    : genreEntry ? t("shopsTitleGenre", { genre: genreDisplayName(genreEntry.slug, genreEntry.labels, lang) })
    : t("nationalShops");
  /* v71: a chosen prefecture with no listed shops at all gets the
     honest empty state (not a generic "no match"), with onward links
     to the prefectures that do have listings. */
  const regionHasNoShops = Boolean(prefecture) && !shops.some((shop) => shop.prefecture === region);
  const regionBlock = region ? regionGroups.find((group) => group.prefectures.some((item) => item.id === region))?.id : "";
  const emptyResult = regionHasNoShops
    ? `<div class="shops-empty-region"><p class="empty-state">${t("noShopsYet", { name: localLabel(prefecture.name, lang) })}</p>
        ${areasWithShopsNav(context, (id) => url("shops", { region: id }), regionBlock)}</div>`
    : `<p class="empty-state">${t(searching ? "noShopsFound" : "noRegionalShops")}</p>`;
  return `<main id="main" class="container content-page feed-container shops-page">
    ${breadcrumbs(context, prefecture
      ? [homeSegment(context), [url("region", { region }), localLabel(prefecture.name, lang)], [null, t("nationalShops")]]
      : [homeSegment(context), [null, t("nationalShops")]])}
    ${pageTitle(heading, `<strong class="directory-count">${t("totalCount", { count: matched.length })}</strong>`)}
    <p class="guide-cta-row"><a href="${escape(url("guide"))}" data-route>${t("firstTimeCta")} ›</a></p>
    ${shopSearchPanel(context)}
    ${searching ? "" : featuredShopSection(matched, context)}
    ${standard.length ? shopBlockList(standard, context) : ""}
    ${matched.length ? "" : emptyResult}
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
  /* v70: where the shop's type runs in a love hotel, the room charge
     being separate is stated right at the prices — the same fact the
     guide's hotel row carries, never contradicted. */
  const roomNote = ["hotel-health", "onakura-hotel-health"].includes(genreSlugOf(shop))
    ? `<p class="shop-prose muted shop-room-note">${escape(t("roomChargeSeparate"))}</p>` : "";
  return rows || note || basicPlay || roomNote ? `<section class="panel shop-rates"><h2>${t("priceSystem")}</h2>
    ${rows}${summary && !shop.priceTable?.length ? summary : ""}${roomNote}${note ? `<p class="shop-prose muted">${escape(note)}</p>` : ""}${basicPlay}</section>` : "";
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
const shopReplyLabel = { ja: "店舗からの返信", en: "Reply from the shop", zh: "店铺回复", th: "การตอบกลับจากร้าน", ko: "매장 답변" };
const shopBlogLabel = { ja: "店舗ブログ", en: "Shop blog", zh: "店铺博客", th: "บล็อกของร้าน", ko: "매장 블로그" };
const waitingCountLabel = { ja: "待機中", en: "Available now", zh: "待机中", th: "พร้อมให้บริการ", ko: "대기 중" };
const peopleUnit = { ja: "人", en: "", zh: "人", th: " คน", ko: "명" };
const relatedShopsLabel = { ja: "同じエリアの他の店舗", en: "More shops in this area", zh: "同地区的其他店铺", th: "ร้านอื่นในพื้นที่เดียวกัน", ko: "같은 지역의 다른 매장" };

/* v35: long cast lists start out limited (12 on phones — the shop cast
   grid is four columns there, so three rows — and 15 on wider screens)
   and grow through a "show more" button, so the sections below a list
   stay reachable. Expansion state lives in ui.castLimits (app.js).
   v36: the phone-side initial count is per-strip, so a three-column
   strip (available now) starts at 9 = three rows. */
function castLimit(context, key, total, spInitial = 12, pcInitial = 15) {
  const sp = typeof window !== "undefined" && window.matchMedia?.("(max-width: 640px)").matches;
  const initial = sp ? spInitial : pcInitial;
  const limit = context.ui.castLimits?.[key] ?? initial;
  return { shown: Math.min(limit, total), initial };
}

function moreButton(context, key, total, shown, initial) {
  if (total <= shown) return "";
  return `<div class="cast-more"><button type="button" class="button button--light cast-more-button"
    data-action="castMore" data-key="${escape(key)}" data-initial="${initial}" data-chunk="${initial}">
    ${escape(context.t("showMoreCount", { count: total - shown }))}</button></div>`;
}

function limitedPickCards(entries, key, context, stripClass = "", spInitial = 12, pcInitial = 15) {
  const { shown, initial } = castLimit(context, key, entries.length, spInitial, pcInitial);
  return { html: pickCards(entries.slice(0, shown), context, stripClass), more: moreButton(context, key, entries.length, shown, initial) };
}

const availNowLabel = { ja: "今すぐ案内可", en: "Available now", zh: "现在可预约", th: "ว่างตอนนี้", ko: "지금 가능" };

/* v52: today's shifts start at six cards (three columns x two rows on
   phones and PC alike) and grow six at a time through the shared "show
   more" button. The Available now toggle — the chip in the section head,
   and the green Available pill on any card in this section — filters the
   grid to casts carrying the green Available pill, judged by the one
   shared helper (directory.js isAvailableNow — the pill's own v48
   logic, overnight shifts included). Toggle state is kept per shop in
   ui.availFilter for the page session only. */
function shopSchedule(onDuty, context, shopId) {
  const { t, lang, day } = context;
  const isAvailable = ({ member, shift }) => isAvailableNow(member, shift, context);
  const waiting = onDuty.filter(isAvailable).length;
  const availOnly = Boolean(context.ui.availFilter?.[shopId]);
  const visible = availOnly ? onDuty.filter(isAvailable) : onDuty;
  const cardContext = { ...context, schedShopId: shopId };
  const limited = visible.length ? limitedPickCards(visible, `sched:${shopId}`, cardContext, "sched-strip", 6, 6) : null;
  return `<section class="panel shop-schedule"><h2>${t("shopSchedule")}</h2>
    <p class="duty-counts"><span class="duty-chip duty-chip--main">${escape(localLabel(dutyCountLabel, lang))} <strong>${onDuty.length}</strong>${escape(localLabel(peopleUnit, lang))}</span>
    <span class="duty-chip">${escape(localLabel(waitingCountLabel, lang))} <strong>${waiting}</strong>${escape(localLabel(peopleUnit, lang))}</span>
    <button type="button" class="duty-chip avail-toggle${availOnly ? " is-on" : ""}" data-action="availToggle" data-shop="${escape(shopId)}"
      aria-pressed="${availOnly}"><span class="avail-dot" aria-hidden="true"></span>${escape(localLabel(availNowLabel, lang))}</button></p>
    ${limited ? limited.html + limited.more
      : `<p class="muted">${t(availOnly ? "noAvailableNow" : "emptyToday")}</p>`}</section>`;
}

function shopReviews(reviews, context, entry) {
  if (!reviews?.items?.length) return "";
  const { t, lang, url, members } = context;
  /* v35: the reviewed cast's name links to that cast's page. Reviews only
     carry the cast's display name, so resolve it against this shop's
     roster (Japanese or English name, or a translated review name). */
  const roster = entry ? members.filter((member) => entry.cast.includes(member.id)) : [];
  const castLink = (item) => {
    const name = trField(item, "castName", lang);
    if (!name) return "";
    const target = roster.find((member) => [member.name.ja, member.name.en, member.name.zh, member.name.th, member.name.ko]
      .filter(Boolean).includes(item.castName) || member.name.ja === name || member.name.en === name);
    return target
      ? `<a class="review-cast-link" href="${escape(url("detail", { cast: target.id }))}" data-route>${escape(name)}</a>`
      : escape(name);
  };
  const items = [...reviews.items].sort((a, b) => b.date.localeCompare(a.date));
  const list = (entries) => `<ol class="shop-reviews-list">${entries.map((entry) =>
    `<li><article>
      <div class="shop-review-meta"><strong>${escape(trField(entry, "reviewer", lang))}</strong>
        ${entry.reviewerAge ? `<span>${escape(entry.reviewerAge)}</span>` : ""}
        <time datetime="${escape(entry.date.replaceAll("/", "-"))}">${escape(entry.date)}</time>
        <span class="shop-review-score">★ ${Number(entry.score).toFixed(1)}</span></div>
      ${trField(entry, "title", lang) ? `<h3>${escape(trField(entry, "title", lang))}</h3>` : ""}
      ${entry.castName || entry.usage ? `<p class="muted">${[castLink(entry), entry.usage ? escape(trField(entry, "usage", lang)) : ""].filter(Boolean).join(" · ")}</p>` : ""}
      <p class="shop-prose">${escape(trField(entry, "body", lang))}</p>
      ${entry.reply?.text ? `<div class="shop-review-reply"><span class="shop-review-reply-label">${escape(localLabel(shopReplyLabel, lang))}</span><p class="shop-prose">${escape(entry.reply.text)}</p></div>` : ""}
    </article></li>`).join("")}</ol>`;
  return `<section class="panel shop-reviews"><h2>${t("shopReviews")}</h2>
    <div class="shop-review-summary">${rating({ rating: reviews.rating, reviewCount: reviews.count }, context)}</div>
    ${list(items.slice(0, 20))}
    ${items.length > 20 ? `<details><summary>${t("shopReviewMore")}</summary>${list(items.slice(20))}</details>` : ""}
  </section>`;
}

/* v35: the shop header follows the portal layout — a wide banner under
   the shop name, then an information block (phone / hours / prices /
   payment) with one or two readable coupon tickets beside it, fact and
   category chips, action buttons (map / keep / my shops) and the shop
   news. The old square photo hero and the boxy header-bar grid are gone
   from the header; the shop's photos live in a strip in the details at
   the bottom of the page. */
function shopBanner(entry, context) {
  const { t, lang } = context;
  const title = localLabel(entry.name, lang);
  const src = entry.banner && /^[A-Z]{2}-\d{3}-\d{2}\.(webp|jpg|png)$/.test(entry.banner)
    ? assetURL(`assets/shops/${entry.banner}`)
    : entry.photos.length ? photoSource(entry.photos[0]) : null;
  if (!src) return "";
  return `<div class="shop-banner"><img src="${escape(src)}" alt="${escape(t("shopPhotoAlt", { name: title, index: 1 }))}" loading="eager"></div>`;
}

function paymentSummary(entry, context) {
  const { lang, t } = context;
  const payFact = (entry.extraFacts ?? []).find((fact) => /お支払い|決済方法/.test(fact.label?.ja ?? "")
    || /payment/i.test(fact.label?.en ?? ""));
  if (payFact) return escape(localLabel(payFact.value, lang));
  const note = `${entry.paymentNote?.ja ?? ""} ${entry.paymentNote?.en ?? ""}`;
  if (!/クレジット|credit/i.test(note)) return "";
  const brands = ["VISA", "Mastercard", "JCB", "American Express"]
    .filter((brand) => new RegExp(brand.replace(" ", "\\s?"), "i").test(note));
  return escape([t("cardAccepted"), ...brands].join(" · "));
}

function shopHeadCoupons(entry, context) {
  const { lang } = context;
  if (!entry.events?.length) return "";
  return `<div class="shop-head-coupons">${entry.events.slice(0, 2).map((event) => {
    const title = cleanEventTitle(trField(event, "title", lang));
    return couponCard({ title, deal: couponDeal(entry, event, lang), lang });
  }).join("")}</div>`;
}

function shopHead(entry, context) {
  const { t, lang, url, wallet } = context;
  const facts = entry.extraFacts ?? [];
  const factByJa = (ja) => facts.find((fact) => fact.label?.ja === ja);
  const tier = factByJa("料金体系");
  const receipt = factByJa("領収書発行");
  const station = factByJa("最寄駅");
  const range = shopPriceRange(entry, lang);
  const pay = paymentSummary(entry, context);
  const kept = wallet.shopFavorites?.includes(entry.id) ?? false;
  const address = localLabel(entry.address, lang);
  const mappable = address && !/非公開|delivery only/i.test(address);
  const mapQuery = mappable ? address
    : [localLabel(entry.area, lang), station ? localLabel(station.value, lang) : ""].filter(Boolean).join(" ");
  const catPairs = categoryPairs(entry).slice(0, 10);
  return `<section class="shop-head">
    ${shopBanner(entry, context)}
    <div class="shop-head-main">
      <div class="shop-head-info">
        <p class="shop-head-line"><a class="genre-chip" href="${escape(url("genre", { genre: genreSlugOf(entry) }))}" data-route>${escape(localLabel(entry.genre, lang))}</a>
          ${entry.reviewCount > 0 ? rating(entry, context) : ""} ${intlBadges(entry, context)}</p>
        ${entry.tel ? `<p class="shop-head-tel"><a href="tel:${escape(entry.tel.replace(/[^+\d]/g, ""))}">☎ ${escape(entry.tel)}</a></p>` : ""}
        ${entry.hours ? `<p class="shop-head-hours">${escape(t("shopHours"))}：${escape(entry.hours)}</p>` : ""}
        ${range ? `<p class="shop-head-price"><a href="${escape(url("shop", { shop: entry.id, tab: "prices" }))}" data-route>${t("priceSystem")}：${escape(range)} ›</a></p>` : ""}
        ${pay ? `<p class="shop-head-pay">${pay}</p>` : ""}
        ${tier || receipt ? `<p class="shop-head-facts">
          ${tier ? `<span class="fact-chip">${escape(localLabel(tier.label, lang))}：${escape(localLabel(tier.value, lang))}</span>` : ""}
          ${receipt ? `<span class="fact-chip">${escape(localLabel(receipt.label, lang))}：${escape(localLabel(receipt.value, lang))}</span>` : ""}
        </p>` : ""}
        ${catPairs.length ? `<ul class="cast-tags shop-head-cats">${catPairs.map((pair) => `<li><a href="${escape(url("category", { cat: pair.slug }))}" data-route>${escape(localLabel(pair.labels, lang))}</a></li>`).join("")}</ul>` : ""}
      </div>
      ${shopHeadCoupons(entry, context)}
    </div>
    <div class="shop-head-actions">
      ${mapQuery ? `<a class="button button--primary" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}" target="_blank" rel="noopener">${t("viewMap")}</a>` : ""}
      <button type="button" class="button ${kept ? "button--dark" : "button--light"}" data-action="shopKeepToggle"
        data-shop="${escape(entry.id)}" aria-pressed="${kept}">${kept ? "✓ " : "☆ "}${escape(t(kept ? "keptShop" : "keepShop"))}</button>
      <a class="button button--light" href="${escape(url("account", { tab: "shops" }))}" data-route>${escape(accountText(lang)("myShops"))}</a>
    </div>
    ${shopContactRow(entry, context)}
    ${shopNotices(entry, context, 3)}
  </section>`;
}

/* v59: shop chat-contact row (WhatsApp / Telegram). Data comes from
   shops.json (shop.whatsapp / shop.telegram); nothing is shown when
   neither is published. */
function shopContactRow(entry, context) {
  const rows = shopContactRows(entry, context);
  if (!rows) return "";
  return `<div class="shop-head-contact">${rows}
    <a class="button button--light contact-shop-all" href="${escape(context.url("contact", { shop: entry.id }))}" data-route>${context.t("contactTitle")}</a>
  </div>`;
}

/* v36: the shop trail now goes through the shared breadcrumb component
   and its genre segment lands on the new genre listing page (v35 linked
   it to the prefecture's shop list, there was no genre page). */
function shopBreadcrumb(entry, context) {
  const { t, lang, url, regionGroups, curations } = context;
  const prefecture = regionGroups.flatMap((group) => group.prefectures).find(({ id }) => id === entry.prefecture);
  const district = curations?.[entry.prefecture]?.districts?.find(({ id }) => id === entry.district);
  return breadcrumbs(context, [
    homeSegment(context),
    [url("region", { region: entry.prefecture }), prefecture ? localLabel(prefecture.name, lang) : t("browseRegions")],
    ...(district ? [[url("region", { region: entry.prefecture, district: entry.district }), localLabel(district.name, lang)]] : []),
    [url("genre", { genre: genreSlugOf(entry) }), localLabel(entry.genre, lang)],
    [null, localLabel(entry.name, lang)],
  ]);
}

/* v35: per-shop cast ranking, on the same basis as the global ranking
   (today's activity, then rating). The shop bracket is suppressed —
   every entry belongs to this shop. */
function rankedShopCast(cast, count) {
  return [...cast].sort((a, b) => (b.member.activity?.today ?? 0) - (a.member.activity?.today ?? 0)
    || (b.member.rating ?? 0) - (a.member.rating ?? 0)
    || (b.member.reviewCount ?? 0) - (a.member.reviewCount ?? 0)).slice(0, count);
}

function shopRankingSection(entry, cast, context) {
  const { t, url } = context;
  const top = rankedShopCast(cast, 5);
  if (!top.length) return "";
  const inner = { ...context, shops: [] };
  return `<section class="region-list shop-ranking"><h2>${t("shopRanking")}</h2>
    <ol class="rank-list rk-list">${top.map(({ member }, index) =>
      `<li class="rank-entry rk-entry">${castRankCard(member, index + 1, inner)}</li>`).join("")}</ol>
    <p class="shop-ranking-more"><a class="back-link" href="${escape(url("shop", { shop: entry.id, tab: "ranking" }))}" data-route>${t("ranking")} ›</a></p>
  </section>`;
}

function shopRankingTab(entry, cast, context) {
  const { t } = context;
  const top = rankedShopCast(cast, 12);
  if (!top.length) return "";
  const inner = { ...context, shops: [] };
  return `<section class="region-list shop-ranking"><h2>${t("shopRanking")}</h2>
    <ol class="rank-list rk-list">${top.map(({ member }, index) =>
      `<li class="rank-entry rk-entry">${castRankCard(member, index + 1, inner)}</li>`).join("")}</ol>
  </section>`;
}

function shopPhotoStrip(entry, context) {
  const { t, lang } = context;
  const title = localLabel(entry.name, lang);
  const rest = entry.banner ? entry.photos : entry.photos.slice(1);
  const sources = rest.filter(photoSource);
  if (!sources.length) return "";
  return `<div class="shop-photos-strip">${sources.map((src, index) =>
    photo({ src, label: t("photo"), alt: t("shopPhotoAlt", { name: title, index: index + 1 }), shape: "wide", loading: "lazy" })).join("")}</div>`;
}

function pickCards(entries, context, stripClass = "") {
  return `<ul class="cast-grid pick-strip${stripClass ? ` ${stripClass}` : ""}">${entries.map(({ member, shift }) => castCard(member, shift, context)).join("")}</ul>`;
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

function availableNow(cast, context, shopId) {
  const { t } = context;
  /* v73: count with the shared isAvailableNow helper (the pill's own
     logic) — the old shiftStatus check read overnight shifts
     (end <= start, e.g. 15:00-01:00) as ended in the evening, so the
     heading count disagreed with the green pills on the same page
     (the v52 residual). */
  const ready = cast.filter(({ member, shift }) => isAvailableNow(member, shift, context));
  if (!ready.length) return "";
  const limited = limitedPickCards(ready, `now:${shopId}`, context, "now-strip", 9);
  return `<section class="region-list shop-sokuhime"><h2>${t("availableNow")} <span class="directory-count">${ready.length}</span></h2>
    ${limited.html}${limited.more}</section>`;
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
      return couponCard({ title, excerpt, rest, readMore: localLabel(readMoreLabel, lang), deal: couponDeal(shop, event, lang), lang });
    }).join("")}</section>`;
}

function shopNotices(shop, context, limit = 0) {
  const { t, lang } = context;
  if (!shop.notices?.length) return "";
  const shown = limit ? shop.notices.slice(0, limit) : shop.notices;
  return `<section class="panel shop-notices"><h2>${t("shopNotices")}</h2>
    <ul class="notice-list">${shown.map((notice) => `<li>
      <time datetime="${escape(notice.date.replaceAll("/", "-").replace(" ", "T"))}">${escape(notice.date)}</time>
      <span>${escape(trField(notice, "title", lang))}</span></li>`).join("")}</ul></section>`;
}

/* v39: shop blog slot. Posts come from data/shop-content.json
   (blog[shopId], published entries only). The shop admin's blog CMS
   exports exactly this shape; until posts are applied to the published
   data the section stays hidden. */
function shopBlog(entry, context) {
  const { lang } = context;
  const posts = (context.shopContent?.blog?.[entry.id] ?? []).filter((post) => post && post.title && post.status !== "draft");
  if (!posts.length) return "";
  return `<section class="panel shop-blog"><h2>${escape(localLabel(shopBlogLabel, lang))}</h2>
    ${posts.map((post) => `<article class="shop-blog-post">
      <h3>${escape(post.title)}</h3>
      ${post.date ? `<time datetime="${escape(String(post.date).replaceAll("/", "-"))}">${escape(post.date)}</time>` : ""}
      ${post.image ? `<img src="${escape(post.image)}" alt="${escape(post.title)}" loading="lazy">` : ""}
      <p class="shop-prose">${escape(post.body ?? "")}</p>
    </article>`).join("")}</section>`;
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

function shopCategories(entry, { lang, url }) {
  const pairs = categoryPairs(entry);
  if (!pairs.length) return "";
  return `<div class="shop-categories"><h3>${escape(localLabel({ ja: "ジャンル・カテゴリー", en: "Genres & categories", zh: "类型与类别", th: "ประเภทและหมวดหมู่", ko: "장르・카테고리" }, lang))}</h3>
    <ul class="cast-tags"><li><a href="${escape(url("genre", { genre: genreSlugOf(entry) }))}" data-route>${escape(localLabel(entry.genre, lang))}</a></li>${pairs.map((pair) => `<li><a href="${escape(url("category", { cat: pair.slug }))}" data-route>${escape(localLabel(pair.labels, lang))}</a></li>`).join("")}</ul></div>`;
}

/* v42: same-prefecture shops at the bottom of the shop top tab, so the
   page does not end in a dead end (real data only, self excluded). */
function shopRelated(entry, context) {
  const { lang } = context;
  const others = prioritizeShops(context.shops.filter((shop) => shop.prefecture === entry.prefecture && shop.id !== entry.id)).slice(0, 3);
  if (!others.length) return "";
  return `<section class="region-list shop-related"><h2>${escape(localLabel(relatedShopsLabel, lang))}</h2>
    ${shopBlockList(others, context)}</section>`;
}

/* v42: shop pages get the same fixed CTA bar cast pages already have.
   Left: real price range and today's on-duty count. Primary: the shop's
   real phone number when published, otherwise today's shifts (cast tab).
   Secondary: the other action of the two, or the all-shops list. */
function shopFixedCta(entry, context, onDuty) {
  const { t, lang, url } = context;
  const range = shopPriceRange(entry, lang);
  const parts = [range, onDuty.length ? t("onDutyCount", { count: onDuty.length }) : ""].filter(Boolean);
  const strong = parts.length ? parts.join(" · ") : localLabel(entry.name, lang);
  const castLink = buttonLink(url("shop", { shop: entry.id, tab: "cast" }), t("shopSchedule"), "light");
  const tel = entry.tel ? `<a class="button button--primary" href="tel:${escape(entry.tel.replace(/[^+\d]/g, ""))}">☎ ${escape(entry.tel)}</a>` : "";
  const primary = tel || buttonLink(url("shop", { shop: entry.id, tab: "cast" }), t("shopSchedule"));
  const secondary = tel ? castLink : buttonLink(url("shops"), t("nationalShops"), "light");
  return `<aside class="fixed-cta" aria-label="${t("shopSchedule")}">
      <div class="container cta-inner"><strong>${escape(strong)}</strong>
        ${primary}
        ${secondary}
      </div>
    </aside>`;
}

function shopDetail(context) {
  const { shop, shops, members, day, t, lang, url, diary, reviews } = context;
  const entry = shops.find(({ id }) => id === shop);
  if (!entry) return `<main id="main" class="container content-page feed-container">${breadcrumbs(context, [homeSegment(context), [url("shops"), t("nationalShops")], [null, t("unavailableShop")]])}${pageTitle(t("unavailableShop"))}
    ${buttonLink(url("shops"), t("shops"), "dark")}</main>`;
  const title = localLabel(entry.name, lang);
  const castIds = new Set(entry.cast);
  const cast = members.filter(({ id }) => castIds.has(id)).map((member) => ({ member, shift: shiftForDate(member, day) }));
  cast.sort((a, b) => Number(Boolean(b.shift)) - Number(Boolean(a.shift)));
  const onDuty = cast.filter(({ shift }) => shift).sort((a, b) => a.shift.start.localeCompare(b.shift.start));
  const intro = localLabel(entry.features, lang);
  const posts = diary.filter(({ shopId }) => shopId === entry.id).sort((a, b) => b.date.localeCompare(a.date));
  const hasPrices = Boolean(shopRates(entry, context) || shopFees(entry, context) || shopOptions(entry, context)
    || shopTravel(entry, context) || shopEvents(entry, context) || shopTerms(entry, context));
  const tabs = [
    ["top", t("shopTabTop"), true],
    ["cast", t("shopTabCast"), cast.length > 0],
    ["ranking", t("ranking"), cast.length > 0],
    ["prices", t("shopTabPrices"), hasPrices],
    ["reviews", t("shopReviews"), Boolean(reviews?.[entry.id]?.items?.length)],
    ["diary", t("diary"), posts.length > 0],
    ["access", t("shopTabAccess"), true],
  ].filter(([, , show]) => show);
  const active = tabs.some(([key]) => key === context.tab) ? context.tab : "top";
  /* v48: the sticky wrapper carries the "more to the right" fade; the nav
     itself scrolls horizontally and the active tab is centred on render. */
  const tabBar = `<div class="shop-tabs-wrap"><nav class="shop-tabs" aria-label="${t("shopTabTop")}">${tabs.map(([key, label]) =>
    `<a href="${escape(url("shop", { shop: entry.id, tab: key }))}" data-route
      ${active === key ? 'aria-current="page"' : ""}>${escape(label)}</a>`).join("")}</nav></div>`;
  const castLimitState = castLimit(context, `cast:${entry.id}`, cast.length);
  const sortedCast = sortCastEntries(cast, context.ui.castSort);
  const castSection = `<section class="region-list shop-cast">
      <div class="section-heading-row"><h2>${t("shopCast")} <span class="directory-count shop-cast-count">${t("countCast", { count: cast.length })}</span>
        <span class="directory-count">${t("onDutyCount", { count: onDuty.length })}</span></h2>
        ${cast.length ? sortControl(context) : ""}</div>
      ${cast.length ? `<ul class="cast-grid shop-cast-grid">${sortedCast.slice(0, castLimitState.shown).map(({ member, shift }) =>
        castCard(member, shift, { ...context, bookingAlways: true, showDuty: true })).join("")}</ul>
        ${moreButton(context, `cast:${entry.id}`, cast.length, castLimitState.shown, castLimitState.initial)}`
        : `<p class="empty-state">${t("noRegionalCast")}</p>`}
    </section>`;
  const sections = {
    top: `${intro ? `<section class="panel shop-profile"><p class="shop-prose">${escape(intro)}</p></section>` : ""}
    ${shopSchedule(onDuty, context, entry.id)}
    ${availableNow(cast, context, entry.id)}
    ${managerPicks(cast, context)}
    ${shopCourseGachaSection(entry, context)}
    ${shopRankingSection(entry, cast, context)}
    ${castSection}
    ${shopRates(entry, context)}
    ${shopFees(entry, context)}
    ${shopOptions(entry, context)}
    ${shopTravel(entry, context)}
    ${posts.length ? `<section class="region-list shop-diary"><h2>${t("diaryTitle")}</h2>${diaryFeed(posts.slice(0, 6), context, "h3")}</section>` : ""}
    ${shopReviews(reviews?.[entry.id], context, entry)}
    ${shopBlog(entry, context)}
    <div class="shop-bottom-details">
      ${shopBasics(entry, context)}
      ${shopAccess(entry, context)}
      ${shopCategories(entry, context)}
      ${shopTerms(entry, context)}
      ${shopPhotoStrip(entry, context)}
    </div>
    ${shopListingLinks(entry, context)}
    ${shopRelated(entry, context)}`,
    cast: `${cast.length ? shopSchedule(onDuty, context, entry.id) : ""}${castSection}`,
    ranking: shopRankingTab(entry, cast, context),
    prices: `${shopRates(entry, context)}${shopFees(entry, context)}${shopOptions(entry, context)}
    ${shopTravel(entry, context)}${shopTerms(entry, context)}${shopEvents(entry, context)}`,
    reviews: shopReviews(reviews?.[entry.id], context, entry),
    diary: posts.length ? `<section class="region-list shop-diary"><h2>${t("diaryTitle")}</h2>${diaryFeed(posts, context, "h3")}</section>` : "",
    access: `${shopBasics(entry, context)}${shopAccess(entry, context)}`,
  };
  return `<main id="main" class="container content-page feed-container shop-page">
    ${shopBreadcrumb(entry, context)}
    ${pageTitle(title)}
    ${shopHead(entry, context)}
    ${tabBar}
    ${sections[active]}
    ${shopFixedCta(entry, context, onDuty)}
  </main>`;
}

export function shopPage(context) {
  return context.view === "shops" ? shopList(context) : shopDetail(context);
}
