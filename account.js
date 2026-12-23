import { buttonLink, currency, dateLabel, escape, pageTitle, personName, shopBracket, shopBracketText } from "./components.js";
import { conversations, messagesPage } from "./chat.js";
import { castCard } from "./directory.js";
import { paymentLabel } from "./payment.js";
import { shiftForDate, shiftStatus } from "./schedule.js";
import { rewardRarity, stockFor } from "./wallet.js";

function purchaseHistory(context) {
  const { wallet, members, t, lang } = context;
  const items = wallet.history.slice().reverse().sort((a, b) => b.timestamp - a.timestamp);
  if (!items.length) return `<p class="empty-state">${t("historyEmpty")}</p>`;
  return `<ol class="record-list history-list">${items.map((event) => {
    const date = new Date(event.timestamp);
    const when = dateLabel(date, lang, { dateStyle: "medium", timeStyle: "short" });
    const member = event.type === "gacha" ? members.find(({ id }) => id === event.cast) : null;
    const title = event.type === "points" ? t("pointPack", { count: event.points })
      : event.type === "gacha" ? t("historyDraw") : t("goods");
    const description = event.type === "points" ? t("historyPoints", { count: event.points })
      : event.type === "gacha" ? `${member ? personName(member, lang) : event.cast}${member ? shopBracketText(member, context) : ""} · ${t(event.result)} · ${rewardRarity(event)}` : event.name ?? "";
    const amount = event.type === "gacha" ? t("pointsSpent", { count: event.cost })
      : Number.isFinite(event.price) ? currency(event.price, lang) : "";
    return `<li class="record" data-history-type="${escape(event.type)}">
      <div><strong>${escape(title)}</strong><span>${escape(description)}</span>
        ${paymentLabel(event.method, t) ? `<span class="record-payment">${paymentLabel(event.method, t)}</span>` : ""}
        <time datetime="${date.toISOString()}">${escape(when)} ${t("timezone")}</time></div>
      <strong>${escape(amount)}</strong>
    </li>`;
  }).join("")}</ol>`;
}

function account(context) {
  const { t, lang, day, wallet, members, url } = context;
  const favorites = members.filter((member) => wallet.favorites.includes(member.id));
  return `<main id="main" class="container content-page">
    ${pageTitle(t("account"))}
    <section class="panel account-points">
      <div class="balance"><span>${t("pointsLabel")}</span><strong>${t("points", { count: wallet.points })}</strong></div>
      <div class="button-row">${buttonLink(url("points"), t("buyPoints"))}${buttonLink(url("gacha"), t("gacha"), "dark")}</div>
    </section>
    <div class="account-grid">
      <section class="panel"><h2>${t("reservations")} <span class="directory-count">${wallet.reservations.length}</span></h2>
        ${wallet.reservations.length ? `<ul class="record-list">${wallet.reservations.slice().reverse().map((entry) => {
          const member = members.find(({ id }) => id === entry.cast);
          const name = member ? personName(member, lang) : entry.cast;
          return `<li class="record">
            <div><strong>${escape(name)}</strong>${member ? shopBracket(member, context) : ""}
              <span>${dateLabel(entry.date, lang)} · ${entry.time} ${t("timezone")}</span>
              <span>${t(entry.place)} · ${t("bookingNumber", { id: entry.id })}</span>
              ${paymentLabel(entry.method, t) ? `<span class="record-payment">${paymentLabel(entry.method, t)}</span>` : ""}
            </div>
            <span class="badge badge--new">${t(entry.status)}</span>
          </li>`;
        }).join("")}</ul>` : `<p class="empty-state">${t("emptyReservations")}</p>`}
      </section>
      <section class="panel"><h2>${t("messages")}</h2>${conversations(context)}</section>
    </div>
    <section class="panel"><h2>${t("history")}</h2>${purchaseHistory(context)}</section>
    <section class="panel"><h2>${t("favorites")}</h2>
      ${favorites.length ? `<ul class="cast-grid">${favorites.map((member) =>
        castCard(member, shiftForDate(member, day), context)).join("")}</ul>` : `<p class="empty-state">${t("emptyFavorites")}</p>`}
    </section>
  </main>`;
}

function admin(context) {
  const { t, members, lang, wallet, day, url } = context;
  return `<main id="main" class="container content-page">
    ${pageTitle(t("admin"))}
    <div class="table-scroll"><table class="admin-table">
      <thead><tr>${["adminId", "selectCast", "area", "shift", "status", "adminStock"]
        .map((label) => `<th scope="col">${t(label)}</th>`).join("")}</tr></thead>
      <tbody>${members.map((member) => {
        const shift = shiftForDate(member, day);
        const status = shift ? shiftStatus(shift, day.time) : { key: "off" };
        return `<tr><td>${member.id}</td>
          <th scope="row"><a data-route href="${escape(url("detail", { cast: member.id }))}">${escape(personName(member, lang))}</a>${shopBracket(member, context)}</th>
          <td>${t(member.area)}</td><td>${shift ? `${shift.start}–${shift.end}` : "—"}</td>
          <td>${t(status.key, { time: status.time })}</td><td>${stockFor(member, wallet)}</td></tr>`;
      }).join("")}</tbody>
    </table></div>
  </main>`;
}

export function accountPage(context) {
  return { account, messages: messagesPage, admin }[context.view](context);
}
