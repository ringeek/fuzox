import { breadcrumbs, categoryPair, categoryShops, escape, genreShops, homeSegment, memberShop, pageTitle } from "./components.js";
import { castCard, sortCastEntries, sortControl } from "./directory.js";
import { tagLabel } from "./i18n.js";
import { genreIntroBlock } from "./guide.js";
import { shiftForDate } from "./schedule.js";
import { localLabel, prioritizeShops, shopCard } from "./shops.js";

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

function genrePage(context) {
  const { genre, shops, t, lang } = context;
  const matched = genreShops(shops, genre ?? "");
  const sample = matched[0];
  const name = sample ? localLabel(sample.genre, lang) : (genre ?? "");
  return `<main id="main" class="container content-page feed-container taxonomy-page">
    ${breadcrumbs(context, [homeSegment(context), [null, name]])}
    ${pageTitle(name)}
    ${sample ? genreIntroBlock(context, genre ?? "") : ""}
    ${sample ? shopSection(matched, context) + castSection(castOfShops(matched, context), context)
      : `<p class="empty-state">${t("noRegionalShops")}</p>`}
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
    ${pair ? shopSection(matched, context) + castSection(castOfShops(matched, context), context)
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
  return tagPage(context);
}
