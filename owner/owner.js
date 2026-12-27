/* FUZOX運営コンソール（/owner/・フロントのみ・実バックエンドなし）
   - v23: 通報・相談の受信箱を追加。店舗側 /admin/ と同じ localStorage キー
     （fuzox.support.*）で同一ブラウザ内に限り共有される疑似連携。
   - v22: 管理画面を2系統に分離。本コンソールは「FUZOX運営側」で、全店舗を横断して管理する。
     各店舗の店舗側管理画面は別系統の /admin/（ログイン店舗に固定・他店切替なし）。
   - プラットフォーム運営側の管理画面。店舗側の /admin/ とは別系統。
   - データは公開サイトの data/*.json を読み込んで表示する（読み取り専用）。
   - 編集・フラグ類は localStorage（owner 専用キー）にのみ保存し、実データファイルは書き換えない。
   - 予約は一般サイトと同じ localStorage キー fuzox.wallet.v1 の reservations を読む。 */

const DATA = "../data/";
const ASSETS = "../assets/";
const LS_SHOP = "fuzox.owner.shopOverrides.v1";
const LS_HIDDEN_REVIEWS = "fuzox.owner.hiddenReviews.v1";
const LS_SHORTS = "fuzox.owner.shortsMemo.v1";
const LS_REPORTS = "fuzox.support.reports.v1";
const LS_THREADS = "fuzox.support.threads.v1";
const LS_USERFLAGS = "fuzox.support.userFlags.v1";
const SS_SESSION = "fuzox.owner.session";
const WALLET_KEY = "fuzox.wallet.v1";
const FEATURED_DEFAULT = ["osaka-casabianca", "osaka-aiconnect-umeda", "osaka-aiconnect"];
const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const NOTE_HTML = `<p class="notice">この管理画面内の保存は<strong>この端末のブラウザ内（localStorage）にのみ</strong>保存されます。公開サイトのデータは変更されません。</p>`;

const root = document.getElementById("owner-root");
const state = {
  shops: [], casts: [], diary: [], reviews: {}, feed: { shorts: [] }, columns: [],
  view: "dashboard", operator: "",
  shopEditId: null, inboxShop: "",
  castQuery: "", castShop: "",
  reviewShop: "", reviewScore: "",
  diaryShop: "",
};

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ja = (obj, fallback = "") => (obj && (obj.ja || obj.en)) || fallback;
const loadJSON = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; } };
const saveJSON = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const yen = (n) => (Number.isFinite(Number(n)) ? "¥" + Number(n).toLocaleString("ja-JP") : "—");
const todayKey = () => DAY_KEYS[new Date().getDay()];

async function fetchJSON(name) {
  const res = await fetch(DATA + name, { cache: "no-store" });
  if (!res.ok) throw new Error(name + " (" + res.status + ")");
  return res.json();
}

/* ---------- データ参照ヘルパー ---------- */
function shopById(id) { return state.shops.find((s) => s.id === id) || null; }
function shopName(id) { const s = shopById(id); return s ? ja(s.name, s.id) : id || "—"; }
function castById(id) { return state.casts.find((c) => c.id === id) || null; }
function castName(id) { const c = castById(id); return c ? ja(c.name, c.id) : id || "—"; }
function shopCasts(shopId) { return state.casts.filter((c) => c.shopId === shopId); }
function castPhoto(c) {
  const p = c && c.media && Array.isArray(c.media.photos) && c.media.photos[0];
  return p ? ASSETS + "cast/" + p : "";
}
function castShiftToday(c) {
  const w = c && c.schedule && c.schedule.weekly && c.schedule.weekly[todayKey()];
  return w && w.start ? w.start + "〜" + (w.end || "") : null;
}
function isWorkingToday(c) { return Boolean(castShiftToday(c)); }
function shopReviews(shopId) {
  const r = state.reviews[shopId];
  return r && Array.isArray(r.items) ? r : { rating: null, count: 0, items: [] };
}
function allReviewItems() {
  const out = [];
  for (const [shopId, r] of Object.entries(state.reviews)) {
    if (r && Array.isArray(r.items)) r.items.forEach((item, idx) => out.push({ shopId, idx, item }));
  }
  return out;
}
function reviewKey(shopId, idx) { return shopId + "#" + idx; }
function walletReservations() {
  let wallet = null;
  try { wallet = JSON.parse(localStorage.getItem(WALLET_KEY)); } catch { wallet = null; }
  return wallet && Array.isArray(wallet.reservations) ? wallet.reservations : [];
}
function shopOverrides() { return loadJSON(LS_SHOP, {}); }
function shopFeatured(s) {
  const ov = shopOverrides()[s.id] || {};
  if (typeof ov.featured === "boolean") return ov.featured;
  if (typeof s.featured === "boolean") return s.featured;
  return FEATURED_DEFAULT.includes(s.id);
}
function shopDisplay(s) {
  const ov = shopOverrides()[s.id] || {};
  return {
    name: ov.nameJa || ja(s.name, s.id),
    genre: ov.genreJa || ja(s.genre),
    area: ov.areaJa || ja(s.area),
    features: ov.featuresJa || ja(s.features),
    orderMemo: ov.orderMemo || "",
    notice: ov.notice || "",
    hasOverride: Object.keys(ov).length > 0,
  };
}

/* ---------- ログイン ---------- */
function renderLogin(error = "") {
  root.innerHTML = `<div class="login-wrap"><form class="login-card" id="login-form">
    <span class="login-badge">OWNER CONSOLE</span>
    <h1>FUZOX 運営コンソール</h1>
    <p class="login-sub">FUZOX運営側専用の管理画面です。全店舗のデータを横断して確認・管理します。各店舗向けの管理画面（/admin/）とは別のシステムです。</p>
    <div class="field"><label for="login-id">運営ID</label><input id="login-id" type="text" autocomplete="username" placeholder="運営IDを入力" value="${esc(state.operator || "")}"></div>
    <div class="field"><label for="login-pass">パスワード</label><input id="login-pass" type="password" autocomplete="current-password" placeholder="パスワードを入力">
    <p class="hint">※ デモ用ログインのため、任意のパスワードでログインできます。</p></div>
    ${error ? `<p class="login-error">${esc(error)}</p>` : ""}
    <button class="btn" type="submit" style="width:100%">ログイン</button>
    <p class="login-note">このコンソールでの編集・フラグ類は、このブラウザ内にのみ保存され、公開サイトのデータは変更されません。</p>
  </form></div>`;
  document.getElementById("login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("login-id").value.trim();
    const pass = document.getElementById("login-pass").value.trim();
    if (!id) { renderLogin("運営IDを入力してください。"); return; }
    if (!pass) { renderLogin("パスワードを入力してください。"); return; }
    sessionStorage.setItem(SS_SESSION, id);
    state.operator = id;
    state.view = "dashboard";
    renderApp();
  });
}

/* ---------- 共通レイアウト ---------- */
const NAV = [
  ["dashboard", "運営ダッシュボード"],
  ["shops", "店舗管理"],
  ["casts", "キャスト管理"],
  ["reviews", "口コミ管理"],
  ["diary", "日記管理"],
  ["bookings", "予約管理"],
  ["content", "コンテンツ管理"],
  ["inbox", "通報・相談"],
  ["userflags", "ユーザーフラグ"],
  ["options", "オプションプラン"],
  ["linebot", "LINEボット（学習デモ）"],
];
function renderApp() {
  root.innerHTML = `<div class="own-shell">
    <header class="own-header">
      <div class="brand"><strong>FUZOX</strong><span class="owner-tag">OWNER</span><span class="sub">FUZOX運営コンソール</span></div>
      <span class="spacer"></span>
      <span class="operator">${esc(state.operator || "運営者")}</span>
      <a href="../" style="font-size:13px">一般サイトを見る</a>
      <button class="btn ghost small" id="logout-btn">ログアウト</button>
    </header>
    <div class="own-body">
      <aside class="own-sidebar">
        <nav>${NAV.map(([key, label]) => `<button data-view="${key}" class="${state.view === key ? "active" : ""}">${label}</button>`).join("")}</nav>
        <p class="side-note">店舗向け管理画面は /admin/ です。こちらは運営側の全体管理用コンソールで、保存先はこのブラウザ内のみです。</p>
      </aside>
      <main class="own-main" id="owner-content"></main>
    </div>
  </div>`;
  root.querySelectorAll("nav button[data-view]").forEach((b) => b.addEventListener("click", () => { state.view = b.dataset.view; renderApp(); }));
  document.getElementById("logout-btn").addEventListener("click", () => { sessionStorage.removeItem(SS_SESSION); state.operator = ""; renderLogin(); });
  const content = document.getElementById("owner-content");
  ({ dashboard: viewDashboard, shops: viewShops, casts: viewCasts, reviews: viewReviews, diary: viewDiary, bookings: viewBookings, content: viewContent, inbox: viewInbox, userflags: viewUserFlags, options: viewOptionPlans, linebot: viewLineBot }[state.view] || viewDashboard)(content);
}

/* ---------- 運営ダッシュボード ---------- */
function viewDashboard(el) {
  const casts = state.casts;
  const working = casts.filter(isWorkingToday);
  const allReviews = allReviewItems();
  const scored = allReviews.filter((r) => Number.isFinite(Number(r.item.score)));
  const avg = scored.length ? scored.reduce((a, r) => a + Number(r.item.score), 0) / scored.length : null;
  const bookings = walletReservations();
  const shortsWithVideo = state.feed.shorts.filter((s) => s.video || s.web).length;
  el.innerHTML = `<h2>運営ダッシュボード</h2>
  ${NOTE_HTML}
  <div class="stat-grid">
    <div class="stat-card"><div class="num">${state.shops.length}<span class="unit">店</span></div><div class="lbl">登録店舗</div></div>
    <div class="stat-card"><div class="num">${casts.length}<span class="unit">名</span></div><div class="lbl">キャスト総数</div></div>
    <div class="stat-card"><div class="num">${working.length}<span class="unit">名</span></div><div class="lbl">本日出勤（全店舗）</div></div>
    <div class="stat-card"><div class="num">${allReviews.length}<span class="unit">件</span></div><div class="lbl">口コミ総数</div></div>
    <div class="stat-card"><div class="num">${avg ? avg.toFixed(2) : "—"}</div><div class="lbl">口コミ平均評価</div></div>
    <div class="stat-card"><div class="num">${state.diary.length}<span class="unit">件</span></div><div class="lbl">写メ日記総数</div></div>
    <div class="stat-card"><div class="num">${bookings.length}<span class="unit">件</span></div><div class="lbl">予約（このブラウザ内）</div></div>
    <div class="stat-card"><div class="num">${state.feed.shorts.length}<span class="unit">本</span></div><div class="lbl">ショート枠（動画あり ${shortsWithVideo} 本）</div></div>
  </div>
  <h3>店舗別サマリー</h3>
  <div class="panel"><div class="table-wrap"><table class="list"><thead><tr><th>店舗</th><th>エリア</th><th>featured</th><th>キャスト</th><th>本日出勤</th><th>口コミ</th><th>平均</th><th>日記</th></tr></thead><tbody>
  ${state.shops.map((s) => {
    const sc = shopCasts(s.id);
    const rev = shopReviews(s.id);
    const items = rev.items.filter((r) => Number.isFinite(Number(r.score)));
    const sAvg = items.length ? (items.reduce((a, r) => a + Number(r.score), 0) / items.length).toFixed(2) : "—";
    const dCount = state.diary.filter((d) => d.shopId === s.id).length;
    return `<tr><td><strong>${esc(shopDisplay(s).name)}</strong><br><span class="muted">${esc(s.id)}</span></td>
      <td>${esc(shopDisplay(s).area || "—")}</td>
      <td>${shopFeatured(s) ? `<span class="badge">featured</span>` : `<span class="muted">—</span>`}</td>
      <td>${sc.length}</td><td>${sc.filter(isWorkingToday).length}</td>
      <td>${rev.items.length}</td><td>${sAvg}</td><td>${dCount}</td></tr>`;
  }).join("")}
  </tbody></table></div></div>
  <p class="muted" style="margin:10px 0 0">※ 本日出勤は公開データの曜日別シフトから集計しています。各店舗が店舗側管理画面の「出勤管理」で変更した内容は、各店舗のブラウザ内にのみ保存されるため、このコンソールには反映されません。</p>`;
}

/* ---------- 店舗管理 ---------- */
function viewShops(el) {
  const overrides = shopOverrides();
  el.innerHTML = `<h2>店舗管理</h2>
  ${NOTE_HTML}
  <p class="notice">各店舗の出勤管理（日付別の出勤変更）やAPI連携設定は、各店舗の店舗側管理画面で店舗ごとに設定するものです。このコンソールでは確認・変更できません（店舗側の設定内容は各店舗のブラウザ内に保存されるため、ここには表示されません）。</p>
  <div class="panel"><div class="table-wrap"><table class="list"><thead><tr><th>店舗</th><th>エリア</th><th>キャスト</th><th>評価</th><th>featured</th><th>表示順メモ</th><th>上書き</th><th></th></tr></thead><tbody>
  ${state.shops.map((s) => {
    const d = shopDisplay(s);
    return `<tr>
      <td><strong>${esc(d.name)}</strong><br><span class="muted">${esc(s.id)}</span></td>
      <td>${esc(d.area || "—")}</td>
      <td>${shopCasts(s.id).length}</td>
      <td>★ ${s.rating ?? "—"}（${s.reviewCount ?? shopReviews(s.id).items.length}）</td>
      <td><label class="switch"><input type="checkbox" data-featured="${esc(s.id)}" ${shopFeatured(s) ? "checked" : ""}><span class="track"></span></label></td>
      <td><input class="inline-input" data-order="${esc(s.id)}" value="${esc(d.orderMemo)}" placeholder="例：10" style="width:76px"></td>
      <td>${d.hasOverride ? `<span class="badge navy">上書きあり</span>` : `<span class="muted">—</span>`}</td>
      <td><button class="btn ghost small" data-edit="${esc(s.id)}">${state.shopEditId === s.id ? "閉じる" : "情報を編集"}</button></td>
    </tr>`;
  }).join("")}
  </tbody></table></div></div>
  <div id="shop-edit-slot"></div>`;
  el.querySelectorAll("[data-featured]").forEach((input) => input.addEventListener("change", () => {
    const all = shopOverrides();
    all[input.dataset.featured] = { ...(all[input.dataset.featured] || {}), featured: input.checked };
    saveJSON(LS_SHOP, all);
    renderApp();
  }));
  el.querySelectorAll("[data-order]").forEach((input) => input.addEventListener("change", () => {
    const all = shopOverrides();
    all[input.dataset.order] = { ...(all[input.dataset.order] || {}), orderMemo: input.value.trim() };
    saveJSON(LS_SHOP, all);
  }));
  el.querySelectorAll("[data-edit]").forEach((btn) => btn.addEventListener("click", () => {
    state.shopEditId = state.shopEditId === btn.dataset.edit ? null : btn.dataset.edit;
    renderApp();
  }));
  if (state.shopEditId) renderShopEditForm(el.querySelector("#shop-edit-slot"), shopById(state.shopEditId), overrides[state.shopEditId] || {});
}
function renderShopEditForm(slot, s, ov) {
  if (!slot || !s) return;
  const v = (key, fallback) => (ov[key] !== undefined ? ov[key] : fallback ?? "");
  slot.innerHTML = `<form class="panel" id="shop-edit-form">
    <h3 style="margin-top:0">店舗情報の上書き編集：${esc(ja(s.name, s.id))}（${esc(s.id)}）</h3>
    <p class="hint" style="margin-bottom:12px">ここで保存した内容は運営コンソール内の表示にのみ使われます（公開データは変更されません）。空欄にすると公開データの表示に戻ります。</p>
    <div class="form-grid">
      <div class="field"><label>店舗名（日本語）</label><input name="nameJa" value="${esc(v("nameJa", ja(s.name)))}"></div>
      <div class="field"><label>店舗名（英語）</label><input name="nameEn" value="${esc(v("nameEn", s.name?.en || ""))}"></div>
      <div class="field"><label>ジャンル（日本語）</label><input name="genreJa" value="${esc(v("genreJa", ja(s.genre)))}"></div>
      <div class="field"><label>ジャンル（英語）</label><input name="genreEn" value="${esc(v("genreEn", s.genre?.en || ""))}"></div>
      <div class="field"><label>エリア（日本語）</label><input name="areaJa" value="${esc(v("areaJa", ja(s.area)))}"></div>
      <div class="field"><label>エリア（英語）</label><input name="areaEn" value="${esc(v("areaEn", s.area?.en || ""))}"></div>
      <div class="field wide"><label>特徴・紹介文（日本語）</label><textarea name="featuresJa">${esc(v("featuresJa", ja(s.features)))}</textarea></div>
      <div class="field wide"><label>特徴・紹介文（英語）</label><textarea name="featuresEn">${esc(v("featuresEn", s.features?.en || ""))}</textarea></div>
      <div class="field wide"><label>運営メモ・お知らせ</label><textarea name="notice" placeholder="運営側のメモ（コンソール内のみ）">${esc(v("notice", ""))}</textarea></div>
    </div>
    <button class="btn" type="submit">保存する</button>
    <button class="btn ghost" type="button" id="shop-edit-clear">上書きを全て消す</button>
    <span class="saved-flash" id="shop-edit-saved"></span>
    <p class="hint">現在の公開データ：評価 ★ ${s.rating ?? "—"}（口コミ ${s.reviewCount ?? 0} 件）／ 在籍キャスト ${shopCasts(s.id).length} 名 ／ 写真 ${Array.isArray(s.photos) ? s.photos.length : 0} 枚</p>
  </form>`;
  slot.querySelector("#shop-edit-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const all = shopOverrides();
    const prev = all[s.id] || {};
    const next = { ...prev };
    for (const [k, val] of fd.entries()) next[k] = typeof val === "string" ? val.trim() : val;
    all[s.id] = next;
    saveJSON(LS_SHOP, all);
    slot.querySelector("#shop-edit-saved").textContent = "保存しました（このブラウザ内）";
    setTimeout(() => renderApp(), 600);
  });
  slot.querySelector("#shop-edit-clear").addEventListener("click", () => {
    const all = shopOverrides();
    delete all[s.id];
    saveJSON(LS_SHOP, all);
    renderApp();
  });
}

/* ---------- キャスト管理 ---------- */
function viewCasts(el) {
  const q = state.castQuery.trim().toLowerCase();
  const matched = state.casts.filter((c) => {
    if (state.castShop && c.shopId !== state.castShop) return false;
    if (!q) return true;
    return ja(c.name, "").toLowerCase().includes(q) || String(c.id).toLowerCase().includes(q) || (c.name?.en || "").toLowerCase().includes(q);
  });
  const shown = matched.slice(0, 300);
  el.innerHTML = `<h2>キャスト管理</h2>
  ${NOTE_HTML}
  <div class="toolbar">
    <div class="field grow"><label>検索（名前・ID）</label><input id="cast-q" type="text" value="${esc(state.castQuery)}" placeholder="例：なゆ / FX-079"></div>
    <div class="field"><label>店舗</label><select id="cast-shop">
      <option value="">全店舗</option>
      ${state.shops.map((s) => `<option value="${esc(s.id)}" ${state.castShop === s.id ? "selected" : ""}>${esc(shopName(s.id))}</option>`).join("")}
    </select></div>
  </div>
  <p class="muted" style="margin:0 0 10px">該当 ${matched.length} 名${matched.length > shown.length ? `（先頭 ${shown.length} 名を表示）` : ""} ／ 全 ${state.casts.length} 名</p>
  <p class="muted" style="margin:0 0 10px">※ 本日のシフトは公開データの曜日別シフトです。各店舗が出勤管理で変更した内容（店舗側のブラウザ内保存）は反映されません。</p>
  <div class="panel"><div class="table-wrap"><table class="list"><thead><tr><th>キャスト</th><th>店舗</th><th>年齢</th><th>評価</th><th>本日のシフト</th><th>状態</th></tr></thead><tbody>
  ${shown.map((c) => `<tr>
    <td><span class="cast-cell">${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="" loading="lazy">` : ""}<span><strong>${esc(ja(c.name, c.id))}</strong><br><span class="id">${esc(c.id)}</span></span></span></td>
    <td>${esc(shopName(c.shopId))}</td>
    <td>${c.age ?? "—"}</td>
    <td>★ ${c.rating ?? "—"}（${c.reviewCount ?? 0}）</td>
    <td>${esc(castShiftToday(c) || "—")}</td>
    <td>${isWorkingToday(c) ? `<span class="badge">本日出勤</span>` : `<span class="muted">—</span>`}</td>
  </tr>`).join("")}
  </tbody></table></div>
  ${matched.length ? "" : `<p class="empty">該当するキャストがいません。</p>`}</div>`;
  el.querySelector("#cast-q").addEventListener("input", (e) => { state.castQuery = e.target.value; clearTimeout(viewCasts._t); viewCasts._t = setTimeout(() => renderApp(), 250); });
  el.querySelector("#cast-shop").addEventListener("change", (e) => { state.castShop = e.target.value; renderApp(); });
}

/* ---------- 口コミ管理 ---------- */
function viewReviews(el) {
  const hidden = new Set(loadJSON(LS_HIDDEN_REVIEWS, []));
  const all = allReviewItems();
  const matched = all.filter(({ shopId, item }) => {
    if (state.reviewShop && shopId !== state.reviewShop) return false;
    if (state.reviewScore) {
      const sc = Number(item.score);
      if (state.reviewScore === "low") { if (!(sc < 3)) return false; }
      else if (sc !== Number(state.reviewScore)) return false;
    }
    return true;
  });
  const hiddenCount = matched.filter(({ shopId, idx }) => hidden.has(reviewKey(shopId, idx))).length;
  const shown = matched.slice(0, 200);
  el.innerHTML = `<h2>口コミ管理</h2>
  ${NOTE_HTML}
  <div class="toolbar">
    <div class="field"><label>店舗</label><select id="rev-shop">
      <option value="">全店舗</option>
      ${state.shops.map((s) => `<option value="${esc(s.id)}" ${state.reviewShop === s.id ? "selected" : ""}>${esc(shopName(s.id))}</option>`).join("")}
    </select></div>
    <div class="field"><label>評価</label><select id="rev-score">
      <option value="">全て</option>
      ${[5, 4, 3, 2, 1].map((n) => `<option value="${n}" ${state.reviewScore === String(n) ? "selected" : ""}>★ ${n}</option>`).join("")}
      <option value="low" ${state.reviewScore === "low" ? "selected" : ""}>★ 3未満</option>
    </select></div>
  </div>
  <p class="muted" style="margin:0 0 10px">該当 ${matched.length} 件（うち非表示フラグ ${hiddenCount} 件）／ 全 ${all.length} 件${matched.length > shown.length ? ` ／ 先頭 ${shown.length} 件を表示` : ""}</p>
  <div class="panel">
  ${shown.length ? shown.map(({ shopId, idx, item: r }) => {
    const key = reviewKey(shopId, idx);
    const isHidden = hidden.has(key);
    return `<div class="review-item ${isHidden ? "is-hidden" : ""}">
      <span class="score">★ ${r.score ? Number(r.score).toFixed(1) : "—"}</span><strong>${esc(r.title || "")}</strong>
      ${isHidden ? `<span class="badge warn">非表示フラグ（管理画面内）</span>` : ""}
      <div class="meta">${esc(shopName(shopId))} ・ ${esc(r.reviewer || "")}${r.reviewerAge ? "（" + esc(r.reviewerAge) + "）" : ""} ・ ${esc(r.date || "")}${r.usage ? " ・ " + esc(r.usage) : ""}${r.castName ? " ・ 対象：" + esc(r.castName) : ""}</div>
      <p>${esc(r.body || "")}</p>
      <div class="row-actions"><button class="btn ghost small" data-toggle-review="${esc(key)}">${isHidden ? "非表示を解除" : "非表示にする"}</button></div>
    </div>`;
  }).join("") : `<p class="empty">該当する口コミがありません。</p>`}
  </div>`;
  el.querySelector("#rev-shop").addEventListener("change", (e) => { state.reviewShop = e.target.value; renderApp(); });
  el.querySelector("#rev-score").addEventListener("change", (e) => { state.reviewScore = e.target.value; renderApp(); });
  el.querySelectorAll("[data-toggle-review]").forEach((btn) => btn.addEventListener("click", () => {
    const set = new Set(loadJSON(LS_HIDDEN_REVIEWS, []));
    if (set.has(btn.dataset.toggleReview)) set.delete(btn.dataset.toggleReview); else set.add(btn.dataset.toggleReview);
    saveJSON(LS_HIDDEN_REVIEWS, [...set]);
    renderApp();
  }));
}

/* ---------- 日記管理 ---------- */
function viewDiary(el) {
  const matched = state.diary.filter((d) => !state.diaryShop || d.shopId === state.diaryShop);
  const shown = matched.slice(0, 200);
  el.innerHTML = `<h2>日記管理</h2>
  ${NOTE_HTML}
  <div class="toolbar">
    <div class="field"><label>店舗</label><select id="diary-shop">
      <option value="">全店舗</option>
      ${state.shops.map((s) => `<option value="${esc(s.id)}" ${state.diaryShop === s.id ? "selected" : ""}>${esc(shopName(s.id))}</option>`).join("")}
    </select></div>
  </div>
  <p class="muted" style="margin:0 0 10px">該当 ${matched.length} 件 ／ 全 ${state.diary.length} 件${matched.length > shown.length ? ` ／ 先頭 ${shown.length} 件を表示` : ""}</p>
  <div class="panel">
  ${shown.length ? shown.map((d) => {
    const photo = d.photo ? ASSETS + "diary/" + d.photo : "";
    const cast = d.castId ? castById(d.castId) : null;
    return `<div class="diary-item">
      ${photo ? `<img src="${esc(photo)}" alt="" loading="lazy" onerror="this.style.display='none'">` : ""}
      <div><strong>${esc(d.title || "")}</strong> <span class="muted">${esc(d.id || "")}</span>
      <div class="meta">${esc(d.author || (cast ? ja(cast.name, "") : ""))} ・ ${esc(shopName(d.shopId))} ・ ${esc(d.date || "")}${d.photo ? " ・ 写真あり" : ""}</div>
      <p>${esc(String(d.body || "").slice(0, 180))}${String(d.body || "").length > 180 ? "…" : ""}</p></div>
    </div>`;
  }).join("") : `<p class="empty">該当する日記がありません。</p>`}
  </div>`;
  el.querySelector("#diary-shop").addEventListener("change", (e) => { state.diaryShop = e.target.value; renderApp(); });
}

/* ---------- 予約管理 ---------- */
function viewBookings(el) {
  const bookings = walletReservations();
  el.innerHTML = `<h2>予約管理</h2>
  <p class="notice">一般サイトで<strong>このブラウザから行われた予約</strong>（localStorage の保存分）を全件表示します。実予約システムとは連携していません。</p>
  <div class="panel">${bookings.length ? `<div class="table-wrap"><table class="list"><thead><tr><th>キャスト</th><th>店舗</th><th>日時</th><th>コース</th><th>金額</th><th>状態</th></tr></thead><tbody>
    ${bookings.map((r) => {
      const cid = r.cast || r.castId || r.member || r.cast_id;
      const cast = cid ? castById(cid) : null;
      return `<tr><td>${esc(cast ? ja(cast.name, cid) : cid || "—")}</td>
      <td>${esc(cast ? shopName(cast.shopId) : "—")}</td>
      <td>${esc(r.date || r.day || r.when || "—")} ${esc(r.time || r.start || "")}</td>
      <td>${esc(r.course || r.plan || "—")}</td>
      <td>${r.price || r.total ? yen(r.price || r.total) : "—"}</td>
      <td>${esc(r.status || "予約済み")}</td></tr>`;
    }).join("")}
    </tbody></table></div>` : `<p class="empty">表示できる予約がありません。一般サイトで予約が入るとここに表示されます。</p>`}</div>`;
}

/* ---------- コンテンツ管理 ---------- */
const BANNERS = [
  ["banner-gacha.webp", "ガチャバナー", "トップのカルーセル／ガチャページのヒーロー"],
  ["banner-regions.webp", "地域バナー", "トップのカルーセル"],
  ["banner-recruit.webp", "キャスト募集バナー", "トップのカルーセル／フィード差し込み（日本語版のみ）"],
  ["banner-partner.webp", "パートナー募集バナー", "トップのカルーセル／フィード差し込み"],
];
function viewContent(el) {
  const memos = loadJSON(LS_SHORTS, {});
  el.innerHTML = `<h2>コンテンツ管理</h2>
  ${NOTE_HTML}
  <h3>ショート動画（feed.json・全 ${state.feed.shorts.length} 件）</h3>
  <div class="shorts-grid">
  ${state.feed.shorts.map((s) => {
    const cast = s.cast ? castById(s.cast) : null;
    const memo = memos[s.id] || {};
    const poster = s.poster ? ASSETS + "shorts/" + s.poster : "";
    return `<div class="short-card ${memo.hidden ? "is-hidden" : ""}">
      <div class="thumb">${poster ? `<img src="${esc(poster)}" alt="" loading="lazy" onerror="this.remove()">` : ""}<span>${s.video || s.web ? "動画" : "写真のみ"}</span></div>
      <div class="sc-body">
        <span class="sid">${esc(s.id)}</span> ${memo.hidden ? `<span class="badge warn">非表示メモ</span>` : ""}
        <div class="nm">${esc(cast ? ja(cast.name, s.cast) : s.cast || "—")}</div>
        <div class="muted">${esc(cast ? shopName(cast.shopId) : "")}</div>
        <div class="muted">動画：${esc(s.web || s.video || "なし")} ／ 原本：${esc(s.video || "—")}</div>
        <label style="display:flex;gap:6px;align-items:center;margin-top:7px;font-size:12px"><input type="checkbox" data-short-hidden="${esc(s.id)}" ${memo.hidden ? "checked" : ""}> 非表示メモ</label>
        <input type="text" data-short-memo="${esc(s.id)}" value="${esc(memo.memo || "")}" placeholder="表示状態メモ">
      </div>
    </div>`;
  }).join("")}
  </div>
  <h3>バナー（assets/site/）</h3>
  <div class="banner-grid">
  ${BANNERS.map(([file, label, usage]) => `<div class="banner-card">
    <img src="${esc(ASSETS + "site/" + file)}" alt="${esc(label)}" loading="lazy" onerror="this.style.display='none'">
    <div class="bc-body"><strong>${esc(label)}</strong><br><span class="muted">${esc(file)}</span><br>${esc(usage)}</div>
  </div>`).join("")}
  </div>
  <h3>コラム（columns.json・全 ${state.columns.length} 件）</h3>
  <div class="panel"><div class="table-wrap"><table class="list"><thead><tr><th>ID</th><th>タイトル</th><th>カテゴリ</th><th>slug</th><th>本文の言語</th><th>ブロック数</th></tr></thead><tbody>
  ${state.columns.map((c) => {
    const langs = c.body && typeof c.body === "object" ? Object.keys(c.body) : [];
    const blocks = langs.reduce((a, l) => a + (Array.isArray(c.body[l]) ? c.body[l].length : 0), 0);
    return `<tr><td>${esc(c.id || "")}</td><td><strong>${esc(ja(c.title, c.id || ""))}</strong></td><td>${esc(ja(c.category))}</td><td><span class="muted">${esc(c.slug || "")}</span></td><td>${esc(langs.join(" / ") || "—")}</td><td>${blocks}</td></tr>`;
  }).join("")}
  </tbody></table></div></div>`;
  el.querySelectorAll("[data-short-hidden]").forEach((input) => input.addEventListener("change", () => {
    const all = loadJSON(LS_SHORTS, {});
    all[input.dataset.shortHidden] = { ...(all[input.dataset.shortHidden] || {}), hidden: input.checked };
    saveJSON(LS_SHORTS, all);
    renderApp();
  }));
  el.querySelectorAll("[data-short-memo]").forEach((input) => input.addEventListener("change", () => {
    const all = loadJSON(LS_SHORTS, {});
    all[input.dataset.shortMemo] = { ...(all[input.dataset.shortMemo] || {}), memo: input.value.trim() };
    saveJSON(LS_SHORTS, all);
  }));
}

/* ---------- 通報・相談 受信箱（v23） ----------
   店舗側 /admin/ と同じ localStorage キー（fuzox.support.*）を読むことで、
   同一ブラウザ内では店舗の通報・相談がここに届く（実サーバー連携は未実装）。 */
function loadReports() { const v = loadJSON(LS_REPORTS, []); return Array.isArray(v) ? v : []; }
function saveReports(list) { saveJSON(LS_REPORTS, list); }
function loadThreads() { const v = loadJSON(LS_THREADS, {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
function saveThreads(t) { saveJSON(LS_THREADS, t); }
function fmtDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return (d.getMonth() + 1) + "/" + d.getDate() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}
const REPORT_TYPE_LABELS = { review: "口コミ", cast: "キャスト情報", other: "その他" };
const REPORT_STATUSES = ["受付済み", "確認中", "対応済み"];

function viewInbox(el) {
  const reports = loadReports();
  const threads = loadThreads();
  const threadShops = state.shops.filter((s) => threads[s.id] && Array.isArray(threads[s.id].messages) && threads[s.id].messages.length);
  if (!state.inboxShop || !shopById(state.inboxShop)) {
    state.inboxShop = (threadShops[0] || state.shops[0] || {}).id || "";
  }
  const curThread = threads[state.inboxShop] || { messages: [], autoDone: false };
  const bubble = (m) => {
    if (m.from === "auto") return `<div class="chat-row center"><div class="chat-sys"><strong>自動返信</strong><br>${esc(m.text)}<div class="chat-time">${esc(fmtDateTime(m.at))}</div></div></div>`;
    const fromShop = m.from === "shop";
    return `<div class="chat-row ${fromShop ? "theirs" : "mine"}">
      ${fromShop ? `<div class="chat-who">${esc(shopName(state.inboxShop))}</div>` : ""}
      <div class="chat-bubble ${fromShop ? "theirs" : "mine"}">${esc(m.text)}<div class="chat-time">${esc(fmtDateTime(m.at))}</div></div>
    </div>`;
  };
  el.innerHTML = `<h2>通報・相談 受信箱</h2>
  <p class="notice">店舗側管理画面（/admin/）から送信された違反通報と運営への相談が、<strong>このブラウザ内（localStorage）で共有</strong>されて表示されます。実サーバー連携は未実装のため、別端末・別ブラウザからの送信は届きません。</p>
  <h3>違反通報（全 ${reports.length} 件）</h3>
  <div class="panel">
  ${reports.length ? reports.map((r) => `<div class="review-item">
      <span class="badge ${r.status === "対応済み" ? "gray" : ""}">${esc(r.status || "受付済み")}</span>
      <strong>${esc(REPORT_TYPE_LABELS[r.type] || r.type)}／${esc(r.reason || "")}</strong>
      <div class="meta">${esc(shopName(r.shopId))} ・ ${esc(fmtDateTime(r.createdAt))}${r.targetLabel ? " ・ 対象：" + esc(r.targetLabel) : ""}</div>
      <p>${esc(r.detail || "")}</p>
      <form class="inbox-form" data-report-form="${esc(r.id)}">
        <label>状態 <select name="status">${REPORT_STATUSES.map((s) => `<option value="${s}" ${r.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
        <label class="grow">運営メモ <input name="note" value="${esc(r.ownerNote || "")}" placeholder="対応内容のメモ（店舗側にも表示されます）"></label>
        <button class="btn ghost small" type="submit">保存</button>
        <span class="saved-flash" data-report-flash></span>
      </form>
    </div>`).join("") : `<p class="empty">まだ通報はありません。店舗側管理画面の「違反通報」から送信されると、ここに表示されます。</p>`}
  </div>
  <h3>運営への相談（店舗別スレッド）</h3>
  <div class="panel">
    <div class="toolbar">
      <div class="field"><label>店舗</label><select id="inbox-shop">
        ${state.shops.map((s) => {
          const t = threads[s.id];
          const n = t && Array.isArray(t.messages) ? t.messages.filter((m) => m.from === "shop").length : 0;
          return `<option value="${esc(s.id)}" ${state.inboxShop === s.id ? "selected" : ""}>${esc(shopName(s.id))}${n ? "（相談 " + n + " 件）" : ""}</option>`;
        }).join("")}
      </select></div>
    </div>
    <div class="chat-log" id="inbox-log">
      ${curThread.messages.length ? curThread.messages.map(bubble).join("") : `<p class="empty">この店舗からの相談はまだありません。下の入力欄から運営側の最初のメッセージを送ることもできます。</p>`}
    </div>
    <form class="chat-form" id="inbox-form">
      <textarea id="inbox-input" rows="2" placeholder="店舗への返信を入力" required></textarea>
      <button class="btn" type="submit">返信する</button>
    </form>
    <p class="hint">返信は共有キーに保存され、同じブラウザの店舗側管理画面「運営への相談」に表示されます。</p>
  </div>`;
  el.querySelectorAll("[data-report-form]").forEach((form) => form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const all = loadReports();
    const item = all.find((r) => r.id === form.dataset.reportForm);
    if (!item) return;
    item.status = String(fd.get("status") || "受付済み");
    item.ownerNote = String(fd.get("note") || "").trim();
    saveReports(all);
    const flash = form.querySelector("[data-report-flash]");
    if (flash) flash.textContent = "保存しました";
    setTimeout(() => renderApp(), 500);
  }));
  const shopSel = el.querySelector("#inbox-shop");
  if (shopSel) shopSel.addEventListener("change", (e) => { state.inboxShop = e.target.value; renderApp(); });
  const log = el.querySelector("#inbox-log");
  if (log) log.scrollTop = log.scrollHeight;
  const form = el.querySelector("#inbox-form");
  if (form) form.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = el.querySelector("#inbox-input");
    const text = input.value.trim();
    if (!text || !state.inboxShop) return;
    const all = loadThreads();
    if (!all[state.inboxShop]) all[state.inboxShop] = { messages: [], autoDone: false };
    all[state.inboxShop].messages.push({ from: "owner", text, at: new Date().toISOString() });
    saveThreads(all);
    renderApp();
  });
}

/* ---------- v57: 悪質ユーザーの共有フラグ ----------
   店舗からの違反通報（fuzox.support.reports.v1）と連動し、運営が受理した
   対象ユーザーへ警告フラグを付ける。フラグは共有キー
   fuzox.support.userFlags.v1 に保存され、同一ブラウザ内の店舗側管理画面
   （予約台帳・顧客台帳）で名前の横に警告バッジとして表示される疑似連携。
   理由の選択とコメントは必須（BAD評価方式）。 */
const FLAG_REASONS = ["イタズラ", "横暴な態度", "無断キャンセル", "その他"];
function loadUserFlags() { const v = loadJSON(LS_USERFLAGS, []); return Array.isArray(v) ? v : []; }
function saveUserFlags(list) { saveJSON(LS_USERFLAGS, list); }

function viewUserFlags(el) {
  const reports = loadReports();
  const flags = loadUserFlags();
  el.innerHTML = `<h2>ユーザーフラグ（悪質ユーザー共有）</h2>
  <p class="notice">店舗からの違反通報をもとに、運営が受理したユーザーへ警告フラグを付けます。フラグは<strong>このブラウザ内（localStorage）の共有キー</strong>に保存され、同じブラウザの店舗側管理画面（予約台帳・顧客台帳）で対象ユーザーの名前の横に警告バッジとして表示されます（同一ブラウザ内の疑似連携で、実サーバー連携は未実装です）。</p>
  <h3>フラグを付ける</h3>
  <div class="panel">
    <form id="flag-form">
      <div class="toolbar">
        <div class="field"><label>対象ユーザー名（必須）</label><input name="userName" id="flag-name" required placeholder="台帳・予約に表示される名前"></div>
        <div class="field"><label>連携する通報（任意）</label><select name="reportId" id="flag-report">
          <option value="">（連携しない）</option>
          ${reports.map((r) => `<option value="${esc(r.id)}">${esc(fmtDateTime(r.createdAt))}／${esc(shopName(r.shopId))}／${esc(REPORT_TYPE_LABELS[r.type] || r.type)}／${esc(r.reason || "")}${r.targetLabel ? "／対象：" + esc(r.targetLabel) : ""}</option>`).join("")}
        </select></div>
        <div class="field"><label>理由（必須）</label><select name="reason" required>
          ${FLAG_REASONS.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join("")}
        </select></div>
      </div>
      <div class="field"><label>コメント（必須）</label><textarea name="comment" id="flag-comment" rows="2" required placeholder="フラグを付ける根拠（具体的な内容）を記入してください"></textarea></div>
      <button class="btn" type="submit">受理してフラグを付ける</button>
      <span class="saved-flash" id="flag-flash"></span>
    </form>
  </div>
  <h3>通報から取り込む</h3>
  <div class="panel">
  ${reports.length ? reports.map((r) => `<div class="review-item">
      <span class="badge ${r.status === "対応済み" ? "gray" : ""}">${esc(r.status || "受付済み")}</span>
      <strong>${esc(REPORT_TYPE_LABELS[r.type] || r.type)}／${esc(r.reason || "")}</strong>
      <div class="meta">${esc(shopName(r.shopId))} ・ ${esc(fmtDateTime(r.createdAt))}${r.targetLabel ? " ・ 対象：" + esc(r.targetLabel) : ""}</div>
      <p>${esc(r.detail || "")}</p>
      <button class="btn ghost small" type="button" data-flag-from="${esc(r.id)}">この通報でフラグ登録</button>
    </div>`).join("") : `<p class="empty">まだ通報はありません。店舗側管理画面の「違反通報」から送信されると、ここに表示されます。</p>`}
  </div>
  <h3>フラグ一覧（全 ${flags.length} 件）</h3>
  <div class="panel">
  ${flags.length ? flags.map((f) => `<div class="review-item">
      <span class="badge warn">⚠ フラグ</span> <strong>${esc(f.userName)}</strong>
      <div class="meta">${esc(f.reason || "")} ・ ${esc(fmtDateTime(f.createdAt))}${f.reportId ? " ・ 通報連携あり" : ""}</div>
      <p>${esc(f.comment || "")}</p>
      <button class="btn ghost small" type="button" data-flag-del="${esc(f.id)}">フラグを解除</button>
    </div>`).join("") : `<p class="empty">フラグはまだありません。</p>`}
  </div>`;
  el.querySelectorAll("[data-flag-from]").forEach((b) => b.addEventListener("click", () => {
    const r = reports.find((x) => x.id === b.dataset.flagFrom);
    if (!r) return;
    document.getElementById("flag-report").value = r.id;
    const nameInput = document.getElementById("flag-name");
    if (r.targetLabel && !nameInput.value) nameInput.value = r.targetLabel;
    nameInput.focus();
    document.getElementById("flag-form").scrollIntoView({ behavior: "smooth", block: "start" });
  }));
  document.getElementById("flag-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const userName = String(fd.get("userName") || "").trim();
    const reason = String(fd.get("reason") || "");
    const comment = String(fd.get("comment") || "").trim();
    if (!userName || !reason || !comment) {
      document.getElementById("flag-flash").textContent = "ユーザー名・理由・コメントは必須です。";
      return;
    }
    const all = loadUserFlags();
    all.unshift({ id: "UF-" + Date.now(), userName, reason, comment, reportId: String(fd.get("reportId") || ""), createdAt: new Date().toISOString(), by: state.operator || "" });
    saveUserFlags(all);
    /* 受理した通報は「対応済み」に寄せる */
    const reportId = String(fd.get("reportId") || "");
    if (reportId) {
      const reps = loadReports();
      const item = reps.find((r) => r.id === reportId);
      if (item) { item.status = "対応済み"; saveReports(reps); }
    }
    renderApp();
  });
  el.querySelectorAll("[data-flag-del]").forEach((b) => b.addEventListener("click", () => {
    saveUserFlags(loadUserFlags().filter((f) => f.id !== b.dataset.flagDel));
    renderApp();
  }));
}

/* ---------- v57: オプションプラン（枠組みのみ・モック） ----------
   店舗が買える有料オプション枠のカタログ。価格はいずれも参考価格
   （競合実績）で、FUZOX の価格は未定。購入・課金の実処理は行わない。 */
const OPTION_PLANS = [
  { name: "限定コンテンツ枠", desc: "会員限定（鍵つき）コンテンツを出せる枠です。店舗のマスタースイッチとキャスト本人の参加（オプトイン）がそろった場合にだけ表示されます。", price: 44000, unit: "／人" },
  { name: "写真2列表示（ダブルオプション）", desc: "写真の表示を2列レイアウトにする表示オプションです。", price: 55000, unit: "" },
];
function viewOptionPlans(el) {
  el.innerHTML = `<h2>オプションプラン</h2>
  <p class="notice">店舗向け有料オプション枠のカタログです。表示価格はいずれも<strong>参考価格（競合実績）</strong>で、<strong>FUZOX の価格は未定</strong>です。この画面は枠組みの確認用モックで、購入・課金の実処理は行いません。</p>
  <div class="opt-grid">
  ${OPTION_PLANS.map((p) => `<div class="panel opt-card">
      <h3 style="margin-top:0">${esc(p.name)}</h3>
      <p class="opt-price">${yen(p.price)}<span class="opt-unit">${esc(p.unit)}</span></p>
      <p><span class="badge warn">参考価格（競合実績）</span> <span class="badge gray">FUZOX価格は未定</span></p>
      <p class="hint">${esc(p.desc)}</p>
      <button class="btn ghost" type="button" disabled>申込（準備中）</button>
    </div>`).join("")}
  </div>`;
}

/* ---------- v59: LINEボット（学習デモ） ----------
   女の子たちのLINEやり取りを学習してボットが返信する機能のデモ。
   - 学習データは localStorage の fuzox.owner.lineBot.v1 に保存。
   - 「学習データ追加」でキャスト名・パターン・定型文を登録する。
   - 「ボットで返信する」は登録パターンの先頭一致（デモ用簡易マッチ）。
   - 実際の学習はAIエンドポイント（/admin/ のAI予約・自動返信と同一の
     AI_CONFIG）に接続して本番化する想定。 */
const LS_LINEBOT = "fuzox.owner.lineBot.v1";
function lineBotData() {
  const v = loadJSON(LS_LINEBOT, null);
  return v && typeof v === "object" ? v : { entries: [] };
}
function lineBotSave(data) { saveJSON(LS_LINEBOT, data); }
function lineBotMatch(text, entries) {
  const t = String(text || "").toLocaleLowerCase();
  for (const e of entries) {
    if (!e.enabled) continue;
    const keys = Array.isArray(e.patterns) ? e.patterns : [];
    for (const p of keys) {
      const key = String(p || "").toLocaleLowerCase();
      if (key && t.includes(key)) return e;
    }
  }
  return null;
}
function viewLineBot(el) {
  const data = lineBotData();
  const entries = data.entries || [];
  el.innerHTML = `<h2>LINEボット（学習デモ）</h2>
  <p class="notice">女の子たちのLINEやり取りを学習してボットが返信する機能の<strong>デモ</strong>です。学習データは<strong>このブラウザ内（localStorage）</strong>に保存されます。実際の学習はAIエンドポイント（/admin/ の「AI予約・自動返信」と同一のAI_CONFIG）に接続して本番化する想定です。</p>
  <div class="panel"><h3 style="margin-top:0">学習データ追加</h3>
    <form id="linebot-form" class="form-grid">
      <div class="field"><label>キャスト名</label><input name="cast" placeholder="例：みかな"></div>
      <div class="field wide"><label>パターン（カンマ区切り）</label><input name="patterns" placeholder="例：予約、何時、料金"></div>
      <div class="field wide"><label>定型返信</label><input name="reply" placeholder="例：はい！19時からです♡"></div>
      <button class="btn" type="submit">追加する</button><span class="saved-flash" id="linebot-flash"></span>
    </form>
  </div>
  <div class="panel"><h3 style="margin-top:0">学習データ一覧（${entries.length}件）</h3>
  ${entries.length ? `<div class="table-wrap"><table class="list"><thead><tr><th>キャスト</th><th>パターン</th><th>定型返信</th><th>有効</th><th></th></tr></thead><tbody>
    ${entries.map((e, i) => `<tr>
      <td>${esc(e.cast || "—")}</td>
      <td class="muted">${esc((Array.isArray(e.patterns) ? e.patterns : []).join(", "))}</td>
      <td>${esc(e.reply || "—")}</td>
      <td><input type="checkbox" data-linebot-toggle="${i}" ${e.enabled !== false ? "checked" : ""}></td>
      <td><button class="btn ghost small" data-linebot-del="${i}">削除</button></td>
    </tr>`).join("")}
  </tbody></table></div>` : `<p class="empty">まだ学習データはありません。上のフォームから追加してください。</p>`}
  </div>
  <div class="panel"><h3 style="margin-top:0">ボット返信プレビュー</h3>
    <p class="hint">入力したメッセージに対して、登録パターンに一致した返信を表示します（デモ用簡易マッチ）。</p>
    <form id="linebot-test">
      <div class="field wide"><input name="msg" placeholder="例：今から予約できますか？" required></div>
      <div class="chat-bubble" id="linebot-result" style="background:#e8f6ee;max-width:100%;width:100%;display:none"></div>
      <button class="btn" type="submit">ボットで返信する</button>
    </form>
  </div>`;
  el.querySelector("#linebot-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const cast = String(fd.get("cast") || "").trim();
    const patterns = String(fd.get("patterns") || "").split(",").map((s) => s.trim()).filter(Boolean);
    const reply = String(fd.get("reply") || "").trim();
    if (!cast || !patterns.length || !reply) { el.querySelector("#linebot-flash").textContent = "キャスト・パターン・返信をすべて入力してください。"; return; }
    const d = lineBotData();
    d.entries.push({ cast, patterns, reply, enabled: true, createdAt: new Date().toISOString() });
    lineBotSave(d);
    renderApp();
  });
  el.querySelectorAll("[data-linebot-toggle]").forEach((input) => input.addEventListener("change", () => {
    const d = lineBotData();
    const i = Number(input.dataset.linebotToggle);
    d.entries[i].enabled = input.checked;
    lineBotSave(d);
  }));
  el.querySelectorAll("[data-linebot-del]").forEach((btn) => btn.addEventListener("click", () => {
    const d = lineBotData();
    const i = Number(btn.dataset.linebotDel);
    d.entries.splice(i, 1);
    lineBotSave(d);
    renderApp();
  }));
  el.querySelector("#linebot-test").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const msg = String(new FormData(ev.target).get("msg") || "").trim();
    const hit = lineBotMatch(msg, entries);
    const result = el.querySelector("#linebot-result");
    result.style.display = "block";
    result.innerHTML = hit
      ? `<strong>${esc(hit.cast || "ボット")}（学習データ）</strong><br>${esc(hit.reply || "")}`
      : `<em>（一致する学習データなし）</em><br>はい！確認いたしますね。お待たせします♡`;
  });
}

/* ---------- 起動 ---------- */
/* 別タブの店舗側管理画面で通報・相談が送信された場合に、開いている受信箱へ反映する */
if (typeof window !== "undefined") window.addEventListener("storage", (e) => {
  if ((e.key === LS_THREADS || e.key === LS_REPORTS) && state.operator) renderApp();
});
(async function init() {
  try {
    const [shops, casts, diary, reviews, feed, columns] = await Promise.all([
      fetchJSON("shops.json"), fetchJSON("cast.json"), fetchJSON("diary.json"),
      fetchJSON("reviews.json"), fetchJSON("feed.json"), fetchJSON("columns.json"),
    ]);
    state.shops = Array.isArray(shops) ? shops : [];
    state.casts = Array.isArray(casts) ? casts : [];
    state.diary = Array.isArray(diary) ? diary : [];
    state.reviews = reviews && typeof reviews === "object" ? reviews : {};
    state.feed = feed && Array.isArray(feed.shorts) ? feed : { shorts: [] };
    state.columns = Array.isArray(columns) ? columns : [];
  } catch (err) {
    root.innerHTML = `<div class="login-wrap"><div class="login-card"><span class="login-badge">OWNER CONSOLE</span><h1>データを読み込めませんでした</h1><p class="login-sub">${esc(err.message)}<br>公開サイトと同じ場所に /owner/ が配置されているか確認してください。</p></div></div>`;
    return;
  }
  const saved = sessionStorage.getItem(SS_SESSION);
  if (saved) {
    state.operator = saved;
    renderApp();
  } else {
    renderLogin();
  }
})();
