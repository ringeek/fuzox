import { breadcrumbs, buttonLink, escape, genreSlugOf, homeSegment, memberShop, pageTitle, rating } from "./components.js";
import { castCard, sortCastEntries, sortControl } from "./directory.js";
import { shiftForDate } from "./schedule.js";
import { listingStatsBlock, localLabel, prioritizeShops, shopBlockList } from "./shops.js";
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

/* v75: the portal-style shop block (photos strip, fact rows, chips,
   coupon strip, availability matrix) is now the shared shopBlockList
   component in shops.js, so region pages and every other shop
   listing render shops in exactly the same form. */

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
      ${regionalShops.length ? shopBlockList(regionalShops, context)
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
      ${shopBlockList(genreShopsList, context)}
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
      ${regionalShops.length ? shopBlockList(regionalShops, context)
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
