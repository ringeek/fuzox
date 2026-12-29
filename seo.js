import { categoryPair, categoryShops, genreShops, genreSlugOf, memberShop, personName, photoSource } from "./components.js";
import { listingStatsLine, prioritizeShops, shopPriceRange } from "./shops.js";
import { guideFaqEntries } from "./guide.js";
import { tagLabel, trField } from "./i18n.js";

export const publishedBase = "https://ringeek.github.io/fuzox/";
export const publicIndexViews = ["today", "roster", "regions", "shops", "columns", "ranking", "diary", "goods", "genre", "category", "guide", "combo"];

/* v45: taxonomy views carry their key in the URL (genre / cat / tag);
   without a routeKeys entry their canonical and hreflang alternates all
   collapsed to the bare listing URL. */
const routeKeys = { detail: "cast", shop: "shop", region: "region", column: "column", diarypost: "post", genre: "genre", category: "cat", tag: "tag" };
const pageLabels = {
  today: "meet", roster: "rosterTitle", regions: "browseRegions", shops: "nationalShops", columns: "columns",
  ranking: "ranking", gacha: "gacha", diary: "diary", diarypost: "diary", goods: "goods", messages: "messages", account: "account",
  genre: "taxonomyGenre", category: "taxonomyCategory", tag: "taxonomyTag", guide: "guideTitle",
  points: "buyPoints", booking: "booking", admin: "admin", recruitment: "recruitment", partner: "partner",
  company: "company", terms: "terms", refunds: "refunds", disclosures: "disclosures",
};

export function publishedURL(view, lang, id, extra) {
  const params = new URLSearchParams({ lang });
  if (view !== "today") params.set("view", view);
  /* v69: the combination listing is keyed by two route values
     (region + genre), in the same order app.js url() emits them. */
  if (extra?.region) params.set("region", extra.region);
  if (id && routeKeys[view]) params.set(routeKeys[view], id);
  if (extra?.genre) params.set("genre", extra.genre);
  return `${publishedBase}?${params}`;
}

function absoluteAsset(path) {
  const relative = path?.split("/assets/")[1];
  return relative ? new URL(`assets/${relative}`, publishedBase).href : undefined;
}

function local(value, lang) {
  return value?.[lang] ?? value?.en;
}

function openingHours(value) {
  const match = /^(\d{2}:\d{2})\s*[-–]\s*(\d{2}):(\d{2})$/.exec(value ?? "");
  if (!match) return undefined;
  const [, opens, hour, minute] = match;
  return `Mo-Su ${opens}-${String(Number(hour) % 24).padStart(2, "0")}:${minute}`;
}

function list(name, entities, view, lang, label, id) {
  return {
    "@type": "ItemList", name, numberOfItems: entities.length,
    itemListElement: entities.map((entry, index) => ({
      "@type": "ListItem", position: index + 1, name: label(entry), url: publishedURL(view, lang, id(entry)),
    })),
  };
}

function trail(items) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, item], index) => ({ "@type": "ListItem", position: index + 1, name, item })),
  };
}

export function describePage(context, root) {
  const { t, lang, view, member, cast, shops = [], shop, columns = [], column, region, genre, regionGroups = [] } = context;
  const prefectures = regionGroups.flatMap((group) => group.prefectures);
  const prefectureFor = (id) => prefectures.find((prefecture) => prefecture.id === id);
  const entity = view === "shop" ? shops.find(({ id }) => id === shop)
    : view === "column" ? columns.find(({ slug }) => slug === column)
    : view === "detail" ? member : view === "region" ? prefectureFor(region) : undefined;
  const id = context[routeKeys[view]];
  /* v69: the combination listing's canonical carries region + genre. */
  const extra = view === "combo" ? { region, genre } : undefined;
  const canonical = publishedURL(view, lang, id, extra);
  const comboShops = view === "combo" ? genreShops(shops, genre ?? "").filter((entry) => entry.prefecture === region) : [];
  const description = t("siteDescription");
  let headline = t(pageLabels[view] ?? (view === "column" ? "columns" : "meet"));
  /* v36: taxonomy pages headline with the actual genre / category / tag. */
  if (view === "genre") {
    const sample = genreShops(shops, context.genre ?? "")[0];
    if (sample) headline = local(sample.genre, lang) ?? headline;
  } else if (view === "category") {
    const pair = categoryPair(shops, context.cat ?? "");
    if (pair) headline = local(pair.labels, lang) ?? headline;
  } else if (view === "tag" && context.tag) {
    headline = tagLabel(context.tag, lang);
  }
  /* v69: combination headline, then listing summaries built from the
     same aggregate line the page body shows (shops.js listingStats),
     so the search snippet quotes the page's own real numbers. */
  if (view === "combo") {
    const sample = comboShops[0] ?? genreShops(shops, genre ?? "")[0];
    const genreName = sample ? local(sample.genre, lang) : (genre ?? "");
    headline = t("listingComboHeading", { area: local(prefectureFor(region)?.name, lang) ?? (region ?? ""), genre: genreName });
  }
  let summary = view === "today" ? description : `${headline} · ${description}`;
  const listingSubset = view === "combo" ? comboShops
    : view === "genre" ? genreShops(shops, genre ?? "")
    : view === "category" ? categoryShops(shops, context.cat ?? "")
    : view === "shops" ? shops
    : view === "region" && entity && !context.district ? (() => {
        const districtIds = new Set((context.curations?.[region]?.districts ?? []).flatMap((district) => district.shops));
        return shops.filter((entry) => districtIds.has(entry.id) || (entry.featured && entry.prefecture === region));
      })()
    : null;
  /* v40: share image defaults to the generic card, but shop / cast pages
     use their own real photo so shared links show the actual subject. */
  let image = new URL("assets/site/og.png", publishedBase).href;
  const graph = [];
  const home = [t("home"), publishedURL("today", lang)];
  const breadcrumb = [home];
  const findVisible = (selector, key, entries) => {
    const ids = [...new Set([...root.querySelectorAll(selector)].map((item) => item.dataset[key]))];
    return ids.map((id) => entries.find((entry) => entry.id === id)).filter(Boolean);
  };
  const names = (entry) => local(entry?.name, lang);
  const ids = (entry) => entry.id;

  if (entity && view === "shop") {
    headline = names(entity);
    summary = `${headline} · ${local(entity.area, lang)} · ${local(entity.features, lang)}`;
    const shopImage = absoluteAsset(photoSource(entity.photos[0]));
    if (shopImage) image = shopImage;
    const address = local(entity.address, lang);
    const addressPublished = address && !/非公開|no public/i.test(address);
    const regionName = names(prefectureFor(entity.prefecture)) ?? t(entity.prefecture);
    /* v41: individual reviews already shown on the shop page, from the
       real reviews dataset only (latest five with a body text). */
    const reviewEntries = [...(context.reviews?.[entity.id]?.items ?? [])]
      .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
      .map((item) => ({ item, body: trField(item, "body", lang) }))
      .filter(({ body }) => body)
      .slice(0, 5)
      .map(({ item, body }) => ({
        "@type": "Review",
        author: { "@type": "Person", name: trField(item, "reviewer", lang) || undefined },
        datePublished: item.date ? item.date.replaceAll("/", "-") : undefined,
        name: trField(item, "title", lang) || undefined,
        reviewBody: body,
        reviewRating: { "@type": "Rating", ratingValue: item.score, bestRating: 5 },
        itemReviewed: { "@id": `${canonical}#business` },
      }));
    graph.push({
      "@type": "LocalBusiness", "@id": `${canonical}#business`, url: canonical, name: headline,
      description: local(entity.features, lang), image: shopImage, priceRange: shopPriceRange(entity, lang),
      review: reviewEntries.length ? reviewEntries : undefined,
      address: addressPublished ? { "@type": "PostalAddress", addressCountry: "JP", addressRegion: regionName,
        addressLocality: local(entity.area, lang), streetAddress: address } : undefined,
      telephone: entity.tel,
      openingHours: openingHours(entity.hours),
      aggregateRating: entity.reviewCount > 0
        ? { "@type": "AggregateRating", ratingValue: entity.rating, reviewCount: entity.reviewCount, bestRating: 5 } : undefined,
      employee: entity.cast.map((castId) => ({ "@id": `${publishedURL("detail", lang, castId)}#person` })),
    });
    /* v69: mirror the visible trail (region › genre › shop); the
       district step stays visible-only, as its URL is composite. */
    breadcrumb.push([regionName, publishedURL("region", lang, entity.prefecture)],
      [local(entity.genre, lang), publishedURL("genre", lang, genreSlugOf(entity))]);
  } else if (entity && view === "detail") {
    headline = personName(entity, lang);
    summary = `${headline} · ${t(entity.area)} · ${local(entity.profile, lang) ?? t("profileText")}`;
    const personImage = absoluteAsset(photoSource(entity.media.photos[0]));
    if (personImage) image = personImage;
    graph.push({
      "@type": "Person", "@id": `${canonical}#person`, url: canonical, name: headline,
      image: personImage,
      worksFor: shops.filter((entry) => entry.cast.includes(cast)).map((entry) =>
        ({ "@id": `${publishedURL("shop", lang, entry.id)}#business` })),
    });
    /* v69: mirror the visible trail (region › genre › shop › cast)
       when the member's shop resolves; otherwise keep the roster. */
    const homeShop = memberShop(entity, shops);
    if (homeShop) {
      breadcrumb.push([names(prefectureFor(homeShop.prefecture)) ?? t(homeShop.prefecture), publishedURL("region", lang, homeShop.prefecture)],
        [local(homeShop.genre, lang), publishedURL("genre", lang, genreSlugOf(homeShop))],
        [names(homeShop), publishedURL("shop", lang, homeShop.id)]);
    } else {
      breadcrumb.push([t("rosterTitle"), publishedURL("roster", lang)]);
    }
  } else if (entity && view === "region") {
    headline = t("prefectureTitle", { name: names(entity) });
    summary = `${headline} · ${local(context.curations?.[region]?.intro, lang) ?? t("prefectureIntro")}`;
    breadcrumb.push([t("browseRegions"), publishedURL("regions", lang)]);
    const shown = findVisible("[data-shop-id]", "shopId", shops);
    const regional = context.curations?.[region]?.districts.flatMap((district) => district.shops) ?? [];
    graph.push(list(t("regionalShops"), root.querySelector(".region-page") ? shown : shops.filter(({ id }) => regional.includes(id)), "shop", lang, names, ids));
  } else if (entity && view === "column") {
    headline = local(entity.title, lang);
    summary = local(entity.description, lang);
    breadcrumb.push([t("columns"), publishedURL("columns", lang)]);
    graph.push({ "@type": "Article", "@id": `${canonical}#article`, url: canonical, headline, description: summary, inLanguage: lang, image });
  } else if (view === "columns") {
    graph.push(list(headline, columns, "column", lang, (entry) => local(entry.title, lang), (entry) => entry.slug));
  } else if (view === "regions") {
    graph.push(list(headline, prefectures, "region", lang, names, ids));
  } else if (view === "shops") {
    graph.push(list(headline, prioritizeShops(region ? shops.filter((entry) => entry.prefecture === region) : shops), "shop", lang, names, ids));
  } else if (view === "combo") {
    breadcrumb.push([t("browseRegions"), publishedURL("regions", lang)],
      [local(prefectureFor(region)?.name, lang) ?? (region ?? ""), publishedURL("region", lang, region)]);
    graph.push(list(headline, comboShops, "shop", lang, names, ids));
  } else if (view === "genre" || view === "category") {
    const subset = view === "genre" ? genreShops(shops, genre ?? "") : categoryShops(shops, context.cat ?? "");
    const shown = findVisible("[data-shop-id]", "shopId", shops);
    graph.push(list(headline, shown.length ? shown : subset, "shop", lang, names, ids));
  } else if (view === "guide" && shops.length) {
    /* v69: FAQPage built from the same entries the guide page renders
       visibly (guide.js guideFaqEntries), so markup and page agree. */
    graph.push({
      "@type": "FAQPage",
      mainEntity: guideFaqEntries(context).map(({ q, a }) => ({
        "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a },
      })),
    });
  } else if (["today", "roster", "ranking"].includes(view)) {
    const members = context.members ?? [];
    const storeRanking = view === "ranking" && context.target === "shops";
    const shown = storeRanking ? findVisible("[data-shop-id]", "shopId", shops) : findVisible("[data-cast-id]", "castId", members);
    graph.push(list(headline, shown, storeRanking ? "shop" : "detail", lang, names, ids));
  }

  /* v69: applied after the branches so the final headline is used and
     no branch-specific summary overwrites the aggregate one. */
  if (listingSubset) {
    const line = listingStatsLine(listingSubset, context);
    if (line) summary = t("metaListing", { headline, stats: line });
  }

  if (view !== "today") {
    breadcrumb.push([headline, canonical]);
    graph.push(trail(breadcrumb));
  }
  /* v69: an empty combination is not a listing page; noindex it.
     v71: the same honesty applies to prefecture pages — a prefecture
     with no listed shops is an empty state, not a listing page, so it
     is noindexed and kept out of the sitemap. */
  const indexable = view === "combo" ? comboShops.length > 0
    : view === "region" ? shops.some((entry) => entry.prefecture === region)
    : publicIndexViews.includes(view) || Boolean(entity);
  return { title: view === "today" ? "FUZOX（風族）" : `${headline} | FUZOX`,
    summary, image, canonical, graph, indexable, id, extra };
}

export function updateSEO(context, root) {
  const { title, summary, image, canonical, graph, indexable, id, extra } = describePage(context, root);
  document.title = title;
  const meta = (key, content, attribute = "name") => {
    let tag = document.head.querySelector(`meta[${attribute}="${key}"]`);
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute(attribute, key);
      document.head.append(tag);
    }
    tag.content = content;
  };
  meta("description", summary);
  meta("robots", indexable ? "index,follow" : "noindex,follow");
  const og = { title, description: summary, image, url: canonical, type: context.view === "column" ? "article" : "website" };
  for (const [key, value] of Object.entries(og)) meta(`og:${key}`, value, "property");
  meta("twitter:card", "summary_large_image");
  for (const [key, value] of Object.entries({ title, description: summary, image })) meta(`twitter:${key}`, value);

  for (const tag of document.head.querySelectorAll("link[rel=canonical], link[rel=alternate][hreflang], #fuzox-schema")) tag.remove();
  const addLink = (rel, href, hreflang) => {
    const tag = document.createElement("link");
    tag.rel = rel;
    tag.href = href;
    if (hreflang) tag.hreflang = hreflang;
    document.head.append(tag);
  };
  addLink("canonical", canonical);
  /* v40: the site ships five languages; advertise every one of them. */
  for (const lang of ["en", "ja", "zh", "th", "ko"]) addLink("alternate", publishedURL(context.view, lang, id, extra), lang);
  addLink("alternate", publishedURL(context.view, "en", id, extra), "x-default");
  if (graph.length) {
    const script = document.createElement("script");
    script.id = "fuzox-schema";
    script.type = "application/ld+json";
    script.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
    document.head.append(script);
  }
}
