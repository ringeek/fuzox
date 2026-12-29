import { clipStrip, clipWall } from "./clips.js";
import { assetURL, breadcrumbs, dateLabel, escape, genreSlugOf, homeSegment, icon, memberShop, pageTitle, personName, photo, photoSource, photoThumbSource, shopBracket } from "./components.js";
import { areas, castCard, faq } from "./directory.js";
import { diaryPage } from "./diary.js";
import { nextDates, shiftForDate, shiftStatus } from "./schedule.js";
import { defaultRegion } from "./location.js";
import { rankingPage } from "./ranking.js";
import { featuredShopSection, localLabel, prioritizeShops } from "./shops.js";
import { genreDisplayName, genreTagline } from "./guide.js";
import { areaPicker, areaPickerToggle } from "./area-picker.js";

export const feedViews = ["today", "diary", "ranking", "goods", "recruitment", "partner"];
export const filterKeys = ["available", "new", "shooting"];

/* Deterministic shop mix for the home feed: shuffle inside each shop group
   with a fixed seed, then deal the groups round-robin (featured shops first)
   so casts from the same shop never cluster together. The order is stable
   across reloads and publishes. */
const featuredShopOrder = ["osaka-aiconnect", "osaka-aiconnect-umeda", "osaka-casabianca"];

function spreadByShop(entries, context) {
  let seed = 20261224;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const groups = new Map();
  for (const entry of entries) {
    const key = entry.member.shopId ?? memberShop(entry.member, context.shops)?.id ?? entry.member.area ?? "";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }
  for (const group of groups.values()) {
    for (let i = group.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      [group[i], group[j]] = [group[j], group[i]];
    }
  }
  const queues = [...groups.entries()]
    .sort(([a], [b]) => {
      const rank = (key) => {
        const index = featuredShopOrder.indexOf(key);
        return index === -1 ? featuredShopOrder.length : index;
      };
      return rank(a) - rank(b);
    })
    .map(([, group]) => group);
  const spread = [];
  for (let added = true; added;) {
    added = false;
    for (const queue of queues) {
      if (queue.length) {
        spread.push(queue.shift());
        added = true;
      }
    }
  }
  return spread;
}

const bannerTypes = {
  gacha: ["gachaTitle", "gachaCopy", "gacha"],
  regions: ["browseRegions", "regionsCopy", "regions"],
  recruitment: ["recruitment", "recruitmentCopy", "recruitment"],
  partner: ["partner", "partnerCopy", "partner"],
};

const bannerArt = {
  gacha: "assets/site/banner-gacha.webp",
  regions: "assets/site/banner-regions.webp",
  recruitment: "assets/site/banner-recruit.webp",
  partner: "assets/site/banner-partner.webp",
};

function promo(type, { t, url, lang }, style = "") {
  if (type === "recruitment" && lang !== "ja") return "";
  const [title, body, destination] = bannerTypes[type];
  return `<a class="promo promo--${type} ${style}" href="${escape(url(destination))}" data-route>
    <span class="promo-copy"><strong>${t(title)}</strong><span>${t(body)}</span></span>
    <span class="promo-picture"><img src="${assetURL(bannerArt[type])}" alt="" loading="lazy"></span>
    <span class="promo-arrow" aria-hidden="true">↗</span>
  </a>`;
}

function carousel(context) {
  const { feed, t, lang } = context;
  const banners = feed.banners.filter(({ type }) => Object.hasOwn(bannerTypes, type)
    && (type !== "recruitment" || lang === "ja"));
  if (!banners.length) return "";
  return `<section class="banner-carousel" aria-label="${t("carousel")}">
    <div class="banner-track">${banners.map(({ type }) => promo(type, context)).join("")}</div>
    <div class="carousel-dots">${banners.map((_, index) => `
      <button class="carousel-dot" type="button" data-action="carousel" data-index="${index}" aria-label="${t("banner", { number: index + 1 })}"><span></span></button>
    `).join("")}</div>
  </section>`;
}

function goodsTile(item, context) {
  const { t, lang, url, members } = context;
  if (item.type === "gacha") {
    return `<a class="goods-tile goods-tile--gacha" href="${escape(url("gacha"))}" data-route>
      ${photo({ label: t("gacha") })}<span class="goods-copy"><strong>${t("gacha")}</strong></span></a>`;
  }
  const member = members.find(({ id }) => id === item.cast);
  const name = member ? personName(member, lang) : "";
  const title = item.title[lang] ?? item.title.en;
  return `<a href="${escape(member ? url("detail", { cast: member.id }) : url("goods"))}" data-route class="goods-tile">
    ${photo({ src: item.image, label: t("photo"), alt: title })}
    <span class="goods-copy"><strong>${escape(title)}</strong><span>${escape(name)}${member ? shopBracket(member, context) : ""}</span></span>
  </a>`;
}

function goodsStrip(context) {
  return `<section class="feed-strip goods-section">
    <div class="feed-strip-title"><h2>${context.t("newGoods")}</h2><a href="${escape(context.url("goods"))}" data-route>${context.t("goods")} ›</a></div>
    <div class="goods-strip">${context.feed.goods.map((item) => goodsTile(item, context)).join("")}</div>
  </section>`;
}

function filterControls(context, dates, selectedDay) {
  const { t, day, lang, area, query, ui, url } = context;
  const shopRegion = area === "all" ? defaultRegion : area;
  return `<div class="filter-controls">
    <div class="filter-top">
      <label class="feed-date">${icon("calendar")}<span class="sr-only">${t("date")}</span>
        <select data-field="homeDate">${dates.map(({ date }) => {
          const label = dateLabel(date, lang, { weekday: "short", month: "numeric", day: "numeric" });
          return `<option value="${date}" ${selectedDay.date === date ? "selected" : ""}>
            ${day.date === date ? t("todayDate", { date: label }) : label}</option>`;
        }).join("")}</select>
      </label>
      <button class="filter-toggle" type="button" data-action="homeFilters" aria-controls="home-filters" aria-expanded="${ui.filtersOpen}">
        ${icon("filter")}${t("filter")}</button>
    </div>
    <form id="home-filters" data-form="homeFilters" ${ui.filtersOpen ? "" : "hidden"}>
      <label class="field">${t("searchCast")}<input type="search" name="query" maxlength="60" value="${escape(query)}"></label>
      <label class="field">${t("area")}<select name="area">
        ${["all", ...areas].map((item) => `<option value="${item}" ${item === area ? "selected" : ""}>${t(item === "all" ? "allAreas" : item)}</option>`).join("")}
      </select></label>
      <div class="button-row"><button class="button button--primary">${t("apply")}</button>
        <a class="button button--light" href="${escape(url("today", { date: selectedDay.date }))}" data-route data-stay="homeFilter">${t("clear")}</a>
      </div>
    </form>
    <div class="location-row">
      <button type="button" class="chip" data-action="locate" ${ui.locating ? "disabled" : ""}>${t(ui.locating ? "locating" : "nearby")}</button>
      <span class="location-area">${t("activeArea", { area: t(area === "all" ? "allAreas" : area) })}</span>
      <a class="back-link" href="${escape(url("shops", { region: shopRegion }))}" data-route>${t("nearbyShops", { area: t(shopRegion) })} ›</a>
    </div>
    ${ui.geoStatus ? `<p class="location-status" role="status">${t(ui.geoStatus, { area: t(area) })}</p>` : ""}
  </div>`;
}

function homeSlots(cards, context) {
  const { every, order } = context.feed.slots;
  if (!Number.isSafeInteger(every) || every < 1) return cards.join("");
  const insert = {
    shops: () => featuredShopSection(context.shops, context),
    shorts: () => clipStrip(context),
    /* v56: the "new goods" strip is no longer inserted on the home feed
       (goods is undecided; the goods page itself stays reachable by URL). */
    recruitment: () => promo("recruitment", context, "promo--slot"),
    partner: () => promo("partner", context, "promo--slot"),
  };
  const slotMarkup = (slot, position) => {
    const content = Object.hasOwn(insert, slot) ? insert[slot]() : "";
    return content ? `<li class="feed-slot feed-slot--${slot}" data-after="${position}">${content}</li>` : "";
  };
  const grid = cards.map((card, index) => {
    const position = index + 1;
    const slot = position % every === 0 ? order[position / every - 1] : null;
    return card + (slot ? slotMarkup(slot, position) : "");
  }).join("");
  const shopPosition = (order.indexOf("shops") + 1) * every;
  return grid + (shopPosition > cards.length ? slotMarkup("shops", cards.length) : "");
}

export function homeCards(context, selectedDay) {
  const { t, members, feed, day, area, query, filter, url, ui, lang } = context;
  const queryText = query.trim().toLocaleLowerCase(lang);
  const goodsCast = new Set(feed.goods.map((item) => item.cast));
  const eligible = members.map((member) => ({ member, shift: shiftForDate(member, selectedDay) }))
    .filter(({ member, shift }) => shift && (area === "all" || member.area === area)
      && (!queryText || Object.values(member.name).some((name) => name.toLocaleLowerCase(lang).includes(queryText))));

  const match = {
    available: ({ shift }) => selectedDay.date === day.date && shiftStatus(shift, day.time).key === "available",
    new: ({ member }) => member.isNew,
    shooting: ({ member }) => member.features?.shooting,
    goods: ({ member }) => goodsCast.has(member.id),
  };
  const ordered = spreadByShop(eligible, context);
  const filtered = filter ? ordered.filter(match[filter]) : ordered;
  const cards = filtered.map(({ member, shift }) => castCard(member, shift, { ...context, selectedDay }));
  /* v35: the home cast list also starts out limited (15) with a "show
     more" button, so the sections below stay reachable. */
  const homeInitial = 15;
  const homeLimit = ui.castLimits?.home ?? homeInitial;
  const shownCards = cards.slice(0, homeLimit);
  const moreButton = cards.length > shownCards.length
    ? `<div class="cast-more"><button type="button" class="button button--light cast-more-button"
        data-action="castMore" data-key="home" data-initial="${homeInitial}" data-chunk="${homeInitial}">
        ${t("showMoreCount", { count: cards.length - shownCards.length })}</button></div>` : "";
  const count = `<strong class="directory-count">${t("count", { count: cards.length })}</strong>`;
  const chips = `<div class="filter-chips" aria-label="${t("filter")}">
    <a class="chip chip--outline" href="${escape(url("roster"))}" data-route>${t("rosterTab")} <strong>${members.length}</strong></a>
    ${filterKeys.map((key) => `<a class="chip chip--outline" href="${escape(url("today", {
      date: selectedDay.date, area, query, filter: filter === key ? "" : key,
    }))}" data-route data-stay="homeChip" data-filter="${key}" ${filter === key ? 'aria-current="true"' : ""}>
      ${t(`${key}Filter`)} <strong>${eligible.filter(match[key]).length}</strong></a>`).join("")}
  </div>`;
  return `${chips}<div class="feed-heading">
    <h2 id="schedule-heading" tabindex="-1">${t(selectedDay.date === day.date ? "todayTitle" : "schedule")} ${count}</h2>
    <button class="view-toggle" type="button" data-action="homeLayout" aria-pressed="${ui.singleColumn}"
      aria-label="${t(ui.singleColumn ? "gridView" : "listView")}">${icon(ui.singleColumn ? "grid" : "list")}</button>
  </div>
  ${cards.length ? `<ul class="cast-grid ${ui.singleColumn ? "cast-grid--single" : ""}">${homeSlots(shownCards, context)}</ul>${moreButton}`
    : `<p class="empty-state">${t(filter || query || area !== "all" ? "noMatches" : "emptyToday")}</p>
      ${featuredShopSection(context.shops, context)}`}`;
}

export function homeDate(context) {
  const dates = nextDates(context.day);
  return { dates, selectedDay: dates.find(({ date }) => date === context.date) ?? dates[0] };
}

/* v64: the home page leads with a portal-style search hero — prefecture,
   genre and keyword in one form — followed by browse tiles for the
   prefectures and genres that actually have shops. Every option and
   count comes from shops.json; nothing is listed that has no shop. */
function shopPrefectures(context) {
  const live = new Set(context.shops.map((shop) => shop.prefecture));
  return context.regionGroups.flatMap((group) => group.prefectures).filter(({ id }) => live.has(id));
}

function shopGenreList(shops) {
  const bySlug = new Map();
  for (const shop of shops) {
    const slug = genreSlugOf(shop);
    if (slug && !bySlug.has(slug)) bySlug.set(slug, shop.genre);
  }
  return [...bySlug.entries()].map(([slug, labels]) => ({ slug, labels }));
}

/* v66: the hero gains a photo strip assembled from real data only —
   shop photos first (in recommended order), then the first photo of
   each cast member belonging to those shops. Decorative: no links. */
function heroStripPhotos(context) {
  const picks = [];
  const seen = new Set();
  const push = (path) => {
    if (path && !seen.has(path) && picks.length < 12) { seen.add(path); picks.push(path); }
  };
  const ordered = prioritizeShops(context.shops);
  for (const shop of ordered) {
    const source = shop.photos.find(photoSource);
    if (source) push(photoSource(source));
  }
  const byId = new Map((context.members ?? []).map((member) => [member.id, member]));
  for (const shop of ordered) {
    for (const id of shop.cast ?? []) {
      const first = byId.get(id)?.media?.photos?.[0];
      if (first) push(photoThumbSource(first) ?? photoSource(first));
    }
  }
  return picks;
}

function heroStrip(context) {
  const picks = heroStripPhotos(context);
  if (!picks.length) return "";
  return `<div class="search-hero-strip" aria-hidden="true">${picks.map((path) => `<img src="${escape(path)}" alt="" loading="lazy">`).join("")}</div>`;
}

/* v66: browse tiles get a media band — a representative photo when the
   data has one, otherwise a designed gradient band carrying the name
   in large type (same visual grammar as the no-photo shop cover). */
function tileMedia(path, label) {
  return `<span class="search-tile-media">${path
    ? `<img src="${escape(path)}" alt="" loading="lazy">`
    : `<span class="search-tile-cover">${escape(label)}</span>`}</span>`;
}

function searchHero(context) {
  const { t, lang, url, shops, ui, preferredRegion } = context;
  const prefectures = shopPrefectures(context);
  const genres = shopGenreList(shops);
  const inPrefecture = (id) => shops.filter((shop) => shop.prefecture === id).length;
  const inGenre = (slug) => shops.filter((shop) => genreSlugOf(shop) === slug).length;
  /* v66: representative photos for the browse tiles — a shop photo from
     the prefecture / genre first, then a cast photo from the area. */
  const prefecturePhoto = (id) => {
    const shop = prioritizeShops(shops.filter((item) => item.prefecture === id))
      .find((item) => item.photos.find(photoSource));
    if (shop) return photoSource(shop.photos.find(photoSource));
    const member = (context.members ?? []).find((item) => item.area === id && item.media?.photos?.[0]);
    return member ? (photoThumbSource(member.media.photos[0]) ?? photoSource(member.media.photos[0])) : null;
  };
  const genrePhoto = (slug) => {
    const shop = prioritizeShops(shops.filter((item) => genreSlugOf(item) === slug))
      .find((item) => item.photos.find(photoSource));
    return shop ? photoSource(shop.photos.find(photoSource)) : null;
  };
  /* v65: the hero's area select starts from the saved preferred region
     (the geolocation result, a manual pick, or the default region). */
  const initialRegion = prefectures.some(({ id }) => id === preferredRegion) ? preferredRegion : "";
  return `<section class="search-hero">
    <div class="container search-hero-inner">
      <h2 class="search-hero-title">${t("searchHeroTitle")}</h2>
      <p class="search-hero-copy">${t("searchHeroCopy")}</p>
      <form class="search-hero-form" data-form="shopSearch" role="search" aria-label="${t("shopSearch")}">
        <fieldset class="hero-chip-group">
          <legend>${t("area")}</legend>
          <div class="chip-row">
            <label class="chip-radio"><input type="radio" name="region" value="" ${initialRegion ? "" : "checked"}><span class="chip">${t("allAreas")}</span></label>
            ${prefectures.map((item) => `<label class="chip-radio"><input type="radio" name="region" value="${item.id}" ${item.id === initialRegion ? "checked" : ""}><span class="chip">${escape(localLabel(item.name, lang))}</span></label>`).join("")}
          </div>
        </fieldset>
        <div class="hero-area-more">
          ${areaPickerToggle(context, "hero")}
          ${areaPicker(context, { key: "hero", current: initialRegion, hrefFor: (id) => url("shops", { region: id }) })}
        </div>
        <fieldset class="hero-chip-group">
          <legend>${t("genre")}</legend>
          <div class="chip-row">
            <label class="chip-radio"><input type="radio" name="genre" value="" checked><span class="chip">${t("allGenres")}</span></label>
            ${genres.map(({ slug, labels }) => `<label class="chip-radio"><input type="radio" name="genre" value="${slug}"><span class="chip chip--explained"><span class="chip-main">${escape(genreDisplayName(slug, labels, lang))}</span>${genreTagline(slug, lang) ? `<span class="chip-sub">${escape(genreTagline(slug, lang))}</span>` : ""}</span></label>`).join("")}
          </div>
        </fieldset>
        <div class="search-hero-keyrow">
          <label class="field search-hero-keyword">${t("shopKeyword")}<input type="search" name="keyword" maxlength="60" placeholder="${escape(t("shopKeywordPlaceholder"))}"></label>
          <button class="button button--primary search-hero-button" type="submit">${t("searchShops")}</button>
        </div>
      </form>
      <p class="search-hero-castrow"><a class="search-hero-cast" href="${escape(url("roster"))}" data-route>${t("searchByCast")} ›</a>
        <a class="search-hero-guide" href="${escape(url("guide"))}" data-route>${t("firstTimeCta")} ›</a></p>
      <div class="search-hero-locate">
        <button type="button" class="chip" data-action="locate" ${ui.locating ? "disabled" : ""}>${t(ui.locating ? "locating" : "nearby")}</button>
        ${ui.geoStatus === "nearbyResult" && ui.geoArea ? `<span class="search-hero-current">${t("currentLocation", { area: t(ui.geoArea) })}</span>` : ""}
        <p class="search-hero-privacy">${t("geoPrivacy")}</p>
      </div>
      ${ui.geoStatus === "nearbyFallback" ? `<p class="location-status search-hero-status" role="status">${t("geoFailed")}</p>` : ""}
      ${heroStrip(context)}
      <div class="search-browse">
        <div class="search-browse-block">
          <h3>${t("searchByArea")}</h3>
          <div class="search-tiles">${prefectures.map((item) => `<a class="search-tile" href="${escape(url("shops", { region: item.id }))}" data-route>
            ${tileMedia(prefecturePhoto(item.id), localLabel(item.name, lang))}
            <span class="search-tile-body"><strong>${escape(localLabel(item.name, lang))}</strong><span>${t("shopCount", { count: inPrefecture(item.id) })}</span></span></a>`).join("")}</div>
        </div>
        <div class="search-browse-block">
          <h3>${t("searchByGenre")}</h3>
          <div class="search-tiles">${genres.map(({ slug, labels }) => `<a class="search-tile" href="${escape(url("shops", { genre: slug }))}" data-route>
            ${tileMedia(genrePhoto(slug), localLabel(labels, lang))}
            <span class="search-tile-body"><strong>${escape(genreDisplayName(slug, labels, lang))}</strong><span>${t("shopCount", { count: inGenre(slug) })}</span>${genreTagline(slug, lang) ? `<span class="search-tile-tagline">${escape(genreTagline(slug, lang))}</span>` : ""}</span></a>`).join("")}</div></div>
        </div>
      </div>
    </div>
  </section>`;
}

function home(context) {
  const { dates, selectedDay } = homeDate(context);
  return `<main id="main" class="home-page"><h1 id="page-title" class="sr-only" tabindex="-1">${context.t("feed")}</h1>
    ${searchHero(context)}
    ${clipWall(context)}
    <div class="container feed-container">
      ${breadcrumbs(context, [[null, context.t("home")]])}
      ${carousel(context)}
      ${filterControls(context, dates, selectedDay)}
      <div id="home-list">${homeCards(context, selectedDay)}</div>
      <p class="time-note">${context.t("listedTimeZone")}</p>
      ${faq(context)}
      <a class="back-link columns-home-link" href="${escape(context.url("columns"))}" data-route>${context.t("columns")} ›</a>
    </div>
  </main>`;
}

function secondary(context) {
  const { t, feed, view } = context;
  if (view === "recruitment" || view === "partner") {
    return `<main id="main" class="container content-page narrow-page">
      ${breadcrumbs(context, [homeSegment(context), [null, t(view)]])}
      ${pageTitle(t(view))}<div class="panel"><p>${t(bannerTypes[view][1])}</p></div></main>`;
  }
  if (view === "goods") {
    return `<main id="main" class="container content-page feed-container">${breadcrumbs(context, [homeSegment(context), [null, t("goods")]])}${pageTitle(t("goods"))}
      <div class="goods-grid">${feed.goods.map((item) => goodsTile(item, context)).join("")}</div></main>`;
  }
  if (view === "ranking") {
    return rankingPage(context);
  }
  return diaryPage(context);
}

export function feedPage(context) {
  return context.view === "today" ? home(context) : secondary(context);
}
