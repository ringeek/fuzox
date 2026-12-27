import { adminCastLinks, assetURL, breadcrumbs, buttonLink, cleanEventText, cleanEventTitle, currency, dateLabel, dedupeEventBody, escape, fromPrice, genreSlugOf, homeSegment, icon, memberShop, pageTitle, personName, photo, photoSource, priceGroups, priceTable, rating, shopBracket, couponCard, couponDeal } from "./components.js";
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
          /* v64: foreign-guest booking channels (WhatsApp / Telegram /
             KakaoTalk / LINE) shown above the Book & Message CTA.
             Data from the cast's shop (shops.json). Shown only when at
             least one channel is published. */
          const { shops } = context;
          const shop = shops?.find(({ id }) => id === member.shopId);
          if (!shop) return "";
          const wa = String(shop.whatsapp ?? "").replace(/[^0-9]/g, "");
          const tg = String(shop.telegram ?? "").replace(/^@/, "").trim();
          const kakao = String(shop.kakao ?? "").trim();
          const line = String(shop.line ?? "").trim();
          const links = [];
          if (wa) links.push(`<a class="button button--light sns-book" href="https://wa.me/${wa}" target="_blank" rel="noopener" aria-label="${t("contactWhatsapp")}">${t("contactWhatsapp")}</a>`);
          if (tg) links.push(`<a class="button button--light sns-book" href="https://t.me/${escape(tg)}" target="_blank" rel="noopener" aria-label="${t("contactTelegram")}">${t("contactTelegram")}</a>`);
          if (kakao) links.push(`<a class="button button--light sns-book" href="https://kakaokn.com/${escape(kakao)}" target="_blank" rel="noopener" aria-label="KakaoTalk">KakaoTalk</a>`);
          if (line) links.push(`<a class="button button--light sns-book" href="https://lin.ee/${escape(line)}" target="_blank" rel="noopener" aria-label="LINE">LINE</a>`);
          return links.length ? `<div class="sns-book-row">${links.join("")}</div>` : "";
        })()}
        ${profile(member, context)}
        ${member.qa?.length ? `<section class="panel cast-qa"><h2>${t("castQa")}</h2><dl>
          ${member.qa.map((item) => `<div><dt>${escape(trField(item, "q", lang))}</dt><dd>${escape(trField(item, "a", lang))}</dd></div>`).join("")}
        </dl></section>` : ""}
        <section class="panel"><h2>${t("schedule")}</h2>
          <table class="price-table"><tbody>${nextDates(day).map((date) => {
            const shift = shiftForDate(member, date);
            return `<tr><th scope="row">${dateLabel(date.date, lang, { weekday: "short", month: "short", day: "numeric" })}</th>
              <td>${shift ? `${shift.start}–${shift.end}` : t("off")}</td></tr>`;
          }).join("")}</tbody></table>
        </section>
        ${detailPricing(context)}
        ${detailShopInfo(context)}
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
        ${(() => {
          const { shops } = context;
          const shop = shops?.find(({ id }) => id === member.shopId);
          return shop?.whatsapp
            ? `<a class="button button--light cta-chat-link" href="https://wa.me/${String(shop.whatsapp).replace(/[^0-9]/g, "")}" target="_blank" rel="noopener">${t("contactWhatsapp")}</a>`
            : "";
        })()}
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

function bookingPage(context) {
  const { t, member, ui, day, date, url, wallet, lang } = context;
  if (!member) return missingCast(context);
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
