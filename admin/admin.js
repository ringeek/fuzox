/* FUZOX 店舗管理画面（店舗側・フロントのみ・実バックエンドなし）
   - v39: 実務機能の追加。(1) 口コミ管理の本格化：削除（記録つき）、店舗からの返信、
     承認フロー（承認待ち／承認済み／却下。既存の掲載分は承認済み扱い）、手動登録は承認待ちで入る。
     (2) キャスト追加フォームの拡充（フリガナ・サイズ・タグ・紹介文・写真アップロード）と編集。
     追加キャストは出勤グリッド・新規受付にも即時反映。(3) 出勤管理：前週コピー、基本パターンの
     一括適用、今日の変更の強調、基本パターン未設定キャストの検出。(4) 一般サイトからの管理導線：
     管理ログイン中（同一ブラウザ・同一タブ）だけ、本日の出勤カードとキャスト詳細に管理
     ショートカットを表示し、/admin/?cast=ID&view=... のディープリンクで該当キャストの
     予約一覧・出勤・キャスト情報・口コミを直接開く。(5) キャスト横断検索、要対応の拡充。
     (6) 店舗ブログと店舗ニュース（お知らせ）のCMS：投稿・編集・削除・下書き・公開期間・
     ピン留め・並び替え。いずれも保存はブラウザ内（localStorage）で管理画面内は即時反映。
     公開サイトへの反映は「公開反映用エクスポート」（API連携設定画面＋各画面のボタン）で
     書き出す JSON を公開データへ適用する方式（画面内に注記）。
   - v32: 5点改修。(1) スマホ専用の直感UI（TOPに大きなタイルの「今日やること」ホーム、
     出勤登録はカード式ステップ編集に読み替え）。(2) ドライバービュー新設（予約と紐づく
     送迎案件の地図追跡。位置は店舗起点のシミュレーションで、実GPSではない旨を明記。
     地図タイルが読めない場合はSVG模式地図にフォールバック。?mode=driver&job= で
     ドライバー専用画面）。(3) 文字サイズ設定（標準／大／特大、端末側に保存し全画面に適用）。
     (4) 権限3段階（スタッフ／リーダー／オーナー）でメニューと到達可能画面を分離
     （画面表示上の疑似制御。セッションは {shop, role} のJSON、旧形式の文字列はオーナー扱い）。
     (5) PC版は密度の高いテーブル中心の「少し古めの業務UI」に寄せた（CSS側）。
   - v28: 大手ポータルの店舗管理画面の構成に倣い、メニューIAと画面群を再構築。
     セクション型サイドバー（TOP／アクセス／キャスト／予約管理／お店情報／サポート／設定）、
     出勤情報のタブ化（登録／並び順変更／出勤確認／今すぐ案内可）、予約管理（ホーム／受付台帳
     フロント・内部・一覧／顧客台帳／成績／新規受付）、お店情報タブ群、料金表・クーポン・
     イベント・PR投稿・メール配信のCRUD、サポート問い合わせ、予約・料金設定を追加。
     既存機能（v21出勤グリッド・API連携、v23アナリティクス・通報・相談）は保存キーを変えず再配置。
   - v23: 売上・アナリティクス（サンプル系列＋実データ集計と改善ヒント）、違反通報、
     運営への相談チャットを追加。通報・相談は /owner/ と同じ localStorage キー
     （fuzox.support.*）で同一ブラウザ内に限り共有される疑似連携。
   - v22: 管理画面を2系統に分離。本画面は「店舗側」で、ログインで選んだ1店舗に固定され、
     他店への切替はできない（店舗を変える場合はログアウト→再ログイン）。
     FUZOX運営側の全体管理は別系統の /owner/（運営コンソール）で行う。
   - データは公開サイトの data/*.json を読み込んで表示する（読み取り専用）。
   - 編集内容は localStorage にのみ保存し、実データファイルは書き換えない。
   - 予約は一般サイトと同じ localStorage キー fuzox.wallet.v1 の reservations を読む。 */

const DATA = "../data/";
const ASSETS = "../assets/";
const LS_SHOP = "fuzox.admin.shopOverrides.v1";
const LS_CAST = "fuzox.admin.castOverrides.v1";
const LS_DIARY = "fuzox.admin.diaryPosts.v1";
const LS_CASTPOST = "fuzox.castPost.v1"; /* v60: cast-post page entries */
const LS_CAST_REPLIES = "fuzox.castPost.replies.v1"; /* v61: cast-post thank-you replies, keyed "shopId:reviewIndex" */
const LS_CP_PROFILEREQ = "fuzox.castPost.profileReq.v1"; /* v62: 本人からのプロフィール変更申請（castId キー） */
const LS_CP_SHIFTWISH = "fuzox.castPost.shiftWishes.v1"; /* v62: 本人の出勤希望（配列） */
const LS_CP_LIMITEDWISH = "fuzox.castPost.limitedWish.v1"; /* v62: 本人の限定コンテンツ参加希望（castId キー） */
const LS_SHIFTS = "fuzox.admin.shiftOverrides.v1";
const LS_API = "fuzox.admin.apiLink.v1";
const LS_ORDER = "fuzox.admin.castOrder.v1";
const LS_PICKS = "fuzox.admin.picks.v1";
const LS_CASTOP = "fuzox.admin.castOp.v1";
const LS_CASTADD = "fuzox.admin.castAdd.v1";
const LS_SHOPCONTENT = "fuzox.admin.shopContent.v1";
const LS_PRICETABLES = "fuzox.admin.priceTables.v1";
const LS_COUPONS = "fuzox.admin.coupons.v1";
const LS_EVENTS = "fuzox.admin.events.v1";
const LS_PRPOSTS = "fuzox.admin.prPosts.v1";
const LS_MAILPOSTS = "fuzox.admin.mailPosts.v1";
const LS_MAILTPL = "fuzox.admin.mailTemplates.v1";
const LS_MAILBENEFIT = "fuzox.admin.mailBenefit.v1";
const LS_MBOOK = "fuzox.admin.manualBookings.v1";
const LS_CUSTOMERS = "fuzox.admin.customers.v1";
const LS_FEESET = "fuzox.admin.feeSettings.v1";
const LS_INQUIRIES = "fuzox.admin.inquiries.v1";
const LS_FONT = "fuzox.admin.fontSize.v1";
const LS_DRIVER = "fuzox.admin.driverJobs.v1";
const LS_REVIEW_ADMIN = "fuzox.admin.reviewAdmin.v1";
const LS_REVIEW_ADD = "fuzox.admin.reviewAdd.v1";
const LS_BLOG = "fuzox.admin.blogPosts.v1";
const LS_NEWS = "fuzox.admin.newsPosts.v1";
const SS_DEEPLINK = "fuzox.admin.deepLink.v1";
const LS_REPORTS = "fuzox.support.reports.v1";
const LS_THREADS = "fuzox.support.threads.v1";
const LS_LIMITED = "fuzox.admin.limited.v1";
const LS_USERFLAGS = "fuzox.support.userFlags.v1";
const LS_AI = "fuzox.admin.aiConfig.v1";
const SS_SESSION = "fuzox.admin.session";
const WALLET_KEY = "fuzox.wallet.v1";
const FEATURED = ["osaka-casabianca", "osaka-aiconnect-umeda", "osaka-aiconnect"];
const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const root = document.getElementById("admin-root");
const state = { shops: [], casts: [], diary: [], reviews: {}, shopId: null, role: "owner", view: "top", shiftBase: null, shiftSelected: {}, shiftQuery: "", analyticsRange: 7, reportType: "review", tab: {}, ledgerDate: null, perfRange: "day", reviewQuery: "", reviewCast: "", driverJob: null, driverTimer: null, spShiftEdit: null, focusCast: null, ledgerCast: "", castEdit: null, blogEdit: null, newsEdit: null, topSearch: "" };
const STATUS_LABELS = { available: "受付中", withGuest: "接客中", booked: "予約優先" };
const WEEKDAY_JA = ["日", "月", "火", "水", "木", "金", "土"];

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ja = (obj, fallback = "") => (obj && (obj.ja || obj.en)) || fallback;
const loadJSON = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; } };
const saveJSON = (key, value) => localStorage.setItem(key, JSON.stringify(value));

/* ---------- v57: 会員限定コンテンツの設定 ----------
   店舗マスタースイッチとキャスト本人の参加可否は、このブラウザ内
   （localStorage）に保存する。公開サイトへの反映は従来どおり
   「公開反映用エクスポート」のJSONを公開データへ適用した時点で行われる。
   参加可否はキャスト本人の意向で決めるもので、店が一律にONにはできない。 */
function limitedStore() { const v = loadJSON(LS_LIMITED, {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
function saveLimitedStore(store) { saveJSON(LS_LIMITED, store); }
function limitedShopEnabled(shop) {
  const s = limitedStore()[shop.id];
  return s && typeof s.enabled === "boolean" ? s.enabled : !!shop.limitedEnabled;
}
function limitedCastOptIn(cast) {
  const all = limitedStore();
  for (const shopId of Object.keys(all)) {
    const m = all[shopId] && all[shopId].castOptIn;
    if (m && typeof m[cast.id] === "boolean") return m[cast.id];
  }
  return !!cast.limitedOptIn;
}
function setLimitedShopEnabled(shopId, enabled) {
  const all = limitedStore();
  all[shopId] = { ...(all[shopId] || {}), enabled };
  saveLimitedStore(all);
}
function setLimitedCastOptIn(shopId, castId, optIn) {
  const all = limitedStore();
  const cur = all[shopId] || {};
  cur.castOptIn = { ...(cur.castOptIn || {}), [castId]: optIn };
  all[shopId] = cur;
  saveLimitedStore(all);
}

/* ---------- v57: 悪質ユーザーの共有フラグ（運営コンソールと共有キー） ----------
   運営が受理したフラグは fuzox.support.userFlags.v1 に入り、同じブラウザの
   店舗側台帳にも警告バッジとして出る（同一ブラウザ内の疑似連携）。 */
function userFlags() { const v = loadJSON(LS_USERFLAGS, []); return Array.isArray(v) ? v : []; }
function userFlagFor(name) {
  const key = String(name || "").trim();
  if (!key) return null;
  return userFlags().find((f) => String(f.userName || "").trim() === key) || null;
}
function userFlagBadge(name) {
  const f = userFlagFor(name);
  if (!f) return "";
  return ` <span class="badge ng" title="運営フラグ：${esc(f.reason || "")}${f.comment ? "／" + esc(f.comment) : ""}">⚠ 運営フラグ</span>`;
}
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
  if (c && c.photoData) return c.photoData;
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
/* v39: 表示週の各日について「前週の同じ曜日」の実効シフトをコピーして上書き保存する
   （上書きはメモリ上でまとめて1回だけ保存する。対象日と参照日は7日離れていて重ならない） */
function copyPrevWeek(casts, baseDate) {
  const all = loadJSON(LS_SHIFTS, {});
  let n = 0;
  casts.forEach((c) => {
    for (let i = 0; i < 7; i++) {
      const target = addDays(baseDate, i);
      const key = dateKeyOf(target);
      const source = effectiveShift(c, addDays(target, -7));
      if (source) {
        if (!all[c.id]) all[c.id] = {};
        all[c.id][key] = { start: source.start, end: source.end, status: source.status, ...(source.availableFrom ? { availableFrom: source.availableFrom } : {}) };
        n++;
      } else if (all[c.id] && all[c.id][key]) {
        delete all[c.id][key];
        if (!Object.keys(all[c.id]).length) delete all[c.id];
      }
    }
  });
  saveJSON(LS_SHIFTS, all);
  return n;
}
/* v39: 各キャスト自身の基本パターン（曜日別シフト）を表示週の日付へ展開して上書き保存する */
function applyOwnPattern(casts, baseDate) {
  const all = loadJSON(LS_SHIFTS, {});
  let n = 0;
  casts.forEach((c) => {
    for (let i = 0; i < 7; i++) {
      const d = addDays(baseDate, i);
      const key = dateKeyOf(d);
      const w = c.schedule && c.schedule.weekly && c.schedule.weekly[DAY_KEYS[d.getDay()]];
      if (w && w.start) {
        if (!all[c.id]) all[c.id] = {};
        all[c.id][key] = { start: w.start, end: w.end, status: w.status || "available", ...(w.availableFrom ? { availableFrom: w.availableFrom } : {}) };
        n++;
      } else if (all[c.id] && all[c.id][key]) {
        delete all[c.id][key];
        if (!Object.keys(all[c.id]).length) delete all[c.id];
      }
    }
  });
  saveJSON(LS_SHIFTS, all);
  return n;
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

/* ---------- v28 共通ヘルパー ---------- */
function tabOf(key, def) { return state.tab[key] || def; }
function tabsHTML(key, tabs, active) {
  return `<div class="tabbar">${tabs.map(([k, l]) => `<button type="button" data-tab="${k}" data-tabkey="${key}" class="${active === k ? "active" : ""}">${l}</button>`).join("")}</div>`;
}
function wireTabs(el, rerender) {
  el.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { state.tab[b.dataset.tabkey] = b.dataset.tab; rerender(); }));
}
function downloadText(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: type || "text/plain" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function dateLabelJP(d) { return (d.getMonth() + 1) + "/" + d.getDate() + "（" + WEEKDAY_JA[d.getDay()] + "）"; }
function addedCasts(shopId) {
  return loadJSON(LS_CASTADD, []).filter((c) => c.shopId === shopId);
}
function allCasts(shopId) { return [...shopCasts(shopId), ...addedCasts(shopId)]; }
function castOv(castId) { return (loadJSON(LS_CAST, {}))[castId] || {}; }
function castHidden(c) { return castOv(c.id).hidden === true; }
function setCastOv(castId, patch) {
  const all = loadJSON(LS_CAST, {});
  all[castId] = { ...(all[castId] || {}), ...patch };
  saveJSON(LS_CAST, all);
}
function orderedCasts(shopId, list) {
  const order = loadJSON(LS_ORDER, {})[shopId];
  if (!Array.isArray(order) || !order.length) return list;
  const pos = new Map(order.map((id, i) => [id, i]));
  return [...list].sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : 9999) - (pos.has(b.id) ? pos.get(b.id) : 9999));
}
function saveCastOrder(shopId, list) {
  const all = loadJSON(LS_ORDER, {});
  all[shopId] = list.map((c) => c.id);
  saveJSON(LS_ORDER, all);
}
function manualBookings(shopId) {
  return loadJSON(LS_MBOOK, []).filter((b) => b.shopId === shopId);
}
/* 受付台帳・成績で使う正規化済み予約（サイト予約＋手動受付） */
function mergedBookings(shopId) {
  const castsById = new Map([...state.casts, ...loadJSON(LS_CASTADD, [])].map((c) => [c.id, c]));
  const site = shopReservations(shopId).map((r) => {
    const cast = castsById.get(r.cast || r.castId || r.member);
    const price = Number(r.price || r.total) || Number(cast && cast.prices && cast.prices.course) || Number(r.prices && r.prices.course) || 0;
    return { id: r.id || "", castId: r.cast || r.castId || r.member || "", date: r.date || r.day || "", time: r.time || r.start || "", minutes: 60, price, status: r.status === "confirmed" ? "確定" : (r.status || "予約済み"), source: "サイト予約", customerName: "", kind: "", route: "サイト" };
  });
  const manual = manualBookings(shopId).map((b) => ({ id: b.id, castId: b.castId, date: b.date, time: b.time, minutes: Number(b.minutes) || 60, price: Number(b.price) || 0, status: b.status || "確定", source: "手動受付", customerName: b.customerName || "", kind: b.kind || "", route: b.route || "電話" }));
  return [...site, ...manual].filter((b) => b.date);
}
function shopContent(shopId) {
  const all = loadJSON(LS_SHOPCONTENT, {});
  return all[shopId] || { topicsTitle: "", topicsBody: "", introTitle: "", introBody: "", freeBlocks: [], qa: [] };
}
function saveShopContent(shopId, content) {
  const all = loadJSON(LS_SHOPCONTENT, {});
  all[shopId] = content;
  saveJSON(LS_SHOPCONTENT, all);
}
function uid(prefix) { return prefix + "-" + Date.now().toString(36) + Math.floor(Math.random() * 1000); }

/* ---------- v39: 口コミ管理（削除・返信・承認フロー） ----------
   公開データ（reviews.json）は読み取り専用のまま。管理操作は LS_REVIEW_ADMIN に
   「実データの何番目（index）に対する操作か」で記録する。手動登録した口コミは
   LS_REVIEW_ADD に入り、状態は「承認待ち」から始まる。既存の掲載分は承認済み扱い。 */
function reviewAdmin(shopId) {
  const all = loadJSON(LS_REVIEW_ADMIN, {});
  const s = all[shopId] || {};
  return { deleted: s.deleted || {}, states: s.states || {} };
}
function saveReviewAdmin(shopId, data) {
  const all = loadJSON(LS_REVIEW_ADMIN, {});
  all[shopId] = data;
  saveJSON(LS_REVIEW_ADMIN, all);
}
function addedReviews(shopId) {
  return loadJSON(LS_REVIEW_ADD, []).filter((r) => r.shopId === shopId);
}
/* v61: 本人用ページ（cast-post）で本人が書いた「ありがとう返信」。
   キーは "shopId:実データindex" で、実データの口コミにだけ紐づく。 */
function castRepliesAll() { return loadJSON(LS_CAST_REPLIES, {}); }
function castReplyFor(shopId, idx) { return castRepliesAll()[shopId + ":" + idx] || null; }
function castRepliesForShop(shopId) {
  return Object.entries(castRepliesAll())
    .filter(([, v]) => v && v.shopId === shopId)
    .map(([key, v]) => ({ key, index: v.idx, castId: v.castId || "", author: v.author || "", text: v.text || "", lang: v.lang || "", at: v.at || "" }))
    .sort((a, b) => a.index - b.index);
}
/* ---------- v62: 本人用ページ（cast-post）からの申請・希望（同一ブラウザ内の疑似連携） ---------- */
const CP_REPLY_LANG_LABEL = { ja: "日本語", en: "英語", zh: "中国語（簡体）", th: "タイ語", ko: "韓国語" };
function cpProfileRequests(shopId) {
  const all = loadJSON(LS_CP_PROFILEREQ, {});
  return Object.values(all && typeof all === "object" && !Array.isArray(all) ? all : {})
    .filter((r) => r && r.shopId === shopId)
    .sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
}
function cpShiftWishes(shopId) {
  const all = loadJSON(LS_CP_SHIFTWISH, []);
  return (Array.isArray(all) ? all : [])
    .filter((w) => w && w.shopId === shopId)
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
}
function cpLimitedWish(castId) {
  const all = loadJSON(LS_CP_LIMITEDWISH, {});
  return (all && typeof all === "object" && !Array.isArray(all) && all[castId]) || null;
}
function cpLimitedWishes(shopId) {
  const all = loadJSON(LS_CP_LIMITEDWISH, {});
  return Object.values(all && typeof all === "object" && !Array.isArray(all) ? all : {})
    .filter((w) => w && w.shopId === shopId);
}
function saveAddedReviews(shopId, list) {
  const rest = loadJSON(LS_REVIEW_ADD, []).filter((r) => r.shopId !== shopId);
  saveJSON(LS_REVIEW_ADD, [...list, ...rest]);
}
/* 管理対象の口コミ一覧：手動登録（新しい順）＋実データ（元の並び）。削除済みは含まない */
function managedReviews(shopId) {
  const adm = reviewAdmin(shopId);
  const out = [];
  addedReviews(shopId).forEach((r) => {
    if (adm.deleted[r.id]) return;
    const st = adm.states[r.id] || {};
    out.push({ key: r.id, added: true, reviewer: r.reviewer || "", reviewerAge: "", date: r.date || "", usage: "", score: r.score, title: r.title || "", body: r.body || "", castName: r.castName || "", castId: r.castId || "", status: st.status || "pending", reply: st.reply || null });
  });
  shopReviews(shopId).items.forEach((r, idx) => {
    const key = String(idx);
    if (adm.deleted[key]) return;
    const st = adm.states[key] || {};
    out.push({ key, added: false, idx, reviewer: r.reviewer || "", reviewerAge: r.reviewerAge || "", date: r.date || "", usage: r.usage || "", score: r.score, title: r.title || "", body: r.body || "", castName: r.castName || "", castId: r.castId || r.cast || "", status: st.status || "approved", reply: st.reply || null, castReply: castReplyFor(shopId, idx) });
  });
  return out;
}
function pendingReviewCount(shopId) {
  return managedReviews(shopId).filter((r) => r.status === "pending").length;
}
function setReviewState(shopId, key, patch) {
  const adm = reviewAdmin(shopId);
  adm.states[key] = { ...(adm.states[key] || {}), ...patch };
  saveReviewAdmin(shopId, adm);
}
function deleteReview(shopId, entry, reason) {
  const adm = reviewAdmin(shopId);
  adm.deleted[entry.key] = {
    at: new Date().toISOString(), reason: reason || "",
    snapshot: { reviewer: entry.reviewer, date: entry.date, title: entry.title, castName: entry.castName, index: entry.added ? null : entry.idx, addedId: entry.added ? entry.key : null },
  };
  saveReviewAdmin(shopId, adm);
}
/* ---------- v39: 店舗ブログ／店舗ニュース（CMS） ---------- */
function blogPosts(shopId) { return loadJSON(LS_BLOG, {})[shopId] || []; }
function saveBlogPosts(shopId, list) { const all = loadJSON(LS_BLOG, {}); all[shopId] = list; saveJSON(LS_BLOG, all); }
function newsPosts(shopId) { return loadJSON(LS_NEWS, {})[shopId] || []; }
function saveNewsPosts(shopId, list) { const all = loadJSON(LS_NEWS, {}); all[shopId] = list; saveJSON(LS_NEWS, all); }
/* 公開期間内の公開ニュースを表示順（ピン留め→手動の並び順）で返す */
function activeNews(shopId, now = new Date()) {
  const t = now.getTime();
  return newsPosts(shopId)
    .filter((p) => p.status === "published" && (!p.startAt || new Date(p.startAt).getTime() <= t) && (!p.endAt || new Date(p.endAt.length <= 10 ? p.endAt + "T23:59:59" : p.endAt).getTime() >= t))
    .sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0));
}
/* ---------- v39: データ不足の検出 ---------- */
function castPatternMissing(c) {
  const w = c && c.schedule && c.schedule.weekly;
  return !w || !Object.values(w).some((d) => d && d.start);
}
function castInfoMissing(c) {
  return (!c.tags || !c.tags.length) && !c.caption;
}
/* ---------- v39: 画像ファイル → 縮小 dataURL（ブラウザ内保存用） ---------- */
function fileToDataURL(input, maxSize, done) {
  const file = input && input.files && input.files[0];
  if (!file) { done(""); return; }
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    done(canvas.toDataURL("image/jpeg", 0.82));
  };
  img.onerror = () => { URL.revokeObjectURL(url); done(""); };
  img.src = url;
}
/* ---------- v39: 公開反映用エクスポート ----------
   管理画面の変更（口コミの削除・状態・返信、追加キャスト、ブログ、ニュース）を
   公開データへ適用するための JSON。公開側のデータ形式に合わせて整形する。 */
function buildPublishExport(shop) {
  const adm = reviewAdmin(shop.id);
  const deleted = Object.entries(adm.deleted).map(([key, d]) => ({ key, ...d }));
  const states = Object.entries(adm.states).map(([key, s]) => ({ key, status: s.status || "approved", reply: s.reply || null })).filter((s) => s.status !== "approved" || s.reply);
  const added = addedCasts(shop.id).map((c) => ({
    id: c.id, shopId: c.shopId, name: c.name, kana: c.kana || "", age: c.age ?? null,
    size: c.size || {}, tags: c.tags || [], profile: c.profile || { ja: "" },
    photo: c.photoData ? "(アップロード画像：公開データ登録時に画像ファイルとして配置してください)" : null,
    isNew: true, rating: null, reviewCount: 0,
  }));
  const hidden = allCasts(shop.id).filter((c) => castHidden(c)).map((c) => c.id);
  const blog = blogPosts(shop.id).map((p) => ({ id: p.id, title: p.title, body: p.body, image: p.image ? "(アップロード画像)" : "", date: (p.updatedAt || p.createdAt || "").slice(0, 10), status: p.status }));
  const news = newsPosts(shop.id).map((p) => ({ id: p.id, date: (p.startAt || p.createdAt || "").slice(0, 10), title: p.title, body: p.body, pin: !!p.pin, startAt: p.startAt || "", endAt: p.endAt || "", status: p.status }));
  const castReplies = castRepliesForShop(shop.id);
  const profileRequests = cpProfileRequests(shop.id);
  const shiftWishes = cpShiftWishes(shop.id);
  const castWishes = cpLimitedWishes(shop.id).map((w) => ({ castId: w.castId, author: w.author || "", want: !!w.want, at: w.at || "" }));
  const fee = feeSettingsOf(shop);
  const intl = { guests: !!fee.intlGuests, langSupport: !!fee.intlLangSupport };
  return {
    format: "fuzox-publish-changes/v1",
    generated_at: new Date().toISOString(),
    shop: { id: shop.id, name: ja(shop.name, shop.id) },
    how_to_apply: "reviews.deleted は reviews.json の該当店舗 items から index（または snapshot）一致分を除去し、states の status/reply を反映してください（status が approved 以外のものは公開対象外）。casts.added は cast.json へ追加、casts.hidden は掲載停止として扱ってください。blog.published は data/shop-content.json の blog[shopId] へ、news は shops.json の notices へ（公開期間・ピン留めを考慮して）反映してください。limited.shopEnabled は shops.json の該当店舗の limitedEnabled へ、limited.castOptIn は cast.json の各キャストの limitedOptIn へ反映してください（参加可否はキャスト本人の意向が前提です）。reviews.castReplies は reviews.json の該当店舗 items の index 位置の口コミへ、本人返信（reply とは別に castReply: {text, author, lang, at}）として反映してください。公開側の口コミ返信表示（v39 の reply 表示の仕組み）で本人の返信として表示される前提です。casts.profileRequests は本人からのプロフィール変更申請です。内容を確認のうえ、data/profiles/<castId>.json の profile.ja（キャッチコピーは cast.json の caption.ja）へ手作業で反映してください。casts.shiftWishes は本人の出勤希望です。出勤登録への反映は店舗側の判断で行ってください（希望の提出をもって出勤が確定するものではありません）。limited.castWishes は限定コンテンツへの本人の参加希望です。want が false（参加しない）のキャストは、店舗側の参加設定が ON でも公開データへ反映しないでください（本人の意向が絶対条件です）。intl.guests は shops.json の該当店舗の intlGuests へ、intl.langSupport は intlSupport へ反映してください（true の場合は値「ok」、false の場合はフィールド自体を削除）。公開情報や店舗の申告で確認できる場合のみ「ok」としてください（未確認の店舗に付けないでください）。",
    reviews: { deleted, states, added: addedReviews(shop.id), castReplies },
    casts: { added, hidden, profileRequests, shiftWishes },
    limited: { shopEnabled: limitedShopEnabled(shop), castOptIn: allCasts(shop.id).filter((c) => limitedCastOptIn(c)).map((c) => c.id), castWishes },
    intl,
    blog: { published: blog.filter((p) => p.status === "published"), drafts: blog.filter((p) => p.status !== "published") },
    news,
    counts: { deletedReviews: deleted.length, reviewStates: states.length, addedReviews: addedReviews(shop.id).length, castReplies: castReplies.length, addedCasts: added.length, profileRequests: profileRequests.length, shiftWishes: shiftWishes.length, castWishes: castWishes.length, blogPublished: blog.filter((p) => p.status === "published").length, news: news.length, intlGuests: intl.guests ? 1 : 0, intlLangSupport: intl.langSupport ? 1 : 0 },
  };
}
function downloadPublishExport(shop) {
  const data = buildPublishExport(shop);
  downloadText("fuzox-publish-" + shop.id + ".json", JSON.stringify(data, null, 2), "application/json");
  return data;
}

/* ---------- v32: 権限（3段階）・文字サイズ・セッション ---------- */
/* ロールごとに到達できる画面。オーナーは全画面。スタッフは日々の運用、
   リーダーはスタッフ分＋販促・分析・台帳系、という割り当て。 */
const ROLE_LABELS = { staff: "スタッフ", leader: "リーダー", owner: "オーナー" };
const ROLE_VIEWS = {
  staff: ["top", "bookhome", "ledger", "newbooking", "driver", "shifts", "diary", "reviews", "support", "report"],
  leader: ["top", "bookhome", "ledger", "newbooking", "driver", "shifts", "diary", "reviews", "support", "report",
    "casts", "customers", "performance", "analytics", "prices", "coupons", "events", "pr", "mail", "inquiry", "blog", "news", "ai"],
  owner: null, /* null = 全画面 */
};
function canView(key) {
  const allow = ROLE_VIEWS[state.role] || null;
  return allow === null || allow.includes(key);
}
/* セッションは {shop, role} のJSON。旧形式（店舗IDの文字列だけ）はオーナー権限として読み替える */
function parseSession(raw) {
  if (!raw) return null;
  try {
    const j = JSON.parse(raw);
    if (j && typeof j === "object" && j.shop) return { shopId: j.shop, role: ROLE_LABELS[j.role] ? j.role : "owner" };
  } catch { /* 旧形式として扱う */ }
  return { shopId: raw, role: "owner" };
}
/* 文字サイズ（標準／大／特大）：端末側に保存し、html のクラスで全画面に効かせる */
const FONT_SIZES = [["normal", "標準"], ["large", "大"], ["xlarge", "特大"]];
function fontSizeKey() { const v = loadJSON(LS_FONT, "normal"); return FONT_SIZES.some(([k]) => k === v) ? v : "normal"; }
function applyFontSize() {
  const key = fontSizeKey();
  const de = document.documentElement;
  if (de && de.classList) { de.classList.toggle("fs-large", key === "large"); de.classList.toggle("fs-xlarge", key === "xlarge"); }
}
function fontSwitchHTML() {
  const cur = fontSizeKey();
  return `<div class="font-switch"><span class="font-switch-lbl">文字サイズ</span><span class="font-switch-btns">${FONT_SIZES.map(([k, l]) => `<button type="button" data-font="${k}" class="${cur === k ? "active" : ""}">${l}</button>`).join("")}</span></div>`;
}
function wireFontSwitch(scope) {
  scope.querySelectorAll("[data-font]").forEach((b) => b.addEventListener("click", () => { saveJSON(LS_FONT, b.dataset.font); applyFontSize(); renderApp(); }));
}
/* 狭幅（スマホ）判定。テスト環境など matchMedia が無い場合は PC 扱い */
function isNarrow() {
  if (typeof window === "undefined") return false;
  if (window.matchMedia) return window.matchMedia("(max-width: 760px)").matches;
  return (window.innerWidth || 1025) <= 760;
}

/* ---------- ログイン ---------- */
function renderLogin(error = "") {
  if (document.body) document.body.classList.remove("drawer-lock");
  const options = [...state.shops]
    .sort((a, b) => (FEATURED.indexOf(a.id) === -1 ? 99 : FEATURED.indexOf(a.id)) - (FEATURED.indexOf(b.id) === -1 ? 99 : FEATURED.indexOf(b.id)))
    .map((s) => `<option value="${esc(s.id)}">${esc(ja(s.name, s.id))}</option>`).join("");
  root.innerHTML = `<div class="login-wrap"><form class="login-card" id="login-form">
    <span class="login-badge">店舗管理画面（店舗側）</span>
    <h1>FUZOX 店舗ログイン</h1>
    <p class="login-sub">各店舗の運営者向けの管理画面（店舗側）です。ここでログインした店舗のデータだけが表示・編集でき、他の店舗のデータは見られません。一般のお客様はご利用いただけません。</p>
    <div class="field"><label for="login-shop">店舗</label><select id="login-shop">${options}</select></div>
    <div class="field"><label for="login-role">権限（あなたの役職）</label><select id="login-role">
      <option value="staff">スタッフ（日々の運用だけ）</option>
      <option value="leader">リーダー（販促・分析もOK）</option>
      <option value="owner" selected>オーナー（全部OK）</option>
    </select>
    <p class="hint">権限によって、見えるメニューと使える機能が変わります。</p></div>
    <div class="field"><label for="login-pass">パスワード</label><input id="login-pass" type="password" autocomplete="current-password" placeholder="パスワードを入力">
    <p class="hint">※ デモ用ログインのため、任意のパスワードでログインできます。</p></div>
    ${error ? `<p class="notice">${esc(error)}</p>` : ""}
    <button class="btn" type="submit" style="width:100%">ログイン</button>
    <p class="login-note">この管理画面は公開サイトとは別に用意された店舗向けツールです。編集内容はこのブラウザ内にのみ保存され、公開サイトのデータは変更されません。別の店舗を管理する場合は、ログアウトしてからその店舗でログインし直してください。FUZOX運営側の担当者は、運営側専用の管理画面（運営コンソール）を別途ご利用ください。</p>
  </form></div>`;
  document.getElementById("login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const pass = document.getElementById("login-pass").value.trim();
    if (!pass) { renderLogin("パスワードを入力してください。"); return; }
    const shopId = document.getElementById("login-shop").value;
    const roleEl = document.getElementById("login-role");
    const role = roleEl && ROLE_LABELS[roleEl.value] ? roleEl.value : "owner";
    sessionStorage.setItem(SS_SESSION, JSON.stringify({ shop: shopId, role }));
    state.shopId = shopId;
    state.role = role;
    state.view = "top";
    try {
      const pending = JSON.parse(sessionStorage.getItem(SS_DEEPLINK) || "null");
      sessionStorage.removeItem(SS_DEEPLINK);
      if (pending && pending.link) {
        const castShop = pending.link.cast ? (([...state.casts, ...loadJSON(LS_CASTADD, [])].find((x) => x.id === pending.link.cast) || {}).shopId || null) : null;
        if (!castShop || castShop === shopId) applyDeepLink(pending.link);
      }
    } catch { /* 保留リンクなし */ }
    renderApp();
  });
}

/* ---------- 共通レイアウト（v31: ドロワー＋アコーディオン） ----------
   項目名は v28 のまま。並びは実利用頻度順（予約・出勤・日記・口コミを上位、設定は末尾）。 */
const NAV = [
  { sec: null, items: [["top", "管理画面TOP"]] },
  { sec: "予約管理", items: [
    ["ledger", "受付台帳"], ["newbooking", "新規受付"], ["bookhome", "予約ホーム"], ["customers", "顧客台帳"], ["performance", "成績"], ["driver", "ドライバー"],
  ] },
  { sec: "キャスト", items: [
    ["shifts", "出勤情報"], ["diary", "写メ日記"], ["reviews", "口コミ"], ["casts", "キャスト情報"],
  ] },
  { sec: "アクセス", items: [["analytics", "アクセス統計"]] },
  { sec: "お店情報", items: [
    ["shopinfo", "お店情報"], ["news", "お知らせ"], ["blog", "店舗ブログ"], ["prices", "料金表"], ["coupons", "クーポン"], ["events", "イベント"], ["pr", "PR投稿"], ["mail", "メール配信"],
  ] },
  { sec: "サポート", items: [
    ["report", "違反通報"], ["support", "運営への相談"], ["inquiry", "サポート問い合わせ"], ["ai", "AI予約・自動返信"],
  ] },
  { sec: "設定", items: [
    ["feeset", "予約・料金設定"], ["api", "API連携設定"],
  ] },
];
const VIEW_TITLES = {};
NAV.forEach((g) => g.items.forEach(([k, l]) => { VIEW_TITLES[k] = l; }));
/* v32: 現在のロールで見えるメニューだけに絞った NAV（空グループは落とす） */
function visibleNav() {
  return NAV.map((g) => ({ sec: g.sec, items: g.items.filter(([k]) => canView(k)) })).filter((g) => g.items.length);
}
/* アコーディオンの開閉状態（再描画をまたいで保持）。初回は狭幅なら現在地のセクションのみ、広幅なら全開。 */
let openSecs = null;
function ensureOpenSecs() {
  const nav = visibleNav();
  const curSec = (nav.find((g) => g.sec && g.items.some(([k]) => k === state.view)) || {}).sec;
  if (!openSecs) {
    const narrow = typeof window !== "undefined" && !!window.innerWidth && window.innerWidth <= 760;
    const firstSec = (nav.find((g) => g.sec) || {}).sec;
    openSecs = narrow ? new Set([curSec || firstSec].filter(Boolean)) : new Set(nav.filter((g) => g.sec).map((g) => g.sec));
  }
  if (curSec) openSecs.add(curSec);
}
function setDrawer(open) {
  const shell = document.querySelector(".admin-shell");
  if (shell) shell.classList.toggle("drawer-open", open);
  if (document.body) document.body.classList.toggle("drawer-lock", open);
}
function renderApp() {
  if (document.body) document.body.classList.remove("drawer-lock");
  if (state.driverTimer) { clearInterval(state.driverTimer); state.driverTimer = null; }
  const cur = currentShop();
  if (!cur) { root.innerHTML = `<p class="admin-boot">店舗データが読み込めませんでした。</p>`; return; }
  const shop = cur.base;
  ensureOpenSecs();
  const navBtn = ([key, label]) => `<button data-view="${key}" class="${state.view === key ? "active" : ""}">${label}</button>`;
  const navHTML = visibleNav().map((g) => {
    if (!g.sec) return `<div class="nav-group plain">${g.items.map(navBtn).join("")}</div>`;
    const open = openSecs.has(g.sec);
    const hasActive = g.items.some(([k]) => k === state.view);
    return `<div class="nav-group ${open ? "open" : ""}${hasActive ? " has-active" : ""}">
      <button type="button" class="nav-sec-btn" data-sec="${esc(g.sec)}" aria-expanded="${open}"><span>${esc(g.sec)}</span><span class="nav-caret" aria-hidden="true"></span></button>
      <div class="nav-items">${g.items.map(navBtn).join("")}</div>
    </div>`;
  }).join("");
  root.innerHTML = `<div class="admin-shell">
    <div class="drawer-backdrop" id="drawer-backdrop"></div>
    <aside class="sidebar" id="admin-sidebar">
      <div class="brand"><strong>FUZOX</strong><span>店舗管理画面（店舗側） / Shop Admin</span><button type="button" class="drawer-close" id="drawer-close" aria-label="メニューを閉じる">×</button></div>
      <div class="side-shop"><div class="side-shop-name">${esc(cur.name)}</div><div class="side-shop-meta">${esc(ja(shop.genre, ""))} ／ ${esc(ja(shop.area, ""))}</div><div class="side-role">権限：<span class="role-badge">${esc(ROLE_LABELS[state.role] || "オーナー")}</span></div></div>
      <nav>${navHTML}</nav>
      <div class="side-foot">
        ${fontSwitchHTML()}
        <p class="side-note">ログイン中の店舗専用の表示です（店舗の変更はログアウト後に再ログイン）。編集内容はこのブラウザ（localStorage）に保存され、公開データ（JSON）は変更されません。権限によるメニューの切り分けは画面表示上の疑似制御です。</p>
        <a href="../" style="color:inherit">← 一般サイトを見る</a><br><br>
        <button class="btn ghost" id="logout-btn">ログアウト</button>
      </div>
    </aside>
    <div class="main-col">
      <header class="m-bar">
        <button type="button" class="m-menu-btn" id="drawer-open" aria-label="メニューを開く">☰</button>
        <span class="m-brand">FUZOX</span>
        <span class="m-shop">${esc(cur.name)}</span>
        <span class="m-view">${esc(VIEW_TITLES[state.view] || "")}</span>
      </header>
      <header class="topbar">
        <span class="shop-name">${esc(cur.name)}</span>
        <span class="badge gray">${esc(shop.id)}</span>
        <span class="badge">権限：${esc(ROLE_LABELS[state.role] || "オーナー")}</span>
        <span class="spacer"></span>
        <span class="topbar-view">${esc(VIEW_TITLES[state.view] || "")}</span>
      </header>
      <main class="content" id="admin-content"></main>
    </div>
  </div>`;
  root.querySelectorAll("nav button[data-view]").forEach((b) => b.addEventListener("click", () => { state.view = b.dataset.view; setDrawer(false); renderApp(); }));
  root.querySelectorAll(".nav-sec-btn").forEach((b) => b.addEventListener("click", () => {
    const sec = b.dataset.sec;
    if (openSecs.has(sec)) openSecs.delete(sec); else openSecs.add(sec);
    const grp = b.closest(".nav-group");
    if (grp) { grp.classList.toggle("open", openSecs.has(sec)); b.setAttribute("aria-expanded", String(openSecs.has(sec))); }
  }));
  const openBtn = document.getElementById("drawer-open");
  if (openBtn) openBtn.addEventListener("click", () => setDrawer(true));
  const closeBtn = document.getElementById("drawer-close");
  if (closeBtn) closeBtn.addEventListener("click", () => setDrawer(false));
  const backdrop = document.getElementById("drawer-backdrop");
  if (backdrop) backdrop.addEventListener("click", () => setDrawer(false));
  document.getElementById("logout-btn").addEventListener("click", () => {
    sessionStorage.removeItem(SS_SESSION);
    state.shopId = null;
    state.role = "owner";
    state.driverJob = null;
    renderLogin();
  });
  wireFontSwitch(root);
  const content = document.getElementById("admin-content");
  content.classList.toggle("wide", ["shifts", "analytics", "ledger", "casts", "driver"].includes(state.view));
  const VIEWS = {
    top: viewTop, analytics: viewAnalytics, shifts: viewShifts, casts: viewCastInfo, diary: viewDiary, reviews: viewReviews,
    bookhome: viewBookHome, ledger: viewLedger, customers: viewCustomers, performance: viewPerformance, newbooking: viewNewBooking, driver: viewDriver,
    shopinfo: viewShopInfo, news: viewNews, blog: viewBlog, prices: viewPrices, coupons: viewCoupons, events: viewEvents, pr: viewPr, mail: viewMail,
    report: viewReport, support: viewSupport, inquiry: viewInquiry, ai: viewAi, feeset: viewSettings, api: viewApi,
  };
  if (VIEWS[state.view] && !canView(state.view)) {
    content.innerHTML = `<h2>${esc(VIEW_TITLES[state.view] || "")}</h2><div class="panel"><p class="empty">この画面は「${esc(ROLE_LABELS[state.role] || "")}」権限では使えません。<br>必要な場合は、権限のある方に操作してもらうか、ログアウトして権限を選び直してください。</p></div>`;
    return;
  }
  (VIEWS[state.view] || viewTop)(content, cur);
}

/* ---------- 管理画面TOP（v28） ----------
   要対応・運営からのお知らせ・本日のサマリー・ショートカットを1画面に集約する。 */
const OPS_NOTICES = [
  { date: "2026/12/24", title: "年末年始の掲載・出勤情報の更新について", body: "年末年始は予約が集中します。出勤情報と料金表の更新はお早めにお願いします。", important: true },
  { date: "2026/12/23", title: "店舗管理画面が新しくなりました", body: "出勤情報・予約管理・お店情報のメニュー構成を再編しました。既存の編集内容はそのまま引き継がれています。", important: false },
  { date: "2026/12/22", title: "口コミの返信のお願い", body: "口コミへの返信は、お客様の安心感につながります。未返信の口コミがないか、口コミ画面でご確認ください。", important: false },
];
function viewTop(el, cur) {
  const shop = cur.base;
  const casts = allCasts(shop.id);
  const working = casts.filter((c) => isWorkingToday(c));
  const nowAvail = casts.filter((c) => { const s = effectiveShift(c, new Date()); return s && s.status === "available"; });
  const bookings = mergedBookings(shop.id);
  const todayKey = dateKeyOf(new Date());
  const todayBookings = bookings.filter((b) => b.date === todayKey);
  const { days } = analyticsSeries(shop, shopCasts(shop.id));
  const todaySample = days[days.length - 1];
  const diary = shopDiary(shop.id);
  const rev = shopReviews(shop.id);
  const reports = loadReports().filter((r) => r.shopId === shop.id);
  const pendingReports = reports.filter((r) => r.status !== "対応済み").length;
  const { thread } = threadOf(shop.id);
  const lastMsg = thread.messages[thread.messages.length - 1];
  const ownerWaiting = lastMsg && lastMsg.from === "owner";
  const todos = [];
  if (pendingReports) todos.push({ label: "運営の確認待ちの通報が " + pendingReports + " 件あります", view: "report" });
  if (ownerWaiting) todos.push({ label: "運営から相談への返信が届いています", view: "support" });
  /* v39: 承認待ち口コミ・データ不足も要対応に出す */
  const pendingReviews = pendingReviewCount(shop.id);
  if (pendingReviews) todos.push({ label: "承認待ちの口コミが " + pendingReviews + " 件あります（口コミで承認／却下してください）", view: "reviews" });
  if (!working.length) todos.push({ label: "本日の出勤が未登録です（出勤情報で登録してください）", view: "shifts" });
  const noPhoto = casts.filter((c) => ((c.media && c.media.photos) || []).length === 0 && !c.photoData);
  if (noPhoto.length) todos.push({ label: "写真が登録されていないキャストが " + noPhoto.length + " 名います", view: "casts" });
  const workingNoPhoto = working.filter((c) => ((c.media && c.media.photos) || []).length === 0 && !c.photoData);
  if (workingNoPhoto.length) todos.push({ label: "本日出勤なのに写真がないキャストが " + workingNoPhoto.length + " 名います", view: "casts" });
  const noPattern = casts.filter((c) => castPatternMissing(c));
  if (noPattern.length) todos.push({ label: "基本パターン（曜日別シフト）が未設定のキャストが " + noPattern.length + " 名います", view: "shifts" });
  const noInfo = casts.filter((c) => castInfoMissing(c));
  if (noInfo.length) todos.push({ label: "タグ・紹介キャプションが未設定のキャストが " + noInfo.length + " 名います", view: "casts" });
  const tiles = [
    ["shifts", "出勤情報", "出勤の登録・並び順"],
    ["newbooking", "新規受付", "電話受付などを登録"],
    ["ledger", "受付台帳", "本日の予約を確認"],
    ["diary", "写メ日記", "投稿の管理"],
    ["reviews", "口コミ", "投稿の確認"],
    ["coupons", "クーポン", "キャンペーン作成"],
    ["mail", "メール配信", "会員向けお知らせ"],
    ["analytics", "アクセス統計", "PV・売上の確認"],
  ];
  /* v32: スマホ専用「今日やること」タイルホーム（CSSで狭幅のみ表示。大きなタイルで1タップ遷移） */
  const drvActive = driverJobsAll(shop.id).filter((j) => ["departed", "moving", "near"].includes(driverStateOf(j.key).status)).length;
  const spTiles = [
    ["shifts", "出", "#1e9e62", "出勤情報", "本日 " + working.length + "名が出勤"],
    ["ledger", "台", "#171221", "受付台帳", "今日の予約 " + todayBookings.length + "件"],
    ["newbooking", "＋", "#d6336c", "新規受付", "電話予約などを登録"],
    ["driver", "車", "#2563eb", "ドライバー", drvActive ? "進行中 " + drvActive + "件" : "送迎の様子を見る"],
    ["diary", "記", "#7c3aed", "写メ日記", "投稿 " + diary.all.length + "件"],
    ["reviews", "星", "#b8860b", "口コミ", "口コミ " + (rev.count || rev.items.length) + "件"],
    ["support", "相", "#0e7c86", "運営への相談", ownerWaiting ? "返信が届いています！" : "困ったらここから相談"],
    ["performance", "績", "#4c4356", "成績", "売上・件数を見る"],
  ].filter(([v]) => canView(v));
  const spHome = `<div class="sp-home">
    <div class="sp-home-head"><strong>今日やること</strong><span>${esc(dateLabelJP(new Date()))}</span></div>
    <div class="sp-tiles">${spTiles.map(([v, ic, col, l, sub]) => `<button type="button" class="sp-tile" data-goto="${v}"><span class="sp-ic" style="background:${col}">${ic}</span><span class="sp-tx"><strong>${l}</strong><span>${esc(sub)}</span></span><span class="sp-arrow">›</span></button>`).join("")}</div>
  </div>`;
  const searchPanel = `<div class="panel cast-search-panel">
    <h3 style="margin-top:0">キャスト検索</h3>
    <p class="hint" style="margin:0 0 8px">名前（またはID）で検索すると、そのキャストの出勤・予約・口コミ・キャスト情報へそのまま移動できます。</p>
    <input id="top-search" type="search" value="${esc(state.topSearch || "")}" placeholder="キャスト名・IDで検索" style="width:100%;padding:10px 12px;border:1px solid var(--adm-line);border-radius:8px">
    <div id="top-search-results"></div>
  </div>`;
  el.innerHTML = `<h2>管理画面TOP</h2>
  ${spHome}
  ${searchPanel}
  ${OPS_NOTICES.filter((n) => n.important).map((n) => `<div class="alert-box"><strong>重要なお知らせ</strong> ${esc(n.date)}：${esc(n.title)}<br><span>${esc(n.body)}</span></div>`).join("")}
  <div class="top-grid">
    <div>
      <div class="panel">
        <h3 style="margin-top:0">運営からのお知らせ</h3>
        ${OPS_NOTICES.map((n) => `<div class="notice-item"><span class="notice-date">${esc(n.date)}</span><strong>${esc(n.title)}</strong><p>${esc(n.body)}</p></div>`).join("")}
      </div>
      <div class="panel">
        <h3 style="margin-top:0">本日の状況</h3>
        <div class="stat-grid">
          <div class="stat-card"><div class="num">${working.length}<span class="unit">名</span></div><div class="lbl">本日の出勤</div></div>
          <div class="stat-card"><div class="num">${nowAvail.length}<span class="unit">名</span></div><div class="lbl">今すぐ案内可</div></div>
          <div class="stat-card"><div class="num">${todayBookings.length}<span class="unit">件</span></div><div class="lbl">本日の予約（登録分）</div></div>
          <div class="stat-card"><div class="num">${yen(todaySample.sales)}</div><div class="lbl">本日の売上 <span class="badge gray">サンプル</span></div></div>
          <div class="stat-card"><div class="num">${todaySample.pv.toLocaleString("ja-JP")}</div><div class="lbl">本日の店舗ページPV <span class="badge gray">サンプル</span></div></div>
          <div class="stat-card"><div class="num">${diary.all.length}<span class="unit">件</span></div><div class="lbl">写メ日記 投稿数</div></div>
          <div class="stat-card"><div class="num">${rev.count || rev.items.length}<span class="unit">件</span></div><div class="lbl">口コミ（平均 ★ ${rev.rating ? Number(rev.rating).toFixed(1) : "—"}）</div></div>
          <div class="stat-card"><div class="num">${casts.length}<span class="unit">名</span></div><div class="lbl">登録キャスト</div></div>
        </div>
        <p class="hint">売上・PVは実測データがないためサンプル表示です。詳しくは「アクセス統計」をご覧ください。</p>
      </div>
      <div class="panel">
        <h3 style="margin-top:0">本日の出勤（${esc(dateLabelJP(new Date()))}）</h3>
        ${working.length ? `<div class="thumb-row">${working.slice(0, 12).map((c) => `<div class="thumb">${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : `<span class="thumb-none">写真なし</span>`}<span>${esc(ja(c.name, c.id))}</span></div>`).join("")}</div>${working.length > 12 ? `<p class="hint">ほか ${working.length - 12} 名</p>` : ""}` : `<p class="empty">本日の出勤は登録されていません。</p>`}
      </div>
    </div>
    <div>
      <div class="panel todo-panel">
        <h3 style="margin-top:0">要対応</h3>
        ${todos.length ? todos.map((t) => `<button type="button" class="todo-item" data-goto="${t.view}">${esc(t.label)}<span>→</span></button>`).join("") : `<p class="empty">対応が必要な項目はありません。</p>`}
      </div>
      <div class="panel shortcut-panel">
        <h3 style="margin-top:0">ショートカット</h3>
        <div class="tile-grid">
          ${tiles.map(([v, l, d]) => `<button type="button" class="tile" data-goto="${v}"><strong>${l}</strong><span>${d}</span></button>`).join("")}
        </div>
      </div>
      <div class="panel">
        <h3 style="margin-top:0">本日の予約（${todayBookings.length}件）</h3>
        ${todayBookings.length ? todayBookings.slice().sort((a, b) => String(a.time).localeCompare(String(b.time))).slice(0, 6).map((b) => { const c = casts.find((x) => x.id === b.castId); return `<div class="book-row"><span class="book-time">${esc(b.time || "—")}</span><span>${esc(c ? ja(c.name, c.id) : b.castId)}</span><span class="badge gray">${esc(b.source)}</span></div>`; }).join("") : `<p class="empty">本日の予約はまだ登録されていません。</p>`}
      </div>
    </div>
  </div>`;
  el.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => { state.view = b.dataset.goto; renderApp(); }));
  /* v39: キャスト横断検索 */
  const searchInput = document.getElementById("top-search");
  const searchResults = document.getElementById("top-search-results");
  const renderSearchResults = () => {
    if (!searchResults) return;
    const q = (state.topSearch || "").trim().toLowerCase();
    if (!q) { searchResults.innerHTML = ""; return; }
    const hits = casts.filter((c) => ja(c.name, c.id).toLowerCase().includes(q) || c.id.toLowerCase().includes(q)).slice(0, 12);
    searchResults.innerHTML = hits.length ? hits.map((c) => `<div class="search-hit">
      ${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : `<span class="search-nophoto">写真なし</span>`}
      <span class="search-name"><strong>${esc(ja(c.name, c.id))}</strong><span class="hint">${esc(c.id)}</span></span>
      <span class="search-jumps">
        <button type="button" class="btn sub small" data-jump="shifts" data-cast="${esc(c.id)}">出勤</button>
        <button type="button" class="btn sub small" data-jump="ledger" data-cast="${esc(c.id)}">予約</button>
        <button type="button" class="btn sub small" data-jump="reviews" data-cast="${esc(c.id)}">口コミ</button>
        <button type="button" class="btn sub small" data-jump="casts" data-cast="${esc(c.id)}">情報</button>
      </span>
    </div>`).join("") : `<p class="empty">該当するキャストがいません。</p>`;
    searchResults.querySelectorAll("[data-jump]").forEach((b) => b.addEventListener("click", () => jumpToCast(b.dataset.cast, b.dataset.jump)));
  };
  if (searchInput) {
    searchInput.addEventListener("input", (e) => { state.topSearch = e.target.value; renderSearchResults(); });
    renderSearchResults();
  }
}

/* v39: 指定キャストの各画面へフォーカスして遷移する（検索・ディープリンク共通） */
function jumpToCast(castId, view) {
  const c = [...state.casts, ...loadJSON(LS_CASTADD, [])].find((x) => x.id === castId);
  state.focusCast = castId;
  if (view === "ledger") { state.ledgerCast = castId; state.tab.ledger = "list"; }
  if (view === "reviews") { state.reviewCast = castId; state.reviewQuery = ""; }
  if (view === "shifts" && c) { state.shiftQuery = ja(c.name, c.id); state.shiftBase = new Date(); }
  state.view = view;
  renderApp();
}

/* v39: 一般サイトの管理ショートカット（/admin/?cast=ID&view=ledger 等）を受ける */
function applyDeepLink(dl) {
  if (!dl || typeof dl !== "object") return;
  const view = String(dl.view || "");
  if (dl.cast) {
    state.focusCast = String(dl.cast);
    if (view === "ledger") { state.ledgerCast = String(dl.cast); state.tab.ledger = "list"; }
    if (view === "reviews") { state.reviewCast = String(dl.cast); state.reviewQuery = ""; }
    if (view === "shifts") {
      const c = [...state.casts, ...loadJSON(LS_CASTADD, [])].find((x) => x.id === dl.cast);
      if (c) state.shiftQuery = ja(c.name, c.id);
      state.shiftBase = new Date();
    }
  }
  if (view && canView(view) && VIEW_TITLES[view]) state.view = view;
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
/* ---------- キャスト情報（v28：タブ化） ---------- */
function viewCastInfo(el, cur) {
  const tab = tabOf("casts", "list");
  el.innerHTML = `<h2>キャスト情報</h2>
  ${tabsHTML("casts", [["list", "掲載一覧"], ["hidden", "非掲載一覧"], ["add", "キャスト追加"], ["picks", "おすすめ設定"], ["op", "OP管理"], ["limited", "会員限定"]], tab)}
  <div id="cast-body"></div>`;
  wireTabs(el, renderApp);
  const body = document.getElementById("cast-body");
  if (tab === "hidden") castsList(body, cur, "hidden");
  else if (tab === "add") viewCastAdd(body, cur);
  else if (tab === "picks") viewPicks(body, cur);
  else if (tab === "op") viewCastOp(body, cur);
  else if (tab === "limited") viewCastLimited(body, cur);
  else castsList(body, cur, "list");
}
function viewCastAdd(el, cur) {
  const shop = cur.base;
  const added = addedCasts(shop.id);
  const editing = state.castEdit ? added.find((c) => c.id === state.castEdit) : null;
  const v = (key, fallback = "") => (editing ? (editing[key] ?? fallback) : fallback);
  const size = editing ? (editing.size || {}) : {};
  el.innerHTML = `<form class="panel" id="castadd-form">
    <h3 style="margin-top:0">${editing ? "キャストを編集（管理画面で追加したキャスト）" : "キャスト追加"}</h3>
    <p class="notice">ここで追加したキャストは<strong>この管理画面内では即時に</strong>、キャスト一覧・出勤グリッド・新規受付の選択肢へ反映されます。所属店舗はログイン中の店舗（${esc(ja(shop.name, shop.id))}）で固定です。<strong>公開サイトへの掲載は、「公開反映用エクスポート」のJSONを公開データへ適用した時点</strong>で行われます。</p>
    <div class="form-grid">
      <div class="field"><label>名前</label><input name="name" required placeholder="キャスト名" value="${esc(editing ? ja(editing.name, "") : "")}"></div>
      <div class="field"><label>フリガナ</label><input name="kana" placeholder="例：さくら" value="${esc(v("kana"))}"></div>
      <div class="field"><label>年齢</label><input name="age" type="number" min="18" max="99" placeholder="例：24" value="${esc(v("age"))}"></div>
      <div class="field"><label>身長（cm）</label><input name="height" type="number" min="100" max="220" placeholder="例：158" value="${esc(size.height ?? "")}"></div>
      <div class="field"><label>バスト（cm）</label><input name="bust" type="number" min="50" max="200" placeholder="例：88" value="${esc(size.bust ?? "")}"></div>
      <div class="field"><label>カップ</label><input name="cup" placeholder="例：F" value="${esc(size.cup ?? "")}"></div>
      <div class="field"><label>ウエスト（cm）</label><input name="waist" type="number" min="30" max="200" placeholder="例：57" value="${esc(size.waist ?? "")}"></div>
      <div class="field"><label>ヒップ（cm）</label><input name="hip" type="number" min="30" max="200" placeholder="例：86" value="${esc(size.hip ?? "")}"></div>
      <div class="field wide"><label>タグ（カンマ区切り）</label><input name="tags" placeholder="例：明るい, 人懐っこい" value="${esc(editing ? (editing.tags || []).join(", ") : "")}"></div>
      <div class="field wide"><label>紹介文</label><textarea name="profile" placeholder="自己紹介など">${esc(editing ? ja(editing.profile, "") : "")}</textarea></div>
      <div class="field wide"><label>写真（端末から選択）</label>
        <input type="file" id="castadd-photo" accept="image/*">
        <div class="photo-preview">${editing && editing.photoData ? `<img src="${esc(editing.photoData)}" alt="">` : `<span class="hint">未選択</span>`}</div>
        ${editing && editing.photoData ? `<label class="hint"><input type="checkbox" id="castadd-photodel"> 写真を削除する</label>` : ""}
        <p class="hint">写真は自動で縮小され、このブラウザ内に保存されます。公開データへは画像ファイルとして別途配置が必要です（エクスポートにその旨が記録されます）。</p>
      </div>
    </div>
    <button class="btn" type="submit">${editing ? "更新する" : "追加する"}</button>
    ${editing ? `<button class="btn sub" type="button" id="castadd-cancel">編集をやめる</button>` : ""}
    <span class="saved-flash" id="castadd-flash"></span>
  </form>
  <div class="panel"><h3 style="margin-top:0">管理画面で追加したキャスト（${added.length}名）</h3>
  ${added.length ? added.map((c) => `<div class="book-row"><span class="cast-cell">${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : ""}<span><strong>${esc(ja(c.name, c.id))}</strong>（${esc(c.id)}）</span></span><span><button class="btn sub small" data-editadd="${esc(c.id)}">編集</button> <button class="btn sub small" data-deladd="${esc(c.id)}">削除</button></span></div>`).join("") : `<p class="empty">管理画面で追加したキャストはいません。</p>`}
  <p class="hint">掲載を止めたい場合は「掲載一覧」タブの「非掲載にする」でも切り替えられます（削除とは別に記録が残ります）。</p>
  </div>`;
  const photoInput = document.getElementById("castadd-photo");
  if (photoInput) photoInput.addEventListener("change", () => {
    fileToDataURL(photoInput, 480, (dataUrl) => {
      const prev = el.querySelector(".photo-preview");
      if (prev) prev.innerHTML = dataUrl ? `<img src="${dataUrl}" alt="">` : `<span class="hint">読み込めませんでした</span>`;
    });
  });
  const cancel = document.getElementById("castadd-cancel");
  if (cancel) cancel.addEventListener("click", () => { state.castEdit = null; renderApp(); });
  document.getElementById("castadd-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    const name = String(fd.get("name") || "").trim();
    if (!name) return;
    const numOr = (key) => { const n = Number(fd.get(key)); return Number.isFinite(n) && n > 0 ? n : undefined; };
    const sizeObj = {};
    [["height", numOr("height")], ["bust", numOr("bust")], ["waist", numOr("waist")], ["hip", numOr("hip")]].forEach(([k, n]) => { if (n !== undefined) sizeObj[k] = n; });
    const cup = String(fd.get("cup") || "").trim();
    if (cup) sizeObj.cup = cup;
    const tags = String(fd.get("tags") || "").split(/[,、]/).map((s) => s.trim()).filter(Boolean);
    const finish = (photoData) => {
      const all = loadJSON(LS_CASTADD, []);
      if (editing) {
        const idx = all.findIndex((c) => c.id === editing.id);
        if (idx >= 0) {
          all[idx] = { ...all[idx], name: { ja: name }, kana: String(fd.get("kana") || "").trim(), age: numOr("age") ?? null, size: sizeObj, tags, profile: { ja: String(fd.get("profile") || "") }, photoData: photoData !== undefined ? photoData : all[idx].photoData };
        }
        state.castEdit = null;
      } else {
        all.push({
          id: uid("ADM"), shopId: shop.id, adminAdded: true,
          name: { ja: name }, kana: String(fd.get("kana") || "").trim(), age: numOr("age") ?? null,
          size: sizeObj, tags,
          profile: { ja: String(fd.get("profile") || "") },
          photoData: photoData || "",
          rating: null, reviewCount: 0, isNew: true,
          media: { photos: [], posts: [] }, prices: {},
          schedule: { weekly: {} },
        });
      }
      saveJSON(LS_CASTADD, all);
      renderApp();
    };
    const photoDel = document.getElementById("castadd-photodel");
    if (photoDel && photoDel.checked) { finish(""); return; }
    if (photoInput && photoInput.files && photoInput.files[0]) fileToDataURL(photoInput, 480, finish);
    else finish(undefined);
  });
  el.querySelectorAll("[data-editadd]").forEach((b) => b.addEventListener("click", () => { state.castEdit = b.dataset.editadd; renderApp(); }));
  el.querySelectorAll("[data-deladd]").forEach((b) => b.addEventListener("click", () => {
    if (state.castEdit === b.dataset.deladd) state.castEdit = null;
    saveJSON(LS_CASTADD, loadJSON(LS_CASTADD, []).filter((c) => c.id !== b.dataset.deladd));
    renderApp();
  }));
}
function viewPicks(el, cur) {
  const shop = cur.base;
  const casts = orderedCasts(shop.id, allCasts(shop.id));
  const picks = (loadJSON(LS_PICKS, {})[shop.id] || []).slice(0, 10);
  el.innerHTML = `<div class="panel">
    <h3 style="margin-top:0">おすすめ設定（最大10枠）</h3>
    <p class="hint" style="margin:0 0 12px">店舗がおすすめしたいキャストを番号付きの枠で設定します。設定はこのブラウザ内に保存され、公開ページの「おすすめ」表示の元データとして使われます（公開データ自体は変更されません）。</p>
    <div class="pick-grid">
    ${Array.from({ length: 10 }, (_, i) => {
      const cid = picks[i] || "";
      const c = casts.find((x) => x.id === cid);
      return `<div class="pick-slot"><div class="pick-num">${i + 1}</div>
        ${c && castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : `<div class="pick-none">未設定</div>`}
        <select data-pick="${i}">
          <option value="">（未設定）</option>
          ${casts.map((x) => `<option value="${esc(x.id)}" ${x.id === cid ? "selected" : ""}>${esc(ja(x.name, x.id))}</option>`).join("")}
        </select></div>`;
    }).join("")}
    </div>
    <span class="saved-flash" id="pick-flash"></span>
  </div>`;
  el.querySelectorAll("[data-pick]").forEach((sel) => sel.addEventListener("change", () => {
    const all = loadJSON(LS_PICKS, {});
    const arr = (all[shop.id] || []).slice(0, 10);
    while (arr.length < 10) arr.push("");
    arr[Number(sel.dataset.pick)] = sel.value;
    all[shop.id] = arr;
    saveJSON(LS_PICKS, all);
    renderApp();
  }));
}
function viewCastOp(el, cur) {
  const shop = cur.base;
  const casts = orderedCasts(shop.id, allCasts(shop.id));
  const ops = loadJSON(LS_CASTOP, {});
  const FLAGS = [["recommend", "おすすめ対象"], ["nowOk", "今すぐ案内可"], ["diaryOk", "日記投稿可"]];
  el.innerHTML = `<div class="panel">
    <h3 style="margin-top:0">OP管理（キャスト別の推奨フラグ）</h3>
    <p class="hint" style="margin:0 0 10px">キャストごとの推奨設定です。店舗内での推奨・案内可否の管理に使います（このブラウザ内に保存）。</p>
    <div class="table-scroll"><table class="list"><thead><tr><th>キャスト</th>${FLAGS.map(([, l]) => `<th>${l}</th>`).join("")}</tr></thead><tbody>
    ${casts.map((c) => { const o = ops[c.id] || {}; return `<tr>
      <td><span class="cast-cell">${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : ""}<span><strong>${esc(ja(c.name, c.id))}</strong><br><span style="color:var(--adm-muted);font-size:12px">${esc(c.id)}</span></span></span></td>
      ${FLAGS.map(([k]) => `<td><label class="switch"><input type="checkbox" data-op="${esc(c.id)}" data-flag="${k}" ${o[k] ? "checked" : ""}><span class="track"></span></label></td>`).join("")}
    </tr>`; }).join("")}
    </tbody></table></div>
  </div>`;
  el.querySelectorAll("[data-op]").forEach((input) => input.addEventListener("change", () => {
    const all = loadJSON(LS_CASTOP, {});
    all[input.dataset.op] = { ...(all[input.dataset.op] || {}), [input.dataset.flag]: input.checked };
    saveJSON(LS_CASTOP, all);
  }));
}

/* v57: 会員限定コンテンツのキャスト別参加設定。
   参加するかどうかはキャスト本人の意向で決めるもので、店が一律にONには
   できない。本人の希望を確認したうえで、1人ずつ切り替える運用とする。 */
function viewCastLimited(el, cur) {
  const shop = cur.base;
  const casts = orderedCasts(shop.id, allCasts(shop.id));
  const enabled = limitedShopEnabled(shop);
  el.innerHTML = `<div class="panel">
    <h3 style="margin-top:0">会員限定コンテンツ（キャスト別の参加設定）</h3>
    <p class="notice" style="margin:0 0 10px"><strong>参加はキャスト本人の意向で決まります。</strong>本人が嫌がる場合は必ずOFFのままにしてください。<strong>店が一律にONにすることはできません</strong>（本人の希望を確認してから、1人ずつ切り替えてください）。</p>
    <p class="hint" style="margin:0 0 10px">店舗マスタースイッチは現在 <strong>${enabled ? "ON" : "OFF"}</strong> です（「設定 ＞ 予約・料金設定 ＞ 会員限定コンテンツ」で変更）。スイッチがOFFの間は、ここで参加ONにしても公開側には表示されません。この設定はこのブラウザ内（localStorage）に保存され、<strong>公開サイトへの反映は「公開反映用エクスポート」のJSONを公開データへ適用した時点</strong>で行われます。</p>
    <div class="table-scroll"><table class="list"><thead><tr><th>キャスト</th><th>本人希望（本人用ページ）</th><th>本人の参加</th></tr></thead><tbody>
    ${casts.map((c) => { const w = cpLimitedWish(c.id); return `<tr>
      <td><span class="cast-cell">${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : ""}<span><strong>${esc(ja(c.name, c.id))}</strong><br><span style="color:var(--adm-muted);font-size:12px">${esc(c.id)}</span></span></span></td>
      <td>${w ? `${w.want ? "参加したい" : "<strong>参加しない</strong>"}<br><span style="color:var(--adm-muted);font-size:12px">${esc((w.at || "").slice(0, 10))}</span>` : "<span style=\"color:var(--adm-muted)\">未回答</span>"}</td>
      <td><label class="switch"><input type="checkbox" data-limited="${esc(c.id)}" ${limitedCastOptIn(c) ? "checked" : ""}><span class="track"></span></label></td>
    </tr>`; }).join("")}
    </tbody></table></div>
  </div>`;
  el.querySelectorAll("[data-limited]").forEach((input) => input.addEventListener("change", () => {
    setLimitedCastOptIn(shop.id, input.dataset.limited, input.checked);
  }));
}

/* v62: 本人用ページ（cast-post）からのプロフィール変更申請パネル（変更前／変更後） */
function profileRequestsPanel(shopId) {
  const reqs = cpProfileRequests(shopId);
  if (!reqs.length) return "";
  const nameById = new Map(allCasts(shopId).map((c) => [c.id, ja(c.name, c.id)]));
  return `<div class="panel" style="margin-bottom:12px">
    <h3 style="margin-top:0">本人からの変更申請（プロフィール）</h3>
    <p class="hint" style="margin:0 0 10px">本人用ページからの申請です（このブラウザ内の疑似連携）。公開データへの反映は「公開反映用エクスポート」のJSONを適用した時点で行われます。</p>
    ${reqs.map((r) => `<div style="border-top:1px solid var(--adm-line);padding:10px 0">
      <strong>${esc(nameById.get(r.castId) || r.author || r.castId)}</strong> <span style="color:var(--adm-muted);font-size:12px">${esc(r.castId)} ・ ${esc((r.at || "").slice(0, 16).replace("T", " "))}</span>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:6px">
        <div><span class="badge">変更前</span><p style="white-space:pre-wrap;margin:6px 0"><strong>${esc(r.before?.catch || "（なし）")}</strong></p><p style="white-space:pre-wrap;margin:0">${esc(r.before?.intro || "（なし）")}</p></div>
        <div><span class="badge ok">変更後（申請）</span><p style="white-space:pre-wrap;margin:6px 0"><strong>${esc(r.catch || "（なし）")}</strong></p><p style="white-space:pre-wrap;margin:0">${esc(r.intro || "（なし）")}</p></div>
      </div>
    </div>`).join("")}
  </div>`;
}

function castsList(el, cur, mode) {
  const shopId = cur.base.id;
  const all = orderedCasts(shopId, allCasts(shopId));
  const listed = all.filter((c) => !castHidden(c));
  const hidden = all.filter((c) => castHidden(c));
  const casts = mode === "hidden" ? hidden : listed;
  const overrides = loadJSON(LS_CAST, {});
  const focusCast = state.focusCast ? all.find((c) => c.id === state.focusCast) : null;
  el.innerHTML = `${mode === "hidden" ? "" : profileRequestsPanel(shopId)}<div class="panel">
  ${focusCast ? `<p class="focus-banner">「${esc(ja(focusCast.name, focusCast.id))}」を表示しています（検索・一般サイトからの移動）。</p>` : ""}
  <p class="hint" style="margin:0 0 10px">掲載中 ${listed.length} 名 ／ 非掲載 ${hidden.length} 名。「本日出勤」の切替とシフトメモ、掲載状態は<strong>このブラウザ内（localStorage）にのみ</strong>保存され、公開サイトのデータは変更されません。</p>
  <div class="table-scroll"><table class="list"><thead><tr><th>キャスト</th><th>年齢</th><th>評価</th><th>本日のシフト</th><th>本日出勤</th><th>シフトメモ</th><th>掲載</th></tr></thead>
  <tbody>${casts.map((c) => { const ov = overrides[c.id] || {}; return `<tr${state.focusCast === c.id ? ' class="focus-row"' : ""}>
    <td><span class="cast-cell">${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : ""}<span><strong>${esc(ja(c.name, c.id))}</strong><br><span style="color:var(--adm-muted);font-size:12px">${esc(c.id)}${c.adminAdded ? " ／ 管理画面で追加" : ""}</span></span></span></td>
    <td>${c.age ?? "—"}</td>
    <td>★ ${c.rating ?? "—"}（${c.reviewCount ?? 0}）</td>
    <td>${esc(castShiftToday(c) || "—")}</td>
    <td><label class="switch"><input type="checkbox" data-today="${esc(c.id)}" ${isWorkingToday(c) ? "checked" : ""}><span class="track"></span></label></td>
    <td><input data-memo="${esc(c.id)}" value="${esc(ov.memo || "")}" placeholder="メモ" style="width:130px;padding:6px 8px;border:1px solid var(--adm-line);border-radius:6px"></td>
    <td><button class="btn sub small" data-hide="${esc(c.id)}">${mode === "hidden" ? "掲載に戻す" : "非掲載にする"}</button>${c.adminAdded ? ` <button class="btn sub small" data-editcast="${esc(c.id)}">編集</button>` : ""}</td>
  </tr>`; }).join("")}</tbody></table></div>
  ${casts.length ? "" : `<p class="empty">${mode === "hidden" ? "非掲載のキャストはいません。" : "掲載中のキャストがいません。"}</p>`}</div>`;
  el.querySelectorAll("[data-today]").forEach((input) => input.addEventListener("change", () => {
    const allOv = loadJSON(LS_CAST, {});
    allOv[input.dataset.today] = { ...(allOv[input.dataset.today] || {}), today: input.checked };
    saveJSON(LS_CAST, allOv);
  }));
  el.querySelectorAll("[data-memo]").forEach((input) => input.addEventListener("change", () => {
    const allOv = loadJSON(LS_CAST, {});
    allOv[input.dataset.memo] = { ...(allOv[input.dataset.memo] || {}), memo: input.value.trim() };
    saveJSON(LS_CAST, allOv);
  }));
  el.querySelectorAll("[data-hide]").forEach((b) => b.addEventListener("click", () => {
    setCastOv(b.dataset.hide, { hidden: mode !== "hidden" });
    renderApp();
  }));
  el.querySelectorAll("[data-editcast]").forEach((b) => b.addEventListener("click", () => {
    state.castEdit = b.dataset.editcast;
    state.tab.casts = "add";
    renderApp();
  }));
}

/* ---------- 写メ日記 ---------- */
function viewDiary(el, cur) {
  const casts = allCasts(cur.base.id);
  const diary = shopDiary(cur.base.id);
  /* v60: entries the cast members posted themselves from the cast-post
     page (same browser only, pseudo-linkage). */
  const castPosts = loadJSON(LS_CASTPOST, []).filter((d) => d.shopId === cur.base.id);
  el.innerHTML = `<h2>写メ日記</h2>
  <form class="panel" id="diary-form">
    <h3 style="margin-top:0">新規投稿（管理画面内のみ・未公開）</h3>
    <div class="form-grid">
      <div class="field"><label>投稿キャスト</label><select name="castId">${casts.map((c) => `<option value="${esc(c.id)}">${esc(ja(c.name, c.id))}</option>`).join("")}</select></div>
      <div class="field"><label>写真ファイル名（任意）</label><input name="photo" placeholder="例：D-001.jpg（assets/diary 内の既存ファイル）"></div>
      <div class="field wide"><label>タイトル</label><input name="title" required placeholder="タイトルを入力"></div>
      <div class="field wide"><label>本文</label><textarea name="body" required placeholder="本文を入力"></textarea></div>
      <div class="field wide"><label>投稿の支援（スタッフ代行・音声入力）</label>
        <div class="st-row">
          <button class="btn sub small" type="button" id="diary-voice">本文を音声で書く</button>
          <button class="btn sub small" type="button" id="diary-voice-title">タイトルを音声で書く</button>
          <button class="btn sub small" type="button" id="diary-draft">下書き補助（テンプレート挿入）</button>
          <span class="hint" id="diary-voice-note"></span>
        </div>
        <p class="hint">音声入力はブラウザの音声認識（Web Speech API）で話した内容を本文・タイトルに書き起こします。長い話でも自動で区切りながら書き起こします。下書き補助は定型の骨組みを本文に挿入します。どちらも<strong>自動投稿はされません</strong>。内容を確認・編集してから「投稿する」を押してください（スタッフが代行入力した場合も、本人の確認を取ってから投稿してください）。</p>
      </div>
    </div>
    <button class="btn" type="submit">投稿する</button><span class="saved-flash" id="diary-saved"></span>
    <p class="hint" style="color:var(--adm-muted);font-size:12px">投稿はこのブラウザ内（localStorage）に保存され、下の一覧に表示されます。公開サイトの日記には反映されません。</p>
  </form>
  <div class="panel"><h3 style="margin-top:0">キャスト本人用の投稿ページ</h3>
    <p class="hint" style="margin:0 0 8px">本人がスマホから音声入力で写メ日記を投稿できる専用ページです（疑似ログイン式・未公開）。本人にこのURLを渡してください。本人が<strong>このブラウザ</strong>で投稿した分は、下の一覧に「本人投稿」として表示されます（同一ブラウザ内の疑似連携）。公開サイトへの反映は従来どおりエクスポート経由の手作業適用が前提です。</p>
    <a class="btn sub small" href="../cast-post/" target="_blank" rel="noopener">本人用投稿ページを開く</a>
  </div>
  <div class="panel"><h3 style="margin-top:0">日記一覧（全 ${diary.all.length + castPosts.length} 件）</h3>
  <div class="st-row" style="margin-bottom:8px"><button class="btn sub small" type="button" id="diary-del">チェックした管理画面投稿を削除</button><span class="hint">公開データの日記は削除できません。管理画面から投稿した分のみ削除できます。</span></div>
  ${castPosts.map((d) => `<div class="review-item">
      <span class="badge">${d.status === "posted" ? "本人投稿（未公開）" : "本人投稿・下書き"}</span> <strong>${esc(d.title || "")}</strong>
      <div class="meta">${esc(d.author || "")} ・ ${esc(d.date || "")}</div>
      ${d.photo ? `<img src="${esc(d.photo)}" alt="" style="max-width:180px;border-radius:8px;margin-top:6px">` : ""}
      <p style="margin:6px 0 0">${esc(String(d.body || "").slice(0, 160))}${String(d.body || "").length > 160 ? "…" : ""}</p>
    </div>`).join("")}
  ${diary.all.length ? diary.all.slice(0, 50).map((d) => `<div class="review-item">
      ${d.adminPosted ? `<label style="margin-right:6px"><input type="checkbox" data-diarydel="${esc(d.id)}"></label><span class="badge">管理画面から投稿（未公開）</span> ` : ""}<strong>${esc(d.title || "")}</strong>
      <div class="meta">${esc(d.author || "")} ・ ${esc(d.date || "")}</div>
      <p style="margin:6px 0 0">${esc(String(d.body || "").slice(0, 160))}${String(d.body || "").length > 160 ? "…" : ""}</p>
    </div>`).join("") : (castPosts.length ? "" : `<p class="empty">日記はまだありません。</p>`)}
  </div>`;
  document.getElementById("diary-del").addEventListener("click", () => {
    const ids = [...el.querySelectorAll("[data-diarydel]:checked")].map((x) => x.dataset.diarydel);
    if (!ids.length) return;
    saveJSON(LS_DIARY, loadJSON(LS_DIARY, []).filter((p) => !ids.includes(p.id)));
    renderApp();
  });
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
  /* v57→v59: 音声入力（Web Speech API）。話した内容を本文・タイトルへ流し込む
     だけの投稿支援で、自動投稿はしない。非対応ブラウザでは無効化して明示する。
     v59: 長い話でも continuous+interim で自動区切り、リトライ付き。 */
  const voiceBtn = document.getElementById("diary-voice");
  const voiceTitleBtn = document.getElementById("diary-voice-title");
  const voiceNote = document.getElementById("diary-voice-note");
  const bodyField = el.querySelector('textarea[name="body"]');
  const titleField = el.querySelector('input[name="title"]');
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    voiceBtn.disabled = true;
    voiceTitleBtn.disabled = true;
    voiceNote.textContent = "このブラウザは音声入力（Web Speech API）に未対応のため、音声入力は使えません。";
  } else {
    let recog = null;
    let stoppedByUser = false;
    const appendTo = (target, text) => {
      if (!text) return;
      target.value = target.value ? String(target.value).replace(/\s*$/, "") + "\n" + text : text;
    };
    const startRecog = (target, label) => {
      stoppedByUser = false;
      const make = () => {
        const r = new SR();
        r.lang = "ja-JP";
        r.interimResults = true;
        r.continuous = true;
        let interim = "";
        r.addEventListener("result", (ev) => {
          let finalText = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const res = ev.results[i];
            if (res.isFinal) finalText += res[0] && res[0].transcript;
            else interim += res[0] && res[0].transcript;
          }
          interim = "";
          if (finalText) appendTo(target, finalText);
        });
        r.addEventListener("error", (ev) => {
          if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
            voiceNote.textContent = "マイクを使えるようにしてください（ブラウザの許可）。";
            stoppedByUser = true;
          }
        });
        r.addEventListener("end", () => {
          if (!stoppedByUser) {
            try { r.start(); } catch { /* 一度きりの起動失敗 */ }
          }
        });
        return r;
      };
      recog = make();
      voiceBtn.textContent = label + "（停止）";
      voiceNote.textContent = "聞き取り中です。話し終わったら「停止」を押してください。";
      try { recog.start(); } catch { recog = null; voiceBtn.textContent = label; }
    };
    const stopRecog = () => {
      if (!recog) return;
      stoppedByUser = true;
      try { recog.stop(); } catch { /* 既に停止 */ }
      recog = null;
      voiceBtn.textContent = "本文を音声で書く";
      voiceTitleBtn.textContent = "タイトルを音声で書く";
      if (voiceNote.textContent.startsWith("聞き取り中")) voiceNote.textContent = "書き起こしました。内容を確認・編集してから投稿してください。";
    };
    voiceBtn.addEventListener("click", () => { recog ? stopRecog() : startRecog(bodyField, "本文を音声で書く…"); });
    voiceTitleBtn.addEventListener("click", () => { recog ? stopRecog() : startRecog(titleField, "タイトルを音声で書く…"); });
  }
  /* v57: 下書き補助。既存日記の文体に沿った定型の骨組みを本文へ挿入する
     だけの支援で、自動投稿はしない。 */
  document.getElementById("diary-draft").addEventListener("click", () => {
    const sel = el.querySelector('select[name="castId"]');
    const cast = casts.find((c) => c.id === sel.value);
    const name = cast ? ja(cast.name, "") : "";
    const tpl = `こんにちは、${name}です♡\n今日も元気に出勤しています！\n来てくれたお兄さん、ありがとうございました♡\n（ここに今日の出来事や感想を書いてください）\n次回の出勤で会えるのを楽しみにしています♡`;
    bodyField.value = bodyField.value ? bodyField.value.replace(/\s*$/, "") + "\n\n" + tpl : tpl;
    bodyField.focus();
  });
}

/* ---------- 口コミ（v39：削除・返信・承認フローの本格管理） ----------
   状態は 承認待ち（pending）／承認済み（approved）／却下（rejected）。
   公開対象になるのは「承認済み」だけ。既存の掲載分は承認済みとして扱い、
   手動登録した口コミは承認待ちで入る。削除は記録（日時・理由・対象の控え）を残す。
   返信・承認・却下・削除はすべてこのブラウザ内に保存され、管理画面内では即時反映。
   公開サイトへの反映は「公開反映用エクスポート」のJSONを公開データへ適用した時点で行われる。 */
const REVIEW_STATUS = { pending: ["承認待ち", "warn"], approved: ["承認済み", "ok"], rejected: ["却下", "ng"] };
function viewReviews(el, cur) {
  const shop = cur.base;
  const casts = allCasts(shop.id);
  const canModerate = state.role !== "staff";
  const q = state.reviewQuery || "";
  const cf = state.reviewCast || "";
  const tab = tabOf("reviews", "all");
  const all = managedReviews(shop.id);
  const counts = { all: all.length, pending: all.filter((r) => r.status === "pending").length, approved: all.filter((r) => r.status === "approved").length, rejected: all.filter((r) => r.status === "rejected").length, replied: all.filter((r) => r.reply).length };
  const castNameOf = (r) => r.castName || (casts.find((c) => c.id === r.castId) ? ja(casts.find((c) => c.id === r.castId).name, "") : "");
  let items = all;
  if (tab === "pending" || tab === "approved" || tab === "rejected") items = items.filter((r) => r.status === tab);
  if (tab === "replied") items = items.filter((r) => r.reply);
  if (cf) items = items.filter((r) => r.castId === cf || castNameOf(r) === (casts.find((c) => c.id === cf) ? ja(casts.find((c) => c.id === cf).name, "") : cf));
  if (q) { const s = q.toLowerCase(); items = items.filter((r) => [r.title, r.body, r.reviewer, castNameOf(r)].some((v) => String(v || "").toLowerCase().includes(s))); }
  const approvedScores = all.filter((r) => r.status === "approved" && Number(r.score)).map((r) => Number(r.score));
  const avg = approvedScores.length ? (approvedScores.reduce((a, b) => a + b, 0) / approvedScores.length).toFixed(1) : "—";
  const adm = reviewAdmin(shop.id);
  const deletedList = Object.entries(adm.deleted).map(([key, d]) => ({ key, ...d }));
  const itemHTML = (r) => {
    const [stLabel, stClass] = REVIEW_STATUS[r.status] || REVIEW_STATUS.approved;
    return `<div class="review-item rev-managed" data-rev="${esc(r.key)}">
      <div class="rev-head">
        <span class="score">★ ${r.score ? Number(r.score).toFixed(1) : "—"}</span>
        <strong>${esc(r.title || "（タイトルなし）")}</strong>
        <span class="badge ${stClass}">${stLabel}</span>
        ${r.reply ? `<span class="badge ok">返信済み</span>` : ""}
        ${r.castReply ? `<span class="badge ok">本人返信</span>` : ""}
        ${r.added ? `<span class="badge gray">手動登録</span>` : ""}
      </div>
      <div class="meta">${esc(r.reviewer || "")}${r.reviewerAge ? "（" + esc(r.reviewerAge) + "）" : ""} ・ ${esc(r.date || "")}${r.usage ? " ・ " + esc(r.usage) : ""}${castNameOf(r) ? " ・ 対象：" + esc(castNameOf(r)) : ""}</div>
      <p style="margin:6px 0 0">${esc(r.body || "")}</p>
      ${r.reply ? `<div class="reply-box"><span class="badge">店舗からの返信</span><p>${esc(r.reply.text)}</p><span class="hint">${esc((r.reply.at || "").slice(0, 10))}</span></div>` : ""}
      ${r.castReply ? `<div class="reply-box"><span class="badge">本人返信（${esc(r.castReply.author || "")}）</span>${r.castReply.lang ? ` <span class="badge">${esc(CP_REPLY_LANG_LABEL[r.castReply.lang] || r.castReply.lang)}</span>` : ""}<p>${esc(r.castReply.text)}</p><span class="hint">${esc((r.castReply.at || "").slice(0, 10))} ・ 本人用ページから（同一ブラウザ内の疑似連携）</span></div>` : ""}
      <div class="rev-actions">
        <button type="button" class="btn sub small" data-reply="${esc(r.key)}">${r.reply ? "返信を編集" : "返信する"}</button>
        ${r.reply ? `<button type="button" class="btn sub small" data-replydel="${esc(r.key)}">返信を削除</button>` : ""}
        ${canModerate && r.status !== "approved" ? `<button type="button" class="btn small" data-approve="${esc(r.key)}">承認する</button>` : ""}
        ${canModerate && r.status !== "rejected" ? `<button type="button" class="btn sub small" data-reject="${esc(r.key)}">却下する</button>` : ""}
        ${canModerate ? `<button type="button" class="btn sub small danger" data-del="${esc(r.key)}">削除</button>` : ""}
      </div>
      <div class="rev-sub" data-sub="${esc(r.key)}"></div>
    </div>`;
  };
  el.innerHTML = `<h2>口コミ</h2>
  <p class="notice">公開対象になるのは<strong>「承認済み」</strong>の口コミだけです。返信・承認・却下・削除はこのブラウザ内に保存され、管理画面内では即時に反映されます。<strong>公開サイトへの反映は、「公開反映用エクスポート」（設定＞API連携設定、または下のボタン）で書き出したJSONを公開データへ適用した時点</strong>で行われます。${canModerate ? "" : "<br>※ 承認・却下・削除はリーダー以上の権限で行えます（返信はスタッフでも可能です）。"}</p>
  ${tabsHTML("reviews", [["all", "すべて（" + counts.all + "）"], ["pending", "承認待ち（" + counts.pending + "）"], ["approved", "承認済み（" + counts.approved + "）"], ["rejected", "却下（" + counts.rejected + "）"], ["replied", "返信済み（" + counts.replied + "）"]], tab)}
  <div class="panel">
    <div class="st-row" style="margin-bottom:10px">
      <strong>公開対象 ${counts.approved} 件</strong><span class="hint">承認済みの平均評価 ★ ${avg}</span>
      <span class="spacer"></span>
      <button type="button" class="btn sub small" id="rev-export">公開反映用エクスポート（JSON）</button>
      <span class="saved-flash" id="rev-export-flash"></span>
    </div>
    <div class="form-grid" style="margin-bottom:6px">
      <div class="field"><label>キーワードで絞り込み</label><input id="rev-q" value="${esc(q)}" placeholder="タイトル・本文・投稿者"></div>
      <div class="field"><label>キャストで絞り込み</label><select id="rev-cast">
        <option value="">全キャスト</option>
        ${casts.map((c) => `<option value="${esc(c.id)}" ${cf === c.id ? "selected" : ""}>${esc(ja(c.name, c.id))}</option>`).join("")}
      </select></div>
    </div>
    <p class="hint">絞り込み結果：${items.length} 件</p>
    ${items.length ? items.slice(0, 60).map(itemHTML).join("") : `<p class="empty">条件に合う口コミがありません。</p>`}
  </div>
  <form class="panel" id="revadd-form">
    <h3 style="margin-top:0">口コミの手動登録（承認待ちで入ります）</h3>
    <p class="hint" style="margin:0 0 10px">電話や店頭で受けた口コミを登録します。登録直後は「承認待ち」で、承認したものだけが公開対象になります。</p>
    <div class="form-grid">
      <div class="field"><label>投稿者名</label><input name="reviewer" required placeholder="例：常連のAさん"></div>
      <div class="field"><label>評価（1〜5）</label><input name="score" type="number" min="1" max="5" step="0.5" value="5" required></div>
      <div class="field"><label>対象キャスト</label><select name="castId"><option value="">（店舗全体）</option>${casts.map((c) => `<option value="${esc(c.id)}">${esc(ja(c.name, c.id))}</option>`).join("")}</select></div>
      <div class="field"><label>タイトル</label><input name="title" placeholder="タイトル"></div>
      <div class="field wide"><label>本文</label><textarea name="body" required placeholder="口コミ本文"></textarea></div>
    </div>
    <button class="btn" type="submit">承認待ちとして登録する</button>
  </form>
  ${deletedList.length ? `<div class="panel"><h3 style="margin-top:0">削除の記録（${deletedList.length}件）</h3>
    ${deletedList.map((d) => `<div class="book-row"><span>${esc((d.at || "").slice(0, 10))} ／ ${esc(d.snapshot?.title || "（タイトルなし）")}（${esc(d.snapshot?.reviewer || "")}）${d.reason ? " ／ 理由：" + esc(d.reason) : ""}</span><button type="button" class="btn sub small" data-undel="${esc(d.key)}">削除を取り消す</button></div>`).join("")}
  </div>` : ""}`;
  wireTabs(el, renderApp);
  document.getElementById("rev-export").addEventListener("click", () => {
    const data = downloadPublishExport(shop);
    const f = document.getElementById("rev-export-flash");
    if (f) f.textContent = "書き出しました（削除 " + data.counts.deletedReviews + " 件など）";
  });
  let t = null;
  document.getElementById("rev-q").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => { state.reviewQuery = e.target.value; renderApp(); const inp = document.getElementById("rev-q"); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } }, 350); });
  document.getElementById("rev-cast").addEventListener("change", (e) => { state.reviewCast = e.target.value; renderApp(); });
  document.getElementById("revadd-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const cast = casts.find((c) => c.id === fd.get("castId"));
    const now = new Date();
    const rec = {
      id: uid("ADR"), shopId: shop.id,
      reviewer: String(fd.get("reviewer") || "").trim(),
      score: Number(fd.get("score")) || 5,
      title: String(fd.get("title") || "").trim(),
      body: String(fd.get("body") || "").trim(),
      castId: cast ? cast.id : "", castName: cast ? ja(cast.name, "") : "",
      date: now.getFullYear() + "/" + String(now.getMonth() + 1).padStart(2, "0") + "/" + String(now.getDate()).padStart(2, "0"),
      addedAt: now.toISOString(),
    };
    if (!rec.reviewer || !rec.body) return;
    saveAddedReviews(shop.id, [rec, ...addedReviews(shop.id)]);
    state.tab.reviews = "pending";
    renderApp();
  });
  const sub = (key) => el.querySelector(`[data-sub="${CSS.escape(key)}"]`);
  el.querySelectorAll("[data-reply]").forEach((b) => b.addEventListener("click", () => {
    const entry = all.find((r) => r.key === b.dataset.reply);
    const box = sub(b.dataset.reply);
    if (!entry || !box) return;
    box.innerHTML = `<form class="reply-form" data-replyform="${esc(entry.key)}">
      <div class="field"><label>店舗からの返信</label><textarea name="text" required placeholder="ご来店ありがとうございました…">${esc(entry.reply ? entry.reply.text : "")}</textarea></div>
      <button class="btn small" type="submit">${entry.reply ? "返信を更新する" : "返信を投稿する"}</button>
      <button class="btn sub small" type="button" data-cancel>やめる</button>
    </form>`;
    box.querySelector("[data-cancel]").addEventListener("click", () => { box.innerHTML = ""; });
    box.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      const text = String(new FormData(e.target).get("text") || "").trim();
      if (!text) return;
      setReviewState(shop.id, entry.key, { reply: { text, at: new Date().toISOString() } });
      renderApp();
    });
  }));
  el.querySelectorAll("[data-replydel]").forEach((b) => b.addEventListener("click", () => {
    setReviewState(shop.id, b.dataset.replydel, { reply: null });
    renderApp();
  }));
  el.querySelectorAll("[data-approve]").forEach((b) => b.addEventListener("click", () => {
    setReviewState(shop.id, b.dataset.approve, { status: "approved" });
    renderApp();
  }));
  el.querySelectorAll("[data-reject]").forEach((b) => b.addEventListener("click", () => {
    setReviewState(shop.id, b.dataset.reject, { status: "rejected" });
    renderApp();
  }));
  el.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => {
    const entry = all.find((r) => r.key === b.dataset.del);
    const box = sub(b.dataset.del);
    if (!entry || !box) return;
    box.innerHTML = `<form class="reply-form danger-zone" data-delform="${esc(entry.key)}">
      <p class="notice" style="margin:0 0 8px">この口コミを削除しますか？削除の記録（日時・対象・理由）は残ります。公開サイトへの反映はエクスポート適用後です。</p>
      <div class="field"><label>削除理由（任意）</label><input name="reason" placeholder="例：不適切な表現のため"></div>
      <button class="btn small danger" type="submit">削除する</button>
      <button class="btn sub small" type="button" data-cancel>やめる</button>
    </form>`;
    box.querySelector("[data-cancel]").addEventListener("click", () => { box.innerHTML = ""; });
    box.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      const reason = String(new FormData(e.target).get("reason") || "").trim();
      deleteReview(shop.id, entry, reason);
      renderApp();
    });
  }));
  el.querySelectorAll("[data-undel]").forEach((b) => b.addEventListener("click", () => {
    const admNow = reviewAdmin(shop.id);
    delete admNow.deleted[b.dataset.undel];
    saveReviewAdmin(shop.id, admNow);
    renderApp();
  }));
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
/* ---------- 出勤情報（v28：タブ化） ---------- */
function viewShifts(el, cur) {
  const tab = tabOf("shifts", "register");
  el.innerHTML = `<h2>出勤情報</h2>
  ${tabsHTML("shifts", [["register", "出勤登録"], ["order", "並び順変更"], ["confirm", "出勤確認"], ["now", "今すぐ案内可"], ["wish", "本人希望"]], tab)}
  <div id="shift-body"></div>`;
  wireTabs(el, renderApp);
  const body = document.getElementById("shift-body");
  if (tab === "order") viewShiftOrder(body, cur);
  else if (tab === "confirm") viewShiftConfirm(body, cur);
  else if (tab === "now") viewNowAvailable(body, cur);
  else if (tab === "wish") viewShiftWishes(body, cur);
  else if (isNarrow()) shiftsRegisterSP(body, cur);
  else shiftsRegister(body, cur);
}
/* v62: 本人用ページ（cast-post）から届いた出勤希望の一覧（同一ブラウザ内の疑似連携） */
function viewShiftWishes(el, cur) {
  const shop = cur.base;
  const wishes = cpShiftWishes(shop.id);
  const nameById = new Map(allCasts(shop.id).map((c) => [c.id, ja(c.name, c.id)]));
  el.innerHTML = `<div class="panel">
    <h3 style="margin-top:0">本人希望（本人用ページから）</h3>
    <p class="hint" style="margin:0 0 10px">本人用ページで本人が出した出勤希望です（このブラウザ内の疑似連携）。希望はあくまで希望であり、出勤の確定は「出勤登録」で行ってください。</p>
    ${wishes.length ? `<div class="table-scroll"><table class="list"><thead><tr><th>日付</th><th>キャスト</th><th>希望</th><th>提出日時</th></tr></thead><tbody>
    ${wishes.map((w) => `<tr>
      <td>${esc(w.date || "")}</td>
      <td><strong>${esc(nameById.get(w.castId) || w.author || w.castId)}</strong><br><span style="color:var(--adm-muted);font-size:12px">${esc(w.castId)}</span></td>
      <td>${w.wish === "off" ? "休みたい" : "出勤したい"}</td>
      <td>${esc((w.at || "").slice(0, 16).replace("T", " "))}</td>
    </tr>`).join("")}
    </tbody></table></div>` : `<p class="hint">まだ希望は届いていません。</p>`}
  </div>`;
}
function viewShiftOrder(el, cur) {
  const shop = cur.base;
  const list = orderedCasts(shop.id, allCasts(shop.id));
  const rowHTML = (c, i) => `<div class="order-row">
    <span class="order-num">${i + 1}</span>
    ${castPhoto(c) ? `<img class="order-img" src="${esc(castPhoto(c))}" alt="">` : `<span class="order-img order-none">写真なし</span>`}
    <span class="order-name"><strong>${esc(ja(c.name, c.id))}</strong><br><span class="hint">${esc(c.id)}${castHidden(c) ? " ／ 非掲載" : ""}</span></span>
    <span class="order-btns">
      <button class="btn sub small" data-move="-1" data-id="${esc(c.id)}" ${i === 0 ? "disabled" : ""}>↑</button>
      <button class="btn sub small" data-move="1" data-id="${esc(c.id)}" ${i === list.length - 1 ? "disabled" : ""}>↓</button>
    </span>
  </div>`;
  el.innerHTML = `<div class="panel">
    <h3 style="margin-top:0">並び順変更</h3>
    <p class="hint" style="margin:0 0 10px">店舗ページや出勤一覧でキャストが並ぶ順序です。↑↓ボタンで並び替えると即時に保存されます（このブラウザ内）。一括設定も利用できます。</p>
    <div class="st-row" style="margin-bottom:12px">
      <button class="btn sub" id="ord-time">出勤時間順に並べる</button>
      <button class="btn sub" id="ord-name">名前順に並べる</button>
      <button class="btn sub" id="ord-rate">評価順に並べる</button>
      <button class="btn sub" id="ord-reset">並び順をリセット</button>
    </div>
    ${list.length ? list.map(rowHTML).join("") : `<p class="empty">キャストが登録されていません。</p>`}
  </div>`;
  el.querySelectorAll("[data-move]").forEach((b) => b.addEventListener("click", () => {
    const ids = list.map((c) => c.id);
    const idx = ids.indexOf(b.dataset.id);
    const to = idx + Number(b.dataset.move);
    if (idx < 0 || to < 0 || to >= ids.length) return;
    [ids[idx], ids[to]] = [ids[to], ids[idx]];
    const byId = new Map(list.map((c) => [c.id, c]));
    saveCastOrder(shop.id, ids.map((id) => byId.get(id)));
    renderApp();
  }));
  const applySort = (fn) => { saveCastOrder(shop.id, [...list].sort(fn)); renderApp(); };
  document.getElementById("ord-time").addEventListener("click", () => applySort((a, b) => {
    const sa = effectiveShift(a, new Date()), sb = effectiveShift(b, new Date());
    return String(sa ? sa.start : "99").localeCompare(String(sb ? sb.start : "99"));
  }));
  document.getElementById("ord-name").addEventListener("click", () => applySort((a, b) => ja(a.name, a.id).localeCompare(ja(b.name, b.id), "ja")));
  document.getElementById("ord-rate").addEventListener("click", () => applySort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0)));
  document.getElementById("ord-reset").addEventListener("click", () => {
    const all = loadJSON(LS_ORDER, {});
    delete all[shop.id];
    saveJSON(LS_ORDER, all);
    renderApp();
  });
}
function viewShiftConfirm(el, cur) {
  const shop = cur.base;
  const list = orderedCasts(shop.id, allCasts(shop.id));
  const base = state.shiftBase ? new Date(state.shiftBase) : (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; })();
  const days = Array.from({ length: 7 }, (_, i) => addDays(base, i));
  el.innerHTML = `<div class="panel">
    <h3 style="margin-top:0">出勤確認（読み取り専用）</h3>
    <div class="st-row" style="margin-bottom:10px">
      <button class="btn sub" id="cf-prev">← 前の週</button>
      <strong>${dateLabelJP(days[0])} 〜 ${dateLabelJP(days[6])}</strong>
      <button class="btn sub" id="cf-next">次の週 →</button>
      <button class="btn sub" id="cf-print">印刷用表示</button>
    </div>
    <div class="table-scroll"><table class="list confirm-table"><thead><tr><th>キャスト</th>${days.map((d) => `<th>${d.getMonth() + 1}/${d.getDate()}（${WEEKDAY_JA[d.getDay()]}）</th>`).join("")}</tr></thead><tbody>
    ${list.map((c) => `<tr><td><span class="cast-cell">${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : ""}<span><strong>${esc(ja(c.name, c.id))}</strong></span></span></td>${days.map((d) => { const s = effectiveShift(c, d); return `<td>${s ? esc(s.start) + "〜" + esc(s.end) + `<br><span class="badge ${s.status === "available" ? "ok" : "gray"}">${STATUS_LABELS[s.status] || s.status}</span>` : "—"}</td>`; }).join("")}</tr>`).join("")}
    </tbody></table></div>
    <p class="hint">編集は「出勤登録」タブで行ってください。この画面は確認専用です。</p>
  </div>`;
  const move = (n) => { state.shiftBase = dateKeyOf(addDays(base, n * 7)); renderApp(); };
  document.getElementById("cf-prev").addEventListener("click", () => move(-1));
  document.getElementById("cf-next").addEventListener("click", () => move(1));
  document.getElementById("cf-print").addEventListener("click", () => window.print());
}
function viewNowAvailable(el, cur) {
  const shop = cur.base;
  const today = new Date();
  const list = orderedCasts(shop.id, allCasts(shop.id)).filter((c) => effectiveShift(c, today));
  el.innerHTML = `<div class="panel">
    <h3 style="margin-top:0">今すぐ案内可（本日出勤キャストの状態）</h3>
    <p class="hint" style="margin:0 0 10px">本日出勤中のキャストの受付状態です。状態の変更は「出勤登録」タブのグリッドから行えます（この画面は確認用）。「受付中」のキャストが、今すぐ案内できるキャストとして店舗ページに表示されます。</p>
    ${list.length ? `<div class="now-grid">${list.map((c) => { const s = effectiveShift(c, today); return `<div class="now-card">
      ${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : `<div class="now-none">写真なし</div>`}
      <div class="now-body"><strong>${esc(ja(c.name, c.id))}</strong>
      <div class="now-time">${esc(s.start)}〜${esc(s.end)}</div>
      <span class="badge ${s.status === "available" ? "ok" : ""}">${STATUS_LABELS[s.status] || s.status}</span>
      ${s.availableFrom ? `<div class="hint">${esc(s.availableFrom)}〜 案内可</div>` : ""}
      </div></div>`; }).join("")}</div>` : `<p class="empty">本日の出勤登録がありません。</p>`}
  </div>`;
}

/* v32: スマホ専用の出勤登録（カード式・ステップ編集）。保存先・解決順はPCグリッドと同じ */
function shiftsRegisterSP(el, cur) {
  const shop = cur.base;
  const castsAll = allCasts(shop.id);
  if (!state.shiftBase) state.shiftBase = new Date();
  const hours = shopHours(shop);
  el.innerHTML = `<p class="notice">出勤の変更はボタンを押すだけです。<strong>押した時点で保存されます</strong>（このブラウザ内のみ）。まとめての設定はPC画面で行えます。</p>
  <div class="panel sp-shift-tools">
    <div class="sp-week-nav">
      <button type="button" class="btn sub" id="sp-wk-prev">← 前の週</button>
      <button type="button" class="btn" id="sp-wk-today">今日</button>
      <button type="button" class="btn sub" id="sp-wk-next">次の週 →</button>
    </div>
    <div class="sp-week-range" id="sp-wk-range"></div>
    <button type="button" class="btn sub" id="sp-wk-copy" style="width:100%;margin-top:8px">前週の出勤をこの週にコピー</button>
    <input id="sp-shift-q" type="search" value="${esc(state.shiftQuery)}" placeholder="名前で探す">
    <span class="saved-flash" id="sp-shift-flash"></span>
  </div>
  <div id="sp-shift-list"></div>
  <datalist id="shift-time-list">${timePresetList().map((t) => `<option value="${t}">`).join("")}</datalist>`;

  const flash = (msg) => { const f = document.getElementById("sp-shift-flash"); if (f) { f.textContent = msg; setTimeout(() => { f.textContent = ""; }, 2600); } };
  const dates = () => Array.from({ length: 7 }, (_, i) => addDays(state.shiftBase, i));
  const filtered = () => {
    const q = state.shiftQuery.trim().toLowerCase();
    return q ? castsAll.filter((c) => ja(c.name, c.id).toLowerCase().includes(q) || c.id.toLowerCase().includes(q)) : castsAll;
  };
  const timeOptions = (sel) => {
    const list = timePresetList();
    if (sel && !list.includes(sel)) list.unshift(sel);
    return list.map((t) => `<option value="${t}" ${t === sel ? "selected" : ""}>${t}</option>`).join("");
  };

  function renderCards() {
    const ds = dates();
    const list = filtered();
    const todayK = dateKeyOf(new Date());
    const rangeEl = document.getElementById("sp-wk-range");
    if (rangeEl) rangeEl.textContent = (ds[0].getMonth() + 1) + "/" + ds[0].getDate() + "（" + WEEKDAY_JA[ds[0].getDay()] + "）〜 " + (ds[6].getMonth() + 1) + "/" + ds[6].getDate() + "（" + WEEKDAY_JA[ds[6].getDay()] + "）の出勤";
    const wrap = document.getElementById("sp-shift-list");
    if (!wrap) return;
    wrap.innerHTML = list.length ? list.map((c) => {
      const todayShift = effectiveShift(c, new Date());
      const rows = ds.map((d) => {
        const key = dateKeyOf(d);
        const s = effectiveShift(c, d);
        const isToday = key === todayK;
        const editing = state.spShiftEdit === c.id + "|" + key;
        let row = `<div class="sp-day${isToday ? " is-today" : ""}">
          <span class="sp-day-d">${d.getMonth() + 1}/${d.getDate()}（${WEEKDAY_JA[d.getDay()]}）${isToday ? "・今日" : ""}${isToday && shiftOverride(c.id, key) ? ` <span class="badge demo">変更済み</span>` : ""}</span>
          ${s ? `<span class="sp-day-t">${esc(s.start)}〜${esc(s.end || "")}</span><span class="sbadge st-${esc(s.status)}">${esc(STATUS_LABELS[s.status] || s.status)}</span>`
              : `<span class="sp-day-off">お休み</span>`}
          <button type="button" class="btn ${s ? "sub" : ""} sp-edit-btn" data-edit="${esc(c.id)}|${key}">${s ? "変更" : "出勤にする"}</button>
        </div>`;
        if (editing) {
          row += `<div class="sp-editor">
            <label class="sp-big-toggle"><input type="checkbox" id="spe-work" ${s ? "checked" : ""}> <span>出勤する</span></label>
            <div class="sp-editor-fields">
              <label>開始<select id="spe-start">${timeOptions(s ? s.start : hours.open)}</select></label>
              <label>終了<select id="spe-end">${timeOptions(s ? s.end : hours.close)}</select></label>
              <label>状態<select id="spe-status">${Object.entries(STATUS_LABELS).map(([v, l]) => `<option value="${v}" ${s && s.status === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
            </div>
            <p class="hint">営業時間：${esc(hours.open)}〜${esc(hours.close)}（範囲外でも保存できます）</p>
            <div class="sp-editor-btns">
              <button type="button" class="btn" id="spe-save">保存する</button>
              <button type="button" class="btn sub" id="spe-reset">パターンに戻す</button>
              <button type="button" class="btn sub" id="spe-close">閉じる</button>
            </div>
          </div>`;
        }
        return row;
      }).join("");
      return `<div class="sp-cast-card">
        <div class="sp-cast-head">${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : `<span class="sp-cast-nophoto">写真なし</span>`}<span class="sp-cast-name">${esc(ja(c.name, c.id))}</span><span class="sp-cast-today">${todayShift ? "今日 " + esc(todayShift.start) + "〜" : "今日はお休み"}</span></div>
        ${rows}
      </div>`;
    }).join("") : `<p class="empty">条件に合うキャストがいません。</p>`;

    wrap.querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", () => {
      state.spShiftEdit = state.spShiftEdit === b.dataset.edit ? null : b.dataset.edit;
      renderCards();
    }));
    const saveBtn = document.getElementById("spe-save");
    if (saveBtn) {
      const [castId, key] = String(state.spShiftEdit || "").split("|");
      document.getElementById("spe-close").addEventListener("click", () => { state.spShiftEdit = null; renderCards(); });
      document.getElementById("spe-reset").addEventListener("click", () => { setShiftOverride(castId, key, null); state.spShiftEdit = null; flash("基本パターンに戻しました"); renderCards(); });
      saveBtn.addEventListener("click", () => {
        const work = document.getElementById("spe-work").checked;
        if (!work) setShiftOverride(castId, key, { off: true });
        else setShiftOverride(castId, key, { start: document.getElementById("spe-start").value, end: document.getElementById("spe-end").value, status: document.getElementById("spe-status").value });
        state.spShiftEdit = null;
        flash("保存しました");
        renderCards();
      });
    }
  }

  document.getElementById("sp-wk-prev").addEventListener("click", () => { state.shiftBase = addDays(state.shiftBase, -7); renderCards(); });
  document.getElementById("sp-wk-next").addEventListener("click", () => { state.shiftBase = addDays(state.shiftBase, 7); renderCards(); });
  document.getElementById("sp-wk-today").addEventListener("click", () => { state.shiftBase = new Date(); renderCards(); });
  document.getElementById("sp-wk-copy").addEventListener("click", () => {
    const n = copyPrevWeek(castsAll, state.shiftBase);
    flash("前週から " + n + " 件の出勤をコピーしました");
    renderCards();
  });
  document.getElementById("sp-shift-q").addEventListener("change", (e) => { state.shiftQuery = e.target.value; renderCards(); });
  renderCards();
}

function shiftsRegister(el, cur) {
  const shop = cur.base;
  const castsAll = allCasts(shop.id);
  if (!state.shiftBase) state.shiftBase = new Date();
  const hours = shopHours(shop);
  el.innerHTML = `  <p class="notice">週表示グリッドで出勤をまとめて確認・編集できます。セルを押すと、その日の出勤／休みと時間をその場で変更できます。基本パターンは公開データの曜日別シフトで、日付ごとに変更した内容は<strong>このブラウザ内（localStorage）にのみ</strong>上書き保存されます（公開サイトのデータは変更されません）。時間は深夜帯を 26:00 のような24時超表記で統一しています。</p>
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
      <span class="st-sep"></span>
      <button class="btn sub" id="wk-copy">前週をコピー</button>
      <button class="btn sub" id="bulk-pattern">基本パターンを表示週に適用</button>
      <span class="saved-flash" id="shift-flash"></span>
    </div>
    <p class="hint" style="margin:8px 0 0">「前週をコピー」「基本パターンを表示週に適用」は、キャストを選択していれば選択分だけ、未選択なら表示中の全キャストが対象です。今日の列で基本パターンから変更したセルは枠で目立つように表示されます。</p>
  </div>
  ${(() => { const missing = castsAll.filter((c) => castPatternMissing(c)); return missing.length ? `<div class="panel pattern-alert"><h3 style="margin-top:0">基本パターン未設定のキャスト（${missing.length}名）</h3><p class="hint" style="margin:0 0 6px">曜日別の基本パターンがないため、出勤は日付ごとの登録だけが頼りです。日付別に登録するか、基本パターンの登録を運営に依頼してください。</p><p style="margin:0">${missing.slice(0, 12).map((c) => esc(ja(c.name, c.id))).join("、")}${missing.length > 12 ? " ほか " + (missing.length - 12) + " 名" : ""}</p></div>` : ""; })()}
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
        if (!s) return `<td><button class="scell off${key === todayK && shiftOverride(c.id, key) ? " today-edit" : ""}" data-cast="${esc(c.id)}" data-date="${key}">休み${shiftOverride(c.id, key) ? `<span class="edot" title="基本パターンから変更済み"></span>` : ""}</button></td>`;
        const warn = shiftHoursWarning(s, shopHours(shop));
        return `<td><button class="scell work${key === todayK && s.edited ? " today-edit" : ""}" data-cast="${esc(c.id)}" data-date="${key}">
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
  const bulkTargets = () => {
    const ids = Object.keys(state.shiftSelected).filter((id) => state.shiftSelected[id]);
    return ids.length ? castsAll.filter((c) => ids.includes(c.id)) : filtered();
  };
  document.getElementById("wk-copy").addEventListener("click", () => {
    const targets = bulkTargets();
    if (!targets.length) { flash("対象キャストがいません"); return; }
    const n = copyPrevWeek(targets, state.shiftBase);
    flash(targets.length + "名の表示週へ前週をコピーしました（出勤 " + n + " 件）");
    renderGrid();
  });
  document.getElementById("bulk-pattern").addEventListener("click", () => {
    const targets = bulkTargets();
    if (!targets.length) { flash("対象キャストがいません"); return; }
    const n = applyOwnPattern(targets, state.shiftBase);
    flash(targets.length + "名の基本パターンを表示週に適用しました（出勤 " + n + " 件）");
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

/* ---------- 予約管理（v28） ---------- */
const BOOK_KINDS = ["優良", "普通", "要注意", "NG"];
const BOOK_ROUTES = ["電話", "サイト", "キャスト本人ページ", "来店", "紹介", "その他"];
function viewBookHome(el, cur) {
  const shop = cur.base;
  const casts = allCasts(shop.id);
  const bookings = mergedBookings(shop.id);
  const todayKey = dateKeyOf(new Date());
  const todayB = bookings.filter((b) => b.date === todayKey && b.status !== "キャンセル");
  const pending = bookings.filter((b) => b.status === "仮予約");
  const { days } = analyticsSeries(shop, shopCasts(shop.id));
  const todaySample = days[days.length - 1];
  const actions = [
    ["newbooking", "新規受付", "電話受付などを登録する"],
    ["ledger", "受付台帳", "フロント表示／内部表示／一覧"],
    ["customers", "顧客台帳", "お客様情報の管理"],
    ["performance", "成績", "日別・週別・月別の実績"],
  ];
  el.innerHTML = `<h2>予約管理ホーム</h2>
  <div class="stat-grid">
    <div class="stat-card"><div class="num">${todayB.length}<span class="unit">件</span></div><div class="lbl">本日の予約（登録分）</div></div>
    <div class="stat-card"><div class="num">${pending.length}<span class="unit">件</span></div><div class="lbl">仮予約（要確認）</div></div>
    <div class="stat-card"><div class="num">${casts.filter((c) => isWorkingToday(c)).length}<span class="unit">名</span></div><div class="lbl">本日の出勤</div></div>
    <div class="stat-card"><div class="num">${yen(todaySample.sales)}</div><div class="lbl">本日の売上 <span class="badge gray">サンプル</span></div></div>
  </div>
  <div class="big-actions">
    ${actions.map(([v, l, d]) => `<button type="button" class="big-action" data-goto="${v}"><strong>${l}</strong><span>${d}</span></button>`).join("")}
  </div>
  <div class="panel"><h3 style="margin-top:0">本日の予約（${esc(dateLabelJP(new Date()))}）</h3>
  ${todayB.length ? todayB.slice().sort((a, b) => String(a.time).localeCompare(String(b.time))).map((b) => { const c = casts.find((x) => x.id === b.castId); return `<div class="book-row"><span class="book-time">${esc(b.time || "—")}</span><span>${esc(c ? ja(c.name, c.id) : b.castId)}</span><span>${esc(b.customerName || "（お客様名未登録）")}</span><span class="badge ${b.status === "確定" ? "ok" : "gray"}">${esc(b.status)}</span><span class="badge gray">${esc(b.source)}</span></div>`; }).join("") : `<p class="empty">本日の予約はまだ登録されていません。「新規受付」から登録できます。</p>`}
  </div>`;
  el.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => { state.view = b.dataset.goto; renderApp(); }));
}
function viewLedger(el, cur) {
  const tab = tabOf("ledger", "front");
  const focusCast = state.ledgerCast ? allCasts(cur.base.id).find((c) => c.id === state.ledgerCast) : null;
  el.innerHTML = `<h2>受付台帳</h2>
  ${focusCast ? `<p class="focus-banner">「${esc(ja(focusCast.name, focusCast.id))}」の予約一覧を表示しています（一覧タブ）。<button type="button" class="btn sub small" id="ledger-cast-clear">絞り込みを解除</button></p>` : ""}
  ${tabsHTML("ledger", [["front", "フロント表示"], ["internal", "内部表示"], ["list", "一覧"]], tab)}
  <div id="ledger-body"></div>`;
  wireTabs(el, renderApp);
  const clearBtn = document.getElementById("ledger-cast-clear");
  if (clearBtn) clearBtn.addEventListener("click", () => { state.ledgerCast = ""; renderApp(); });
  const body = document.getElementById("ledger-body");
  if (tab === "internal") ledgerInternal(body, cur);
  else if (tab === "list") ledgerList(body, cur);
  else ledgerFront(body, cur);
}
function ledgerDays() {
  return Array.from({ length: 7 }, (_, i) => addDays(new Date(), i));
}
function ledgerDayBar(el, cur) {
  const days = ledgerDays();
  const sel = state.ledgerDate || dateKeyOf(new Date());
  el.innerHTML = `<div class="daybar">${days.map((d) => `<button type="button" data-day="${dateKeyOf(d)}" class="${dateKeyOf(d) === sel ? "active" : ""}">${d.getMonth() + 1}/${d.getDate()}（${WEEKDAY_JA[d.getDay()]}）</button>`).join("")}</div>`;
  el.querySelectorAll("[data-day]").forEach((b) => b.addEventListener("click", () => { state.ledgerDate = b.dataset.day; renderApp(); }));
}
function toMin(t) { const m = String(t || "").match(/(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }
function ledgerFront(el, cur) {
  const shop = cur.base;
  const dateKey = state.ledgerDate || dateKeyOf(new Date());
  const date = new Date(dateKey + "T00:00:00");
  const casts = orderedCasts(shop.id, allCasts(shop.id)).filter((c) => effectiveShift(c, date));
  const bookings = mergedBookings(shop.id).filter((b) => b.date === dateKey && b.status !== "キャンセル");
  const hours = shopHours(shop);
  const startMin = timeToMin(hours.open) ?? 600, endMin = timeToMin(hours.close) ?? 1560;
  const slots = [];
  for (let m = startMin; m < endMin; m += 30) slots.push(m);
  const fmt = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  el.innerHTML = `<div class="panel">
    <div id="ledger-days"></div>
    <p class="hint" style="margin:4px 0 10px">○＝受付可／予＝予約あり／―＝出勤時間外。サイト予約は60分として表示しています。</p>
    ${casts.length ? `<div class="table-scroll"><table class="list ledger-table"><thead><tr><th>キャスト</th>${slots.map((m) => `<th>${fmt(m)}</th>`).join("")}</tr></thead><tbody>
    ${casts.map((c) => {
      const s = effectiveShift(c, date);
      const sMin = toMin(s.start), eMin = toMin(s.end);
      return `<tr><td class="ledger-cast"><span class="cast-cell">${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : ""}<span><strong>${esc(ja(c.name, c.id))}</strong><br><span class="hint">${esc(s.start)}〜${esc(s.end)}</span></span></span></td>${slots.map((m) => {
        if (sMin === null || m < sMin || m >= eMin) return `<td class="slot off">―</td>`;
        const hit = bookings.some((b) => b.castId === c.id && toMin(b.time) !== null && m >= toMin(b.time) && m < toMin(b.time) + (Number(b.minutes) || 60));
        return hit ? `<td class="slot booked">予</td>` : `<td class="slot free">○</td>`;
      }).join("")}</tr>`;
    }).join("")}
    </tbody></table></div>` : `<p class="empty">この日の出勤登録がありません。</p>`}
  </div>`;
  ledgerDayBar(document.getElementById("ledger-days"), cur);
}
function ledgerInternal(el, cur) {
  const shop = cur.base;
  const dateKey = state.ledgerDate || dateKeyOf(new Date());
  const date = new Date(dateKey + "T00:00:00");
  const casts = orderedCasts(shop.id, allCasts(shop.id));
  const bookings = mergedBookings(shop.id).filter((b) => b.date === dateKey && b.status !== "キャンセル");
  const hours = shopHours(shop);
  const startMin = timeToMin(hours.open) ?? 600, endMin = timeToMin(hours.close) ?? 1560;
  const span = Math.max(60, endMin - startMin);
  el.innerHTML = `<div class="panel">
    <div id="ledger-days"></div>
    <p class="hint" style="margin:4px 0 10px">予約ブロックのタイムライン表示です。ブロックにマウスを乗せると詳細が表示されます。</p>
    ${casts.map((c) => {
      const mine = bookings.filter((b) => b.castId === c.id);
      const s = effectiveShift(c, date);
      return `<div class="tl-row">
        <div class="tl-cast">${castPhoto(c) ? `<img src="${esc(castPhoto(c))}" alt="">` : ""}<span><strong>${esc(ja(c.name, c.id))}</strong><br><span class="hint">${s ? esc(s.start) + "〜" + esc(s.end) : "出勤なし"}</span></span></div>
        <div class="tl-track">
          ${mine.map((b) => { const bm = toMin(b.time); if (bm === null) return ""; const left = Math.max(0, (bm - startMin) / span * 100); const w = Math.max(4, (Number(b.minutes) || 60) / span * 100); return `<div class="tl-block" style="left:${left}%;width:${w}%" title="${esc(b.time)}〜 ${esc(b.customerName || "")} ${yen(b.price)}（${esc(b.source)}）">${esc(b.time)} ${esc(b.customerName || "")}</div>`; }).join("")}
          ${mine.length ? "" : `<span class="tl-empty">予約なし</span>`}
        </div>
      </div>`;
    }).join("")}
  </div>`;
  ledgerDayBar(document.getElementById("ledger-days"), cur);
}
function ledgerList(el, cur) {
  const shop = cur.base;
  const casts = allCasts(shop.id);
  let bookings = mergedBookings(shop.id).slice().sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  if (state.ledgerCast) bookings = bookings.filter((b) => b.castId === state.ledgerCast);
  el.innerHTML = `<div class="panel">
    <p class="hint" style="margin:0 0 10px">サイト予約（このブラウザで予約された分）と、手動受付（新規受付で登録した分）を合わせた一覧です。手動受付分は状態変更・削除ができます。${state.ledgerCast ? "現在は1名のキャストで絞り込んでいます。" : ""}運営が受理した悪質ユーザーフラグがあるお客様には、名前の横に「⚠ 運営フラグ」バッジが付きます（運営コンソールと同一ブラウザ内の疑似連携です）。</p>
    ${bookings.length ? `<div class="table-scroll"><table class="list"><thead><tr><th>日時</th><th>キャスト</th><th>お客様</th><th>種別</th><th>経路</th><th>料金</th><th>状態</th><th>区分</th><th></th></tr></thead><tbody>
    ${bookings.map((b) => { const c = casts.find((x) => x.id === b.castId); return `<tr>
      <td>${esc(b.date)} ${esc(b.time || "")}</td>
      <td>${esc(c ? ja(c.name, c.id) : b.castId)}</td>
      <td>${esc(b.customerName || "—")}${userFlagBadge(b.customerName)}</td>
      <td>${esc(b.kind || "—")}</td>
      <td>${esc(b.route || "—")}</td>
      <td>${b.price ? yen(b.price) : "—"}</td>
      <td><span class="badge ${b.status === "確定" ? "ok" : "gray"}">${esc(b.status)}</span></td>
      <td>${esc(b.source)}</td>
      <td>${b.source === "手動受付" ? `<button class="btn sub small" data-bdel="${esc(b.id)}">削除</button>` : ""}</td>
    </tr>`; }).join("")}
    </tbody></table></div>` : `<p class="empty">予約はまだ登録されていません。</p>`}
  </div>`;
  el.querySelectorAll("[data-bdel]").forEach((b) => b.addEventListener("click", () => {
    saveJSON(LS_MBOOK, loadJSON(LS_MBOOK, []).filter((x) => x.id !== b.dataset.bdel));
    renderApp();
  }));
}
function customerKey(c) { return (c.phone || c.name || "").trim(); }
function allCustomers(shopId) {
  const map = new Map();
  loadJSON(LS_CUSTOMERS, []).filter((c) => c.shopId === shopId).forEach((c) => map.set(customerKey(c), { ...c }));
  manualBookings(shopId).forEach((b) => {
    const key = (b.phone || b.customerName || "").trim();
    if (!key) return;
    const cur = map.get(key) || { shopId, name: b.customerName || "", phone: b.phone || "", memberNo: b.memberNo || "", kind: b.kind || "普通", memo: "" };
    cur.visits = (cur.visits || 0) + 1;
    cur.total = (cur.total || 0) + (Number(b.price) || 0);
    if (b.date && (!cur.lastDate || b.date > cur.lastDate)) cur.lastDate = b.date;
    map.set(key, cur);
  });
  return [...map.values()];
}
function viewCustomers(el, cur) {
  const shop = cur.base;
  const customers = allCustomers(shop.id);
  const selKey = state.tab.custSel || "";
  const sel = customers.find((c) => customerKey(c) === selKey);
  el.innerHTML = `<h2>顧客台帳</h2>
  <p class="notice">店舗が受付時に登録したお客様情報の台帳です（このブラウザ内に保存）。公開サイトの会員情報とは連携していません。運営が受理した悪質ユーザーフラグがあるお客様には、名前の横に「⚠ 運営フラグ」バッジが付きます（運営コンソールと同一ブラウザ内の疑似連携です）。</p>
  <div class="cust-layout">
    <div class="panel">
      <h3 style="margin-top:0">お客様一覧（${customers.length}名）</h3>
      ${customers.length ? customers.map((c) => `<button type="button" class="cust-item ${customerKey(c) === selKey ? "active" : ""}" data-cust="${esc(customerKey(c))}">
        <strong>${esc(c.name || "（名称未登録）")}</strong>${userFlagBadge(c.name)}
        <span class="badge ${c.kind === "NG" ? "ng" : c.kind === "優良" ? "ok" : "gray"}">${esc(c.kind || "普通")}</span>
        <span class="hint">${esc(c.phone || "")} ／ 来店 ${c.visits || 0} 回</span>
      </button>`).join("") : `<p class="empty">まだ登録がありません。下のフォームから新規登録できます。</p>`}
      <form id="cust-form" style="margin-top:14px">
        <h3 style="margin:0 0 8px">新規登録</h3>
        <div class="form-grid">
          <div class="field"><label>お名前</label><input name="name" required></div>
          <div class="field"><label>電話番号</label><input name="phone"></div>
          <div class="field"><label>会員番号</label><input name="memberNo"></div>
          <div class="field"><label>種別</label><select name="kind">${BOOK_KINDS.map((k) => `<option>${k}</option>`).join("")}</select></div>
          <div class="field wide"><label>メモ</label><textarea name="memo"></textarea></div>
        </div>
        <button class="btn" type="submit">登録する</button>
      </form>
    </div>
    <div class="panel">
      <h3 style="margin-top:0">お客様詳細</h3>
      ${sel ? `<dl class="kv">
        <dt>お名前</dt><dd>${esc(sel.name || "—")}${userFlagBadge(sel.name)}</dd>
        <dt>電話番号</dt><dd>${esc(sel.phone || "—")}</dd>
        <dt>会員番号</dt><dd>${esc(sel.memberNo || "—")}</dd>
        <dt>種別</dt><dd>${esc(sel.kind || "普通")}</dd>
        <dt>来店回数</dt><dd>${sel.visits || 0} 回</dd>
        <dt>累計金額</dt><dd>${yen(sel.total || 0)}</dd>
        <dt>最終来店</dt><dd>${esc(sel.lastDate || "—")}</dd>
        <dt>メモ</dt><dd>${esc(sel.memo || "—")}</dd>
      </dl>` : `<p class="empty">左の一覧からお客様を選ぶと詳細が表示されます。</p>`}
    </div>
  </div>`;
  el.querySelectorAll("[data-cust]").forEach((b) => b.addEventListener("click", () => { state.tab.custSel = b.dataset.cust; renderApp(); }));
  document.getElementById("cust-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const all = loadJSON(LS_CUSTOMERS, []);
    all.push({ id: uid("CU"), shopId: shop.id, name: String(fd.get("name") || "").trim(), phone: String(fd.get("phone") || "").trim(), memberNo: String(fd.get("memberNo") || "").trim(), kind: String(fd.get("kind") || "普通"), memo: String(fd.get("memo") || "").trim() });
    saveJSON(LS_CUSTOMERS, all);
    renderApp();
  });
}
function viewPerformance(el, cur) {
  const shop = cur.base;
  const range = state.perfRange || "day";
  const casts = shopCasts(shop.id);
  const { days, cardRatio } = analyticsSeries(shop, casts);
  const now = new Date();
  let periodDays, label;
  if (range === "month") { periodDays = days.filter((d) => d.date.getMonth() === now.getMonth()); label = now.getFullYear() + "年" + (now.getMonth() + 1) + "月"; }
  else if (range === "week") { periodDays = days.slice(-7); label = "直近7日間"; }
  else { periodDays = days.slice(-1); label = "本日（" + dateLabelJP(now) + "）"; }
  const sales = periodDays.reduce((a, d) => a + d.sales, 0);
  const pv = periodDays.reduce((a, d) => a + d.pv, 0);
  const bkSample = periodDays.reduce((a, d) => a + d.bookings, 0);
  const cardSales = periodDays.reduce((a, d) => a + d.cardSales, 0);
  const keys = new Set(periodDays.map((d) => dateKeyOf(d.date)));
  const real = mergedBookings(shop.id).filter((b) => keys.has(b.date) && b.status !== "キャンセル");
  const realTotal = real.reduce((a, b) => a + (Number(b.price) || 0), 0);
  const rnd = mulberry32(seedHash("fuzox-perf:" + shop.id));
  const siteRatio = 0.5 + rnd() * 0.2, phoneRatio = 0.25 + rnd() * 0.1;
  const channels = [["サイト予約", siteRatio], ["電話", phoneRatio], ["その他", Math.max(0.02, 1 - siteRatio - phoneRatio)]];
  const wSum = casts.reduce((a, c) => a + castAttention(c), 0) || 1;
  const castBars = casts.map((c) => ({ c, bk: Math.round(bkSample * castAttention(c) / wSum), real: real.filter((b) => b.castId === c.id).length })).sort((a, b) => b.bk - a.bk).slice(0, 10);
  const maxBk = Math.max(1, ...castBars.map((r) => r.bk));
  const donut = (ratio) => { const r = 52, circ = 2 * Math.PI * r; return `<svg width="130" height="130" viewBox="0 0 130 130"><circle cx="65" cy="65" r="${r}" fill="none" stroke="#eee3ec" stroke-width="16"/><circle cx="65" cy="65" r="${r}" fill="none" stroke="#d6336c" stroke-width="16" stroke-dasharray="${(circ * ratio).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 65 65)"/><text x="65" y="70" text-anchor="middle" font-size="17" font-weight="700" fill="#2b2430">${Math.round(ratio * 100)}%</text></svg>`; };
  el.innerHTML = `<h2>成績</h2>
  <p class="notice">売上・PV・予約件数（サンプル系列）と、決済・経路の内訳は<strong>サンプル表示</strong>です。登録済み予約の件数・金額は実データです。</p>
  <div class="ana-toggle">
    ${[["day", "日別"], ["week", "週別"], ["month", "月別"]].map(([k, l]) => `<button class="btn ${range === k ? "" : "sub"}" data-perf="${k}">${l}</button>`).join("")}
    <strong>${esc(label)}</strong>
    <button class="btn sub" id="perf-csv">CSVダウンロード</button>
  </div>
  <div class="stat-grid">
    <div class="stat-card"><div class="num">${yen(sales)}</div><div class="lbl">売上 <span class="badge gray">サンプル</span></div></div>
    <div class="stat-card"><div class="num">${pv.toLocaleString("ja-JP")}</div><div class="lbl">店舗ページPV <span class="badge gray">サンプル</span></div></div>
    <div class="stat-card"><div class="num">${bkSample}<span class="unit">件</span></div><div class="lbl">予約件数 <span class="badge gray">サンプル</span></div></div>
    <div class="stat-card"><div class="num">${real.length}<span class="unit">件</span></div><div class="lbl">登録済み予約（実データ・${yen(realTotal)}）</div></div>
  </div>
  <div class="perf-grid">
    <div class="panel"><h3 style="margin-top:0">決済内訳 <span class="badge gray">サンプル</span></h3>
      <div class="donut-wrap">${donut(cardRatio)}<div><p>クレカ決済：${yen(cardSales)}（${Math.round(cardRatio * 100)}%）</p><p>現金：${yen(Math.max(0, sales - cardSales))}</p></div></div>
    </div>
    <div class="panel"><h3 style="margin-top:0">予約経路 <span class="badge gray">サンプル</span></h3>
      ${channels.map(([l, r]) => `<div class="bar-row"><span>${l}</span><div class="bar"><i style="width:${Math.round(r * 100)}%"></i></div><strong>${Math.round(r * 100)}%</strong></div>`).join("")}
    </div>
  </div>
  <div class="panel"><h3 style="margin-top:0">キャスト別 予約（推定） <span class="badge gray">サンプル配分</span></h3>
    ${castBars.map((r) => `<div class="bar-row"><span>${esc(ja(r.c.name, r.c.id))}</span><div class="bar"><i style="width:${Math.round(r.bk / maxBk * 100)}%"></i></div><strong>${r.bk}件</strong><span class="hint">登録分 ${r.real}件</span></div>`).join("")}
  </div>`;
  el.querySelectorAll("[data-perf]").forEach((b) => b.addEventListener("click", () => { state.perfRange = b.dataset.perf; renderApp(); }));
  document.getElementById("perf-csv").addEventListener("click", () => {
    const lines = [["period", "label", "sales_sample", "pv_sample", "bookings_sample", "bookings_registered", "registered_total"].join(",")];
    lines.push([range, '"' + label + '"', sales, pv, bkSample, real.length, realTotal].join(","));
    downloadText("fuzox-performance-" + shop.id + "-" + range + ".csv", "\uFEFF" + lines.join("\r\n"), "text/csv");
  });
}
function viewNewBooking(el, cur) {
  const shop = cur.base;
  const casts = orderedCasts(shop.id, allCasts(shop.id));
  const todayKey = dateKeyOf(new Date());
  el.innerHTML = `<h2>新規受付</h2>
  <p class="notice">電話受付など、サイト外で受けた予約を登録します。登録した予約は受付台帳・顧客台帳・成績に反映されます（このブラウザ内）。</p>
  <form class="panel" id="nb-form">
    <h3 style="margin-top:0">1. お客様情報</h3>
    <div class="form-grid">
      <div class="field"><label>お名前</label><input name="customerName" required placeholder="お客様のお名前"></div>
      <div class="field"><label>電話番号</label><input name="phone" placeholder="090-0000-0000"></div>
      <div class="field"><label>会員番号</label><input name="memberNo"></div>
      <div class="field"><label>お客様種別</label><select name="kind">${BOOK_KINDS.map((k) => `<option ${k === "普通" ? "selected" : ""}>${k}</option>`).join("")}</select></div>
      <div class="field"><label>予約経路</label><select name="route">${BOOK_ROUTES.map((r) => `<option>${r}</option>`).join("")}</select></div>
    </div>
    <h3>2. 日時とキャスト</h3>
    <div class="form-grid">
      <div class="field"><label>キャスト</label><select name="castId" id="nb-cast">${casts.map((c) => `<option value="${esc(c.id)}">${esc(ja(c.name, c.id))}</option>`).join("")}</select></div>
      <div class="field"><label>日付</label><input name="date" type="date" value="${todayKey}" required></div>
      <div class="field"><label>開始時刻</label><input name="time" type="time" value="19:00" required></div>
      <div class="field"><label>コース（分）</label><select name="minutes" id="nb-minutes">${[30, 45, 60, 75, 90, 105, 120].map((m) => `<option value="${m}" ${m === 60 ? "selected" : ""}>${m}分</option>`).join("")}</select></div>
    </div>
    <h3>3. 料金</h3>
    <div class="form-grid">
      <div class="field"><label>料金（円）</label><input name="price" id="nb-price" type="number" min="0" step="500"></div>
      <div class="field"><label>状態</label><select name="status"><option>確定</option><option>仮予約</option></select></div>
    </div>
    <h3>4. メモ</h3>
    <div class="form-grid"><div class="field wide"><label>受付メモ</label><textarea name="memo" placeholder="待ち合わせ場所の希望など"></textarea></div></div>
    <button class="btn" type="submit">この内容で受付する</button><span class="saved-flash" id="nb-flash"></span>
  </form>`;
  const priceInput = document.getElementById("nb-price");
  const castSel = document.getElementById("nb-cast");
  const setDefaultPrice = () => { const c = casts.find((x) => x.id === castSel.value); priceInput.value = (c && c.prices && c.prices.course) || (shop.prices && shop.prices.course) || ""; };
  castSel.addEventListener("change", setDefaultPrice);
  setDefaultPrice();
  document.getElementById("nb-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const all = loadJSON(LS_MBOOK, []);
    all.push({
      id: uid("MB"), shopId: shop.id,
      customerName: String(fd.get("customerName") || "").trim(),
      phone: String(fd.get("phone") || "").trim(),
      memberNo: String(fd.get("memberNo") || "").trim(),
      kind: String(fd.get("kind") || "普通"),
      route: String(fd.get("route") || "電話"),
      castId: String(fd.get("castId") || ""),
      date: String(fd.get("date") || todayKey),
      time: String(fd.get("time") || ""),
      minutes: Number(fd.get("minutes")) || 60,
      price: Number(fd.get("price")) || 0,
      status: String(fd.get("status") || "確定"),
      memo: String(fd.get("memo") || "").trim(),
      createdAt: new Date().toISOString(),
    });
    saveJSON(LS_MBOOK, all);
    state.view = "ledger";
    state.tab.ledger = "list";
    renderApp();
  });
}

/* ---------- ドライバー（v32） ----------
   予約（受付台帳のデータ）と紐づく送迎案件の追跡画面。
   実GPSは存在しないため、位置は店舗所在地を起点に決定的に作るシミュレーション。
   進行状態は LS_DRIVER に保存し、ドライバー専用画面（?mode=driver&job=）と共有する。 */
const DRIVER_STAGES = [["ready", "出発前"], ["departed", "店舗を出発"], ["moving", "移動中"], ["near", "到着間近"], ["arrived", "到着"]];
const DRIVER_STAGE_LABEL = Object.fromEntries(DRIVER_STAGES);
const DRIVER_TOTAL_SEC = 120; /* デモ用の全行程（秒）。実運用の所要時間ではない */
function driverJobKey(b) { return [b.date || "", b.time || "", b.castId || "", b.id || ""].join("|"); }
function driverJobs(shopId) {
  const t0 = dateKeyOf(new Date());
  const t1 = dateKeyOf(addDays(new Date(), 1));
  return mergedBookings(shopId)
    .filter((b) => (b.date === t0 || b.date === t1) && b.status !== "キャンセル")
    .sort((a, b) => (a.date + " " + a.time).localeCompare(b.date + " " + b.time))
    .map((b) => ({ ...b, key: driverJobKey(b) }));
}
/* ---------- ドライバーデモ案件（v37） ----------
   実予約がまだ無い店舗でも送迎追跡を他の人に見せられるよう、実データ掲載店
   （featured の3店）にデモ専用の送迎案件を常設する。実予約（mergedBookings）には
   一切混ぜず、ドライバー画面専用の driverJobsAll() でのみ合流させるため、
   受付台帳・成績などの実務画面には表示されない。
   案件は当日の営業時間帯に決定的に生成し（開いた日が変わればその日の案件になる）、
   状態の初期値は DRIVER_DEMO_PRESETS に持つ。店舗側／ドライバー側で進めた状態は
   LS_DRIVER に保存され、そちらが初期値より優先される。 */
const DRIVER_DEMO_PRESETS = {};
const DRIVER_DEMO_PLANS = [
  { slot: 0.30, status: "near", progress: 0.85, minutes: 90, customerName: "山田 様" },
  { slot: 0.52, status: "moving", progress: 0.45, minutes: 60, customerName: "佐藤 様" },
  { slot: 0.74, status: "departed", progress: 0.03, minutes: 120, customerName: "鈴木 様" },
  { slot: 0.88, status: "ready", progress: 0, minutes: 60, customerName: "田中 様" },
];
function shopHoursWindow(shop) {
  const m = /(\d{1,2}):(\d{2})\s*[-〜~]\s*(\d{1,2}):(\d{2})/.exec(String((shop && shop.hours) || ""));
  if (!m) return [10 * 60, 26 * 60];
  const open = Number(m[1]) * 60 + Number(m[2]);
  let close = Number(m[3]) * 60 + Number(m[4]);
  if (close <= open) close += 24 * 60;
  return [open, close];
}
function fmtMins(mins) {
  return String(Math.floor(mins / 60)).padStart(2, "0") + ":" + String(mins % 60).padStart(2, "0");
}
function driverDemoJobs(shopId) {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop || !shop.featured) return [];
  const casts = shopCasts(shopId).slice().sort((a, b) => String(a.id).localeCompare(String(b.id)));
  if (!casts.length) return [];
  const today = dateKeyOf(new Date());
  const [open, close] = shopHoursWindow(shop);
  const seed = hashStr(today + "|" + shopId);
  return DRIVER_DEMO_PLANS.map((plan, i) => {
    const cast = casts[(seed + i * 7) % casts.length];
    const mins = Math.round((open + plan.slot * (close - open)) / 5) * 5;
    const base = Number(cast.prices && cast.prices.course) || Number(shop.prices && shop.prices.course) || 0;
    const job = {
      id: "demo-" + shopId + "-" + (i + 1), shopId, castId: cast.id, date: today,
      time: fmtMins(mins), minutes: plan.minutes,
      price: Math.round(base * plan.minutes / 60 / 100) * 100,
      status: "確定", source: "デモ案件", customerName: plan.customerName, kind: "", route: "デモ", demo: true,
    };
    job.key = driverJobKey(job);
    DRIVER_DEMO_PRESETS[job.key] = { status: plan.status, progress: plan.progress };
    return job;
  });
}
/* ドライバー画面専用の一覧：実案件＋デモ案件（実務画面では使わない） */
function driverJobsAll(shopId) {
  return [...driverJobs(shopId), ...driverDemoJobs(shopId)]
    .sort((a, b) => (a.date + " " + a.time).localeCompare(b.date + " " + b.time));
}
function driverStateOf(key) {
  const s = (loadJSON(LS_DRIVER, {}))[key];
  if (s && typeof s === "object") return { status: DRIVER_STAGE_LABEL[s.status] ? s.status : "ready", progress: Math.min(1, Math.max(0, Number(s.progress) || 0)) };
  const preset = DRIVER_DEMO_PRESETS[key];
  if (preset) return { ...preset };
  return { status: "ready", progress: 0 };
}
function setDriverState(key, patch) {
  const all = loadJSON(LS_DRIVER, {});
  all[key] = { ...driverStateOf(key), ...patch, updatedAt: new Date().toISOString() };
  saveJSON(LS_DRIVER, all);
}
function hashStr(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
function shopLatLng(shop) {
  const txt = (((shop || {}).area || {}).ja || "") + (((shop || {}).name || {}).ja || "");
  if (txt.includes("梅田")) return [34.7025, 135.4959];
  if (txt.includes("日本橋")) return [34.6669, 135.5024];
  return [34.6937, 135.5023];
}
/* 行き先は案件キーから決定的に生成するサンプル地点（店舗から概ね1〜2km圏内） */
function driverDest(shop, job) {
  const [slat, slng] = shopLatLng(shop);
  const h = hashStr(job.key);
  const lat = slat + (((h % 200) - 100) / 100) * 0.012;
  const lng = slng + ((((h >> 3) % 200) - 100) / 100) * 0.014;
  const km = Math.max(0.6, Math.hypot((lat - slat) * 111, (lng - slng) * 91));
  return { lat, lng, km: km.toFixed(1) };
}
function llToWorld(lat, lng, z) {
  const s = 256 * Math.pow(2, z);
  const sin = Math.sin(lat * Math.PI / 180);
  return [(lng + 180) / 360 * s, (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * s];
}
/* 地図ジオメトリ（タイル・経路・マーカーで共有） */
function driverGeom(shop, job) {
  const z = 15, W = 768, H = 512;
  const [slat, slng] = shopLatLng(shop);
  const dest = driverDest(shop, job);
  const S = llToWorld(slat, slng, z), D = llToWorld(dest.lat, dest.lng, z);
  const ox = (S[0] + D[0]) / 2 - W / 2, oy = (S[1] + D[1]) / 2 - H / 2;
  const mid = [(S[0] + D[0]) / 2 + (D[1] - S[1]) * 0.18, (S[1] + D[1]) / 2 - (D[0] - S[0]) * 0.18];
  return { z, W, H, ox, oy, S, D, dest, route: [S, mid, D] };
}
function driverPosAt(g, progress) {
  const seg = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const total = seg(g.route[0], g.route[1]) + seg(g.route[1], g.route[2]);
  let rest = progress * total;
  for (let i = 0; i < 2; i++) {
    const L = seg(g.route[i], g.route[i + 1]);
    if (rest <= L) { const t = L ? rest / L : 0; return [g.route[i][0] + (g.route[i + 1][0] - g.route[i][0]) * t - g.ox, g.route[i][1] + (g.route[i + 1][1] - g.route[i][1]) * t - g.oy]; }
    rest -= L;
  }
  return [g.route[2][0] - g.ox, g.route[2][1] - g.oy];
}
function driverStageFor(st) {
  if (st.status === "ready" || st.status === "arrived") return st.status;
  if (st.progress >= 0.72) return "near";
  if (st.progress >= 0.05) return "moving";
  return "departed";
}
function driverMapHTML(shop, job, st, tall = false) {
  const g = driverGeom(shop, job);
  const maxT = Math.pow(2, g.z) - 1;
  let tiles = "";
  for (let tx = Math.floor(g.ox / 256); tx <= Math.floor((g.ox + g.W) / 256); tx++) {
    for (let ty = Math.floor(g.oy / 256); ty <= Math.floor((g.oy + g.H) / 256); ty++) {
      if (ty < 0 || ty > maxT) continue;
      const wx = ((tx % (maxT + 1)) + maxT + 1) % (maxT + 1);
      tiles += `<img class="map-tile" src="https://tile.openstreetmap.org/${g.z}/${wx}/${ty}.png" style="left:${tx * 256 - g.ox}px;top:${ty * 256 - g.oy}px" alt="" loading="lazy" onerror="this.remove()">`;
    }
  }
  const px = (p) => (p[0] - g.ox).toFixed(1) + "," + (p[1] - g.oy).toFixed(1);
  const pos = driverPosAt(g, st.progress);
  return `<div class="map-stage${tall ? " map-stage--track" : ""}"><div class="map-world">
    <svg class="map-schematic" viewBox="0 0 ${g.W} ${g.H}" preserveAspectRatio="none" aria-hidden="true">
      <rect width="${g.W}" height="${g.H}" fill="#edf2e9"/>
      ${Array.from({ length: 13 }, (_, i) => `<line x1="${i * 64}" y1="0" x2="${i * 64}" y2="${g.H}" stroke="#ffffff" stroke-width="10"/><line x1="0" y1="${i * 64}" x2="${g.W}" y2="${i * 64}" stroke="#ffffff" stroke-width="10"/>`).join("")}
      <path d="M0,${g.H * 0.8} C ${g.W * 0.3},${g.H * 0.6} ${g.W * 0.62},${g.H * 0.92} ${g.W},${g.H * 0.68}" stroke="#bcd8f5" stroke-width="26" fill="none"/>
      <rect x="${g.W * 0.06}" y="${g.H * 0.08}" width="96" height="66" fill="#cfe6c8"/>
      <rect x="${g.W * 0.8}" y="${g.H * 0.52}" width="112" height="82" fill="#cfe6c8"/>
      <text x="14" y="26" font-size="15" fill="#7a7186">模式図（地図タイルが読み込めない場合の表示）</text>
    </svg>
    ${tiles}
    <svg class="map-route" viewBox="0 0 ${g.W} ${g.H}" preserveAspectRatio="none" aria-hidden="true">
      <polyline points="${g.route.map(px).join(" ")}" fill="none" stroke="#d6336c" stroke-width="9" stroke-linecap="round" opacity="0.25"/>
      <polyline points="${g.route.map(px).join(" ")}" fill="none" stroke="#d6336c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2 9"/>
    </svg>
    <div class="map-pin pin-shop" style="left:${g.S[0] - g.ox}px;top:${g.S[1] - g.oy}px"><span>店</span></div>
    <div class="map-pin pin-dest" style="left:${g.D[0] - g.ox}px;top:${g.D[1] - g.oy}px"><span>客</span></div>
    <div class="map-pin pin-driver" id="drv-marker" style="left:${pos[0]}px;top:${pos[1]}px"><span>車</span></div>
  </div>
  <div class="map-attr">地図 © OpenStreetMap contributors</div></div>`;
}
function driverStepsHTML(stage) {
  const idx = DRIVER_STAGES.findIndex(([k]) => k === stage);
  return `<div class="drv-steps">${DRIVER_STAGES.map(([k, l], i) => `<span class="drv-step${i <= idx ? " on" : ""}${k === stage ? " cur" : ""}">${l}</span>`).join("")}</div>`;
}
function viewDriver(el, cur) {
  const shop = cur.base;
  const jobs = driverJobsAll(shop.id);
  const castName = (id) => { const c = state.casts.find((x) => x.id === id); return c ? ja(c.name, id) : id || "—"; };
  const selected = state.driverJob ? jobs.find((j) => j.key === state.driverJob) : null;
  if (state.driverJob && !selected) state.driverJob = null;
  if (!selected) {
    el.innerHTML = `<h2>ドライバー</h2>
    <p class="notice"><strong>位置情報はデモ用のシミュレーション表示です。</strong>実際のGPS位置情報ではありません。ドライバーの位置は、店舗所在地を起点にサンプル地点へ向かう想定で表示しています。</p>
    ${jobs.length ? jobs.map((j) => {
      const st = driverStateOf(j.key);
      const stage = driverStageFor(st);
      const dest = driverDest(shop, j);
      return `<div class="panel drv-card">
        <div class="drv-card-main">
          <div class="drv-line"><span class="drv-time">${esc(j.date.slice(5).replace("-", "/"))} ${esc(j.time || "—")}</span><strong>${esc(castName(j.castId))}</strong><span class="badge ${stage === "arrived" ? "ok" : stage === "ready" ? "gray" : ""}">${esc(DRIVER_STAGE_LABEL[stage])}</span>${j.demo ? `<span class="badge demo">デモ案件</span>` : `<span class="badge gray">${esc(j.source)}</span>`}</div>
          <div class="hint">お客様：${esc(j.customerName || "—")} ／ 行き先：大阪市内（サンプル地点）・店舗から約 ${dest.km} km ／ ${esc(j.minutes)}分コース ${yen(j.price)}</div>
          <div class="drv-bar"><i style="width:${Math.round(st.progress * 100)}%"></i></div>
        </div>
        <div class="drv-card-btns">
          <button type="button" class="btn" data-open-job="${esc(j.key)}">地図を見る</button>
          <a class="btn sub" href="./?mode=driver&job=${encodeURIComponent(j.key)}" target="_blank" rel="noopener">ドライバー画面</a>
        </div>
      </div>`;
    }).join("") : `<div class="panel"><p class="empty">本日・明日の予約（送迎案件）がありません。予約が入ると、ここに送迎案件として表示されます。</p></div>`}`;
    el.querySelectorAll("[data-open-job]").forEach((b) => b.addEventListener("click", () => { state.driverJob = b.dataset.openJob; renderApp(); }));
    return;
  }
  /* ---------- 案件詳細（地図追跡） ---------- */
  const job = selected;
  const st0 = driverStateOf(job.key);
  const stage0 = driverStageFor(st0);
  const dest = driverDest(shop, job);
  el.innerHTML = `<h2>ドライバー（送迎追跡）</h2>
  <p class="notice"><strong>位置情報はデモ用のシミュレーション表示です。</strong>実際のGPS位置情報ではありません（ドライバー画面で進めた状態と連動します）。</p>
  ${job.demo ? `<p class="notice">この案件は<strong>デモ用のサンプル案件</strong>です（実予約ではありません）。見せる用の案件として常設されています。</p>` : ""}
  <div class="panel drv-track-panel">
    <button type="button" class="btn sub" id="drv-back">← 案件一覧へもどる</button>
    ${driverMapHTML(shop, job, st0, true)}
    <div class="drv-sheet">
    <div class="drv-line" style="margin-top:2px"><span class="drv-time">${esc(job.date)} ${esc(job.time || "—")}</span><strong style="font-size:16px">${esc(castName(job.castId))}</strong><span class="badge" id="drv-status">${esc(DRIVER_STAGE_LABEL[stage0])}</span>${job.demo ? `<span class="badge demo">デモ案件</span>` : ""}</div>
    <div id="drv-steps">${driverStepsHTML(stage0)}</div>
    <dl class="kv" style="margin-top:10px">
      <dt>お客様</dt><dd>${esc(job.customerName || "—")}（${esc(job.source)}／${esc(job.route || "")}）</dd>
      <dt>行き先</dt><dd>大阪市内（サンプル地点）・店舗から約 ${dest.km} km</dd>
      <dt>コース</dt><dd>${esc(job.minutes)}分 ／ ${yen(job.price)}</dd>
    </dl>
    <p class="drv-eta" id="drv-eta"></p>
    <p class="drv-remain" id="drv-remain"></p>
    <div class="drv-bar big"><i id="drv-bar-fill" style="width:${Math.round(st0.progress * 100)}%"></i></div>
    <div class="shift-actions">
      ${stage0 === "ready" ? `<button type="button" class="btn" id="drv-start">出発する</button>` : ""}
      ${stage0 !== "arrived" && stage0 !== "ready" ? `<button type="button" class="btn" id="drv-arrive">到着にする</button>` : ""}
      ${stage0 === "arrived" ? `<span class="badge ok">到着済み</span>` : ""}
      <button type="button" class="btn sub" id="drv-reset">リセット（${job.demo ? "デモの初期状態" : "出発前"}に戻す）</button>
      <a class="btn sub" href="./?mode=driver&job=${encodeURIComponent(job.key)}" target="_blank" rel="noopener">ドライバー画面を開く</a>
    </div>
    <p class="hint">デモのため、実際の所要時間より速い速度（全行程 約${DRIVER_TOTAL_SEC}秒）で進みます。</p>
    </div>
  </div>`;
  document.getElementById("drv-back").addEventListener("click", () => { state.driverJob = null; renderApp(); });
  document.getElementById("drv-reset").addEventListener("click", () => { const p = job.demo ? DRIVER_DEMO_PRESETS[job.key] : null; setDriverState(job.key, p ? { ...p } : { status: "ready", progress: 0 }); renderApp(); });
  const startBtn = document.getElementById("drv-start");
  if (startBtn) startBtn.addEventListener("click", () => { setDriverState(job.key, { status: "departed", progress: Math.max(driverStateOf(job.key).progress, 0.02) }); renderApp(); });
  const arriveBtn = document.getElementById("drv-arrive");
  if (arriveBtn) arriveBtn.addEventListener("click", () => { setDriverState(job.key, { status: "arrived", progress: 1 }); renderApp(); });

  const etaEl = document.getElementById("drv-eta");
  const remainEl = document.getElementById("drv-remain");
  const updateEta = (st) => {
    if (remainEl) {
      const stageR = driverStageFor(st);
      remainEl.textContent = stageR === "arrived" ? "目的地に到着しました" :
        stageR === "ready" ? `目的地まで約 ${dest.km} km` :
        `目的地まで あと約 ${(dest.km * (1 - st.progress)).toFixed(1)} km`;
    }
    if (!etaEl) return;
    const stage = driverStageFor(st);
    if (stage === "ready") etaEl.textContent = "まだ出発していません。";
    else if (stage === "arrived") etaEl.textContent = "到着しました。お疲れさまでした。";
    else {
      const remain = Math.max(0, Math.ceil((1 - st.progress) * DRIVER_TOTAL_SEC));
      etaEl.textContent = "到着まで あと約 " + Math.floor(remain / 60) + "分" + String(remain % 60).padStart(2, "0") + "秒（デモ速度）";
    }
  };
  updateEta(st0);
  if (stage0 !== "ready" && stage0 !== "arrived") {
    const g = driverGeom(shop, job);
    state.driverTimer = setInterval(() => {
      const st = driverStateOf(job.key);
      if (st.status === "ready" || st.status === "arrived") { clearInterval(state.driverTimer); state.driverTimer = null; return; }
      const progress = Math.min(1, st.progress + 1 / DRIVER_TOTAL_SEC);
      const stage = driverStageFor({ status: st.status, progress });
      setDriverState(job.key, { status: stage, progress });
      const marker = document.getElementById("drv-marker");
      if (!marker) { clearInterval(state.driverTimer); state.driverTimer = null; return; }
      const pos = driverPosAt(g, progress);
      marker.style.left = pos[0] + "px"; marker.style.top = pos[1] + "px";
      const fill = document.getElementById("drv-bar-fill"); if (fill) fill.style.width = Math.round(progress * 100) + "%";
      const badge = document.getElementById("drv-status"); if (badge) badge.textContent = DRIVER_STAGE_LABEL[stage];
      const steps = document.getElementById("drv-steps"); if (steps) steps.innerHTML = driverStepsHTML(stage);
      updateEta({ status: stage, progress });
      if (progress >= 1) { clearInterval(state.driverTimer); state.driverTimer = null; renderApp(); }
    }, 1000);
  }
}
/* ドライバー専用画面（?mode=driver&job=）：ログイン不要の疑似実装。大きな文字とボタンだけの画面 */
function renderDriverMode(jobKey) {
  let found = null;
  for (const shop of state.shops) {
    const j = driverJobsAll(shop.id).find((x) => x.key === jobKey);
    if (j) { found = { shop, job: j }; break; }
  }
  if (!found) {
    root.innerHTML = `<div class="driver-mode"><div class="dm-card"><h1>ドライバー画面</h1><p>対象の送迎案件が見つかりませんでした（本日・明日の予約と、本日のデモ案件が対象です）。</p><p><a href="./">店舗管理画面へ</a></p></div></div>`;
    return;
  }
  const { shop, job } = found;
  const cast = state.casts.find((c) => c.id === job.castId);
  const st = driverStateOf(job.key);
  const stage = driverStageFor(st);
  const dest = driverDest(shop, job);
  const next = stage === "ready" ? ["departed", "出発する"] : stage === "near" ? ["arrived", "到着した"] : (stage === "departed" || stage === "moving") ? ["near", "到着間近にする"] : null;
  root.innerHTML = `<div class="driver-mode"><div class="dm-card">
    <div class="dm-shop">${esc(ja(shop.name, shop.id))} ／ ドライバー画面</div>
    ${job.demo ? `<div style="margin:8px 0 2px"><span class="badge demo">デモ案件（サンプル）</span></div>` : ""}
    <div class="dm-status" id="dm-status">${esc(DRIVER_STAGE_LABEL[stage])}</div>
    ${driverMapHTML(shop, job, st, true)}
    <p class="drv-remain" id="dm-remain">${stage === "arrived" ? "目的地に到着しました" : `目的地まで あと約 ${(dest.km * (1 - st.progress)).toFixed(1)} km`}</p>
    <div class="drv-bar big"><i id="dm-bar-fill" style="width:${Math.round(st.progress * 100)}%"></i></div>
    <dl class="dm-info">
      <div><dt>時刻</dt><dd>${esc(job.date.slice(5).replace("-", "/"))} ${esc(job.time || "—")}</dd></div>
      <div><dt>キャスト</dt><dd>${esc(cast ? ja(cast.name, cast.id) : job.castId)}</dd></div>
      <div><dt>お客様</dt><dd>${esc(job.customerName || "—")}</dd></div>
      <div><dt>行き先</dt><dd>大阪市内（サンプル地点）<br>店舗から約 ${dest.km} km</dd></div>
    </dl>
    ${next ? `<button type="button" class="dm-btn" id="dm-next">${esc(next[1])}</button>` : `<p class="dm-done">到着済みです。お疲れさまでした。</p>`}
    <button type="button" class="dm-btn sub" id="dm-reload">最新の状態にする</button>
    <p class="dm-note">この画面はデモ用の疑似実装です。位置情報はシミュレーション表示で、実際のGPSではありません。状態は店舗側の管理画面と、このブラウザ内で共有されます。</p>
    <p class="dm-note"><a href="./">店舗管理画面へもどる</a></p>
  </div></div>`;
  const nextBtn = document.getElementById("dm-next");
  if (nextBtn) nextBtn.addEventListener("click", () => {
    const curSt = driverStateOf(job.key);
    if (next[0] === "departed") setDriverState(job.key, { status: "departed", progress: Math.max(curSt.progress, 0.02) });
    else if (next[0] === "near") setDriverState(job.key, { status: "near", progress: Math.max(curSt.progress, 0.8) });
    else setDriverState(job.key, { status: "arrived", progress: 1 });
    renderDriverMode(jobKey);
  });
  document.getElementById("dm-reload").addEventListener("click", () => renderDriverMode(jobKey));
  if (stage !== "ready" && stage !== "arrived") {
    state.driverTimer = setInterval(() => {
      const s2 = driverStateOf(job.key);
      if (s2.status === "ready" || s2.status === "arrived") { clearInterval(state.driverTimer); state.driverTimer = null; renderDriverMode(jobKey); return; }
      const progress = Math.min(1, s2.progress + 1 / DRIVER_TOTAL_SEC);
      const stage2 = driverStageFor({ status: s2.status, progress });
      setDriverState(job.key, { status: stage2, progress });
      const fill = document.getElementById("dm-bar-fill"); if (fill) fill.style.width = Math.round(progress * 100) + "%";
      const label = document.getElementById("dm-status"); if (label) label.textContent = DRIVER_STAGE_LABEL[stage2];
      const marker = document.getElementById("drv-marker");
      if (marker) { const pos = driverPosAt(driverGeom(shop, job), progress); marker.style.left = pos[0] + "px"; marker.style.top = pos[1] + "px"; }
      const remain = document.getElementById("dm-remain"); if (remain) remain.textContent = `目的地まで あと約 ${(dest.km * (1 - progress)).toFixed(1)} km`;
      if (progress >= 1) { clearInterval(state.driverTimer); state.driverTimer = null; renderDriverMode(jobKey); }
    }, 1000);
  }
}

/* ---------- お店情報（v28：タブ群） ---------- */
function viewShopInfo(el, cur) {
  const tab = tabOf("shopinfo", "topics");
  el.innerHTML = `<h2>お店情報</h2>
  ${tabsHTML("shopinfo", [["topics", "トピックス"], ["intro", "お店紹介"], ["free", "フリースペース"], ["qa", "はじめてQ&A"], ["basic", "基本情報"], ["cat", "カテゴリー"]], tab)}
  <div id="shopinfo-body"></div>`;
  wireTabs(el, renderApp);
  const body = document.getElementById("shopinfo-body");
  if (tab === "basic") viewShop(body, cur);
  else if (tab === "cat") shopInfoCategories(body, cur);
  else shopInfoText(body, cur, tab);
}
function shopInfoText(el, cur, tab) {
  const shop = cur.base;
  const content = shopContent(shop.id);
  if (tab === "topics" || tab === "intro") {
    const tk = tab === "topics" ? "topicsTitle" : "introTitle";
    const bk = tab === "topics" ? "topicsBody" : "introBody";
    el.innerHTML = `<form class="panel" id="si-form">
      <h3 style="margin-top:0">${tab === "topics" ? "トピックス" : "お店紹介"}</h3>
      <p class="hint" style="margin:0 0 10px">店舗ページに表示する文章です。保存はこのブラウザ内のみで、公開データは変更されません。</p>
      <div class="form-grid">
        <div class="field wide"><label>タイトル</label><input name="title" value="${esc(content[tk] || "")}" placeholder="タイトルを入力"></div>
        <div class="field wide"><label>本文</label><textarea name="body" rows="8" placeholder="本文を入力">${esc(content[bk] || "")}</textarea></div>
      </div>
      <button class="btn" type="submit">保存する</button><span class="saved-flash" id="si-flash"></span>
    </form>`;
    document.getElementById("si-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const c = shopContent(shop.id);
      c[tk] = String(fd.get("title") || "").trim();
      c[bk] = String(fd.get("body") || "").trim();
      saveShopContent(shop.id, c);
      document.getElementById("si-flash").textContent = "保存しました";
    });
    return;
  }
  if (tab === "free") {
    el.innerHTML = `<div class="panel">
      <h3 style="margin-top:0">フリースペース</h3>
      <p class="hint" style="margin:0 0 10px">店舗ページの自由記述ブロックです。見出し＋本文のブロックを複数追加できます（このブラウザ内に保存）。</p>
      ${(content.freeBlocks || []).map((b, i) => `<div class="free-block"><strong>${esc(b.title || "（無題）")}</strong><p>${esc(b.body || "")}</p><button class="btn sub small" data-freedel="${i}">削除</button></div>`).join("")}
      <form id="free-form"><div class="form-grid">
        <div class="field wide"><label>見出し</label><input name="title" required></div>
        <div class="field wide"><label>本文</label><textarea name="body" required></textarea></div>
      </div><button class="btn" type="submit">ブロックを追加</button></form>
    </div>`;
    el.querySelectorAll("[data-freedel]").forEach((b) => b.addEventListener("click", () => {
      const c = shopContent(shop.id);
      c.freeBlocks = (c.freeBlocks || []).filter((_, i) => i !== Number(b.dataset.freedel));
      saveShopContent(shop.id, c);
      renderApp();
    }));
    document.getElementById("free-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const c = shopContent(shop.id);
      c.freeBlocks = [...(c.freeBlocks || []), { title: String(fd.get("title") || "").trim(), body: String(fd.get("body") || "").trim() }];
      saveShopContent(shop.id, c);
      renderApp();
    });
    return;
  }
  /* qa */
  el.innerHTML = `<div class="panel">
    <h3 style="margin-top:0">はじめてQ&A</h3>
    <p class="hint" style="margin:0 0 10px">初めてのお客様向けの質問と回答のペアです（このブラウザ内に保存）。</p>
    ${(content.qa || []).map((p, i) => `<div class="free-block"><strong>Q. ${esc(p.q || "")}</strong><p>A. ${esc(p.a || "")}</p><button class="btn sub small" data-qadel="${i}">削除</button></div>`).join("")}
    <form id="qa-form"><div class="form-grid">
      <div class="field wide"><label>質問</label><input name="q" required></div>
      <div class="field wide"><label>回答</label><textarea name="a" required></textarea></div>
    </div><button class="btn" type="submit">Q&Aを追加</button></form>
  </div>`;
  el.querySelectorAll("[data-qadel]").forEach((b) => b.addEventListener("click", () => {
    const c = shopContent(shop.id);
    c.qa = (c.qa || []).filter((_, i) => i !== Number(b.dataset.qadel));
    saveShopContent(shop.id, c);
    renderApp();
  }));
  document.getElementById("qa-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const c = shopContent(shop.id);
    c.qa = [...(c.qa || []), { q: String(fd.get("q") || "").trim(), a: String(fd.get("a") || "").trim() }];
    saveShopContent(shop.id, c);
    renderApp();
  });
}
function shopInfoCategories(el, cur) {
  const shop = cur.base;
  const cats = (shop.categories && shop.categories.ja) || [];
  el.innerHTML = `<div class="panel">
    <h3 style="margin-top:0">検索カテゴリー（公開データ）</h3>
    <p class="hint" style="margin:0 0 10px">公開サイトでこの店舗に設定されているカテゴリーです。変更は運営側のデータ更新で行います。</p>
    <div class="tag-cloud">${cats.length ? cats.map((c) => `<span class="tag">${esc(c)}</span>`).join("") : `<p class="empty">カテゴリーが設定されていません。</p>`}</div>
  </div>`;
}

/* ---------- 料金表（v28） ---------- */
function priceTablesOf(shop) {
  const saved = loadJSON(LS_PRICETABLES, {})[shop.id];
  if (Array.isArray(saved)) return saved;
  const rows = Array.isArray(shop.priceTable) && shop.priceTable.length
    ? shop.priceTable.map((r) => ({ name: ja(r.label, ""), price: Number(r.price) || 0, visible: true, period: "" }))
    : [{ name: "基本コース", price: Number(shop.prices && shop.prices.course) || 0, visible: true, period: "" }];
  return rows;
}
function savePriceTables(shopId, rows) {
  const all = loadJSON(LS_PRICETABLES, {});
  all[shopId] = rows;
  saveJSON(LS_PRICETABLES, all);
}
function viewPrices(el, cur) {
  const shop = cur.base;
  const rows = priceTablesOf(shop);
  el.innerHTML = `<h2>料金表</h2>
  <p class="notice">料金表の編集内容は<strong>このブラウザ内（localStorage）にのみ</strong>保存され、公開サイトの料金表示は変更されません。初期値は公開データの料金体系です。</p>
  <div class="panel">
    <div class="st-row" style="margin-bottom:10px">
      <button class="btn sub" id="pt-copy">料金表ページのURLをコピー</button>
      <span class="hint" id="pt-flash"></span>
    </div>
    <div class="table-scroll"><table class="list"><thead><tr><th>並び</th><th>名称</th><th>料金（円）</th><th>表示</th><th>表示期間メモ</th><th></th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr>
      <td><button class="btn sub small" data-ptmove="-1" data-i="${i}" ${i === 0 ? "disabled" : ""}>↑</button> <button class="btn sub small" data-ptmove="1" data-i="${i}" ${i === rows.length - 1 ? "disabled" : ""}>↓</button></td>
      <td><input data-pt="name" data-i="${i}" value="${esc(r.name)}" style="min-width:180px;padding:6px 8px;border:1px solid var(--adm-line);border-radius:6px"></td>
      <td><input data-pt="price" data-i="${i}" type="number" min="0" step="100" value="${r.price}" style="width:110px;padding:6px 8px;border:1px solid var(--adm-line);border-radius:6px"></td>
      <td><label class="switch"><input type="checkbox" data-pt="visible" data-i="${i}" ${r.visible ? "checked" : ""}><span class="track"></span></label></td>
      <td><input data-pt="period" data-i="${i}" value="${esc(r.period || "")}" placeholder="例：平日のみ" style="width:120px;padding:6px 8px;border:1px solid var(--adm-line);border-radius:6px"></td>
      <td><button class="btn sub small" data-ptdel="${i}">削除</button></td>
    </tr>`).join("")}
    </tbody></table></div>
    <form id="pt-form" style="margin-top:12px"><div class="form-grid">
      <div class="field"><label>名称</label><input name="name" required placeholder="例：基本コース 90分"></div>
      <div class="field"><label>料金（円）</label><input name="price" type="number" min="0" step="100" required></div>
    </div><button class="btn" type="submit">行を追加</button></form>
  </div>`;
  const commit = (rowsNow) => { savePriceTables(shop.id, rowsNow); };
  el.querySelectorAll("[data-pt]").forEach((input) => input.addEventListener("change", () => {
    const rowsNow = priceTablesOf(shop);
    const i = Number(input.dataset.i), k = input.dataset.pt;
    if (k === "visible") rowsNow[i].visible = input.checked;
    else if (k === "price") rowsNow[i].price = Number(input.value) || 0;
    else rowsNow[i][k] = input.value;
    commit(rowsNow);
  }));
  el.querySelectorAll("[data-ptmove]").forEach((b) => b.addEventListener("click", () => {
    const rowsNow = priceTablesOf(shop);
    const i = Number(b.dataset.i), to = i + Number(b.dataset.ptmove);
    if (to < 0 || to >= rowsNow.length) return;
    [rowsNow[i], rowsNow[to]] = [rowsNow[to], rowsNow[i]];
    commit(rowsNow);
    renderApp();
  }));
  el.querySelectorAll("[data-ptdel]").forEach((b) => b.addEventListener("click", () => {
    const rowsNow = priceTablesOf(shop);
    rowsNow.splice(Number(b.dataset.ptdel), 1);
    commit(rowsNow);
    renderApp();
  }));
  document.getElementById("pt-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const rowsNow = priceTablesOf(shop);
    rowsNow.push({ name: String(fd.get("name") || "").trim(), price: Number(fd.get("price")) || 0, visible: true, period: "" });
    commit(rowsNow);
    renderApp();
  });
  document.getElementById("pt-copy").addEventListener("click", async () => {
    const url = location.origin + location.pathname.replace(/admin\/?$/, "") + "#shop/" + shop.id;
    try { await navigator.clipboard.writeText(url); document.getElementById("pt-flash").textContent = "コピーしました：" + url; }
    catch { document.getElementById("pt-flash").textContent = url; }
  });
}

/* ---------- クーポン／イベント／PR投稿（v28：汎用CRUD） ---------- */
function crudList(key, shopId) { return loadJSON(key, {})[shopId] || []; }
function crudSave(key, shopId, list) { const all = loadJSON(key, {}); all[shopId] = list; saveJSON(key, all); }
function periodStatus(item) {
  const today = dateKeyOf(new Date());
  if (item.end && item.end < today) return ["終了", "gray"];
  if (item.start && item.start > today) return ["開始前", "gray"];
  if (item.enabled === false) return ["停止中", "gray"];
  return ["掲載中", "ok"];
}
function crudView(el, cur, cfg) {
  const shop = cur.base;
  const list = crudList(cfg.key, shop.id);
  el.innerHTML = `<h2>${cfg.title}</h2>
  <p class="notice">${cfg.notice}</p>
  <form class="panel" id="crud-form">
    <h3 style="margin-top:0">新規作成</h3>
    <div class="form-grid">
      <div class="field wide"><label>タイトル</label><input name="title" required placeholder="タイトルを入力"></div>
      ${cfg.extraFields || ""}
      <div class="field"><label>開始日</label><input name="start" type="date"></div>
      <div class="field"><label>終了日</label><input name="end" type="date"></div>
      <div class="field wide"><label>本文</label><textarea name="body" placeholder="内容を入力"></textarea></div>
    </div>
    <button class="btn" type="submit">作成する</button>
  </form>
  <div class="panel"><h3 style="margin-top:0">一覧（${list.length}件）</h3>
  ${list.length ? `<div class="table-scroll"><table class="list"><thead><tr><th>並び</th>${cfg.priority ? "<th>最優先</th>" : ""}<th>タイトル</th><th>状態</th><th>期間</th><th></th></tr></thead><tbody>
  ${list.map((it, i) => { const [st, cls] = periodStatus(it); return `<tr>
    <td><button class="btn sub small" data-cmove="-1" data-i="${i}" ${i === 0 ? "disabled" : ""}>↑</button> <button class="btn sub small" data-cmove="1" data-i="${i}" ${i === list.length - 1 ? "disabled" : ""}>↓</button></td>
    ${cfg.priority ? `<td><input type="radio" name="crud-pri" data-cpri="${i}" ${it.priority ? "checked" : ""}></td>` : ""}
    <td><strong>${esc(it.title)}</strong>${it.note ? `<br><span class="hint">${esc(it.note)}</span>` : ""}<br><span class="hint">${esc(String(it.body || "").slice(0, 80))}</span></td>
    <td><span class="badge ${cls}">${st}</span></td>
    <td>${esc(it.start || "—")} 〜 ${esc(it.end || "—")}</td>
    <td><button class="btn sub small" data-ctoggle="${i}">${it.enabled === false ? "掲載する" : "停止する"}</button> <button class="btn sub small" data-cdel="${i}">削除</button></td>
  </tr>`; }).join("")}
  </tbody></table></div>` : `<p class="empty">まだ作成されていません。</p>`}
  </div>`;
  document.getElementById("crud-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const item = { id: uid(cfg.prefix), title: String(fd.get("title") || "").trim(), body: String(fd.get("body") || "").trim(), start: String(fd.get("start") || ""), end: String(fd.get("end") || ""), enabled: true, priority: false, createdAt: new Date().toISOString() };
    if (cfg.noteField) item.note = String(fd.get(cfg.noteField) || "").trim();
    const now = crudList(cfg.key, shop.id);
    now.unshift(item);
    crudSave(cfg.key, shop.id, now);
    renderApp();
  });
  el.querySelectorAll("[data-cmove]").forEach((b) => b.addEventListener("click", () => {
    const now = crudList(cfg.key, shop.id);
    const i = Number(b.dataset.i), to = i + Number(b.dataset.cmove);
    if (to < 0 || to >= now.length) return;
    [now[i], now[to]] = [now[to], now[i]];
    crudSave(cfg.key, shop.id, now);
    renderApp();
  }));
  el.querySelectorAll("[data-cpri]").forEach((r) => r.addEventListener("change", () => {
    const now = crudList(cfg.key, shop.id);
    now.forEach((it, i) => { it.priority = i === Number(r.dataset.cpri); });
    crudSave(cfg.key, shop.id, now);
    renderApp();
  }));
  el.querySelectorAll("[data-ctoggle]").forEach((b) => b.addEventListener("click", () => {
    const now = crudList(cfg.key, shop.id);
    const it = now[Number(b.dataset.ctoggle)];
    it.enabled = it.enabled === false ? true : false;
    crudSave(cfg.key, shop.id, now);
    renderApp();
  }));
  el.querySelectorAll("[data-cdel]").forEach((b) => b.addEventListener("click", () => {
    const now = crudList(cfg.key, shop.id);
    now.splice(Number(b.dataset.cdel), 1);
    crudSave(cfg.key, shop.id, now);
    renderApp();
  }));
}
function viewCoupons(el, cur) {
  crudView(el, cur, { key: LS_COUPONS, prefix: "CP", title: "クーポン", priority: true,
    notice: "クーポンの作成・編集は<strong>このブラウザ内（localStorage）にのみ</strong>保存されます。公開サイトへの掲載反映は運営側のデータ更新で行います。",
    noteField: "note", extraFields: `<div class="field wide"><label>割引・特典内容</label><input name="note" placeholder="例：初回限定 1,000円OFF"></div>` });
}
function viewEvents(el, cur) {
  crudView(el, cur, { key: LS_EVENTS, prefix: "EV", title: "イベント", priority: false,
    notice: "イベントの作成・編集は<strong>このブラウザ内（localStorage）にのみ</strong>保存されます。公開サイトへの掲載反映は運営側のデータ更新で行います。状態は期間から自動判定されます。" });
}
function viewPr(el, cur) {
  crudView(el, cur, { key: LS_PRPOSTS, prefix: "PR", title: "PR投稿", priority: false,
    notice: "期間限定のスポットPR投稿です。作成・編集は<strong>このブラウザ内（localStorage）にのみ</strong>保存され、公開サイトへの掲載は運営側のデータ更新で行います。",
    noteField: "note", extraFields: `<div class="field wide"><label>注目枠（割引メモ）</label><input name="note" placeholder="例：本日限り 全コース2,000円OFF"></div>` });
}

/* ---------- メール配信（v28） ---------- */
function viewMail(el, cur) {
  const tab = tabOf("mail", "list");
  el.innerHTML = `<h2>メール配信</h2>
  <p class="notice"><strong>メール配信は疑似実行です。</strong>実際のメール送信は行われず、投稿内容はこのブラウザ内（localStorage）にのみ保存されます（送信先は端末内のみ）。</p>
  ${tabsHTML("mail", [["list", "投稿一覧"], ["new", "新規投稿"], ["tpl", "テンプレート"], ["benefit", "メール特典内容"]], tab)}
  <div id="mail-body"></div>`;
  wireTabs(el, renderApp);
  const body = document.getElementById("mail-body");
  if (tab === "new") mailNew(body, cur);
  else if (tab === "tpl") mailTemplates(body, cur);
  else if (tab === "benefit") mailBenefit(body, cur);
  else mailList(body, cur);
}
function mailList(el, cur) {
  const shop = cur.base;
  const list = loadJSON(LS_MAILPOSTS, {})[shop.id] || [];
  el.innerHTML = `<div class="panel"><h3 style="margin-top:0">投稿一覧（${list.length}件）</h3>
  ${list.length ? `<div class="table-scroll"><table class="list"><thead><tr><th>配信日時</th><th>タイトル</th><th>状態</th><th>送信件数</th><th></th></tr></thead><tbody>
  ${list.map((m, i) => `<tr><td>${esc(m.at || "")}</td><td><strong>${esc(m.title)}</strong><br><span class="hint">${esc(String(m.body || "").slice(0, 80))}</span></td><td><span class="badge ok">配信済み（疑似）</span></td><td>${m.sentCount ?? 0}件（端末内）</td><td><button class="btn sub small" data-maildel="${i}">削除</button></td></tr>`).join("")}
  </tbody></table></div>` : `<p class="empty">まだ投稿がありません。「新規投稿」から作成できます。</p>`}
  </div>`;
  el.querySelectorAll("[data-maildel]").forEach((b) => b.addEventListener("click", () => {
    const all = loadJSON(LS_MAILPOSTS, {});
    (all[shop.id] || []).splice(Number(b.dataset.maildel), 1);
    saveJSON(LS_MAILPOSTS, all);
    renderApp();
  }));
}
function mailNew(el, cur) {
  const shop = cur.base;
  const tpls = loadJSON(LS_MAILTPL, {})[shop.id] || [];
  el.innerHTML = `<form class="panel" id="mail-form">
    <h3 style="margin-top:0">新規投稿</h3>
    <div class="form-grid">
      <div class="field"><label>配信日時</label><input name="at" type="datetime-local"></div>
      <div class="field"><label>テンプレート読込</label><select id="mail-tplsel"><option value="">選択しない</option>${tpls.map((t, i) => t && t.title ? `<option value="${i}">No.${i + 1}：${esc(t.title)}</option>` : "").join("")}</select></div>
      <div class="field wide"><label>タイトル</label><input name="title" id="mail-title" required></div>
      <div class="field wide"><label>本文</label><textarea name="body" id="mail-body-in" rows="8" required></textarea></div>
    </div>
    <button class="btn" type="submit">配信する（疑似実行）</button><span class="saved-flash" id="mail-flash"></span>
    <p class="hint">送信は疑似実行です。実際のメールは送信されません。</p>
  </form>`;
  document.getElementById("mail-tplsel").addEventListener("change", (e) => {
    const t = tpls[Number(e.target.value)];
    if (!t) return;
    document.getElementById("mail-title").value = t.title || "";
    document.getElementById("mail-body-in").value = t.body || "";
  });
  document.getElementById("mail-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const all = loadJSON(LS_MAILPOSTS, {});
    const list = all[shop.id] || [];
    const customers = allCustomers(shop.id).length;
    list.unshift({ id: uid("ML"), title: String(fd.get("title") || "").trim(), body: String(fd.get("body") || "").trim(), at: String(fd.get("at") || "").replace("T", " ") || new Date().toLocaleString("ja-JP"), sentCount: customers, createdAt: new Date().toISOString() });
    all[shop.id] = list;
    saveJSON(LS_MAILPOSTS, all);
    state.tab.mail = "list";
    renderApp();
  });
}
function mailTemplates(el, cur) {
  const shop = cur.base;
  const tpls = loadJSON(LS_MAILTPL, {})[shop.id] || [];
  el.innerHTML = `<div class="panel"><h3 style="margin-top:0">テンプレート（番号スロット）</h3>
  <p class="hint" style="margin:0 0 10px">よく使う文面を番号付きで保存しておけます。新規投稿で読み込めます。</p>
  ${Array.from({ length: 5 }, (_, i) => { const t = tpls[i] || {}; return `<form class="tpl-form" data-tpl="${i}">
    <div class="form-grid">
      <div class="field"><label>No.${i + 1} タイトル</label><input name="title" value="${esc(t.title || "")}"></div>
      <div class="field wide"><label>本文</label><textarea name="body" rows="3">${esc(t.body || "")}</textarea></div>
    </div>
    <button class="btn sub small" type="submit">No.${i + 1} を保存</button>
  </form>`; }).join("")}
  <span class="saved-flash" id="tpl-flash"></span></div>`;
  el.querySelectorAll(".tpl-form").forEach((f) => f.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const all = loadJSON(LS_MAILTPL, {});
    const arr = all[shop.id] || [];
    arr[Number(f.dataset.tpl)] = { title: String(fd.get("title") || "").trim(), body: String(fd.get("body") || "").trim() };
    all[shop.id] = arr;
    saveJSON(LS_MAILTPL, all);
    document.getElementById("tpl-flash").textContent = "保存しました";
  }));
}
function mailBenefit(el, cur) {
  const shop = cur.base;
  const b = loadJSON(LS_MAILBENEFIT, {})[shop.id] || { before: "", after: "" };
  el.innerHTML = `<form class="panel" id="benefit-form">
    <h3 style="margin-top:0">メール特典内容</h3>
    <p class="hint" style="margin:0 0 10px">メール登録の前後でお客様に表示する特典文面です（このブラウザ内に保存）。</p>
    <div class="form-grid">
      <div class="field wide"><label>登録前の文面</label><textarea name="before" rows="4">${esc(b.before || "")}</textarea></div>
      <div class="field wide"><label>登録後の文面</label><textarea name="after" rows="4">${esc(b.after || "")}</textarea></div>
    </div>
    <button class="btn" type="submit">保存する</button><span class="saved-flash" id="benefit-flash"></span>
  </form>`;
  document.getElementById("benefit-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const all = loadJSON(LS_MAILBENEFIT, {});
    all[shop.id] = { before: String(fd.get("before") || "").trim(), after: String(fd.get("after") || "").trim() };
    saveJSON(LS_MAILBENEFIT, all);
    document.getElementById("benefit-flash").textContent = "保存しました";
  });
}

/* ---------- 予約・料金設定（v28） ---------- */
function feeSettingsOf(shop) {
  const saved = loadJSON(LS_FEESET, {})[shop.id];
  if (saved) return saved;
  const fees = {};
  (shop.fees || []).forEach((f) => { fees[ja(f.label, "")] = ja(f.value, ""); });
  return {
    courseNote: shop.priceNote ? ja(shop.priceNote, "") : "",
    options: (shop.options || []).map((o) => ({ price: o.price, items: (o.items || []).join("、") })),
    optionsNote: shop.optionsNote ? ja(shop.optionsNote, "") : "",
    travel: shop.prices && shop.prices.travel != null ? String(shop.prices.travel) : "",
    travelNote: "",
    membership: fees["入会金"] || "",
    nomination: fees["指名料"] || "",
    meeting: "", service: "",
    notify: { newBooking: true, cancel: true, review: false },
    managerPwSet: false,
    /* v70: 外国人ゲスト対応（初期値は公開データ。公開情報で確認済みの
       店舗だけが "ok" で入っている） */
    intlGuests: shop.intlGuests === "ok",
    intlLangSupport: shop.intlSupport === "ok",
  };
}
function saveFeeSettings(shopId, s) {
  const all = loadJSON(LS_FEESET, {});
  all[shopId] = s;
  saveJSON(LS_FEESET, all);
}
function viewSettings(el, cur) {
  const tab = tabOf("feeset", "fees");
  el.innerHTML = `<h2>予約・料金設定</h2>
  <p class="notice">設定の保存先は<strong>このブラウザ内（localStorage）のみ</strong>です。公開サイトの料金・店舗情報は変更されません（初期値は公開データ）。<br>※ 権限（スタッフ／リーダー／オーナー）によるメニューの切り分けは、この端末の画面表示上の疑似制御です。実運用では別途アカウント管理が必要です。文字サイズはサイドバー下部の「文字サイズ」からいつでも変更できます。</p>
  ${tabsHTML("feeset", [["fees", "料金・入会金・指名料"], ["options", "オプション・交通費"], ["places", "待ち合わせ・サービス場所"], ["notify", "通知設定"], ["intl", "外国人ゲスト対応"], ["limited", "会員限定コンテンツ"], ["pw", "マネージャパスワード"]], tab)}
  <div id="feeset-body"></div>`;
  wireTabs(el, renderApp);
  const body = document.getElementById("feeset-body");
  const shop = cur.base;
  const s = feeSettingsOf(shop);
  if (tab === "fees") {
    body.innerHTML = `<form class="panel" id="fs-form">
      <div class="form-grid">
        <div class="field"><label>入会金</label><input name="membership" value="${esc(s.membership || "")}" placeholder="例：1,000円"></div>
        <div class="field"><label>指名料</label><input name="nomination" value="${esc(s.nomination || "")}" placeholder="例：1,000円〜"></div>
        <div class="field wide"><label>料金に関する注記</label><textarea name="courseNote">${esc(s.courseNote || "")}</textarea></div>
      </div>
      <p class="hint">コース料金そのものは「料金表」画面で編集します。</p>
      <button class="btn" type="submit">保存する</button><span class="saved-flash" id="fs-flash"></span>
    </form>`;
    document.getElementById("fs-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const now = feeSettingsOf(shop);
      now.membership = String(fd.get("membership") || "").trim();
      now.nomination = String(fd.get("nomination") || "").trim();
      now.courseNote = String(fd.get("courseNote") || "").trim();
      saveFeeSettings(shop.id, now);
      document.getElementById("fs-flash").textContent = "保存しました";
    });
  } else if (tab === "options") {
    body.innerHTML = `<form class="panel" id="fs-form">
      <h3 style="margin-top:0">オプション（価格帯ごと）</h3>
      ${(s.options || []).map((o, i) => `<div class="form-grid" style="margin-bottom:8px">
        <div class="field"><label>価格（円）</label><input name="oprice${i}" type="number" min="0" step="100" value="${o.price}"></div>
        <div class="field"><label>項目（読点区切り）</label><input name="oitems${i}" value="${esc(o.items || "")}"></div>
      </div>`).join("")}
      <div class="form-grid">
        <div class="field"><label>交通費（円・目安）</label><input name="travel" value="${esc(s.travel || "")}" placeholder="例：0〜3,000"></div>
        <div class="field wide"><label>交通費・オプションの注記</label><textarea name="travelNote">${esc(s.travelNote || s.optionsNote || "")}</textarea></div>
      </div>
      <button class="btn" type="submit">保存する</button><span class="saved-flash" id="fs-flash"></span>
    </form>`;
    document.getElementById("fs-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const now = feeSettingsOf(shop);
      now.options = (now.options || []).map((o, i) => ({ price: Number(fd.get("oprice" + i)) || 0, items: String(fd.get("oitems" + i) || "").trim() }));
      now.travel = String(fd.get("travel") || "").trim();
      now.travelNote = String(fd.get("travelNote") || "").trim();
      saveFeeSettings(shop.id, now);
      document.getElementById("fs-flash").textContent = "保存しました";
    });
  } else if (tab === "places") {
    body.innerHTML = `<form class="panel" id="fs-form">
      <div class="form-grid">
        <div class="field wide"><label>待ち合わせ場所</label><textarea name="meeting" placeholder="例：最寄り駅の改札前など">${esc(s.meeting || "")}</textarea></div>
        <div class="field wide"><label>サービス場所</label><textarea name="service" placeholder="例：店舗／ホテル／自宅など">${esc(s.service || "")}</textarea></div>
      </div>
      <button class="btn" type="submit">保存する</button><span class="saved-flash" id="fs-flash"></span>
    </form>`;
    document.getElementById("fs-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const now = feeSettingsOf(shop);
      now.meeting = String(fd.get("meeting") || "").trim();
      now.service = String(fd.get("service") || "").trim();
      saveFeeSettings(shop.id, now);
      document.getElementById("fs-flash").textContent = "保存しました";
    });
  } else if (tab === "notify") {
    const n = s.notify || {};
    body.innerHTML = `<form class="panel" id="fs-form">
      <h3 style="margin-top:0">通知設定</h3>
      ${[["newBooking", "新しい予約が入ったら通知する"], ["cancel", "キャンセルがあったら通知する"], ["review", "新しい口コミが投稿されたら通知する"]].map(([k, l]) => `<p><label class="switch"><input type="checkbox" name="${k}" ${n[k] ? "checked" : ""}><span class="track"></span></label> ${l}</p>`).join("")}
      <p class="hint">通知は現在、この管理画面内でのお知らせ表示のみです（外部へのメール送信は行いません）。</p>
      <button class="btn" type="submit">保存する</button><span class="saved-flash" id="fs-flash"></span>
    </form>`;
    document.getElementById("fs-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const now = feeSettingsOf(shop);
      now.notify = { newBooking: !!fd.get("newBooking"), cancel: !!fd.get("cancel"), review: !!fd.get("review") };
      saveFeeSettings(shop.id, now);
      document.getElementById("fs-flash").textContent = "保存しました";
    });
  } else if (tab === "intl") {
    /* v70: 外国人ゲスト対応。公開サイトのバッジと「外国人ゲスト歓迎
       （確認済み）」絞り込みの元データ。確認できないのにONにすると
       事実と違う表示になるため、注意書きを必ず添える。 */
    body.innerHTML = `<form class="panel" id="fs-form">
      <h3 style="margin-top:0">外国人ゲスト対応</h3>
      <p class="notice" style="margin:0 0 10px">この設定は公開サイトの店舗カード・店舗ページのバッジと、店舗検索の「外国人ゲスト歓迎（確認済み）」絞り込みに使われます。<strong>実際に対応できる場合だけONにしてください。</strong>確認が取れていない状態でONにすると、来店した外国人ゲストとのトラブルの原因になります。初期値は公開データの確認済み情報です。</p>
      <p><label class="switch"><input type="checkbox" name="intlGuests" ${s.intlGuests ? "checked" : ""}><span class="track"></span></label> 外国人ゲスト歓迎（現在：<strong>${s.intlGuests ? "対応可" : "未確認"}</strong>）</p>
      <p><label class="switch"><input type="checkbox" name="intlLangSupport" ${s.intlLangSupport ? "checked" : ""}><span class="track"></span></label> 外国語（英語など）対応（現在：<strong>${s.intlLangSupport ? "対応可" : "未確認"}</strong>）</p>
      <p class="hint">この設定はこのブラウザ内（localStorage）に保存されます。<strong>公開サイトへの反映は、「公開反映用エクスポート」のJSONを公開データへ適用した時点</strong>で行われます。</p>
      <button class="btn" type="submit">保存する</button><span class="saved-flash" id="fs-flash"></span>
    </form>`;
    document.getElementById("fs-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const now = feeSettingsOf(shop);
      now.intlGuests = !!fd.get("intlGuests");
      now.intlLangSupport = !!fd.get("intlLangSupport");
      saveFeeSettings(shop.id, now);
      document.getElementById("fs-flash").textContent = "保存しました";
    });
  } else if (tab === "limited") {
    const enabled = limitedShopEnabled(shop);
    const casts = allCasts(shop.id);
    const optInCount = casts.filter((c) => limitedCastOptIn(c)).length;
    body.innerHTML = `<div class="panel">
      <h3 style="margin-top:0">会員限定コンテンツ（店舗マスタースイッチ）</h3>
      <p class="notice" style="margin:0 0 10px">会員限定コンテンツは、<strong>このスイッチがONで、かつキャスト本人が参加を希望した（オプトインした）場合だけ</strong>、そのキャストの個別ページに「会員限定」セクションが表示されます。ブランド方針などで店舗として行わない場合は、ここをOFFのままにしてください（初期状態はOFFです）。</p>
      <p><label class="switch"><input type="checkbox" id="limited-master" ${enabled ? "checked" : ""}><span class="track"></span></label> 会員限定コンテンツを有効にする（現在：<strong>${enabled ? "ON" : "OFF"}</strong>）</p>
      <p class="hint">参加中のキャスト：${optInCount} 名 ／ 在籍 ${casts.length} 名（1人ずつの参加設定は「キャスト情報 ＞ 会員限定」タブで行います）。<br>この設定はこのブラウザ内（localStorage）に保存されます。<strong>公開サイトへの反映は、「公開反映用エクスポート」（設定＞API連携設定）のJSONを公開データへ適用した時点</strong>で行われます。</p>
    </div>`;
    document.getElementById("limited-master").addEventListener("change", (e) => {
      setLimitedShopEnabled(shop.id, e.target.checked);
      renderApp();
    });
  } else {
    body.innerHTML = `<form class="panel" id="fs-form">
      <h3 style="margin-top:0">マネージャパスワード</h3>
      <p class="hint" style="margin:0 0 10px">予約管理の重要な操作を保護するためのパスワードです（ダミー実装：このブラウザ内に設定有無のみを保存し、実際の認証には使用しません）。現在の状態：<strong>${s.managerPwSet ? "設定済み" : "未設定"}</strong></p>
      <div class="form-grid">
        <div class="field"><label>新しいパスワード</label><input name="pw" type="password" autocomplete="new-password"></div>
        <div class="field"><label>確認のため再入力</label><input name="pw2" type="password" autocomplete="new-password"></div>
      </div>
      <button class="btn" type="submit">パスワードを設定する</button>
      ${s.managerPwSet ? `<button class="btn sub" type="button" id="pw-clear">設定を解除する</button>` : ""}
      <span class="saved-flash" id="fs-flash"></span>
    </form>`;
    document.getElementById("fs-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const pw = String(fd.get("pw") || ""), pw2 = String(fd.get("pw2") || "");
      const flash = document.getElementById("fs-flash");
      if (pw.length < 4) { flash.textContent = "4文字以上で入力してください"; return; }
      if (pw !== pw2) { flash.textContent = "パスワードが一致しません"; return; }
      const now = feeSettingsOf(shop);
      now.managerPwSet = true;
      saveFeeSettings(shop.id, now);
      renderApp();
    });
    const clr = document.getElementById("pw-clear");
    if (clr) clr.addEventListener("click", () => {
      const now = feeSettingsOf(shop);
      now.managerPwSet = false;
      saveFeeSettings(shop.id, now);
      renderApp();
    });
  }
}

/* ---------- サポート問い合わせ（v28） ---------- */
const INQUIRY_CATS = ["掲載内容の修正", "料金・出勤について", "予約・システムについて", "その他"];
function viewInquiry(el, cur) {
  const shop = cur.base;
  const list = (loadJSON(LS_INQUIRIES, {})[shop.id] || []);
  el.innerHTML = `<h2>サポート問い合わせ</h2>
  <p class="notice"><strong>送信は疑似実行です。</strong>実際の送信は行われず、内容はこのブラウザ内（localStorage）に保存されます。緊急のご用件は「運営への相談」もご利用ください。</p>
  <form class="panel" id="inq-form">
    <div class="form-grid">
      <div class="field"><label>店舗名</label><input value="${esc(ja(shop.name, shop.id))}" disabled></div>
      <div class="field"><label>担当者名</label><input name="person" required></div>
      <div class="field"><label>問い合わせ項目</label><select name="cat">${INQUIRY_CATS.map((c) => `<option>${c}</option>`).join("")}</select></div>
      <div class="field"><label>連絡方法</label><select name="via"><option>メール</option><option>電話</option><option>どちらでも</option></select></div>
      <div class="field"><label>連絡先</label><input name="contact" placeholder="メールアドレスまたは電話番号"></div>
      <div class="field wide"><label>件名</label><input name="subject" required></div>
      <div class="field wide"><label>お問い合わせ内容</label><textarea name="body" rows="6" required></textarea></div>
    </div>
    <button class="btn" type="submit">送信する（疑似実行）</button><span class="saved-flash" id="inq-flash"></span>
  </form>
  <div class="panel"><h3 style="margin-top:0">問い合わせ履歴（${list.length}件）</h3>
  ${list.length ? list.map((q) => `<div class="review-item"><span class="badge gray">受付済み（疑似）</span> <strong>${esc(q.subject)}</strong><div class="meta">${esc(fmtDateTime(q.createdAt))} ／ ${esc(q.cat)} ／ 担当：${esc(q.person)}</div><p style="margin:6px 0 0">${esc(q.body)}</p></div>`).join("") : `<p class="empty">まだ問い合わせはありません。</p>`}
  </div>`;
  document.getElementById("inq-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const all = loadJSON(LS_INQUIRIES, {});
    const arr = all[shop.id] || [];
    arr.unshift({ id: uid("IQ"), person: String(fd.get("person") || "").trim(), cat: String(fd.get("cat") || ""), via: String(fd.get("via") || ""), contact: String(fd.get("contact") || "").trim(), subject: String(fd.get("subject") || "").trim(), body: String(fd.get("body") || "").trim(), createdAt: new Date().toISOString() });
    all[shop.id] = arr;
    saveJSON(LS_INQUIRIES, all);
    renderApp();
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
  const pub = buildPublishExport(shop);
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
    <h3 style="margin-top:0">公開データへの反映用エクスポート（v39）</h3>
    <p style="margin-top:0">口コミの削除・承認状態・返信、キャスト追加、店舗ブログ、店舗ニュース（お知らせ）など、この管理画面で行った変更をまとめたJSONです。<strong>公開サイトへの反映は、このJSONを公開データへ適用した時点</strong>で行われます（この画面の操作だけでは公開データは変わりません）。</p>
    <p class="hint">現在の変更内容：口コミ削除 ${pub.counts.deletedReviews} 件 ／ 口コミの状態・返信 ${pub.counts.reviewStates} 件 ／ 手動登録の口コミ ${pub.counts.addedReviews} 件 ／ 追加キャスト ${pub.counts.addedCasts} 名 ／ ブログ公開 ${pub.counts.blogPublished} 件 ／ ニュース ${pub.counts.news} 件</p>
    <div class="st-row"><button class="btn" type="button" id="pub-export">反映用JSONをダウンロード</button><span class="saved-flash" id="pub-flash"></span></div>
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
  document.getElementById("pub-export").addEventListener("click", () => { downloadPublishExport(shop); flash("pub-flash", "ダウンロードしました"); });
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

/* ---------- 通報・相談の共有ストレージ（v23） ----------
   /owner/ と同じキーを使うことで、同一ブラウザ内では店舗側の送信が運営側の受信箱に表示される。
   実サーバーは無いため、別端末・別ブラウザとは共有されない（画面内に注記）。 */
/* ---------- 店舗ブログ（v39：CMS） ----------
   店舗が自分で投稿するブログ。タイトル・本文・画像・公開／下書きを管理し、
   一覧で編集・削除できる。保存はブラウザ内で、管理画面内は即時反映。
   公開サイトの店舗ページには「店舗ブログ」欄があり、公開データ側に
   data/shop-content.json の blog[shopId] が入ると表示される（器は公開側に実装済み）。
   公開への反映は公開反映用エクスポートのJSON適用時点。 */
function viewBlog(el, cur) {
  const shop = cur.base;
  const posts = blogPosts(shop.id);
  const editing = state.blogEdit ? posts.find((p) => p.id === state.blogEdit) : null;
  let pendingImage = editing ? (editing.image || "") : "";
  const published = posts.filter((p) => p.status === "published");
  el.innerHTML = `<h2>店舗ブログ</h2>
  <p class="notice">店舗ブログの投稿画面です。保存はこのブラウザ内で、管理画面内では即時に反映されます。<strong>公開サイトの店舗ページへの掲載は、「公開反映用エクスポート」のJSONを公開データへ適用した時点</strong>で行われます（店舗ページ側のブログ表示欄は用意済みです）。</p>
  <form class="panel" id="blog-form">
    <h3 style="margin-top:0">${editing ? "記事を編集" : "新規投稿"}</h3>
    <div class="form-grid">
      <div class="field wide"><label>タイトル</label><input name="title" required placeholder="記事のタイトル" value="${esc(editing ? editing.title : "")}"></div>
      <div class="field wide"><label>本文</label><textarea name="body" rows="8" required placeholder="本文を入力">${esc(editing ? editing.body : "")}</textarea></div>
      <div class="field wide"><label>画像（任意・端末から選択）</label>
        <input type="file" id="blog-image" accept="image/*">
        <div class="photo-preview">${pendingImage ? `<img src="${esc(pendingImage)}" alt="">` : `<span class="hint">未選択</span>`}</div>
      </div>
      <div class="field"><label>状態</label><select name="status"><option value="published" ${editing && editing.status === "published" ? "selected" : ""}>公開</option><option value="draft" ${editing && editing.status === "draft" ? "selected" : ""}>下書き</option></select></div>
    </div>
    <button class="btn" type="submit">${editing ? "更新する" : "投稿する"}</button>
    ${editing ? `<button class="btn sub" type="button" id="blog-cancel">編集をやめる</button>` : ""}
    <span class="saved-flash" id="blog-flash"></span>
  </form>
  <div class="panel"><h3 style="margin-top:0">投稿一覧（${posts.length}件／公開 ${published.length}件）</h3>
  ${posts.length ? posts.map((p) => `<div class="cms-item">
      ${p.image ? `<img class="cms-thumb" src="${esc(p.image)}" alt="">` : ""}
      <div class="cms-main"><div class="cms-head"><strong>${esc(p.title)}</strong> <span class="badge ${p.status === "published" ? "ok" : "gray"}">${p.status === "published" ? "公開" : "下書き"}</span></div>
      <div class="meta">${esc((p.updatedAt || p.createdAt || "").slice(0, 10))}</div>
      <p>${esc(String(p.body || "").slice(0, 140))}${String(p.body || "").length > 140 ? "…" : ""}</p></div>
      <div class="cms-btns">
        <button type="button" class="btn sub small" data-blogedit="${esc(p.id)}">編集</button>
        <button type="button" class="btn sub small" data-blogtoggle="${esc(p.id)}">${p.status === "published" ? "下書きに戻す" : "公開する"}</button>
        <button type="button" class="btn sub small danger" data-blogdel="${esc(p.id)}">削除</button>
      </div>
    </div>`).join("") : `<p class="empty">まだ投稿がありません。</p>`}
  </div>
  ${published.length ? `<div class="panel"><h3 style="margin-top:0">公開ページでの見え方（イメージ）</h3>
    ${published.map((p) => `<article class="blog-preview"><h4>${esc(p.title)}</h4><div class="meta">${esc((p.updatedAt || p.createdAt || "").slice(0, 10))}</div>${p.image ? `<img src="${esc(p.image)}" alt="">` : ""}<p>${esc(p.body || "")}</p></article>`).join("")}
  </div>` : ""}`;
  const imgInput = document.getElementById("blog-image");
  if (imgInput) imgInput.addEventListener("change", () => {
    fileToDataURL(imgInput, 720, (dataUrl) => {
      pendingImage = dataUrl;
      const prev = el.querySelector(".photo-preview");
      if (prev) prev.innerHTML = dataUrl ? `<img src="${dataUrl}" alt="">` : `<span class="hint">読み込めませんでした</span>`;
    });
  });
  const cancel = document.getElementById("blog-cancel");
  if (cancel) cancel.addEventListener("click", () => { state.blogEdit = null; renderApp(); });
  document.getElementById("blog-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const title = String(fd.get("title") || "").trim();
    const body = String(fd.get("body") || "").trim();
    if (!title || !body) return;
    const now = new Date().toISOString();
    if (editing) {
      saveBlogPosts(shop.id, posts.map((p) => p.id === editing.id ? { ...p, title, body, image: pendingImage, status: String(fd.get("status") || "published"), updatedAt: now } : p));
      state.blogEdit = null;
    } else {
      saveBlogPosts(shop.id, [{ id: uid("BLG"), title, body, image: pendingImage, status: String(fd.get("status") || "published"), createdAt: now, updatedAt: now }, ...posts]);
    }
    renderApp();
  });
  el.querySelectorAll("[data-blogedit]").forEach((b) => b.addEventListener("click", () => { state.blogEdit = b.dataset.blogedit; renderApp(); window.scrollTo(0, 0); }));
  el.querySelectorAll("[data-blogtoggle]").forEach((b) => b.addEventListener("click", () => {
    saveBlogPosts(shop.id, blogPosts(shop.id).map((p) => p.id === b.dataset.blogtoggle ? { ...p, status: p.status === "published" ? "draft" : "published", updatedAt: new Date().toISOString() } : p));
    renderApp();
  }));
  el.querySelectorAll("[data-blogdel]").forEach((b) => b.addEventListener("click", () => {
    if (state.blogEdit === b.dataset.blogdel) state.blogEdit = null;
    saveBlogPosts(shop.id, blogPosts(shop.id).filter((p) => p.id !== b.dataset.blogdel));
    renderApp();
  }));
}

/* ---------- 店舗ニュース／お知らせ（v39：CMS化） ----------
   店舗ページのヘッダー付近のお知らせ欄に出る内容を、CMS感覚で管理する。
   タイトル・本文・画像（任意）・公開期間・ピン留め・下書き・並び替えに対応。
   保存はブラウザ内で、管理画面内は即時反映。公開側のお知らせ欄は shops.json の
   notices が元データで、本画面の内容は公開反映用エクスポートで notices 形式に
   書き出され、適用された時点で公開へ反映される。 */
function viewNews(el, cur) {
  const shop = cur.base;
  const posts = newsPosts(shop.id);
  const editing = state.newsEdit ? posts.find((p) => p.id === state.newsEdit) : null;
  let pendingImage = editing ? (editing.image || "") : "";
  const active = activeNews(shop.id);
  const publicNotices = Array.isArray(shop.notices) ? shop.notices : [];
  el.innerHTML = `<h2>お知らせ（店舗ニュース）</h2>
  <p class="notice">店舗ページのヘッダー付近にある「お知らせ」欄の管理画面です。保存はこのブラウザ内で、下のプレビューに即時反映されます。<strong>公開サイトへの反映は、「公開反映用エクスポート」のJSONを公開データ（shops.json の notices）へ適用した時点</strong>で行われます。</p>
  <form class="panel" id="news-form">
    <h3 style="margin-top:0">${editing ? "お知らせを編集" : "お知らせを投稿"}</h3>
    <div class="form-grid">
      <div class="field wide"><label>タイトル</label><input name="title" required placeholder="お知らせのタイトル" value="${esc(editing ? editing.title : "")}"></div>
      <div class="field wide"><label>本文</label><textarea name="body" rows="5" placeholder="本文（任意）">${esc(editing ? editing.body : "")}</textarea></div>
      <div class="field wide"><label>画像（任意・端末から選択）</label>
        <input type="file" id="news-image" accept="image/*">
        <div class="photo-preview">${pendingImage ? `<img src="${esc(pendingImage)}" alt="">` : `<span class="hint">未選択</span>`}</div>
      </div>
      <div class="field"><label>公開開始日（任意）</label><input name="startAt" type="date" value="${esc(editing ? (editing.startAt || "").slice(0, 10) : "")}"></div>
      <div class="field"><label>公開終了日（任意）</label><input name="endAt" type="date" value="${esc(editing ? (editing.endAt || "").slice(0, 10) : "")}"></div>
      <div class="field"><label>状態</label><select name="status"><option value="published" ${editing && editing.status === "published" ? "selected" : ""}>公開</option><option value="draft" ${editing && editing.status === "draft" ? "selected" : ""}>下書き</option></select></div>
      <div class="field"><label>ピン留め</label><label class="switch"><input type="checkbox" name="pin" ${editing && editing.pin ? "checked" : ""}><span class="track"></span></label> <span class="hint">一覧の先頭に固定します</span></div>
    </div>
    <button class="btn" type="submit">${editing ? "更新する" : "投稿する"}</button>
    ${editing ? `<button class="btn sub" type="button" id="news-cancel">編集をやめる</button>` : ""}
  </form>
  <div class="panel"><h3 style="margin-top:0">お知らせ一覧（${posts.length}件）</h3>
  <p class="hint" style="margin:0 0 10px">↑↓で並び替えできます（公開側の表示順の元になります）。ピン留めは並び順より優先して先頭に出ます。</p>
  ${posts.length ? posts.map((p, i) => `<div class="cms-item">
      ${p.image ? `<img class="cms-thumb" src="${esc(p.image)}" alt="">` : ""}
      <div class="cms-main"><div class="cms-head"><strong>${esc(p.title)}</strong>
        <span class="badge ${p.status === "published" ? "ok" : "gray"}">${p.status === "published" ? "公開" : "下書き"}</span>
        ${p.pin ? `<span class="badge demo">ピン留め</span>` : ""}</div>
      <div class="meta">${p.startAt ? esc(p.startAt.slice(0, 10)) + "〜" : ""}${p.endAt ? "〜" + esc(p.endAt.slice(0, 10)) : ""}</div>
      <p>${esc(String(p.body || "").slice(0, 120))}${String(p.body || "").length > 120 ? "…" : ""}</p></div>
      <div class="cms-btns">
        <button type="button" class="btn sub small" data-newsmove="-1" data-id="${esc(p.id)}" ${i === 0 ? "disabled" : ""}>↑</button>
        <button type="button" class="btn sub small" data-newsmove="1" data-id="${esc(p.id)}" ${i === posts.length - 1 ? "disabled" : ""}>↓</button>
        <button type="button" class="btn sub small" data-newsedit="${esc(p.id)}">編集</button>
        <button type="button" class="btn sub small danger" data-newsdel="${esc(p.id)}">削除</button>
      </div>
    </div>`).join("") : `<p class="empty">まだお知らせがありません。</p>`}
  </div>
  <div class="panel"><h3 style="margin-top:0">店舗ページのお知らせ欄プレビュー（管理画面の投稿分）</h3>
  ${active.length ? `<ul class="notice-list">${active.map((p) => `<li><time>${esc((p.startAt || p.createdAt || "").slice(0, 10))}</time> <span>${p.pin ? "📌 " : ""}${esc(p.title)}</span></li>`).join("")}</ul>` : `<p class="empty">現在、公開期間中のお知らせはありません。</p>`}
  ${publicNotices.length ? `<h3>現在の公開データのお知らせ（参考）</h3><ul class="notice-list">${publicNotices.slice(0, 5).map((n) => `<li><time>${esc(n.date || "")}</time> <span>${esc(ja(n.title, ""))}</span></li>`).join("")}</ul>` : ""}
  </div>`;
  const imgInput = document.getElementById("news-image");
  if (imgInput) imgInput.addEventListener("change", () => {
    fileToDataURL(imgInput, 720, (dataUrl) => {
      pendingImage = dataUrl;
      const prev = el.querySelector(".photo-preview");
      if (prev) prev.innerHTML = dataUrl ? `<img src="${dataUrl}" alt="">` : `<span class="hint">読み込めませんでした</span>`;
    });
  });
  const cancel = document.getElementById("news-cancel");
  if (cancel) cancel.addEventListener("click", () => { state.newsEdit = null; renderApp(); });
  document.getElementById("news-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const title = String(fd.get("title") || "").trim();
    if (!title) return;
    const now = new Date().toISOString();
    const rec = {
      title, body: String(fd.get("body") || "").trim(), image: pendingImage,
      startAt: String(fd.get("startAt") || ""), endAt: String(fd.get("endAt") || ""),
      pin: fd.get("pin") === "on", status: String(fd.get("status") || "published"), updatedAt: now,
    };
    if (editing) {
      saveNewsPosts(shop.id, posts.map((p) => p.id === editing.id ? { ...p, ...rec } : p));
      state.newsEdit = null;
    } else {
      saveNewsPosts(shop.id, [{ id: uid("NWS"), createdAt: now, ...rec }, ...posts]);
    }
    renderApp();
  });
  el.querySelectorAll("[data-newsedit]").forEach((b) => b.addEventListener("click", () => { state.newsEdit = b.dataset.newsedit; renderApp(); window.scrollTo(0, 0); }));
  el.querySelectorAll("[data-newsdel]").forEach((b) => b.addEventListener("click", () => {
    if (state.newsEdit === b.dataset.newsdel) state.newsEdit = null;
    saveNewsPosts(shop.id, newsPosts(shop.id).filter((p) => p.id !== b.dataset.newsdel));
    renderApp();
  }));
  el.querySelectorAll("[data-newsmove]").forEach((b) => b.addEventListener("click", () => {
    const list = newsPosts(shop.id);
    const idx = list.findIndex((p) => p.id === b.dataset.id);
    const to = idx + Number(b.dataset.newsmove);
    if (idx < 0 || to < 0 || to >= list.length) return;
    [list[idx], list[to]] = [list[to], list[idx]];
    saveNewsPosts(shop.id, list);
    renderApp();
  }));
}

function loadReports() { const v = loadJSON(LS_REPORTS, []); return Array.isArray(v) ? v : []; }
function saveReports(list) { saveJSON(LS_REPORTS, list); }
function loadThreads() { const v = loadJSON(LS_THREADS, {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
function saveThreads(t) { saveJSON(LS_THREADS, t); }
function fmtDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return (d.getMonth() + 1) + "/" + d.getDate() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}
const REPORT_TYPES = { review: "口コミ", cast: "キャスト情報", other: "その他" };
const REPORT_REASONS = ["虚偽情報", "権利侵害", "不適切な表現", "その他"];
const AUTO_REPLY_TEXT = "お問い合わせありがとうございます。FUZOX運営です。内容を確認のうえ、営業時間内（10:00〜19:00）に担当者より回答いたします。違反など緊急のご用件は、優先して確認しています。";

/* ---------- アナリティクス（v23） ----------
   売上・PV・決済は実測データが存在しないため、店舗IDと日付から決定的に生成するサンプル系列で表示する
   （同じ店舗・同じ日付では常に同じ値。画面内にサンプル表示の注記を必須とする）。
   口コミ・日記・お気に入り・予約（このブラウザ内）は実データ集計。 */
function seedHash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shopTicket(shop, casts) {
  const course = Number(shop.prices && shop.prices.course);
  const nomination = Number(shop.prices && shop.prices.nomination) || 0;
  if (Number.isFinite(course) && course > 0) return course + nomination;
  const castPrices = casts.map((c) => Number(c.prices && c.prices.course)).filter((n) => Number.isFinite(n) && n > 0);
  if (castPrices.length) return Math.round(castPrices.reduce((a, b) => a + b, 0) / castPrices.length);
  return 12000;
}
function analyticsSeries(shop, casts) {
  const shopRnd = mulberry32(seedHash("fuzox-analytics:" + shop.id));
  const actSum = casts.reduce((a, c) => a + (Number(c.activity && c.activity.week) || 0), 0);
  const weeklyBase = actSum > 0 ? actSum : Math.max(1, casts.length) * 320;
  const dailyBase = Math.max(30, weeklyBase / 7);
  const cvrBase = 0.006 + shopRnd() * 0.008;
  const cardRatio = 0.45 + shopRnd() * 0.25;
  const ticket = shopTicket(shop, casts);
  const dowFactor = [0.82, 0.78, 0.8, 0.86, 0.95, 1.18, 1.3];
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const date = addDays(new Date(), -i);
    const rnd = mulberry32(seedHash("fuzox-analytics:" + shop.id + ":" + dateKeyOf(date)));
    const pv = Math.round(dailyBase * dowFactor[date.getDay()] * (0.85 + rnd() * 0.3));
    const bookings = Math.max(0, Math.round(pv * cvrBase * (0.8 + rnd() * 0.45)));
    const dayTicket = ticket * (0.94 + rnd() * 0.12);
    const sales = Math.round(bookings * dayTicket);
    const cardCount = Math.min(bookings, Math.round(bookings * cardRatio * (0.9 + rnd() * 0.2)));
    const cardSales = Math.round(sales * cardRatio * (0.95 + rnd() * 0.1));
    days.push({ date, pv, bookings, sales, cardCount, cardSales });
  }
  return { days, cardRatio, ticket };
}
function castAttention(c) {
  const w = Number(c.activity && c.activity.week);
  if (Number.isFinite(w) && w > 0) return w;
  return (Number(c.rating) || 0) * 20 + (Number(c.reviewCount) || 0) * 5 + 30;
}
function seriesChartSVG(days) {
  const W = 680, H = 230, PL = 8, PR = 8, PT = 14, PB = 24;
  const iw = W - PL - PR, ih = H - PT - PB;
  const maxSales = Math.max(1, ...days.map((d) => d.sales));
  const maxPv = Math.max(1, ...days.map((d) => d.pv));
  const maxBk = Math.max(1, ...days.map((d) => d.bookings));
  const x = (i) => PL + (days.length <= 1 ? iw / 2 : (i / (days.length - 1)) * iw);
  const yS = (v) => PT + ih - (v / maxSales) * ih;
  const yP = (v) => PT + ih - (v / maxPv) * ih;
  const yB = (v) => PT + ih - (v / maxBk) * ih;
  const bw = Math.max(3, (iw / days.length) * 0.62);
  const bars = days.map((d, i) => `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${yS(d.sales).toFixed(1)}" width="${bw.toFixed(1)}" height="${(PT + ih - yS(d.sales)).toFixed(1)}" rx="2" fill="#d6336c" opacity="0.85"><title>${d.date.getMonth() + 1}/${d.date.getDate()} 売上 ${yen(d.sales)}</title></rect>`).join("");
  const line = (fn, color, dash) => `<polyline fill="none" stroke="${color}" stroke-width="2" ${dash ? `stroke-dasharray="5 3"` : ""} points="${days.map((d, i) => x(i).toFixed(1) + "," + fn(d).toFixed(1)).join(" ")}"/>`;
  const dots = days.map((d, i) => `<circle cx="${x(i).toFixed(1)}" cy="${yB(d.bookings).toFixed(1)}" r="2.4" fill="#b8860b"><title>${d.date.getMonth() + 1}/${d.date.getDate()} 予約 ${d.bookings}件</title></circle>`).join("");
  const step = days.length > 10 ? 5 : 1;
  const labels = days.map((d, i) => (i % step === 0 || i === days.length - 1) ? `<text x="${x(i).toFixed(1)}" y="${H - 6}" font-size="10" fill="#7a7186" text-anchor="middle">${d.date.getMonth() + 1}/${d.date.getDate()}</text>` : "").join("");
  return `<svg class="ana-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="売上・PV・予約の推移グラフ">
    <line x1="${PL}" y1="${PT + ih}" x2="${W - PR}" y2="${PT + ih}" stroke="#e3dde9"/>
    ${bars}${line((d) => yP(d.pv), "#22304a")}${line((d) => yB(d.bookings), "#b8860b", true)}${dots}${labels}
  </svg>
  <div class="ana-legend"><span><i style="background:#d6336c"></i>売上（棒）</span><span><i style="background:#22304a"></i>PV（線）</span><span><i style="background:#b8860b"></i>予約（破線）</span><span class="hint">各系列は目盛りを自動調整しています</span></div>`;
}
function diaryDateValue(str) {
  const m = String(str || "").match(/(\d{1,2})\/(\d{1,2})/);
  return m ? Number(m[1]) * 100 + Number(m[2]) : 0;
}
function buildHints(cur, casts) {
  const hints = [];
  const names = (list) => list.slice(0, 5).map((c) => esc(ja(c.name, c.id))).join("、") + (list.length > 5 ? " ほか" + (list.length - 5) + "名" : "");
  const fewPhotos = casts.filter((c) => ((c.media && c.media.photos) || []).length <= 1);
  if (fewPhotos.length) hints.push({ title: "写真が少ないキャストが " + fewPhotos.length + " 名います", body: "写真が0〜1枚のキャスト：" + names(fewPhotos) + "。写真を追加すると、プロフィールの閲覧や予約につながりやすくなります。" });
  const diary = shopDiary(cur.base.id);
  const postedIds = new Set(diary.all.map((d) => d.castId).filter(Boolean));
  const noDiary = casts.filter((c) => !postedIds.has(c.id));
  if (noDiary.length) hints.push({ title: "写メ日記の投稿がまだ無いキャストが " + noDiary.length + " 名います", body: "未投稿のキャスト：" + names(noDiary) + "。日記は新着表示や検索で見つけてもらうきっかけになります。週に数回の投稿から始めてみてください。" });
  const weights = casts.map(castAttention).sort((a, b) => a - b);
  const median = weights.length ? weights[Math.floor(weights.length / 2)] : 0;
  const hiddenGems = casts.filter((c) => (Number(c.rating) || 0) >= 4.7 && castAttention(c) < median);
  if (hiddenGems.length) hints.push({ title: "評価が高いのに注目度が低いキャストが " + hiddenGems.length + " 名います", body: "★4.7以上で、注目度（公開データの人気指標）が店舗中央値を下回るキャスト：" + names(hiddenGems) + "。日記の投稿や写真の追加で露出を増やすと、実力に見合った閲覧が期待できます。" });
  const noReviews = casts.filter((c) => (Number(c.reviewCount) || 0) === 0);
  if (noReviews.length) hints.push({ title: "口コミがまだ付いていないキャストが " + noReviews.length + " 名います", body: "対象：" + names(noReviews) + "。口コミは予約前の不安を下げる材料になります。利用後のお客様への声かけを検討してみてください。" });
  const workingNoPhoto = casts.filter((c) => isWorkingToday(c) && ((c.media && c.media.photos) || []).length === 0);
  if (workingNoPhoto.length) hints.push({ title: "本日出勤なのに写真が無いキャストが " + workingNoPhoto.length + " 名います", body: "対象：" + names(workingNoPhoto) + "。本日出勤の一覧で写真が無いと選ばれにくくなります。優先して写真を用意してください。" });
  return hints;
}
/* ---------- アクセス統計（v28：v23アナリティクスを再配置＋月次・キャスト別表） ---------- */
function viewAnalytics(el, cur) {
  const tab = tabOf("analytics", "summary");
  el.innerHTML = `<h2>アクセス統計</h2>
  <p class="notice">売上・PV・決済は実測データがないため<strong>サンプル表示</strong>です（店舗データから生成した決定的なサンプル系列。同じ店舗では常に同じ値）。口コミ・日記・お気に入り・予約（このブラウザ内）は実データの集計です。</p>
  ${tabsHTML("analytics", [["summary", "サマリー"], ["shop", "お店（月次）"], ["cast", "女の子"]], tab)}
  <div id="ana-body"></div>`;
  wireTabs(el, renderApp);
  const body = document.getElementById("ana-body");
  if (tab === "shop") analyticsShopMonth(body, cur);
  else if (tab === "cast") analyticsCastTable(body, cur);
  else analyticsSummary(body, cur);
}
function analyticsShopMonth(el, cur) {
  const shop = cur.base;
  const casts = shopCasts(shop.id);
  const { days } = analyticsSeries(shop, casts);
  const now = new Date();
  const monthDays = days.filter((d) => d.date.getMonth() === now.getMonth() && d.date.getFullYear() === now.getFullYear());
  const tot = monthDays.reduce((a, d) => ({ pv: a.pv + d.pv, bk: a.bk + d.bookings, sales: a.sales + d.sales }), { pv: 0, bk: 0, sales: 0 });
  el.innerHTML = `<div class="panel">
    <h3 style="margin-top:0">${now.getFullYear()}年${now.getMonth() + 1}月の日別推移 <span class="badge gray">サンプル</span></h3>
    <div class="st-row" style="margin-bottom:10px"><button class="btn sub" id="ana-csv">CSVダウンロード</button><span class="hint">当月合計：PV ${tot.pv.toLocaleString("ja-JP")} ／ 予約 ${tot.bk}件 ／ 売上 ${yen(tot.sales)}（すべてサンプル）</span></div>
    <div class="table-scroll"><table class="list"><thead><tr><th>日付</th><th>曜日</th><th>PV</th><th>予約</th><th>売上</th><th>クレカ決済</th></tr></thead><tbody>
    ${monthDays.map((d) => `<tr><td>${d.date.getMonth() + 1}/${d.date.getDate()}</td><td>${WEEKDAY_JA[d.date.getDay()]}</td><td>${d.pv.toLocaleString("ja-JP")}</td><td>${d.bookings}件</td><td>${yen(d.sales)}</td><td>${d.cardCount}件（${yen(d.cardSales)}）</td></tr>`).join("")}
    </tbody></table></div>
  </div>`;
  document.getElementById("ana-csv").addEventListener("click", () => {
    const lines = [["date", "weekday", "pv", "bookings", "sales", "card_count", "card_sales"].join(",")];
    monthDays.forEach((d) => lines.push([dateKeyOf(d.date), WEEKDAY_JA[d.date.getDay()], d.pv, d.bookings, d.sales, d.cardCount, d.cardSales].join(",")));
    downloadText("fuzox-access-" + shop.id + "-" + dateKeyOf(now).slice(0, 7) + ".csv", "\uFEFF" + lines.join("\r\n"), "text/csv");
  });
}
function analyticsCastTable(el, cur) {
  const shop = cur.base;
  const casts = shopCasts(shop.id);
  const { days } = analyticsSeries(shop, casts);
  const pv30 = days.reduce((a, d) => a + d.pv, 0);
  const bk30 = days.reduce((a, d) => a + d.bookings, 0);
  const wSum = casts.reduce((a, c) => a + castAttention(c), 0) || 1;
  const rows = casts.map((c) => ({
    c,
    pv: Math.round(pv30 * castAttention(c) / wSum),
    bk: Math.round(bk30 * castAttention(c) / wSum),
  })).sort((a, b) => b.pv - a.pv);
  el.innerHTML = `<div class="panel">
    <h3 style="margin-top:0">キャスト別アクセス（直近30日） <span class="badge gray">サンプル配分</span></h3>
    <p class="hint" style="margin:0 0 10px">PV・予約はサンプル系列の30日合計を、公開データの人気指標でキャスト別に配分した推定値です。評価・口コミ数は実データです。</p>
    <div class="st-row" style="margin-bottom:10px"><button class="btn sub" id="ana-cast-csv">CSVダウンロード</button></div>
    <div class="table-scroll"><table class="list"><thead><tr><th>#</th><th>キャスト</th><th>PV（推定）</th><th>予約（推定）</th><th>評価</th><th>口コミ</th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr><td><strong>${i + 1}</strong></td><td><span class="cast-cell">${castPhoto(r.c) ? `<img src="${esc(castPhoto(r.c))}" alt="">` : ""}<span><strong>${esc(ja(r.c.name, r.c.id))}</strong><br><span style="color:var(--adm-muted);font-size:12px">${esc(r.c.id)}</span></span></span></td><td>${r.pv.toLocaleString("ja-JP")}</td><td>${r.bk}件</td><td>★ ${r.c.rating ?? "—"}</td><td>${r.c.reviewCount ?? 0}件</td></tr>`).join("")}
    </tbody></table></div>
  </div>`;
  document.getElementById("ana-cast-csv").addEventListener("click", () => {
    const lines = [["rank", "cast_id", "cast_name", "pv_est", "bookings_est", "rating", "reviews"].join(",")];
    rows.forEach((r, i) => lines.push([i + 1, r.c.id, '"' + ja(r.c.name, r.c.id).replace(/"/g, '""') + '"', r.pv, r.bk, r.c.rating ?? "", r.c.reviewCount ?? 0].join(",")));
    downloadText("fuzox-access-cast-" + shop.id + ".csv", "\uFEFF" + lines.join("\r\n"), "text/csv");
  });
}

function analyticsSummary(el, cur) {
  const shop = cur.base;
  const casts = shopCasts(shop.id);
  const { days } = analyticsSeries(shop, casts);
  const range = state.analyticsRange === 30 ? 30 : 7;
  const shown = days.slice(-range);
  const today = days[days.length - 1];
  const monthDays = days.filter((d) => d.date.getMonth() === new Date().getMonth());
  const monthSales = monthDays.reduce((a, d) => a + d.sales, 0);
  const cvr = today.pv ? (today.bookings / today.pv) * 100 : 0;
  const rev = shopReviews(shop.id);
  const diary = shopDiary(shop.id);
  let wallet = null;
  try { wallet = JSON.parse(localStorage.getItem(WALLET_KEY)); } catch { wallet = null; }
  const castIds = new Set(casts.map((c) => c.id));
  const favCount = wallet && Array.isArray(wallet.favorites) ? wallet.favorites.filter((id) => castIds.has(id)).length : 0;
  const bookingsReal = shopReservations(shop.id);
  const bookingsRealTotal = bookingsReal.reduce((a, r) => a + (Number(r.price || r.total) || 0), 0);
  const pv7 = days.slice(-7).reduce((a, d) => a + d.pv, 0);
  const bk7 = days.slice(-7).reduce((a, d) => a + d.bookings, 0);
  const wSum = casts.reduce((a, c) => a + castAttention(c), 0) || 1;
  const castRows = casts.map((c) => ({
    c,
    pv: Math.round(pv7 * castAttention(c) / wSum),
    bk: Math.round(bk7 * castAttention(c) / wSum),
    photos: ((c.media && c.media.photos) || []).length,
  })).sort((a, b) => b.pv - a.pv).slice(0, 10);
  const hints = buildHints(cur, casts);
  const sampleBadge = `<span class="badge gray">サンプル</span>`;
  const realBadge = `<span class="badge ok">実データ</span>`;
  el.innerHTML = `  <p class="notice"><strong>アナリティクスはサンプル表示です（実測連携後に実データへ切替）。</strong>売上・PV・クレカ決済・推移グラフ・キャスト別PV/予約は、実測データがまだ無いため、店舗データから生成したサンプル系列で表示しています（同じ店舗では常に同じ値になります）。口コミ・日記・お気に入り・予約（このブラウザ内）は実データの集計です。</p>
  <div class="stat-grid">
    <div class="stat-card"><div class="num">${yen(today.sales)}</div><div class="lbl">本日の売上 ${sampleBadge}</div></div>
    <div class="stat-card"><div class="num">${yen(monthSales)}</div><div class="lbl">今月の売上（当月分） ${sampleBadge}</div></div>
    <div class="stat-card"><div class="num">${today.pv.toLocaleString("ja-JP")}</div><div class="lbl">本日の店舗ページPV ${sampleBadge}</div></div>
    <div class="stat-card"><div class="num">${today.bookings}<span class="unit">件</span></div><div class="lbl">本日の予約 ${sampleBadge}</div></div>
    <div class="stat-card"><div class="num">${cvr.toFixed(2)}<span class="unit">%</span></div><div class="lbl">コンバージョン率（PV→予約） ${sampleBadge}</div></div>
    <div class="stat-card"><div class="num">${today.cardCount}<span class="unit">件</span></div><div class="lbl">本日のクレカ決済（${yen(today.cardSales)}・全体の${today.bookings ? Math.round(today.cardCount / today.bookings * 100) : 0}%） ${sampleBadge}</div></div>
  </div>
  <div class="stat-grid" style="margin-top:12px">
    <div class="stat-card"><div class="num">${rev.count || rev.items.length}<span class="unit">件</span></div><div class="lbl">口コミ数（平均 ★ ${rev.rating ? Number(rev.rating).toFixed(1) : "—"}） ${realBadge}</div></div>
    <div class="stat-card"><div class="num">${diary.all.length}<span class="unit">件</span></div><div class="lbl">写メ日記 投稿数 ${realBadge}</div></div>
    <div class="stat-card"><div class="num">${favCount}<span class="unit">件</span></div><div class="lbl">お気に入り追加数（このブラウザ） ${realBadge}</div></div>
    <div class="stat-card"><div class="num">${bookingsReal.length}<span class="unit">件</span></div><div class="lbl">予約数（このブラウザ内${bookingsRealTotal ? "・" + yen(bookingsRealTotal) : ""}） ${realBadge}</div></div>
  </div>
  <h3>推移（売上・PV・予約）</h3>
  <div class="panel">
    <div class="ana-toggle">
      <button class="btn ${range === 7 ? "" : "sub"}" data-range="7">直近7日</button>
      <button class="btn ${range === 30 ? "" : "sub"}" data-range="30">直近30日</button>
      <span class="hint">期間合計：売上 ${yen(shown.reduce((a, d) => a + d.sales, 0))} ／ PV ${shown.reduce((a, d) => a + d.pv, 0).toLocaleString("ja-JP")} ／ 予約 ${shown.reduce((a, d) => a + d.bookings, 0)}件（すべてサンプル）</span>
    </div>
    ${seriesChartSVG(shown)}
  </div>
  <h3>キャスト別ランキング（直近7日）</h3>
  <div class="panel">
    <p class="hint" style="margin:0 0 10px">PV・予約はサンプル系列の7日合計を、公開データの人気指標（アクセス指標）でキャスト別に配分した推定値です。評価・口コミ数・写真枚数は実データです。</p>
    ${castRows.length ? `<table class="list"><thead><tr><th>#</th><th>キャスト</th><th>PV（推定）</th><th>予約（推定）</th><th>評価</th><th>口コミ</th><th>写真</th></tr></thead><tbody>
    ${castRows.map((r, i) => `<tr>
      <td><strong>${i + 1}</strong></td>
      <td><span class="cast-cell">${castPhoto(r.c) ? `<img src="${esc(castPhoto(r.c))}" alt="">` : ""}<span><strong>${esc(ja(r.c.name, r.c.id))}</strong><br><span style="color:var(--adm-muted);font-size:12px">${esc(r.c.id)}</span></span></span></td>
      <td>${r.pv.toLocaleString("ja-JP")}</td>
      <td>${r.bk}件</td>
      <td>★ ${r.c.rating ?? "—"}</td>
      <td>${r.c.reviewCount ?? 0}件</td>
      <td>${r.photos}枚</td>
    </tr>`).join("")}
    </tbody></table>` : `<p class="empty">キャストデータがありません。</p>`}
  </div>
  <h3>改善のヒント（実データから算出）</h3>
  <div class="panel">
    ${hints.length ? hints.map((h) => `<div class="hint-item"><strong>${esc(h.title)}</strong><p>${esc(h.body)}</p></div>`).join("") : `<p class="empty">現在、改善ヒントに該当する項目はありません。</p>`}
  </div>`;
  el.querySelectorAll("[data-range]").forEach((b) => b.addEventListener("click", () => { state.analyticsRange = Number(b.dataset.range); renderApp(); }));
}

/* ---------- 違反通報（v23） ---------- */
function viewReport(el, cur) {
  const shop = cur.base;
  const rev = shopReviews(shop.id);
  const casts = shopCasts(shop.id);
  const mine = loadReports().filter((r) => r.shopId === shop.id);
  const targetField = () => {
    if (state.reportType === "review") {
      return `<div class="field wide"><label>対象の口コミ</label><select name="targetIdx">
        <option value="">選択してください</option>
        ${rev.items.map((r, i) => `<option value="${i}">★${r.score ? Number(r.score).toFixed(1) : "—"}「${esc(String(r.title || "").slice(0, 30))}」${esc(r.reviewer || "")}（${esc(r.date || "")}）</option>`).join("")}
      </select></div>`;
    }
    if (state.reportType === "cast") {
      return `<div class="field wide"><label>対象のキャスト</label><select name="targetCast">
        <option value="">選択してください</option>
        ${casts.map((c) => `<option value="${esc(c.id)}">${esc(ja(c.name, c.id))}（${esc(c.id)}）</option>`).join("")}
      </select></div>`;
    }
    return `<div class="field wide"><label>対象（自由記入）</label><input name="targetText" placeholder="対象のページや内容を記入してください"></div>`;
  };
  el.innerHTML = `<h2>違反通報</h2>
  <p class="notice">不適切な口コミや情報の誤りなどを見つけた場合は、こちらからFUZOX運営へ通報できます。送信した通報は下の一覧で状態を確認できます。通報データはこのブラウザ内（localStorage）に保存され、同じブラウザの運営コンソール（/owner/）の受信箱に表示されます（同一ブラウザ内での疑似連携です）。</p>
  <form class="panel" id="report-form">
    <div class="form-grid">
      <div class="field"><label>対象種別</label><select name="type" id="report-type">
        ${Object.entries(REPORT_TYPES).map(([v, l]) => `<option value="${v}" ${state.reportType === v ? "selected" : ""}>${l}</option>`).join("")}
      </select></div>
      <div class="field"><label>理由カテゴリ</label><select name="reason">
        ${REPORT_REASONS.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join("")}
      </select></div>
      <span id="report-target" style="display:contents">${targetField()}</span>
      <div class="field wide"><label>詳細</label><textarea name="detail" required placeholder="具体的な内容を記入してください（どの部分が、どのように問題か）"></textarea></div>
    </div>
    <button class="btn" type="submit">運営へ通報する</button><span class="saved-flash" id="report-flash"></span>
  </form>
  <div class="panel"><h3 style="margin-top:0">送信した通報（全 ${mine.length} 件）</h3>
  ${mine.length ? mine.map((r) => `<div class="review-item">
      <span class="badge ${r.status === "対応済み" ? "ok" : ""}">${esc(r.status || "受付済み")}</span>
      <strong>${esc(REPORT_TYPES[r.type] || r.type)}／${esc(r.reason)}</strong>
      <div class="meta">${esc(fmtDateTime(r.createdAt))}${r.targetLabel ? " ・ 対象：" + esc(r.targetLabel) : ""}</div>
      <p style="margin:6px 0 0">${esc(r.detail || "")}</p>
      ${r.ownerNote ? `<p style="margin:6px 0 0"><span class="badge gray">運営メモ</span> ${esc(r.ownerNote)}</p>` : ""}
    </div>`).join("") : `<p class="empty">まだ通報はありません。</p>`}
  </div>`;
  document.getElementById("report-type").addEventListener("change", (e) => {
    state.reportType = e.target.value;
    document.getElementById("report-target").innerHTML = targetField();
  });
  document.getElementById("report-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const type = String(fd.get("type") || "other");
    let targetLabel = "";
    if (type === "review") {
      const idx = fd.get("targetIdx");
      const item = idx === "" || idx === null ? null : rev.items[Number(idx)];
      if (!item) { document.getElementById("report-flash").textContent = "対象の口コミを選択してください"; return; }
      targetLabel = "口コミ：★" + (item.score ? Number(item.score).toFixed(1) : "—") + "「" + String(item.title || "") + "」" + (item.reviewer || "") + "（" + (item.date || "") + "）";
      var targetKey = shop.id + "#" + Number(idx);
    } else if (type === "cast") {
      const cid = String(fd.get("targetCast") || "");
      const cast = casts.find((c) => c.id === cid);
      if (!cast) { document.getElementById("report-flash").textContent = "対象のキャストを選択してください"; return; }
      targetLabel = "キャスト：" + ja(cast.name, cast.id) + "（" + cast.id + "）";
      var targetKey = "cast:" + cid;
    } else {
      targetLabel = String(fd.get("targetText") || "").trim();
      var targetKey = "";
    }
    const detail = String(fd.get("detail") || "").trim();
    if (!detail) { document.getElementById("report-flash").textContent = "詳細を入力してください"; return; }
    const all = loadReports();
    all.unshift({
      id: "R-" + Date.now().toString(36), shopId: shop.id, shopName: ja(shop.name, shop.id),
      type, reason: String(fd.get("reason") || "その他"), detail,
      targetKey: targetKey || "", targetLabel,
      createdAt: new Date().toISOString(), status: "受付済み", ownerNote: "",
    });
    saveReports(all);
    renderApp();
  });
}

/* ---------- 運営への相談チャット（v23） ---------- */
function threadOf(shopId) {
  const all = loadThreads();
  if (!all[shopId]) all[shopId] = { messages: [], autoDone: false };
  return { all, thread: all[shopId] };
}
function viewSupport(el, cur) {
  const shop = cur.base;
  const { thread } = threadOf(shop.id);
  const bubble = (m) => {
    if (m.from === "auto") return `<div class="chat-row center"><div class="chat-sys"><strong>運営からの自動返信</strong><br>${esc(m.text)}<div class="chat-time">${esc(fmtDateTime(m.at))}</div></div></div>`;
    const mine = m.from === "shop";
    return `<div class="chat-row ${mine ? "mine" : "theirs"}">
      ${mine ? "" : `<div class="chat-who">FUZOX運営</div>`}
      <div class="chat-bubble ${mine ? "mine" : "theirs"}">${esc(m.text)}<div class="chat-time">${esc(fmtDateTime(m.at))}</div></div>
    </div>`;
  };
  el.innerHTML = `<h2>運営への相談</h2>
  <div class="panel chat-panel">
    <div class="chat-log" id="chat-log">
      ${thread.messages.length ? thread.messages.map(bubble).join("") : `<p class="empty">まだメッセージはありません。料金・表示・データの修正依頼など、運営への相談はこちらから送れます。</p>`}
    </div>
    <form class="chat-form" id="chat-form">
      <textarea id="chat-input" rows="2" placeholder="運営への相談内容を入力" required></textarea>
      <button class="btn" type="submit">送信</button>
    </form>
    <p class="hint" style="margin:10px 0 0">※ この相談チャットは現在、同一ブラウザ内での疑似連携です。運営からの返信は、このブラウザで運営コンソール（/owner/）から行われたものが表示されます。</p>
  </div>`;
  const log = document.getElementById("chat-log");
  if (log) log.scrollTop = log.scrollHeight;
  document.getElementById("chat-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("chat-input");
    const text = input.value.trim();
    if (!text) return;
    const { all, thread: th } = threadOf(shop.id);
    th.messages.push({ from: "shop", text, at: new Date().toISOString() });
    const hasOwner = th.messages.some((m) => m.from === "owner");
    if (!hasOwner && !th.autoDone) {
      th.messages.push({ from: "auto", text: AUTO_REPLY_TEXT, at: new Date().toISOString() });
      th.autoDone = true;
    }
    saveThreads(all);
    renderApp();
  });
}

/* ---------- v59: AI予約・自動返信 ----------
   設定は LS_AI（fuzox.admin.aiConfig.v1）に保存。公開サイトの ai.js の
   AI_CONFIG とは別物で、ここから「公開反映用エクスポート」のJSONを公開
   側に適用する方式（画面内に注記）。デモ（疑似）：サンプル予約リクエスト
   を判定し、下書き返信を表示する。予約の確定は「新規受付」から手動。 */
function loadAiCfg() { return window.__fuzoxAiAdmin ? window.__fuzoxAiAdmin.load() : {}; }
function saveAiCfg(cfg) { if (window.__fuzoxAiAdmin) window.__fuzoxAiAdmin.save(cfg); }
function viewAi(el, cur) {
  const shop = cur.base;
  const cfg = loadAiCfg();
  const sample = "12/30 19:00に60分で予約できますか？指名は〇〇でお願いします。";
  const intent = window.__fuzoxAiAdmin ? window.__fuzoxAiAdmin.detectBookingIntent(sample) : false;
  const draft = window.__fuzoxAiAdmin
    ? window.__fuzoxAiAdmin.demoReply({ castName: ja(shop.name, shop.id), dateText: "12/30 19:00", intent: intent ? "booking" : "question", autoBooking: !!cfg.autoBooking })
    : "";
  el.innerHTML = `<h2>AI予約・自動返信</h2>
  <p class="notice"><strong>デモ（疑似）です。</strong>実際のAIサーバーには接続していません。エンドポイントとAPIキーを設定し、「公開反映用エクスポート」のJSONを公開サイトの ai.js の AI_CONFIG に適用すると、本番の自動返信・自動翻訳が有効になります。予約の確定は「新規受付」から手動で行ってください。</p>
  <form class="panel" id="ai-form">
    <div class="form-grid">
      <div class="field wide"><label>AIエンドポイント（予約返信・自動翻訳共通）</label><input name="endpoint" value="${esc(cfg.endpoint||'')}" placeholder="https://example.com/fuzox/ai"></div>
      <div class="field wide"><label>APIキー</label><input name="apiKey" type="password" value="${esc(cfg.apiKey||'')}" placeholder="sk-…"></div>
      <div class="field"><label>予約の自動確定</label><select name="autoBooking"><option value="false" ${!cfg.autoBooking ? "selected" : ""}>OFF（確認後に確定）</option><option value="true" ${cfg.autoBooking ? "selected" : ""}>ON（AIが確定）</option></select></div>
      <div class="field"><label>自動翻訳</label><select name="translate"><option value="true" ${cfg.translate !== false ? "selected" : ""}>ON</option><option value="false" ${cfg.translate === false ? "selected" : ""}>OFF</option></select></div>
      <div class="field wide"><label>備考</label><input name="note" value="${esc(cfg.note||'')}" placeholder="例：英語の予約リクエストは優先対応"></div>
    </div>
    <button class="btn" type="submit">保存する</button><span class="saved-flash" id="ai-flash"></span>
  </form>
  <div class="panel"><h3 style="margin-top:0">デモ：予約リクエストの自動返信プレビュー</h3>
    <p class="hint">サンプル予約リクエストと、上記設定で生成される自動返信の下書きを表示します。</p>
    <div class="chat-bubble" style="background:#f2eef6">${esc(sample)}</div>
    <p class="hint" style="margin:8px 0 4px">判定結果：${intent ? "予約意向" : "一般的な質問"}</p>
    <div class="chat-bubble" style="background:#e8f6ee;max-width:100%">${esc(draft)}</div>
    <button class="btn sub small" type="button" id="ai-export" style="margin-top:12px">公開反映用エクスポート（JSON）</button>
    <span class="saved-flash" id="ai-export-flash"></span>
  </div>`;
  document.getElementById("ai-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    saveAiCfg({
      endpoint: String(fd.get("endpoint") || "").trim(),
      apiKey: String(fd.get("apiKey") || "").trim(),
      autoBooking: fd.get("autoBooking") === "true",
      translate: fd.get("translate") !== "false",
      note: String(fd.get("note") || "").trim(),
    });
    document.getElementById("ai-flash").textContent = "保存しました";
    setTimeout(() => renderApp(), 500);
  });
  document.getElementById("ai-export").addEventListener("click", () => {
    const cfg = loadAiCfg();
    const payload = window.__fuzoxAiAdmin.buildPublishExport(cfg);
    downloadText("fuzox-ai-" + shop.id + ".json", JSON.stringify(payload, null, 2), "application/json");
    document.getElementById("ai-export-flash").textContent = "エクスポートしました";
  });
}

/* ---------- 起動 ---------- */
applyFontSize();
/* 別タブの運営コンソールで返信・状態変更があった場合に、開いている画面へ反映する */
if (typeof window !== "undefined") window.addEventListener("storage", (e) => {
  if ((e.key === LS_THREADS || e.key === LS_REPORTS) && state.shopId) renderApp();
});
/* ドロワーを開いているときは Esc で閉じる */
if (typeof document !== "undefined" && document.addEventListener) document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") setDrawer(false);
});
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
  applyFontSize();
  let dmJob = null;
  try { const q = new URLSearchParams((typeof location !== "undefined" && location.search) || ""); if (q.get("mode") === "driver") dmJob = q.get("job"); } catch { /* パラメータなし */ }
  if (dmJob) { renderDriverMode(dmJob); return; }
  let linkParams = null;
  try {
    const q = new URLSearchParams((typeof location !== "undefined" && location.search) || "");
    if (q.get("cast") || q.get("view")) linkParams = { cast: q.get("cast") || "", view: q.get("view") || "" };
  } catch { /* パラメータなし */ }
  const sess = parseSession(sessionStorage.getItem(SS_SESSION));
  if (sess && state.shops.some((s) => s.id === sess.shopId)) {
    state.shopId = sess.shopId;
    state.role = sess.role;
    if (linkParams) applyDeepLink(linkParams);
    renderApp();
  } else {
    if (linkParams) {
      try { sessionStorage.setItem(SS_DEEPLINK, JSON.stringify({ shop: sess ? sess.shopId : null, link: linkParams })); } catch { /* 保存できない環境では無視 */ }
    }
    renderLogin();
  }
})();
