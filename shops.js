import { buttonLink, currency, escape, fromPrice, pageTitle, photo, priceTable, rating, totalPrice } from "./components.js";
import { castCard } from "./directory.js";
import { shiftForDate } from "./schedule.js";

export function localLabel(labels, lang) {
  return labels[lang] ?? labels.en;
}

export function shopCard(shop, context) {
  const { lang, t, url } = context;
  const title = localLabel(shop.name, lang);
  const minimum = totalPrice(shop.prices);
  const price = shop.maxPrice > minimum
    ? `${currency(minimum, lang)}–${currency(shop.maxPrice, lang)}`
    : fromPrice(shop.prices, context);
  return `<li class="shop-card v4-shop-card" data-shop-id="${escape(shop.id)}"><article aria-label="${escape(title)}">
    <a href="${escape(url("shop", { shop: shop.id }))}" data-route class="shop-card-link">
      ${photo({ src: shop.photos[0], alt: title, label: t("photo"), shape: "wide" })}
      <div class="shop-card-copy">
        <strong>${escape(title)}</strong>
        <span>${escape(localLabel(shop.area, lang))}</span>
        <span class="shop-genre">${escape(localLabel(shop.genre, lang))}</span>
        ${rating(shop, context)}
        <span class="shop-card-price">${price}</span>
        <span>${t("countCast", { count: shop.cast.length })}</span>
      </div>
    </a>
  </article></li>`;
}

function shopList(context) {
  const { region, regionGroups, shops, t, lang, url } = context;
  const registered = new Set(shops.map((item) => item.prefecture));
  const choices = regionGroups.flatMap((group) => group.prefectures).filter(({ id }) => registered.has(id) || id === region);
  const label = t("nationalShops");
  const visible = region ? shops.filter((shop) => shop.prefecture === region) : shops;
  const filter = (id, name) => `<a href="${escape(url("shops", { region: id }))}" data-route class="chip"
    ${(region ?? "") === id ? 'aria-current="page"' : ""}>${escape(name)}</a>`;
  return `<main id="main" class="container content-page feed-container">
    ${pageTitle(label, `<strong class="directory-count">${visible.length}</strong>`)}
    <nav class="area-filters" aria-label="${t("area")}">
      ${filter("", t("allAreas"))}${choices.map((item) => filter(item.id, localLabel(item.name, lang))).join("")}
    </nav>
    ${visible.length ? `<ul class="shop-grid v4-shop-grid">${visible.map((shop) => shopCard(shop, context)).join("")}</ul>`
      : `<p class="empty-state">${t("noRegionalShops")}</p>`}
  </main>`;
}

function shopDetail(context) {
  const { shop, shops, members, day, t, lang, url, regionGroups } = context;
  const entry = shops.find(({ id }) => id === shop);
  if (!entry) return `<main id="main" class="container content-page feed-container">${pageTitle(t("unavailableShop"))}
    ${buttonLink(url("shops"), t("shops"), "dark")}</main>`;
  const title = localLabel(entry.name, lang);
  const cast = members.filter(({ id }) => entry.cast.includes(id)).map((member) => ({ member, shift: shiftForDate(member, day) }));
  cast.sort((a, b) => Number(Boolean(b.shift)) - Number(Boolean(a.shift)));
  const onDuty = cast.filter(({ shift }) => shift).length;
  const prefecture = regionGroups.flatMap((group) => group.prefectures).find(({ id }) => id === entry.prefecture);
  const breadcrumb = [
    [url("today"), t("home")],
    [url("shops"), t("nationalShops")],
    [url("region", { region: entry.prefecture }), prefecture ? localLabel(prefecture.name, lang) : t("browseRegions")],
  ];
  return `<main id="main" class="container content-page feed-container">
    <nav class="shop-breadcrumb" aria-label="${t("breadcrumbs")}">${breadcrumb.map(([href, value]) =>
      `<a href="${escape(href)}" class="back-link" data-route>${escape(value)}</a>`).join("")}</nav>
    <div class="shop-overview">
      <div class="shop-photos" aria-label="${t("photos")}">
        ${(entry.photos.length ? entry.photos : [null]).map((src, index) =>
          photo({ src, label: t("photo"), alt: t("shopPhotoAlt", { name: title, index: index + 1 }),
            shape: "wide", loading: index === 0 ? "eager" : "lazy" })).join("")}
      </div>
      <section class="panel shop-profile">
        ${pageTitle(title)}
        <div class="shop-meta"><span>${escape(localLabel(entry.area, lang))}</span>
          <span class="shop-genre">${escape(localLabel(entry.genre, lang))}</span>${rating(entry, context)}</div>
        <p class="muted">${escape(localLabel(entry.features, lang))}</p>
        <h2>${t("typicalPrices")}</h2>
        ${priceTable(entry.prices, context)}
      </section>
    </div>
    <section class="region-list shop-cast">
      <h2>${t("shopCast")} <span class="directory-count shop-cast-count">${t("countCast", { count: cast.length })}</span>
        <span class="directory-count">${t("onDutyCount", { count: onDuty })}</span></h2>
      ${cast.length ? `<ul class="cast-grid">${cast.map(({ member, shift }) =>
        castCard(member, shift, { ...context, bookingAlways: true, showDuty: true })).join("")}</ul>`
        : `<p class="empty-state">${t("noRegionalCast")}</p>`}
    </section>
  </main>`;
}

export function shopPage(context) {
  return context.view === "shops" ? shopList(context) : shopDetail(context);
}
