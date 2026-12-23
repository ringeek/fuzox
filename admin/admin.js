/* FUZOX 店舗管理画面（フロントのみ・実バックエンドなし）
   - データは公開サイトの data/*.json を読み込んで表示する（読み取り専用）。
   - 編集内容は localStorage にのみ保存し、実データファイルは書き換えない。
   - 予約は一般サイトと同じ localStorage キー fuzox.wallet.v1 の reservations を読む。 */

const DATA = "../data/";
const ASSETS = "../assets/";
const LS_SHOP = "fuzox.admin.shopOverrides.v1";
const LS_CAST = "fuzox.admin.castOverrides.v1";
const LS_DIARY = "fuzox.admin.diaryPosts.v1";
const SS_SESSION = "fuzox.admin.session";
const WALLET_KEY = "fuzox.wallet.v1";
const FEATURED = ["osaka-casabianca", "osaka-aiconnect-umeda", "osaka-aiconnect"];
const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const root = document.getElementById("admin-root");
const state = { shops: [], casts: [], diary: [], reviews: {}, shopId: null, view: "dashboard" };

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
function castShiftToday(c) {
  const w = c && c.schedule && c.schedule.weekly && c.schedule.weekly[todayKey()];
  return w && w.start ? w.start + "〜" + (w.end || "") : null;
}
function isWorkingToday(c) {
  const ov = (loadJSON(LS_CAST, {}))[c.id] || {};
  if (typeof ov.today === "boolean") return ov.today;
  return Boolean(castShiftToday(c));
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
  ["diary", "写メ日記"],
  ["reviews", "口コミ"],
  ["bookings", "予約一覧"],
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
  ({ dashboard: viewDashboard, shop: viewShop, casts: viewCasts, diary: viewDiary, reviews: viewReviews, bookings: viewBookings }[state.view] || viewDashboard)(content, cur);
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
  <div class="panel"><table class="list"><thead><tr><th>キャスト</th><th>年齢</th><th>評価</th><th>本日のシフト（公開データ）</th><th>本日出勤</th><th>シフトメモ</th></tr></thead>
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
