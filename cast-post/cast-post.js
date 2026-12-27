/* FUZOX cast-post (v60): cast members' own quick posting page.
   Standalone page (not part of the public SPA). Mock sign-in by
   shop + name selection; posts are stored only in this browser
   (localStorage fuzox.castPost.v1) and reach the public site only
   through the usual manual export/apply step — noted on screen.
   Voice input uses the Web Speech API (ja-JP), mirroring v57 admin. */

const LS_POSTS = "fuzox.castPost.v1";
const LS_SESSION = "fuzox.castPost.session.v1";
const LS_LANG = "fuzox.castPost.lang.v1";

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
let session = loadJSON(LS_SESSION, null);
let editingId = null;
let photoData = null;
let flash = "";
let formState = { title: "", body: "" };

const nameOf = (c) => (c?.name && (c.name.ja || c.name.en)) || c?.id || "";
const shopNameOf = (s) => (s?.name && (s.name.ja || s.name.en)) || s?.id || "";
const stamp = () => { const n = new Date(); return `${n.getMonth() + 1}/${n.getDate()} ${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`; };
const myPosts = () => loadJSON(LS_POSTS, []).filter((p) => session && p.castId === session.castId);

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
    editingId = null; photoData = null; flash = ""; formState = { title: "", body: "" };
    renderMain();
  });
}

function renderMain() {
  const me = castById.get(session.castId);
  const shop = shops.find((s) => s.id === session.shopId);
  const editing = editingId ? loadJSON(LS_POSTS, []).find((p) => p.id === editingId) : null;
  if (editing && !photoData) photoData = editing.photo ?? null;
  const posts = myPosts();
  root.innerHTML = `<div class="cp-wrap">${headerHTML()}
    <div class="cp-who"><div><div class="cp-who-name">${esc(session.name)}</div>
      <div class="cp-who-shop">${esc(shopNameOf(shop))} ・ ${esc(session.castId)}</div></div>
      <button type="button" class="cp-btn small" id="cp-logout">${esc(t().logout)}</button></div>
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
  document.getElementById("cp-lang").addEventListener("click", toggleLang);
  document.getElementById("cp-logout").addEventListener("click", () => {
    session = null; saveJSON(LS_SESSION, null); editingId = null; photoData = null; formState = { title: "", body: "" };
    renderLogin();
  });
  wireForm(me);
  root.querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", () => {
    editingId = b.dataset.edit; photoData = null; formState = { title: "", body: "" }; renderMain(); window.scrollTo(0, 0);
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

function wireForm(me) {
  const bodyEl = document.getElementById("cp-body");
  const titleEl = document.getElementById("cp-title-in");
  const micBtn = document.getElementById("cp-mic");
  const micNote = document.getElementById("cp-mic-note");
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    micBtn.disabled = true;
    micNote.textContent = t().micUnsupported;
    micNote.classList.add("warn");
  } else {
    let recog = null, baseText = "", sessionFinal = "";
    micBtn.addEventListener("click", () => {
      if (recog) { recog.stop(); return; }
      recog = new SR();
      recog.lang = "ja-JP";
      recog.interimResults = true;
      recog.continuous = true;
      baseText = bodyEl.value ? bodyEl.value.replace(/\s*$/, "") + "\n" : "";
      sessionFinal = "";
      micBtn.classList.add("listening");
      micBtn.querySelector("span").textContent = t().micStop;
      recog.addEventListener("result", (ev) => {
        let interim = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const r = ev.results[i];
          if (r.isFinal) sessionFinal += r[0].transcript;
          else interim += r[0].transcript;
        }
        bodyEl.value = baseText + sessionFinal + interim;
      });
      recog.addEventListener("error", () => { micNote.textContent = t().micError; micNote.classList.add("warn"); });
      recog.addEventListener("end", () => {
        recog = null;
        micBtn.classList.remove("listening");
        micBtn.querySelector("span").textContent = t().mic;
        if (sessionFinal) { micNote.textContent = t().micDone; micNote.classList.remove("warn"); }
      });
      try { recog.start(); } catch { recog = null; micBtn.classList.remove("listening"); }
    });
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
    formState = { title: titleEl.value, body: bodyEl.value };
    processPhoto(file).then((dataUrl) => { photoData = dataUrl; renderMain(); }).catch(() => {});
  });
  const removeBtn = document.getElementById("cp-photo-remove");
  if (removeBtn) removeBtn.addEventListener("click", () => {
    formState = { title: titleEl.value, body: bodyEl.value };
    photoData = null; renderMain();
  });
  const collect = () => ({ title: titleEl.value.trim(), body: bodyEl.value.trim() });
  document.getElementById("cp-save").addEventListener("click", () => {
    const { title, body } = collect();
    if (!title && !body) { formState = collect(); flash = t().needText; renderMain(); return; }
    upsert("draft", title, body);
    flash = t().saved; editingId = null; photoData = null; formState = { title: "", body: "" }; renderMain();
  });
  document.getElementById("cp-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const { title, body } = collect();
    if (!title || !body) { formState = collect(); flash = t().needText; renderMain(); return; }
    upsert("posted", title, body);
    flash = t().posted; editingId = null; photoData = null; formState = { title: "", body: "" }; renderMain();
  });
}

function upsert(status, title, body) {
  const all = loadJSON(LS_POSTS, []);
  if (editingId) {
    const entry = all.find((p) => p.id === editingId);
    if (entry) { entry.title = title; entry.body = body; entry.photo = photoData; entry.status = status; entry.date = stamp(); }
  } else {
    all.unshift({
      id: "CP-" + Date.now(), castId: session.castId, shopId: session.shopId,
      author: session.name, title, body, photo: photoData, date: stamp(),
      status, castPosted: true,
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
    const [castRes, shopRes] = await Promise.all([fetch("../data/cast.json"), fetch("../data/shops.json")]);
    if (!castRes.ok || !shopRes.ok) throw new Error("data");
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
