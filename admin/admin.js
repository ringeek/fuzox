/* FUZOX 店舗管理画面（フロントのみ・実バックエンドなし）
   - データは公開サイトの data/*.json を読み込んで表示する（読み取り専用）。
   - 編集内容は localStorage にのみ保存し、実データファイルは書き換えない。
   - 予約は一般サイトと同じ localStorage キー fuzox.wallet.v1 の reservations を読む。 */

const DATA = "../data/";
const ASSETS = "../assets/";
const LS_SHOP = "fuzox.admin.shopOverrides.v1";
const LS_CAST = "fuzox.admin.castOverrides.v1";
const LS_DIARY = "fuzox.admin.diaryPosts.v1";
const LS_SHIFTS = "fuzox.admin.shiftOverrides.v1";
const LS_API = "fuzox.admin.apiLink.v1";
const SS_SESSION = "fuzox.admin.session";
const WALLET_KEY = "fuzox.wallet.v1";
const FEATURED = ["osaka-casabianca", "osaka-aiconnect-umeda", "osaka-aiconnect"];
const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const root = document.getElementById("admin-root");
const state = { shops: [], casts: [], diary: [], reviews: {}, shopId: null, view: "dashboard", shiftBase: null, shiftSelected: {}, shiftQuery: "" };
const STATUS_LABELS = { available: "受付中", withGuest: "接客中", booked: "予約優先" };
const WEEKDAY_JA = ["日", "月", "火", "水", "木", "金", "土"];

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

/* ---------- データ取得と現在店舗の解決 ---------- */
function currentShop() {
  const base = state.shops.find((s) => s.id === state.shopId) || state.shops[0];
  if (!base) return null;
  const ov = (loadJSON(LS_SHOP, {}))[base.id] || {};
  return { base, ov, name: ov.nameJa || ja(base.name, base.id) };
}
function shopCasts(shopId) { return state.casts.filter((c) => c.shopId === shopId); }
function castPhoto(c) {
  const p = c && c.media && Array.isArray(c.media.photos) && c.media.photos[0];
  return p ? ASSETS + "cast/" + p : "";
}
/* ---------- 日付・シフトの共通処理（v21） ---------- */
function dateKeyOf(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function normTime(t) {
  const m = String(t || "").match(/^(\d{1,2}):(\d{2})$/);
  return m ? String(Number(m[1])).padStart(2, "0") + ":" + m[2] : null;
}
function timeToMin(t) { const n = normTime(t); return n ? Number(n.slice(0, 2)) * 60 + Number(n.slice(3, 5)) : null; }
function shiftOverride(castId, key) {
  const all = loadJSON(LS_SHIFTS, {});
  return (all[castId] || {})[key] || null;
}
/* 日付単位の実効シフト：日付別上書き → 曜日パターン（公開データ）の順で解決する */
function effectiveShift(c, date) {
  const ov = shiftOverride(c.id, dateKeyOf(date));
  if (ov) {
    if (ov.off) return null;
    return { start: ov.start, end: ov.end, status: ov.status || "available", availableFrom: ov.availableFrom || null, edited: true };
  }
  const w = c && c.schedule && c.schedule.weekly && c.schedule.weekly[DAY_KEYS[date.getDay()]];
  return w && w.start ? { start: w.start, end: w.end, status: w.status || "available", availableFrom: w.availableFrom || null, edited: false } : null;
}
function setShiftOverride(castId, key, value) {
  const all = loadJSON(LS_SHIFTS, {});
  if (!all[castId]) all[castId] = {};
  if (value === null) delete all[castId][key]; else all[castId][key] = value;
  if (!Object.keys(all[castId]).length) delete all[castId];
  saveJSON(LS_SHIFTS, all);
}
/* 店舗の営業時間：管理画面の設定 → 店舗情報テキストから推定 → 既定値 */
function shopHours(shop) {
  const ov = (loadJSON(LS_SHOP, {}))[shop.id] || {};
  if (normTime(ov.openTime) && normTime(ov.closeTime)) return { open: normTime(ov.openTime), close: normTime(ov.closeTime), source: "管理画面の設定" };
  const txt = (shop.features && shop.features.ja) || "";
  const m = txt.match(/(\d{1,2}:\d{2})[～〜~\-](翌)?(\d{1,2}:\d{2})/);
  if (m) {
    let close = normTime(m[3]);
    if (m[2] && close) close = String(Number(close.slice(0, 2)) + 24).padStart(2, "0") + close.slice(2);
    return { open: normTime(m[1]), close, source: "店舗情報から推定" };
  }
  return { open: "10:00", close: "26:00", source: "既定値" };
}
function shiftHoursWarning(shift, hours) {
  if (!shift) return "";
  const s = timeToMin(shift.start), e = timeToMin(shift.end), o = timeToMin(hours.open), c = timeToMin(hours.close);
  if (s === null || e === null || o === null || c === null) return "";
  if (s < o || e > c) return "営業時間（" + hours.open + "〜" + hours.close + "）の範囲外です";
  return "";
}
function castShiftToday(c) {
  const s = effectiveShift(c, new Date());
  return s ? s.start + "〜" + (s.end || "") : null;
}
function isWorkingToday(c) {
  if (shiftOverride(c.id, dateKeyOf(new Date()))) return Boolean(effectiveShift(c, new Date()));
  const ov = (loadJSON(LS_CAST, {}))[c.id] || {};
  if (typeof ov.today === "boolean") return ov.today;
  return Boolean(effectiveShift(c, new Date()));
}
function shopReviews(shopId) {
  const r = state.reviews[shopId];
  return r && Array.isArray(r.items) ? r : { rating: null, count: 0, items: [] };
}
function shopDiary(shopId) {
  const posted = loadJSON(LS_DIARY, []).filter((d) => d.shopId === shopId);
  const real = state.diary.filter((d) => d.shopId === shopId);
  return { posted, real, all: [...posted, ...real] };
}
function shopReservations(shopId) {
  let wallet = null;
  try { wallet = JSON.parse(localStorage.getItem(WALLET_KEY)); } catch { wallet = null; }
  const list = wallet && Array.isArray(wallet.reservations) ? wallet.reservations : [];
  const ids = new Set(shopCasts(shopId).map((c) => c.id));
  return list.filter((r) => ids.has(r.cast || r.castId || r.member || r.cast_id));
}

/* ---------- ログイン ---------- */
function renderLogin(error = "") {
  const options = [...state.shops]
    .sort((a, b) => (FEATURED.indexOf(a.id) === -1 ? 99 : FEATURED.indexOf(a.id)) - (FEATURED.indexOf(b.id) === -1 ? 99 : FEATURED.indexOf(b.id)))
    .map((s) => `<option value="${esc(s.id)}">${esc(ja(s.name, s.id))}</option>`).join("");
  root.innerHTML = `<div class="login-wrap"><form class="login-card" id="login-form">
    <span class="login-badge">店舗管理画面</span>
    <h1>FUZOX 店舗ログイン</h1>
    <p class="login-sub">店舗スタッフ専用の管理画面です。一般のお客様はご利用いただけません。</p>
    <div class="field"><label for="login-shop">店舗</label><select id="login-shop">${options}</select></div>
    <div class="field"><label for="login-pass">パスワード</label><input id="login-pass" type="password" autocomplete="current-password" placeholder="パスワードを入力">
    <p class="hint">※ デモ用ログインのため、任意のパスワードでログインできます。</p></div>
    ${error ? `<p class="notice">${esc(error)}</p>` : ""}
    <button class="btn" type="submit" style="width:100%">ログイン</button>
    <p class="login-note">この管理画面は公開サイトとは別に用意された店舗向けツールです。編集内容はこのブラウザ内にのみ保存され、公開サイトのデータは変更されません。</p>
  </form></div>`;
  document.getElementById("login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const pass = document.getElementById("login-pass").value.trim();
    if (!pass) { renderLogin("パスワードを入力してください。"); return; }
    const shopId = document.getElementById("login-shop").value;
    sessionStorage.setItem(SS_SESSION, shopId);
    state.shopId = shopId;
    state.view = "dashboard";
    renderApp();
  });
}

/* ---------- 共通レイアウト ---------- */
const NAV = [
  ["dashboard", "ダッシュボード"],
  ["shop", "店舗情報の編集"],
  ["casts", "キャスト管理"],
  ["shifts", "出勤管理"],
  ["diary", "写メ日記"],
  ["reviews", "口コミ"],
  ["bookings", "予約一覧"],
  ["api", "API連携設定"],
];
function renderApp() {
  const cur = currentShop();
  if (!cur) { root.innerHTML = `<p class="admin-boot">店舗データが読み込めませんでした。</p>`; return; }
  const switcher = state.shops.map((s) => `<option value="${esc(s.id)}" ${s.id === cur.base.id ? "selected" : ""}>${esc(ja(s.name, s.id))}</option>`).join("");
  root.innerHTML = `<div class="admin-shell">
    <aside class="sidebar">
      <div class="brand"><strong>FUZOX</strong><span>店舗管理画面 / Shop Admin</span></div>
      <nav>${NAV.map(([key, label]) => `<button data-view="${key}" class="${state.view === key ? "active" : ""}">${label}</button>`).join("")}</nav>
      <div class="side-foot"><a href="../" style="color:inherit">← 一般サイトを見る</a><br><br>
      <button class="btn ghost" id="logout-btn">ログアウト</button></div>
    </aside>
    <div class="main-col">
      <header class="topbar">
        <span class="shop-name">${esc(cur.name)}</span>
        <span class="badge gray">${esc(cur.base.id)}</span>
        <span class="spacer"></span>
        <label style="font-size:12px;color:var(--adm-muted)">店舗切替</label>
        <select id="shop-switch">${switcher}</select>
      </header>
      <main class="content" id="admin-content"></main>
    </div>
  </div>`;
  root.querySelectorAll("nav button[data-view]").forEach((b) => b.addEventListener("click", () => { state.view = b.dataset.view; renderApp(); }));
  document.getElementById("logout-btn").addEventListener("click", () => { sessionStorage.removeItem(SS_SESSION); state.shopId = null; renderLogin(); });
  document.getElementById("shop-switch").addEventListener("change", (e) => { state.shopId = e.target.value; sessionStorage.setItem(SS_SESSION, state.shopId); renderApp(); });
  const content = document.getElementById("admin-content");
  content.classList.toggle("wide", state.view === "shifts");
  ({ dashboard: viewDashboard, shop: viewShop, casts: viewCasts, shifts: viewShifts, diary: viewDiary, reviews: viewReviews, bookings: viewBookings, api: viewApi }[state.view] || viewDashboard)(content, cur);
}

/* ---------- ダッシュボード ---------- */
function viewDashboard(el, cur) {
  const casts = shopCasts(cur.base.id);
  const working = casts.filter(isWorkingToday);
  const rev = shopReviews(cur.base.id);
  const diary = shopDiary(cur.base.id);
  const bookings = shopReservations(cur.base.id);
  const rating = rev.rating ?? cur.base.rating;
  el.innerHTML = `<h2>ダッシュボード</h2>
  <div class="stat-grid">
    <div class="stat-card"><div class="num">${casts.length}</div><div class="lbl">在籍キャスト</div></div>
    <div class="stat-card"><div class="num">${working.length}</div><div class="lbl">本日出勤</div></div>
    <div class="stat-card"><div class="num">${rating ? Number(rating).toFixed(1) : "—"}</div><div class="lbl">口コミ評価（${rev.count || cur.base.reviewCount || 0}件）</div></div>
    <div class="stat-card"><div class="num">${diary.all.length}</div><div class="lbl">写メ日記</div></div>
    <div class="stat-card"><div class="num">${bookings.length}</div><div class="lbl">予約（このブラウザ内）</div></div>
  </div>
  <h3>本日出勤のキャスト</h3>
  <div class="panel">${working.length ? `<div class="chip-row">${working.map((c) => `<span class="cast-chip">${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : ""}<span><span class="nm">${esc(ja(c.name, c.id))}</span><br><span class="tm">${esc(castShiftToday(c) || "出勤")}</span></span></span>`).join("")}</div>` : `<p class="empty">本日出勤のキャストはいません。「キャスト管理」から出勤を切り替えられます。</p>`}</div>
  <h3>最新の口コミ</h3>
  <div class="panel">${rev.items.length ? rev.items.slice(0, 3).map(reviewHTML).join("") : `<p class="empty">口コミはまだありません。</p>`}</div>`;
}
function reviewHTML(r) {
  return `<div class="review-item">
    <span class="score">★ ${r.score ? Number(r.score).toFixed(1) : "—"}</span>
    <strong>${esc(r.title || "")}</strong>
    <div class="meta">${esc(r.reviewer || "")}${r.reviewerAge ? "（" + esc(r.reviewerAge) + "）" : ""} ・ ${esc(r.date || "")}${r.usage ? " ・ " + esc(r.usage) : ""}${r.castName ? " ・ 対象：" + esc(r.castName) : ""}</div>
    <p style="margin:6px 0 0">${esc(r.body || "")}</p>
  </div>`;
}

/* ---------- 店舗情報の編集 ---------- */
function viewShop(el, cur) {
  const b = cur.base, ov = cur.ov;
  const v = (key, fallback) => (ov[key] !== undefined ? ov[key] : fallback ?? "");
  el.innerHTML = `<h2>店舗情報の編集</h2>
  <p class="notice">ここでの保存は<strong>このブラウザ内（localStorage）にのみ</strong>保存されます。公開サイトの実データ（shops.json）は変更されません。</p>
  <form class="panel" id="shop-form">
    <div class="form-grid">
      <div class="field"><label>店舗名（日本語）</label><input name="nameJa" value="${esc(v("nameJa", ja(b.name)))}"></div>
      <div class="field"><label>店舗名（英語）</label><input name="nameEn" value="${esc(v("nameEn", b.name?.en || ""))}"></div>
      <div class="field"><label>ジャンル（日本語）</label><input name="genreJa" value="${esc(v("genreJa", ja(b.genre)))}"></div>
      <div class="field"><label>ジャンル（英語）</label><input name="genreEn" value="${esc(v("genreEn", b.genre?.en || ""))}"></div>
      <div class="field"><label>エリア（日本語）</label><input name="areaJa" value="${esc(v("areaJa", ja(b.area)))}"></div>
      <div class="field"><label>エリア（英語）</label><input name="areaEn" value="${esc(v("areaEn", b.area?.en || ""))}"></div>
      <div class="field wide"><label>特徴・紹介文（日本語）</label><textarea name="featuresJa">${esc(v("featuresJa", ja(b.features)))}</textarea></div>
      <div class="field wide"><label>特徴・紹介文（英語）</label><textarea name="featuresEn">${esc(v("featuresEn", b.features?.en || ""))}</textarea></div>
      <div class="field"><label>基本コース料金（円）</label><input name="course" type="number" min="0" step="100" value="${esc(v("course", b.prices?.course ?? ""))}"></div>
      <div class="field"><label>指名料（円）</label><input name="nomination" type="number" min="0" step="100" value="${esc(v("nomination", b.prices?.nomination ?? ""))}"></div>
      <div class="field"><label>交通費（円）</label><input name="travel" type="number" min="0" step="100" value="${esc(v("travel", b.prices?.travel ?? ""))}"></div>
      <div class="field"><label>最長コース価格（円）</label><input name="maxPrice" type="number" min="0" step="100" value="${esc(v("maxPrice", b.maxPrice ?? ""))}"></div>
      <div class="field wide"><label>お知らせ（店舗からの一言）</label><textarea name="notice" placeholder="例：今週末はイベント開催中です">${esc(v("notice", ""))}</textarea></div>
    </div>
    <button class="btn" type="submit">保存する</button><span class="saved-flash" id="shop-saved"></span>
  </form>
  <div class="panel"><h3 style="margin-top:0">現在の公開データ（参考）</h3>
    <p>評価 ★ ${b.rating ?? "—"}（口コミ ${b.reviewCount ?? 0} 件）／ 在籍キャスト ${shopCasts(b.id).length} 名 ／ 写真 ${Array.isArray(b.photos) ? b.photos.length : 0} 枚</p>
    ${cur.ov.notice ? `<p><span class="badge">お知らせ（管理画面で設定）</span> ${esc(cur.ov.notice)}</p>` : ""}
  </div>`;
  document.getElementById("shop-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const all = loadJSON(LS_SHOP, {});
    all[b.id] = Object.fromEntries([...fd.entries()].map(([k, val]) => [k, typeof val === "string" ? val.trim() : val]));
    saveJSON(LS_SHOP, all);
    document.getElementById("shop-saved").textContent = "保存しました（このブラウザ内）";
    setTimeout(() => renderApp(), 600);
  });
}

/* ---------- キャスト管理 ---------- */
function viewCasts(el, cur) {
  const casts = shopCasts(cur.base.id);
  const overrides = loadJSON(LS_CAST, {});
  el.innerHTML = `<h2>キャスト管理</h2>
  <p class="notice">「本日出勤」の切替とシフトメモは<strong>このブラウザ内（localStorage）にのみ</strong>保存され、ダッシュボードの本日出勤数に反映されます。公開サイトのデータは変更されません。</p>
  <div class="panel"><table class="list"><thead><tr><th>キャスト</th><th>年齢</th><th>評価</th><th>本日のシフト</th><th>本日出勤</th><th>シフトメモ</th></tr></thead>
  <tbody>${casts.map((c) => { const ov = overrides[c.id] || {}; return `<tr>
    <td><span class="cast-cell">${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : ""}<span><strong>${esc(ja(c.name, c.id))}</strong><br><span style="color:var(--adm-muted);font-size:12px">${esc(c.id)}</span></span></span></td>
    <td>${c.age ?? "—"}</td>
    <td>★ ${c.rating ?? "—"}（${c.reviewCount ?? 0}）</td>
    <td>${esc(castShiftToday(c) || "—")}</td>
    <td><label class="switch"><input type="checkbox" data-today="${esc(c.id)}" ${isWorkingToday(c) ? "checked" : ""}><span class="track"></span></label></td>
    <td><input data-memo="${esc(c.id)}" value="${esc(ov.memo || "")}" placeholder="メモ" style="width:130px;padding:6px 8px;border:1px solid var(--adm-line);border-radius:6px"></td>
  </tr>`; }).join("")}</tbody></table>
  ${casts.length ? "" : `<p class="empty">この店舗のキャストデータがありません。</p>`}</div>`;
  el.querySelectorAll("[data-today]").forEach((input) => input.addEventListener("change", () => {
    const all = loadJSON(LS_CAST, {});
    all[input.dataset.today] = { ...(all[input.dataset.today] || {}), today: input.checked };
    saveJSON(LS_CAST, all);
  }));
  el.querySelectorAll("[data-memo]").forEach((input) => input.addEventListener("change", () => {
    const all = loadJSON(LS_CAST, {});
    all[input.dataset.memo] = { ...(all[input.dataset.memo] || {}), memo: input.value.trim() };
    saveJSON(LS_CAST, all);
  }));
}

/* ---------- 写メ日記 ---------- */
function viewDiary(el, cur) {
  const casts = shopCasts(cur.base.id);
  const diary = shopDiary(cur.base.id);
  el.innerHTML = `<h2>写メ日記</h2>
  <form class="panel" id="diary-form">
    <h3 style="margin-top:0">新規投稿（管理画面内のみ・未公開）</h3>
    <div class="form-grid">
      <div class="field"><label>投稿キャスト</label><select name="castId">${casts.map((c) => `<option value="${esc(c.id)}">${esc(ja(c.name, c.id))}</option>`).join("")}</select></div>
      <div class="field"><label>写真ファイル名（任意）</label><input name="photo" placeholder="例：D-001.jpg（assets/diary 内の既存ファイル）"></div>
      <div class="field wide"><label>タイトル</label><input name="title" required placeholder="タイトルを入力"></div>
      <div class="field wide"><label>本文</label><textarea name="body" required placeholder="本文を入力"></textarea></div>
    </div>
    <button class="btn" type="submit">投稿する</button><span class="saved-flash" id="diary-saved"></span>
    <p class="hint" style="color:var(--adm-muted);font-size:12px">投稿はこのブラウザ内（localStorage）に保存され、下の一覧に表示されます。公開サイトの日記には反映されません。</p>
  </form>
  <div class="panel"><h3 style="margin-top:0">日記一覧（全 ${diary.all.length} 件）</h3>
  ${diary.all.length ? diary.all.slice(0, 50).map((d) => `<div class="review-item">
      ${d.adminPosted ? `<span class="badge">管理画面から投稿（未公開）</span> ` : ""}<strong>${esc(d.title || "")}</strong>
      <div class="meta">${esc(d.author || "")} ・ ${esc(d.date || "")}</div>
      <p style="margin:6px 0 0">${esc(String(d.body || "").slice(0, 160))}${String(d.body || "").length > 160 ? "…" : ""}</p>
    </div>`).join("") : `<p class="empty">日記はまだありません。</p>`}
  </div>`;
  document.getElementById("diary-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const cast = casts.find((c) => c.id === fd.get("castId"));
    const now = new Date();
    const post = {
      id: "ADM-" + now.getTime(), shopId: cur.base.id, castId: fd.get("castId"),
      author: cast ? ja(cast.name, "") : "", title: String(fd.get("title") || "").trim(),
      body: String(fd.get("body") || "").trim(), photo: String(fd.get("photo") || "").trim() || null,
      date: (now.getMonth() + 1) + "/" + now.getDate() + " " + String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0"),
      adminPosted: true,
    };
    const all = loadJSON(LS_DIARY, []);
    all.unshift(post);
    saveJSON(LS_DIARY, all);
    document.getElementById("diary-saved").textContent = "投稿しました（管理画面内）";
    setTimeout(() => renderApp(), 600);
  });
}

/* ---------- 口コミ ---------- */
function viewReviews(el, cur) {
  const rev = shopReviews(cur.base.id);
  el.innerHTML = `<h2>口コミ</h2>
  <div class="panel"><p style="margin-top:0">評価 <strong>★ ${rev.rating ? Number(rev.rating).toFixed(1) : "—"}</strong> ／ 全 ${rev.count || rev.items.length} 件（閲覧のみ・編集はできません）</p>
  ${rev.items.length ? rev.items.map(reviewHTML).join("") : `<p class="empty">口コミはまだありません。</p>`}</div>`;
}

/* ---------- 予約一覧 ---------- */
function viewBookings(el, cur) {
  const bookings = shopReservations(cur.base.id);
  const castName = (id) => { const c = state.casts.find((x) => x.id === id); return c ? ja(c.name, id) : id || "—"; };
  el.innerHTML = `<h2>予約一覧</h2>
  <p class="notice">一般サイトでこのブラウザから行われた予約（localStorage の保存分）のうち、自店キャスト分を表示します。実予約システムとは連携していません。</p>
  <div class="panel">${bookings.length ? `<table class="list"><thead><tr><th>キャスト</th><th>日時</th><th>コース</th><th>金額</th><th>状態</th></tr></thead><tbody>
    ${bookings.map((r) => `<tr><td>${esc(castName(r.cast || r.castId || r.member))}</td><td>${esc(r.date || r.day || r.when || "—")} ${esc(r.time || r.start || "")}</td><td>${esc(r.course || r.plan || "—")}</td><td>${r.price || r.total ? yen(r.price || r.total) : "—"}</td><td>${esc(r.status || "予約済み")}</td></tr>`).join("")}
    </tbody></table>` : `<p class="empty">表示できる予約がありません。一般サイトで予約が入るとここに表示されます。</p>`}</div>`;
}

/* ---------- 出勤管理（v21） ---------- */
function timePresetList() {
  const out = [];
  for (let m = 8 * 60; m <= 28 * 60; m += 30) out.push(String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"));
  return out;
}
function viewShifts(el, cur) {
  const shop = cur.base;
  const castsAll = shopCasts(shop.id);
  if (!state.shiftBase) state.shiftBase = new Date();
  const hours = shopHours(shop);
  el.innerHTML = `<h2>出勤管理</h2>
  <p class="notice">週表示グリッドで出勤をまとめて確認・編集できます。セルを押すと、その日の出勤／休みと時間をその場で変更できます。基本パターンは公開データの曜日別シフトで、日付ごとに変更した内容は<strong>このブラウザ内（localStorage）にのみ</strong>上書き保存されます（公開サイトのデータは変更されません）。時間は深夜帯を 26:00 のような24時超表記で統一しています。</p>
  <div class="panel shift-toolbar">
    <div class="st-row">
      <button class="btn sub" id="wk-prev">← 前の7日</button>
      <button class="btn sub" id="wk-today">今日</button>
      <button class="btn sub" id="wk-next">次の7日 →</button>
      <span class="st-range" id="wk-range"></span>
      <span class="spacer"></span>
      <label class="st-inline">キャスト検索 <input id="shift-q" type="search" value="${esc(state.shiftQuery)}" placeholder="名前・ID"></label>
    </div>
    <div class="st-row">
      <span class="st-inline">営業時間 <input id="hrs-open" value="${esc(hours.open)}" size="5"> 〜 <input id="hrs-close" value="${esc(hours.close)}" size="5"> <span class="hint">（${esc(hours.source)}）</span></span>
      <button class="btn sub" id="hrs-save">営業時間を保存</button>
      <span class="st-sep"></span>
      <label class="st-inline"><input type="checkbox" id="sel-all"> 表示中を全選択</label>
      <label class="st-inline">一括プリセット
        <select id="bulk-preset">
          <option value="full">営業時間フル（${esc(hours.open)}〜${esc(hours.close)}）</option>
          <option value="early">早番（${esc(hours.open)}〜20:00）</option>
          <option value="late">遅番（18:00〜${esc(hours.close)}）</option>
        </select></label>
      <button class="btn" id="bulk-apply">選択キャストの表示週に適用</button>
      <button class="btn sub" id="bulk-clear">選択キャストの上書きを解除</button>
      <span class="saved-flash" id="shift-flash"></span>
    </div>
  </div>
  <div class="panel shift-panel"><div id="shift-grid-wrap"></div></div>
  <datalist id="shift-time-list">${timePresetList().map((t) => `<option value="${t}">`).join("")}</datalist>`;

  const flash = (msg) => { const f = document.getElementById("shift-flash"); if (f) { f.textContent = msg; setTimeout(() => { f.textContent = ""; }, 2600); } };
  const dates = () => Array.from({ length: 7 }, (_, i) => addDays(state.shiftBase, i));
  const filtered = () => {
    const q = state.shiftQuery.trim().toLowerCase();
    return q ? castsAll.filter((c) => ja(c.name, c.id).toLowerCase().includes(q) || c.id.toLowerCase().includes(q)) : castsAll;
  };

  function renderGrid() {
    const ds = dates();
    const list = filtered();
    const todayK = dateKeyOf(new Date());
    document.getElementById("wk-range").textContent = ds[0].getFullYear() + "/" + (ds[0].getMonth() + 1) + "/" + ds[0].getDate() + " 〜 " + (ds[6].getMonth() + 1) + "/" + ds[6].getDate() + "（" + list.length + "名表示）";
    const counts = ds.map((d) => list.filter((c) => effectiveShift(c, d)).length);
    const head = ds.map((d, i) => `<th class="${dateKeyOf(d) === todayK ? "today" : ""}"><div>${d.getMonth() + 1}/${d.getDate()}（${WEEKDAY_JA[d.getDay()]}）${dateKeyOf(d) === todayK ? "・今日" : ""}</div><div class="dcount">出勤 ${counts[i]}名</div></th>`).join("");
    const rows = list.map((c) => {
      const cells = ds.map((d) => {
        const s = effectiveShift(c, d);
        const key = dateKeyOf(d);
        if (!s) return `<td><button class="scell off" data-cast="${esc(c.id)}" data-date="${key}">休み${shiftOverride(c.id, key) ? `<span class="edot" title="基本パターンから変更済み"></span>` : ""}</button></td>`;
        const warn = shiftHoursWarning(s, shopHours(shop));
        return `<td><button class="scell work" data-cast="${esc(c.id)}" data-date="${key}">
          <span class="stime">${esc(s.start)}〜${esc(s.end || "")}</span>
          <span class="sbadge st-${esc(s.status)}">${esc(STATUS_LABELS[s.status] || s.status)}</span>
          ${s.availableFrom ? `<span class="sfrom">${esc(s.availableFrom)}から案内可</span>` : ""}
          ${warn ? `<span class="swarn" title="${esc(warn)}">⚠ 営業時間外</span>` : ""}
          ${s.edited ? `<span class="edot" title="基本パターンから変更済み"></span>` : ""}
        </button></td>`;
      }).join("");
      return `<tr><th class="cast-col"><label class="cast-pick"><input type="checkbox" data-sel="${esc(c.id)}" ${state.shiftSelected[c.id] ? "checked" : ""}>${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : ""}<span><strong>${esc(ja(c.name, c.id))}</strong><br><span class="cid">${esc(c.id)}</span></span></label></th>${cells}</tr>`;
    }).join("");
    document.getElementById("shift-grid-wrap").innerHTML = list.length
      ? `<div class="shift-scroll"><table class="shift-grid"><thead><tr><th class="cast-col">キャスト</th>${head}</tr></thead><tbody>${rows}</tbody></table></div><p class="hint" style="margin:10px 0 0">● = 基本パターン（曜日別シフト）から変更済み。ステータスは 受付中／接客中／予約優先 の3種です。</p>`
      : `<p class="empty">条件に合うキャストがいません。</p>`;
    document.querySelectorAll("[data-sel]").forEach((cb) => cb.addEventListener("change", () => { state.shiftSelected[cb.dataset.sel] = cb.checked; }));
    document.querySelectorAll(".scell").forEach((b) => b.addEventListener("click", () => {
      const cast = castsAll.find((c) => c.id === b.dataset.cast);
      const date = ds.find((d) => dateKeyOf(d) === b.dataset.date);
      if (cast && date) openShiftEditor(cast, date, shop, renderGrid);
    }));
  }

  document.getElementById("wk-prev").addEventListener("click", () => { state.shiftBase = addDays(state.shiftBase, -7); renderGrid(); });
  document.getElementById("wk-next").addEventListener("click", () => { state.shiftBase = addDays(state.shiftBase, 7); renderGrid(); });
  document.getElementById("wk-today").addEventListener("click", () => { state.shiftBase = new Date(); renderGrid(); });
  document.getElementById("shift-q").addEventListener("change", (e) => { state.shiftQuery = e.target.value; renderGrid(); });
  document.getElementById("hrs-save").addEventListener("click", () => {
    const open = normTime(document.getElementById("hrs-open").value), close = normTime(document.getElementById("hrs-close").value);
    if (!open || !close) { flash("時刻は HH:MM 形式で入力してください"); return; }
    const all = loadJSON(LS_SHOP, {});
    all[shop.id] = { ...(all[shop.id] || {}), openTime: open, closeTime: close };
    saveJSON(LS_SHOP, all);
    flash("営業時間を保存しました");
    renderApp();
  });
  document.getElementById("sel-all").addEventListener("change", (e) => {
    filtered().forEach((c) => { state.shiftSelected[c.id] = e.target.checked; });
    renderGrid();
  });
  const presetRange = (kind) => kind === "early" ? { start: hours.open, end: "20:00" } : kind === "late" ? { start: "18:00", end: hours.close } : { start: hours.open, end: hours.close };
  document.getElementById("bulk-apply").addEventListener("click", () => {
    const ids = Object.keys(state.shiftSelected).filter((id) => state.shiftSelected[id]);
    if (!ids.length) { flash("先にキャストを選択してください"); return; }
    const r = presetRange(document.getElementById("bulk-preset").value);
    dates().forEach((d) => ids.forEach((id) => setShiftOverride(id, dateKeyOf(d), { start: r.start, end: r.end, status: "available" })));
    flash(ids.length + "名 × 7日に一括適用しました");
    renderGrid();
  });
  document.getElementById("bulk-clear").addEventListener("click", () => {
    const ids = Object.keys(state.shiftSelected).filter((id) => state.shiftSelected[id]);
    if (!ids.length) { flash("先にキャストを選択してください"); return; }
    dates().forEach((d) => ids.forEach((id) => setShiftOverride(id, dateKeyOf(d), null)));
    flash(ids.length + "名の表示週の上書きを解除しました");
    renderGrid();
  });
  renderGrid();
}

function openShiftEditor(cast, date, shop, onDone) {
  document.querySelectorAll(".shift-modal").forEach((m) => m.remove());
  const key = dateKeyOf(date);
  const cur = effectiveShift(cast, date);
  const hours = shopHours(shop);
  const base = (cast.schedule && cast.schedule.weekly && cast.schedule.weekly[DAY_KEYS[date.getDay()]]) || null;
  const modal = document.createElement("div");
  modal.className = "shift-modal";
  modal.innerHTML = `<div class="shift-dialog" role="dialog" aria-modal="true">
    <h3>${esc(ja(cast.name, cast.id))} ／ ${date.getMonth() + 1}/${date.getDate()}（${WEEKDAY_JA[date.getDay()]}）の出勤</h3>
    <p class="hint">基本パターン（曜日別）：${base && base.start ? esc(base.start) + "〜" + esc(base.end || "") + "／" + esc(STATUS_LABELS[base.status] || base.status || "受付中") : "休み"}　営業時間：${esc(hours.open)}〜${esc(hours.close)}</p>
    <label class="shift-toggle"><input type="checkbox" id="se-work" ${cur ? "checked" : ""}> 出勤する</label>
    <div class="form-grid" id="se-fields">
      <div class="field"><label>開始時刻</label><input id="se-start" list="shift-time-list" value="${esc(cur ? cur.start : hours.open)}" placeholder="10:00"></div>
      <div class="field"><label>終了時刻</label><input id="se-end" list="shift-time-list" value="${esc(cur ? cur.end : hours.close)}" placeholder="26:00"></div>
      <div class="field"><label>ステータス</label><select id="se-status">
        ${Object.entries(STATUS_LABELS).map(([v, l]) => `<option value="${v}" ${cur && cur.status === v ? "selected" : ""}>${l}</option>`).join("")}
      </select></div>
      <div class="field"><label>案内可能時刻（任意）</label><input id="se-from" list="shift-time-list" value="${esc(cur && cur.availableFrom ? cur.availableFrom : "")}" placeholder="例：15:00"></div>
    </div>
    <p class="notice" id="se-warn" style="display:none"></p>
    <div class="shift-actions">
      <button class="btn" id="se-save">保存する</button>
      <button class="btn sub" id="se-reset">基本パターンに戻す</button>
      <button class="btn sub" id="se-cancel">キャンセル</button>
    </div>
  </div>`;
  document.body.appendChild(modal);
  const close = () => modal.remove();
  modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
  document.getElementById("se-cancel").addEventListener("click", close);
  const workBox = document.getElementById("se-work");
  const syncDisabled = () => { document.getElementById("se-fields").style.opacity = workBox.checked ? "1" : ".45"; };
  workBox.addEventListener("change", syncDisabled); syncDisabled();
  document.getElementById("se-reset").addEventListener("click", () => { setShiftOverride(cast.id, key, null); close(); onDone(); });
  let warned = false;
  document.getElementById("se-save").addEventListener("click", () => {
    if (!workBox.checked) { setShiftOverride(cast.id, key, { off: true }); close(); onDone(); return; }
    const start = normTime(document.getElementById("se-start").value), end = normTime(document.getElementById("se-end").value);
    const fromRaw = document.getElementById("se-from").value.trim();
    const warnEl = document.getElementById("se-warn");
    if (!start || !end) { warnEl.style.display = "block"; warnEl.textContent = "開始・終了時刻は HH:MM 形式（26:00 など24時超表記可）で入力してください。"; return; }
    const value = { start, end, status: document.getElementById("se-status").value };
    if (fromRaw && normTime(fromRaw)) value.availableFrom = normTime(fromRaw);
    const warn = shiftHoursWarning(value, hours);
    if (warn && !warned) { warned = true; warnEl.style.display = "block"; warnEl.textContent = "⚠ " + warn + "。このまま保存する場合は、もう一度「保存する」を押してください。"; return; }
    setShiftOverride(cast.id, key, value);
    close(); onDone();
  });
}

/* ---------- API連携設定（v21） ---------- */
function buildShiftExport(shop) {
  const casts = shopCasts(shop.id);
  const days = Array.from({ length: 14 }, (_, i) => addDays(new Date(), i));
  let total = 0;
  const castRows = casts.map((c) => {
    const shifts = [];
    days.forEach((d) => {
      const s = effectiveShift(c, d);
      if (!s) return;
      total++;
      shifts.push({ date: dateKeyOf(d), weekday: WEEKDAY_JA[d.getDay()], start: s.start, end: s.end, status: s.status, available_from: s.availableFrom || null });
    });
    return { cast_id: c.id, name: ja(c.name, c.id), shifts };
  }).filter((r) => r.shifts.length);
  return { data: { shop: { id: shop.id, name: ja(shop.name, shop.id) }, generated_at: new Date().toISOString(), casts: castRows }, total, castCount: castRows.length };
}
function viewApi(el, cur) {
  const shop = cur.base;
  const all = loadJSON(LS_API, {});
  const saved = all[shop.id] || null;
  const exp = buildShiftExport(shop);
  const masked = saved ? "••••••••（末尾4桁：" + esc(String(saved.code).slice(-4)) + "）" : "";
  el.innerHTML = `<h2>API連携設定</h2>
  <div class="panel">
    <h3 style="margin-top:0">外部サービス連携（Mr.便利 提携用APIコード）</h3>
    ${saved ? `<p><span class="badge ok">連携設定済み</span> コード：<span class="mask-code">${masked}</span><br><span class="hint">登録日時：${esc(saved.savedAt || "")} ／ 対象店舗：${esc(ja(shop.name, shop.id))}</span></p>`
      : `<p><span class="badge gray">未設定</span> 提携用APIコードを登録すると、この店舗の連携設定が有効になります。</p>`}
    <form id="api-form">
      <div class="field"><label for="api-code">Mr.便利 提携用APIコード</label>
      <input id="api-code" type="password" autocomplete="off" placeholder="${saved ? "変更する場合のみ入力" : "コードを入力"}">
      <p class="hint">コードはこのブラウザ内（localStorage）にのみ保存され、画面に再表示されることはありません（末尾4桁のみマスク表示）。</p></div>
      <button class="btn" type="submit">${saved ? "コードを更新する" : "コードを保存する"}</button>
      ${saved ? `<button class="btn sub" type="button" id="api-del">連携設定を削除</button>` : ""}
      <span class="saved-flash" id="api-flash"></span>
    </form>
    <p class="notice" style="margin-top:14px">現時点では、コードの登録と下記の送信形式の整備までが有効で、<strong>外部への自動送信は行っていません</strong>。提携先APIの送信仕様（送信先・認証方式）が正式に確認でき次第、送信連携を有効化します。</p>
  </div>
  <div class="panel">
    <h3 style="margin-top:0">出勤データの送信形式プレビュー（今後14日分）</h3>
    <p style="margin-top:0">対象キャスト ${exp.castCount} 名 ／ 出勤データ ${exp.total} 件。曜日別の基本パターンを日付単位に展開し、日付別の変更（出勤管理の上書き）を反映した形式です。</p>
    <div class="st-row" style="margin-bottom:10px">
      <button class="btn sub" id="exp-copy">JSONをコピー</button>
      <button class="btn sub" id="exp-json">JSONをダウンロード</button>
      <button class="btn sub" id="exp-csv">CSVをダウンロード</button>
      <span class="saved-flash" id="exp-flash"></span>
    </div>
    <pre class="codebox" id="exp-pre">${esc(JSON.stringify(exp.data, null, 2).slice(0, 6000))}${JSON.stringify(exp.data).length > 6000 ? "\n…（以下省略。全量はダウンロードで取得できます）" : ""}</pre>
    <h3>項目の対応</h3>
    <table class="list"><thead><tr><th>送信形式</th><th>内容</th><th>FUZOX側の元データ</th></tr></thead><tbody>
      <tr><td>date / weekday</td><td>出勤日（YYYY-MM-DD）と曜日</td><td>曜日別シフトを日付に展開</td></tr>
      <tr><td>start / end</td><td>出勤・退勤時刻（HH:MM、深夜は26:00等の24時超表記）</td><td>schedule.weekly の start / end＋日付別上書き</td></tr>
      <tr><td>status</td><td>available=受付中／withGuest=接客中／booked=予約優先</td><td>schedule.weekly の status＋日付別上書き</td></tr>
      <tr><td>available_from</td><td>案内可能時刻（接客中などの場合）</td><td>availableFrom</td></tr>
    </tbody></table>
  </div>`;
  const flash = (id, msg) => { const f = document.getElementById(id); if (f) { f.textContent = msg; setTimeout(() => { f.textContent = ""; }, 2600); } };
  document.getElementById("api-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const code = document.getElementById("api-code").value.trim();
    if (!code) { flash("api-flash", "コードを入力してください"); return; }
    const allNow = loadJSON(LS_API, {});
    allNow[shop.id] = { code, savedAt: new Date().toLocaleString("ja-JP") };
    saveJSON(LS_API, allNow);
    renderApp();
  });
  const del = document.getElementById("api-del");
  if (del) del.addEventListener("click", () => {
    const allNow = loadJSON(LS_API, {});
    delete allNow[shop.id];
    saveJSON(LS_API, allNow);
    renderApp();
  });
  const download = (name, text, type) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  document.getElementById("exp-copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(exp.data, null, 2)); flash("exp-flash", "コピーしました"); }
    catch { flash("exp-flash", "コピーできませんでした（ダウンロードをご利用ください）"); }
  });
  document.getElementById("exp-json").addEventListener("click", () => download("fuzox-shifts-" + shop.id + ".json", JSON.stringify(exp.data, null, 2), "application/json"));
  document.getElementById("exp-csv").addEventListener("click", () => {
    const lines = [["date", "weekday", "cast_id", "cast_name", "start", "end", "status", "available_from"].join(",")];
    exp.data.casts.forEach((r) => r.shifts.forEach((s) => lines.push([s.date, s.weekday, r.cast_id, '"' + String(r.name).replace(/"/g, '""') + '"', s.start, s.end, s.status, s.available_from || ""].join(","))));
    download("fuzox-shifts-" + shop.id + ".csv", "\uFEFF" + lines.join("\r\n"), "text/csv");
  });
}

/* ---------- 起動 ---------- */
(async function init() {
  try {
    const [shops, casts, diary, reviews] = await Promise.all([
      fetchJSON("shops.json"), fetchJSON("cast.json"), fetchJSON("diary.json"), fetchJSON("reviews.json"),
    ]);
    state.shops = Array.isArray(shops) ? shops : [];
    state.casts = Array.isArray(casts) ? casts : [];
    state.diary = Array.isArray(diary) ? diary : [];
    state.reviews = reviews && typeof reviews === "object" ? reviews : {};
  } catch (err) {
    root.innerHTML = `<div class="login-wrap"><div class="login-card"><h1>データを読み込めませんでした</h1><p class="login-sub">${esc(err.message)}<br>公開サイトと同じ場所に /admin/ が配置されているか確認してください。</p></div></div>`;
    return;
  }
  const saved = sessionStorage.getItem(SS_SESSION);
  if (saved && state.shops.some((s) => s.id === saved)) {
    state.shopId = saved;
    renderApp();
  } else {
    renderLogin();
  }
})();
