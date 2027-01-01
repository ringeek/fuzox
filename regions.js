import { breadcrumbs, buttonLink, cleanEventTitle, couponDeal, currency, escape, genreSlugOf, homeSegment, icon, memberShop, pageTitle, personName, photoSource, photoThumbSource, priceGroups, rating } from "./components.js";
import { castCard, sortCastEntries, sortControl } from "./directory.js";
import { nextDates, shiftForDate } from "./schedule.js";
import { baseCourseMinutes, intlBadges, listingStatsBlock, localLabel, prioritizeShops, shopCastState, shopPriceRange } from "./shops.js";
import { areasWithShopsNav, prefectureShopCounts } from "./area-picker.js";
import { diaryFeed } from "./diary.js";
import { clipTiles } from "./clips.js";
import { castRankCard } from "./ranking.js";
import { genreDisplayName } from "./guide.js";

function label(value, lang) {
  return value[lang] ?? value.en;
}

/* v71: prefecture chips state the listing reality — a shop count for
   prefectures that have shops, a muted "no listings" label for the
   rest (the link still lands on the honest empty region page). */
function regionLink(prefecture, context) {
  const count = prefectureShopCounts(context.shops).get(prefecture.id) ?? 0;
  return `<a class="chip region-chip${count ? " region-chip--live" : " region-chip--empty"}" href="${escape(context.url("region", { region: prefecture.id }))}" data-route>
    ${escape(label(prefecture.name, context.lang))}${count
      ? `<span class="region-chip-count">${context.t("shopCount", { count })}</span>`
      : `<span class="region-chip-none">${context.t("noListingsBadge")}</span>`}</a>`;
}

const tilePositions = {
  hokkaido: [12, 1], aomori: [12, 2], iwate: [12, 3], akita: [11, 3], miyagi: [12, 4],
  yamagata: [11, 4], fukushima: [11, 5], ibaraki: [12, 5], tochigi: [11, 6], gunma: [10, 6],
  saitama: [11, 7], chiba: [12, 7], tokyo: [11, 8], kanagawa: [10, 8], niigata: [10, 4],
  toyama: [9, 5], ishikawa: [8, 5], fukui: [7, 5], yamanashi: [10, 7], nagano: [9, 6],
  gifu: [8, 6], shizuoka: [9, 7], aichi: [8, 7], mie: [8, 8], shiga: [7, 6],
  kyoto: [6, 6], osaka: [6, 7], hyogo: [5, 7], nara: [7, 7], wakayama: [6, 8],
  tottori: [4, 7], shimane: [3, 7], okayama: [4, 8], hiroshima: [3, 8], yamaguchi: [2, 8],
  tokushima: [5, 9], kagawa: [4, 9], ehime: [3, 9], kochi: [4, 10], fukuoka: [2, 10],
  saga: [1, 10], nagasaki: [1, 11], kumamoto: [2, 11], oita: [3, 10], miyazaki: [3, 11],
  kagoshima: [2, 12], okinawa: [1, 13],
};

function shortName(prefecture, lang) {
  const name = label(prefecture.name, lang);
  return lang === "ja" ? name.replace(/(県|府|都)$/, "") : name;
}

function prefectureMap(context) {
  const { t, regionGroups, lang, shops, curations } = context;
  const live = new Set([...shops.map((shop) => shop.prefecture), ...Object.keys(curations ?? {})]);
  const tiles = regionGroups.flatMap((group) => group.prefectures).map((prefecture) => {
    const [col, row] = tilePositions[prefecture.id] ?? [1, 1];
    return `<a class="map-tile${live.has(prefecture.id) ? " map-tile--live" : " map-tile--empty"}"
      style="grid-column:${col};grid-row:${row}"
      href="${escape(context.url("region", { region: prefecture.id }))}" data-route>
      ${escape(shortName(prefecture, lang))}</a>`;
  }).join("");
  return `<section class="prefecture-map-section" aria-labelledby="prefecture-map-title">
    <h2 id="prefecture-map-title">${t("prefectureMap")}</h2>
    <p class="map-hint">${t("mapHint")}</p>
    <div class="prefecture-map" role="list">${tiles}</div>
  </section>`;
}

function index(context) {
  const { t, regionGroups, lang } = context;
  return `<main id="main" class="container content-page feed-container">
    ${breadcrumbs(context, [homeSegment(context), [null, t("browseRegions")]])}
    ${pageTitle(t("browseRegions"))}
    ${prefectureMap(context)}
    <div class="region-groups">${regionGroups.map((group) => `<section class="region-group">
      <h2>${escape(label(group.name, lang))}</h2>
      <div class="region-links">${group.prefectures.map((item) => regionLink(item, context)).join("")}</div>
    </section>`).join("")}</div>
  </main>`;
}

/* v71: the honest empty prefecture page — no generic intro promising
   casts and shops that are not there, just the plain fact that
   nothing is listed yet, plus routes to the prefectures that do
   have listings (same region block first). seo.js noindexes these
   pages and the sitemap omits them. */
function emptyRegional(context, { group, prefecture }) {
  const { t, lang, url } = context;
  return `<main id="main" class="container content-page feed-container region-page region-page--empty">
    ${breadcrumbs(context, [homeSegment(context), [url("regions"), t("browseRegions")], [null, label(prefecture.name, lang)]])}
    <div class="region-title">
      ${pageTitle(t("prefectureTitle", { name: label(prefecture.name, lang) }))}
      ${buttonLink(url("shops"), t("nationalShops"), "light")}
    </div>
    <p class="empty-state region-empty-note">${t("noShopsYet", { name: label(prefecture.name, lang) })}</p>
    ${areasWithShopsNav(context, (id) => url("region", { region: id }), group.id)}
    <section class="region-list"><h2>${t("otherRegions")}</h2>
      <div class="region-links"><a class="chip" href="${escape(url("regions"))}" data-route>${t("browseRegions")}</a></div>
    </section>
  </main>`;
}

function districtNav(context, { prefecture, districts, current }) {
  const { t, region, lang, url } = context;
  if (!districts.length) return "";
  return `<nav class="area-filters" aria-label="${t("district")}">
    ${[{ id: "", name: { en: t("allDistricts") } }, ...districts].map((entry) => `
      <a class="chip" href="${escape(url("region", { region, district: entry.id }))}" data-route data-stay="district"
        ${(current?.id ?? "") === entry.id ? 'aria-current="page"' : ""}>${escape(label(entry.name, lang))}</a>`).join("")}
  </nav>`;
}

function otherRegionsSection(context, { group, prefecture }) {
  const { t, region, regionGroups, curations, url } = context;
  const related = regionGroups.flatMap((entry) => entry.prefectures.filter((item) =>
    item.id !== region && (entry === group || Object.hasOwn(curations, item.id))));
  return `<section class="region-list"><h2>${t("otherRegions")}</h2>
    <div class="region-links">${related.map((item) => regionLink(item, context)).join("")}
      <a class="chip" href="${escape(url("regions"))}" data-route>${t("browseRegions")}</a>
    </div>
  </section>`;
}

/* ---------- v73: portal-style shop blocks for region pages ----------
   The region page's shop listings adopt the dense grammar of a shop
   profile block: a photo grid up front, icon-led fact rows (hours,
   price guide, intro), meta chips, a coupon strip and a 3-day
   availability matrix. Every element is derived from the shop's own
   listed data — a shop without photos, events or schedules simply
   omits that part. Prices on the strip come from couponDeal (which
   only surfaces figures actually written in the shop's price table
   or event texts) or from the base course row; no discount is ever
   invented. The matrix counts the roster's real shifts per time
   band: ◎ = 3 or more on duty, ○ = 1-2, − = none (booked shifts do
   not count as available). */
const AVAIL_BANDS = [[6, 12], [12, 18], [18, 24], [24, 30]];

function bandMinutes(value) {
  const [hour, minute] = String(value).split(":").map(Number);
  return hour * 60 + (minute || 0);
}

function regionShopPhotos(roster, context) {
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

function regionShopInfo(shop, context) {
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

function regionShopDeal(shop, context) {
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

function regionShopMatrix(shop, roster, context) {
  const { t, day } = context;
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
  return `<div class="rshop-avail"><h4>${icon("calendar")} ${escape(t("availMatrixTitle"))}</h4>
    <table class="avail-matrix"><thead>
      <tr><th scope="col"></th>${days.map((dayEntry) => `<th scope="col" colspan="4">${escape(dateLabel(dayEntry.date))}</th>`).join("")}</tr>
      <tr><th scope="col"></th>${days.map(() => AVAIL_BANDS.map(([from, to]) => `<th scope="col">${String(from).padStart(2, "0")}–${String(to).padStart(2, "0")}</th>`).join("")).join("")}</tr>
    </thead><tbody><tr><th scope="row">${escape(localLabel(shop.name, context.lang))}</th>
      ${marks.flatMap((row) => row.map((mark) => `<td class="avail-cell avail-cell--${mark === "◎" ? "many" : mark === "○" ? "some" : "none"}">${mark}</td>`)).join("")}
    </tr></tbody></table>
    <p class="avail-legend">${escape(t("availLegend"))}</p></div>`;
}

function regionShopBlock(shop, roster, context) {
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
    ${regionShopPhotos(roster, context)}
    ${regionShopInfo(shop, context)}
    <div class="rshop-chips">
      ${shop.reviewCount > 0 ? `<span class="rshop-chip rshop-chip--reviews">${escape(t("reviewsCountChip", { count: shop.reviewCount }))}</span>` : ""}
      <span class="rshop-chip">${escape(t("countCast", { count: (shop.cast ?? []).length }))}</span>
      ${shop.reviewCount > 0 ? rating(shop, context) : ""}
      ${intlBadges(shop, context)}
    </div>
    ${regionShopDeal(shop, context)}
    ${regionShopMatrix(shop, roster, context)}
  </article></li>`;
}

function regionShopList(shops, context) {
  const byId = new Map(context.members.map((member) => [member.id, member]));
  const rosterOf = (shop) => (shop.cast ?? []).map((id) => byId.get(id)).filter(Boolean);
  return `<ul class="region-shop-list">${shops.map((shop) => regionShopBlock(shop, rosterOf(shop), context)).join("")}</ul>`;
}

/* A district is selected: the pre-v72 filtered view — the district's
   curated cast and its shops. The portal-style top below is the
   prefecture page (no district selected). */
function districtRegional(context, { group, prefecture, districts, current }) {
  const { t, region, lang, members, day, shops, url } = context;
  const data = context.curations[region];
  const castIds = new Set(current.cast);
  const cast = sortCastEntries(
    members.filter(({ id }) => castIds.has(id)).map((member) => ({ member, shift: shiftForDate(member, day) })),
    context.ui.castSort).map(({ member }) => member);
  const shopIds = new Set(current.shops);
  const regionalShops = prioritizeShops(shops.filter((shop) => shopIds.has(shop.id)));
  return `<main id="main" class="container content-page feed-container region-page">
    ${breadcrumbs(context, [homeSegment(context), [url("regions"), t("browseRegions")], [url("region", { region }), label(prefecture.name, lang)], [null, label(current.name, lang)]])}
    <div class="region-title">
      ${pageTitle(t("prefectureTitle", { name: label(prefecture.name, lang) }))}
      ${buttonLink(url("shops", { region }), t("nationalShops"), "light")}
    </div>
    <p class="region-intro">${escape(data?.intro ? label(data.intro, lang) : t("prefectureIntro"))}</p>
    ${districtNav(context, { prefecture, districts, current })}
    <section class="region-list"><div class="section-heading-row"><h2>${t("regionalCast")} <span class="directory-count">${cast.length}</span></h2>
      ${cast.length ? sortControl(context) : ""}</div>
      ${cast.length ? `<ul class="cast-grid">${cast.map((member) => castCard(member, shiftForDate(member, day), context)).join("")}</ul>`
        : `<p class="empty-state">${t("noRegionalCast")}</p>`}
    </section>
    <section class="region-list"><h2>${t("regionalShops")}</h2>
      ${regionalShops.length ? regionShopList(regionalShops, context)
        : `<p class="empty-state">${t("noRegionalShops")}</p>`}
    </section>
    ${otherRegionsSection(context, { group, prefecture })}
  </main>`;
}

/* v72: the prefecture page becomes a regional top page in the portal
   mould — the region's shops, per-genre sections, today's on-duty
   cast, new and popular cast, and the region's posts (fan diaries and
   shorts, presented as cast posts) aggregated onto one page, so the
   page works as the entrance to that region's social layer. Every
   section is computed from the listed shops / cast / diary / feed
   data only; a section with no data behind it is not rendered at all
   (no empty social frames, no invented counts). */
function prefectureTop(context, { group, prefecture, districts }) {
  const { t, region, lang, members, day, shops, url } = context;
  const data = context.curations[region];
  const districtShopIds = new Set(districts.flatMap((entry) => entry.shops));
  const regionalShops = prioritizeShops(shops.filter((shop) => districtShopIds.has(shop.id)
    || (shop.featured && shop.prefecture === region)));
  const byId = new Map(members.map((member) => [member.id, member]));
  const roster = [...new Set(regionalShops.flatMap((shop) => shop.cast ?? []))]
    .map((id) => byId.get(id)).filter(Boolean);
  const areaName = label(prefecture.name, lang);

  /* Today's on-duty cast: the region's rosters filtered by the real
     shift data, in the visitor's chosen cast sort, paged in through
     the shared castMore control (12 at a time). */
  const dutyEntries = sortCastEntries(
    roster.map((member) => ({ member, shift: shiftForDate(member, day) })).filter(({ shift }) => shift),
    context.ui.castSort);
  const dutyKey = `regionDuty:${region}`;
  const dutyInitial = 12;
  const dutyShown = dutyEntries.slice(0, context.ui.castLimits?.[dutyKey] ?? dutyInitial);
  const dutySection = `<section class="region-list region-duty"><div class="section-heading-row"><h2>${t("todayTitle")} <span class="directory-count">${dutyEntries.length}</span></h2>
      ${dutyEntries.length ? sortControl(context) : ""}</div>
      ${dutyEntries.length ? `<ul class="cast-grid">${dutyShown.map(({ member, shift }) => castCard(member, shift, context)).join("")}</ul>
      ${dutyEntries.length > dutyShown.length ? `<div class="cast-more"><button type="button" class="button button--light cast-more-button"
        data-action="castMore" data-key="${escape(dutyKey)}" data-initial="${dutyInitial}" data-chunk="${dutyInitial}">
        ${t("showMoreCount", { count: dutyEntries.length - dutyShown.length })}</button></div>` : ""}
      <div class="region-links region-more-links"><a class="chip" href="${escape(url("roster", { area: region }))}" data-route>${t("regionalCast")} ›</a></div>`
        : `<p class="empty-state">${t("emptyToday")}</p>`}
    </section>`;

  /* New faces: only casts whose data carries the new flag. */
  const byRating = (a, b) => (b.rating ?? 0) - (a.rating ?? 0)
    || (b.reviewCount ?? 0) - (a.reviewCount ?? 0) || a.id.localeCompare(b.id);
  const newFaces = roster.filter((member) => member.isNew).sort(byRating);
  const newSection = newFaces.length ? `<section class="region-list region-new"><h2>${t("regionNewCast")} <span class="directory-count">${newFaces.length}</span></h2>
      <ul class="cast-grid">${newFaces.slice(0, 8).map((member) => castCard(member, shiftForDate(member, day), context)).join("")}</ul>
    </section>` : "";

  /* Popular cast: the ranking page's own basis (today's activity,
     then rating, then review count), top eight with rank cards. */
  const popular = [...roster].sort((a, b) => (b.activity?.today ?? 0) - (a.activity?.today ?? 0) || byRating(a, b)).slice(0, 8);
  const popularSection = popular.length ? `<section class="region-list region-popular"><h2>${t("regionPopularCast")}</h2>
      <ol class="rank-list rk-list">${popular.map((member, index) => `<li class="rank-entry rk-entry">
        <span class="sr-only">${t("rankNumber", { rank: index + 1 })}</span>${castRankCard(member, index + 1, context)}</li>`).join("")}</ol>
    </section>` : "";

  /* Genre sections: only when the region actually spans more than
     one genre — with a single genre the block would just repeat the
     shop list above it. Each section links into its combination
     listing (v69). */
  const byGenre = new Map();
  for (const shop of regionalShops) {
    const slug = genreSlugOf(shop);
    if (!byGenre.has(slug)) byGenre.set(slug, []);
    byGenre.get(slug).push(shop);
  }
  const genreSections = byGenre.size > 1 ? [...byGenre.entries()].map(([slug, genreShopsList]) => {
    const sample = genreShopsList[0];
    return `<section class="region-list region-genre"><div class="section-heading-row">
        <h3>${escape(genreDisplayName(slug, sample.genre, lang))} <span class="directory-count">${t("shopCount", { count: genreShopsList.length })}</span></h3>
        <a class="chip" href="${escape(url("combo", { genre: slug, region }))}" data-route>${escape(t("listingComboHeading", { area: areaName, genre: localLabel(sample.genre, lang) }))} ›</a></div>
      ${regionShopList(genreShopsList, context)}
    </section>`;
  }).join("") : "";

  /* The region's posts: fan diaries and shorts belonging to this
     region's shops, shown as the casts' posts. The cards are the
     existing diary / clip components, so the diary viewer (follow /
     like rail) and the reel (follow / votes) open from here with the
     existing saved state — no new storage keys. Regions whose shops
     have no posts get no posts section at all. */
  const shopIds = new Set(regionalShops.map((shop) => shop.id));
  const posts = (context.diary ?? []).filter((post) => shopIds.has(post.shopId))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const regionClips = (context.feed?.shorts ?? []).filter((clip) => {
    const member = byId.get(clip.cast);
    return member && shopIds.has(memberShop(member, shops)?.id);
  });
  const postsSection = (posts.length || regionClips.length) ? `<section class="region-list region-posts"><h2>${t("regionPosts")}</h2>
      ${posts.length ? `<div class="region-posts-block"><div class="feed-strip-title"><h3>${t("diaryTitle")}</h3>
        <a href="${escape(url("diary"))}" data-route>${t("diaryTitle")} ›</a></div>
        ${diaryFeed(posts, context, "h4")}</div>` : ""}
      ${regionClips.length ? `<div class="region-posts-block"><h3>${t("shorts")}</h3>${clipTiles(context, regionClips)}</div>` : ""}
    </section>` : "";

  /* v69: combination pages (prefecture × genre) that have shops in
     this prefecture, linked from the prefecture page. */
  const comboGenres = [...new Set(shops.filter((shop) => shop.prefecture === region).map((shop) => genreSlugOf(shop)))];
  return `<main id="main" class="container content-page feed-container region-page">
    ${breadcrumbs(context, [homeSegment(context), [url("regions"), t("browseRegions")], [null, areaName]])}
    <div class="region-title">
      ${pageTitle(t("prefectureTitle", { name: areaName }))}
      ${buttonLink(url("shops", { region }), t("nationalShops"), "light")}
    </div>
    <p class="region-intro">${escape(data?.intro ? label(data.intro, lang) : t("prefectureIntro"))}</p>
    ${listingStatsBlock(regionalShops, context)}
    ${districtNav(context, { prefecture, districts, current: null })}
    <section class="region-list region-shops"><div class="section-heading-row"><h2>${t("regionalShops")} <span class="directory-count">${regionalShops.length}</span></h2></div>
      ${regionalShops.length ? regionShopList(regionalShops, context)
        : `<p class="empty-state">${t("noRegionalShops")}</p>`}
    </section>
    ${genreSections}
    ${dutySection}
    ${newSection}
    ${popularSection}
    ${postsSection}
    <section class="region-list region-search-cta">
      ${buttonLink(url("shops", { region }), t("searchInRegion", { area: areaName }), "primary")}
    </section>
    ${comboGenres.length ? `<section class="region-list combo-links"><h2>${t("comboInRegion", { area: areaName })}</h2>
      <div class="region-links">${comboGenres.map((slug) => {
        const sample = shops.find((shop) => genreSlugOf(shop) === slug);
        return `<a class="chip" href="${escape(url("combo", { genre: slug, region }))}" data-route>${escape(t("listingComboHeading", { area: areaName, genre: localLabel(sample.genre, lang) }))}</a>`;
      }).join("")}</div>
    </section>` : ""}
    ${otherRegionsSection(context, { group, prefecture })}
  </main>`;
}

function regional(context) {
  const { region, district, regionGroups, curations, shops } = context;
  const group = regionGroups.find((item) => item.prefectures.some(({ id }) => id === region));
  if (!group) return index(context);
  const prefecture = group.prefectures.find(({ id }) => id === region);
  const districts = curations[region]?.districts ?? [];
  if (!districts.length && !shops.some((shop) => shop.prefecture === region)) {
    return emptyRegional(context, { group, prefecture });
  }
  const current = districts.find(({ id }) => id === district);
  return current
    ? districtRegional(context, { group, prefecture, districts, current })
    : prefectureTop(context, { group, prefecture, districts });
}

export function regionPage(context) {
  return context.view === "regions" ? index(context) : regional(context);
}
