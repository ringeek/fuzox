import { escape } from "./components.js";

function label(value, lang) {
  return value?.[lang] ?? value?.en ?? "";
}

/* v71: the area structure now covers all 47 prefectures. Shops exist
   in only a few of them, and nothing anywhere in this module invents
   a listing: counts come from the shops dataset alone, prefectures
   without shops are labelled as having no listings, and the honest
   empty states link onward to the prefectures that do have some. */
export function prefectureShopCounts(shops) {
  const counts = new Map();
  for (const shop of shops ?? []) {
    counts.set(shop.prefecture, (counts.get(shop.prefecture) ?? 0) + 1);
  }
  return counts;
}

/* Within one block, prefectures with shops come first (most shops
   first, data order breaks ties); the rest keep data order. */
function blockEntries(group, counts) {
  return group.prefectures
    .map((prefecture, index) => ({ prefecture, index, count: counts.get(prefecture.id) ?? 0 }))
    .sort((a, b) => (b.count > 0) - (a.count > 0) || b.count - a.count || a.index - b.index);
}

/* The text filter matches the id (romaji) and the name in every
   shipped language, so a visitor can type in their own script. */
function searchText(prefecture) {
  return [prefecture.id, ...Object.values(prefecture.name ?? {})].join(" ").toLowerCase();
}

export function areaPickerToggle(context, key) {
  const open = context.ui?.areaPickerOpen === key;
  return `<button type="button" class="chip area-picker-toggle" data-action="areaPicker" data-picker="${key}"
    aria-controls="area-picker-${key}" aria-expanded="${open}">${context.t("viewAllAreas")}</button>`;
}

/* The 47-prefecture picker: grouped by region block, shops first with
   a count badge, listing-less prefectures greyed with a "no listings"
   label (still tappable — they land on the honest empty state), and a
   text filter that app.js applies in place over the rendered entries.
   `hrefFor(id)` builds each entry's destination; `allHref`, when
   given, adds the clear-selection entry on top. */
export function areaPicker(context, { key, current = "", hrefFor, stay = "", allHref = "" }) {
  const { t, lang, regionGroups, shops } = context;
  const counts = prefectureShopCounts(shops);
  const open = context.ui?.areaPickerOpen === key;
  const entry = ({ prefecture, count }) => {
    const active = prefecture.id === current;
    return `<a class="area-picker-entry${count ? " is-live" : " is-empty"}${active ? " is-active" : ""}"
      data-area-entry="${escape(searchText(prefecture))}" href="${escape(hrefFor(prefecture.id))}" data-route
      ${stay ? `data-stay="${stay}"` : ""}${active ? ' aria-current="page"' : ""}>
      <span class="area-picker-name">${escape(label(prefecture.name, lang))}</span>
      ${count ? `<span class="area-picker-badge">${t("shopCount", { count })}</span>`
        : `<span class="area-picker-none">${t("noListingsBadge")}</span>`}
    </a>`;
  };
  return `<div class="area-picker-panel" id="area-picker-${key}" ${open ? "" : "hidden"}>
    <div class="area-picker">
      <span class="area-picker-title">${t("areaPickerTitle")}</span>
      <label class="field area-picker-search"><span class="sr-only">${t("areaPickerTitle")}</span>
        <input type="search" data-area-filter placeholder="${escape(t("areaSearchPlaceholder"))}" autocomplete="off" maxlength="40"></label>
      ${allHref ? `<div class="area-picker-entries area-picker-all">
        <a class="area-picker-entry${current ? "" : " is-active"}" data-area-entry="" href="${escape(allHref)}" data-route
          ${stay ? `data-stay="${stay}"` : ""}${current ? "" : ' aria-current="page"'}>
          <span class="area-picker-name">${t("allAreas")}</span></a>
      </div>` : ""}
      <p class="area-picker-nomatch" data-area-nomatch hidden>${t("areaNoMatch")}</p>
      <div class="area-picker-blocks">${regionGroups.map((group) => `<section class="area-picker-block" data-area-block>
        <h4>${escape(label(group.name, lang))}</h4>
        <div class="area-picker-entries">${blockEntries(group, counts).map(entry).join("")}</div>
      </section>`).join("")}</div>
    </div>
  </div>`;
}

/* Guidance for the honest empty states: chips for every prefecture
   that does have listings (same-block ones first when `blockId` is
   given), each with its real shop count. */
export function areasWithShopsNav(context, hrefFor, blockId = "") {
  const { t, lang, regionGroups, shops } = context;
  const counts = prefectureShopCounts(shops);
  const live = regionGroups
    .flatMap((group) => group.prefectures.map((prefecture) => (
      { prefecture, block: group.id, count: counts.get(prefecture.id) ?? 0 })))
    .filter(({ count }) => count > 0)
    .sort((a, b) => (b.block === blockId) - (a.block === blockId) || b.count - a.count);
  if (!live.length) return "";
  return `<section class="region-list areas-with-shops"><h2>${t("areasWithShops")}</h2>
    <div class="region-links">${live.map(({ prefecture, count }) => `<a class="chip region-chip region-chip--live"
      href="${escape(hrefFor(prefecture.id))}" data-route>${escape(label(prefecture.name, lang))}<span class="region-chip-count">${t("shopCount", { count })}</span></a>`).join("")}
    </div>
  </section>`;
}
