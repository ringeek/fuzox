/* FUZOX 店舗管理画面 — AI 予約対応・自動返信（v59）
   - 店舗側の AI 設定は localStorage の fuzox.admin.aiConfig.v1 に保存。
   - 公開サイト（ai.js の AI_CONFIG）とは別物：公開側はエンドポイント
     設定がコード内にあり、ここから「公開反映用エクスポート」で書き出す。
   - 本画面はデモ（疑似）：予約リクエストサンプルを AI 判定し、下書き
     返信を表示する。確定は「受付台帳の新規受付」から手動。 */

const LS_AI = "fuzox.admin.aiConfig.v1";
const AI_DEFAULTS = {
  endpoint: "",
  apiKey: "",
  autoBooking: false,
  translate: true,
  note: "",
};
function aiLoad() {
  try {
    const v = JSON.parse(localStorage.getItem(LS_AI));
    return { ...AI_DEFAULTS, ...(v && typeof v === "object" ? v : {}) };
  } catch { return { ...AI_DEFAULTS }; }
}
function aiSave(cfg) { localStorage.setItem(LS_AI, JSON.stringify(cfg)); }

window.__fuzoxAiAdmin = {
  load: aiLoad,
  save: aiSave,
  defaults: AI_DEFAULTS,
  /* 判定ヘルパー：予約意向の単純ルール（公開側 ai.js と同じ基準）。 */
  detectBookingIntent(text) {
    const value = String(text || "").toLocaleLowerCase();
    return [/\b予約\b/, /\bしやく\b/, /\b日程\b/, /\b日時\b/, /\b何時\b/, /\b何日\b/, /\b受付\b/, /\b空き\b/, /\b予定\b/, /\bコース\b/, /1[0-2]\/\d{1,2}/, /\b\d{1,2}:00\b/, /book/i, /\bbooking\b/, /\breserve\b/, /\bavailable\b/].some((re) => re.test(value));
  },
  /* サンプル自動返信（デモ用）。castName・dateText を渡すと埋め込む。 */
  demoReply({ castName, dateText, intent, autoBooking }) {
    if (intent === "booking") {
      return autoBooking
        ? `【自動返信】予約が確定いたしました。${castName}、${dateText}のお迎えを予定しております。お気をつけてお越しください。`
        : `【自動返信】予約のリクエストありがとうございます。${castName}の${dateText}の日程を確認次第、改めてご連絡いたします。`;
    }
    return `【自動返信】お問い合わせありがとうございます。確認のうえ、改めてお返事いたします。`;
  },
  /* 公開反映用：公開サイト ai.js の AI_CONFIG に渡すための JSON。 */
  buildPublishExport(cfg) {
    return {
      ai: {
        reply: { endpoint: cfg.endpoint, apiKey: cfg.apiKey, apiKeyHeader: "Authorization" },
        translate: { endpoint: cfg.endpoint, apiKey: cfg.apiKey, apiKeyHeader: "Authorization" },
        autoBooking: !!cfg.autoBooking,
        demoLatencyMs: 900,
      },
      generated_at: new Date().toISOString(),
    };
  },
};
