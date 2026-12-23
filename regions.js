import { buttonLink, escape, pageTitle } from "./components.js";
import { castCard } from "./directory.js";
import { shiftForDate } from "./schedule.js";
import { prioritizeShops, shopCard } from "./shops.js";

function label(value, lang) {
  return value[lang] ?? value.en;
}

function regionLink(prefecture, context) {
  return `<a class="chip" href="${escape(context.url("region", { region: prefecture.id }))}" data-route>
    ${escape(label(prefecture.name, context.lang))}</a>`;
}

function index(context) {
  const { t, regionGroups, lang } = context;
  return `<main id="main" class="container content-page feed-container">
    ${pageTitle(t("browseRegions"))}
    <div class="region-groups">${regionGroups.map((group) => `<section class="region-group">
      <h2>${escape(label(group.name, lang))}</h2>
      <div class="region-links">${group.prefectures.map((item) => regionLink(item, context)).join("")}</div>
    </section>`).join("")}</div>
  </main>`;
}

function regional(context) {
  const { t, region, district, regionGroups, curations, lang, members, day, shops, url } = context;
  const group = regionGroups.find((item) => item.prefectures.some(({ id }) => id === region));
  if (!group) return index(context);
  const prefecture = group.prefectures.find(({ id }) => id === region);
  const data = curations[region];
  const districts = data?.districts ?? [];
  const current = districts.find(({ id }) => id === district);
  const visible = current ? [current] : districts;
  const castIds = new Set(visible.flatMap((entry) => entry.cast));
  const cast = members.filter(({ id }) => castIds.has(id));
  const shopIds = new Set(visible.flatMap((entry) => entry.shops));
  const regionalShops = prioritizeShops(shops.filter((shop) => shopIds.has(shop.id)
    || (!current && shop.featured && shop.prefecture === region)));
  const related = regionGroups.flatMap((entry) => entry.prefectures.filter((item) =>
    item.id !== region && (entry === group || Object.hasOwn(curations, item.id))));
  return `<main id="main" class="container content-page feed-container region-page">
    <a class="back-link" href="${escape(url("regions"))}" data-route>‹ ${t("browseRegions")}</a>
    <div class="region-title">
      ${pageTitle(t("prefectureTitle", { name: label(prefecture.name, lang) }))}
      ${buttonLink(url("shops"), t("nationalShops"), "light")}
    </div>
    <p class="region-intro">${escape(data?.intro ? label(data.intro, lang) : t("prefectureIntro"))}</p>
    ${districts.length ? `<nav class="area-filters" aria-label="${t("district")}">
      ${[{ id: "", name: { en: t("allDistricts") } }, ...districts].map((entry) => `
        <a class="chip" href="${escape(url("region", { region, district: entry.id }))}" data-route data-stay="district"
          ${(current?.id ?? "") === entry.id ? 'aria-current="page"' : ""}>${escape(label(entry.name, lang))}</a>`).join("")}
    </nav>` : ""}
    <section class="region-list"><h2>${t("regionalCast")} <span class="directory-count">${cast.length}</span></h2>
      ${cast.length ? `<ul class="cast-grid">${cast.map((member) => castCard(member, shiftForDate(member, day), context)).join("")}</ul>`
        : `<p class="empty-state">${t("noRegionalCast")}</p>`}
    </section>
    <section class="region-list"><h2>${t("regionalShops")}</h2>
      ${regionalShops.length ? `<ul class="shop-grid v4-shop-grid">${regionalShops.map((shop) => shopCard(shop, context)).join("")}</ul>`
        : `<p class="empty-state">${t("noRegionalShops")}</p>`}
    </section>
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
