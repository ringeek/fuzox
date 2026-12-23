import { escape, fromPrice, personName, photo, photoSource, rating } from "./components.js";
import { bookingTimes, shiftForDate, shiftStatus } from "./schedule.js";

export const legalPages = ["company", "terms", "refunds", "disclosures"];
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
  const source = member.media.photos.find(photoSource);
  const range = shift ? `${shift.start}–${shift.end}` : t("off");
  return `<li class="cast-card feed-card${source ? "" : " feed-card--text"}" data-cast-id="${escape(member.id)}"><article aria-label="${escape(name)}">
    <a href="${escape(url("detail", { cast: member.id }))}" data-route class="cast-link">
      ${source ? photo({ src: source, alt: t("photoAlt", { name }), label: t("photo") }) : ""}
      <div class="card-badges">${statusBadge}${member.isNew ? `<span class="badge badge--new">${t("new")}</span>` : ""}
        ${context.showDuty && shift ? `<span class="badge badge--duty">${t("onDutyBadge")}</span>` : ""}</div>
      ${earliest ? `<span class="card-earliest">${t("availableFrom", { time: earliest })}</span>` : ""}
      <div class="card-info">
        <div class="card-identity">
          <span class="area-pill area-pill--card">${escape(t(member.area))}</span>
          <strong class="cast-name">${escape(name)}</strong>
        </div>
        <div class="card-rating-row">${rating(member, context)}</div>
        <div class="card-shift-row"><span class="card-shift"><span class="sr-only">${t("shift")} </span>${range}</span></div>
        <p class="card-price">${fromPrice(member.prices, context)}</p>
      </div>
    </a>
    ${canBook ? `<a class="card-book" href="${escape(url("booking", { cast: member.id, date: selectedDay.date }))}" data-route>
      <span class="book-mark" aria-hidden="true">F</span>${t("book")}
    </a>` : ""}
  </article></li>`;
}

export function rosterPage(context) {
  const { t, members, day, area } = context;
  const visible = members.filter((member) => area === "all" || member.area === area);
  return `<main id="main" class="container content-page feed-container">
    <div class="directory-heading"><h1 id="page-title" tabindex="-1">${t("rosterTitle")}
      <strong class="directory-count">${t("count", { count: members.length })}</strong></h1></div>
    ${areaFilters(context)}
    ${visible.length ? `<ul class="cast-grid">${visible.map((member) =>
      castCard(member, shiftForDate(member, day), context)).join("")}</ul>` : `<p class="empty-state">${t("emptyRoster")}</p>`}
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
