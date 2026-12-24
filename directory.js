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

export function castCard(member, shift, context) {
  const { t, lang, url, wallet, day, selectedDay = day } = context;
  const name = personName(member, lang);
  const status = shift ? shiftStatus(shift, selectedDay.date === day.date ? day.time : "00:00") : {};
  const statusBadge = ["booked", "withGuest", "ended"].includes(status.key)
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
      ${earliest ? `<span class="card-earliest">${t("availableFrom", { time: earliest })}</span>` : ""}
    </a>
    <div class="card-info">
      <div class="card-identity">
        <span class="area-pill area-pill--card">${escape(t(member.area))}</span>
        <a class="cast-name" href="${escape(url("detail", { cast: member.id }))}" data-route>${escape(name)}</a>${shopBracket(member, context)}
      </div>
      <div class="card-rating-row">${rating(member, context)}</div>
      <div class="card-shift-row"><span class="card-shift"><span class="sr-only">${t("shift")} </span>${range}</span></div>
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
        ${[["shops", "shops"], ["regions", "browseRegions"], ["columns", "columns"], ...legalPages.map((key) => [key, key])].map(([key, label]) =>
          `<a href="${escape(url(key))}" data-route>${t(label)}</a>`).join("")}
      </nav>
    </div>
  </footer>`;
}
