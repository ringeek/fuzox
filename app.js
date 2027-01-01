import { accountAction, accountPage, mountAuthGate } from "./account.js";
import { aiReply, aiTranslate, isAiEnabled, aiStatusText, aiConfig, AI_ENDPOINTS } from "./ai.js";
import { chatAction, chatSubmit, markThreadRead } from "./chat.js";
import { contactPage } from "./contact.js";
import { installMedia, mediaAction } from "./clips.js";
import { columnsPage } from "./columns.js";
import { diaryAction, diaryPostPage } from "./diary.js";
import { assetURL, breadcrumbs, buttonLink, escape, homeSegment, icon, pageTitle } from "./components.js";
import { areas, footer, legalPages, rosterPage } from "./directory.js";
import { flowAction, flowChange, flowPage, flowSubmit } from "./flows.js";
import { courseAction } from "./course-gacha.js";
import { cancelDraw } from "./gacha.js";
import { feedPage, feedViews, filterKeys, homeCards, homeDate } from "./home.js";
import { guidePage } from "./guide.js";
import { messages } from "./i18n.js";
import { defaultRegion, nearestPrefecture } from "./location.js";
import { rankingPeriods } from "./ranking.js";
import { regionPage } from "./regions.js";
import { japanTime } from "./schedule.js";
import { publicIndexViews, updateSEO } from "./seo.js";
import { shopPage } from "./shops.js";
import { taxonomyPage } from "./taxonomy.js";
import { defaultWallet, readWallet, unreadCount, walletKey } from "./wallet.js";

const root = document.querySelector("#app");
const ageKey = "fuzox.age.v1";
const langKey = "fuzox.lang.v1";
const geoKey = "fuzox.geo.v1";
const flowViews = ["detail", "gacha", "booking", "points"];
const accountViews = ["account", "messages", "admin"];
const regionViews = ["regions", "region"];
const shopViews = ["shops", "shop"];
const columnViews = ["columns", "column"];
const diaryViews = ["diarypost"];
const taxonomyViews = ["genre", "category", "tag", "combo"];
const contactViews = ["contact"];
const guideViews = ["guide"];
const views = ["roster", ...feedViews, ...regionViews, ...shopViews, ...columnViews, ...diaryViews, ...flowViews, ...accountViews, ...taxonomyViews, ...contactViews, ...guideViews, ...legalPages];
let storageUnavailable = false;

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    storageUnavailable = true;
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    storageUnavailable = true;
    return false;
  }
}

/* v68: on a first visit (no lang parameter, nothing saved) the
   initial language follows the browser's own language preferences —
   the first of en/ja/zh/th/ko the browser lists. The detected value
   is only a default: it is never written to storage, and a saved
   choice always wins over it (see readRoute's order below). */
function browserLanguage() {
  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const item of candidates) {
    const primary = String(item ?? "").toLowerCase().split("-")[0];
    if (["en", "ja", "zh", "th", "ko"].includes(primary)) return primary;
  }
  return null;
}

function readRoute() {
  const params = new URLSearchParams(location.search);
  const view = params.get("view");
  const area = params.get("area");
  const cast = params.get("cast");
  const date = params.get("date");
  const region = params.get("region");
  const shop = params.get("shop");
  const column = params.get("column");
  const post = params.get("post");
  const tab = params.get("tab");
  const district = params.get("district");
  const genre = params.get("genre");
  const cat = params.get("cat");
  const tag = params.get("tag");
  const filter = params.get("filter");
  const period = params.get("period");
  const preferred = params.get("lang") ?? read(langKey) ?? browserLanguage();
  const currentView = views.includes(view) ? view : "today";
  const areaUnset = currentView === "today" ? preferredRegion : "all";
  return {
    view: currentView,
    area: area === "all" || areas.includes(area) ? area : areaUnset,
    cast: /^FX-\d{3}$/.test(cast ?? "") ? cast : null,
    date: /^\d{4}-\d{2}-\d{2}$/.test(date ?? "") ? date : null,
    region: /^[a-z-]{1,40}$/.test(region ?? "") ? region : null,
    shop: /^[a-z]+-[a-z0-9-]{1,40}$/.test(shop ?? "") ? shop : null,
    column: /^[a-z0-9-]{1,80}$/.test(column ?? "") ? column : null,
    post: /^D-\d{3}$/.test(post ?? "") ? post : null,
    tab: /^[a-z]{1,20}$/.test(tab ?? "") ? tab : null,
    district: /^[a-z-]{1,40}$/.test(district ?? "") ? district : null,
    genre: /^[a-z0-9-]{1,60}$/.test(genre ?? "") ? genre : null,
    cat: /^[a-z0-9-]{1,80}$/.test(cat ?? "") ? cat : null,
    tag: tag && tag.length <= 30 && !/[<>"&]/.test(tag) ? tag : null,
    period: rankingPeriods.includes(period) ? period : "today",
    target: params.get("target") === "shops" ? "shops" : "cast",
    query: (params.get("q") ?? "").slice(0, 60),
    filter: filterKeys.includes(filter) ? filter : "",
    /* v64: shop search conditions (shops view only; strict allow-lists). */
    price: ["u12000", "to16000", "o16000"].includes(params.get("price")) ? params.get("price") : "",
    sort: ["rating", "reviews", "name"].includes(params.get("sort")) ? params.get("sort") : "",
    /* v67: "right now" state toggles (shops view only; "1" or nothing). */
    avail: params.get("avail") === "1" ? "1" : "",
    duty: params.get("duty") === "1" ? "1" : "",
    /* v70: verified international-guest filter (shops view only). */
    intl: params.get("intl") === "1" ? "1" : "",
    lang: ["en", "ja", "zh", "th", "ko"].includes(preferred) ? preferred : "en",
  };
}

const savedRegion = read(geoKey);
let preferredRegion = areas.includes(savedRegion) ? savedRegion : defaultRegion;
let route = readRoute();
let diaryAutoPending = route.view === "diary";
let stage = read(ageKey) === "confirmed" ? "admitted" : "gate";
let wallet = readWallet(read(walletKey));
let memoryWallet = false;
let data = null;
let loadError = false;
let loading = false;
let lastHomeList = "";
const ui = { booking: null, slide: 0, drawing: false, drawBatch: null, lastDraw: false, drawError: "",
  collectionOrder: "new", pointMethod: "", notice: "", filtersOpen: false,
  singleColumn: false, locating: false, geoStatus: "", geoArea: "", castSort: "default", castLimits: {}, availFilter: {}, shopFiltersOpen: false, areaPickerOpen: "", cg: null,
  ai: null };

function url(view, { area, cast, date, region, shop, column, post, tab, district, query, filter, period, target, genre, cat, tag, price, sort, avail, duty, intl, lang = route.lang } = {}) {
  const params = new URLSearchParams({ lang });
  if (view !== "today") params.set("view", view);
  if (area && (area !== "all" || view === "today")) params.set("area", area);
  if (cast) params.set("cast", cast);
  if (date) params.set("date", date);
  if (region) params.set("region", region);
  if (shop) params.set("shop", shop);
  if (column) params.set("column", column);
  if (post) params.set("post", post);
  if ((view === "shop" || view === "account") && tab && tab !== "top") params.set("tab", tab);
  if (district) params.set("district", district);
  if (genre) params.set("genre", genre);
  if (cat) params.set("cat", cat);
  if (tag) params.set("tag", tag);
  if (query) params.set("q", query);
  if (filter) params.set("filter", filter);
  if (view === "ranking" && period) params.set("period", period);
  if (view === "ranking" && target) params.set("target", target);
  if (view === "shops" && price) params.set("price", price);
  if (view === "shops" && sort) params.set("sort", sort);
  if (view === "shops" && avail) params.set("avail", avail);
  if (view === "shops" && duty) params.set("duty", duty);
  if (view === "shops" && intl) params.set("intl", intl);
  return `${assetURL("")}?${params}`;
}

function locate() {
  if (!data || ui.locating) return;
  ui.locating = true;
  ui.geoStatus = "";
  render('[data-action="locate"]');
  /* v30: coordinates are lazy data; load them before resolving the area. */
  if (!loadedSets.has("coordinates")) {
    ensureData(["prefecture-coordinates"]).then((ok) => {
      ui.locating = false;
      if (ok) locate();
      else {
        ui.geoStatus = "nearbyFallback";
        render('[data-action="locate"]');
      }
    });
    return;
  }
  const finish = (detected) => {
    const supported = areas.includes(detected) && data.members.some((member) => member.area === detected)
      && data.shops.some((shop) => shop.prefecture === detected);
    preferredRegion = supported ? detected : defaultRegion;
    write(geoKey, preferredRegion);
    ui.locating = false;
    /* v65: remember the freshly detected area so the search hero can
       label it as the current location (cleared on fallback). */
    ui.geoArea = supported ? detected : "";
    ui.geoStatus = supported ? "nearbyResult" : "nearbyFallback";
    if (route.view === "today") go(url("today", { ...route, area: preferredRegion }), '[data-action="locate"]');
  };
  if (!navigator.geolocation) {
    finish(null);
    return;
  }
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => finish(nearestPrefecture(coords, data.coordinates)),
    () => finish(null),
    { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
  );
}

function context() {
  const copy = messages[route.lang];
  const t = (key, values = {}) => (copy[key] ?? messages.en[key] ?? key)
    .replace(/\{(\w+)\}/g, (part, name) => values[name] ?? part);
  return {
    ...route, ...data, copy, t, url, loadError, wallet, ui, preferredRegion,
    member: data?.members?.find(({ id }) => id === route.cast),
    day: japanTime(),
    render, go, transact,
  };
}

function go(address, focus = "#page-title") {
  failedNeeds.clear();
  lazyError = false;
  cancelDraw(ui);
  ui.cg = null;
  const scroll = window.scrollY;
  const strip = root.querySelector(".filter-chips, .area-filters")?.scrollLeft;
  if (address !== location.pathname + location.search) history.pushState(null, "", address);
  const previous = route;
  route = readRoute();
  if (route.view === "diary" && previous.view !== "diary") diaryAutoPending = true;
  if (route.view !== "diary") diaryAutoPending = false;
  if (route.lang !== previous.lang) write(langKey, route.lang);
  if (route.view !== "gacha") ui.lastDraw = false;
  if (route.view !== previous.view || route.cast !== previous.cast) {
    ui.slide = 0;
    ui.notice = "";
    if (route.view === "booking" && previous.view !== "booking") ui.booking = null;
    if (route.view === "points" && previous.view !== "points") ui.pointMethod = "";
    if (route.view !== "messages" || route.cast !== previous.cast) ui.ai = null;
  }
  render(focus);
  const currentStrip = root.querySelector(".filter-chips, .area-filters");
  if (previous.view === route.view && strip && currentStrip) currentStrip.scrollLeft = strip;
  window.scrollTo(0, focus === "#page-title" ? 0 : scroll);
  markCurrentThread();
}

async function transact(update) {
  const apply = () => {
    const current = memoryWallet ? wallet : readWallet(read(walletKey));
    const next = structuredClone(current);
    const result = update(next);
    if (result === false) {
      wallet = current;
      return false;
    }
    wallet = next;
    memoryWallet = !write(walletKey, JSON.stringify(next));
    return result;
  };
  return navigator.locks ? navigator.locks.request(walletKey, apply) : apply();
}

function languageLinks({ t, lang, view, ...params }) {
  return `<nav class="language" aria-label="${t("language")}">
    ${[["en", "EN", "english"], ["ja", "JP", "japanese"], ["zh", "中文", "chinese"], ["th", "ไทย", "thai"], ["ko", "한국어", "korean"]].map(([code, label, descriptionKey]) => `<a
      href="${escape(url(view, { ...params, lang: code }))}" data-route data-lang="${code}" lang="${code}"
      aria-label="${t(descriptionKey)}" ${lang === code ? 'aria-current="true"' : ""}>${label}</a>`).join("")}
  </nav>`;
}

function header(context) {
  const { t, lang } = context;
  const wordmark = 'FU<span>ZOX</span>';
  return `<header class="site-header"><div class="container header-inner">
    ${stage === "admitted"
      ? `<a href="${escape(url("today"))}" class="wordmark" aria-label="FUZOX" data-route>${wordmark}</a>`
      : `<span class="wordmark">${wordmark}</span>`}
    <div class="header-actions">
      ${stage === "admitted" ? `
        ${lang === "ja" ? `<a class="recruit-link" href="${escape(url("recruitment"))}" data-route>${t("recruit")}</a>` : ""}
        <a class="point-link" href="${escape(url("points"))}" data-route aria-label="${t("pointsLabel")}, ${t("points", { count: wallet.points })}">
          <span class="point-icon" aria-hidden="true">P</span><span>${wallet.points}</span><span class="point-add" aria-hidden="true">+</span>
        </a>
        <details class="header-menu">
          <summary aria-label="${t("menu")}">${icon("menu")}</summary>
          <div class="menu-panel">
            ${languageLinks(context)}
            ${[["regions", "browseRegions"], ["shops", "shops"], ["roster", "rosterTab"], ["gacha", "gacha"], ["columns", "columns"],
              ["recruitment", "recruit"], ["partner", "partner"], ["contact", "contactTitle"]].filter(([target]) => lang === "ja" || target !== "recruitment").map(([target, label]) =>
                `<a href="${escape(url(target))}" data-route>${t(label)}</a>`).join("")}
          </div>
        </details>
      ` : languageLinks(context)}
    </div>
  </div></header>`;
}

function gate({ t }) {
  const denied = stage === "denied";
  return `<main id="main" class="gate"><section class="gate-card" aria-labelledby="page-title">
    <div class="age-mark" aria-hidden="true">18<span>+</span></div>
    <h1 id="page-title" tabindex="-1">${t(denied ? "gateDeniedTitle" : "gateTitle")}</h1>
    ${denied ? `<p class="gate-rule">${t("gateDeniedBody")}</p>
      <button class="button button--dark" data-action="gateBack">${t("gateBack")}</button>`
      : `<p class="gate-intro">${t("gateIntro")}</p><p class="gate-rule">${t("gateRule")}</p>
      <button class="button button--primary" data-action="gateAccept">${t("gateAccept")}</button>
      <button class="button button--dark" data-action="gateReject">${t("gateReject")}</button>`}
  </section></main>`;
}

function mobileNav({ t, view, wallet }) {
  const unread = unreadCount(wallet);
  const links = [
    ["diary", "diary", "diary", ["diary"]],
    ["ranking", "ranking", "ranking", ["ranking"]],
    ["gacha", "gacha", "gacha", ["gacha"]],
    ["today", "meet", "cast", ["today", "roster", "detail", "booking", "regions", "region"]],
    ["messages", "messages", "message", ["messages"]],
    ["account", "account", "account", ["account", "points"]],
  ];
  return `<nav class="mobile-nav" aria-label="${t("mainNav")}">
    <div class="bottom-nav-inner">
    ${links.map(([target, label, symbol, active]) => `<a href="${escape(url(target))}" data-route
      ${target === "today" ? 'class="meet-nav"' : ""} ${active.includes(view) ? 'aria-current="page"' : ""}>
      <span class="nav-icon">${icon(symbol)}
        ${target === "messages" && unread ? `<span class="unread-badge" aria-label="${t("unread", { count: unread })}">${unread > 99 ? "99+" : unread}</span>` : ""}
      </span><span>${t(label)}</span></a>`).join("")}
    </div>
  </nav>`;
}

function innerPage(context) {
  const { t, copy, view, loadError } = context;
  if (legalPages.includes(view)) {
    return `<main id="main" class="container content-page">
      ${breadcrumbs(context, [homeSegment(context), [null, t(view)]])}
      ${pageTitle(t(view))}<p class="legal-text">${escape(copy.legalPages[view])}</p>
      ${buttonLink(url("today"), t("backToToday"), "dark")}
    </main>`;
  }
  if (!data || !needsMet()) {
    const failed = loadError || lazyError;
    return `<main id="main" class="container content-page"><div class="empty-state" role="status">
      <p id="page-title" tabindex="-1">${t(failed ? "loadError" : "loading")}</p>
      ${failed ? `<button type="button" class="button button--dark" data-action="retry">${t("retry")}</button>` : ""}
    </div></main>`;
  }
  /* v16: Cast Jobs (recruitment) is Japanese-only; other locales fall back
     to the feed. v73: this fallback sits below the data guard — it renders
     the home feed, which needs the core tier (regionGroups etc.); running
     it before the guard crashed a cold direct load with a white screen. */
  if (view === "recruitment" && context.lang !== "ja") return feedPage({ ...context, view: "today" });
  if (view === "roster") return rosterPage(context);
  if (guideViews.includes(view)) return guidePage(context);
  if (taxonomyViews.includes(view)) return taxonomyPage(context);
  if (view === "contact") return contactPage(context);
  if (view === "diarypost") return diaryPostPage(context);
  if (feedViews.includes(view)) return feedPage(context);
  if (regionViews.includes(view)) return regionPage(context);
  if (shopViews.includes(view)) return shopPage(context);
  if (columnViews.includes(view)) return columnsPage(context);
  return flowViews.includes(view) ? flowPage(context) : accountPage(context);
}

function render(focus) {
  const current = context();
  if (stage === "admitted" && data && !needsMet()) ensureCurrent();
  document.documentElement.lang = current.lang;
  document.body.className = stage === "admitted" ? "is-admitted" : "is-gate";
  root.innerHTML = `<a class="skip-link" href="#main">${current.t("skip")}</a>${header(current)}
    ${stage === "admitted"
      ? `${innerPage(current)}
        ${storageUnavailable ? `<p class="container storage-notice">${current.t("storageNotice")}</p>` : ""}
        ${footer(current)}${mobileNav(current)}`
      : gate(current)}`;
  document.body.classList.toggle("has-cta", Boolean(root.querySelector(".fixed-cta")));
  updateSEO(current, root);
  lastHomeList = coreState === "done" && current.view === "today" ? homeCards(current, homeDate(current).selectedDay) : "";
  installMedia(root);
  if (diaryAutoPending && stage === "admitted" && current.view === "diary") {
    const opener = root.querySelector('[data-action="diaryViewerOpen"]');
    if (opener) {
      diaryAutoPending = false;
      diaryAction("diaryViewerOpen", opener, current);
    }
  }
  /* v49: wire the inline sign-in flow when the account gate is shown. */
  if (stage === "admitted" && current.view === "account") mountAuthGate(current);
  const chat = root.querySelector(".chat-log");
  if (chat) chat.scrollTop = chat.scrollHeight;
  /* v48: bring the active shop tab into view inside its scrollable tab bar. */
  const activeShopTab = root.querySelector('.shop-tabs a[aria-current="page"]');
  if (activeShopTab) {
    const nav = activeShopTab.closest(".shop-tabs");
    const navRect = nav.getBoundingClientRect();
    const tabRect = activeShopTab.getBoundingClientRect();
    nav.scrollLeft += tabRect.left - navRect.left - (nav.clientWidth - tabRect.width) / 2;
  }
  /* v79: the hero's chip groups are one-line horizontal scroll rows —
     bring the checked chip into view (same scrollLeft adjustment as
     the shop tabs above) so the current selection is always visible. */
  for (const row of root.querySelectorAll(".search-hero .chip-row--scroll")) {
    const checked = row.querySelector(".chip-radio input:checked + .chip");
    if (!checked) continue;
    const rowRect = row.getBoundingClientRect();
    const chipRect = checked.getBoundingClientRect();
    row.scrollLeft += chipRect.left - rowRect.left - (row.clientWidth - chipRect.width) / 2;
  }
  if (focus) root.querySelector(focus)?.focus({ preventScroll: true });
}

/* v30: data loads in two tiers. The core tier (lite cast, feed, prefectures,
   curations, shops, cast-stats) is what the top page and most views need and
   is fetched up front (index.html starts these fetches before app.js runs).
   Heavy datasets (reviews, diary, columns, coordinates) and per-cast profile
   files load on demand when a view that needs them is opened. */
const dataKeys = { cast: "members", feed: "feed", prefectures: "regionGroups", curations: "curations",
  shops: "shops", "prefecture-coordinates": "coordinates", "cast-stats": "castStats",
  columns: "columns", diary: "diary", reviews: "reviews", "shop-content": "shopContent" };
const coreDataFiles = ["cast", "feed", "prefectures", "curations", "shops", "cast-stats"];
const loadedSets = new Set();
const loadedProfiles = new Set();
const failedNeeds = new Set();
const inflight = new Map();
let lazyError = false;
let coreState = "idle";

function fetchDataFile(name) {
  const key = dataKeys[name];
  if (loadedSets.has(key)) return Promise.resolve(data[key]);
  if (inflight.has(name)) return inflight.get(name);
  const boot = window.__fuzoxBoot?.[name];
  const attempt = boot ?? fetch(assetURL(`data/${name}.json`)).then((response) => {
    if (!response.ok) throw new Error(`Unavailable data: ${name}`);
    return response.json();
  });
  const promise = attempt
    .catch(() => fetch(assetURL(`data/${name}.json`)).then((response) => {
      if (!response.ok) throw new Error(`Unavailable data: ${name}`);
      return response.json();
    }))
    .then((json) => {
      if (!data) data = {};
      data[key] = json;
      loadedSets.add(key);
      return json;
    })
    .finally(() => inflight.delete(name));
  inflight.set(name, promise);
  return promise;
}

function ensureData(names) {
  const missing = names.filter((name) => !loadedSets.has(dataKeys[name]) && !failedNeeds.has(name));
  if (!missing.length) return Promise.resolve(names.every((name) => loadedSets.has(dataKeys[name])));
  return Promise.all(missing.map((name) => fetchDataFile(name).catch(() => { failedNeeds.add(name); })))
    .then(() => names.every((name) => loadedSets.has(dataKeys[name])));
}

function ensureProfile(id) {
  if (loadedProfiles.has(id)) return Promise.resolve(true);
  const tag = `profile:${id}`;
  if (inflight.has(tag)) return inflight.get(tag);
  const promise = fetch(assetURL(`data/profiles/${id}.json`))
    .then((response) => (response.ok ? response.json() : {}))
    .catch(() => ({}))
    .then((json) => {
      const member = data?.members?.find(({ id: memberId }) => memberId === id);
      if (member) Object.assign(member, json);
      loadedProfiles.add(id);
      return true;
    })
    .finally(() => inflight.delete(tag));
  inflight.set(tag, promise);
  return promise;
}

function viewDataNeeds(view = route.view) {
  const needs = [];
  if (view === "shop" || view === "detail") needs.push("reviews", "diary");
  /* v69: listing pages show the latest diary date in their summary
     block, so they join the diary lazy tier (core tier unchanged). */
  if (["region", "genre", "category", "combo"].includes(view)) needs.push("diary");
  if (view === "shop") needs.push("shop-content");
  if (view === "diary" || view === "diarypost") needs.push("diary");
  if (view === "columns" || view === "column") needs.push("columns");
  return needs;
}

function needsMet() {
  if (!data) return false;
  if (!viewDataNeeds().every((name) => loadedSets.has(dataKeys[name]))) return false;
  if (route.view === "detail" && route.cast && !loadedProfiles.has(route.cast)) return false;
  return true;
}

let ensuring = false;
function ensureCurrent() {
  if (ensuring || !data) return;
  const jobs = viewDataNeeds()
    .filter((name) => !loadedSets.has(dataKeys[name]) && !failedNeeds.has(name))
    .map((name) => fetchDataFile(name).catch(() => { failedNeeds.add(name); }));
  if (route.view === "detail" && route.cast && !loadedProfiles.has(route.cast)) jobs.push(ensureProfile(route.cast));
  if (!jobs.length) return;
  ensuring = true;
  Promise.all(jobs).then(() => {
    ensuring = false;
    lazyError = !needsMet();
    if (stage === "admitted") render();
  });
}

async function loadData(focus = false) {
  if (coreState === "loading" || coreState === "done") return;
  coreState = "loading";
  loading = true;
  loadError = false;
  try {
    await Promise.all(coreDataFiles.map((name) => fetchDataFile(name)));
    coreState = "done";
  } catch {
    coreState = "idle";
    loadError = true;
  } finally {
    loading = false;
  }
  if (stage === "admitted") render(focus ? "#page-title" : undefined);
  else updateSEO(context(), root);
  markCurrentThread();
}

function markCurrentThread() {
  if (stage === "admitted" && route.view === "messages" && route.cast) markThreadRead(context());
}

root.addEventListener("click", (event) => {
  const shopLink = event.target.closest("[data-shop-link]");
  if (shopLink && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    go(url("shop", { shop: shopLink.dataset.shopLink }), "#page-title");
    return;
  }
  /* v36: genre labels rendered as spans inside card anchors (where a
     nested <a> would be invalid) jump to the genre listing page. */
  const genreLink = event.target.closest("[data-genre-link]");
  if (genreLink && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    event.stopPropagation();
    go(url("genre", { genre: genreLink.dataset.genreLink }), "#page-title");
    return;
  }
  /* v52: the Available pill inside a shop's today's-shift card sits inside
     the detail anchor; its tap toggles the section's Available now filter
     instead of navigating. */
  const availPill = event.target.closest("[data-avail-toggle]");
  if (availPill && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    event.stopPropagation();
    const shopId = availPill.dataset.availToggle;
    ui.availFilter[shopId] = !ui.availFilter[shopId];
    render(`[data-action="availToggle"][data-shop="${shopId}"]`);
    return;
  }
  const link = event.target.closest("a[data-route]");
  if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
    event.preventDefault();
    const focus = link.dataset.lang ? (stage === "admitted" ? ".header-menu summary" : `[data-lang="${link.dataset.lang}"]`)
      : link.dataset.stay === "homeChip" ? `[data-filter="${link.dataset.filter}"]`
      : link.dataset.stay === "homeFilter" ? ".filter-toggle"
      : link.dataset.stay === "ranking" ? '.ranking-tabs a[aria-current="page"]'
      : link.dataset.stay === "shopFilter" ? ".shop-conditions a, .shop-filter-groups [aria-current]"
      : link.closest(".area-filters") ? '.area-filters [aria-current="page"]' : "#page-title";
    go(link.getAttribute("href"), focus);
    return;
  }
  const control = event.target.closest("[data-action]");
  if (!control) return;
  const { action } = control.dataset;
  if (action === "gateAccept") {
    stage = "admitted";
    write(ageKey, "confirmed");
    const isPublic = publicIndexViews.includes(route.view) || ["region", "shop", "detail", "column", "genre", "category", "tag", "contact"].includes(route.view);
    if (!isPublic || (route.view === "today" && (route.date || route.filter || route.query || route.area !== preferredRegion))) {
      history.replaceState(null, "", url("today"));
      route = readRoute();
    }
    render("#page-title");
    loadData(true);
  } else if (action === "gateReject" || action === "gateBack") {
    stage = action === "gateReject" ? "denied" : "gate";
    render("#page-title");
  } else if (action === "retry") {
    failedNeeds.clear();
    lazyError = false;
    loadData(true);
    ensureCurrent();
  } else if (action === "locate") {
    locate();
  } else if (action === "editProfile" || action === "followToggle"
    || action === "authOpen" || action === "authLogout" || action === "authLinkToggle"
    || action === "authWhatsApp" || action === "alertToggle") {
    accountAction(action, control, context());
  } else if (action === "favoriteToggle") {
    const castId = control.dataset.cast;
    if (/^FX-\d{3}$/.test(castId ?? "")) {
      transact((state) => {
        state.favorites = state.favorites.includes(castId)
          ? state.favorites.filter((id) => id !== castId) : [...state.favorites, castId];
      }).then(() => render(`[data-action="favoriteToggle"][data-cast="${castId}"]`));
    }
  } else if (action === "shopKeepToggle") {
    /* v35: keep / unkeep a shop (My shops). Stored as wallet.shopFavorites. */
    const shopId = control.dataset.shop;
    if (/^[a-z]+-[a-z0-9-]{1,40}$/.test(shopId ?? "")) {
      transact((state) => {
        const kept = state.shopFavorites ?? [];
        state.shopFavorites = kept.includes(shopId)
          ? kept.filter((id) => id !== shopId) : [...kept, shopId];
      }).then(() => render(`[data-action="shopKeepToggle"][data-shop="${shopId}"]`));
    }
  } else if (action === "availToggle") {
    /* v52: Available now filter for a shop's today's-shift section. */
    const shopId = control.dataset.shop;
    if (shopId) {
      ui.availFilter[shopId] = !ui.availFilter[shopId];
      render(`[data-action="availToggle"][data-shop="${shopId}"]`);
    }
  } else if (action === "castMore") {
    /* v35: expand an initially limited cast grid (home feed / shop page). */
    const key = control.dataset.key;
    if (key) {
      const initial = Number(control.dataset.initial) || 15;
      const chunk = Number(control.dataset.chunk) || initial;
      ui.castLimits[key] = (ui.castLimits[key] ?? initial) + chunk;
      render(`[data-action="castMore"][data-key="${key}"]`);
    }
  } else if (action === "homeFilters") {
    ui.filtersOpen = !ui.filtersOpen;
    control.setAttribute("aria-expanded", String(ui.filtersOpen));
    root.querySelector("#home-filters").hidden = !ui.filtersOpen;
    if (ui.filtersOpen) root.querySelector('#home-filters [name="query"]').focus({ preventScroll: true });
  } else if (action === "shopFilters") {
    /* v70: on phones the shop search filter groups start folded so
       results sit higher; the toggle mirrors the home filters pattern.
       On PC the groups are always visible (CSS), the button hidden. */
    ui.shopFiltersOpen = !ui.shopFiltersOpen;
    control.setAttribute("aria-expanded", String(ui.shopFiltersOpen));
    const box = root.querySelector("#shop-filters");
    if (box) box.hidden = !ui.shopFiltersOpen;
  } else if (action === "areaPicker") {
    /* v71: the 47-prefecture picker opens in place (same pattern as
       the filter folds) so surrounding form state survives; the ui
       flag mirrors the state so a re-render keeps the panel as the
       user left it. */
    const key = control.dataset.picker ?? "";
    const open = ui.areaPickerOpen !== key;
    ui.areaPickerOpen = open ? key : "";
    control.setAttribute("aria-expanded", String(open));
    const box = document.getElementById(control.getAttribute("aria-controls") ?? "");
    if (box) {
      box.hidden = !open;
      if (open) box.querySelector("[data-area-filter]")?.focus({ preventScroll: true });
    }
  } else if (action === "homeLayout") {
    ui.singleColumn = !ui.singleColumn;
    refreshHomeList(true);
    root.querySelector(".view-toggle")?.focus({ preventScroll: true });
  } else if (mediaAction(action, control, context())) {
    return;
  } else if (diaryAction(action, control, context())) {
    return;
  } else if (action.startsWith("course")) {
    /* v54: course gacha machines also live on shop pages, which are not
       flow views; flow views reach the same handler via flowAction. */
    courseAction(action, control, context());
  } else if (route.view === "messages") {
    chatAction(action, context());
  } else if (flowViews.includes(route.view)) {
    flowAction(action, control, context());
  }
});

let swipeStart = null;
root.addEventListener("touchstart", (event) => {
  const gallery = event.target.closest(".gallery-photo")?.closest("[data-gallery]");
  if (!gallery || event.touches.length !== 1) return;
  const touch = event.touches[0];
  swipeStart = { gallery, x: touch.clientX, y: touch.clientY };
}, { passive: true });
root.addEventListener("touchend", (event) => {
  if (!swipeStart) return;
  const { gallery, x, y } = swipeStart;
  swipeStart = null;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - x;
  if (!gallery.isConnected || Math.abs(dx) < 45 || Math.abs(dx) <= Math.abs(touch.clientY - y)) return;
  const length = Number(gallery.dataset.length);
  ui.slide = (Number(gallery.dataset.slide) + (dx < 0 ? 1 : -1) + length) % length;
  render();
}, { passive: true });
root.addEventListener("touchcancel", () => { swipeStart = null; }, { passive: true });

root.addEventListener("keydown", (event) => {
  const availPill = event.target.closest?.("[data-avail-toggle]");
  if (availPill && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    const shopId = availPill.dataset.availToggle;
    ui.availFilter[shopId] = !ui.availFilter[shopId];
    render(`[data-avail-toggle="${shopId}"]`);
    return;
  }
  const shopLink = event.target.closest?.("[data-shop-link]");
  if (shopLink && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    go(url("shop", { shop: shopLink.dataset.shopLink }), "#page-title");
  }
  const genreLink = event.target.closest?.("[data-genre-link]");
  if (genreLink && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    go(url("genre", { genre: genreLink.dataset.genreLink }), "#page-title");
  }
});

root.addEventListener("input", (event) => {
  const input = event.target.closest?.("[data-area-filter]");
  if (!input) return;
  const panel = input.closest(".area-picker-panel");
  if (!panel) return;
  /* v71: filter the 47-prefecture picker in place — re-rendering
     would drop the typed text and focus. Entry text carries the name
     in every shipped language plus the romaji id; blocks with no
     entry left hide, and the no-match note shows when all are gone. */
  const needle = input.value.trim().toLowerCase();
  let any = false;
  for (const entry of panel.querySelectorAll("[data-area-entry]")) {
    const hit = !needle || (entry.dataset.areaEntry ?? "").includes(needle);
    entry.hidden = !hit;
    if (hit) any = true;
  }
  for (const block of panel.querySelectorAll("[data-area-block]")) {
    block.hidden = ![...block.querySelectorAll("[data-area-entry]")].some((entry) => !entry.hidden);
  }
  const note = panel.querySelector("[data-area-nomatch]");
  if (note) note.hidden = any;
});

root.addEventListener("change", (event) => {
  if (event.target.dataset.field === "castSort") {
    ui.castSort = event.target.value;
    render('[data-field="castSort"]');
  }
  if (event.target.dataset.field === "homeDate") {
    go(url("today", { ...route, date: event.target.value }), '[data-field="homeDate"]');
  }
  if (event.target.dataset.field === "shopSort") {
    /* v64: re-sort the shop search results, keeping the applied conditions.
       v67: the state toggles ride along too. */
    go(url("shops", { region: route.region ?? undefined, genre: route.genre ?? undefined,
      query: route.query, price: route.price || undefined, sort: event.target.value || undefined,
      avail: route.avail || undefined, duty: route.duty || undefined,
      district: route.district ?? undefined, intl: route.intl || undefined }), '[data-field="shopSort"]');
  }
  if (flowViews.includes(route.view)) flowChange(event.target, context());
  else if (event.target.name === "payment" && ui.cg) flowChange(event.target, context());
});

root.addEventListener("submit", (event) => {
  event.preventDefault();
  if (event.target.dataset.form === "shopSearch") {
    /* v64: the home hero form and the shops-view search panel share this
       handler; both land on the shops view with the chosen conditions.
       v67: the panel form carries the chip/toggle conditions in hidden
       inputs, so a keyword submit keeps them; the hero form has none of
       those fields and starts a fresh search, as before. */
    const form = new FormData(event.target);
    const value = (name) => {
      const entry = form.get(name);
      return typeof entry === "string" && entry ? entry : undefined;
    };
    go(url("shops", { region: value("region"), genre: value("genre"),
      query: (form.get("keyword") ?? "").toString().trim(),
      price: value("price"), sort: value("sort"),
      avail: value("avail"), duty: value("duty"),
      district: value("district"), intl: value("intl") }), "#page-title");
    return;
  }
  if (event.target.dataset.form === "homeFilters") {
    const form = new FormData(event.target);
    const manualArea = form.get("area");
    /* v65: a concrete area picked by hand outranks the geolocation
       result, so it becomes the saved preferred region. */
    if (areas.includes(manualArea)) {
      preferredRegion = manualArea;
      write(geoKey, preferredRegion);
      ui.geoArea = "";
      ui.geoStatus = "";
    }
    go(url("today", { ...route, query: form.get("query").trim(), area: manualArea }), '.filter-toggle');
    return;
  }
  if (flowViews.includes(route.view)) flowSubmit(event.target, context());
  if (route.view === "messages") chatSubmit(event.target, context());
});

root.addEventListener("error", (event) => {
  if (event.target.classList?.contains("photo-image") || event.target.matches?.(".clip-visual video")) event.target.remove();
}, true);

document.addEventListener("click", (event) => {
  const menu = root.querySelector(".header-menu[open]");
  if (menu && !menu.contains(event.target)) menu.open = false;
});
root.addEventListener("keydown", (event) => {
  const menu = event.target.closest(".header-menu[open]");
  if (menu && event.key === "Escape") {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});

window.addEventListener("popstate", () => {
  failedNeeds.clear();
  lazyError = false;
  cancelDraw(ui);
  ui.cg = null;
  const previous = route;
  route = readRoute();
  if (route.view === "diary" && previous.view !== "diary") diaryAutoPending = true;
  if (route.view !== "diary") diaryAutoPending = false;
  if (route.view !== previous.view) ui.notice = "";
  if (route.view !== "gacha") ui.lastDraw = false;
  ui.slide = 0;
  render();
  markCurrentThread();
});

window.addEventListener("storage", (event) => {
  if (event.key === walletKey && !memoryWallet) {
    wallet = event.newValue ? readWallet(event.newValue) : defaultWallet();
    if (document.activeElement?.matches("input, textarea, select")) return;
    render();
  }
});

function refreshHomeList(force = false) {
  const list = root.querySelector("#home-list");
  if (!list || coreState !== "done" || (!force && (list.contains(document.activeElement) || root.querySelector(".reel-dialog[open], .diary-viewer[open]")))) return;
  const current = context();
  const content = homeCards(current, homeDate(current).selectedDay);
  if (content === lastHomeList && !force) return;
  list.innerHTML = content;
  lastHomeList = content;
  installMedia(root);
  updateSEO(current, root);
}
setInterval(refreshHomeList, 30_000);

render();
loadData();
