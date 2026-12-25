import { assetURL, avatar, breadcrumbs, buttonLink, currency, dateLabel, escape, homeSegment, pageTitle, personName, shopBracket, shopBracketText, shopDisplayName } from "./components.js";
import { accountText, avatarOptions, glyph, pointArt, profileImage } from "./account-ui.js";
import { messagesPage } from "./chat.js";
import { paymentLabel } from "./payment.js";
import { shiftForDate, shiftStatus } from "./schedule.js";
import { rewardRarity, stockFor, unreadCount } from "./wallet.js";

// Load alongside the initial data, before a tap can reveal the account view.
// Keep the stylesheet outside #app so re-rendering never drops its layout.
if (typeof document !== "undefined") {
  const sheet = document.createElement("link");
  sheet.rel = "stylesheet";
  sheet.href = assetURL("account.css");
  document.head.append(sheet);
}

const profileKey = "fuzox.profile.v1";

function readProfile() {
  try {
    const profile = JSON.parse(localStorage.getItem(profileKey));
    if (typeof profile?.name === "string") return profile;
  } catch { /* The blank profile also works without storage. */ }
  return { name: "", avatar: 0 };
}

/* v48: sign-in. Static hosting has no backend, so this is the front-end
   plus a config receptacle for real provider connections. While every
   config value below is empty the page runs in demo mode: choosing a
   provider or completing the email code flow only creates a local session
   in this browser (localStorage), nothing is sent anywhere, and the UI
   says so. To go live later, fill in the provider ids / email endpoint
   and wire the buttons to the provider SDKs at the marked spots. */
export const AUTH_PROVIDER_CONFIG = {
  google: { clientId: "" },
  apple: { clientId: "", redirectUri: "" },
  facebook: { appId: "" },
  line: { channelId: "" },
  email: { endpoint: "" },
  /* WhatsApp has no Google-style consumer OAuth. Sign-in is by phone
     number + a code delivered over WhatsApp/SMS, which in production runs
     on the WhatsApp Business Platform: a registered business number
     (phoneNumberId under a WhatsApp Business Account) sending an approved
     authentication template message. Fill these in to wire it up. */
  whatsapp: { businessAccountId: "", phoneNumberId: "", authTemplate: "" },
};
/* LINE is the fourth provider: it is a standard sign-in option for the
   site's home market and for Thai/Taiwanese visitors, matching the
   languages the site already ships. */
export const AUTH_PROVIDERS = [
  { id: "google", name: "Google", mark: "G" },
  { id: "apple", name: "Apple", mark: "A" },
  { id: "facebook", name: "Facebook", mark: "f" },
  { id: "line", name: "LINE", mark: "L" },
];
const authKey = "fuzox.auth.v1";
const pendingKey = "fuzox.auth.pending.v1";

export function authIsDemo() {
  return !Object.values(AUTH_PROVIDER_CONFIG)
    .some((entry) => Object.values(entry).some((value) => Boolean(value)));
}

function readAuth() {
  try {
    const session = JSON.parse(localStorage.getItem(authKey));
    if (session && typeof session.provider === "string") return session;
  } catch { /* No stored session. */ }
  return null;
}

function writeAuth(session) {
  try {
    if (session) localStorage.setItem(authKey, JSON.stringify(session));
    else localStorage.removeItem(authKey);
  } catch { /* Storage may be unavailable; the visit still works. */ }
}

/* Providers shown in the linked-accounts list: the four OAuth-style
   providers plus WhatsApp (phone-number based, see AUTH_PROVIDER_CONFIG). */
const LINKABLE_PROVIDERS = [...AUTH_PROVIDERS, { id: "whatsapp", name: "WhatsApp", mark: "W" }];

function providerName(id) {
  return LINKABLE_PROVIDERS.find((provider) => provider.id === id)?.name ?? id;
}

function openAuth({ render, lang }, startAt) {
  const a = accountText(lang);
  const dialog = document.querySelector(".mp-auth");
  if (!dialog) return;
  const finish = (session) => {
    writeAuth(session);
    dialog.close();
    render('[data-action="authOpen"]');
  };
  const newCode = () => String(Math.floor(100000 + Math.random() * 900000));
  const chooseStep = () => {
    dialog.innerHTML = `<form method="dialog">
      <div class="mp-line"><h2 id="mp-auth-title">${a("loginTitle")}</h2>
        <button type="button" class="mp-close" aria-label="×">${glyph("close")}</button></div>
      <p class="mp-auth-lead">${a("loginLead")}</p>
      <div class="mp-auth-providers">${AUTH_PROVIDERS.map((provider) => `
        <button type="button" class="mp-auth-provider mp-auth-provider--${provider.id}" data-provider="${provider.id}">
          <span class="mp-auth-mark" aria-hidden="true">${provider.mark}</span>${provider.name}
        </button>`).join("")}
        <button type="button" class="mp-auth-provider mp-auth-provider--whatsapp" data-whatsapp>
          <span class="mp-auth-mark" aria-hidden="true">W</span>${a("whatsappContinue")}
        </button></div>
      <p class="mp-auth-or" role="separator">${a("orDivider")}</p>
      <label class="mp-auth-field">${a("emailLabel")}
        <input type="email" autocomplete="email" inputmode="email" placeholder="you@example.com"></label>
      <p role="alert"></p>
      <button type="submit" class="button button--primary">${a("sendCode")}</button>
      ${authIsDemo() ? `<p class="mp-auth-demo">${a("demoNote")}</p>` : ""}
    </form>`;
    dialog.querySelector(".mp-close").onclick = () => dialog.close();
    dialog.querySelectorAll("[data-provider]").forEach((button) => {
      button.onclick = () => {
        /* Real connection point: with a client id configured, hand off to
           the provider's sign-in flow here instead of the demo session. */
        finish({ provider: button.dataset.provider, email: null,
          linked: { [button.dataset.provider]: true }, at: Date.now() });
      };
    });
    dialog.querySelector("[data-whatsapp]").onclick = phoneStep;
    const form = dialog.querySelector("form");
    const email = dialog.querySelector("input[type=email]");
    const error = dialog.querySelector("[role=alert]");
    form.onsubmit = (event) => {
      event.preventDefault();
      const value = email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        error.textContent = a("invalidEmail");
        email.focus();
        return;
      }
      /* Demo: the code is generated locally and shown on the next step;
         nothing is sent to the address. With an email endpoint configured,
         POST the address there and drop the on-screen code. */
      const code = newCode();
      try { sessionStorage.setItem(pendingKey, JSON.stringify({ email: value, code })); } catch { /* ignore */ }
      codeStep({ kind: "email", target: value, code });
    };
  };
  const phoneStep = () => {
    dialog.innerHTML = `<form method="dialog">
      <div class="mp-line"><h2 id="mp-auth-title">${a("phoneTitle")}</h2>
        <button type="button" class="mp-close" aria-label="×">${glyph("close")}</button></div>
      <p class="mp-auth-lead">${a("phoneLead")}</p>
      <label class="mp-auth-field">${a("phoneLabel")}
        <input type="tel" autocomplete="tel" inputmode="tel" placeholder="+81 90 0000 0000"></label>
      <p role="alert"></p>
      <button type="submit" class="button button--primary">${a("sendCode")}</button>
      <button type="button" class="button button--dark mp-auth-back">${a("back")}</button>
      ${authIsDemo() ? `<p class="mp-auth-demo">${a("demoNote")}</p>` : ""}
    </form>`;
    dialog.querySelector(".mp-close").onclick = () => dialog.close();
    dialog.querySelector(".mp-auth-back").onclick = chooseStep;
    const input = dialog.querySelector("input[type=tel]");
    const error = dialog.querySelector("[role=alert]");
    dialog.querySelector("form").onsubmit = (event) => {
      event.preventDefault();
      const value = input.value.trim();
      if (value.replace(/\D/g, "").length < 8) {
        error.textContent = a("invalidPhone");
        input.focus();
        return;
      }
      /* Demo: no WhatsApp/SMS message is sent. In production this POSTs
         the number to the backend, which sends the code through the
         WhatsApp Business Platform authentication template. */
      const code = newCode();
      try { sessionStorage.setItem(pendingKey, JSON.stringify({ phone: value, code })); } catch { /* ignore */ }
      codeStep({ kind: "whatsapp", target: value, code });
    };
    input.focus();
  };
  const codeStep = ({ kind, target, code }) => {
    dialog.innerHTML = `<form method="dialog">
      <div class="mp-line"><h2 id="mp-auth-title">${a("codeTitle")}</h2>
        <button type="button" class="mp-close" aria-label="×">${glyph("close")}</button></div>
      <p class="mp-auth-lead">${a(kind === "whatsapp" ? "codeLeadWhatsApp" : "codeLead")}</p>
      <p class="mp-auth-codebox">${a("demoCodeLabel")}: <strong>${code}</strong></p>
      <label class="mp-auth-field">${a("codeLabel")}
        <input type="text" autocomplete="one-time-code" inputmode="numeric" maxlength="6" placeholder="123456"></label>
      <p role="alert"></p>
      <button type="submit" class="button button--primary">${a("verify")}</button>
      <button type="button" class="button button--dark mp-auth-back">${a("back")}</button>
    </form>`;
    dialog.querySelector(".mp-close").onclick = () => dialog.close();
    dialog.querySelector(".mp-auth-back").onclick = kind === "whatsapp" ? phoneStep : chooseStep;
    const input = dialog.querySelector("input");
    const error = dialog.querySelector("[role=alert]");
    dialog.querySelector("form").onsubmit = (event) => {
      event.preventDefault();
      if (input.value.trim() !== code) {
        error.textContent = a("invalidCode");
        input.focus();
        return;
      }
      try { sessionStorage.removeItem(pendingKey); } catch { /* ignore */ }
      if (kind === "whatsapp") {
        const existing = readAuth();
        if (existing) {
          /* Linking to a signed-in account: keep the main provider. */
          finish({ ...existing, phone: existing.provider === "whatsapp" ? target : existing.phone,
            linked: { ...(existing.linked ?? {}), whatsapp: target } });
        } else {
          finish({ provider: "whatsapp", email: null, phone: target,
            linked: { whatsapp: target }, at: Date.now() });
        }
      } else {
        finish({ provider: "email", email: target, linked: {}, at: Date.now() });
      }
    };
    input.focus();
  };
  if (startAt === "whatsapp") phoneStep();
  else chooseStep();
  dialog.showModal();
}

function authSection({ lang, a }) {
  const session = readAuth();
  if (!session) {
    return `<section class="mp-card mp-auth-card" aria-label="${a("loginTitle")}">
      <h2>${a("loginTitle")}</h2>
      <p class="mp-auth-lead">${a("loginCta")}</p>
      <button type="button" class="button button--primary" data-action="authOpen">${a("login")}</button>
      ${authIsDemo() ? `<p class="mp-auth-demo">${a("demoNote")}</p>` : ""}
    </section>
    <dialog class="mp-editor mp-auth" aria-labelledby="mp-auth-title"></dialog>`;
  }
  const identity = session.provider === "email"
    ? `${a("viaEmail")} · ${escape(session.email ?? "")}`
    : session.provider === "whatsapp"
      ? `${a("viaWhatsApp")} · ${escape(session.phone ?? "")}`
      : `${providerName(session.provider)} · ${a("loggedInAs")}`;
  return `<section class="mp-card mp-auth-card" aria-label="${a("loginTitle")}">
    <div class="mp-line"><h2>${a("loggedInAs")}</h2>
      <button type="button" class="button button--dark" data-action="authLogout">${a("logout")}</button></div>
    <p class="mp-auth-identity">${identity}</p>
    <h3 class="mp-auth-linked">${a("linkedTitle")}</h3>
    <ul class="mp-auth-links">${LINKABLE_PROVIDERS.map((provider) => {
      const isMain = session.provider === provider.id;
      const linked = isMain || Boolean(session.linked?.[provider.id]);
      /* WhatsApp connects through the phone-number flow, not a toggle. */
      const connectButton = provider.id === "whatsapp" && !linked
        ? `<button type="button" class="button button--primary" data-action="authWhatsApp">${a("connect")}</button>`
        : `<button type="button" class="button ${linked ? "button--dark" : "button--primary"}"
              data-action="authLinkToggle" data-provider="${provider.id}">${a(linked ? "disconnect" : "connect")}</button>`;
      return `<li><span class="mp-auth-provider-name"><span class="mp-auth-mark mp-auth-mark--${provider.id}" aria-hidden="true">${provider.mark}</span>${provider.name}</span>
        ${isMain ? `<span class="mp-auth-main">${a("mainLogin")}</span>` : connectButton}
      </li>`;
    }).join("")}</ul>
    ${authIsDemo() ? `<p class="mp-auth-demo">${a("demoNote")}</p>` : ""}
  </section>
  <dialog class="mp-editor mp-auth" aria-labelledby="mp-auth-title"></dialog>`;
}

/* v48: alert (notification) preferences. Settings only: they are stored in
   this browser (localStorage) and nothing is sent yet. A channel can be
   enabled only when it is connected to the account (email sign-in, LINE
   linked, or WhatsApp phone verified); otherwise the row routes the user
   to the connect flow. Alert types map to data the site already has:
   favorites + shifts, following + photo diaries, and bookings. */
const alertsKey = "fuzox.alerts.v1";
const ALERT_CHANNELS = ["email", "line", "whatsapp"];
const ALERT_TYPES = [["favShift", "alertFavShift"], ["diaryNew", "alertDiary"], ["booking", "alertBooking"]];

function readAlerts() {
  const defaults = {
    channels: { email: false, line: false, whatsapp: false },
    types: { favShift: true, diaryNew: false, booking: true },
  };
  try {
    const stored = JSON.parse(localStorage.getItem(alertsKey));
    if (stored) {
      return { channels: { ...defaults.channels, ...(stored.channels ?? {}) },
        types: { ...defaults.types, ...(stored.types ?? {}) } };
    }
  } catch { /* Defaults also work without storage. */ }
  return defaults;
}

function writeAlerts(prefs) {
  try { localStorage.setItem(alertsKey, JSON.stringify(prefs)); } catch { /* ignore */ }
}

function channelConnected(session, channel) {
  if (!session) return false;
  if (channel === "email") return session.provider === "email" && Boolean(session.email);
  if (channel === "line") return session.provider === "line" || Boolean(session.linked?.line);
  if (channel === "whatsapp") return session.provider === "whatsapp" || Boolean(session.linked?.whatsapp);
  return false;
}

function toggleButton(kind, key, on) {
  return `<button type="button" class="mp-toggle${on ? " is-on" : ""}" data-action="alertToggle"
    data-kind="${kind}" data-key="${key}" aria-pressed="${on}"><span>${on ? "ON" : "OFF"}</span></button>`;
}

function alertSection({ a }) {
  const session = readAuth();
  const prefs = readAlerts();
  const channelName = { email: a("channelEmail"), line: "LINE", whatsapp: "WhatsApp" };
  const channelRow = (channel) => {
    const connected = channelConnected(session, channel);
    let control;
    if (connected) {
      control = toggleButton("channel", channel, Boolean(prefs.channels[channel]));
    } else if (!session || channel === "email") {
      control = `<button type="button" class="button button--primary" data-action="authOpen">${a("connect")}</button>`;
    } else if (channel === "whatsapp") {
      control = `<button type="button" class="button button--primary" data-action="authWhatsApp">${a("connect")}</button>`;
    } else {
      control = `<button type="button" class="button button--primary" data-action="authLinkToggle" data-provider="line">${a("connect")}</button>`;
    }
    const name = connected ? channelName[channel]
      : `${channelName[channel]}<small class="mp-alert-need">${a("alertNeedLink")}</small>`;
    return `<li><span class="mp-alert-name">${name}</span><span class="mp-alert-ctl">${control}</span></li>`;
  };
  return `<section class="mp-card mp-auth-card mp-alerts" aria-label="${a("alertsTitle")}">
    <h2>${a("alertsTitle")}</h2>
    <p class="mp-auth-lead">${a("alertsLead")}</p>
    <ul class="mp-alert-rows">${ALERT_CHANNELS.map(channelRow).join("")}</ul>
    <ul class="mp-alert-rows">${ALERT_TYPES.map(([key, label]) =>
      `<li><span class="mp-alert-name">${a(label)}</span><span class="mp-alert-ctl">${toggleButton("type", key, Boolean(prefs.types[key]))}</span></li>`).join("")}</ul>
    <p class="mp-auth-demo">${a("alertsNote")}</p>
  </section>`;
}

async function thumbnail(file) {
  if (!file.type.startsWith("image/")) throw new Error("Invalid image");
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const edge = Math.min(image.width, image.height);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 256, 256);
    ctx.drawImage(image, (image.width - edge) / 2, (image.height - edge) / 2, edge, edge, 0, 0, 256, 256);
    return canvas.toDataURL("image/jpeg", .86);
  } finally {
    image.close();
  }
}

function editProfile({ render, lang, t }) {
  const a = accountText(lang);
  const profile = readProfile();
  const dialog = document.querySelector(".mp-editor");
  dialog.innerHTML = `<form>
    <div class="mp-line"><h2 id="mp-edit-title">${a("editProfile")}</h2>
      <button type="button" class="mp-close" aria-label="${t("close")}">${glyph("close")}</button></div>
    <div class="mp-avatar"></div>
    <button type="button" class="mp-upload">${a("choose")}</button>
    <input type="file" hidden accept="image/jpeg,image/png,image/webp,image/avif">
    <div class="mp-choices" role="group" aria-label="${a("avatar")}">${avatarOptions()}</div>
    <label>${a("name")}<input type="text" maxlength="32" autocomplete="nickname" required
      value="${escape(profile.name || a("guest"))}"></label>
    <p>${a("local")}</p><p role="alert"></p>
    <button type="submit" class="button button--primary">${a("save")}</button>
  </form>`;
  const file = dialog.querySelector("input[type=file]");
  const name = dialog.querySelector("input[type=text]");
  const error = dialog.querySelector("[role=alert]");
  const save = dialog.querySelector("[type=submit]");
  const choices = dialog.querySelectorAll("[data-avatar]");
  function select(value) {
    profile.avatar = value;
    dialog.querySelector(".mp-avatar").innerHTML = profileImage(value);
    choices.forEach((option) => option.setAttribute("aria-pressed", String(value === Number(option.dataset.avatar))));
    error.textContent = "";
  }
  choices.forEach((button, i) => {
    button.setAttribute("aria-label", `${a("avatar")} ${i + 1}`);
    button.onclick = () => select(i);
  });
  select(profile.avatar);
  dialog.querySelector(".mp-close").onclick = () => dialog.close();
  const upload = dialog.querySelector(".mp-upload");
  upload.onclick = () => file.click();
  file.onchange = async () => {
    if (!file.files.length) return;
    save.disabled = upload.disabled = true;
    choices.forEach((button) => { button.disabled = true; });
    try {
      select(await thumbnail(file.files[0]));
    } catch {
      error.textContent = a("invalidImage");
    } finally {
      file.value = "";
      save.disabled = upload.disabled = false;
      choices.forEach((button) => { button.disabled = false; });
    }
  };
  dialog.querySelector("form").onsubmit = (event) => {
    event.preventDefault();
    if (save.disabled) return;
    if (!name.value.trim()) {
      error.textContent = a("invalidName");
      name.focus();
      return;
    }
    try {
      localStorage.setItem(profileKey, JSON.stringify({ name: name.value.trim(), avatar: profile.avatar }));
    } catch {
      error.textContent = a("error");
      return;
    }
    dialog.close();
    render('[data-action="editProfile"]');
  };
  dialog.showModal();
}

export function followButton(id, { wallet, lang }) {
  const following = wallet.following?.includes(id) ?? false;
  const a = accountText(lang);
  return `<button class="button button--${following ? "light" : "primary"}" type="button" data-action="followToggle"
    data-cast="${escape(id)}" aria-pressed="${following}" title="${a(following ? "unfollow" : "follow")}">${following ? "✓ " + a("following") : "＋ " + a("follow")}</button>`;
}

export async function accountAction(action, control, context) {
  if (action === "editProfile") return editProfile(context);
  if (action === "authOpen") return openAuth(context);
  if (action === "authWhatsApp") return openAuth(context, "whatsapp");
  if (action === "alertToggle") {
    const { kind, key } = control.dataset;
    const prefs = readAlerts();
    if (kind === "channel" && ALERT_CHANNELS.includes(key)) {
      if (!channelConnected(readAuth(), key)) return;
      prefs.channels[key] = !prefs.channels[key];
    } else if (kind === "type" && ALERT_TYPES.some(([type]) => type === key)) {
      prefs.types[key] = !prefs.types[key];
    } else return;
    writeAlerts(prefs);
    return context.render(`[data-action="alertToggle"][data-kind="${kind}"][data-key="${key}"]`);
  }
  if (action === "authLogout") {
    writeAuth(null);
    return context.render('[data-action="authOpen"]');
  }
  if (action === "authLinkToggle") {
    const session = readAuth();
    const provider = control.dataset.provider;
    if (!session || !provider || provider === session.provider) return;
    const linked = { ...(session.linked ?? {}) };
    if (linked[provider]) delete linked[provider];
    else linked[provider] = true;
    writeAuth({ ...session, linked });
    return context.render(`[data-action="authLinkToggle"][data-provider="${provider}"]`);
  }
  const id = control.dataset.cast;
  if (!context.members.some((member) => member.id === id)) return;
  control.disabled = true;
  await context.transact((state) => {
    const ids = new Set(state.following);
    if (ids.has(id)) ids.delete(id);
    else ids.add(id);
    state.following = [...ids];
  });
  if (control.isConnected) context.render(`[data-action="followToggle"][data-cast="${id}"]`);
}

function dashboard({ wallet, lang, t, url, a, link }) {
  const profile = readProfile();
  const unread = unreadCount(wallet);
  const count = wallet.reservations.length;
  const stats = [
    ["reservations", a("bookings"), count],
    ["following", a("following"), wallet.following?.length ?? 0],
    ["favorites", t("favorites"), wallet.favorites.length],
  ];
  const perks = [
    ["video", a("videos"), link("videos")], ["goods", t("goods"), url("goods")],
    ["coupon", t("coupon"), link("coupons")], ["gacha", t("gacha"), url("gacha")],
  ];
  const activity = [
    ["reservations", a("reservations")], ["shops", a("myShops")], ["purchases", t("history")], ["wins", a("wins")],
  ];
  return `<div class="mp-line mp-heading"><h1 id="page-title" tabindex="-1">${t("account")}</h1>
    <a data-route href="${escape(url("messages"))}" class="mp-mail" aria-label="${t("messages")}${unread ? " · " + t("unread", { count: unread }) : ""}">
      ${glyph("mail")}${unread ? `<span>${unread > 99 ? "99+" : unread}</span>` : ""}</a>
    </div>
    <div class="mp-grid">
      <section class="mp-card mp-profile" aria-label="${t("profile")}">
        <div class="mp-line mp-identity"><div class="mp-avatar">${profileImage(profile.avatar)}</div>
          <h2 dir="auto">${escape(profile.name || a("guest"))}</h2>
          <button type="button" data-action="editProfile" class="mp-edit">${glyph("edit")}${a("edit")}</button>
        </div>
        <div class="mp-stats">${stats.map(([tab, label, value]) =>
          `<a data-route href="${escape(link(tab))}"><strong>${value}</strong><span>${label}</span></a>`).join("")}</div>
      </section>
      ${authSection({ lang, a })}
      ${alertSection({ a })}
      <section class="mp-wallet">
        ${pointArt()}
        <div class="mp-line"><h2>${a("balance")}</h2>
          <a data-route href="${escape(link("points"))}" class="mp-history">${glyph("clock")}${a("history")}</a>
        </div>
        <strong class="mp-value">${Number(wallet.points).toLocaleString(lang)}<span>P</span></strong>
        <a data-route href="${escape(url("points"))}" class="mp-buy">${glyph("plus")}${a("buy")}</a>
      </section>
      <section class="mp-section"><h2>${a("benefits")}</h2>
        <div class="mp-tiles">${perks.map(([key, label, href]) => `<a class="mp-card mp-tile" data-route href="${escape(href)}">
          <span class="mp-dot mp-${key}">${glyph(key)}</span>${label}${glyph("arrow")}</a>`).join("")}</div>
      </section>
      <section class="mp-section"><h2>${a("activity")}</h2>
        <div class="mp-card mp-rows">${activity.map(([key, label]) => `<a data-route href="${escape(link(key))}">
          ${glyph(key === "shops" ? "shop" : key)}<span>${label}</span>${key === "reservations" ? `<b>${count}</b>` : ""}${key === "shops" ? `<b>${wallet.shopFavorites?.length ?? 0}</b>` : ""}${glyph("arrow")}</a>`).join("")}</div>
      </section>
    </div>
    <dialog class="mp-editor" aria-labelledby="mp-edit-title"></dialog>`;
}

function empty(text) {
  return `<p class="mp-empty">${escape(text)}</p>`;
}

function memberLink(id, context) {
  const { members, lang, url } = context;
  const member = members.find((item) => item.id === id);
  if (!member) return escape(id);
  return `<a data-route href="${escape(url("detail", { cast: id }))}">${escape(personName(member, lang))}</a>${shopBracket(member, context)}`;
}

function savedMembers(context) {
  const { members, tab, wallet, t, a, lang, url } = context;
  const favorites = tab === "favorites";
  const ids = wallet[tab] ?? [];
  if (!ids.length) return empty(favorites ? t("emptyFavorites") : a("emptyFollow")) + buttonLink(url("roster"), t("findCast"));
  return `<ul>${ids.slice().reverse().map((id) => {
    const member = members.find((item) => item.id === id);
    return `<li class="mp-person">
      ${member ? avatar(member, lang) : ""}
      <div>${memberLink(id, context)}</div>
      ${favorites ? `<button type="button" class="mp-heart" data-action="favoriteToggle" data-cast="${escape(id)}"
        aria-pressed="true" aria-label="${escape(t("saved"))}">${glyph("heart")}</button>` : followButton(id, context)}
    </li>`;
  }).join("")}</ul>`;
}

function keptShops(context) {
  const { shops, wallet, t, a, lang, url } = context;
  const ids = wallet.shopFavorites ?? [];
  if (!ids.length) return empty(a("emptyShops")) + buttonLink(url("shops"), t("shops"));
  return `<ul>${ids.slice().reverse().map((id) => {
    const shop = shops.find((item) => item.id === id);
    if (!shop) return "";
    return `<li class="mp-person">
      <div><a data-route href="${escape(url("shop", { shop: id }))}">${escape(shopDisplayName(shop, lang))}</a></div>
      <button type="button" class="mp-heart" data-action="shopKeepToggle" data-shop="${escape(id)}"
        aria-pressed="true" aria-label="${escape(t("keptShop"))}">${glyph("heart")}</button>
    </li>`;
  }).join("")}</ul>`;
}

function reservations(context) {
  const { wallet, t, lang } = context;
  if (!wallet.reservations.length) return empty(t("emptyReservations"));
  return `<ul>${wallet.reservations.slice().reverse().map((entry) => `<li class="record">
    <div><strong>${memberLink(entry.cast, context)}</strong>
      <span>${dateLabel(entry.date, lang)} · ${escape(entry.time)} ${t("timezone")}</span>
      <span>${escape(t(entry.place))} · ${escape(t("bookingNumber", { id: entry.id }))}</span>
      ${paymentLabel(entry.method, t) ? `<span class="record-payment">${paymentLabel(entry.method, t)}</span>` : ""}
    </div>
    <span class="badge badge--new">${escape(t(entry.status))}</span>
  </li>`).join("")}</ul>`;
}

function purchaseHistory(context) {
  const { wallet, members, t, lang, tab, a } = context;
  const points = tab === "points";
  const items = wallet.history.slice().reverse()
    .filter((event) => !points || event.type === "points" || event.type === "gacha")
    .sort((a, b) => b.timestamp - a.timestamp);
  if (!items.length) return empty(points ? a("emptyPoints") : t("historyEmpty"));
  return `<ol class="history-list">${items.map((event) => {
    const date = new Date(event.timestamp);
    const when = dateLabel(date, lang, { dateStyle: "medium", timeStyle: "short" });
    const member = event.type === "gacha" ? members.find(({ id }) => id === event.cast) : null;
    const title = event.type === "points" ? t("pointPack", { count: event.points })
      : event.type === "gacha" ? t("historyDraw") : event.type === "video" ? t("video") : t("goods");
    const description = event.type === "points" ? t("historyPoints", { count: event.points })
      : event.type === "gacha" ? `${member ? personName(member, lang) : event.cast}${member ? shopBracketText(member, context) : ""} · ${t(event.result)} · ${rewardRarity(event)}` : event.name ?? "";
    const amount = points ? (event.type === "points" ? `+${event.points} P` : `−${event.cost} P`)
      : event.type === "gacha" ? t("pointsSpent", { count: event.cost })
      : Number.isFinite(event.price) ? currency(event.price, lang) : "";
    return `<li class="record" data-history-type="${escape(event.type)}">
      <div><strong>${escape(title)}</strong><span>${escape(description)}</span>
        ${paymentLabel(event.method, t) ? `<span class="record-payment">${paymentLabel(event.method, t)}</span>` : ""}
        <time datetime="${date.toISOString()}">${escape(when)} ${t("timezone")}</time></div>
      <strong>${escape(amount)}</strong>
    </li>`;
  }).join("")}</ol>`;
}

function collection(context) {
  const { wallet, tab, a, lang, t, url, members } = context;
  const videos = tab === "videos";
  const purchases = videos ? wallet.history.filter((event) => event.type === "video") : [];
  const prizes = wallet.rewards.filter((item) => !videos || item.type === "video");
  const items = [...purchases, ...prizes].reverse();
  const rows = items.length ? `<ul>${items.map((item) => {
    const member = members.find((entry) => entry.id === item.cast);
    return `<li class="mp-person">
      ${member ? avatar(member, lang) : ""}
      <div><strong>${escape(item.name || t(item.type === "video" ? "prizeVideo" : "prizeCoupon"))}</strong>
        ${item.cast ? `<div>${memberLink(item.cast, context)}</div>` : ""}</div>
      ${item.rarity ? `<b>${rewardRarity(item)}</b>` : ""}
    </li>`;
  }).join("")}</ul>` : empty(videos ? a("emptyVideos") : t("emptyCollection"));
  return rows + buttonLink(url("gacha"), t("gacha"));
}

function coupons({ shops, lang, url, a }) {
  const examples = shops.filter((shop) => shop.featured).slice(0, 3);
  return `<ul class="mp-examples">${examples.map((shop, i) => {
    const valid = new Date();
    valid.setUTCDate(valid.getUTCDate() + 14 * (i + 1));
    return `<li>
      <div class="mp-line"><strong>${currency((i + 1) * 1000, lang)}${a("discount")}</strong><b>${a("sample")}</b></div>
      <a href="${escape(url("shop", { shop: shop.id }))}" data-route>${escape(shopDisplayName(shop, lang))}</a>
      <small>${a("expiry")} · ${dateLabel(valid, lang, { dateStyle: "long" })}</small>
    </li>`;
  }).join("")}</ul>`;
}

function account(context) {
  const { lang, t, tab, url } = context;
  const a = accountText(lang);
  const pages = {
    reservations: [a("reservations"), reservations],
    shops: [a("myShops"), keptShops],
    following: [a("following"), savedMembers],
    favorites: [t("favorites"), savedMembers],
    points: [a("points"), purchaseHistory],
    videos: [a("videos"), collection],
    coupons: [t("coupon"), coupons],
    purchases: [t("history"), purchaseHistory],
    wins: [a("wins"), collection],
  };
  const subpage = Object.hasOwn(pages, tab) && pages[tab];
  const view = { ...context, a, link: (tab) => url("account", { tab }) };
  return `<main id="main" class="mp-page">
    <div class="mp-wrap${subpage ? " mp-sub" : ""}">
      ${breadcrumbs(context, subpage
        ? [homeSegment(context), [url("account"), t("account")], [null, subpage[0]]]
        : [homeSegment(context), [null, t("account")]])}
      ${subpage ? `<a class="mp-back" href="${escape(url("account"))}" data-route>${glyph("arrow")}${t("account")}</a>
        <h1 id="page-title" tabindex="-1">${subpage[0]}</h1>
        <div class="mp-card mp-body">${subpage[1](view)}</div>` : dashboard(view)}
    </div>
  </main>`;
}

function admin(context) {
  const { t, members, lang, wallet, day, url } = context;
  return `<main id="main" class="container content-page">
    ${breadcrumbs(context, [homeSegment(context), [null, t("admin")]])}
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
