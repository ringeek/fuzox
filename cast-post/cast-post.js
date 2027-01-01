/* FUZOX cast-post (v60 + v61 + v62): cast members' own console page.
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
   entries (scheduledAt / visibility fields on fuzox.castPost.v1).
   v62 adds: a richer dashboard (rating distribution, latest-review
   feed, monthly shift calendar, 7-day diary trend — all computed
   from real data only), a profile change request (catch copy +
   introduction, fuzox.castPost.profileReq.v1; surfaces in /admin/
   cast info as a before/after request), shift wishes
   (fuzox.castPost.shiftWishes.v1; surfaces in /admin/ shift view),
   her members-only (v57) opt-in wish (fuzox.castPost.limitedWish.v1;
   her current shop/cast state is read from the admin store
   fuzox.admin.limited.v1 in the same browser), a notices list built
   from same-browser events (fuzox.castPost.notices.v1), and
   multilingual thank-you replies: templates in 5 languages the
   reply can be written in as-is, plus a free-text translation slot
   that is explicitly unconnected (no real translation happens).
   v63 adds: a rule-based diary polish ("整える") that runs entirely
   on-device — filler-word removal, punctuation completion, gentle
   paragraph breaks, and at most one mapped emoji per sentence —
   with a before/after comparison and undo; an emoji palette that
   inserts at the cursor; and an "AI polish" slot that is explicitly
   unconnected (a real AI needs a backend, since an API key cannot
   live on a public site). Polished text is never auto-posted.
   No customer messaging, no real sending or billing. */

const LS_POSTS = "fuzox.castPost.v1";
const LS_SESSION = "fuzox.castPost.session.v1";
const LS_LANG = "fuzox.castPost.lang.v1";
const LS_REPLIES = "fuzox.castPost.replies.v1";
const LS_REACTIONS = "fuzox.castPost.reactions.v1";
const LS_PROFILEREQ = "fuzox.castPost.profileReq.v1";
const LS_SHIFTWISH = "fuzox.castPost.shiftWishes.v1";
const LS_LIMITEDWISH = "fuzox.castPost.limitedWish.v1";
const LS_NOTICES = "fuzox.castPost.notices.v1";
const LS_ADMIN_LIMITED = "fuzox.admin.limited.v1"; /* read-only: admin-side limited settings */
const LS_DIARY_VOTES = "fuzox.diaryVotes.v1"; /* read-only: public diary votes */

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
    draftEn: "英語の型を入れる",
    polish: "整える（文章をきれいに）", polishUndo: "元に戻す",
    polishBefore: "整形前", polishAfter: "整形後",
    polishDone: "整えました。確認して、直すところがあれば直してから投稿してください。",
    polishNeed: "まず本文を入力してください（音声入力でもOKです）。",
    emojiLabel: "絵文字",
    aiPolish: "AIで整形",
    aiUnconnected: "AI整形サービスは未接続です。実接続にはバックエンドが別途必要です（APIキーは公開サイトに置けないため）。上の「整える」は今すぐ使えます。",
    notices: "お知らせ", noticesEmpty: "新しいお知らせはありません。", markRead: "すべて既読",
    noticeReview: (title) => `新しい口コミが届きました：「${title}」`,
    noticeReviewNoTitle: "新しい口コミが届きました",
    noticeDiaryLike: (title) => `日記「${title}」にいいねがつきました`,
    distTitle: "評価の分布", recentTitle: "直近の口コミ", calTitle: "出勤カレンダー（今月）",
    trendTitle: "日記投稿の推移（直近7日）", calNote: "※ ピンクの日は週間スケジュールの出勤日です。●＝出勤希望／×＝休み希望",
    profTitle: "プロフィール編集（変更申請）",
    profCatch: "キャッチコピー", profIntro: "自己紹介文",
    profCatchPh: "1行であなたの魅力を", profIntroPh: "自己紹介文を書いてください",
    profSave: "変更を申請する", profSaved: "変更申請を保存しました。お店の確認後に反映されます。",
    profNote: "申請はこの端末（ブラウザ）に保存されます。お店が確認して公開データへ反映するまで、公開ページは変わりません。",
    profPending: "申請中（お店の確認待ち）",
    profLoadNote: "現在の自己紹介文を読み込めませんでした（空欄から申請できます）。",
    wishTitle: "出勤の希望", wishDate: "日付", wishWork: "出勤したい", wishOff: "休みたい",
    wishAdd: "希望を出す", wishEmpty: "まだ希望は出していません。",
    wishNote: "希望はお店に伝わります。出勤の確定はお店の出勤登録で行われます。",
    wishSaved: "希望を保存しました。", wishDel: "削除", wishRangeError: "日付は、明日〜30日先までの範囲で選んでください。",
    limTitle: "会員限定コンテンツへの参加希望",
    limShopOn: "お店の設定：ON（参加できる状態です）", limShopOff: "お店の設定：OFF（今は参加できません）",
    limNowOn: "あなたの現在の参加状態：参加中", limNowOff: "あなたの現在の参加状態：参加していません",
    limWant: "参加したい", limNotWant: "参加しない",
    limSave: "希望を保存する", limSaved: "希望を保存しました。",
    limNote: "希望はお店に伝わります。実際の参加は、お店が確認して設定した時点で有効になります。気が変わったらいつでも変更できます。「参加しない」の希望は必ず尊重されます。",
    limPseudo: "※ 状態表示は、この端末（ブラウザ）内のお店の設定と連動した疑似表示です。",
    replyLang: "返信の言語",
    trTitle: "自由文の翻訳", trSrcPh: "翻訳したい文を入力", trBtn: "翻訳する", trTo: "翻訳先の言語",
    trUnconnected: "翻訳サービスは未接続です。自動翻訳はまだ使えません。定型文（テンプレート）はそのまま使えます。",
    langBadge: { ja: "日本語", en: "英語", zh: "中国語", th: "タイ語", ko: "韓国語" },
    msgTitle: "お客さまからのメッセージ",
    msgLead: "外国語のメッセージは自動翻訳で日本語を表示します。返信は日本語で書くと、お客さまの言語に自動翻訳されます。",
    msgEmpty: "まだメッセージはありません。",
    msgDemoNote: "デモ表示です。メッセージの受信箱・送信はまだこの端末内（ブラウザ）に保存されます。実際の送受信は、本物の接続ができるようになりました。",
    msgReplyPh: "返信を書く（日本語でOK）",
    msgSend: "送る",
    msgTranslated: "自動翻訳（デモ：原文表示）",
    msgSent: "送りました（デモ）",
    msgLangBadge: (code) => `原文：${code.toUpperCase()}`,
    msgGuest: "お客さま",
    msgVoice: "音声で書く",
    msgVoiceStop: "聞き取り中…（押すと停止）",
    msgVoiceNote: "ボタンを押して話すと、その場で返信欄に入ります（ja-JP）。",
    msgVoiceUnsupported: "このブラウザは音声入力に未対応です。キーボードで入力してください。",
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
    draftEn: "Insert English template",
    polish: "Polish (clean up the text)", polishUndo: "Undo",
    polishBefore: "Before", polishAfter: "After",
    polishDone: "Polished. Please check it and edit anything before posting.",
    polishNeed: "Write the body text first (voice input works too).",
    emojiLabel: "Emoji",
    aiPolish: "Polish with AI",
    aiUnconnected: "The AI polishing service is not connected yet. Connecting it needs a separate backend (an API key cannot be placed on a public site). The “Polish” button above works right now.",
    notices: "Notices", noticesEmpty: "No new notices.", markRead: "Mark all read",
    noticeReview: (title) => `New review arrived: "${title}"`,
    noticeReviewNoTitle: "New review arrived",
    noticeDiaryLike: (title) => `Your diary "${title}" got a like`,
    distTitle: "Rating breakdown", recentTitle: "Latest reviews", calTitle: "Shift calendar (this month)",
    trendTitle: "Diary posts (last 7 days)", calNote: "* Pink days are workdays in your weekly schedule. ● = wants to work / × = wants off",
    profTitle: "Edit profile (change request)",
    profCatch: "Catch copy", profIntro: "Introduction",
    profCatchPh: "Your charm in one line", profIntroPh: "Write your introduction",
    profSave: "Send change request", profSaved: "Request saved. It goes live after the shop reviews it.",
    profNote: "Requests are stored in this browser. Your public page does not change until the shop reviews and applies the change.",
    profPending: "Requested (waiting for the shop)",
    profLoadNote: "Could not load your current introduction (you can still send a request).",
    wishTitle: "Shift wishes", wishDate: "Date", wishWork: "Want to work", wishOff: "Want a day off",
    wishAdd: "Send wish", wishEmpty: "No wishes yet.",
    wishNote: "Wishes are shared with your shop. Shifts are confirmed in the shop's own schedule.",
    wishSaved: "Wish saved.", wishDel: "Delete", wishRangeError: "Pick a date from tomorrow up to 30 days ahead.",
    limTitle: "Members-only content — your wish",
    limShopOn: "Shop setting: ON (you can take part)", limShopOff: "Shop setting: OFF (not available now)",
    limNowOn: "Your current status: taking part", limNowOff: "Your current status: not taking part",
    limWant: "I want to take part", limNotWant: "I don't want to take part",
    limSave: "Save my wish", limSaved: "Wish saved.",
    limNote: "Your wish is shared with the shop. Taking part starts only after the shop confirms and sets it. You can change your wish anytime, and a 'no' is always respected.",
    limPseudo: "* Status reflects the shop's settings in this browser (mock linkage).",
    replyLang: "Reply language",
    trTitle: "Translate free text", trSrcPh: "Type the text to translate", trBtn: "Translate", trTo: "Target language",
    trUnconnected: "No translation service is connected yet, so automatic translation is not available. The templates above work as-is.",
    langBadge: { ja: "Japanese", en: "English", zh: "Chinese", th: "Thai", ko: "Korean" },
  },
};

/* v62: thank-you reply templates in 5 languages. Picking the
   reviewer's language writes the reply in that language as-is.
   ja / en reuse the v61 sets; zh / th / ko are new. */
const REPLY_LANGS = [
  { code: "ja", label: "日本語" }, { code: "en", label: "English" },
  { code: "zh", label: "中文（简体）" }, { code: "th", label: "ไทย" }, { code: "ko", label: "한국어" },
];
const REPLY_TPLS = {
  ja: STR.ja.replyTpls,
  en: STR.en.replyTpls,
  zh: [
    (name, reviewer) => `${reviewer}，谢谢您的评价♡ 我是${name}。期待下次再见到您！`,
    (name, reviewer) => `${reviewer}，非常感谢♡ 我也非常开心♪ 请再来找${name}玩哦`,
    (name, reviewer) => `${reviewer}，谢谢您写下这么好的评价♡ ${name}非常开心。下次也请期待哦`,
    (name, reviewer) => `非常感谢♡ 期待您的再次光临。——${name}`,
  ],
  th: [
    (name, reviewer) => `${reviewer} ขอบคุณสำหรับรีวิวนะคะ♡ ${name}เองค่ะ หวังว่าจะได้เจอกันอีกนะคะ!`,
    (name, reviewer) => `${reviewer} ขอบคุณมาก ๆ เลยค่ะ♡ สนุกมาก ๆ เลย♪ มาหา${name}อีกนะคะ`,
    (name, reviewer) => `${reviewer} ขอบคุณสำหรับรีวิวน่ารัก ๆ นะคะ♡ ${name}ดีใจมากเลยค่ะ ครั้งหน้าก็ฝากตัวด้วยนะคะ`,
    (name, reviewer) => `ขอบคุณมากค่ะ♡ รอต้อนรับครั้งต่อไปนะคะ จาก${name}`,
  ],
  ko: [
    (name, reviewer) => `${reviewer}님, 후기 감사합니다♡ ${name}예요. 다시 만날 수 있기를 기대하고 있을게요!`,
    (name, reviewer) => `${reviewer}님, 감사했어요♡ 정말 즐거웠어요♪ 또 ${name}를 만나러 와 주세요`,
    (name, reviewer) => `${reviewer}님, 멋진 후기를 써 주셔서 감사합니다♡ ${name} 너무 기뻐요. 다음에도 기대해 주세요`,
    (name, reviewer) => `감사했습니다♡ 또 방문해 주시길 기다리고 있을게요. ${name} 드림`,
  ],
};
const REPLY_TPL_SHORT = {
  ja: STR.ja.tplShort,
  en: STR.en.tplShort,
  zh: ["基本感谢", "欢迎再来", "非常开心", "简短感谢"],
  th: ["ขอบคุณพื้นฐาน", "มาอีกนะ", "ดีใจมาก", "ขอบคุณสั้น ๆ"],
  ko: ["기본 감사", "또 와 주세요", "너무 기뻐요", "짧은 감사"],
    msgTitle: "Messages from customers",
    msgLead: "Foreign-language messages are auto-translated to Japanese. Replies you write in Japanese are auto-translated to the customer's language.",
    msgEmpty: "No messages yet.",
    msgDemoNote: "Demo display. The inbox and sent replies are stored only in this browser. Real sending will work once a live connection is available.",
    msgReplyPh: "Write a reply (Japanese is fine)",
    msgSend: "Send",
    msgTranslated: "Auto-translated (demo: showing original)",
    msgSent: "Sent (demo)",
    msgLangBadge: (code) => `Original: ${code.toUpperCase()}`,
    msgGuest: "Customer",
    msgVoice: "Voice input",
    msgVoiceStop: "Listening… (tap to stop)",
    msgVoiceNote: "Tap and talk — your words go into the reply box (ja-JP).",
    msgVoiceUnsupported: "This browser does not support voice input. Please type.",
};

/* ---------- v63: customer messages (auto-translate both ways) ---------- */
const LS_MSGS = "fuzox.castPost.messages.v1";
const LANG_NAMES = { ja: "日本語", en: "English", zh: "中文", th: "ไทย", ko: "한국어" };
/* Tiny offline glossary so demo mode shows a visible translation even
   without a backend. Keys are Japanese phrases; values per language. */
const GLOSSARY = {
  "よろしくお願いします": { en: "Please, take care of me.", zh: "请多关照。", th: "ฝากด้วยนะคะ", ko: "잘 부탁드려요." },
  "何時から？": { en: "From what time?", zh: "几点开始？", th: "กี่โมงเป็นต้นไปคะ?", ko: "몇 시부터요?" },
  "何時間ですか？": { en: "How long is it?", zh: "多长时间？", th: "นานแค่ไหนคะ?", ko: "얼마나 오래 되나요?" },
  "料金はいくらですか？": { en: "How much does it cost?", zh: "多少钱？", th: "ราคาเท่าไหร่คะ?", ko: "얼마예요?" },
  "予約できますか？": { en: "Can I make a reservation?", zh: "可以预约吗？", th: "จองได้ไหมคะ?", ko: "예약할 수 있나요?" },
  "お願いします": { en: "Please!", zh: "拜托了！", th: "ด้วยนะคะ!", ko: "부탁드려요!" },
  "ありがとう": { en: "Thank you", zh: "谢谢", th: "ขอบคุณ", ko: "감사해요" },
  "また来るね": { en: "See you next time!", zh: "下次再来哦！", th: "มาอีกนะ!", ko: "또 올게요!" },
};
function glossaryTranslate(text, target) {
  let out = String(text || "");
  let hit = false;
  for (const [ja, table] of Object.entries(GLOSSARY)) {
    if (out.includes(ja) && table[target]) {
      out = out.split(ja).join(table[target]);
      hit = true;
    }
  }
  return { text: out, hit };
}
/* Naive demo: if the text is mostly Latin characters, pretend it's English
   and translate to Japanese with the reverse glossary + a label. */
const GLOSSARY_REV = Object.fromEntries(Object.entries(GLOSSARY).flatMap(([ja, table]) =>
  Object.entries(table).map(([code, val]) => [val, [code, ja]])));
function glossaryTranslateForeign(text) {
  let out = String(text || "");
  let hit = false;
  for (const [en, [code, ja]] of Object.entries(GLOSSARY_REV)) {
    if (out.toLowerCase().includes(en.toLowerCase())) {
      out = out.replace(new RegExp(en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), ja);
      hit = true;
    }
  }
  return { text: out, hit };
}
const detectLang = (text) => {
  const v = String(text || "");
  if (/[\u3040-\u30ff\u30a0-\u30ff\u4e00-\u9fff]/.test(v)) return "ja";
  if (/[\u0e00-\u0e7f]/.test(v)) return "th";
  if (/[\uac00-\ud7af]/.test(v)) return "ko";
  if (/[a-zA-Z]/.test(v)) return "en";
  return "en";
};
const myMessages = () => {
  const all = loadJSON(LS_MSGS, []);
  return all.filter((m) => session && m.castId === session.castId);
};
const upsertMessage = (m) => {
  const all = loadJSON(LS_MSGS, []);
  all.unshift(m);
  saveJSON(LS_MSGS, all);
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
/* v62 state */
let profileData = null; /* fetched data/profiles/<castId>.json, tagged with _for */
let replyLang = "ja";
let profState = { catch: null, intro: null }; /* null = untouched, prefill from data/request */
let wishState = { date: "", wish: "work" };
let limState = { want: null }; /* null = follow the saved wish */
let trState = { src: "", lang: "en", shown: false };
let profFlash = "";
let wishFlash = "";
let limFlash = "";
const blankForm = () => ({ title: "", body: "", sched: false, schedAt: "", visibility: "public" });
/* v63 state: polish backup / comparison + AI slot note (per render) */
let polishState = { before: "", after: "", aiShown: false };
const blankPolish = () => ({ before: "", after: "", aiShown: false });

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
  /* v62: keep the rich-console inputs across re-renders too */
  const pc = document.getElementById("cp-prof-catch");
  if (pc) profState.catch = pc.value;
  const pi = document.getElementById("cp-prof-intro");
  if (pi) profState.intro = pi.value;
  const wd = document.getElementById("cp-wish-date");
  if (wd) wishState.date = wd.value;
  const wr = document.querySelector('input[name="cp-wish"]:checked');
  if (wr) wishState.wish = wr.value;
  const lr = document.querySelector('input[name="cp-lim"]:checked');
  if (lr) limState.want = lr.value === "yes";
  const ts = document.getElementById("cp-tr-src");
  if (ts) trState.src = ts.value;
  const tl = document.getElementById("cp-tr-lang");
  if (tl) trState.lang = tl.value;
}

/* ---------- v62: notices / profile requests / shift wishes / limited wish ---------- */
const myProfileReq = () => loadJSON(LS_PROFILEREQ, {})[session.castId] || null;
function currentProfile(me) {
  const loaded = !!(profileData && profileData._for === session.castId && profileData.profile);
  return {
    catch: (me?.caption && (me.caption.ja || "")) || "",
    intro: loaded ? (profileData.profile.ja || "") : "",
    introLoaded: loaded,
  };
}
function myShiftWishes() {
  const all = loadJSON(LS_SHIFTWISH, []);
  return (Array.isArray(all) ? all : [])
    .filter((w) => w && w.castId === session.castId)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
}
const myLimitedWish = () => loadJSON(LS_LIMITEDWISH, {})[session.castId] || null;
/* her current limited state, mirroring the admin store in this browser */
function limitedStatus(me) {
  const al = loadJSON(LS_ADMIN_LIMITED, {});
  const store = al && typeof al === "object" && !Array.isArray(al) ? al : {};
  const entry = store[session.shopId];
  const shop = shops.find((s) => s.id === session.shopId);
  const shopOn = entry && typeof entry.enabled === "boolean" ? entry.enabled : !!shop?.limitedEnabled;
  let castOn = null;
  for (const shopId of Object.keys(store)) {
    const m = store[shopId] && store[shopId].castOptIn;
    if (m && typeof m[session.castId] === "boolean") { castOn = m[session.castId]; break; }
  }
  if (castOn === null) castOn = !!me?.limitedOptIn;
  return { shopOn, castOn };
}
/* diary votes on her own published diary entries (public-side key) */
function diaryVoteSig() {
  const votes = loadJSON(LS_DIARY_VOTES, {});
  const mine = new Set(diaryData.filter((d) => d.castId === session.castId).map((d) => d.id));
  const out = {};
  if (votes && typeof votes === "object") {
    for (const [pid, kind] of Object.entries(votes)) if (mine.has(pid)) out[pid] = kind;
  }
  return out;
}
/* generate notices from same-browser events; first run only seeds the
   known sets so the existing backlog never floods the list */
function syncNotices() {
  const revs = myReviews();
  const keys = revs.map(reviewKeyOf);
  const sig = diaryVoteSig();
  const store = loadJSON(LS_NOTICES, null);
  if (!store || !Array.isArray(store.list) || !Array.isArray(store.seenReviews)) {
    saveJSON(LS_NOTICES, { seenReviews: keys, voteSig: sig, list: [] });
    return;
  }
  const seen = new Set(store.seenReviews);
  for (const r of revs) {
    const k = reviewKeyOf(r);
    if (!seen.has(k)) {
      seen.add(k);
      store.list.unshift({
        id: "N-" + Date.now() + "-" + k, kind: "review",
        text: r.title ? t().noticeReview(r.title) : t().noticeReviewNoTitle, at: new Date().toISOString(), read: false,
      });
    }
  }
  const prev = store.voteSig || {};
  for (const [pid, kind] of Object.entries(sig)) {
    if (kind === "like" && prev[pid] !== "like") {
      const post = diaryData.find((d) => d.id === pid);
      store.list.unshift({
        id: "N-" + Date.now() + "-like-" + pid, kind: "diaryLike",
        text: t().noticeDiaryLike(post?.title || pid), at: new Date().toISOString(), read: false,
      });
    }
  }
  store.seenReviews = [...seen];
  store.voteSig = sig;
  saveJSON(LS_NOTICES, store);
}
function noticesHTML() {
  const store = loadJSON(LS_NOTICES, { list: [] });
  const list = Array.isArray(store.list) ? store.list : [];
  const unread = list.filter((n) => !n.read).length;
  return `<section class="cp-card"><h2>${esc(t().notices)}${unread ? ` <span class="cp-badge unread">${unread}</span>` : ""}</h2>
    ${list.length ? list.slice(0, 10).map((n) => `<div class="cp-notice ${n.read ? "read" : ""}"><p>${esc(n.text)}</p><span class="cp-post-date">${esc((n.at || "").slice(0, 10))}</span></div>`).join("") : `<p class="cp-empty">${esc(t().noticesEmpty)}</p>`}
    ${unread ? `<button type="button" class="cp-btn small" id="cp-notices-read">${esc(t().markRead)}</button>` : ""}
  </section>`;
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
  document.getElementById("cp-login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const cast = castById.get(castSel.value);
    if (!cast) return;
    session = { castId: cast.id, shopId: shopSel.value, name: nameOf(cast) };
    saveJSON(LS_SESSION, session);
    editingId = null; photoData = null; flash = ""; formState = blankForm();
    replyUI = { key: null, text: "" }; replyLang = "ja";
    profState = { catch: null, intro: null }; wishState = { date: "", wish: "work" };
    limState = { want: null }; trState = { src: "", lang: "en", shown: false };
    await ensureProfile();
    renderMain();
  });
}

/* fetch the signed-in cast's separated profile file (introduction text) */
async function ensureProfile() {
  if (!session) return;
  if (profileData && profileData._for === session.castId) return;
  try {
    const r = await fetch(`../data/profiles/${session.castId}.json`);
    if (r.ok) { const d = await r.json(); profileData = { ...d, _for: session.castId }; return; }
  } catch {}
  profileData = { _for: session.castId };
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
    ${distHTML()}
    ${recentHTML()}
    ${calendarHTML(me)}
    ${trendHTML()}
  </section>`;
}

/* v62: rating distribution from her own reviews (real data only) */
function distHTML() {
  const revs = myReviews();
  if (!revs.length) return "";
  const buckets = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  revs.forEach((r) => {
    const v = Number(r.score);
    if (v) buckets[Math.min(5, Math.max(1, Math.round(v)))]++;
  });
  const max = Math.max(1, ...Object.values(buckets));
  return `<h3 class="cp-sub">${esc(t().distTitle)}</h3>
    ${[5, 4, 3, 2, 1].map((star) => `<div class="cp-dist-row"><span class="cp-dist-star">★${star}</span>
      <span class="cp-bar"><span class="cp-bar-fill" style="width:${Math.round((buckets[star] / max) * 100)}%"></span></span>
      <span class="cp-dist-num">${buckets[star]}</span></div>`).join("")}`;
}

/* v62: latest reviews feed (newest first by date) */
function recentHTML() {
  const revs = [...myReviews()].sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))).slice(0, 3);
  if (!revs.length) return "";
  return `<h3 class="cp-sub">${esc(t().recentTitle)}</h3>
    ${revs.map((r) => `<div class="cp-feed-item">
      <div class="cp-review-head"><span class="cp-score">★ ${r.score ? Number(r.score).toFixed(1) : "—"}</span>
      <strong class="cp-review-title">${esc(r.title || "")}</strong></div>
      <div class="cp-review-meta">${esc(r.reviewer || "")} ・ ${esc(r.date || "")}</div>
      <p class="cp-feed-body">${esc(String(r.body || "").slice(0, 90))}</p>
    </div>`).join("")}`;
}

/* v62: this month's calendar from the weekly schedule + her wishes */
function calendarHTML(me) {
  const weekly = me?.schedule?.weekly || {};
  const dayKeys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const wishes = {};
  myShiftWishes().forEach((w) => { wishes[w.date] = w.wish; });
  let cells = "";
  for (let i = 0; i < first; i++) cells += `<span class="cp-cal-cell empty"></span>`;
  for (let d = 1; d <= days; d++) {
    const dt = new Date(y, m, d);
    const working = !!weekly[dayKeys[dt.getDay()]];
    const iso = `${y}-${pad2(m + 1)}-${pad2(d)}`;
    const w = wishes[iso];
    cells += `<span class="cp-cal-cell${working ? " on" : ""}${d === now.getDate() ? " today" : ""}">${d}${w ? `<em class="cp-cal-wish ${w === "work" ? "work" : "off"}">${w === "work" ? "●" : "×"}</em>` : ""}</span>`;
  }
  const heads = lang === "ja" ? ["日", "月", "火", "水", "木", "金", "土"] : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  return `<h3 class="cp-sub">${esc(t().calTitle)}</h3>
    <div class="cp-cal-heads">${heads.map((h) => `<span>${h}</span>`).join("")}</div>
    <div class="cp-cal">${cells}</div>
    <p class="cp-note">${esc(t().calNote)}</p>`;
}

/* v62: diary post counts for the last 7 days (published data + her posts) */
function trendHTML() {
  const rows = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const label = `${d.getMonth() + 1}/${d.getDate()}`;
    const hit = (dateStr) => { const s = String(dateStr || ""); return s === label || s.startsWith(label + " "); };
    const count = diaryData.filter((x) => x.castId === session.castId && hit(x.date)).length
      + myPosts().filter((p) => p.status === "posted" && hit(p.date)).length;
    rows.push({ label, count });
  }
  const max = Math.max(1, ...rows.map((r) => r.count));
  return `<h3 class="cp-sub">${esc(t().trendTitle)}</h3>
    ${rows.map((r) => `<div class="cp-dist-row"><span class="cp-dist-star">${esc(r.label)}</span>
      <span class="cp-bar"><span class="cp-bar-fill" style="width:${Math.round((r.count / max) * 100)}%"></span></span>
      <span class="cp-dist-num">${r.count}</span></div>`).join("")}`;
}

/* v62: profile change request form */
function profileHTML(me) {
  const cur = currentProfile(me);
  const req = myProfileReq();
  const catchVal = profState.catch !== null ? profState.catch : (req ? req.catch : cur.catch);
  const introVal = profState.intro !== null ? profState.intro : (req ? req.intro : cur.intro);
  return `<section class="cp-card"><h2>${esc(t().profTitle)}</h2>
    ${req ? `<p><span class="cp-badge sched">${esc(t().profPending)}</span> <span class="cp-post-date">${esc((req.at || "").slice(0, 10))}</span></p>` : ""}
    ${profFlash ? `<p class="cp-flash">${esc(profFlash)}</p>` : ""}
    <label class="cp-label" for="cp-prof-catch">${esc(t().profCatch)}</label>
    <input class="cp-input" id="cp-prof-catch" type="text" placeholder="${esc(t().profCatchPh)}" value="${esc(catchVal)}">
    <label class="cp-label" for="cp-prof-intro">${esc(t().profIntro)}</label>
    <textarea class="cp-textarea" id="cp-prof-intro" placeholder="${esc(t().profIntroPh)}">${esc(introVal)}</textarea>
    ${cur.introLoaded ? "" : `<p class="cp-note">${esc(t().profLoadNote)}</p>`}
    <button type="button" class="cp-btn primary" id="cp-prof-save">${esc(t().profSave)}</button>
    <p class="cp-note">${esc(t().profNote)}</p>
  </section>`;
}

/* v62: shift wishes form + her list */
function wishesHTML() {
  const wishes = myShiftWishes();
  return `<section class="cp-card"><h2>${esc(t().wishTitle)}</h2>
    ${wishFlash ? `<p class="cp-flash">${esc(wishFlash)}</p>` : ""}
    <label class="cp-label" for="cp-wish-date">${esc(t().wishDate)}</label>
    <input class="cp-input" id="cp-wish-date" type="date" value="${esc(wishState.date)}">
    <div class="cp-vis-row" style="margin-top:12px">
      <label class="cp-radio"><input type="radio" name="cp-wish" value="work" ${wishState.wish !== "off" ? "checked" : ""}> ${esc(t().wishWork)}</label>
      <label class="cp-radio"><input type="radio" name="cp-wish" value="off" ${wishState.wish === "off" ? "checked" : ""}> ${esc(t().wishOff)}</label>
    </div>
    <button type="button" class="cp-btn primary" id="cp-wish-add">${esc(t().wishAdd)}</button>
    <p class="cp-note">${esc(t().wishNote)}</p>
    ${wishes.length ? wishes.map((w) => `<div class="cp-post">
      <div class="cp-post-head"><span class="cp-badge ${w.wish === "off" ? "draft" : "posted"}">${esc(w.wish === "off" ? t().wishOff : t().wishWork)}</span>
      <span class="cp-post-date">${esc(w.date)}</span></div>
      <div class="cp-post-actions"><button type="button" class="cp-btn small" data-wish-del="${esc(w.id)}">${esc(t().wishDel)}</button></div>
    </div>`).join("") : `<p class="cp-empty">${esc(t().wishEmpty)}</p>`}
  </section>`;
}

/* v62: members-only (v57) — her own wish + current state */
function limitedHTML(me) {
  const st = limitedStatus(me);
  const wish = myLimitedWish();
  const want = limState.want !== null ? limState.want : (wish ? !!wish.want : false);
  return `<section class="cp-card"><h2>${esc(t().limTitle)}</h2>
    ${limFlash ? `<p class="cp-flash">${esc(limFlash)}</p>` : ""}
    <p class="cp-note" style="margin-top:0">${esc(st.shopOn ? t().limShopOn : t().limShopOff)}<br>${esc(st.castOn ? t().limNowOn : t().limNowOff)}</p>
    <div class="cp-vis-row">
      <label class="cp-radio"><input type="radio" name="cp-lim" value="yes" ${want ? "checked" : ""}> ${esc(t().limWant)}</label>
      <label class="cp-radio"><input type="radio" name="cp-lim" value="no" ${want ? "" : "checked"}> ${esc(t().limNotWant)}</label>
    </div>
    <button type="button" class="cp-btn primary" id="cp-lim-save">${esc(t().limSave)}</button>
    <p class="cp-note">${esc(t().limNote)}</p>
    <p class="cp-note">${esc(t().limPseudo)}</p>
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
      ${reply ? `<div class="cp-reply-box"><p>${esc(reply.text)}</p><span class="cp-post-date">${esc((reply.at || "").slice(0, 10))}</span>${reply.lang ? ` <span class="cp-badge lang">${esc(t().langBadge[reply.lang] || reply.lang)}</span>` : ""}</div>` : ""}
      ${open ? `<div class="cp-reply-editor">
        <p class="cp-label" style="margin-top:0">${esc(t().replyLang)}</p>
        <div class="cp-tpls">${REPLY_LANGS.map((l) => `<button type="button" class="cp-tpl ${replyLang === l.code ? "sel" : ""}" data-reply-lang="${l.code}">${esc(l.label)}</button>`).join("")}</div>
        <p class="cp-note" style="margin:0 0 8px">${esc(t().tplLabel)}</p>
        <div class="cp-tpls">${REPLY_TPLS[replyLang].map((fn, i) => `<button type="button" class="cp-tpl" data-tpl="${i}">${esc(REPLY_TPL_SHORT[replyLang][i])}</button>`).join("")}</div>
        <button type="button" class="cp-mic mini" id="cp-reply-mic">${micSVG()}<span>${esc(t().mic)}</span></button>
        <p class="cp-note" id="cp-reply-mic-note">${esc(t().micNote)}</p>
        <textarea class="cp-textarea" id="cp-reply-text" placeholder="${esc(t().replyPh)}">${esc(replyUI.text)}</textarea>
        <div class="cp-row">
          <button type="button" class="cp-btn primary" data-reply-save="${esc(key)}">${esc(t().replySave)}</button>
          ${reply ? `<button type="button" class="cp-btn" data-reply-del="${esc(key)}">${esc(t().replyDel)}</button>` : ""}
        </div>
        <p class="cp-note">${esc(t().replyNote)}</p>
        <div class="cp-translate">
          <p class="cp-label">${esc(t().trTitle)}</p>
          <textarea class="cp-textarea small" id="cp-tr-src" placeholder="${esc(t().trSrcPh)}">${esc(trState.src)}</textarea>
          <div class="cp-row">
            <select class="cp-select" id="cp-tr-lang" aria-label="${esc(t().trTo)}">${REPLY_LANGS.map((l) => `<option value="${l.code}" ${trState.lang === l.code ? "selected" : ""}>${esc(l.label)}</option>`).join("")}</select>
            <button type="button" class="cp-btn" id="cp-tr-btn">${esc(t().trBtn)}</button>
          </div>
          <div class="cp-tr-result" id="cp-tr-result">${trState.shown ? esc(t().trUnconnected) : ""}</div>
        </div>
      </div>` : `<button type="button" class="cp-btn small" data-reply-open="${esc(key)}">${esc(reply ? t().replyEdit : t().replyBtn)}</button>`}
    </article>`;
  };
  return `<section class="cp-card"><h2>${esc(t().reviewsTitle)}（${revs.length}）</h2>
    ${reviewFlash ? `<p class="cp-flash">${esc(reviewFlash)}</p>` : ""}
    ${revs.length ? revs.map(card).join("") : `<p class="cp-empty">${esc(t().reviewsEmpty)}</p>`}
  </section>`;
}

function messagesHTML() {
  const msgs = myMessages();
  const thread = msgs.map((m) => {
    const isGuest = m.from === "guest";
    const translated = isGuest && m.origLang && m.origLang !== "ja"
      ? `<div class="cp-msg-trans"><span class="cp-msg-badge">${esc(t().msgTranslated)}</span>${esc(m.text)}</div>
         <div class="cp-msg-orig">${esc(m.origText)}</div>`
      : isGuest && m.origLang === "ja"
        ? `<div class="cp-msg-trans">${esc(m.text)}</div>`
        : `<div class="cp-msg-trans">${esc(m.text)}</div>`;
    return `<div class="cp-msg ${isGuest ? "guest" : "me"}">
      <div class="cp-msg-who">${esc(isGuest ? t().msgGuest : session.name)}${m.origLang ? ` <span class="cp-msg-badge">${esc(t().msgLangBadge(m.origLang))}</span>` : ""}</div>
      ${translated}
      <div class="cp-msg-time">${esc((m.at || "").slice(5, 16).replace("T", " "))}</div>
    </div>`;
  }).join("");
  return `<section class="cp-card cp-msg-card"><h2>${esc(t().msgTitle)}（${msgs.length}）</h2>
    <p class="cp-note">${esc(t().msgLead)}</p>
    <div class="cp-msg-log" id="cp-msg-log">
      ${thread || `<p class="cp-empty">${esc(t().msgEmpty)}</p>`}
    </div>
    <div class="cp-msg-composer">
      <button type="button" class="cp-mic mini" id="cp-msg-mic">${micSVG()}<span>${esc(t().msgVoice)}</span></button>
      <p class="cp-note" id="cp-msg-mic-note">${esc(t().msgVoiceNote)}</p>
      <textarea class="cp-textarea cp-msg-input" id="cp-msg-input" placeholder="${esc(t().msgReplyPh)}"></textarea>
      <button type="button" class="cp-btn primary" id="cp-msg-send">${esc(t().msgSend)}</button>
    </div>
    <p class="cp-note">${esc(t().msgDemoNote)}</p>
  </section>`;
}

function renderMain() {
  polishState = blankPolish(); /* v63: polish comparison lives only within one render */
  const me = castById.get(session.castId);
  const shop = shops.find((s) => s.id === session.shopId);
  syncNotices();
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
    ${noticesHTML()}
    ${dashboardHTML(me)}
    ${messagesHTML()}
    ${reviewsHTML()}
    <form class="cp-card" id="cp-form">
      <h2><span class="cp-step">1</span>${esc(t().stepTitle)}</h2>
      <input class="cp-input" id="cp-title-in" type="text" placeholder="${esc(t().titlePh)}" value="${esc(editing ? editing.title : formState.title)}">
      <h2 style="margin-top:22px"><span class="cp-step">2</span>${esc(t().stepBody)}</h2>
      <button type="button" class="cp-mic" id="cp-mic">${micSVG()}<span>${esc(t().mic)}</span></button>
      <p class="cp-note" id="cp-mic-note">${esc(t().micNote)}</p>
      <textarea class="cp-textarea" id="cp-body" placeholder="${esc(t().bodyPh)}" style="margin-top:12px">${esc(editing ? editing.body : formState.body)}</textarea>
      <button type="button" class="cp-btn" id="cp-draft">${esc(t().draftAssist)}</button>
      <button type="button" class="cp-btn" id="cp-draft-en">${esc(t().draftEn)}</button>
      <div class="cp-polish-row">
        <button type="button" class="cp-btn" id="cp-polish">${esc(t().polish)}</button>
        <button type="button" class="cp-btn" id="cp-polish-undo" hidden>${esc(t().polishUndo)}</button>
        <button type="button" class="cp-btn" id="cp-ai-polish">${esc(t().aiPolish)}</button>
      </div>
      <p class="cp-note" id="cp-polish-note"></p>
      <div class="cp-diff" id="cp-polish-diff" hidden>
        <p class="cp-label">${esc(t().polishBefore)}</p>
        <p class="cp-diff-text" id="cp-diff-before"></p>
        <p class="cp-label">${esc(t().polishAfter)}</p>
        <p class="cp-diff-text" id="cp-diff-after"></p>
      </div>
      <div class="cp-tr-result" id="cp-ai-result">${polishState.aiShown ? esc(t().aiUnconnected) : ""}</div>
      <p class="cp-label" style="margin-top:16px">${esc(t().emojiLabel)}</p>
      <div class="cp-emoji-palette" id="cp-emoji-palette">${EMOJI_PALETTE.map((e) => `<button type="button" class="cp-emoji" data-emoji="${e}" aria-label="${e}">${e}</button>`).join("")}</div>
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
    ${profileHTML(me)}
    ${wishesHTML()}
    ${limitedHTML(me)}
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
  profFlash = "";
  wishFlash = "";
  limFlash = "";
  document.getElementById("cp-lang").addEventListener("click", toggleLang);
  document.getElementById("cp-logout").addEventListener("click", () => {
    session = null; saveJSON(LS_SESSION, null); editingId = null; photoData = null; formState = blankForm(); replyUI = { key: null, text: "" };
    profileData = null; replyLang = "ja";
    profState = { catch: null, intro: null }; wishState = { date: "", wish: "work" };
    limState = { want: null }; trState = { src: "", lang: "en", shown: false };
    polishState = blankPolish();
    renderLogin();
  });
  wireForm(me);
  wireReviews(me);
  wireRich(me);
  wireMessages(me);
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
    replyLang = existing && existing.lang && REPLY_TPLS[existing.lang] ? existing.lang : "ja";
    trState = { src: "", lang: "en", shown: false };
    renderMain();
  }));
  if (replyUI.key) {
    const rev = myReviews().find((r) => reviewKeyOf(r) === replyUI.key);
    const ta = document.getElementById("cp-reply-text");
    if (ta) ta.addEventListener("input", () => { replyUI.text = ta.value; });
    root.querySelectorAll("[data-reply-lang]").forEach((b) => b.addEventListener("click", () => {
      syncReplyText();
      captureForm();
      replyLang = b.dataset.replyLang;
      renderMain();
    }));
    root.querySelectorAll("[data-tpl]").forEach((b) => b.addEventListener("click", () => {
      const fn = REPLY_TPLS[replyLang][Number(b.dataset.tpl)];
      if (!fn || !ta) return;
      const tplName = replyLang === "ja" ? session.name : (me?.name?.en || session.name);
      ta.value = fn(tplName, rev?.reviewer || "");
      replyUI.text = ta.value;
      ta.focus();
    }));
    /* v62: free-text translation slot — no service connected, so the
       button only surfaces the explicit unconnected note */
    const trSrc = document.getElementById("cp-tr-src");
    if (trSrc) trSrc.addEventListener("input", () => { trState.src = trSrc.value; });
    const trLang = document.getElementById("cp-tr-lang");
    if (trLang) trLang.addEventListener("change", () => { trState.lang = trLang.value; });
    const trBtn = document.getElementById("cp-tr-btn");
    if (trBtn) trBtn.addEventListener("click", () => {
      if (trSrc) trState.src = trSrc.value;
      if (trLang) trState.lang = trLang.value;
      trState.shown = true;
      syncReplyText();
      captureForm();
      renderMain();
    });
    attachVoice(document.getElementById("cp-reply-mic"), document.getElementById("cp-reply-mic-note"), ta,
      (v) => { replyUI.text = v; });
    root.querySelectorAll("[data-reply-save]").forEach((b) => b.addEventListener("click", () => {
      const key = b.dataset.replySave;
      const text = (ta ? ta.value : replyUI.text).trim();
      if (!text) { reviewFlash = t().replyNeed; captureForm(); renderMain(); return; }
      const all = myReplies();
      all[key] = {
        shopId: session.shopId, idx: Number(key.split(":").pop()), castId: session.castId,
        author: session.name, text, lang: replyLang, at: new Date().toISOString(),
      };
      saveJSON(LS_REPLIES, all);
      replyUI = { key: null, text: "" };
      trState = { src: "", lang: "en", shown: false };
      reviewFlash = t().replySaved;
      captureForm();
      renderMain();
    }));
    root.querySelectorAll("[data-reply-del]").forEach((b) => b.addEventListener("click", () => {
      const all = myReplies();
      delete all[b.dataset.replyDel];
      saveJSON(LS_REPLIES, all);
      replyUI = { key: null, text: "" };
      trState = { src: "", lang: "en", shown: false };
      reviewFlash = t().replyDeleted;
      captureForm();
      renderMain();
    }));
  }
}

/* ---------- v62: notices / profile request / shift wishes / limited wish ---------- */
function wireRich(me) {
  const readBtn = document.getElementById("cp-notices-read");
  if (readBtn) readBtn.addEventListener("click", () => {
    const store = loadJSON(LS_NOTICES, { list: [] });
    (store.list || []).forEach((n) => { n.read = true; });
    saveJSON(LS_NOTICES, store);
    captureForm();
    renderMain();
  });
  const profSave = document.getElementById("cp-prof-save");
  if (profSave) profSave.addEventListener("click", () => {
    const cur = currentProfile(me);
    const all = loadJSON(LS_PROFILEREQ, {});
    all[session.castId] = {
      shopId: session.shopId, castId: session.castId, author: session.name,
      catch: document.getElementById("cp-prof-catch")?.value.trim() ?? "",
      intro: document.getElementById("cp-prof-intro")?.value.trim() ?? "",
      before: { catch: cur.catch, intro: cur.intro },
      at: new Date().toISOString(),
    };
    saveJSON(LS_PROFILEREQ, all);
    profState = { catch: null, intro: null };
    profFlash = t().profSaved;
    captureForm();
    /* captureForm just read the (now stale) profile inputs back in; reset again */
    profState = { catch: null, intro: null };
    renderMain();
  });
  const wishDate = document.getElementById("cp-wish-date");
  if (wishDate) {
    const now = new Date();
    const iso = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    wishDate.min = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    wishDate.max = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30));
    wishDate.addEventListener("change", () => { wishState.date = wishDate.value; });
  }
  root.querySelectorAll('input[name="cp-wish"]').forEach((r) => r.addEventListener("change", () => { wishState.wish = r.value; }));
  const wishAdd = document.getElementById("cp-wish-add");
  if (wishAdd) wishAdd.addEventListener("click", () => {
    captureForm();
    const date = wishState.date;
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30).getTime();
    const picked = date ? new Date(date + "T00:00:00").getTime() : NaN;
    if (isNaN(picked) || picked < start || picked > end) { wishFlash = t().wishRangeError; renderMain(); return; }
    const all = loadJSON(LS_SHIFTWISH, []);
    const list = (Array.isArray(all) ? all : []).filter((w) => !(w.castId === session.castId && w.date === date));
    list.push({
      id: "W-" + Date.now(), castId: session.castId, shopId: session.shopId,
      author: session.name, date, wish: wishState.wish === "off" ? "off" : "work",
      at: new Date().toISOString(),
    });
    saveJSON(LS_SHIFTWISH, list);
    wishFlash = t().wishSaved;
    renderMain();
  });
  root.querySelectorAll("[data-wish-del]").forEach((b) => b.addEventListener("click", () => {
    const all = loadJSON(LS_SHIFTWISH, []);
    saveJSON(LS_SHIFTWISH, (Array.isArray(all) ? all : []).filter((w) => w.id !== b.dataset.wishDel));
    captureForm();
    renderMain();
  }));
  root.querySelectorAll('input[name="cp-lim"]').forEach((r) => r.addEventListener("change", () => { limState.want = r.value === "yes"; }));
  const limSave = document.getElementById("cp-lim-save");
  if (limSave) limSave.addEventListener("click", () => {
    captureForm();
    const all = loadJSON(LS_LIMITEDWISH, {});
    all[session.castId] = {
      shopId: session.shopId, castId: session.castId, author: session.name,
      want: limState.want === true, at: new Date().toISOString(),
    };
    saveJSON(LS_LIMITEDWISH, all);
    limFlash = t().limSaved;
    renderMain();
  });
}

/* ---------- v63: rule-based diary polish ("整える") ----------
   Runs entirely on-device: strips filler words (口癖) that speech
   recognition leaves behind, completes sentence punctuation, adds a
   line break every 3 sentences inside long paragraphs, and appends
   at most one keyword-mapped emoji per sentence (skipped when the
   sentence already carries an emoji / ♡ / ♪). The result is only
   placed into the textarea — she reviews and edits before posting. */
const POLISH_FILLERS = ["えーと", "えっと", "あのー", "そのー", "なんか", "うーん", "んーと"];
const POLISH_EMOJI = [
  [/ありがと/, "💖"],
  [/嬉し|うれし/, "😊"],
  [/楽し|たのし/, "🎵"],
  [/おはよう/, "☀️"],
  [/こんばんは/, "🌙"],
  [/今日/, "🗓"],
  [/明日/, "🌈"],
  [/出勤/, "✨"],
  [/終わ|おしまい/, "🌙"],
  [/会(いた|える|え)/, "💕"],
  [/大好き/, "💖"],
  [/写真/, "📸"],
  [/ご(飯|はん)|食べ/, "🍰"],
  [/寒い/, "❄️"],
  [/暑い/, "☀️"],
  [/雨/, "☔"],
  [/予約/, "📩"],
  [/眠い|ねむい/, "💤"],
];
const EMOJI_PALETTE = ["♡", "💕", "✨", "🎵", "😊", "🥰", "📸", "🌸", "🌙", "☀️", "🍰", "❄️", "☔", "💤", "📩", "🌈"];
const hasEmojiMark = (s) => /\p{Extended_Pictographic}/u.test(s) || /[♡♥♪]/.test(s);

function stripFillers(s) {
  const alt = POLISH_FILLERS.join("|");
  let out = s;
  /* filler at the start of the text / a line, with its trailing comma */
  out = out.replace(new RegExp(`(^|\\n)[ \\t]*(?:${alt})[、,]?[ \\t]*`, "g"), "$1");
  /* filler right after sentence punctuation */
  out = out.replace(new RegExp(`([。！？!?])[ \\t]*(?:${alt})[、,]?[ \\t]*`, "g"), "$1");
  /* filler right after a comma */
  out = out.replace(new RegExp(`、[ \\t]*(?:${alt})[、,]?[ \\t]*`, "g"), "、");
  return out;
}

function polishText(raw) {
  let s = String(raw || "").replace(/\r\n?/g, "\n");
  s = stripFillers(s);
  s = s.replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n");
  const paras = s.split("\n").map((line) => line.trim()).filter((line) => line.length);
  const out = paras.map((line) => {
    const parts = line.match(/[^。！？!?\n]+[。！？!?]?/g) || [];
    const sents = [];
    for (const p of parts) {
      let sent = p.trim().replace(/\s+/g, " ");
      if (!sent) continue;
      sent = sent.replace(/[、,]+$/, "。"); /* trailing comma -> full stop */
      if (!/[。！？!?]$/.test(sent) && !hasEmojiMark(sent)) sent += "。";
      if (!hasEmojiMark(sent)) {
        for (const [re, em] of POLISH_EMOJI) {
          if (re.test(sent)) { sent += em; break; } /* at most one per sentence */
        }
      }
      sents.push(sent);
    }
    if (sents.length >= 4) {
      const chunks = [];
      for (let i = 0; i < sents.length; i += 3) chunks.push(sents.slice(i, i + 3).join(""));
      return chunks.join("\n");
    }
    return sents.join("");
  });
  return out.join("\n");
}
/* exposed for the local verification harness only */
window.__cpPolish = polishText;

/* ---------- v63: customer messages wiring ----------
   Incoming (guest) messages are shown in Japanese: real translation when a
   backend is configured, otherwise the small offline glossary + a label.
   Outgoing (cast) messages are written in Japanese and translated to the
   guest's detected language the same way. The thread lives in localStorage
   only (demo), one thread per cast. */
function wireMessages(me) {
  const log = document.getElementById("cp-msg-log");
  const input = document.getElementById("cp-msg-input");
  const sendBtn = document.getElementById("cp-msg-send");
  if (!log || !input || !sendBtn) return;
  log.scrollTop = log.scrollHeight;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const micBtn = document.getElementById("cp-msg-mic");
  const micNote = document.getElementById("cp-msg-mic-note");
  if (!SR && micBtn) {
    micBtn.disabled = true;
    if (micNote) micNote.textContent = t().msgVoiceUnsupported;
  } else if (micBtn) {
    attachVoice(micBtn, micNote, input);
  }
  sendBtn.addEventListener("click", () => {
    const text = input.value.trim();
    if (!text) return;
    const lastGuest = myMessages().find((m) => m.from === "guest");
    const guestLang = lastGuest?.origLang || "en";
    const translated = guestLang !== "ja" ? glossaryTranslate(text, guestLang) : { text, hit: false };
    upsertMessage({
      id: "MSG-" + Date.now(), castId: session.castId, from: "cast",
      text, origText: text, origLang: "ja", translatedTo: guestLang,
      at: new Date().toISOString(),
    });
    input.value = "";
    flash = t().msgSent;
    captureForm();
    renderMain();
  });
  /* Seed a demo incoming message on first visit so the feature is visible
     even without a real backend. One per cast, stored in the thread. The
     Japanese is produced by the offline glossary so the demo is honest. */
  if (myMessages().length === 0) {
    const origText = "Hi! " + "Can I make a reservation? " + "How much does it cost? " + "Please, take care of me.";
    const tr = glossaryTranslateForeign(origText);
    const seed = {
      id: "MSG-SEED-" + session.castId, castId: session.castId, from: "guest",
      origLang: "en", origText, text: tr.text,
      at: new Date(Date.now() - 3600 * 1000).toISOString(),
    };
    upsertMessage(seed);
    renderMain();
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
  /* v62: English draft template, available regardless of page language */
  const draftEnBtn = document.getElementById("cp-draft-en");
  if (draftEnBtn) draftEnBtn.addEventListener("click", () => {
    const name = me?.name?.en || (me ? nameOf(me) : session.name);
    if (!titleEl.value.trim()) titleEl.value = STR.en.tplTitle(name);
    const tpl = STR.en.tplBody(name);
    bodyEl.value = bodyEl.value ? bodyEl.value.replace(/\s*$/, "") + "\n\n" + tpl : tpl;
    bodyEl.focus();
  });
  /* v63: rule-based polish — fills the textarea + before/after
     comparison in place (no re-render, so focus and scroll stay) */
  const polishBtn = document.getElementById("cp-polish");
  if (polishBtn) polishBtn.addEventListener("click", () => {
    const note = document.getElementById("cp-polish-note");
    const cur = bodyEl.value;
    if (!cur.trim()) { if (note) note.textContent = t().polishNeed; bodyEl.focus(); return; }
    const after = polishText(cur);
    polishState.before = cur;
    polishState.after = after;
    bodyEl.value = after;
    const diff = document.getElementById("cp-polish-diff");
    if (diff) {
      document.getElementById("cp-diff-before").textContent = cur;
      document.getElementById("cp-diff-after").textContent = after;
      diff.hidden = false;
    }
    const undo = document.getElementById("cp-polish-undo");
    if (undo) undo.hidden = false;
    if (note) note.textContent = t().polishDone;
    bodyEl.focus();
  });
  const undoBtn = document.getElementById("cp-polish-undo");
  if (undoBtn) undoBtn.addEventListener("click", () => {
    if (polishState.before) bodyEl.value = polishState.before;
    polishState.before = ""; polishState.after = "";
    const diff = document.getElementById("cp-polish-diff");
    if (diff) diff.hidden = true;
    undoBtn.hidden = true;
    const note = document.getElementById("cp-polish-note");
    if (note) note.textContent = "";
    bodyEl.focus();
  });
  /* v63: AI polish slot — explicitly unconnected; the button only
     surfaces the note, no external call is made */
  const aiBtn = document.getElementById("cp-ai-polish");
  if (aiBtn) aiBtn.addEventListener("click", () => {
    polishState.aiShown = true;
    const r = document.getElementById("cp-ai-result");
    if (r) r.textContent = t().aiUnconnected;
  });
  /* v63: emoji palette — insert at the cursor in the body textarea */
  const palette = document.getElementById("cp-emoji-palette");
  if (palette) palette.querySelectorAll("[data-emoji]").forEach((b) => b.addEventListener("click", () => {
    const em = b.dataset.emoji;
    const start = bodyEl.selectionStart ?? bodyEl.value.length;
    const end = bodyEl.selectionEnd ?? start;
    bodyEl.value = bodyEl.value.slice(0, start) + em + bodyEl.value.slice(end);
    bodyEl.focus();
    const pos = start + em.length;
    try { bodyEl.setSelectionRange(pos, pos); } catch {}
  }));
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
  if (session && castById.has(session.castId)) { await ensureProfile(); renderMain(); }
  else { session = null; renderLogin(); }
}

boot();
