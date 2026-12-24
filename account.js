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
