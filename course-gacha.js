import { assetURL, avatar, currency, dateLabel, escape, personName, photo, photoSource } from "./components.js";
import { noPhoto } from "./directory.js";
import { paymentLabel, paymentOptions } from "./payment.js";

/* ---------- v54: per-shop course gacha (two machine types) ----------
   Both machines are built from a shop's real price data only. A shop is
   eligible when it publishes a price table and a standard 60-minute
   course price can be derived from that real data:

   1. priceTable: the standard/basic 60-minute course row (discount,
      delivery, trial and event rows are not the standard course).
   2. Otherwise the shop's published standard 60-minute price recorded
      in prices.course, but only when the shop's own priceNote documents
      that exact 60-minute price (official-site notation).

   Type 1 "omakase": regular price minus a flat JPY 3,000 (the discount
   for leaving the cast to the shop — no nomination). One cast member of
   the shop is drawn at random from the shop's whole roster.
   Type 2 "chance": regular price, with an honest 10% chance of a free
   60-minute course ticket; otherwise a regular 60-minute course ticket.
   The rate is printed on the machine and the draw uses exactly 0.10.
   Tickets live in wallet.courseTickets and expire 30 days after issue.
   Payment is the shared front-end (demo) payment display, as with the
   points gacha — no real charge is made. */

export const CG_DISCOUNT = 3000;
export const CG_FREE_RATE = 0.10;
export const CG_VALID_DAYS = 30;
const machineThemes = ["pink", "gold", "blue", "mint"];

const labelOf = (labels, lang) => (typeof labels === "string" ? labels : labels?.[lang] ?? labels?.en ?? "");

export function standardCourse60(shop) {
  const rows = shop?.priceTable ?? [];
  const ja = (row) => row.label?.ja ?? "";
  const minutes = (row) => {
    const match = /(\d+)\s*分/.exec(ja(row));
    return match ? Number(match[1]) : null;
  };
  const excluded = (row) => /割|デリバリー|お試し|イベント/.test(ja(row));
  const candidates = rows.filter((row) => minutes(row) === 60 && !excluded(row));
  const standard = candidates.find((row) => /^(基本|通常)コース/.test(ja(row))) ?? candidates[0];
  if (standard && Number.isFinite(standard.price)) {
    return { price: standard.price, label: standard.label, source: "priceTable" };
  }
  const base = shop?.prices?.course;
  const note = shop?.priceNote?.ja ?? "";
  if (Number.isFinite(base) && note.includes("60分")
    && note.includes(base.toLocaleString("ja-JP"))) {
    return { price: base, label: null, source: "prices.course+priceNote" };
  }
  return null;
}

export function courseGachaShops(shops) {
  return (shops ?? [])
    .filter((shop) => shop.priceTable?.length)
    .map((shop) => {
      const standard = standardCourse60(shop);
      return standard ? { shop, ...standard } : null;
    })
    .filter(Boolean);
}

export function machinePrice(entry, kind) {
  return kind === "omakase" ? entry.price - CG_DISCOUNT : entry.price;
}

/* The free-ticket draw: exactly CG_FREE_RATE, no weighting. Exported so
   the rate can be verified statistically outside the page. */
export function freeTicketWin(roll = Math.random()) {
  return roll < CG_FREE_RATE;
}

export function makeCourseTicket({ shopId, kind, basePrice, price, castId = null, free = false, now = Date.now() }) {
  return {
    id: crypto.randomUUID().slice(0, 8).toUpperCase(),
    shopId, kind, minutes: 60, basePrice, price,
    castId, free: Boolean(free),
    issuedAt: now, expiresAt: now + CG_VALID_DAYS * 24 * 3600 * 1000,
  };
}

function tiltedPhotos(pool) {
  const sources = [];
  for (const member of pool) {
    const source = member.media.photos.map(photoSource).find(Boolean);
    if (source) sources.push(source);
    if (sources.length >= 3) break;
  }
  while (sources.length && sources.length < 3) sources.push(sources[sources.length % sources.length]);
  return sources.map((src, index) => `<img class="gx-tilt gx-tilt--${index}" src="${escape(src)}" alt="" loading="lazy" decoding="async">`).join("");
}

export function courseMachineCard(entry, kind, context, themeIndex = 0) {
  const { t, lang, members, ui } = context;
  const { shop, price: base } = entry;
  const pool = members.filter((member) => member.shopId === shop.id);
  const first = pool[0];
  if (!first) return "";
  const theme = machineThemes[themeIndex % machineThemes.length];
  const price = machinePrice(entry, kind);
  const open = ui.cg?.shopId === shop.id && ui.cg?.kind === kind;
  const priceRows = kind === "omakase"
    ? `<div class="cg-prices">
        <span class="cg-regular">${escape(t("cgRegularPrice"))} <s>${escape(currency(base, lang))}</s></span>
        <span class="cg-final">${escape(t("cgGachaPrice"))} <strong>${escape(currency(price, lang))}</strong></span>
        <span class="cg-save">${escape(t("cgSave", { amount: currency(CG_DISCOUNT, lang) }))}</span>
      </div>`
    : `<div class="cg-prices">
        <span class="cg-final">${escape(t("cgRegularPrice"))} <strong>${escape(currency(price, lang))}</strong></span>
        <span class="cg-free-badge">${escape(t("cgFreeChance", { rate: Math.round(CG_FREE_RATE * 100) }))}</span>
      </div>`;
  return `<article class="gx-card cg-card gx-theme--${theme}">
    <div class="gx-band">
      <img class="gx-machine" src="${assetURL(`assets/site/gacha-machine-${theme}.webp`)}" alt="" loading="lazy" decoding="async">
      <div class="gx-tilts">${tiltedPhotos(pool)}</div>
    </div>
    <div class="gx-body">
      <div class="gx-id">${avatar(first, lang)}<div class="gx-name">
        <strong>${escape(labelOf(shop.name, lang))}</strong>
        <span>${escape(t(kind === "omakase" ? "cgOmakase" : "cgChance"))} · ${escape(t("cgCourse60"))}</span>
      </div></div>
      <p class="cg-desc">${escape(t(kind === "omakase" ? "cgOmakaseDesc" : "cgChanceDesc"))}</p>
      ${priceRows}
      <div class="gx-foot">
        <span class="gx-price">${escape(currency(price, lang))}</span>
        <button type="button" class="gx-draw" data-action="courseDraw" data-shop="${escape(shop.id)}"
          data-kind="${kind}" ${open ? "disabled" : ""}>${escape(t("cgDraw"))}</button>
      </div>
    </div>
  </article>`;
}

/* Section for the gacha page: every eligible shop's two machines. */
export function courseGachaSection(context) {
  const entries = courseGachaShops(context.shops);
  if (!entries.length) return "";
  const cards = entries.flatMap((entry, index) => [
    courseMachineCard(entry, "omakase", context, index * 2),
    courseMachineCard(entry, "chance", context, index * 2 + 1),
  ]);
  return `<section class="gx-section cg-section" aria-labelledby="gx-course-title">
    <h2 id="gx-course-title">${escape(context.t("shopGacha"))}</h2>
    <div class="gx-grid">${cards.join("")}</div>
    ${courseGachaPanel(context)}
  </section>`;
}

/* Section for a shop page: that shop's two machines only. Shops without
   real price data get no machines and no placeholder. */
export function shopCourseGachaSection(shop, context) {
  const entry = courseGachaShops(context.shops).find((candidate) => candidate.shop.id === shop.id);
  if (!entry) return "";
  return `<section class="gx-section cg-section shop-cg" aria-labelledby="shop-cg-title">
    <h2 id="shop-cg-title">${escape(context.t("shopGacha"))}</h2>
    <div class="gx-grid">
      ${courseMachineCard(entry, "omakase", context, 0)}
      ${courseMachineCard(entry, "chance", context, 1)}
    </div>
    ${courseGachaPanel(context)}
  </section>`;
}

function ticketSummary(ticket, context) {
  const { t, lang, shops, members, url } = context;
  const shop = shops.find(({ id }) => id === ticket.shopId);
  const member = ticket.castId ? members.find(({ id }) => id === ticket.castId) : null;
  const title = ticket.free ? t("cgFreeTicket")
    : ticket.kind === "omakase" ? t("cgOmakaseTicket") : t("cgCourseTicket");
  return `<div class="cg-ticket">
    <strong>${escape(title)}</strong>
    <table class="price-table"><tbody>
      <tr><th scope="row">${escape(t("cgShop"))}</th><td>${shop
        ? `<a href="${escape(url("shop", { shop: shop.id }))}" data-route>${escape(labelOf(shop.name, lang))}</a>`
        : escape(ticket.shopId)}</td></tr>
      <tr><th scope="row">${escape(t("cgCourse60"))}</th><td>${ticket.free
        ? escape(t("cgFreeLabel")) : escape(currency(ticket.price, lang))}</td></tr>
      ${member ? `<tr><th scope="row">${escape(t("selectCast"))}</th><td>
        <a href="${escape(url("detail", { cast: member.id }))}" data-route>${escape(personName(member, lang))}</a></td></tr>` : ""}
      <tr><th scope="row">${escape(t("cgExpires"))}</th>
        <td>${escape(dateLabel(new Date(ticket.expiresAt), lang, { dateStyle: "long" }))}</td></tr>
    </tbody></table>
  </div>`;
}

export function courseGachaPanel(context) {
  const { t, lang, ui, shops, members, url } = context;
  const cg = ui.cg;
  if (!cg) return "";
  const entry = courseGachaShops(shops).find((candidate) => candidate.shop.id === cg.shopId);
  if (!entry) return "";
  const { shop } = entry;
  const kindTitle = t(cg.kind === "omakase" ? "cgOmakase" : "cgChance");
  if (cg.step === "confirm") {
    return `<section class="panel cg-panel" aria-live="polite">
      <h3>${escape(t("cgConfirm"))} · ${escape(kindTitle)}</h3>
      <p class="cg-panel-shop">${escape(labelOf(shop.name, lang))} · ${escape(t("cgCourse60"))}</p>
      <table class="price-table"><tbody>
        <tr><th scope="row">${escape(t("cgRegularPrice"))}</th><td>${escape(currency(entry.price, lang))}</td></tr>
        ${cg.kind === "omakase" ? `<tr><th scope="row">${escape(t("cgDiscount"))}</th>
          <td>−${escape(currency(CG_DISCOUNT, lang))}</td></tr>` : ""}
        <tr><th scope="row">${escape(t("cgPaidPrice"))}</th><td><strong>${escape(currency(cg.price, lang))}</strong></td></tr>
      </tbody></table>
      ${cg.kind === "chance" ? `<p class="cg-free-note">${escape(t("cgFreeChance", { rate: Math.round(CG_FREE_RATE * 100) }))}</p>` : ""}
      ${paymentOptions(cg.method, context)}
      <div class="button-row">
        <button type="button" class="button button--primary" data-action="courseConfirm"
          ${cg.method ? "" : "disabled"}>${escape(t("cgPayAndSpin", { price: currency(cg.price, lang) }))}</button>
        <button type="button" class="button button--light" data-action="courseClose">${escape(t("cgCancel"))}</button>
      </div>
    </section>`;
  }
  if (cg.step === "drawing") {
    const pool = members.filter((member) => member.shopId === shop.id);
    return `<section class="panel cg-panel cg-drawing" aria-live="polite">
      <img class="cg-drawing-machine" src="${assetURL("assets/site/gacha-machine-pink.webp")}" alt="">
      <div class="cg-drawing-photos">${tiltedPhotos(pool)}</div>
      <p><strong>${escape(t("cgDrawing"))}</strong></p>
      <p class="muted">${escape(labelOf(shop.name, lang))} · ${escape(kindTitle)}</p>
    </section>`;
  }
  if (cg.step === "result" && cg.result) {
    const ticket = cg.result;
    const member = ticket.castId ? members.find(({ id }) => id === ticket.castId) : null;
    return `<section class="panel cg-panel cg-result" aria-live="polite">
      ${ticket.free ? `<p class="cg-win">${escape(t("cgFreeWin"))}</p>` : ""}
      ${member ? `<p class="cg-your-cast">${escape(t("cgYourCast"))}</p>
        <div class="cg-result-cast">
          ${photo({ src: member.media.photos[0] ?? noPhoto, alt: personName(member, lang), label: t("photo"), shape: "portrait" })}
          <div><strong>${escape(personName(member, lang))}</strong>
            <span>${escape(labelOf(shop.name, lang))}</span></div>
        </div>` : ""}
      ${ticketSummary(ticket, context)}
      <p class="muted">${escape(t("cgValid30"))} · ${escape(t("cgTicketSaved"))}</p>
      <div class="button-row">
        <a class="button button--primary" href="${escape(url("account", { tab: "coupons" }))}" data-route>${escape(t("cgViewTickets"))}</a>
        <button type="button" class="button button--light" data-action="courseAgain">${escape(t("cgAgain"))}</button>
        <button type="button" class="button button--light" data-action="courseClose">${escape(t("cgClose"))}</button>
      </div>
    </section>`;
  }
  return "";
}

export async function courseAction(action, control, context) {
  const { ui, shops, members, transact, render } = context;
  if (action === "courseDraw") {
    const entry = courseGachaShops(shops).find((candidate) => candidate.shop.id === control.dataset.shop);
    const kind = control.dataset.kind;
    if (!entry || !["omakase", "chance"].includes(kind)) return;
    ui.cg = { shopId: entry.shop.id, kind, step: "confirm", method: "",
      price: machinePrice(entry, kind), result: null };
    render(`[data-action="courseDraw"][data-shop="${entry.shop.id}"][data-kind="${kind}"]`);
    document.querySelector(".cg-panel")?.scrollIntoView({ block: "center" });
    return;
  }
  if (action === "courseClose") {
    ui.cg = null;
    render();
    return;
  }
  if (action === "courseAgain" && ui.cg) {
    const entry = courseGachaShops(shops).find((candidate) => candidate.shop.id === ui.cg.shopId);
    if (!entry) { ui.cg = null; render(); return; }
    ui.cg = { shopId: entry.shop.id, kind: ui.cg.kind, step: "confirm", method: "",
      price: machinePrice(entry, ui.cg.kind), result: null };
    render(".cg-panel");
    document.querySelector(".cg-panel")?.scrollIntoView({ block: "center" });
    return;
  }
  if (action === "courseConfirm") {
    const cg = ui.cg;
    if (!cg || cg.step !== "confirm" || !paymentLabel(cg.method, context.t)) return;
    const entry = courseGachaShops(shops).find((candidate) => candidate.shop.id === cg.shopId);
    if (!entry) { ui.cg = null; render(); return; }
    cg.step = "drawing";
    render(".cg-panel");
    document.querySelector(".cg-panel")?.scrollIntoView({ block: "center" });
    /* Decide the outcome up front, then reveal it after the draw
       animation. Omakase: one cast at random from the shop's whole
       roster (no weighting). Chance: exactly CG_FREE_RATE. */
    let castId = null;
    let free = false;
    if (cg.kind === "omakase") {
      const pool = members.filter((member) => member.shopId === cg.shopId);
      if (!pool.length) { ui.cg = null; render(); return; }
      castId = pool[Math.floor(Math.random() * pool.length)].id;
    } else {
      free = freeTicketWin();
    }
    const ticket = makeCourseTicket({ shopId: cg.shopId, kind: cg.kind,
      basePrice: entry.price, price: free ? 0 : cg.price, castId, free });
    await new Promise((resolve) => setTimeout(resolve, 1900));
    await transact((state) => {
      state.courseTickets = [...(state.courseTickets ?? []), ticket];
      state.history.push({ type: "courseGacha", timestamp: ticket.issuedAt, shop: cg.shopId,
        kind: cg.kind, cast: castId, price: ticket.price, free, method: cg.method });
    });
    if (ui.cg !== cg) return;
    cg.step = "result";
    cg.result = ticket;
    render(".cg-panel");
    document.querySelector(".cg-panel")?.scrollIntoView({ block: "center" });
  }
}
