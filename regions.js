import { breadcrumbs, buttonLink, escape, genreSlugOf, homeSegment, pageTitle } from "./components.js";
import { castCard, sortCastEntries, sortControl } from "./directory.js";
import { shiftForDate } from "./schedule.js";
import { listingStatsBlock, prioritizeShops, shopCard } from "./shops.js";
import { areasWithShopsNav, prefectureShopCounts } from "./area-picker.js";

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

function regional(context) {
  const { t, region, district, regionGroups, curations, lang, members, day, shops, url } = context;
  const group = regionGroups.find((item) => item.prefectures.some(({ id }) => id === region));
  if (!group) return index(context);
  const prefecture = group.prefectures.find(({ id }) => id === region);
  const data = curations[region];
  const districts = data?.districts ?? [];
  if (!districts.length && !shops.some((shop) => shop.prefecture === region)) {
    return emptyRegional(context, { group, prefecture });
  }
  const current = districts.find(({ id }) => id === district);
  const visible = current ? [current] : districts;
  const castIds = new Set(visible.flatMap((entry) => entry.cast));
  const cast = sortCastEntries(
    members.filter(({ id }) => castIds.has(id)).map((member) => ({ member, shift: shiftForDate(member, day) })),
    context.ui.castSort).map(({ member }) => member);
  const shopIds = new Set(visible.flatMap((entry) => entry.shops));
  const regionalShops = prioritizeShops(shops.filter((shop) => shopIds.has(shop.id)
    || (!current && shop.featured && shop.prefecture === region)));
  const related = regionGroups.flatMap((entry) => entry.prefectures.filter((item) =>
    item.id !== region && (entry === group || Object.hasOwn(curations, item.id))));
  /* v69: combination pages (prefecture × genre) that have shops in
     this prefecture, linked from the prefecture page. */
  const comboGenres = [...new Set(shops.filter((shop) => shop.prefecture === region).map((shop) => genreSlugOf(shop)))];
  return `<main id="main" class="container content-page feed-container region-page">
    ${breadcrumbs(context, current
      ? [homeSegment(context), [url("regions"), t("browseRegions")], [url("region", { region }), label(prefecture.name, lang)], [null, label(current.name, lang)]]
      : [homeSegment(context), [url("regions"), t("browseRegions")], [null, label(prefecture.name, lang)]])}
    <div class="region-title">
      ${pageTitle(t("prefectureTitle", { name: label(prefecture.name, lang) }))}
      ${buttonLink(url("shops", { region }), t("nationalShops"), "light")}
    </div>
    <p class="region-intro">${escape(data?.intro ? label(data.intro, lang) : t("prefectureIntro"))}</p>
    ${!current ? listingStatsBlock(regionalShops, context) : ""}
    ${districts.length ? `<nav class="area-filters" aria-label="${t("district")}">
      ${[{ id: "", name: { en: t("allDistricts") } }, ...districts].map((entry) => `
        <a class="chip" href="${escape(url("region", { region, district: entry.id }))}" data-route data-stay="district"
          ${(current?.id ?? "") === entry.id ? 'aria-current="page"' : ""}>${escape(label(entry.name, lang))}</a>`).join("")}
    </nav>` : ""}
    <section class="region-list"><div class="section-heading-row"><h2>${t("regionalCast")} <span class="directory-count">${cast.length}</span></h2>
      ${cast.length ? sortControl(context) : ""}</div>
      ${cast.length ? `<ul class="cast-grid">${cast.map((member) => castCard(member, shiftForDate(member, day), context)).join("")}</ul>`
        : `<p class="empty-state">${t("noRegionalCast")}</p>`}
    </section>
    <section class="region-list"><h2>${t("regionalShops")}</h2>
      ${regionalShops.length ? `<ul class="shop-grid v4-shop-grid">${regionalShops.map((shop) => shopCard(shop, context)).join("")}</ul>`
        : `<p class="empty-state">${t("noRegionalShops")}</p>`}
    </section>
    ${comboGenres.length ? `<section class="region-list combo-links"><h2>${t("comboInRegion", { area: label(prefecture.name, lang) })}</h2>
      <div class="region-links">${comboGenres.map((slug) => {
        const sample = shops.find((shop) => genreSlugOf(shop) === slug);
        return `<a class="chip" href="${escape(url("combo", { genre: slug, region }))}" data-route>${escape(t("listingComboHeading", { area: label(prefecture.name, lang), genre: label(sample.genre, lang) }))}</a>`;
      }).join("")}</div>
    </section>` : ""}
    <section class="region-list"><h2>${t("otherRegions")}</h2>
      <div class="region-links">${related.map((item) => regionLink(item, context)).join("")}
        <a class="chip" href="${escape(url("regions"))}" data-route>${t("browseRegions")}</a>
      </div>
    </section>
  </main>`;
}

export function regionPage(context) {
  return context.view === "regions" ? index(context) : regional(context);
}
