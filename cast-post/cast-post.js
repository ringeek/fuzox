/* FUZOX cast-post (v60 + v61): cast members' own console page.
   Standalone page (not part of the public SPA). Mock sign-in by
   shop + name selection; posts are stored only in this browser
   (localStorage fuzox.castPost.v1) and reach the public site only
   through the usual manual export/apply step — noted on screen.
   Voice input uses the Web Speech API (ja-JP), mirroring v57 admin.
   v61 adds: her own reviews (thank-you replies + heart reactions,
   replies in fuzox.castPost.replies.v1, reactions in
   fuzox.castPost.reactions.v1; replies surface in /admin/ review
   management in the same browser), a small stats dashboard built
   only from real data, and scheduled posts / visibility on diary
   entries (scheduledAt / visibility fields on fuzox.castPost.v1). */

const LS_POSTS = "fuzox.castPost.v1";
const LS_SESSION = "fuzox.castPost.session.v1";
const LS_LANG = "fuzox.castPost.lang.v1";
const LS_REPLIES = "fuzox.castPost.replies.v1";
const LS_REACTIONS = "fuzox.castPost.reactions.v1";

const STR = {
  ja: {
    title: "写メ日記 かんたん投稿",
    lead: "話すだけで日記が書けます。写真もつけられます。",
    login: "ログイン", signIn: "ログインする", shop: "お店", you: "あなたのお名前",
    mockNote: "これは確認用の疑似ログインです（本物の認証ではありません）。お店から案内されたページです。",
    logout: "ログアウト",
    stepTitle: "タイトル", stepBody: "本文", stepPhoto: "写真（任意）",
    titlePh: "タイトルを入力", bodyPh: "ここに本文が入ります。音声入力でも、キーボードでもOKです。",
    mic: "音声入力（押して話す）", micStop: "聞き取り中…（押すと停止）",
    micNote: "ボタンを押して話すと、その場で文章になって本文に入ります。",
    micUnsupported: "このブラウザは音声入力（Web Speech API）に未対応のため、音声入力は使えません。キーボードで入力してください。",
    micError: "音声入力でエラーが発生しました。もう一度お試しください。",
    micDone: "書き起こしました。内容を確認・直してください。",
    draftAssist: "下書き補助（型を入れる）",
    photoPick: "写真を選ぶ", photoRemove: "写真を外す",
    saveDraft: "下書きに保存", post: "投稿する",
    saved: "下書きに保存しました。", posted: "投稿しました！",
    publishNote: "投稿はこの端末（ブラウザ）の中に保存されます。公開サイトへの反映は、お店・運営が確認してから行います。",
    mine: "自分の投稿", empty: "まだ投稿がありません。",
    badgeDraft: "下書き", badgePosted: "投稿済み", edit: "編集", del: "削除",
    confirmDel: "この投稿を削除しますか？",
    needText: "タイトルと本文を入れてください。",
    loadError: "データを読み込めませんでした。通信環境を確認してもう一度開いてください。",
    tplTitle: (name) => `${name}の日記♡`,
    tplBody: (name) => `こんにちは、${name}です♡\n今日も元気に出勤しています！\n来てくれたお兄さん、ありがとうございました♡\n（ここに今日の出来事や感想を書いてください）\n次回の出勤で会えるのを楽しみにしています♡`,
    dash: "自分の数字", stReviews: "もらった口コミ", stAvg: "評価の平均", stDiary: "写メ日記 投稿数", stShifts: "今後7日の出勤予定",
    stShiftsNote: "※ 出勤予定は週間スケジュール基準です",
    reviewsTitle: "自分あての口コミ", reviewsEmpty: "まだ自分あての口コミはありません。",
    replyBtn: "ありがとう返信を書く", replyEdit: "返信を編集", replySave: "返信を保存", replyDel: "返信を削除",
    replyDone: "返信済み", replySaved: "返信を保存しました。", replyDeleted: "返信を削除しました。",
    replyPh: "お礼の返信を書いてください。音声入力でも、キーボードでもOKです。",
    replyNote: "返信はこの端末（ブラウザ）に保存されます。お店・運営の確認後、公開サイトの口コミ返信欄に載ります。",
    replyNeed: "返信の文を入れてください。",
    tplLabel: "定型文から選ぶ（押すと下の欄に入ります）",
    tplShort: ["基本のお礼", "また来てね", "嬉しい気持ち", "短めのお礼"],
    replyTpls: [
      (name, reviewer) => `${reviewer}さん、口コミありがとうございます♡ ${name}です。また会えるのを楽しみにしています！`,
      (name, reviewer) => `${reviewer}さん、ありがとうございました♡ とっても楽しかったです♪ また${name}に会いに来てくださいね`,
      (name, reviewer) => `${reviewer}さん、素敵な口コミを書いてくれてありがとうございます♡ ${name}、すごく嬉しいです。次も楽しみにしていてくださいね`,
      (name, reviewer) => `ありがとうございました♡ またのお越しをお待ちしています。${name}より`,
    ],
    stepPost: "投稿の設定", schedLabel: "予約投稿する", schedNote: "日時を指定すると、その日時に出す前提で保存されます（今から1週間先まで指定できます）。",
    schedError: "予約日時は、今から1週間先までの日時を指定してください。",
    visLabel: "公開範囲", visPublic: "全体公開", visFollowers: "フォロー中のみ",
    badgeSched: (s) => `予約：${s}`, badgeFollowers: "フォロー中のみ",
  },
  en: {
    title: "Photo diary — quick post",
    lead: "Just talk to write your diary. You can add a photo too.",
    login: "Sign in", signIn: "Sign in", shop: "Shop", you: "Your name",
    mockNote: "This is a mock sign-in for testing (not real authentication). Your shop shared this page with you.",
    logout: "Sign out",
    stepTitle: "Title", stepBody: "Body", stepPhoto: "Photo (optional)",
    titlePh: "Type a title", bodyPh: "Your text goes here. Voice input or keyboard — both are fine.",
    mic: "Voice input (tap & talk)", micStop: "Listening… (tap to stop)",
    micNote: "Tap the button and talk — your words turn into text right here.",
    micUnsupported: "This browser does not support voice input (Web Speech API). Please type with the keyboard.",
    micError: "Voice input ran into an error. Please try again.",
    micDone: "Transcribed. Check and edit the text before posting.",
    draftAssist: "Draft assist (insert template)",
    photoPick: "Choose a photo", photoRemove: "Remove photo",
    saveDraft: "Save draft", post: "Post",
    saved: "Saved as a draft.", posted: "Posted!",
    publishNote: "Posts are stored in this browser on this device. They appear on the public site only after the shop / operator reviews and applies them.",
    mine: "Your posts", empty: "No posts yet.",
    badgeDraft: "Draft", badgePosted: "Posted", edit: "Edit", del: "Delete",
    confirmDel: "Delete this post?",
    needText: "Please add a title and body text.",
    loadError: "Could not load the data. Check your connection and open this page again.",
    tplTitle: (name) => `${name}'s diary`,
    tplBody: (name) => `Hi, this is ${name}.\nI'm at work and feeling great today!\nThank you to everyone who came to see me.\n(Write about your day here)\nHope to see you on my next shift!`,
    dash: "Your numbers", stReviews: "Reviews for you", stAvg: "Average rating", stDiary: "Photo diary posts", stShifts: "Shifts in next 7 days",
    stShiftsNote: "* Shifts are based on your weekly schedule",
    reviewsTitle: "Reviews for you", reviewsEmpty: "No reviews addressed to you yet.",
    replyBtn: "Write a thank-you reply", replyEdit: "Edit reply", replySave: "Save reply", replyDel: "Delete reply",
    replyDone: "Replied", replySaved: "Reply saved.", replyDeleted: "Reply deleted.",
    replyPh: "Write your thank-you reply. Voice input or keyboard — both are fine.",
    replyNote: "Replies are stored in this browser. After the shop / operator reviews them, they appear in the review replies on the public site.",
    replyNeed: "Please write a reply first.",
    tplLabel: "Pick a template (inserts into the box below)",
    tplShort: ["Basic thanks", "Come again", "So happy", "Short thanks"],
    replyTpls: [
      (name, reviewer) => `${reviewer}, thank you for the review! This is ${name}. I look forward to seeing you again!`,
      (name, reviewer) => `${reviewer}, thank you so much! I had a wonderful time. Please come see ${name} again.`,
      (name, reviewer) => `${reviewer}, thank you for the lovely review! ${name} is so happy. I hope the next time is even better.`,
      (name, reviewer) => `Thank you! Looking forward to seeing you again. — ${name}`,
    ],
    stepPost: "Post settings", schedLabel: "Schedule this post", schedNote: "With a date and time set, the entry is saved to go out then (up to one week ahead).",
    schedError: "Please pick a scheduled time within the next week.",
    visLabel: "Who can see it", visPublic: "Everyone", visFollowers: "Followers only",
    badgeSched: (s) => `Scheduled: ${s}`, badgeFollowers: "Followers only",
  },
};

const root = document.getElementById("castpost-root");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const loadJSON = (key, fallback) => { try { const p = JSON.parse(localStorage.getItem(key) ?? "null"); return p ?? fallback; } catch { return fallback; } };
const saveJSON = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };

let lang = loadJSON(LS_LANG, "ja") === "en" ? "en" : "ja";
const t = () => STR[lang];
let shops = [];
let castById = new Map();
let reviewsData = {};
let diaryData = [];
let session = loadJSON(LS_SESSION, null);
let editingId = null;
let photoData = null;
let flash = "";
let reviewFlash = "";
let formState = { title: "", body: "", sched: false, schedAt: "", visibility: "public" };
let replyUI = { key: null, text: "" };
const blankForm = () => ({ title: "", body: "", sched: false, schedAt: "", visibility: "public" });

const nameOf = (c) => (c?.name && (c.name.ja || c.name.en)) || c?.id || "";
const shopNameOf = (s) => (s?.name && (s.name.ja || s.name.en)) || s?.id || "";
const stamp = () => { const n = new Date(); return `${n.getMonth() + 1}/${n.getDate()} ${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`; };
const myPosts = () => loadJSON(LS_POSTS, []).filter((p) => session && p.castId === session.castId);

/* ---------- v61: reviews / replies / reactions / stats ---------- */
const reviewKeyOf = (r) => `${session.shopId}:${r.idx}`;
function myReviews() {
  const block = reviewsData?.[session.shopId];
  if (!block || !Array.isArray(block.items)) return [];
  return block.items.map((r, idx) => ({ ...r, idx }))
    .filter((r) => r.castName && r.castName === session.name);
}
const myReplies = () => loadJSON(LS_REPLIES, {});
const myReactions = () => loadJSON(LS_REACTIONS, {});
function myStats(me) {
  const revs = myReviews();
  const avg = revs.length ? revs.reduce((a, r) => a + (Number(r.score) || 0), 0) / revs.length : null;
  const diaryCount = diaryData.filter((d) => d.castId === session.castId).length
    + myPosts().filter((p) => p.status === "posted").length;
  const weekly = me?.schedule?.weekly || {};
  const dayKeys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  let shifts = 0;
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (weekly[dayKeys[d.getDay()]]) shifts++;
  }
  return { reviewCount: revs.length, avg, diaryCount, shifts };
}
const pad2 = (n) => String(n).padStart(2, "0");
function toLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return "";
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
const fmtSched = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
/* read the diary form's current inputs (incl. v61 settings) so a
   re-render triggered from the reviews section loses nothing */
function captureForm() {
  const titleEl = document.getElementById("cp-title-in");
  if (!titleEl) return;
  formState = {
    title: titleEl.value,
    body: document.getElementById("cp-body")?.value ?? formState.body,
    sched: !!document.getElementById("cp-sched-on")?.checked,
    schedAt: document.getElementById("cp-sched-at")?.value ?? "",
    visibility: document.querySelector('input[name="cp-vis"]:checked')?.value || "public",
  };
}

function headerHTML() {
  return `<div class="cp-header"><span class="cp-brand">FU<strong>ZOX</strong></span>
    <button type="button" class="cp-lang" id="cp-lang">${lang === "ja" ? "EN" : "日本語"}</button></div>
    <h1 class="cp-title">${esc(t().title)}</h1><p class="cp-lead">${esc(t().lead)}</p>`;
}

function renderLogin() {
  const shopOpts = shops.filter((s) => Array.isArray(s.cast) && s.cast.length)
    .map((s) => `<option value="${esc(s.id)}">${esc(shopNameOf(s))}</option>`).join("");
  root.innerHTML = `<div class="cp-wrap">${headerHTML()}
    <form class="cp-card" id="cp-login-form"><h2>${esc(t().login)}</h2>
      <label class="cp-label" for="cp-shop">${esc(t().shop)}</label>
      <select class="cp-select" id="cp-shop">${shopOpts}</select>
      <label class="cp-label" for="cp-cast">${esc(t().you)}</label>
      <select class="cp-select" id="cp-cast"></select>
      <button class="cp-btn primary" type="submit">${esc(t().signIn)}</button>
      <p class="cp-note">${esc(t().mockNote)}</p>
    </form></div>`;
  const shopSel = document.getElementById("cp-shop");
  const castSel = document.getElementById("cp-cast");
  const fillCast = () => {
    const shop = shops.find((s) => s.id === shopSel.value);
    castSel.innerHTML = (shop?.cast ?? []).map((id) => castById.get(id)).filter(Boolean)
      .map((c) => `<option value="${esc(c.id)}">${esc(nameOf(c))}（${esc(c.id)}）</option>`).join("");
  };
  shopSel.addEventListener("change", fillCast);
  fillCast();
  document.getElementById("cp-lang").addEventListener("click", toggleLang);
  document.getElementById("cp-login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const cast = castById.get(castSel.value);
    if (!cast) return;
    session = { castId: cast.id, shopId: shopSel.value, name: nameOf(cast) };
    saveJSON(LS_SESSION, session);
    editingId = null; photoData = null; flash = ""; formState = blankForm();
    renderMain();
  });
}

function dashboardHTML(me) {
  const s = myStats(me);
  const tile = (label, value) => `<div class="cp-stat"><div class="cp-stat-num">${esc(value)}</div><div class="cp-stat-label">${esc(label)}</div></div>`;
  return `<section class="cp-card"><h2>${esc(t().dash)}</h2>
    <div class="cp-stats">
      ${tile(t().stReviews, s.reviewCount)}
      ${tile(t().stAvg, s.avg == null ? "—" : "★ " + s.avg.toFixed(1))}
      ${tile(t().stDiary, s.diaryCount)}
      ${tile(t().stShifts, s.shifts)}
    </div>
    <p class="cp-note">${esc(t().stShiftsNote)}</p>
  </section>`;
}

function reviewsHTML() {
  const revs = myReviews();
  const replies = myReplies();
  const reactions = myReactions();
  const card = (r) => {
    const key = reviewKeyOf(r);
    const reply = replies[key];
    const reacted = !!reactions[key];
    const open = replyUI.key === key;
    return `<article class="cp-review">
      <div class="cp-review-head">
        <span class="cp-score">★ ${r.score ? Number(r.score).toFixed(1) : "—"}</span>
        <strong class="cp-review-title">${esc(r.title || "")}</strong>
        ${reply ? `<span class="cp-badge posted">${esc(t().replyDone)}</span>` : ""}
        <button type="button" class="cp-heart ${reacted ? "on" : ""}" data-react="${esc(key)}" aria-pressed="${reacted}">${reacted ? "♥" : "♡"}</button>
      </div>
      <div class="cp-review-meta">${esc(r.reviewer || "")}${r.reviewerAge ? `（${esc(r.reviewerAge)}）` : ""} ・ ${esc(r.date || "")}${r.usage ? ` ・ ${esc(r.usage)}` : ""}</div>
      <p class="cp-review-body">${esc(r.body || "")}</p>
      ${reply ? `<div class="cp-reply-box"><p>${esc(reply.text)}</p><span class="cp-post-date">${esc((reply.at || "").slice(0, 10))}</span></div>` : ""}
      ${open ? `<div class="cp-reply-editor">
        <p class="cp-note" style="margin:0 0 8px">${esc(t().tplLabel)}</p>
        <div class="cp-tpls">${t().replyTpls.map((fn, i) => `<button type="button" class="cp-tpl" data-tpl="${i}">${esc(t().tplShort[i])}</button>`).join("")}</div>
        <button type="button" class="cp-mic mini" id="cp-reply-mic">${micSVG()}<span>${esc(t().mic)}</span></button>
        <p class="cp-note" id="cp-reply-mic-note">${esc(t().micNote)}</p>
        <textarea class="cp-textarea" id="cp-reply-text" placeholder="${esc(t().replyPh)}">${esc(replyUI.text)}</textarea>
        <div class="cp-row">
          <button type="button" class="cp-btn primary" data-reply-save="${esc(key)}">${esc(t().replySave)}</button>
          ${reply ? `<button type="button" class="cp-btn" data-reply-del="${esc(key)}">${esc(t().replyDel)}</button>` : ""}
        </div>
        <p class="cp-note">${esc(t().replyNote)}</p>
      </div>` : `<button type="button" class="cp-btn small" data-reply-open="${esc(key)}">${esc(reply ? t().replyEdit : t().replyBtn)}</button>`}
    </article>`;
  };
  return `<section class="cp-card"><h2>${esc(t().reviewsTitle)}（${revs.length}）</h2>
    ${reviewFlash ? `<p class="cp-flash">${esc(reviewFlash)}</p>` : ""}
    ${revs.length ? revs.map(card).join("") : `<p class="cp-empty">${esc(t().reviewsEmpty)}</p>`}
  </section>`;
}

function renderMain() {
  const me = castById.get(session.castId);
  const shop = shops.find((s) => s.id === session.shopId);
  const editing = editingId ? loadJSON(LS_POSTS, []).find((p) => p.id === editingId) : null;
  if (editing && !photoData) photoData = editing.photo ?? null;
  const posts = myPosts();
  const fSched = editing ? !!editing.scheduledAt : formState.sched;
  const fSchedAt = editing ? toLocalInput(editing.scheduledAt) : formState.schedAt;
  const fVis = editing ? (editing.visibility || "public") : formState.visibility;
  root.innerHTML = `<div class="cp-wrap">${headerHTML()}
    <div class="cp-who"><div><div class="cp-who-name">${esc(session.name)}</div>
      <div class="cp-who-shop">${esc(shopNameOf(shop))} ・ ${esc(session.castId)}</div></div>
      <button type="button" class="cp-btn small" id="cp-logout">${esc(t().logout)}</button></div>
    ${dashboardHTML(me)}
    ${reviewsHTML()}
    <form class="cp-card" id="cp-form">
      <h2><span class="cp-step">1</span>${esc(t().stepTitle)}</h2>
      <input class="cp-input" id="cp-title-in" type="text" placeholder="${esc(t().titlePh)}" value="${esc(editing ? editing.title : formState.title)}">
      <h2 style="margin-top:22px"><span class="cp-step">2</span>${esc(t().stepBody)}</h2>
      <button type="button" class="cp-mic" id="cp-mic">${micSVG()}<span>${esc(t().mic)}</span></button>
      <p class="cp-note" id="cp-mic-note">${esc(t().micNote)}</p>
      <textarea class="cp-textarea" id="cp-body" placeholder="${esc(t().bodyPh)}" style="margin-top:12px">${esc(editing ? editing.body : formState.body)}</textarea>
      <button type="button" class="cp-btn" id="cp-draft">${esc(t().draftAssist)}</button>
      <h2 style="margin-top:22px"><span class="cp-step">3</span>${esc(t().stepPhoto)}</h2>
      <label class="cp-btn" for="cp-photo" style="text-align:center">${esc(t().photoPick)}</label>
      <input type="file" id="cp-photo" accept="image/*" hidden>
      <div class="cp-photo-preview" id="cp-photo-preview">${photoData ? `<img src="${photoData}" alt="">` : ""}</div>
      ${photoData ? `<button type="button" class="cp-btn" id="cp-photo-remove">${esc(t().photoRemove)}</button>` : ""}
      <h2 style="margin-top:22px"><span class="cp-step">4</span>${esc(t().stepPost)}</h2>
      <label class="cp-check"><input type="checkbox" id="cp-sched-on" ${fSched ? "checked" : ""}> ${esc(t().schedLabel)}</label>
      <input class="cp-input" id="cp-sched-at" type="datetime-local" value="${esc(fSchedAt)}" ${fSched ? "" : "disabled"}>
      <p class="cp-note">${esc(t().schedNote)}</p>
      <p class="cp-label" style="margin-top:16px">${esc(t().visLabel)}</p>
      <div class="cp-vis-row">
        <label class="cp-radio"><input type="radio" name="cp-vis" value="public" ${fVis !== "followers" ? "checked" : ""}> ${esc(t().visPublic)}</label>
        <label class="cp-radio"><input type="radio" name="cp-vis" value="followers" ${fVis === "followers" ? "checked" : ""}> ${esc(t().visFollowers)}</label>
      </div>
      <div class="cp-row">
        <button type="button" class="cp-btn" id="cp-save">${esc(t().saveDraft)}</button>
        <button type="submit" class="cp-btn primary">${esc(t().post)}</button>
      </div>
      <p class="cp-flash" id="cp-flash">${esc(flash)}</p>
      <p class="cp-note">${esc(t().publishNote)}</p>
    </form>
    <section class="cp-card"><h2>${esc(t().mine)}</h2>
      ${posts.length ? posts.map((p) => `<article class="cp-post">
        <div class="cp-post-head"><span class="cp-badge ${p.status === "posted" ? "posted" : "draft"}">${esc(p.status === "posted" ? t().badgePosted : t().badgeDraft)}</span>
        ${p.scheduledAt ? `<span class="cp-badge sched">${esc(t().badgeSched(fmtSched(p.scheduledAt)))}</span>` : ""}
        ${p.visibility === "followers" ? `<span class="cp-badge followers">${esc(t().badgeFollowers)}</span>` : ""}
        <span class="cp-post-date">${esc(p.date)}</span></div>
        <p class="cp-post-title">${esc(p.title)}</p>
        <p class="cp-post-body">${esc(p.body)}</p>
        ${p.photo ? `<img src="${p.photo}" alt="">` : ""}
        <div class="cp-post-actions">
          ${p.status !== "posted" ? `<button type="button" class="cp-btn small" data-edit="${esc(p.id)}">${esc(t().edit)}</button>` : ""}
          <button type="button" class="cp-btn small" data-del="${esc(p.id)}">${esc(t().del)}</button>
        </div></article>`).join("") : `<p class="cp-empty">${esc(t().empty)}</p>`}
    </section></div>`;
  flash = "";
  reviewFlash = "";
  document.getElementById("cp-lang").addEventListener("click", toggleLang);
  document.getElementById("cp-logout").addEventListener("click", () => {
    session = null; saveJSON(LS_SESSION, null); editingId = null; photoData = null; formState = blankForm(); replyUI = { key: null, text: "" };
    renderLogin();
  });
  wireForm(me);
  wireReviews(me);
  root.querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", () => {
    editingId = b.dataset.edit; photoData = null; formState = blankForm(); renderMain(); window.scrollTo(0, 0);
  }));
  root.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => {
    if (!confirm(t().confirmDel)) return;
    saveJSON(LS_POSTS, loadJSON(LS_POSTS, []).filter((p) => p.id !== b.dataset.del));
    if (editingId === b.dataset.del) { editingId = null; photoData = null; }
    renderMain();
  }));
}

function micSVG() {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"/></svg>`;
}

/* shared voice-input wiring (v60 diary body + v61 reply editor) */
function attachVoice(btn, note, target, onDone) {
  if (!btn || !target) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    btn.disabled = true;
    if (note) { note.textContent = t().micUnsupported; note.classList.add("warn"); }
    return;
  }
  let recog = null, baseText = "", sessionFinal = "";
  btn.addEventListener("click", () => {
    if (recog) { recog.stop(); return; }
    recog = new SR();
    recog.lang = "ja-JP";
    recog.interimResults = true;
    recog.continuous = true;
    baseText = target.value ? target.value.replace(/\s*$/, "") + "\n" : "";
    sessionFinal = "";
    btn.classList.add("listening");
    btn.querySelector("span").textContent = t().micStop;
    recog.addEventListener("result", (ev) => {
      let interim = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (r.isFinal) sessionFinal += r[0].transcript;
        else interim += r[0].transcript;
      }
      target.value = baseText + sessionFinal + interim;
    });
    recog.addEventListener("error", () => { if (note) { note.textContent = t().micError; note.classList.add("warn"); } });
    recog.addEventListener("end", () => {
      recog = null;
      btn.classList.remove("listening");
      btn.querySelector("span").textContent = t().mic;
      if (sessionFinal && note) { note.textContent = t().micDone; note.classList.remove("warn"); }
      if (onDone) onDone(target.value);
    });
    try { recog.start(); } catch { recog = null; btn.classList.remove("listening"); }
  });
}

/* ---------- v61: reviews section wiring ---------- */
function wireReviews(me) {
  const syncReplyText = () => {
    const ta = document.getElementById("cp-reply-text");
    if (ta) replyUI.text = ta.value;
  };
  root.querySelectorAll("[data-react]").forEach((b) => b.addEventListener("click", () => {
    syncReplyText();
    const key = b.dataset.react;
    const all = myReactions();
    if (all[key]) delete all[key]; else all[key] = { at: new Date().toISOString(), castId: session.castId };
    saveJSON(LS_REACTIONS, all);
    captureForm();
    renderMain();
  }));
  root.querySelectorAll("[data-reply-open]").forEach((b) => b.addEventListener("click", () => {
    captureForm();
    const key = b.dataset.replyOpen;
    const existing = myReplies()[key];
    replyUI = { key, text: existing ? existing.text : "" };
    renderMain();
  }));
  if (replyUI.key) {
    const rev = myReviews().find((r) => reviewKeyOf(r) === replyUI.key);
    const ta = document.getElementById("cp-reply-text");
    if (ta) ta.addEventListener("input", () => { replyUI.text = ta.value; });
    root.querySelectorAll("[data-tpl]").forEach((b) => b.addEventListener("click", () => {
      const fn = t().replyTpls[Number(b.dataset.tpl)];
      if (!fn || !ta) return;
      ta.value = fn(session.name, rev?.reviewer || "");
      replyUI.text = ta.value;
      ta.focus();
    }));
    attachVoice(document.getElementById("cp-reply-mic"), document.getElementById("cp-reply-mic-note"), ta,
      (v) => { replyUI.text = v; });
    root.querySelectorAll("[data-reply-save]").forEach((b) => b.addEventListener("click", () => {
      const key = b.dataset.replySave;
      const text = (ta ? ta.value : replyUI.text).trim();
      if (!text) { reviewFlash = t().replyNeed; captureForm(); renderMain(); return; }
      const all = myReplies();
      all[key] = {
        shopId: session.shopId, idx: Number(key.split(":").pop()), castId: session.castId,
        author: session.name, text, at: new Date().toISOString(),
      };
      saveJSON(LS_REPLIES, all);
      replyUI = { key: null, text: "" };
      reviewFlash = t().replySaved;
      captureForm();
      renderMain();
    }));
    root.querySelectorAll("[data-reply-del]").forEach((b) => b.addEventListener("click", () => {
      const all = myReplies();
      delete all[b.dataset.replyDel];
      saveJSON(LS_REPLIES, all);
      replyUI = { key: null, text: "" };
      reviewFlash = t().replyDeleted;
      captureForm();
      renderMain();
    }));
  }
}

function wireForm(me) {
  const bodyEl = document.getElementById("cp-body");
  const titleEl = document.getElementById("cp-title-in");
  attachVoice(document.getElementById("cp-mic"), document.getElementById("cp-mic-note"), bodyEl);
  const schedOn = document.getElementById("cp-sched-on");
  const schedAt = document.getElementById("cp-sched-at");
  if (schedOn && schedAt) {
    const now = new Date();
    schedAt.min = toLocalInput(now.toISOString());
    schedAt.max = toLocalInput(new Date(now.getTime() + 7 * 24 * 3600 * 1000).toISOString());
    schedOn.addEventListener("change", () => { schedAt.disabled = !schedOn.checked; if (schedOn.checked) schedAt.focus(); });
  }
  document.getElementById("cp-draft").addEventListener("click", () => {
    const name = me ? nameOf(me) : session.name;
    if (!titleEl.value.trim()) titleEl.value = t().tplTitle(name);
    const tpl = t().tplBody(name);
    bodyEl.value = bodyEl.value ? bodyEl.value.replace(/\s*$/, "") + "\n\n" + tpl : tpl;
    bodyEl.focus();
  });
  const photoIn = document.getElementById("cp-photo");
  photoIn.addEventListener("change", () => {
    const file = photoIn.files && photoIn.files[0];
    if (!file) return;
    /* keep whatever is typed so far across the re-render */
    captureForm();
    processPhoto(file).then((dataUrl) => { photoData = dataUrl; renderMain(); }).catch(() => {});
  });
  const removeBtn = document.getElementById("cp-photo-remove");
  if (removeBtn) removeBtn.addEventListener("click", () => {
    captureForm();
    photoData = null; renderMain();
  });
  const collect = () => {
    const out = { title: titleEl.value.trim(), body: bodyEl.value.trim(), scheduledAt: null, schedError: false, visibility: "public" };
    out.visibility = document.querySelector('input[name="cp-vis"]:checked')?.value || "public";
    if (schedOn && schedOn.checked) {
      const d = schedAt && schedAt.value ? new Date(schedAt.value) : null;
      if (!d || isNaN(d) || d.getTime() < Date.now() - 60000 || d.getTime() > Date.now() + 7 * 24 * 3600 * 1000) out.schedError = true;
      else out.scheduledAt = d.toISOString();
    }
    return out;
  };
  document.getElementById("cp-save").addEventListener("click", () => {
    const c = collect();
    if (!c.title && !c.body) { captureForm(); flash = t().needText; renderMain(); return; }
    if (c.schedError) { captureForm(); flash = t().schedError; renderMain(); return; }
    upsert("draft", c);
    flash = t().saved; editingId = null; photoData = null; formState = blankForm(); renderMain();
  });
  document.getElementById("cp-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const c = collect();
    if (!c.title || !c.body) { captureForm(); flash = t().needText; renderMain(); return; }
    if (c.schedError) { captureForm(); flash = t().schedError; renderMain(); return; }
    upsert("posted", c);
    flash = t().posted; editingId = null; photoData = null; formState = blankForm(); renderMain();
  });
}

function upsert(status, c) {
  const all = loadJSON(LS_POSTS, []);
  if (editingId) {
    const entry = all.find((p) => p.id === editingId);
    if (entry) {
      entry.title = c.title; entry.body = c.body; entry.photo = photoData; entry.status = status; entry.date = stamp();
      entry.scheduledAt = c.scheduledAt; entry.visibility = c.visibility;
    }
  } else {
    all.unshift({
      id: "CP-" + Date.now(), castId: session.castId, shopId: session.shopId,
      author: session.name, title: c.title, body: c.body, photo: photoData, date: stamp(),
      status, castPosted: true, scheduledAt: c.scheduledAt, visibility: c.visibility,
    });
  }
  saveJSON(LS_POSTS, all);
}

function processPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 800;
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(img.naturalWidth * scale));
      cv.height = Math.max(1, Math.round(img.naturalHeight * scale));
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

function toggleLang() {
  lang = lang === "ja" ? "en" : "ja";
  saveJSON(LS_LANG, lang);
  if (session && castById.has(session.castId)) renderMain(); else renderLogin();
}

async function boot() {
  try {
    const [castRes, shopRes, revRes, diaryRes] = await Promise.all([
      fetch("../data/cast.json"), fetch("../data/shops.json"),
      fetch("../data/reviews.json").catch(() => null), fetch("../data/diary.json").catch(() => null),
    ]);
    if (!castRes.ok || !shopRes.ok) throw new Error("data");
    if (revRes && revRes.ok) { try { reviewsData = await revRes.json(); } catch {} }
    if (diaryRes && diaryRes.ok) { try { const d = await diaryRes.json(); diaryData = Array.isArray(d) ? d : []; } catch {} }
    const cast = await castRes.json();
    shops = await shopRes.json();
    castById = new Map(cast.map((c) => [c.id, c]));
  } catch {
    root.innerHTML = `<div class="cp-wrap"><p class="cp-note warn" style="margin-top:40px">${esc(t().loadError)}</p></div>`;
    return;
  }
  if (session && castById.has(session.castId)) renderMain();
  else { session = null; renderLogin(); }
}

boot();
