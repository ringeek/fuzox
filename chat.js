import { avatar, breadcrumbs, dateLabel, escape, homeSegment, icon, pageTitle, personName, shopBracket } from "./components.js";
import { japanTime, shiftForDate } from "./schedule.js";

function messageText(message, t) {
  if (message.notice) return t("demoWelcome");
  return message.reply ? t("demoReply") : escape(message.text);
}

function messageDate(message) {
  return new Date(message.notice && message.sentAt < 1000
    ? Date.parse("2026-12-22T18:30:00+09:00") + message.sentAt * 60000 : message.sentAt);
}

function messageTime(message, context, inThread = false) {
  const date = messageDate(message);
  const today = japanTime(date).date === context.day.date;
  const options = inThread || today ? { hour: "numeric", minute: "2-digit" } : { month: "short", day: "numeric" };
  return `<time datetime="${date.toISOString()}">${dateLabel(date, context.lang, options)}</time>`;
}

function onlineStatus(member, { t, castStats }) {
  const online = castStats[member.id]?.online;
  return `<span class="online-state ${online ? "is-online" : ""}"><i aria-hidden="true"></i>${t(online ? "online" : "offline")}</span>`;
}

function threadRow(member, context, messages) {
  const { t, lang, area, url } = context;
  const unread = messages?.filter((entry) => entry.unread).length ?? 0;
  const latest = messages?.at(-1);
  return `<li class="thread-row">
    <a href="${escape(url("messages", { area, cast: member.id }))}" data-route>
      ${avatar(member, lang)}
      <span class="thread-copy">
        <strong>${escape(personName(member, lang))}</strong>${shopBracket(member, context)}
        <span class="thread-preview">${latest ? messageText(latest, t) : escape(t(member.area))}</span>
      </span>
      <span class="thread-meta">${latest ? messageTime(latest, context) : onlineStatus(member, context)}
        ${unread ? `<span class="thread-unread" aria-label="${t("unread", { count: unread })}">${unread > 99 ? "99+" : unread}</span>` : ""}
      </span>
    </a>
  </li>`;
}

export function conversations(context, area = "all") {
  const byId = new Map(context.members.map((member) => [member.id, member]));
  const threads = Object.entries(context.wallet.conversations)
    .filter(([id, messages]) => messages.length && byId.has(id) && (area === "all" || byId.get(id).area === area))
    .sort(([, left], [, right]) => messageDate(right.at(-1)) - messageDate(left.at(-1)));
  if (!threads.length) return `<p class="empty-state">${context.t(area === "all" ? "emptyMessages" : "noChatsInArea")}</p>`;
  return `<ul class="thread-list">${threads.map(([id, messages]) => threadRow(byId.get(id), context, messages)).join("")}</ul>`;
}

function inbox(context) {
  const { t, area, members, day, castStats, regionGroups, query, lang, url } = context;
  const present = new Set(members.map((member) => member.area));
  const choices = regionGroups.flatMap(({ prefectures }) => prefectures).filter(({ id }) => present.has(id));
  const scoped = members.filter((member) => area === "all" || member.area === area);
  const matching = scoped.filter((member) => Object.values(member.name).some((name) =>
    name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())));
  const online = scoped.filter(({ id }) => castStats[id]?.online).length;
  const onDuty = scoped.filter((member) => shiftForDate(member, day)).length;
  return `<main id="main" class="container content-page narrow-page inbox">
    ${breadcrumbs(context, [homeSegment(context), [null, t("messages")]])}
    ${pageTitle(t("messages"))}
    <dl class="inbox-counts">
      <div><dt>${t("onlineCount")}</dt><dd>${online}</dd></div>
      <div><dt>${t("todayCount")}</dt><dd>${onDuty}</dd></div>
    </dl>
    <nav class="area-filters" aria-label="${t("area")}">
      ${[{ id: "all", name: { [lang]: t("allAreas") } }, ...choices].map((choice) =>
        `<a class="chip" href="${escape(url("messages", { area: choice.id, query }))}" data-route data-stay="messageRegion"
          ${area === choice.id ? 'aria-current="page"' : ""}>${escape(choice.name[lang] ?? choice.name.en)}</a>`).join("")}
    </nav>
    <section class="panel inbox-threads">
      <div class="inbox-section-heading"><h2>${t("chats")}</h2>
        <a class="back-link" href="#find-cast">${t("findCast")} ↓</a></div>
      ${conversations(context, area)}
    </section>
    <section class="panel" id="find-cast" aria-labelledby="find-cast-title">
      <h2 id="find-cast-title">${t("findCast")}</h2>
      <form class="cast-search" data-form="messageSearch">
        <label class="sr-only" for="message-search">${t("searchCast")}</label>
        <input id="message-search" type="search" name="query" maxlength="60" value="${escape(query)}" placeholder="${t("searchCast")}">
        <button class="button button--dark">${t("apply")}</button>
      </form>
      ${matching.length ? `<ul class="thread-list cast-search-results">${matching.map((member) => threadRow(member, context)).join("")}</ul>`
        : `<p class="empty-state">${t("noMatches")}</p>`}
    </section>
  </main>`;
}

export function messagesPage(context) {
  const { t, member, lang, url, wallet, castStats, area } = context;
  if (!member) return inbox(context);
  const name = personName(member, lang);
  const history = wallet.conversations[member.id] ?? [];
  const stats = castStats[member.id];
  const lastReply = history.findLastIndex((message) => message.reply);
  let previousDay;
  const rows = history.map((message, index) => {
    const date = messageDate(message);
    const day = japanTime(date).date;
    const dayMarker = day === previousDay ? "" : `<li class="chat-date">
      <time datetime="${day}">${dateLabel(date, lang, { year: "numeric", month: "long", day: "numeric" })}</time></li>`;
    previousDay = day;
    return `${dayMarker}<li class="chat-line ${message.reply ? "chat-line--incoming" : "chat-line--outgoing"}">
      ${message.reply ? avatar(member, lang, true) : ""}
      <p class="chat-bubble">${messageText(message, t)}</p>
      <div class="chat-line-meta">${!message.reply && (message.readAt || index < lastReply) ? `<span>${t("readMessage")}</span>` : ""}
        ${messageTime(message, context, true)}</div>
    </li>`;
  }).join("");
  return `<main id="main" class="container content-page narrow-page chat-page">
    ${breadcrumbs(context, [homeSegment(context), [url("messages", { area }), t("messages")], [null, name]])}
    <section class="chat-frame" aria-labelledby="page-title">
      <header class="chat-header">
        ${avatar(member, lang)}<div>
          <h1 id="page-title" tabindex="-1">${escape(name)}${shopBracket(member, context)}</h1>
          <div class="chat-stats">${onlineStatus(member, context)}
            ${stats ? `<span>${t("replyRate", { rate: stats.replyRate })}</span><span>${t("replyTime", { minutes: stats.replyMinutes })}</span>` : ""}
          </div>
        </div>
      </header>
      <ol class="chat-log" aria-label="${escape(t("conversation", { name }))}" aria-live="polite">
        ${rows || `<li class="chat-date"><span>${t("startChat")}</span></li>`}
      </ol>
      <form data-form="message" class="chat-composer">
        <button type="button" class="chat-tool" data-action="chatPlaceholder" aria-label="${t("sticker")}">☺</button>
        <button type="button" class="chat-tool" data-action="chatPlaceholder" aria-label="${t("photo")}">${icon("photo")}</button>
        <label class="sr-only" for="message-input">${t("messageInput")}</label>
        <textarea name="text" id="message-input" rows="2" maxlength="500" required placeholder="${t("messageInput")}"></textarea>
        <button class="button button--primary" type="submit">${t("send")}</button>
      </form>
      <p class="chat-notice" aria-live="polite" hidden></p>
    </section>
  </main>`;
}

export async function markThreadRead({ cast, wallet, transact, render }) {
  if (!wallet.conversations[cast]?.some((entry) => entry.unread)) return;
  await transact((state) => {
    for (const entry of state.conversations[cast] ?? []) delete entry.unread;
  });
  const route = new URLSearchParams(location.search);
  if (route.get("view") === "messages" && route.get("cast") === cast && document.activeElement?.id !== "message-input") render();
}

export function chatAction(action, { t }) {
  if (action !== "chatPlaceholder") return;
  const notice = document.querySelector(".chat-notice");
  if (notice) {
    notice.hidden = false;
    notice.textContent = t("comingSoon");
  }
}

export async function chatSubmit(form, { member, area, url, go, transact, render }) {
  if (form.dataset.form === "messageSearch") {
    go(url("messages", { area, query: new FormData(form).get("query").trim() }), "#message-search");
    return;
  }
  if (form.dataset.form !== "message" || !member) return;
  const text = new FormData(form).get("text")?.trim();
  if (!text || text.length > 500) return;
  form.querySelector('[type="submit"]').disabled = true;
  await transact((state) => {
    const sentAt = Date.now();
    state.conversations[member.id] ??= [];
    state.conversations[member.id].push({ text, sentAt, readAt: sentAt + 1 }, { reply: true, sentAt: sentAt + 1 });
  });
  const route = new URLSearchParams(location.search);
  if (route.get("view") === "messages" && route.get("cast") === member.id) render("#message-input");
}
