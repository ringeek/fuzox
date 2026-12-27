/* v59: AI layer for chat — auto-translate + auto-reply (booking intent).
   Static hosting has no backend of its own, so the AI endpoints are a
   config receptacle (same pattern as AUTH_PROVIDER_CONFIG in account.js):
   fill them in to go live, and until then the site runs in demo mode:
   intent is detected with a small local rule-set (en/ja), the reply is a
   canned template, and the UI says so. The on-site chat is a local
   demo store (localStorage), so an "auto-confirmed booking" here is a
   pending confirmation in that store, not a real order.
   Endpoint shapes (POST, JSON, response { "text": "..." }):
     translate: { source, target, text }  -> { text }
     reply:     { cast, lang, messages }  -> { text, intent }
   intent is one of "booking" | "question" | "other". */

import { messages } from "./i18n.js";

export const AI_CONFIG = {
  translate: { endpoint: "", apiKey: "", apiKeyHeader: "Authorization" },
  reply: { endpoint: "", apiKey: "", apiKeyHeader: "Authorization" },
  autoBooking: false, /* v59: keep off until the shop side confirms. */
  demoLatencyMs: 900, /* simulated think time in demo mode */
};

export function isAiEnabled() {
  return Boolean(AI_CONFIG.reply.endpoint || AI_CONFIG.translate.endpoint);
}

export function aiConfig() {
  return structuredClone(AI_CONFIG);
}

export function aiStatusText(t) {
  return isAiEnabled() ? t("aiOn") : t("aiDemo");
}

async function postJson(endpoint, apiKey, header, body) {
  const headers = { "content-type": "application/json" };
  if (apiKey) headers[header || "Authorization"] = apiKey.startsWith("Bearer") ? apiKey : `Bearer ${apiKey}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`AI endpoint ${response.status}`);
  const json = await response.json();
  return typeof json?.text === "string" ? json.text : typeof json === "string" ? json : "";
}

/* Detect a booking-ish intent from the latest customer message with a
   small rule-set (English + Japanese). Used in demo mode and as a
   fallback when the endpoint reply has no intent. */
export function detectBookingIntent(text, lang = "en") {
  if (!text) return false;
  const value = String(text).toLocaleLowerCase();
  const ja = [/\b予約\b/, /\bしやく\b/, /\b日程\b/, /\b日時\b/, /\b何時\b/, /\b何時間\b/, /\b何日\b/, /\b受付\b/, /\b空いて(?:います|ます|る|いる)?\b/, /\b空き\b/, /\b予定\b/, /\bコース\b/, /1[0-2]\/\d{1,2}/, /\b\d{1,2}:00\b/];
  const en = [/\bbook/i, /\bbooking/i, /\breserve/i, /\breservation/i, /\bslot/i, /\bwhen.*availab/i, /\bhow.*much/i, /\bavailable/i, /\b\d{1,2}:\d{2}/];
  const patterns = lang === "ja" ? ja : en;
  return patterns.some((re) => re.test(value));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* Auto-reply. Returns { text, intent, demo, translated }.
   `history` is the current thread (newest last). */
export async function aiReply({ cast, lang, history, autoBooking }) {
  const last = history?.at(-1);
  const text = last?.text ?? "";
  const config = AI_CONFIG.reply;
  if (config.endpoint) {
    try {
      const out = await postJson(config.endpoint, config.apiKey, config.apiKeyHeader, {
        cast, lang, messages: (history ?? []).slice(-8).map(({ text: t, reply, sentAt }) => ({ role: reply ? "cast" : "guest", text: t, at: sentAt })),
      });
      return { text: out, intent: detectBookingIntent(text, lang) ? "booking" : "other", demo: false, translated: false };
    } catch { /* fall through to demo */ }
  }
  if (AI_CONFIG.demoLatencyMs > 0) await sleep(AI_CONFIG.demoLatencyMs);
  const intent = detectBookingIntent(text, lang) ? "booking" : "question";
  const body = intent === "booking"
    ? (autoBooking ? t("aiBookingConfirmed", {}, lang) : t("aiBookingPending", {}, lang))
    : t("aiReplyQuestion", {}, lang);
  return { text: body, intent, demo: true, translated: false };
}

function t(key, values = {}, lang = "en") {
  const copy = messages[lang] ?? messages.en;
  return (copy[key] ?? messages.en[key] ?? key).replace(/\{(\w+)\}/g, (part, name) => values[name] ?? part);
}

/* Auto-translate the latest incoming message. Returns { text, demo }. */
export async function aiTranslate(text, target) {
  const config = AI_CONFIG.translate;
  if (config.endpoint) {
    try {
      const out = await postJson(config.endpoint, config.apiKey, config.apiKeyHeader, { source: "en", target, text });
      return { text: out, demo: false };
    } catch { /* fall through */ }
  }
  return { text, demo: true };
}

export const AI_ENDPOINTS = {
  reply: () => AI_CONFIG.reply.endpoint,
  translate: () => AI_CONFIG.translate.endpoint,
};
