import { breadcrumbs, categoryPair, categoryShops, escape, genreShops, genreSlugOf, homeSegment, memberShop, pageTitle } from "./components.js";
import { castCard, sortCastEntries, sortControl } from "./directory.js";
import { tagLabel } from "./i18n.js";
import { genreDisplayName, genreIntroBlock } from "./guide.js";
import { shiftForDate } from "./schedule.js";
import { listingStatsBlock, localLabel, prioritizeShops, shopCard } from "./shops.js";

/* v36: genre and category listing pages. Genres come from the shops'
   `genre` field; categories from the shops' `categories` lists (five
   parallel locale arrays, index-aligned). Both are keyed in the URL by a
   slug built from the English label. Cast tags (the per-cast Japanese
   tags shown on detail pages) get a listing page of their own, keyed by
   the raw tag string. Nothing is linked unless real data carries it.
   The slug/pair helpers live in components.js so every render site
   (shop header, cards, breadcrumbs, SEO) shares one definition. */

function castOfShops(shopList, context) {
  const ids = new Set(shopList.map((shop) => shop.id));
  return context.members.filter((member) => {
    const shop = memberShop(member, context.shops);
    return shop && ids.has(shop.id);
  });
}

function castSection(members, context) {
  const { t, day } = context;
  const entries = sortCastEntries(
    members.map((member) => ({ member, shift: shiftForDate(member, day) })),
    context.ui.castSort);
  return `<section class="region-list taxonomy-cast"><div class="section-heading-row">
      <h2>${t("regionalCast")} <span class="directory-count">${members.length}</span></h2>
      ${members.length ? sortControl(context) : ""}</div>
    ${members.length ? `<ul class="cast-grid">${entries.map(({ member, shift }) =>
      castCard(member, shift, context)).join("")}</ul>`
      : `<p class="empty-state">${t("noRegionalCast")}</p>`}
  </section>`;
}

function shopSection(shopList, context) {
  const { t } = context;
  if (!shopList.length) return "";
  return `<section class="region-list taxonomy-shops"><h2>${t("shops")} <span class="directory-count">${shopList.length}</span></h2>
    <ul class="shop-grid v4-shop-grid">${prioritizeShops(shopList).map((shop) => shopCard(shop, context)).join("")}</ul>
  </section>`;
}

function prefectureName(context, id) {
  const prefecture = context.regionGroups.flatMap((group) => group.prefectures).find((item) => item.id === id);
  return prefecture ? localLabel(prefecture.name, context.lang) : id;
}

/* v69: chips from a genre page into the prefecture × genre combination
   pages that actually have shops. */
function genreComboChips(context, slug, matched, genreName) {
  const { t, url } = context;
  const prefectures = [...new Set(matched.map((shop) => shop.prefecture))];
  if (!prefectures.length) return "";
  return `<section class="region-list combo-links"><h2>${t("comboOfGenre", { genre: genreName })}</h2>
    <div class="region-links">${prefectures.map((id) => `<a class="chip" href="${escape(url("combo", { genre: slug, region: id }))}" data-route>${escape(t("listingComboHeading", { area: prefectureName(context, id), genre: genreName }))}</a>`).join("")}</div>
  </section>`;
}

function genrePage(context) {
  const { genre, shops, t, lang } = context;
  const matched = genreShops(shops, genre ?? "");
  const sample = matched[0];
  /* v70: in English the page headlines with the guide's plain name;
     the intro block below carries the industry term as its byline. */
  const name = sample ? genreDisplayName(genre ?? "", sample.genre, lang) : (genre ?? "");
  return `<main id="main" class="container content-page feed-container taxonomy-page">
    ${breadcrumbs(context, [homeSegment(context), [null, name]])}
    ${pageTitle(name)}
    ${sample ? genreIntroBlock(context, genre ?? "") : ""}
    ${sample ? listingStatsBlock(matched, context) + shopSection(matched, context) + castSection(castOfShops(matched, context), context)
      + genreComboChips(context, genre ?? "", matched, name)
      : `<p class="empty-state">${t("noRegionalShops")}</p>`}
  </main>`;
}

/* v69: the prefecture × genre combination page — the canonical listing
   that aggregates one area and one shop type. Only combinations the
   data actually carries are linked (and indexed); an empty combination
   renders the empty state and is marked noindex in seo.js. */
function comboPage(context) {
  const { genre, region, shops, t, lang, url } = context;
  const matched = genreShops(shops, genre ?? "").filter((shop) => shop.prefecture === region);
  const sample = matched[0];
  const areaName = region ? prefectureName(context, region) : "";
  const genreName = sample ? localLabel(sample.genre, lang)
    : (genreShops(shops, genre ?? "")[0] ? localLabel(genreShops(shops, genre ?? "")[0].genre, lang) : (genre ?? ""));
  const heading = t("listingComboHeading", { area: areaName, genre: genreName });
  if (!sample) {
    return `<main id="main" class="container content-page feed-container taxonomy-page">
    ${breadcrumbs(context, [homeSegment(context), [url("regions"), t("browseRegions")], [null, heading]])}
    ${pageTitle(heading)}
    <p class="empty-state">${t("noRegionalShops")}</p>
  </main>`;
  }
  const sameRegionGenres = [...new Set(shops.filter((shop) => shop.prefecture === region).map((shop) => genreSlugOf(shop)))]
    .filter((slug) => slug !== genre);
  const sameGenreRegions = [...new Set(genreShops(shops, genre ?? "").map((shop) => shop.prefecture))]
    .filter((id) => id !== region);
  const genreNameOf = (slug) => localLabel(genreShops(shops, slug)[0].genre, lang);
  return `<main id="main" class="container content-page feed-container taxonomy-page">
    ${breadcrumbs(context, [homeSegment(context), [url("regions"), t("browseRegions")],
      [url("region", { region }), areaName], [null, heading]])}
    ${pageTitle(heading)}
    ${listingStatsBlock(matched, context)}
    ${shopSection(matched, context)}
    ${castSection(castOfShops(matched, context), context)}
    ${sameRegionGenres.length ? `<section class="region-list combo-links"><h2>${t("comboInRegion", { area: areaName })}</h2>
      <div class="region-links">${sameRegionGenres.map((slug) => `<a class="chip" href="${escape(url("combo", { genre: slug, region }))}" data-route>${escape(t("listingComboHeading", { area: areaName, genre: genreNameOf(slug) }))}</a>`).join("")}</div>
    </section>` : ""}
    ${sameGenreRegions.length ? `<section class="region-list combo-links"><h2>${t("comboOfGenre", { genre: genreName })}</h2>
      <div class="region-links">${sameGenreRegions.map((id) => `<a class="chip" href="${escape(url("combo", { genre, region: id }))}" data-route>${escape(t("listingComboHeading", { area: prefectureName(context, id), genre: genreName }))}</a>`).join("")}</div>
    </section>` : ""}
  </main>`;
}

function categoryPage(context) {
  const { cat, shops, t, lang } = context;
  const pair = categoryPair(shops, cat ?? "");
  const matched = pair ? categoryShops(shops, cat) : [];
  const name = pair ? localLabel(pair.labels, lang) : (cat ?? "");
  return `<main id="main" class="container content-page feed-container taxonomy-page">
    ${breadcrumbs(context, [homeSegment(context), [null, name]])}
    ${pageTitle(name)}
    ${pair ? listingStatsBlock(matched, context) + shopSection(matched, context) + castSection(castOfShops(matched, context), context)
      : `<p class="empty-state">${t("noRegionalShops")}</p>`}
  </main>`;
}

function tagPage(context) {
  const { tag, members, t, lang, url } = context;
  const matched = tag ? members.filter((member) => member.tags?.includes(tag)) : [];
  const name = tag ? tagLabel(tag, lang) : "";
  return `<main id="main" class="container content-page feed-container taxonomy-page">
    ${breadcrumbs(context, [homeSegment(context), [url("roster"), t("rosterTitle")], [null, name]])}
    ${pageTitle(name)}
    ${matched.length ? castSection(matched, context) : `<p class="empty-state">${t("emptyRoster")}</p>`}
  </main>`;
}

export function taxonomyPage(context) {
  if (context.view === "genre") return genrePage(context);
  if (context.view === "category") return categoryPage(context);
  if (context.view === "combo") return comboPage(context);
  return tagPage(context);
}
