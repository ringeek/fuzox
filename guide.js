import { breadcrumbs, currency, escape, genreShops, homeSegment, pageTitle } from "./components.js";

/* v68: plain-language guide for first-time and international guests.
   The genre copy below is original FUZOX text, written along the
   explainer pattern used by English-language guides to Japan's
   nightlife: each shop type is described on practical axes only —
   where you meet, whether you book ahead, whether a hotel room is
   needed, the price range, and who it suits. Format, place, price
   and procedure facts only; no sexual detail. Prices are never
   written into the copy: the range is computed at render time from
   the listed shops' own prices (see genrePriceRange). A genre only
   appears when shop data actually carries it. */

function label(field, lang) {
  return typeof field === "string" ? field : field?.[lang] ?? field?.en ?? "";
}

export const genreGuideOrder = ["hotel-health", "onakura-hotel-health", "luxury-delivery-health"];

export const genreGuide = {
  "hotel-health": {
    /* v70: the main name is plain language a first-time visitor can
       decode; the industry term moves to `aka`, shown as a byline. */
    plain: { en: "Meet at a love hotel", ja: "ホテヘル", zh: "酒店保健", th: "โฮเทลเฮลท์", ko: "호텔 헬스" },
    aka: { en: "Hotel health" },
    tagline: {
      en: "Meet at a love hotel — no need to invite anyone to your own room",
      ja: "ラブホテルで会うタイプ。自分の部屋に呼ばなくてOK",
      zh: "在情侣酒店见面，无需请人到自己的房间",
      th: "พบกันที่เลิฟโฮเทล ไม่ต้องเชิญใครมาที่ห้องของคุณ",
      ko: "러브호텔에서 만나는 타입. 내 방으로 부르지 않아도 OK",
    },
    blurb: {
      en: "A shop-based style where you meet the cast member in a private room at a love hotel. You head to the hotel first and call the shop from your room; she is then sent to that room. Your own hotel room is never used.",
      ja: "ラブホテルの個室でキャストと会う、店舗型のスタイルです。先にホテルへ入って部屋から店舗に連絡すると、キャストがその部屋まで来てくれます。自分が泊まっているホテルの部屋は使いません。",
      zh: "这是一种在情侣酒店包间与陪伴人员见面的店铺型服务。您先进入酒店，从房间致电店铺，她便会来到该房间。不会使用您自己住宿的房间。",
      th: "บริการแบบร้านที่คุณพบแคสต์ในห้องส่วนตัวที่เลิฟโฮเทล คุณเข้าพักที่โรงแรมก่อนแล้วโทรหาร้านจากห้องของคุณ จากนั้นเธอจะถูกส่งมาที่ห้องนั้น โดยไม่ต้องใช้ห้องพักของคุณเองเลย",
      ko: "러브호텔의 개인실에서 캐스트와 만나는 매장형 스타일입니다. 먼저 호텔에 들어가 방에서 매장에 연락하면 캐스트가 그 방으로 찾아옵니다. 본인이 숙박 중인 호텔 방은 사용하지 않습니다.",
    },
    where: {
      en: "A private room at a love hotel (a few shops have their own rooms)",
      ja: "ラブホテルの個室（店舗専用の部屋を持つ店もあります）",
      zh: "情侣酒店的包间（少数店铺设有自有房间）",
      th: "ห้องส่วนตัวที่เลิฟโฮเทล (บางร้านมีห้องของตัวเอง)",
      ko: "러브호텔의 개인실 (매장 전용 객실을 갖춘 곳도 있습니다)",
    },
    booking: {
      en: "Usually no advance booking — call the shop once you are in the hotel room. Phone reservations are also accepted.",
      ja: "基本は予約不要で、ホテルに入ってから店舗へ電話する形が一般的です。電話での事前予約もできます。",
      zh: "通常无需提前预约——进入酒店房间后致电店铺是常见方式。也可提前电话预约。",
      th: "โดยทั่วไปไม่ต้องจองล่วงหน้า วิธีปกติคือโทรหาร้านเมื่อเข้าห้องโรงแรมแล้ว และสามารถจองทางโทรศัพท์ล่วงหน้าได้เช่นกัน",
      ko: "기본적으로 사전 예약은 불필요하며, 호텔에 들어간 뒤 매장에 전화하는 방식이 일반적입니다. 전화 사전 예약도 가능합니다.",
    },
    hotel: {
      en: "A love hotel room is needed. The room charge is separate from the course price.",
      ja: "ラブホテルが必要です。室料はコース料金とは別料金です。",
      zh: "需要情侣酒店房间。房费与课程价格分开计算。",
      th: "ต้องใช้ห้องเลิฟโฮเทล ค่าห้องแยกจากราคาคอร์ส",
      ko: "러브호텔이 필요합니다. 객실료는 코스 요금과 별도입니다.",
    },
    bestFor: {
      en: "First-timers, and guests whose hotel does not allow visitors",
      ja: "初めての人、宿泊先のホテルに人を呼べない人",
      zh: "初次使用者，以及住宿酒店不允许访客的人",
      th: "ผู้ใช้ครั้งแรก และแขกที่โรงแรมไม่อนุญาตให้มีผู้มาเยือน",
      ko: "처음 이용하는 분, 숙박 중인 호텔에 방문객을 부를 수 없는 분",
    },
  },
  "onakura-hotel-health": {
    plain: { en: "Watch in a private room", ja: "オナクラ・ホテヘル", zh: "Onakura·酒店保健", th: "โอนาคุระ / โฮเทลเฮลท์", ko: "오나쿠라·호텔 헬스" },
    aka: { en: "Onakura / hotel health" },
    tagline: {
      en: "A lighter, watch-style service in a private room",
      ja: "個室で楽しむ、軽めの鑑賞型スタイル",
      zh: "在包间内欣赏的轻量型服务",
      th: "บริการสไตล์ชมการแสดงแบบเบา ๆ ในห้องส่วนตัว",
      ko: "개인실에서 즐기는 가벼운 감상형 스타일",
    },
    blurb: {
      en: "Onakura is a watch-style service: the cast member performs in front of you in a private room, and intercourse is not part of the service. The shops listed here combine it with the hotel-health format, so sessions run in a love-hotel room or the shop's own room.",
      ja: "オナクラは、個室でキャストのパフォーマンスを鑑賞するスタイルで、性交はサービスに含まれません。ここに掲載の店舗ではホテヘル形式と組み合わさっており、ラブホテルまたは店舗の部屋で実施します。",
      zh: "Onakura 是一种观赏型服务：陪伴人员在包间内在您面前表演，服务不包含性交。本站所列店铺将其与酒店保健形式结合，在情侣酒店或店铺自有房间内进行。",
      th: "โอนาคุระเป็นบริการสไตล์ชมการแสดง โดยแคสต์จะแสดงต่อหน้าคุณในห้องส่วนตัว และการร่วมเพศไม่ได้อยู่ในบริการ ร้านที่ลงรายการที่นี่รวมรูปแบบนี้เข้ากับโฮเทลเฮลท์ จึงจัดที่ห้องเลิฟโฮเทลหรือห้องของร้านเอง",
      ko: "오나쿠라는 개인실에서 캐스트의 퍼포먼스를 감상하는 스타일로, 성교는 서비스에 포함되지 않습니다. 여기에 게재된 매장에서는 호텔 헬스 형식과 결합되어 러브호텔 또는 매장 객실에서 진행됩니다.",
    },
    where: {
      en: "A private room at a love hotel, or the shop's own room",
      ja: "ラブホテルの個室、または店舗の部屋",
      zh: "情侣酒店的包间，或店铺自有房间",
      th: "ห้องส่วนตัวที่เลิฟโฮเทล หรือห้องของร้านเอง",
      ko: "러브호텔의 개인실 또는 매장 객실",
    },
    booking: {
      en: "Phone booking is standard; many shops also accept walk-ins.",
      ja: "電話予約が基本で、飛び込みを受け付ける店も多いです。",
      zh: "以电话预约为主，许多店铺也接受直接到店。",
      th: "การจองทางโทรศัพท์เป็นมาตรฐาน หลายร้านรับลูกค้าแบบไม่จองล่วงหน้าด้วย",
      ko: "전화 예약이 기본이며, 예약 없이 방문 가능한 매장도 많습니다.",
    },
    hotel: {
      en: "A love hotel room may be needed (room charge separate); some shops use their own rooms instead.",
      ja: "ラブホテルが必要な場合があります（室料は別料金）。店舗の部屋を使う店もあります。",
      zh: "可能需要情侣酒店房间（房费另计）；部分店铺改用自有房间。",
      th: "อาจต้องใช้ห้องเลิฟโฮเทล (ค่าห้องแยกต่างหาก) บางร้านใช้ห้องของร้านแทน",
      ko: "러브호텔이 필요할 수 있습니다(객실료 별도). 매장 객실을 쓰는 곳도 있습니다.",
    },
    bestFor: {
      en: "Guests who want a lighter, more affordable first experience",
      ja: "軽めに、料金を抑えて試してみたい人",
      zh: "想以较轻量、较实惠的方式初次体验的人",
      th: "แขกที่อยากลองประสบการณ์แบบเบา ๆ ในราคาที่เข้าถึงง่ายกว่า",
      ko: "가볍게, 비용 부담을 줄여 처음 체험해 보고 싶은 분",
    },
  },
  "luxury-delivery-health": {
    plain: { en: "She comes to your hotel", ja: "高級デリヘル", zh: "高级外派保健", th: "เดลิเวอรี่เฮลท์ระดับหรู", ko: "고급 데리헤루" },
    aka: { en: "Luxury delivery health" },
    tagline: {
      en: "She comes to your hotel room — a premium type, booked ahead",
      ja: "自分のホテルに来てくれる、事前予約制のプレミアム型",
      zh: "她会来到您的酒店房间——需提前预约的高端型",
      th: "เธอมาหาคุณที่ห้องพักของคุณ เป็นแบบพรีเมียมที่ต้องจองล่วงหน้า",
      ko: "내 호텔 방으로 찾아오는 사전 예약제 프리미엄형",
    },
    blurb: {
      en: "Delivery health means the cast member travels to you — your hotel room or home. Luxury shops add a higher-grade roster and longer courses. You book ahead by phone, then simply wait in your room; no separate venue is needed.",
      ja: "デリヘルはキャストが宿泊先のホテルや自宅まで来てくれる出張型です。高級店では上位のキャストと長めのコースが揃います。事前に電話で予約して部屋で待つだけで、別の場所を用意する必要はありません。",
      zh: "外派保健是指陪伴人员来到您所在的地方——您的酒店房间或住所。高端店铺配备更高水准的人员和更长的课程。提前电话预约后在房间等候即可，无需另备场所。",
      th: "เดลิเวอรี่เฮลท์หมายถึงแคสต์เดินทางมาหาคุณที่ห้องพักโรงแรมหรือบ้านของคุณ ร้านระดับหรูมีแคสต์ระดับสูงกว่าและคอร์สที่ยาวกว่า คุณจองล่วงหน้าทางโทรศัพท์แล้วเพียงรอในห้องของคุณ ไม่ต้องเตรียมสถานที่แยก",
      ko: "데리헤루는 캐스트가 숙박 중인 호텔이나 자택으로 찾아오는 출장형입니다. 고급 매장에서는 상위 캐스트와 긴 코스가 마련되어 있습니다. 사전에 전화로 예약하고 방에서 기다리기만 하면 되며, 별도 장소는 필요 없습니다.",
    },
    where: {
      en: "Your hotel room or home — she comes to you",
      ja: "宿泊先のホテル・自宅など、指定の場所へ来てくれます",
      zh: "您的酒店房间或住所——她会来到您身边",
      th: "ห้องพักโรงแรมหรือบ้านของคุณ เธอจะเดินทางมาหาคุณ",
      ko: "숙박 중인 호텔·자택 등 지정한 장소로 찾아옵니다",
    },
    booking: {
      en: "Advance phone booking is required. Allow time for her to travel to your hotel.",
      ja: "事前の電話予約が必須です。移動時間を見込んで予約してください。",
      zh: "必须提前电话预约。请预留她前往您酒店的路程时间。",
      th: "ต้องจองล่วงหน้าทางโทรศัพท์ โปรดเผื่อเวลาให้เธอเดินทางมาที่โรงแรมของคุณ",
      ko: "사전 전화 예약이 필수입니다. 이동 시간을 감안해 예약하세요.",
    },
    hotel: {
      en: "No separate venue is needed — but some hotels do not allow visitors, so check with the front desk first.",
      ja: "別の場所は不要です。ただし訪問者を禁止するホテルもあるため、事前にフロントへ確認してください。",
      zh: "无需另备场所——但部分酒店不允许访客，请先向前台确认。",
      th: "ไม่ต้องมีสถานที่แยก แต่บางโรงแรมไม่อนุญาตผู้มาเยือน โปรดสอบถามแผนกต้อนรับก่อน",
      ko: "별도 장소는 불필요합니다. 단, 방문객을 금지하는 호텔도 있으니 사전에 프런트에 확인하세요.",
    },
    bestFor: {
      en: "A special occasion, or guests who would rather stay in",
      ja: "特別な日や、外に出ずに過ごしたい人",
      zh: "特别的日子，或想留在房间里的人",
      th: "โอกาสพิเศษ หรือแขกที่อยากพักอยู่ในห้องมากกว่า",
      ko: "특별한 날이나 밖에 나가지 않고 보내고 싶은 분",
    },
  },
};

export function genreTagline(slug, lang) {
  const entry = genreGuide[slug];
  return entry ? label(entry.tagline, lang) : "";
}

/* The listed range for a genre: the lowest base course price among
   its shops up to the highest listed maximum. Computed from the data
   on every render, so it can never drift from what the shops charge;
   a genre whose shops carry no price data gets the "varies" copy. */
export function genrePriceRange(shops, slug, lang, t) {
  const matched = genreShops(shops, slug);
  const courses = matched.map((shop) => shop.prices?.course).filter(Number.isFinite);
  if (!courses.length) return t("guidePriceVaries");
  const ceilings = matched.map((shop) => shop.maxPrice).filter(Number.isFinite);
  const min = Math.min(...courses);
  const max = ceilings.length ? Math.max(...ceilings) : Math.max(...courses);
  return max > min ? `${currency(min, lang)}–${currency(max, lang)}` : currency(min, lang);
}

function factRows(entry, context, slug) {
  const { t, lang, shops } = context;
  const rows = [
    [t("guideWhere"), label(entry.where, lang)],
    [t("guideBooking"), label(entry.booking, lang)],
    [t("guideHotel"), label(entry.hotel, lang)],
    [t("guidePrice"), genrePriceRange(shops, slug, lang, t)],
    [t("guideBestFor"), label(entry.bestFor, lang)],
  ];
  return `<dl class="guide-facts">${rows.map(([term, value]) => `
    <div class="guide-fact"><dt>${escape(term)}</dt><dd>${escape(value)}</dd></div>`).join("")}
  </dl>`;
}

function genreName(entry, lang) {
  const plain = label(entry.plain, lang);
  if (lang === "ja") return plain;
  /* v70: English shows the plain name with the industry term as the
     byline; other languages keep the Japanese name as the byline. */
  if (lang === "en" && entry.aka?.en) return `${plain} (${entry.aka.en})`;
  return `${plain} (${label(entry.plain, "ja")})`;
}

/* v70: the display name for a genre wherever the search surfaces name
   one (chips, headings). English gets the guide's plain name, so the
   industry term never stands alone as a heading; every other language
   keeps the data label it already had. */
export function genreDisplayName(slug, labels, lang) {
  const entry = genreGuide[slug];
  if (lang === "en" && entry?.plain?.en) return entry.plain.en;
  return label(labels, lang);
}

function genreCard(slug, context) {
  const { t, lang, url } = context;
  const entry = genreGuide[slug];
  return `<article class="guide-genre-card" id="genre-${escape(slug)}">
    <h3>${escape(genreName(entry, lang))}</h3>
    <p class="guide-genre-tagline">${escape(label(entry.tagline, lang))}</p>
    <p class="guide-genre-blurb">${escape(label(entry.blurb, lang))}</p>
    ${factRows(entry, context, slug)}
    <p class="guide-genre-actions"><a class="button button--primary" href="${escape(url("shops", { genre: slug }))}" data-route>${t("guideSeeShops")}</a></p>
  </article>`;
}

/* v68: the genre listing page opens with the guide summary for its
   own type — tagline, blurb and the practical facts — so a visitor
   who lands there from a search engine learns what the type means
   before the listings. */
export function genreIntroBlock(context, slug) {
  const entry = genreGuide[slug];
  if (!entry) return "";
  const { t, lang, url } = context;
  return `<section class="genre-guide-intro">
    <p class="guide-genre-tagline">${escape(label(entry.tagline, lang))}</p>
    <p class="guide-genre-blurb">${escape(label(entry.blurb, lang))}</p>
    ${factRows(entry, context, slug)}
    <p><a class="back-link" href="${escape(url("guide"))}" data-route>${t("genreAboutCta")} ›</a></p>
  </section>`;
}

const steps = [
  ["guideStep1Title", "guideStep1Body"],
  ["guideStep2Title", "guideStep2Body"],
  ["guideStep3Title", "guideStep3Body"],
  ["guideStep4Title", "guideStep4Body"],
];

/* v69: FAQ entries for the guide page. The price answer quotes the
   range across every listed shop, computed from the data at render
   time. seo.js builds the FAQPage structured data from this same
   function, so the visible text and the markup never drift apart. */
export function guideFaqEntries(context) {
  const { t, lang, shops = [] } = context;
  const courses = shops.map((shop) => shop.prices?.course).filter(Number.isFinite);
  let range = t("guidePriceVaries");
  if (courses.length) {
    const ceilings = shops.map((shop) => shop.maxPrice).filter(Number.isFinite);
    const min = Math.min(...courses);
    const max = ceilings.length ? Math.max(...ceilings) : Math.max(...courses);
    range = max > min ? `${currency(min, lang)}–${currency(max, lang)}` : currency(min, lang);
  }
  return [1, 2, 3, 4].map((n) => ({ q: t(`faqQ${n}`), a: t(`faqA${n}`, { range }) }));
}

/* Situation picks: which type fits, in the order a first-timer
   usually decides — can she come to my room, or do I go out? */
const picks = [
  ["guidePickHotelOk", "luxury-delivery-health"],
  ["guidePickHotelNo", "hotel-health"],
  ["guidePickLight", "onakura-hotel-health"],
  ["guidePickSpecial", "luxury-delivery-health"],
];

export function guidePage(context) {
  const { t, lang, url, shops } = context;
  const present = genreGuideOrder.filter((slug) => genreGuide[slug] && genreShops(shops, slug).length);
  const livePicks = picks.filter(([, slug]) => present.includes(slug));
  return `<main id="main" class="container content-page feed-container guide-page">
    ${breadcrumbs(context, [homeSegment(context), [null, t("guideTitle")]])}
    ${pageTitle(t("guideTitle"))}
    <p class="guide-intro">${t("guideIntro")}</p>
    <section class="guide-section">
      <h2>${t("guideStepsTitle")}</h2>
      <ol class="guide-steps">${steps.map(([title, body], index) => `
        <li class="guide-step"><span class="guide-step-number" aria-hidden="true">${index + 1}</span>
          <div><h3>${t(title)}</h3><p>${t(body)}</p></div></li>`).join("")}
      </ol>
    </section>
    <section class="guide-section">
      <h2>${t("genreGuideTitle")}</h2>
      <p>${t("genreGuideIntro")}</p>
      <div class="guide-genre-list">${present.map((slug) => genreCard(slug, context)).join("")}</div>
    </section>
    ${livePicks.length ? `<section class="guide-section">
      <h2>${t("guidePickTitle")}</h2>
      <ul class="guide-picks">${livePicks.map(([key, slug]) => `
        <li><a class="guide-pick" href="${escape(url("shops", { genre: slug }))}" data-route>
          <span class="guide-pick-situation">${t(key)}</span>
          <span class="guide-pick-genre">${escape(genreName(genreGuide[slug], lang))} ›</span>
        </a></li>`).join("")}
      </ul>
    </section>` : ""}
    <section class="guide-section">
      <h2>${t("guideNotesTitle")}</h2>
      <ul class="guide-notes">${[1, 2, 3, 4].map((n) => `<li>${t(`guideNote${n}`)}</li>`).join("")}</ul>
    </section>
    <section class="guide-section guide-faq">
      <h2>${t("faqTitle")}</h2>
      <dl class="guide-faq-list">${guideFaqEntries(context).map(({ q, a }) => `
        <div class="guide-faq-item"><dt>${escape(q)}</dt><dd>${escape(a)}</dd></div>`).join("")}
      </dl>
    </section>
  </main>`;
}
