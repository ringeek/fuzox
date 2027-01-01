import { adminCastLinks, breadcrumbs, escape, fromPrice, homeSegment, personName, photo, photoSource, rating, shopBracket } from "./components.js";
import { bookingTimes, shiftForDate, shiftStatus } from "./schedule.js";

export const legalPages = ["company", "terms", "refunds", "disclosures"];
export const noPhoto = "NOPHOTO-01.jpg";
export const sortKeys = ["default", "ageAsc", "bustDesc", "heightDesc", "ratingDesc", "startAsc"];
const sortLabels = { default: "sortDefault", ageAsc: "sortAge", bustDesc: "sortBust",
  heightDesc: "sortHeight", ratingDesc: "sortRating", startAsc: "sortStart" };

export function sortCastEntries(entries, sortKey) {
  if (!sortKeys.includes(sortKey) || sortKey === "default") return entries;
  const value = {
    ageAsc: ({ member }) => member.age ?? Number.POSITIVE_INFINITY,
    bustDesc: ({ member }) => -(member.size?.bust ?? Number.NEGATIVE_INFINITY),
    heightDesc: ({ member }) => -(member.size?.height ?? Number.NEGATIVE_INFINITY),
    ratingDesc: ({ member }) => -(member.rating ?? 0) * 10000 - (member.reviewCount ?? 0),
    startAsc: ({ shift }) => shift?.start ?? "99:99",
  }[sortKey];
  return [...entries].sort((a, b) => {
    const x = value(a); const y = value(b);
    return x < y ? -1 : x > y ? 1 : 0;
  });
}

export function sortControl(context) {
  const { t, ui } = context;
  return `<label class="sort-control"><span>${t("sortLabel")}</span>
    <select data-field="castSort">${sortKeys.map((key) => `<option value="${key}"
      ${ui.castSort === key ? "selected" : ""}>${t(sortLabels[key])}</option>`).join("")}</select>
  </label>`;
}
export const areas = ["tokyo", "osaka", "kyoto", "akita"];

export function areaFilters({ t, area, url }) {
  return `<nav class="area-filters" aria-label="${t("area")}">
    ${["all", ...areas].map((key) => `<a class="chip" href="${escape(url("roster", { area: key }))}"
      data-route ${area === key ? 'aria-current="page"' : ""}>${t(key === "all" ? "allAreas" : key)}</a>`).join("")}
  </nav>`;
}

/* v48: availability pill state. Judged from the day's shift and the current
   JST time (context.day, built by japanTime). States:
   - available: within the shift and bookable now (at/after availableFrom)
     -> solid green pill, "available now" copy.
   - upcoming: shift still to come, or bookable only from a later time
     -> soft green pill, "available from {time}" copy (earliest bookable slot).
   - ended: today's shift is over -> gray pill, "ended" copy.
   Overnight shifts (end <= start, e.g. 18:00-02:00, or an end past 24:00
   such as 26:00) roll the end into the next day, so they never read as
   ended during the evening. No shift for the day -> no pill. */
/* v52: the single source of truth for the green pill's "available"
   state, shared by the pill itself and the shop schedule's Available
   now filter (shops.js), so the filter always matches the pills on
   screen. Overnight shifts (end <= start) roll the end into the next
   day; a booked shift is never available. */
export function isAvailableNow(member, shift, context) {
  const { day, selectedDay = day } = context;
  if (!shift) return false;
  const toMin = (value) => {
    const [hour, minute] = String(value).split(":").map(Number);
    return hour * 60 + (minute || 0);
  };
  const start = toMin(shift.start);
  let end = toMin(shift.end);
  if (end <= start) end += 1440;
  const availFrom = toMin(shift.availableFrom ?? shift.start);
  if (selectedDay.date !== day.date) return false;
  const now = toMin(day.time);
  if (end < 1440 && now >= end) return false;
  if (shift.status === "booked") return false;
  return now >= availFrom;
}

function availabilityPill(member, shift, context) {
  const { t, wallet, day, selectedDay = day } = context;
  if (!shift) return "";
  const toMin = (value) => {
    const [hour, minute] = String(value).split(":").map(Number);
    return hour * 60 + (minute || 0);
  };
  const start = toMin(shift.start);
  let end = toMin(shift.end);
  if (end <= start) end += 1440;
  const availFrom = toMin(shift.availableFrom ?? shift.start);
  const isToday = selectedDay.date === day.date;
  const now = isToday ? toMin(day.time) : -1;
  if (isToday && end < 1440 && now >= end) {
    return `<span class="card-earliest card-earliest--ended"><span class="avail-dot" aria-hidden="true"></span>${t("ended")}</span>`;
  }
  if (shift.status === "booked") return "";
  const earliest = bookingTimes(member, selectedDay.date, day, wallet.reservations)[0];
  if (!isToday || now < availFrom) {
    const time = earliest ?? shift.availableFrom ?? shift.start;
    return `<span class="card-earliest card-earliest--upcoming"><span class="avail-dot" aria-hidden="true"></span>${t("availableFrom", { time })}</span>`;
  }
  /* v52: inside a shop's today's-shift section the pill doubles as the
     Available now filter toggle. app.js intercepts the tap before the
     card anchor navigates (the pill sits inside the detail link). */
  const toggle = context.schedShopId
    ? ` data-avail-toggle="${context.schedShopId}" role="button" tabindex="0" aria-pressed="${Boolean(context.ui?.availFilter?.[context.schedShopId])}"`
    : "";
  return `<span class="card-earliest card-earliest--available${toggle ? " card-earliest--toggle" : ""}"${toggle}><span class="avail-dot" aria-hidden="true"></span>${t("available")}</span>`;
}

export function castCard(member, shift, context) {
  const { t, lang, url, wallet, day, selectedDay = day } = context;
  const name = personName(member, lang);
  const status = shift ? shiftStatus(shift, selectedDay.date === day.date ? day.time : "00:00") : {};
  /* v48: the ended state moved to the availability pill (gray), so the
     top-left badge no longer duplicates it. */
  const statusBadge = ["booked", "withGuest"].includes(status.key)
    ? `<span class="badge badge--${status.key}">${t(status.key)}</span>`
    : "";
  const earliest = shift && bookingTimes(member, selectedDay.date, day, wallet.reservations)[0];
  const canBook = context.bookingAlways || (member.features?.featuredBooking && earliest);
  const source = member.media.photos.find(photoSource) ?? noPhoto;
  const range = shift ? `${shift.start}–${shift.end}` : t("off");
  return `<li class="cast-card feed-card${source ? "" : " feed-card--text"}" data-cast-id="${escape(member.id)}"><article aria-label="${escape(name)}">
    <a href="${escape(url("detail", { cast: member.id }))}" data-route class="cast-link">
      ${source ? photo({ src: source, alt: t("photoAlt", { name }), label: t("photo"), thumb: true }) : ""}
      <div class="card-badges">${statusBadge}${member.isNew ? `<span class="badge badge--new">${t("new")}</span>` : ""}
        ${context.showDuty && shift ? `<span class="badge badge--duty">${t("onDutyBadge")}</span>` : ""}</div>
      ${availabilityPill(member, shift, context)}
    </a>
    <div class="card-info">
      <div class="card-identity">
        <span class="area-pill area-pill--card">${escape(t(member.area))}</span>
        <a class="cast-name" href="${escape(url("detail", { cast: member.id }))}" data-route>${escape(name)}</a>${shopBracket(member, context)}
      </div>
      <div class="card-rating-row">${rating(member, context)}</div>
      <div class="card-shift-row">${shift && earliest
        ? `<a class="card-shift card-shift--link" href="${escape(url("booking", { cast: member.id, date: selectedDay.date }))}" data-route aria-label="${escape(t("book"))} · ${escape(name)} · ${range}"><span class="sr-only">${t("shift")} </span>${range}</a>`
        : `<span class="card-shift"><span class="sr-only">${t("shift")} </span>${range}</span>`}</div>
      ${adminCastLinks(member)}
      <div class="card-foot">
        <p class="card-price">${fromPrice(member.prices, context)}</p>
        ${canBook ? `<a class="card-book" href="${escape(url("booking", { cast: member.id, date: selectedDay.date }))}" data-route>
          <span class="book-mark" aria-hidden="true">F</span>${t("book")}
        </a>` : ""}
      </div>
    </div>
    <button type="button" class="fav-button${wallet.favorites.includes(member.id) ? " is-active" : ""}"
      data-action="favoriteToggle" data-cast="${escape(member.id)}"
      aria-pressed="${wallet.favorites.includes(member.id)}"
      aria-label="${t(wallet.favorites.includes(member.id) ? "saved" : "save")} · ${escape(name)}">
      <span aria-hidden="true">${wallet.favorites.includes(member.id) ? "♥" : "♡"}</span>
    </button>
  </article></li>`;
}

export function rosterPage(context) {
  const { t, members, day, area, url } = context;
  const visible = members.filter((member) => area === "all" || member.area === area);
  const entries = sortCastEntries(visible.map((member) => ({ member, shift: shiftForDate(member, day) })), context.ui.castSort);
  return `<main id="main" class="container content-page feed-container">
    ${breadcrumbs(context, area === "all"
      ? [homeSegment(context), [null, t("rosterTitle")]]
      : [homeSegment(context), [url("roster"), t("rosterTitle")], [null, t(area)]])}
    <div class="directory-heading"><h1 id="page-title" tabindex="-1">${t("rosterTitle")}
      <strong class="directory-count">${t("count", { count: members.length })}</strong></h1>
      ${visible.length ? sortControl(context) : ""}</div>
    ${areaFilters(context)}
    ${visible.length ? `<ul class="cast-grid">${entries.map(({ member, shift }) =>
      castCard(member, shift, context)).join("")}</ul>` : `<p class="empty-state">${t("emptyRoster")}</p>`}
  </main>`;
}

export function faq({ t, copy }) {
  return `<section class="faq" aria-labelledby="faq-heading">
    <h2 id="faq-heading">${t("faqTitle")}</h2>
    ${copy.faq.map(([question, answer]) => `<details>
      <summary>${escape(question)}</summary><p>${escape(answer)}</p>
    </details>`).join("")}
  </section>`;
}

export function footer({ t, url }) {
  return `<footer class="footer">
    <div class="container footer-inner">
      <span class="wordmark footer-mark">FU<span>ZOX</span></span>
      <nav aria-label="${t("footerNav")}">
        ${[["shops", "shops"], ["regions", "browseRegions"], ["columns", "columns"], ["contact", "contactTitle"], ...legalPages.map((key) => [key, key])].map(([key, label]) =>
          `<a href="${escape(url(key))}" data-route>${t(label)}</a>`).join("")}
      </nav>
    </div>
  </footer>`;
}
