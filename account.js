import { buttonLink, currency, dateLabel, escape, pageTitle, personName } from "./components.js";
import { castCard } from "./directory.js";
import { shiftForDate, shiftStatus } from "./schedule.js";
import { stockFor } from "./wallet.js";

function messageText(message, t) {
  if (message.notice) return t("demoWelcome");
  return message.reply ? t("demoReply") : escape(message.text);
}

function conversations(context) {
  const { t, lang, wallet, members, url } = context;
  const threads = Object.entries(wallet.conversations).sort(([, left], [, right]) =>
    right.at(-1).sentAt - left.at(-1).sentAt);
  if (!threads.length) return `<p class="empty-state">${t("emptyMessages")}</p>`;
  return `<ul class="record-list">${threads.map(([id, messages]) => {
    const member = members.find((entry) => entry.id === id);
    if (!member) return "";
    const last = messages.at(-1);
    return `<li class="record">
      <a href="${escape(url("messages", { cast: id }))}" data-route>
        <strong>${escape(personName(member, lang))}</strong>
        <span class="thread-preview">${messageText(last, t)}</span>
      </a>
    </li>`;
  }).join("")}</ul>`;
}

function purchaseHistory({ wallet, members, t, lang }) {
  const items = wallet.history.slice().reverse().sort((a, b) => b.timestamp - a.timestamp);
  if (!items.length) return `<p class="empty-state">${t("historyEmpty")}</p>`;
  return `<ol class="record-list history-list">${items.map((event) => {
    const date = new Date(event.timestamp);
    const when = dateLabel(date, lang, { dateStyle: "medium", timeStyle: "short" });
    const member = event.type === "gacha" ? members.find(({ id }) => id === event.cast) : null;
    const title = event.type === "points" ? t("pointPack", { count: event.points })
      : event.type === "gacha" ? t("historyDraw") : t("goods");
    const description = event.type === "points" ? t("historyPoints", { count: event.points })
      : event.type === "gacha" ? `${member ? personName(member, lang) : event.cast} · ${t(event.result)}` : event.name ?? "";
    const amount = event.type === "gacha" ? t("pointsSpent", { count: event.cost })
      : Number.isFinite(event.price) ? currency(event.price, lang) : "";
    return `<li class="record" data-history-type="${escape(event.type)}">
      <div><strong>${escape(title)}</strong><span>${escape(description)}</span>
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
      <section class="panel"><h2>${t("reservations")}</h2>
        ${wallet.reservations.length ? `<ul class="record-list">${wallet.reservations.slice().reverse().map((entry) => {
          const member = members.find(({ id }) => id === entry.cast);
          const name = member ? personName(member, lang) : entry.cast;
          return `<li class="record">
            <div><strong>${escape(name)}</strong>
              <span>${dateLabel(entry.date, lang)} · ${entry.time} ${t("timezone")}</span>
              <span>${t(entry.place)} · ${t("bookingNumber", { id: entry.id })}</span>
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

function messages(context) {
  const { t, member, lang, url, wallet } = context;
  if (!member) return `<main id="main" class="container content-page narrow-page">
    ${pageTitle(t("messages"))}<section class="panel">${conversations(context)}</section></main>`;
  const name = personName(member, lang);
  const history = wallet.conversations[member.id] ?? [];
  return `<main id="main" class="container content-page narrow-page">
    <a class="back-link" href="${escape(url("messages"))}" data-route>‹ ${t("messages")}</a>
    ${pageTitle(t("conversation", { name }))}
    <section class="panel chat">
      <ol class="bubbles" aria-live="polite">
        ${history.map((message) => `<li class="${message.reply ? "bubble-reply" : "bubble-outgoing"}">
          <span class="sr-only">${message.reply ? escape(name) + ": " : ""}</span>
          ${messageText(message, t)}
        </li>`).join("")}
      </ol>
      <form data-form="message" class="message-form">
        <label class="sr-only" for="message-input">${t("messageInput")}</label>
        <textarea name="text" id="message-input" rows="2" maxlength="500" required placeholder="${t("messageInput")}"></textarea>
        <button class="button button--primary">${t("send")}</button>
      </form>
    </section>
  </main>`;
}

function admin({ t, members, lang, wallet, day, url }) {
  return `<main id="main" class="container content-page">
    ${pageTitle(t("admin"))}
    <div class="table-scroll"><table class="admin-table">
      <thead><tr>${["adminId", "selectCast", "area", "shift", "status", "adminStock"]
        .map((label) => `<th scope="col">${t(label)}</th>`).join("")}</tr></thead>
      <tbody>${members.map((member) => {
        const shift = shiftForDate(member, day);
        const status = shift ? shiftStatus(shift, day.time) : { key: "off" };
        return `<tr><td>${member.id}</td>
          <th scope="row"><a data-route href="${escape(url("detail", { cast: member.id }))}">${escape(personName(member, lang))}</a></th>
          <td>${t(member.area)}</td><td>${shift ? `${shift.start}–${shift.end}` : "—"}</td>
          <td>${t(status.key, { time: status.time })}</td><td>${stockFor(member, wallet)}</td></tr>`;
      }).join("")}</tbody>
    </table></div>
  </main>`;
}

export function accountPage(context) {
  return { account, messages, admin }[context.view](context);
}

export async function markThreadRead({ cast, wallet, transact, render }) {
  if (!wallet.conversations[cast]?.some((entry) => entry.unread)) return;
  await transact((state) => {
    for (const entry of state.conversations[cast] ?? []) delete entry.unread;
  });
  const route = new URLSearchParams(location.search);
  if (route.get("view") === "messages" && route.get("cast") === cast && document.activeElement?.id !== "message-input") render();
}

export async function accountSubmit(form, { member, transact, render }) {
  if (form.dataset.form !== "message" || !member) return;
  const text = new FormData(form).get("text")?.trim();
  if (!text || text.length > 500) return;
  form.querySelector("button").disabled = true;
  await transact((state) => {
    const sentAt = Date.now();
    state.conversations[member.id] ??= [];
    state.conversations[member.id].push({ text, sentAt }, { reply: true, sentAt: sentAt + 1 });
  });
  render("#message-input");
  const chat = document.querySelector(".bubbles");
  if (chat) chat.scrollTop = chat.scrollHeight;
}
