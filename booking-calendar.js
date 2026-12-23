import { dateLabel } from "./components.js";
import { bookingEnd, bookingSlots, bookingTimes } from "./schedule.js";

function monthStart(month, offset = 0) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + offset, 1)).toISOString().slice(0, 10);
}

function marker(count) {
  if (!count) return { key: "dateUnavailable", symbol: "×", state: "closed" };
  if (count <= 3) return { key: "dateLimited", symbol: "△", state: "limited" };
  return { key: "dateAvailable", symbol: "○", state: "open" };
}

export function calendarFields(booking, { t, lang, day, member, wallet }) {
  const first = monthStart(booking.month);
  const firstWeekday = new Date(first).getUTCDay();
  const last = new Date(monthStart(booking.month, 1));
  last.setUTCDate(0);
  const lastDate = last.getUTCDate();
  const labels = Array.from({ length: 7 }, (_, index) =>
    dateLabel(`2026-01-${String(4 + index).padStart(2, "0")}`, lang, { weekday: "short" }));
  const dates = Array.from({ length: lastDate }, (_, index) => {
    const number = index + 1;
    const date = `${booking.month}-${String(number).padStart(2, "0")}`;
    const available = bookingTimes(member, date, day, wallet.reservations).length;
    const availability = marker(available);
    const isPast = date < day.date || date > bookingEnd(day);
    return `<button class="calendar-date" type="button" data-action="bookingDate" data-date="${date}"
      data-state="${availability.state}" aria-pressed="${date === booking.date}"
      ${date === day.date ? 'aria-current="date"' : ""} ${available ? "" : "disabled"}
      aria-label="${dateLabel(date, lang)} · ${t(availability.key)}">
      <strong>${number}</strong><span aria-hidden="true">${isPast ? "" : availability.symbol}</span>
    </button>`;
  }).join("");
  const slots = booking.date ? bookingSlots(member, booking.date, day, wallet.reservations) : [];
  const open = slots.filter(({ available }) => available).length;
  const states = [marker(5), marker(2), marker(0)];
  return `<fieldset class="booking-calendar"><legend>${t("date")}</legend>
    <div class="calendar-header">
      <button type="button" class="calendar-arrow" data-action="bookingMonth" data-offset="-1" aria-label="${t("monthPrevious")}"
        ${booking.month <= day.date.slice(0, 7) ? "disabled" : ""}>‹</button>
      <strong id="calendar-month" tabindex="-1">${dateLabel(first, lang, { year: "numeric", month: "long" })}</strong>
      <button type="button" class="calendar-arrow" data-action="bookingMonth" data-offset="1" aria-label="${t("monthNext")}"
        ${booking.month >= bookingEnd(day).slice(0, 7) ? "disabled" : ""}>›</button>
    </div>
    <div class="calendar-grid">
      ${labels.map((label) => `<span class="calendar-weekday">${label}</span>`).join("")}
      ${'<span aria-hidden="true"></span>'.repeat(firstWeekday)}${dates}
    </div>
    <div class="calendar-legend">${states.map((state) =>
      `<span data-state="${state.state}"><b aria-hidden="true">${state.symbol}</b> ${t(state.key)}</span>`).join("")}</div>
  </fieldset>
  <fieldset class="booking-times"><legend>${t("time")} · ${t("timezone")}</legend>
    ${booking.date ? `<p class="slot-date">${dateLabel(booking.date, lang)}</p>` : ""}
    ${slots.length ? `<div class="slot-grid">${slots.map((slot) => {
      const status = marker(slot.available ? open : 0);
      return `<label class="option slot" data-state="${status.state}">
        <input type="radio" name="time" value="${slot.time}" ${slot.available ? "required" : "disabled"}
          ${booking.time === slot.time && slot.available ? "checked" : ""}>
        <span><strong>${slot.time}</strong><small>${t(status.key)}</small></span>
      </label>`;
    }).join("")}</div>` : `<p class="muted">${t(booking.date ? "noSlots" : "chooseDate")}</p>`}
  </fieldset>`;
}

export function calendarAction(action, control, { ui, day, member, wallet, render }) {
  const booking = ui.booking;
  if (booking?.step !== 1) return;
  if (action === "bookingMonth") {
    const month = monthStart(booking.month, Number(control.dataset.offset)).slice(0, 7);
    if (month < day.date.slice(0, 7) || month > bookingEnd(day).slice(0, 7)) return;
    booking.month = month;
    render("#calendar-month");
  } else if (action === "bookingDate") {
    const date = control.dataset.date;
    if (!bookingTimes(member, date, day, wallet.reservations).length) return;
    if (booking.date !== date) booking.time = "";
    booking.date = date;
    booking.error = "";
    render(`[data-date="${date}"]`);
  }
}
