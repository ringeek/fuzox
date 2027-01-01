import { adminCastLinks, assetURL, breadcrumbs, buttonLink, cleanEventText, cleanEventTitle, currency, dateLabel, dedupeEventBody, escape, fromPrice, genreShops, genreSlugOf, homeSegment, icon, memberShop, pageTitle, personName, photo, photoSource, priceGroups, priceTable, rating, shopBracket, couponCard, couponDeal } from "./components.js";
import { followButton, isSignedIn } from "./account.js";
import { shareLink } from "./social.js";
import { diaryFeed } from "./diary.js";
import { areaLabel, optionLabel, tagLabel, trField } from "./i18n.js";
import { localLabel } from "./shops.js";
import { noPhoto } from "./directory.js";
import { calendarAction, calendarFields } from "./booking-calendar.js";
import { drawPool, drawRewards, drawSettingChanged, gachaPage } from "./gacha.js";
import { courseAction } from "./course-gacha.js";
import { paymentLabel, paymentOptions } from "./payment.js";
import { bookingTimes, japanTime, nextDates, shiftForDate } from "./schedule.js";
import { pointPacks, stockFor } from "./wallet.js";

function backLink(context, view = "today", label = "backToToday") {
  return `<a class="back-link" href="${escape(context.url(view))}" data-route>‹ ${context.t(label)}</a>`;
}

function missingCast(context) {
  return `<main id="main" class="container content-page">${breadcrumbs(context, [homeSegment(context), [context.url("roster"), context.t("rosterTitle")], [null, context.t("unavailableCast")]])}${pageTitle(context.t("unavailableCast"))}
    ${backLink(context)}</main>`;
}

/* v36: cast detail trail — top › prefecture › district › genre › shop ›
   cast, mirroring the shop page's own breadcrumb. Casts without a
   resolvable shop fall back to the roster segment. */
function detailBreadcrumb(context) {
  const { member, shops, regionGroups, curations, lang, url, t } = context;
  const shop = memberShop(member, shops);
  if (!shop) return breadcrumbs(context, [homeSegment(context), [url("roster"), t("rosterTitle")], [null, personName(member, lang)]]);
  const prefecture = regionGroups.flatMap((group) => group.prefectures).find(({ id }) => id === shop.prefecture);
  const district = curations?.[shop.prefecture]?.districts?.find(({ id }) => id === shop.district);
  return breadcrumbs(context, [
    homeSegment(context),
    [url("region", { region: shop.prefecture }), prefecture ? localLabel(prefecture.name, lang) : t("browseRegions")],
    ...(district ? [[url("region", { region: shop.prefecture, district: shop.district }), localLabel(district.name, lang)]] : []),
    [url("genre", { genre: genreSlugOf(shop) }), localLabel(shop.genre, lang)],
    [url("shop", { shop: shop.id }), localLabel(shop.name, lang)],
    [null, personName(member, lang)],
  ]);
}

function gallery(context, name) {
  const { member, t, ui } = context;
  const found = member.media.photos.filter(photoSource);
  const photos = found.length ? found : [noPhoto];
  const active = (ui.slide + photos.length) % photos.length;
  return `<div class="gallery" data-gallery data-slide="${active}" data-length="${photos.length}">
    <div class="gallery-photo">${photo({ src: photos[active], alt: t("photoAlt", { name }),
      label: t("photo"), loading: "eager" })}</div>
    ${photos.length > 1 ? `<div class="gallery-dots">
      ${photos.map((_, index) => `<button type="button" data-action="slide" data-index="${index}"
        aria-label="${t("slide", { index: index + 1, count: photos.length })}"
        aria-pressed="${index === active}"><span></span></button>`).join("")}
    </div>` : ""}
  </div>`;
}

function profile(member, { t, lang, url }) {
  const lines = ["height", "bust", "waist", "hip"].filter((part) => member.size?.[part] != null)
    .map((part) => [t(part === "height" ? "castHeight" : `cast${part[0].toUpperCase()}${part.slice(1)}`),
      `${member.size[part]} cm${part === "bust" && member.size.cup ? ` (${member.size.cup})` : ""}`]);
  if (member.size?.cup && member.size.bust == null) lines.push([t("castCup"), member.size.cup]);
  const intro = member.profile?.[lang] ?? member.profile?.en;
  return `<section class="panel cast-profile"><h2>${t("profile")}</h2>
    ${intro ? `<p class="shop-prose muted">${escape(intro)}</p>` : ""}
    ${member.tags?.length ? `<ul class="cast-tags" aria-label="${t("castTags")}">
      ${member.tags.map((tag) => `<li><a href="${escape(url("tag", { tag }))}" data-route>${escape(tagLabel(tag, lang))}</a></li>`).join("")}</ul>` : ""}
    <table class="price-table"><tbody>
      ${Number.isInteger(member.age) ? `<tr><th scope="row">${t("castAge")}</th><td>${member.age}</td></tr>` : ""}
      <tr><th scope="row">${t("serviceArea")}</th><td>${t(member.area)}</td></tr>
      <tr><th scope="row">${t("languages")}</th><td>${member.languages.map((code) => t(code === "ja" ? "japanese" : "english")).join(" / ")}</td></tr>
      ${lines.map(([label, value]) => `<tr><th scope="row">${label}</th><td>${escape(value)}</td></tr>`).join("")}
    </tbody></table>
  </section>`;
}

const shopReplyLabel = (lang) => localLabel({ ja: "店舗からの返信", en: "Reply from the shop", zh: "店铺回复", th: "การตอบกลับจากร้าน", ko: "매장 답변" }, lang);

function castReviews(context) {
  const { member, shops, reviews, t, lang } = context;
  if (!reviews) return "";
  const names = new Set([member.name.ja, member.name.en].filter(Boolean));
  const items = shops.filter((shop) => shop.cast.includes(member.id))
    .flatMap((shop) => (reviews[shop.id]?.items ?? []).filter((item) => names.has(item.castName)));
  if (!items.length) return "";
  const shown = [...items].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  return `<section class="panel cast-reviews"><h2>${t("castReviews")}</h2>
    <ol class="shop-reviews-list">${shown.map((entry) => `<li><article>
      <div class="shop-review-meta"><strong>${escape(trField(entry, "reviewer", lang))}</strong>
        <time datetime="${escape(entry.date.replaceAll("/", "-"))}">${escape(entry.date)}</time>
        <span class="shop-review-score">★ ${Number(entry.score).toFixed(1)}</span></div>
      ${trField(entry, "title", lang) ? `<h3>${escape(trField(entry, "title", lang))}</h3>` : ""}
      <p class="shop-prose">${escape(trField(entry, "body", lang))}</p>
      ${entry.reply?.text ? `<div class="shop-review-reply"><span class="shop-review-reply-label">${escape(shopReplyLabel(lang))}</span><p class="shop-prose">${escape(entry.reply.text)}</p></div>` : ""}
    </article></li>`).join("")}</ol></section>`;
}

const discountCoursesLabel = { ja: "割引コース", en: "Discount courses", zh: "折扣课程", th: "คอร์สส่วนลด", ko: "할인 코스" };
const readMoreLabel = { ja: "続きを読む", en: "Read more", zh: "查看全文", th: "อ่านต่อ", ko: "자세히 보기" };
const genreLabel = { ja: "ジャンル", en: "Genre", zh: "类型", th: "ประเภท", ko: "장르" };

function courseRows(rows, lang) {
  return `<table class="price-table"><tbody>
    ${rows.map(({ label, price }) => `<tr><th scope="row">${escape(localLabel(label, lang))}</th>
      <td>${currency(price, lang)}</td></tr>`).join("")}</tbody></table>`;
}

function discountCards(events, shop, context) {
  const { t, lang } = context;
  if (!events?.length) return "";
  return `<div class="pricing-block"><h3>${t("shopEvents")}</h3>
    ${events.map((event) => {
      const title = cleanEventTitle(trField(event, "title", lang));
      const body = dedupeEventBody(title, cleanEventText(trField(event, "body", lang)));
      const lines = body.split("\n");
      const excerpt = lines.slice(0, 6).join("\n");
      const rest = lines.slice(6).join("\n").trim();
      return couponCard({ title, excerpt, rest, readMore: localLabel(readMoreLabel, lang), deal: couponDeal(shop, event, lang), lang });
    }).join("")}</div>`;
}

function detailPricing(context) {
  const { member, shops, t, lang } = context;
  const shop = shops?.find(({ id }) => id === member.shopId);
  const groups = shop ? priceGroups(shop) : { courses: [], discounts: [], extras: [] };
  const rich = shop && (groups.courses.length || groups.discounts.length
    || shop.fees?.length || shop.options?.length || shop.events?.length || shop.travel?.length);
  if (!rich) return `<section class="panel"><h2>${t("pricing")}</h2>${priceTable(member.prices, context)}</section>`;
  const feeLabels = new Set((shop.fees ?? []).map((fee) => fee.label?.ja));
  const extraFees = groups.extras.filter((row) => !feeLabels.has(row.label?.ja));
  const fees = [...(shop.fees ?? []).map((fee) => [localLabel(fee.label, lang), localLabel(fee.value, lang)]),
    ...extraFees.map((row) => [localLabel(row.label, lang), currency(row.price, lang)])];
  const note = localLabel(shop.priceNote, lang);
  return `<section class="panel cast-pricing"><h2>${t("pricing")}</h2>
    ${discountCards(shop.events, shop, context)}
    ${groups.courses.length ? `<div class="pricing-block"><h3>${t("priceSystem")}</h3>${courseRows(groups.courses, lang)}</div>` : ""}
    ${groups.discounts.length ? `<div class="pricing-block"><h3>${escape(localLabel(discountCoursesLabel, lang))}</h3>${courseRows(groups.discounts, lang)}</div>` : ""}
    ${fees.length ? `<div class="pricing-block"><h3>${t("shopFees")}</h3><table class="price-table"><tbody>
      ${fees.map(([label, value]) => `<tr><th scope="row">${escape(label)}</th><td>${escape(value)}</td></tr>`).join("")}</tbody></table></div>` : ""}
    ${shop.options?.length ? `<div class="pricing-block"><h3>${t("shopOptions")}</h3>
      ${shop.options.map(({ price, items }) => `<div class="option-tier">
        <h4>${currency(price, lang)}</h4>
        <ul class="cast-tags">${items.map((item) => `<li>${escape(optionLabel(item, lang))}</li>`).join("")}</ul>
      </div>`).join("")}
      ${localLabel(shop.optionsNote, lang) ? `<p class="shop-prose muted">${escape(localLabel(shop.optionsNote, lang))}</p>` : ""}</div>` : ""}
    ${shop.travel?.length ? `<div class="pricing-block"><h3>${t("shopTravel")}</h3><table class="price-table"><tbody>
      ${shop.travel.map(({ price, areas }) => `<tr><th scope="row">${currency(price, lang)}</th>
        <td>${areas.map((area) => escape(areaLabel(area, lang))).join(lang === "ja" ? "、" : ", ")}</td></tr>`).join("")}</tbody></table>
      ${localLabel(shop.travelNote, lang) ? `<p class="shop-prose muted">${escape(localLabel(shop.travelNote, lang))}</p>` : ""}</div>` : ""}
    ${note ? `<p class="shop-prose muted">${escape(note)}</p>` : ""}
  </section>`;
}

function detailShopInfo(context) {
  const { member, shops, t, lang, url } = context;
  const shop = shops?.find(({ id }) => id === member.shopId);
  if (!shop) return "";
  const address = localLabel(shop.address, lang);
  const accessNote = localLabel(shop.accessNote, lang);
  const rows = [
    [localLabel(genreLabel, lang), `<a href="${escape(url("genre", { genre: genreSlugOf(shop) }))}" data-route>${escape(localLabel(shop.genre, lang))}</a>`],
    [t("area"), escape(localLabel(shop.area, lang))],
    [t("shopAddress"), address && escape(address)],
    [t("access"), accessNote && escape(accessNote)],
    [t("shopHours"), shop.hours && escape(shop.hours)],
    [t("shopPhone"), shop.tel && `<a href="tel:${escape(shop.tel.replace(/[^+\d]/g, ""))}">${escape(shop.tel)}</a>`],
  ].filter(([, value]) => value);
  return `<section class="panel detail-shop"><h2>${t("shopBasics")}</h2>
    <p class="detail-shop-name"><a href="${escape(url("shop", { shop: shop.id }))}" data-route>${escape(localLabel(shop.name, lang))}</a></p>
    ${rows.length ? `<dl class="shop-facts">
      ${rows.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("")}
    </dl>` : ""}
  </section>`;
}

/* v69: from a cast page, link up to the listing pages that aggregate
   her shop — the prefecture page, the genre page and the prefecture ×
   genre combination page (only when that combination has shops). */
function detailListingLinks(context) {
  const { member, shops, regionGroups, t, lang, url } = context;
  const shop = memberShop(member, shops);
  if (!shop) return "";
  const prefecture = regionGroups.flatMap((group) => group.prefectures).find(({ id }) => id === shop.prefecture);
  const areaName = prefecture ? localLabel(prefecture.name, lang) : "";
  const genreName = localLabel(shop.genre, lang);
  const comboExists = genreShops(shops, genreSlugOf(shop)).some((entry) => entry.prefecture === shop.prefecture);
  const links = [
    [url("region", { region: shop.prefecture }), areaName || t("browseRegions")],
    [url("genre", { genre: genreSlugOf(shop) }), genreName],
    ...(comboExists ? [[url("combo", { genre: genreSlugOf(shop), region: shop.prefecture }),
      t("listingComboHeading", { area: areaName, genre: genreName })]] : []),
  ];
  return `<section class="panel detail-listing-links"><h2>${t("browseListings")}</h2>
    <div class="region-links">${links.map(([href, label]) => `<a class="chip" href="${escape(href)}" data-route>${escape(label)}</a>`).join("")}</div>
  </section>`;
}

/* v57: members-only (locked) section. Shown ONLY when the shop's
   master switch (shops.json limitedEnabled) is on AND the cast member
   herself opted in (cast.json limitedOptIn). For everyone else the
   section does not exist at all. Photos are the cast's existing diary
   and profile photos — no new material. Signed-out visitors see the
   photos heavily blurred behind a lock label; tapping the section
   leads to the sign-in gate (the account view renders the login gate
   while signed out). Signed-in members see the photos normally. */
function limitedSection(context) {
  const { member, shops, diary, t, lang, url } = context;
  const shop = memberShop(member, shops);
  if (!shop?.limitedEnabled || !member.limitedOptIn) return "";
  const diaryPhotos = (diary ?? [])
    .filter((post) => post.castId === member.id && /^D-\d+\.jpg$/.test(post.photo ?? ""))
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((post) => assetURL(`assets/diary/${post.photo}`));
  const profilePhotos = member.media.photos.filter(photoSource).map((src) => photoSource(src));
  const photos = [...new Set([...diaryPhotos, ...profilePhotos])].slice(0, 6);
  if (!photos.length) return "";
  const name = personName(member, lang);
  if (isSignedIn()) {
    return `<section class="panel cast-limited"><h2>${t("limitedTitle")}</h2>
      <p class="shop-prose muted">${t("limitedNote")}</p>
      <ul class="thumbnail-grid">${photos.map((src) => `<li><div class="photo photo--square"><img class="photo-image" src="${escape(src)}" alt="${escape(t("photoAlt", { name }))}" loading="lazy"></div></li>`).join("")}</ul>
    </section>`;
  }
  return `<section class="panel cast-limited cast-limited--locked"><h2>${t("limitedTitle")}</h2>
    <a class="limited-lock" href="${escape(url("account"))}" data-route aria-label="${t("limitedLoginCta")}">
      <span class="limited-lock-photos" aria-hidden="true">${photos.map((src) => `<span class="limited-lock-photo"><img src="${escape(src)}" alt="" loading="lazy"></span>`).join("")}</span>
      <span class="limited-lock-badge"><svg class="limited-lock-svg" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 1 1 6 0v3H9zm3 4a2.25 2.25 0 0 1 1.5 3.95V19a1.5 1.5 0 0 1-3 0v-1.05A2.25 2.25 0 0 1 12 14z"/></svg><span>${t("limitedTitle")}</span></span>
      <span class="limited-lock-cta">${t("limitedLoginCta")}</span>
    </a>
  </section>`;
}

function detail(context) {
  const { t, day, member, lang, wallet, url } = context;
  if (!member) return missingCast(context);
  const name = personName(member, lang);
  const saved = wallet.favorites.includes(member.id);
  const images = gallery(context, name);
  const posts = member.media.posts.filter((post) => photoSource(post.thumbnail));
  const diaryPosts = (context.diary ?? []).filter((post) => post.castId === member.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  return `<main id="main" class="container content-page detail-page">
    ${detailBreadcrumb(context)}
    ${adminCastLinks(member, { detail: true })}
    <div class="detail-grid${images ? "" : " detail-grid--text"}">
      ${images}
      <div class="detail-info">
        ${pageTitle(name, followButton(member.id, context))}
        <div class="detail-meta"><span>${t(member.area)}</span>${rating(member, context)}${shopBracket(member, context)}</div>
        <div class="button-row">
          <button class="button button--light" type="button" data-action="favorite" aria-pressed="${saved}">${t(saved ? "saved" : "save")}</button>
          <button class="button button--light" type="button" data-action="detailShare">${t("share")}</button>
          ${buttonLink(url("gacha", { cast: member.id }), t("gachaStock", { count: stockFor(member, wallet) }), "dark")}
        </div>
        ${(() => {
          /* v64 (rev 2): foreign-guest booking channels (WhatsApp /
             Telegram / KakaoTalk / LINE) as round logo buttons, placed
             directly under the Save / Share / Gacha row. Data from the
             cast's shop (shops.json). Shown only when at least one
             channel is published. */
          const { shops } = context;
          const shop = shops?.find(({ id }) => id === member.shopId);
          if (!shop) return "";
          const wa = String(shop.whatsapp ?? "").replace(/[^0-9]/g, "");
          const tg = String(shop.telegram ?? "").replace(/^@/, "").trim();
          const kakao = String(shop.kakao ?? "").trim();
          const line = String(shop.line ?? "").trim();
          const logos = {};
          logos.whatsapp = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>`;
          logos.telegram = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.053.494-.335 1.47-.576 2.47-.117.493-.244.109-.165.478.015.094.076.19.146.247.17.148.314.24.544.411 1.18.854 1.96 1.257 1.87 1.918-.075.66-.556.96-1.813.95-1.556-.1-2.338-.952-3.106-1.811-.33-.369-.647-.626-1.027-.618-.413.008-.653.237-.916.603-.333.465-1.228 1.59-1.487 1.9-.094.118-.239.322-.475.297-.213-.023-.624-.142-.82-.259-.263-.154-.476-.316-.55-.515-.082-.235-.092-.685.014-1.056.105-.377.44-1.281.847-2.117.984-1.992 2.07-3.654 2.347-3.881.277-.227.703-.266.93-.265.193.001.377.009.537.03.3.038.47.2.493.289l.293 1.312c.02.09.052.23.138.287.084.055.19.03.276.003.127-.044.332-.156.477-.349.467-.609.801-1.52.752-1.772-.025-.137-.19-.145-.315-.143z"/></svg>`;
          logos.kakao = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M10.998 3.12C5.454 3.12 0 6.237 0 12.136c0 2.712.942 4.864 2.58 6.212 1.58 1.29 3.61 1.524 5.36 1.268l1.754-.256c.508-.075 1.03.1 1.396.477l.266.275c.31.322.786.38 1.166.162l1.9-1.103c2.24-.984 4.478-3.34 4.478-6.998 0-6.43-5.46-9.052-11.102-9.052zM6.027 14.466c-.83 0-1.504-.72-1.504-1.608 0-.887.674-1.607 1.504-1.607.83 0 1.504.72 1.504 1.607 0 .888-.674 1.608-1.504 1.608zm8.976 0c-.83 0-1.503-.72-1.503-1.608 0-.887.673-1.607 1.503-1.607.83 0 1.504.72 1.504 1.607 0 .888-.674 1.608-1.504 1.608z"/></svg>`;
          logos.line = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.365 9.603c-.243-.049-.486-.089-.729-.119-.243-.03-.486-.059-.729-.079-.243-.02-.486-.04-.729-.059-.243-.02-.486-.03-.729-.03-.243 0-.486.01-.729.03-.243.02-.486.039-.729.059-.243.02-.486.049-.729.079-.243.03-.486.07-.729.119-.243.05-.486.109-.729.179-.243.07-.486.149-.729.239-.243.09-.486.19-.729.309-.243.12-.486.25-.729.39-.243.14-.486.29-.729.459-.243.17-.486.34-.729.52-.243.18-.486.37-.729.57-.243.2-.486.41-.729.63-.243.22-.486.45-.729.69-.243.24-.486.49-.729.75-.243.26-.486.53-.729.81-.243.28-.486.57-.729.87-.243.3-.486.61-.729.93-.243.32-.486.65-.729.99-.243.34-.486.69-.729 1.05-.243.36-.486.73-.729 1.11-.243.38-.486.77-.729 1.17-.243.4-.486.81-.729 1.23-.243.42-.486.85-.729 1.29-.243.44-.486.89-.729 1.35-.243.46-.486.93-.729 1.41-.243.48-.486.97-.729 1.47-.243.5-.486 1.01-.729 1.53-.243.52-.486 1.05-.729 1.59-.243.54-.486 1.09-.729 1.65-.243.56-.486 1.13-.729 1.71-.243.58-.486 1.17-.729 1.77-.243.6-.486 1.21-.729 1.83-.243.62-.486 1.25-.729 1.89-.243.64-.486 1.29-.729 1.95-.243.66-.486 1.33-.729 2.01-.243.68-.486 1.37-.729 2.07-.243.7-.486 1.41-.729 2.13-.243.72-.486 1.45-.729 2.19-.243.74-.486 1.49-.729 2.25-.243.76-.486 1.53-.729 2.31-.243.78-.486 1.57-.729 2.37-.243.8-.486 1.61-.729 2.43-.243.82-.486 1.65-.729 2.49-.243.84-.486 1.69-.729 2.55-.243.86-.486 1.73-.729 2.61-.243.88-.486 1.77-.729 2.67-.243.9-.486 1.81-.729 2.73-.243.92-.486 1.85-.729 2.79-.243.94-.486 1.89-.729 2.85-.243.96-.486 1.93-.729 2.91-.243.98-.486 1.97-.729 2.97-.243 1-.486 2.01-.729 3.03-.243 1.02-.486 2.05-.729 3.09-.243 1.04-.486 2.09-.729 3.15-.243 1.06-.486 2.13-.729 3.21-.243 1.08-.486 2.17-.729 3.27-.243 1.1-.486 2.21-.729 3.33-.243 1.12-.486 2.25-.729 3.39-.243 1.14-.486 2.29-.729 3.45-.243 1.16-.486 2.33-.729 3.51-.243 1.18-.486 2.37-.729 3.57-.243 1.2-.486 2.41-.729 3.63-.243 1.22-.486 2.45-.729 3.69-.243 1.24-.486 2.49-.729 3.75-.243 1.26-.486 2.53-.729 3.81-.243 1.28-.486 2.57-.729 3.87-.243 1.3-.486 2.61-.729 3.93-.243 1.32-.486 2.65-.729 3.99-.243 1.34-.486 2.69-.729 4.05-.243 1.36-.486 2.73-.729 4.11-.243 1.38-.486 2.77-.729 4.17-.243 1.4-.486 2.81-.729 4.23-.243 1.42-.486 2.85-.729 4.29-.243 1.44-.486 2.89-.729 4.35-.243 1.46-.486 2.93-.729 4.41-.243 1.48-.486 2.97-.729 4.47-.243 1.5-.486 3.01-.729 4.53-.243 1.52-.486 3.05-.729 4.59-.243 1.54-.486 3.09-.729 4.65-.243 1.56-.486 3.13-.729 4.71-.243 1.58-.486 3.17-.729 4.77-.243 1.6-.486 3.21-.729 4.83-.243 1.62-.486 3.25-.729 4.89-.243 1.64-.486 3.29-.729 4.95-.243 1.66-.486 3.33-.729 5.01-.243 1.68-.486 3.37-.729 5.07-.243 1.7-.486 3.41-.729 5.13-.243 1.72-.486 3.45-.729 5.19-.243 1.74-.486 3.49-.729 5.25-.243 1.76-.486 3.53-.729 5.31-.243 1.78-.486 3.57-.729 5.37-.243 1.8-.486 3.61-.729 5.43-.243 1.82-.486 3.65-.729 5.49-.243 1.84-.486 3.69-.729 5.55-.243 1.86-.486 3.73-.729 5.61-.243 1.88-.486 3.77-.729 5.67-.243 1.9-.486 3.81-.729 5.73-.243 1.92-.486 3.85-.729 5.79-.243 1.94-.486 3.89-.729 5.85-.243 1.96-.486 3.93-.729 5.91-.243 1.98-.486 3.97-.729 5.97-.243 2-.486 4.01-.729 6.03-.243 2.02-.486 4.05-.729 6.09-.243 2.04-.486 4.09-.729 6.15-.243 2.06-.486 4.13-.729 6.21-.243 2.08-.486 4.17-.729 6.27-.243 2.1-.486 4.21-.729 6.33-.243 2.12-.486 4.25-.729 6.39-.243 2.14-.486 4.29-.729 6.45-.243 2.16-.486 4.33-.729 6.51-.243 2.18-.486 4.37-.729 6.57-.243 2.2-.486 4.41-.729 6.63-.243 2.22-.486 4.45-.729 6.69-.243 2.24-.486 4.49-.729 6.75-.243 2.26-.486 4.53-.729 6.81-.243 2.28-.486 4.57-.729 6.87-.243 2.3-.486 4.61-.729 6.93-.243 2.32-.486 4.65-.729 6.99-.243 2.34-.486 4.69-.729 7.05-.243 2.36-.486 4.73-.729 7.11-.243 2.38-.486 4.77-.729 7.17-.243 2.4-.486 4.81-.729 7.23-.243 2.42-.486 4.85-.729 7.29-.243 2.44-.486 4.89-.729 7.35-.243 2.46-.486 4.93-.729 7.41-.243 2.48-.486 4.97-.729 7.47-.243 2.5-.486 5.01-.729 7.53-.243 2.52-.486 5.05-.729 7.59-.243 2.54-.486 5.09-.729 7.65-.243 2.56-.486 5.13-.729 7.71-.243 2.58-.486 5.17-.729 7.77-.243 2.6-.486 5.21-.729 7.83-.243 2.62-.486 5.25-.729 7.89-.243 2.64-.486 5.29-.729 7.95-.243 2.66-.486 5.33-.729 8.01-.243 2.68-.486 5.37-.729 8.07-.243 2.7-.486 5.41-.729 8.13-.243 2.72-.486 5.45-.729 8.19-.243 2.74-.486 5.49-.729 8.25-.243 2.76-.486 5.53-.729 8.31-.243 2.78-.486 5.57-.729 8.37-.243 2.8-.486 5.61-.729 8.43-.243 2.82-.486 5.65-.729 8.49-.243 2.84-.486 5.69-.729 8.55-.243 2.86-.486 5.73-.729 8.61-.243 2.88-.486 5.77-.729 8.67-.243 2.9-.486 5.81-.729 8.73-.243 2.92-.486 5.85-.729 8.79-.243 2.94-.486 5.89-.729 8.85-.243 2.96-.486 5.93-.729 8.91-.243 2.98-.486 5.97-.729 8.97-.243 3-.486 6.01-.729 9.03-.243 3.02-.486 6.05-.729 9.09-.243 3.04-.486 6.09-.729 9.15-.243 3.06-.486 6.13-.729 9.21-.243 3.08-.486 6.17-.729 9.27-.243 3.1-.486 6.21-.729 9.33-.243 3.12-.486 6.25-.729 9.39-.243 3.14-.486 6.29-.729 9.45-.243 3.16-.486 6.33-.729 9.51-.243 3.18-.486 6.37-.729 9.57-.243 3.2-.486 6.41-.729 9.63-.243 3.22-.486 6.45-.729 9.69-.243 3.24-.486 6.49-.729 9.75-.243 3.26-.486 6.53-.729 9.81-.243 3.28-.486 6.57-.729 9.87-.243 3.3-.486 6.61-.729 9.93-.243 3.32-.486 6.65-.729 9.99-.243 3.34-.486 6.69-.729 10.05-.243 3.36-.486 6.73-.729 10.11-.243 3.38-.486 6.77-.729 10.17-.243 3.4-.486 6.81-.729 10.23-.243 3.42-.486 6.85-.729 10.29-.243 3.44-.486 6.89-.729 10.35-.243 3.46-.486 6.93-.729 10.41-.243 3.48-.486 6.97-.729 10.47-.243 3.5-.486 7.01-.729 10.53-.243 3.52-.486 7.05-.729 10.59-.243 3.54-.486 7.09-.729 10.65-.243 3.56-.486 7.13-.729 10.71-.243 3.58-.486 7.17-.729 10.77-.243 3.6-.486 7.21-.729 10.83-.243 3.62-.486 7.25-.729 10.89-.243 3.64-.486 7.29-.729 10.95-.243 3.66-.486 7.33-.729 11.01-.243 3.68-.486 7.37-.729 11.07-.243 3.7-.486 7.41-.729 11.13-.243 3.72-.486 7.45-.729 11.19-.243 3.74-.486 7.49-.729 11.25-.243 3.76-.486 7.53-.729 11.31-.243 3.78-.486 7.57-.729 11.37-.243 3.8-.486 7.61-.729 11.43-.243 3.82-.486 7.65-.729 11.49-.243 3.84-.486 7.69-.729 11.55-.243 3.86-.486 7.73-.729 11.61-.243 3.88-.486 7.77-.729 11.67-.243 3.9-.486 7.81-.729 11.73-.243 3.92-.486 7.85-.729 11.79-.243 3.94-.486 7.89-.729 11.85-.243 3.96-.486 7.93-.729 11.91-.243 3.98-.486 7.97-.729 11.97-.243 4-.486 8.01-.729 12.03-.243 4.02-.486 8.05-.729 12.09-.243 4.04-.486 8.09-.729 12.15-.243 4.06-.486 8.13-.729 12.21-.243 4.08-.486 8.17-.729 12.27-.243 4.1-.486 8.21-.729 12.33-.243 4.12-.486 8.25-.729 12.39-.243 4.14-.486 8.29-.729 12.45-.243 4.16-.486 8.33-.729 12.51-.243 4.18-.486 8.37-.729 12.57-.243 4.2-.486 8.41-.729 12.63-.243 4.22-.486 8.45-.729 12.69-.243 4.24-.486 8.49-.729 12.75-.243 4.26-.486 8.53-.729 12.81-.243 4.28-.486 8.57-.729 12.87-.243 4.3-.486 8.61-.729 12.93-.243 4.32-.486 8.65-.729 12.99-.243 4.34-.486 8.69-.729 13.05-.243 4.36-.486 8.73-.729 13.11-.243 4.38-.486 8.77-.729 13.17-.243 4.4-.486 8.81-.729 13.23-.243 4.42-.486 8.85-.729 13.29-.243 4.44-.486 8.89-.729 13.35-.243 4.46-.486 8.93-.729 13.41-.243 4.48-.486 8.97-.729 13.47-.243 4.5-.486 9.01-.729 13.53-.243 4.52-.486 9.05-.729 13.59-.243 4.54-.486 9.09-.729 13.65-.243 4.56-.486 9.13-.729 13.71-.243 4.58-.486 9.17-.729 13.77-.243 4.6-.486 9.21-.729 13.83-.243 4.62-.486 9.25-.729 13.89-.243 4.64-.486 9.29-.729 13.95-.243 4.66-.486 9.33-.729 14.01-.243 4.68-.486 9.37-.729 14.07-.243 4.7-.486 9.41-.729 14.13-.243 4.72-.486 9.45-.729 14.19-.243 4.74-.486 9.49-.729 14.25-.243 4.76-.486 9.53-.729 14.31-.243 4.78-.486 9.57-.729 14.37-.243 4.8-.486 9.61-.729 14.43-.243 4.82-.486 9.65-.729 14.49-.243 4.84-.486 9.69-.729 14.55-.243 4.86-.486 9.73-.729 14.61-.243 4.88-.486 9.77-.729 14.67-.243 4.9-.486 9.81-.729 14.73-.243 4.92-.486 9.85-.729 14.79-.243 4.94-.486 9.89-.729 14.85-.243 4.96-.486 9.93-.729 14.91-.243 4.98-.486 9.97-.729 14.97-.243 5-.486 10.01-.729 15.03-.243 5.02-.486 10.05-.729 15.09-.243 5.04-.486 10.09-.729 15.15-.243 5.06-.486 10.13-.729 15.21-.243 5.08-.486 10.17-.729 15.27-.243 5.1-.486 10.21-.729 15.33-.243 5.12-.486 10.25-.729 15.39-.243 5.14-.486 10.29-.729 15.45-.243 5.16-.486 10.33-.729 15.51-.243 5.18-.486 10.37-.729 15.57-.243 5.2-.486 10.41-.729 15.63-.243 5.22-.486 10.45-.729 15.69-.243 5.24-.486 10.49-.729 15.75-.243 5.26-.486 10.53-.729 15.81-.243 5.28-.486 10.57-.729 15.87-.243 5.3-.486 10.61-.729 15.93-.243 5.32-.486 10.65-.729 15.99-.243 5.34-.486 10.69-.729 16.05-.243 5.36-.486 10.73-.729 16.11-.243 5.38-.486 10.77-.729 16.17-.243 5.4-.486 10.81-.729 16.23-.243 5.42-.486 10.85-.729 16.29-.243 5.44-.486 10.89-.729 16.35-.243 5.46-.486 10.93-.729 16.41-.243 5.48-.486 10.97-.729 16.47-.243 5.5-.486 11.01-.729 16.53-.243 5.52-.486 11.05-.729 16.59-.243 5.54-.486 11.09-.729 16.65-.243 5.56-.486 11.13-.729 16.71-.243 5.58-.486 11.17-.729 16.77-.243 5.6-.486 11.21-.729 16.83-.243 5.62-.486 11.25-.729 16.89-.243 5.64-.486 11.29-.729 16.95-.243 5.66-.486 11.33-.729 17.01-.243 5.68-.486 11.37-.729 17.07-.243 5.7-.486 11.41-.729 17.13-.243 5.72-.486 11.45-.729 17.19-.243 5.74-.486 11.49-.729 17.25-.243 5.76-.486 11.53-.729 17.31-.243 5.78-.486 11.57-.729 17.37-.243 5.8-.486 11.61-.729 17.43-.243 5.82-.486 11.65-.729 17.49-.243 5.84-.486 11.69-.729 17.55-.243 5.86-.486 11.73-.729 17.61-.243 5.88-.486 11.77-.729 17.67-.243 5.9-.486 11.81-.729 17.73-.243 5.92-.486 11.85-.729 17.79-.243 5.94-.486 11.89-.729 17.85-.243 5.96-.486 11.93-.729 17.91-.243 5.98-.486 11.97-.729 17.97-.243 6-.486 12.01-.729 18.03-.243 6.02-.486 12.05-.729 18.09-.243 6.04-.486 12.09-.729 18.15-.243 6.06-.486 12.13-.729 18.21-.243 6.08-.486 12.17-.729 18.27-.243 6.1-.486 12.21-.729 18.33-.243 6.12-.486 12.25-.729 18.39-.243 6.14-.486 12.29-.729 18.45-.243 6.16-.486 12.33-.729 18.51-.243 6.18-.486 12.37-.729 18.57-.243 6.2-.486 12.41-.729 18.63-.243 6.22-.486 12.45-.729 18.69-.243 6.24-.486 12.49-.729 18.75-.243 6.26-.486 12.53-.729 18.81-.243 6.28-.486 12.57-.729 18.87-.243 6.3-.486 12.61-.729 18.93-.243 6.32-.486 12.65-.729 18.99-.243 6.34-.486 12.69-.729 19.05-.243 6.36-.486 12.73-.729 19.11-.243 6.38-.486 12.77-.729 19.17-.243 6.4-.486 12.81-.729 19.23-.243 6.42-.486 12.85-.729 19.29-.243 6.44-.486 12.89-.729 19.35-.243 6.46-.486 12.93-.729 19.41-.243 6.48-.486 12.97-.729 19.47-.243 6.5-.486 13.01-.729 19.53-.243 6.52-.486 13.05-.729 19.59-.243 6.54-.486 13.09-.729 19.65-.243 6.56-.486 13.13-.729 19.71-.243 6.58-.486 13.17-.729 19.77-.243 6.6-.486 13.21-.729 19.83-.243 6.62-.486 13.25-.729 19.89-.243 6.64-.486 13.29-.729 19.95-.243 6.66-.486 13.33-.729 20.01-.243 6.68-.486 13.37-.729 20.07-.243 6.7-.486 13.41-.729 20.13-.243 6.72-.486 13.45-.729 20.19-.243 6.74-.486 13.49-.729 20.25-.243 6.76-.486 13.53-.729 20.31-.243 6.78-.486 13.57-.729 20.37-.243 6.8-.486 13.61-.729 20.43-.243 6.82-.486 13.65-.729 20.49-.243 6.84-.486 13.69-.729 20.55-.243 6.86-.486 13.73-.729 20.61-.243 6.88-.486 13.77-.729 20.67-.243 6.9-.486 13.81-.729 20.73-.243 6.92-.486 13.85-.729 20.79-.243 6.94-.486 13.89-.729 20.85-.243 6.96-.486 13.93-.729 20.91-.243 6.98-.486 13.97-.729 20.97-.243 7-.486 14.01-.729 21.03-.243 7.02-.486 14.05-.729 21.09-.243 7.04-.486 14.09-.729 21.15-.243 7.06-.486 14.13-.729 21.21-.243 7.08-.486 14.17-.729 21.27-.243 7.1-.486 14.21-.729 21.33-.243 7.12-.486 14.25-.729 21.39-.243 7.14-.486 14.29-.729 21.45-.243 7.16-.486 14.33-.729 21.51-.243 7.18-.486 14.37-.729 21.57-.243 7.2-.486 14.41-.729 21.63-.243 7.22-.486 14.45-.729 21.69-.243 7.24-.486 14.49-.729 21.75-.243 7.26-.486 14.53-.729 21.81-.243 7.28-.486 14.57-.729 21.87-.243 7.3-.486 14.61-.729 21.93-.243 7.32-.486 14.65-.729 21.99-.243 7.34-.486 14.69-.729 22.05-.243 7.36-.486 14.73-.729 22.11-.243 7.38-.486 14.77-.729 22.17-.243 7.4-.486 14.81-.729 22.23-.243 7.42-.486 14.85-.729 22.29-.243 7.44-.486 14.89-.729 22.35-.243 7.46-.486 14.93-.729 22.41-.243 7.48-.486 14.97-.729 22.47-.243 7.5-.486 15.01-.729 22.53-.243 7.52-.486 15.05-.729 22.59-.243 7.54-.486 15.09-.729 22.65-.243 7.56-.486 15.13-.729 22.71-.243 7.58-.486 15.17-.729 22.77-.243 7.6-.486 15.21-.729 22.83-.243 7.62-.486 15.25-.729 22.89-.243 7.64-.486 15.29-.729 22.95-.243 7.66-.486 15.33-.729 23.01-.243 7.68-.486 15.37-.729 23.07-.243 7.7-.486 15.41-.729 23.13-.243 7.72-.486 15.45-.729 23.19-.243 7.74-.486 15.49-.729 23.25-.243 7.76-.486 15.53-.729 23.31-.243 7.78-.486 15.57-.729 23.37-.243 7.8-.486 15.61-.729 23.43-.243 7.82-.486 15.65-.729 23.49-.243 7.84-.486 15.69-.729 23.55-.243 7.86-.486 15.73-.729 23.61-.243 7.88-.486 15.77-.729 23.67-.243 7.9-.486 15.81-.729 23.73-.243 7.92-.486 15.85-.729 23.79-.243 7.94-.486 15.89-.729 23.85-.243 7.96-.486 15.93-.729 23.91-.243 7.98-.486 15.97-.729 23.97-.243 8-.486 16.01-.729 24.03-.243 8.02-.486 16.05-.729 24.09-.243 8.04-.486 16.09-.729 24.15-.243 8.06-.486 16.13-.729 24.21-.243 8.08-.486 16.17-.729 24.27-.243 8.1-.486 16.21-.729 24.33-.243 8.12-.486 16.25-.729 24.39-.243 8.14-.486 16.29-.729 24.45-.243 8.16-.486 16.33-.729 24.51-.243 8.18-.486 16.37-.729 24.57-.243 8.2-.486 16.41-.729 24.63-.243 8.22-.486 16.45-.729 24.69-.243 8.24-.486 16.49-.729 24.75-.243 8.26-.486 16.53-.729 24.81-.243 8.28-.486 16.57-.729 24.87-.243 8.3-.486 16.61-.729 24.93-.243 8.32-.486 16.65-.729 24.99-.243 8.34-.486 16.69-.729 25.05-.243 8.36-.486 16.73-.729 25.11-.243 8.38-.486 16.77-.729 25.17-.243 8.4-.486 16.81-.729 25.23-.243 8.42-.486 16.85-.729 25.29-.243 8.44-.486 16.89-.729 25.35-.243 8.46-.486 16.93-.729 25.41-.243 8.48-.486 16.97-.729 25.47-.243 8.5-.486 17.01-.729 25.53-.243 8.52-.486 17.05-.729 25.59-.243 8.54-.486 17.09-.729 25.65-.243 8.56-.486 17.13-.729 25.71-.243 8.58-.486 17.17-.729 25.77-.243 8.6-.486 17.21-.729 25.83-.243 8.62-.486 17.25-.729 25.89-.243 8.64-.486 17.29-.729 25.95-.243 8.66-.486 17.33-.729 26.01-.243 8.68-.486 17.37-.729 26.07-.243 8.7-.486 17.41-.729 26.13-.243 8.72-.486 17.45-.729 26.19-.243 8.74-.486 17.49-.729 26.25-.243 8.76-.486 17.53-.729 26.31-.243 8.78-.486 17.57-.729 26.37-.243 8.8-.486 17.61-.729 26.43-.243 8.82-.486 17.65-.729 26.49-.243 8.84-.486 17.69-.729 26.55-.243 8.86-.486 17.73-.729 26.61-.243 8.88-.486 17.77-.729 26.67-.243 8.9-.486 17.81-.729 26.73-.243 8.92-.486 17.85-.729 26.79-.243 8.94-.486 17.89-.729 26.85-.243 8.96-.486 17.93-.729 26.91-.243 8.98-.486 17.97-.729 26.97-.243 9-.486 18.01-.729 27.03-.243 9.02-.486 18.05-.729 27.09-.243 9.04-.486 18.09-.729 27.15-.243 9.06-.486 18.13-.729 27.21-.243 9.08-.486 18.17-.729 27.27-.243 9.1-.486 18.21-.729 27.33-.243 9.12-.486 18.25-.729 27.39-.243 9.14-.486 18.29-.729 27.45-.243 9.16-.486 18.33-.729 27.51-.243 9.18-.486 18.37-.729 27.57-.243 9.2-.486 18.41-.729 27.63-.243 9.22-.486 18.45-.729 27.69-.243 9.24-.486 18.49-.729 27.75-.243 9.26-.486 18.53-.729 27.81-.243 9.28-.486 18.57-.729 27.87-.243 9.3-.486 18.61-.729 27.93-.243 9.32-.486 18.65-.729 27.99-.243 9.34-.486 18.69-.729 28.05-.243 9.36-.486 18.73-.729 28.11-.243 9.38-.486 18.77-.729 28.17-.243 9.4-.486 18.81-.729 28.23-.243 9.42-.486 18.85-.729 28.29-.243 9.44-.486 18.89-.729 28.35-.243 9.46-.486 18.93-.729 28.41-.243 9.48-.486 18.97-.729 28.47-.243 9.5-.486 19.01-.729 28.53-.243 9.52-.486 19.05-.729 28.59-.243 9.54-.486 19.09-.729 28.65-.243 9.56-.486 19.13-.729 28.71-.243 9.58-.486 19.17-.729 28.77-.243 9.6-.486 19.21-.729 28.83-.243 9.62-.486 19.25-.729 28.89-.243 9.64-.486 19.29-.729 28.95-.243 9.66-.486 19.33-.729 29.01-.243 9.68-.486 19.37-.729 29.07-.243 9.7-.486 19.41-.729 29.13-.243 9.72-.486 19.45-.729 29.19-.243 9.74-.486 19.49-.729 29.25-.243 9.76-.486 19.53-.729 29.31-.243 9.78-.486 19.57-.729 29.37-.243 9.8-.486 19.61-.729 29.43-.243 9.82-.486 19.65-.729 29.49-.243 9.84-.486 19.69-.729 29.55-.243 9.86-.486 19.73-.729 29.61-.243 9.88-.486 19.77-.729 29.67-.243 9.9-.486 19.81-.729 29.73-.243 9.92-.486 19.85-.729 29.79-.243 9.94-.486 19.89-.729 29.85-.243 9.96-.486 19.93-.729 29.91-.243 9.98-.486 19.97-.729 29.97-.243 10-.486 20.01-.729 30.03-.243 10.02-.486 20.05-.729 30.09-.243 10.04-.486 20.09-.729 30.15-.243 10.06-.486 20.13-.729 30.21-.243 10.08-.486 20.17-.729 30.27-.243 10.1-.486 20.21-.729 30.33-.243 10.12-.486 20.25-.729 30.39-.243 10.14-.486 20.29-.729 30.45-.243 10.16-.486 20.33-.729 30.51-.243 10.18-.486 20.37-.729 30.57-.243 10.2-.486 20.41-.729 30.63-.243 10.22-.486 20.45-.729 30.69-.243 10.24-.486 20.49-.729 30.75-.243 10.26-.486 20.53-.729 30.81-.243 10.28-.486 20.57-.729 30.87-.243 10.3-.486 20.61-.729 30.93-.243 10.32-.486 20.65-.729 30.99-.243 10.34-.486 20.69-.729 31.05-.243 10.36-.486 20.73-.729 31.11-.243 10.38-.486 20.77-.729 31.17-.243 10.4-.486 20.81-.729 31.23-.243 10.42-.486 20.85-.729 31.29-.243 10.44-.486 20.89-.729 31.35-.243 10.46-.486 20.93-.729 31.41-.243 10.48-.486 20.97-.729 31.47-.243 10.5-.486 21.01-.729 31.53-.243 10.52-.486 21.05-.729 31.59-.243 10.54-.486 21.09-.729 31.65-.243 10.56-.486 21.13-.729 31.71-.243 10.58-.486 21.17-.729 31.77-.243 10.6-.486 21.21-.729 31.83-.243 10.62-.486 21.25-.729 31.89-.243 10.64-.486 21.29-.729 31.95-.243 10.66-.486 21.33-.729 32.01-.243 10.68-.486 21.37-.729 32.07-.243 10.7-.486 21.41-.729 32.13-.243 10.72-.486 21.45-.729 32.19-.243 10.74-.486 21.49-.729 32.25-.243 10.76-.486 21.53-.729 32.31-.243 10.78-.486 21.57-.729 32.37-.243 10.8-.486 21.61-.729 32.43-.243 10.82-.486 21.65-.729 32.49-.243 10.84-.486 21.69-.729 32.55-.243 10.86-.486 21.73-.729 32.61-.243 10.88-.486 21.77-.729 32.67-.243 10.9-.486 21.81-.729 32.73-.243 10.92-.486 21.85-.729 32.79-.243 10.94-.486 21.89-.729 32.85-.243 10.96-.486 21.93-.729 32.91-.243 10.98-.486 21.97-.729 32.97-.243 11-.486 22.01-.729 33.03-.243 11.02-.486 22.05-.729 33.09-.243 11.04-.486 22.09-.729 33.15-.243 11.06-.486 22.13-.729 33.21-.243 11.08-.486 22.17-.729 33.27-.243 11.1-.486 22.21-.729 33.33-.243 11.12-.486 22.25-.729 33.39-.243 11.14-.486 22.29-.729 33.45-.243 11.16-.486 22.33-.729 33.51-.243 11.18-.486 22.37-.729 33.57-.243 11.2-.486 22.41-.729 33.63-.243 11.22-.486 22.45-.729 33.69-.243 11.24-.486 22.49-.729 33.75-.243 11.26-.486 22.53-.729 33.81-.243 11.28-.486 22.57-.729 33.87-.243 11.3-.486 22.61-.729 33.93-.243 11.32-.486 22.65-.729 33.99-.243 11.34-.486 22.69-.729 34.05-.243 11.36-.486 22.73-.729 34.11-.243 11.38-.486 22.77-.729 34.17-.243 11.4-.486 22.81-.729 34.23-.243 11.42-.486 22.85-.729 34.29-.243 11.44-.486 22.89-.729 34.35-.243 11.46-.486 22.93-.729 34.41-.243 11.48-.486 22.97-.729 34.47-.243 11.5-.486 23.01-.729 34.53-.243 11.52-.486 23.05-.729 34.59-.243 11.54-.486 23.09-.729 34.65-.243 11.56-.486 23.13-.729 34.71-.243 11.58-.486 23.17-.729 34.77-.243 11.6-.486 23.21-.729 34.83-.243 11.62-.486 23.25-.729 34.89-.243 11.64-.486 23.29-.729 34.95-.243 11.66-.486 23.33-.729 35.01-.243 11.68-.486 23.37-.729 35.07-.243 11.7-.486 23.41-.729 35.13-.243 11.72-.486 23.45-.729 35.19-.243 11.74-.486 23.49-.729 35.25-.243 11.76-.486 23.53-.729 35.31-.243 11.78-.486 23.57-.729 35.37-.243 11.8-.486 23.61-.729 35.43-.243 11.82-.486 23.65-.729 35.49-.243 11.84-.486 23.69-.729 35.55-.243 11.86-.486 23.73-.729 35.61-.243 11.88-.486 23.77-.729 35.67-.243 11.9-.486 23.81-.729 35.73-.243 11.92-.486 23.85-.729 35.79-.243 11.94-.486 23.89-.729 35.85-.243 11.96-.486 23.93-.729 35.91-.243 11.98-.486 23.97-.729 35.97-.243 12-.486 24.01-.729 36.03z"/></svg>`;
          const links = [];
          if (wa) links.push(`<a class="sns-logo" href="https://wa.me/${wa}" target="_blank" rel="noopener" aria-label="${t("contactWhatsapp")}"><span class="sns-logo-icon sns-logo-whatsapp">${logos.whatsapp}</span></a>`);
          if (tg) links.push(`<a class="sns-logo" href="https://t.me/${escape(tg)}" target="_blank" rel="noopener" aria-label="${t("contactTelegram")}"><span class="sns-logo-icon sns-logo-telegram">${logos.telegram}</span></a>`);
          if (kakao) links.push(`<a class="sns-logo" href="https://kakaokn.com/${escape(kakao)}" target="_blank" rel="noopener" aria-label="KakaoTalk"><span class="sns-logo-icon sns-logo-kakao">${logos.kakao}</span></a>`);
          if (line) links.push(`<a class="sns-logo" href="https://lin.ee/${escape(line)}" target="_blank" rel="noopener" aria-label="LINE"><span class="sns-logo-icon sns-logo-line">${logos.line}</span></a>`);
          return links.length ? `<div class="sns-book-row">${links.join("")}</div>` : "";
        })()}
        ${profile(member, context)}
        ${member.qa?.length ? `<section class="panel cast-qa"><h2>${t("castQa")}</h2><dl>
          ${member.qa.map((item) => `<div><dt>${escape(trField(item, "q", lang))}</dt><dd>${escape(trField(item, "a", lang))}</dd></div>`).join("")}
        </dl></section>` : ""}
        <section class="panel"><h2>${t("schedule")}</h2>
          <table class="price-table"><tbody>${nextDates(day).map((date) => {
            const shift = shiftForDate(member, date);
            const range = shift ? `${shift.start}–${shift.end}` : "";
            /* v76: a shift with bookable times links to this cast's
               booking with the date preselected (the same test and the
               same URL shape the roster cards' Book buttons use). */
            const bookable = shift && bookingTimes(member, date.date, day, wallet.reservations).length;
            return `<tr><th scope="row">${dateLabel(date.date, lang, { weekday: "short", month: "short", day: "numeric" })}</th>
              <td>${bookable ? `<a class="sched-book-link" href="${escape(url("booking", { cast: member.id, date: date.date }))}" data-route aria-label="${escape(t("book"))} · ${escape(dateLabel(date.date, lang))} ${escape(range)}">${range}</a>` : shift ? range : t("off")}</td></tr>`;
          }).join("")}</tbody></table>
        </section>
        ${detailPricing(context)}
        ${detailShopInfo(context)}
        ${detailListingLinks(context)}
        ${posts.length ? `<section class="panel"><h2>${t("posts")}</h2><ul class="thumbnail-grid">
          ${posts.map((post) => `<li>${photo({ src: post.thumbnail, label: t(post.type), shape: "square" })}</li>`).join("")}
        </ul></section>` : ""}
        ${limitedSection(context)}
        ${diaryPosts.length ? `<section class="panel cast-diary"><h2>${t("diaryTitle")}</h2>${diaryFeed(diaryPosts, context, "h3")}</section>` : ""}
        ${castReviews(context)}
      </div>
    </div>
    <aside class="fixed-cta" aria-label="${t("booking")}">
      <div class="container cta-inner"><strong>${fromPrice(member.prices, context)}</strong>
        ${buttonLink(url("booking", { cast: member.id }), t("book"))}
        ${buttonLink(url("messages", { cast: member.id }), t("message"), "light")}
      </div>
    </aside>
  </main>`;
}

function points(context) {
  const { t, lang, wallet, ui } = context;
  return `<main id="main" class="container content-page narrow-page">
    ${breadcrumbs(context, [homeSegment(context), [null, t("buyPoints")]])}
    ${pageTitle(t("buyPoints"))}
    <section class="panel">
      <div class="balance"><span>${t("pointsLabel")}</span><strong>${t("points", { count: wallet.points })}</strong></div>
      <p class="muted">${t("mockPurchase")}</p>
      ${paymentOptions(ui.pointMethod, context)}
      ${ui.notice ? `<p class="notice" role="status">${t("pointsAdded", { count: ui.notice })}</p>` : ""}
      <ul class="record-list">${pointPacks.map((pack) => `<li class="record">
        <div><strong>${t("pointPack", { count: pack.points })}</strong><span>${currency(pack.price, lang)}</span></div>
        <button type="button" class="button button--primary" data-action="purchase" data-pack="${pack.points}" ${ui.pointMethod ? "" : "disabled"}
          aria-label="${t("purchase")} · ${t("pointPack", { count: pack.points })}">${t("purchase")}</button>
      </li>`).join("")}</ul>
    </section>
  </main>`;
}

function option(name, value, label, selected, required = false) {
  return `<label class="option">
    <input type="radio" name="${name}" value="${escape(value)}" ${selected ? "checked" : ""} ${required ? "required" : ""}>
    <span>${escape(label)}</span>
  </label>`;
}

function selection(booking, context) {
  const { t, day, member, wallet } = context;
  const times = bookingTimes(member, booking.date, day, wallet.reservations);
  return `<form data-form="booking" class="panel booking-form">
    ${booking.error ? `<p class="error-notice" role="alert">${t(booking.error)}</p>` : ""}
    ${calendarFields(booking, context)}
    <fieldset><legend>${t("courseLabel")}</legend><div class="choice-row">
      ${option("course", "60", t("course"), true, true)}
    </div></fieldset>
    <fieldset><legend>${t("place")}</legend><div class="choice-row">
      ${["hotel", "homeLocation"].map((place) => option("place", place, t(place), booking.place === place, true)).join("")}
    </div></fieldset>
    <button class="button button--primary button--large" ${times.length ? "" : "disabled"}>${t("reviewBooking")}</button>
  </form>`;
}

function bookingDetails(booking, context) {
  const { t, lang, member } = context;
  return `<table class="price-table"><tbody>
    <tr><th scope="row">${t("selectCast")}</th><td>${escape(personName(member, lang))}${shopBracket(member, context)}</td></tr>
    <tr><th scope="row">${t("date")}</th><td>${dateLabel(booking.date, lang)}</td></tr>
    <tr><th scope="row">${t("time")}</th><td>${booking.time} ${t("timezone")}</td></tr>
    <tr><th scope="row">${t("place")}</th><td>${t(booking.place)}</td></tr>
    ${paymentLabel(booking.method, t) ? `<tr><th scope="row">${t("paymentMethod")}</th><td class="record-payment">${paymentLabel(booking.method, t)}</td></tr>` : ""}
  </tbody></table>`;
}

/* v76: the shop-level booking entry. The booking flow itself is
   cast-based, so this is the step in front of it, reached from the
   availability matrix cells (◎ / ○) in the shop blocks: it lists the
   shop's casts who actually have bookable times on the requested date
   — bookingTimes is the same test the booking page itself applies —
   each with a Book link into the existing flow with the date
   preselected. When nobody is bookable that day it shows the same
   no-slots note the booking page uses; the breadcrumb leads back to
   the shop page. */
function shopBookingPage(context, shop) {
  const { t, lang, url, day, wallet, members } = context;
  const date = context.date && context.date >= day.date ? context.date : day.date;
  const target = japanTime(new Date(`${date}T12:00:00+09:00`));
  const byId = new Map((members ?? []).map((member) => [member.id, member]));
  const entries = (shop.cast ?? [])
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((member) => ({
      member,
      shift: shiftForDate(member, target),
      times: bookingTimes(member, date, day, wallet.reservations),
    }))
    .filter(({ times }) => times.length);
  const shopName = localLabel(shop.name, lang);
  return `<main id="main" class="container content-page narrow-page">
    ${breadcrumbs(context, [homeSegment(context), [url("shop", { shop: shop.id }), shopName], [null, t("booking")]])}
    ${pageTitle(t("booking"))}
    <ol class="progress">
      ${["stepSelect", "stepReview", "stepComplete"].map((label, index) => `<li
        class="${index === 0 ? "reached" : ""}"
        ${index === 0 ? 'aria-current="step"' : ""}>
        <span>${index + 1}</span>${t(label)}
      </li>`).join("")}
    </ol>
    <section class="panel shop-booking">
      <h2>${escape(shopName)}</h2>
      <p class="slot-date">${dateLabel(date, lang)}</p>
      <h3 class="shop-booking-cast">${t("selectCast")}</h3>
      ${entries.length ? `<ul class="shop-book-list">${entries.map(({ member, shift, times }) => {
        const name = personName(member, lang);
        const source = (member.media?.photos ?? []).find((photoName) => photoSource(photoName));
        return `<li class="shop-book-row">
          <a class="shop-book-main" href="${escape(url("detail", { cast: member.id }))}" data-route>
            ${photo({ src: source, alt: name, label: t("photo"), shape: "square", thumb: true })}
            <span class="shop-book-copy"><strong>${escape(name)}</strong>
            <span class="shop-book-shift">${shift ? `${shift.start}–${shift.end} · ` : ""}${escape(t("availableFrom", { time: times[0] }))}</span></span>
          </a>
          ${buttonLink(url("booking", { cast: member.id, date }), t("book"))}
        </li>`;
      }).join("")}</ul>`
      : `<p class="muted">${t("noSlots")}</p>`}
    </section>
  </main>`;
}

function bookingPage(context) {
  const { t, member, ui, day, date, url, wallet, lang } = context;
  if (!member) {
    /* v76: a booking URL carrying a shop but no cast (the availability
       matrix links here) opens that shop's booking entry instead of
       the missing-cast page. */
    const entry = context.shops?.find(({ id }) => id === context.shop);
    return entry ? shopBookingPage(context, entry) : missingCast(context);
  }
  if (ui.booking?.cast !== member.id) {
    const selected = bookingTimes(member, date, day, wallet.reservations).length ? date : "";
    ui.booking = { cast: member.id, date: selected, month: (selected || day.date).slice(0, 7),
      time: "", place: "", method: "", step: 1 };
  }
  const booking = ui.booking;
  if (booking.step === 1 && booking.date && booking.date < day.date) {
    booking.date = "";
    booking.time = "";
  }
  return `<main id="main" class="container content-page narrow-page">
    ${breadcrumbs(context, [homeSegment(context), [url("detail", { cast: member.id }), personName(member, lang)], [null, t("booking")]])}
    ${pageTitle(t("booking"))}
    <ol class="progress">
      ${["stepSelect", "stepReview", "stepComplete"].map((label, index) => `<li
        class="${index + 1 <= booking.step ? "reached" : ""}"
        ${index + 1 === booking.step ? 'aria-current="step"' : ""}>
        <span>${index + 1}</span>${t(label)}
      </li>`).join("")}
    </ol>
    ${booking.step === 1 ? selection(booking, context) : `
      <section class="panel booking-review">
        <h2>${t(booking.step === 2 ? "stepReview" : "bookingComplete")}</h2>
        ${booking.step === 3 ? `<p class="notice">${t("bookingNumber", { id: booking.id })}</p>` : ""}
        ${bookingDetails(booking, context)}
        ${priceTable(booking.prices ?? member.prices, context)}
        ${booking.step === 2 ? `${paymentOptions(booking.method, context, booking.busy)}
        <div class="button-row">
          <button class="button button--light" type="button" data-action="editBooking" ${booking.busy ? "disabled" : ""}>${t("editBooking")}</button>
          <button class="button button--primary" type="button" data-action="confirmBooking" ${booking.busy || !booking.method ? "disabled" : ""}>${t("confirmBooking")}</button>
        </div>` : buttonLink(url("account", { tab: "reservations" }), t("viewReservations"))}
      </section>`}
  </main>`;
}

export function flowPage(context) {
  const pages = { detail, gacha: gachaPage, points, booking: bookingPage };
  return pages[context.view](context);
}

export function flowChange(control, context) {
  if (control.dataset.field === "drawEffect") drawSettingChanged(control);
  const { ui, render, go, url } = context;
  if (control.dataset.field === "gachaCast") {
    ui.drawError = "";
    go(url("gacha", { cast: control.value }), '[data-field="gachaCast"]');
  }
  if (control.dataset.field === "collectionOrder") {
    ui.collectionOrder = control.value;
    render('[data-field="collectionOrder"]');
  }
  if (control.checked && control.name === "payment" && paymentLabel(control.value, context.t)) {
    if (ui.cg?.step === "confirm") { ui.cg.method = control.value; render('[name="payment"]:checked'); return; }
    if (context.view === "points") ui.pointMethod = control.value;
    if (context.view === "booking" && ui.booking?.step === 2 && !ui.booking.busy) ui.booking.method = control.value;
    render('[name="payment"]:checked');
    return;
  }
  if (context.view === "booking" && ui.booking?.step === 1 && control.checked
    && (control.name === "time" || control.name === "place")) {
    ui.booking[control.name] = control.value;
  }
}

export function flowSubmit(form, context) {
  const { ui, member, day, render, wallet } = context;
  if (form.dataset.form !== "booking" || ui.booking?.step !== 1) return;
  const selection = new FormData(form);
  const available = bookingTimes(member, ui.booking.date, day, wallet.reservations);
  const place = selection.get("place");
  if (!available.includes(selection.get("time")) || !["hotel", "homeLocation"].includes(place)) {
    ui.booking.error = "bookingUnavailable";
    render("#page-title");
    return;
  }
  ui.booking.time = selection.get("time");
  ui.booking.place = place;
  ui.booking.step = 2;
  render("#page-title");
  window.scrollTo(0, 0);
}

export async function flowAction(action, control, context) {
  const { ui, member, transact, render, t, url, lang } = context;
  if (action === "slide" && member) {
    ui.slide = Number(control.dataset.index);
    render(`[data-action="slide"][data-index="${ui.slide}"]`);
  } else if (action === "favorite" && member) {
    await transact((state) => {
      state.favorites = state.favorites.includes(member.id)
        ? state.favorites.filter((id) => id !== member.id) : [...state.favorites, member.id];
    });
    render('[data-action="favorite"]');
  } else if (action === "detailShare" && member) {
    /* v60: share this cast's own page (personal page). Uses the shared
       shareLink helper (Web Share API, then clipboard); on copy the
       button label briefly flips to the existing linkCopied string. */
    const shareURL = new URL(url("detail", { cast: member.id }), location.href).href;
    await shareLink(shareURL, personName(member, lang), () => {
      const label = control.textContent;
      control.textContent = t("linkCopied");
      setTimeout(() => { if (control.isConnected) control.textContent = label; }, 2000);
    });
  } else if (action === "purchase") {
    const pack = pointPacks.find(({ points }) => points === Number(control.dataset.pack));
    const method = ui.pointMethod;
    if (!pack || !paymentLabel(method, t)) return;
    control.disabled = true;
    await transact((state) => {
      state.points += pack.points;
      state.history.push({ type: "points", timestamp: Date.now(), pack: `points-${pack.points}`,
        points: pack.points, price: pack.price, method });
    });
    ui.notice = pack.points;
    render(`[data-pack="${pack.points}"]`);
  } else if (action.startsWith("course")) {
    await courseAction(action, control, context);
  } else if (action === "draw") {
    await drawRewards(control, context);
  } else if (action === "drawPool" || action === "drawFree") {
    await drawPool(control, context);
  } else if (action === "bookingMonth" || action === "bookingDate") {
    calendarAction(action, control, context);
  } else if (action === "editBooking" && ui.booking?.step === 2) {
    ui.booking.step = 1;
    render("#page-title");
  } else if (action === "confirmBooking" && ui.booking?.step === 2 && !ui.booking.busy && paymentLabel(ui.booking.method, t)) {
    const booking = ui.booking;
    booking.busy = true;
    render();
    const result = await transact((state) => {
      if (!bookingTimes(member, booking.date, japanTime(), state.reservations).includes(booking.time)) return false;
      const reservation = { cast: member.id, id: crypto.randomUUID().slice(0, 8).toUpperCase(),
        date: booking.date, time: booking.time, place: booking.place, method: booking.method,
        prices: member.prices, status: "confirmed" };
      state.reservations.push(reservation);
      return reservation;
    });
    Object.assign(booking, result ? { ...result, step: 3, busy: false }
      : { step: 1, busy: false, error: "bookingUnavailable", time: "" });
    render("#page-title");
  }
}
