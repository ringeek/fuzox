import { assetURL, breadcrumbs, escape, homeSegment, pageTitle } from "./components.js";

/* v59: shop chat-contact links (WhatsApp / Telegram / phone).
   Data source: shops.json (shop.whatsapp / shop.telegram / shop.tel) and,
   for per-cast contact rows, the cast's shop. The contact screen is a
   legalPages-style view ("contact"), so no new route plumbing is needed:
   app.js's readRoute() already accepts any view key and innerPage()
   renders legalPages-style content for it. */

function shopWhatsAppLink(shop, lang) {
  const number = String(shop.whatsapp ?? "").replace(/[^0-9]/g, "");
  if (!number) return "";
  const note = {
    en: "Contact via WhatsApp",
    ja: "WhatsAppで問い合わせる",
    zh: "通过WhatsApp联系",
    th: "ติดต่อผ่าน WhatsApp",
    ko: "WhatsApp으로 문의하기",
  }[lang] ?? "WhatsApp";
  return `<a class="contact-row contact-row--whatsapp"
    href="https://wa.me/${escape(number)}" target="_blank" rel="noopener">
    <span class="contact-glyph" aria-hidden="true">✆</span>
    <span class="contact-copy"><strong>WhatsApp</strong><small>${escape(note)}</small></span>
  </a>`;
}

function shopTelegramLink(shop, lang) {
  const user = String(shop.telegram ?? "").replace(/^@/, "").trim();
  if (!user) return "";
  const note = {
    en: "Contact via Telegram",
    ja: "Telegramで問い合わせる",
    zh: "通过Telegram联系",
    th: "ติดต่อผ่าน Telegram",
    ko: "Telegram으로 문의하기",
  }[lang] ?? "Telegram";
  return `<a class="contact-row contact-row--telegram"
    href="https://t.me/${escape(user)}" target="_blank" rel="noopener">
    <span class="contact-glyph" aria-hidden="true">➤</span>
    <span class="contact-copy"><strong>Telegram</strong><small>${escape(note)}</small></span>
  </a>`;
}

function shopTelLink(shop, t) {
  if (!shop.tel) return "";
  const digits = String(shop.tel).replace(/[^+\d]/g, "");
  return `<a class="contact-row contact-row--tel" href="tel:${escape(digits)}">
    <span class="contact-glyph" aria-hidden="true">☎</span>
    <span class="contact-copy"><strong>${escape(shop.tel)}</strong><small>${t("contactPhone")}</small></span>
  </a>`;
}

export function shopContactRows(shop, context) {
  const { lang, t } = context;
  const kakao = String(shop.kakao ?? "").trim();
  const kakaoLink = kakao
    ? `<a class="contact-row contact-row--kakao" href="https://kakaokn.com/${escape(kakao)}" target="_blank" rel="noopener">
      <span class="contact-glyph" aria-hidden="true">K</span>
      <span class="contact-copy"><strong>KakaoTalk</strong><small>${t("contactKakao")}</small></span>
    </a>`
    : "";
  return [shopWhatsAppLink(shop, lang), shopTelegramLink(shop, lang), kakaoLink, shopTelLink(shop, t)].filter(Boolean).join("");
}

/* The contact view. When the shop param is present, its own contact rows
   come first; otherwise all shops with a WhatsApp / Telegram link are
   listed (the "shop chat-contact" entry point from the home page and
   footer). */
export function contactPage(context) {
  const { t, lang, shops, shop, url } = context;
  const byId = new Map(shops.map((s) => [s.id, s]));
  const scoped = shop ? byId.get(shop) : null;
  const rowsFor = (s) => shopContactRows(s, context);
  const withContact = shops.filter((s) => rowsFor(s));
  const main = scoped ? [scoped, ...withContact.filter((s) => s.id !== scoped.id)] : withContact;
  const sections = main.filter((s) => rowsFor(s)).map((s) => {
    const name = typeof s.name === "string" ? s.name : s.name?.[lang] ?? s.name?.en ?? s.id;
    return `<section class="panel contact-shop">
      <h2><a href="${escape(url("shop", { shop: s.id }))}" data-route>${escape(name)}</a></h2>
      ${rowsFor(s)}
    </section>`;
  }).join("");
  return `<main id="main" class="container content-page narrow-page">
    ${breadcrumbs(context, [homeSegment(context), [null, t("contactTitle")]])}
    ${pageTitle(t("contactTitle"))}
    <p class="muted contact-intro">${t("contactIntro")}</p>
    ${sections || `<p class="empty-state">${t("contactNone")}</p>`}
    ${buttonToMessages(context)}
  </main>`;
}

function buttonToMessages(context) {
  const { t, url } = context;
  return `<a class="button button--light contact-alt" href="${escape(url("messages"))}" data-route>${t("contactMessages")}</a>`;
}

/* v59: WhatsApp deep-link from the account view's chat alert section. */
export function contactAssetURL() {
  return assetURL("");
}
