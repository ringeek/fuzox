import { buttonLink, currency, dateLabel, escape, fromPrice, icon, pageTitle, personName, photo, priceTable, rating } from "./components.js";
import { bookingTimes, japanTime, nextDates, shiftForDate } from "./schedule.js";
import { drawCost, pointPacks, stockFor } from "./wallet.js";

function backLink(context, view = "today", label = "backToToday") {
  return `<a class="back-link" href="${escape(context.url(view))}" data-route>‹ ${context.t(label)}</a>`;
}

function missingCast(context) {
  return `<main id="main" class="container content-page">${pageTitle(context.t("unavailableCast"))}
    ${backLink(context)}</main>`;
}

function gallery(context, name) {
  const { member, t, ui } = context;
  const photos = member.media.photos.length ? member.media.photos : [null, null, null];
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

function detail(context) {
  const { t, day, member, lang, wallet, url } = context;
  if (!member) return missingCast(context);
  const name = personName(member, lang);
  const saved = wallet.favorites.includes(member.id);
  return `<main id="main" class="container content-page detail-page">
    ${backLink(context)}
    <div class="detail-grid">
      ${gallery(context, name)}
      <div class="detail-info">
        ${pageTitle(name)}
        <div class="detail-meta"><span>${t(member.area)}</span>${rating(member, context)}</div>
        <div class="button-row">
          <button class="button button--light" type="button" data-action="favorite" aria-pressed="${saved}">${t(saved ? "saved" : "save")}</button>
          ${buttonLink(url("gacha", { cast: member.id }), t("gachaStock", { count: stockFor(member, wallet) }), "dark")}
        </div>
        <section class="panel">
          <h2>${t("profile")}</h2><p class="muted">${escape(member.profile?.[lang] ?? member.profile?.en ?? t("profileText"))}</p>
          <table class="price-table"><tbody>
            <tr><th scope="row">${t("serviceArea")}</th><td>${t(member.area)}</td></tr>
            <tr><th scope="row">${t("languages")}</th><td>${member.languages.map((code) => t(code === "ja" ? "japanese" : "english")).join(" / ")}</td></tr>
          </tbody></table>
        </section>
        <section class="panel"><h2>${t("schedule")}</h2>
          <table class="price-table"><tbody>${nextDates(day).map((date) => {
            const shift = shiftForDate(member, date);
            return `<tr><th scope="row">${dateLabel(date.date, lang, { weekday: "short", month: "short", day: "numeric" })}</th>
              <td>${shift ? `${shift.start}–${shift.end}` : t("off")}</td></tr>`;
          }).join("")}</tbody></table>
        </section>
        <section class="panel"><h2>${t("pricing")}</h2>${priceTable(member.prices, context)}</section>
        <section class="panel"><h2>${t("posts")}</h2><ul class="thumbnail-grid">
          ${member.media.posts.map((post) => `<li>${photo({ src: post.thumbnail, label: t(post.type), shape: "square" })}</li>`).join("")}
        </ul></section>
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

function rewardCard(reward, { t, members, lang }) {
  const member = members.find(({ id }) => id === reward.cast);
  return `<li class="reward-card">
    ${photo({ label: t(reward.type), shape: "wide" })}
    <div class="reward-copy"><span class="badge badge--new">${t(reward.type)}</span>
      <strong>${t(reward.type === "video" ? "prizeVideo" : "prizeCoupon")}</strong>
      ${member ? `<small>${escape(personName(member, lang))}</small>` : ""}
    </div>
  </li>`;
}

function gacha(context) {
  const { member, members, wallet, t, lang, url, ui } = context;
  const chosen = member ?? members.find((candidate) => stockFor(candidate, wallet) > 0) ?? members[0];
  const blocked = chosen && stockFor(chosen, wallet) === 0 ? "outOfStock"
    : wallet.points < drawCost ? "lowBalance" : "";
  return `<main id="main" class="container content-page narrow-page">
    ${pageTitle(t("gachaTitle"))}
    <section class="panel draw-panel">
      <div class="balance"><span>${t("pointsLabel")}</span><strong>${t("points", { count: wallet.points })}</strong></div>
      ${buttonLink(url("points"), t("buyPoints"), "dark")}
      <label class="field">${t("selectCast")}
        <select data-field="gachaCast" ${ui.drawing ? "disabled" : ""}>
          ${members.map((candidate) => `<option value="${candidate.id}" ${candidate.id === chosen?.id ? "selected" : ""}>
            ${escape(personName(candidate, lang))} · ${t("gachaStock", { count: stockFor(candidate, wallet) })}
          </option>`).join("")}
        </select>
      </label>
      <p class="muted">${t("gachaCost", { count: drawCost })}</p>
      <button class="button button--primary button--large ${ui.drawing ? "is-drawing" : ""}" type="button"
        data-action="draw" data-cast="${chosen?.id ?? ""}" ${ui.drawing || blocked || !chosen ? "disabled" : ""}>
        ${t(ui.drawing ? "gachaDrawing" : "gachaDraw")}
      </button>
      ${blocked ? `<p class="error-notice" role="status">${t(blocked)}</p>` : ""}
    </section>
    ${ui.reward && !ui.drawing ? `<section class="panel" aria-labelledby="result-title">
      <h2 id="result-title" tabindex="-1">${t("gachaResult")}</h2>
      <ul class="thumbnail-grid">${rewardCard(ui.reward, context)}</ul>
    </section>` : ""}
    <section class="panel"><h2>${t("gachaCollection")}</h2>
      ${wallet.rewards.length ? `<ul class="thumbnail-grid">${wallet.rewards.slice().reverse().map((reward) =>
        rewardCard(reward, context)).join("")}</ul>` : `<p class="empty-state">${t("emptyCollection")}</p>`}
    </section>
  </main>`;
}

function points({ t, lang, wallet, ui }) {
  return `<main id="main" class="container content-page narrow-page">
    ${pageTitle(t("buyPoints"))}
    <section class="panel">
      <div class="balance"><span>${t("pointsLabel")}</span><strong>${t("points", { count: wallet.points })}</strong></div>
      <p class="muted">${t("mockPurchase")}</p>
      ${ui.notice ? `<p class="notice" role="status">${t("pointsAdded", { count: ui.notice })}</p>` : ""}
      <ul class="record-list">${pointPacks.map((pack) => `<li class="record">
        <div><strong>${t("pointPack", { count: pack.points })}</strong><span>${currency(pack.price, lang)}</span></div>
        <button type="button" class="button button--primary" data-action="purchase" data-pack="${pack.points}"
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
  const { t, day, member, lang, wallet } = context;
  const dates = nextDates(day);
  const times = bookingTimes(member, booking.date, day, wallet.reservations);
  return `<form data-form="booking" class="panel booking-form">
    ${booking.error ? `<p class="error-notice" role="alert">${t(booking.error)}</p>` : ""}
    <fieldset><legend>${t("date")}</legend><div class="choice-row">
      ${dates.map(({ date }) => option("date", date,
        dateLabel(date, lang, { weekday: "short", month: "numeric", day: "numeric" }), booking.date === date)).join("")}
    </div></fieldset>
    <fieldset><legend>${t("time")} · ${t("timezone")}</legend><div class="choice-row">
      ${times.length ? times.map((time) => option("time", time, time, booking.time === time, true)).join("")
        : `<p class="muted">${t("noSlots")}</p>`}
    </div></fieldset>
    <fieldset><legend>${t("courseLabel")}</legend><div class="choice-row">
      ${option("course", "60", t("course"), true, true)}
    </div></fieldset>
    <fieldset><legend>${t("place")}</legend><div class="choice-row">
      ${["hotel", "homeLocation"].map((place) => option("place", place, t(place), booking.place === place, true)).join("")}
    </div></fieldset>
    <button class="button button--primary button--large" ${times.length ? "" : "disabled"}>${t("reviewBooking")}</button>
  </form>`;
}

function bookingDetails(booking, { t, lang, member }) {
  return `<table class="price-table"><tbody>
    <tr><th scope="row">${t("selectCast")}</th><td>${escape(personName(member, lang))}</td></tr>
    <tr><th scope="row">${t("date")}</th><td>${dateLabel(booking.date, lang)}</td></tr>
    <tr><th scope="row">${t("time")}</th><td>${booking.time} ${t("timezone")}</td></tr>
    <tr><th scope="row">${t("place")}</th><td>${t(booking.place)}</td></tr>
  </tbody></table>`;
}

function bookingPage(context) {
  const { t, member, ui, day, date, url } = context;
  if (!member) return missingCast(context);
  if (ui.booking?.cast !== member.id) {
    const selected = nextDates(day).find((entry) => entry.date === date);
    ui.booking = { cast: member.id, date: selected?.date ?? day.date, time: "", place: "", step: 1 };
  }
  const booking = ui.booking;
  if (booking.step === 1 && booking.date < day.date) {
    booking.date = day.date;
    booking.time = "";
  }
  return `<main id="main" class="container content-page narrow-page">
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
        ${booking.step === 2 ? `<div class="button-row">
          <button class="button button--light" type="button" data-action="editBooking" ${booking.busy ? "disabled" : ""}>${t("editBooking")}</button>
          <button class="button button--primary" type="button" data-action="confirmBooking" ${booking.busy ? "disabled" : ""}>${t("confirmBooking")}</button>
        </div>` : buttonLink(url("account"), t("viewReservations"))}
      </section>`}
  </main>`;
}

export function flowPage(context) {
  const pages = { detail, gacha, points, booking: bookingPage };
  return pages[context.view](context);
}

export function flowChange(control, context) {
  const { ui, render, go, url } = context;
  if (control.dataset.field === "gachaCast") {
    ui.reward = null;
    go(url("gacha", { cast: control.value }), '[data-field="gachaCast"]');
  }
  if (context.view !== "booking" || ui.booking?.step !== 1 || !control.checked) return;
  if (control.name === "date") {
    ui.booking.date = control.value;
    ui.booking.time = "";
    ui.booking.error = "";
    render('[name="date"]:checked');
  } else if (control.name === "time" || control.name === "place") {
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
  const { ui, member, members, transact, render } = context;
  if (action === "slide" && member) {
    ui.slide = Number(control.dataset.index);
    render(`[data-action="slide"][data-index="${ui.slide}"]`);
  } else if (action === "favorite" && member) {
    await transact((state) => {
      state.favorites = state.favorites.includes(member.id)
        ? state.favorites.filter((id) => id !== member.id) : [...state.favorites, member.id];
    });
    render('[data-action="favorite"]');
  } else if (action === "purchase") {
    const pack = pointPacks.find(({ points }) => points === Number(control.dataset.pack));
    if (!pack) return;
    control.disabled = true;
    await transact((state) => {
      state.points += pack.points;
      state.history.push({ type: "points", timestamp: Date.now(), pack: `points-${pack.points}`,
        points: pack.points, price: pack.price });
    });
    ui.notice = pack.points;
    render(`[data-pack="${pack.points}"]`);
  } else if (action === "draw" && !ui.drawing) {
    const chosen = members.find(({ id }) => id === control.dataset.cast);
    if (!chosen) return;
    ui.drawing = true;
    render();
    const reward = await transact((state) => {
      if (state.points < drawCost || stockFor(chosen, state) < 1) return false;
      const result = { cast: chosen.id, type: Math.random() < .5 ? "video" : "coupon" };
      state.points -= drawCost;
      state.rewards.push(result);
      state.history.push({ type: "gacha", timestamp: Date.now(), cast: chosen.id,
        result: result.type, cost: drawCost });
      return result;
    });
    setTimeout(() => {
      ui.drawing = false;
      ui.reward = reward || null;
      if (document.querySelector(".draw-panel")) render(reward ? "#result-title" : undefined);
    }, reward ? 600 : 0);
  } else if (action === "editBooking" && ui.booking?.step === 2) {
    ui.booking.step = 1;
    render("#page-title");
  } else if (action === "confirmBooking" && ui.booking?.step === 2 && !ui.booking.busy) {
    const booking = ui.booking;
    booking.busy = true;
    render();
    const result = await transact((state) => {
      if (!bookingTimes(member, booking.date, japanTime(), state.reservations).includes(booking.time)) return false;
      const reservation = { cast: member.id, id: crypto.randomUUID().slice(0, 8).toUpperCase(),
        date: booking.date, time: booking.time, place: booking.place, prices: member.prices, status: "confirmed" };
      state.reservations.push(reservation);
      return reservation;
    });
    Object.assign(booking, result ? { ...result, step: 3, busy: false }
      : { step: 1, busy: false, error: "bookingUnavailable", time: "" });
    render("#page-title");
  }
}
