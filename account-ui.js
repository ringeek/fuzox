import { escape } from "./components.js";

// Keep account-only copy separate from the shared catalog.
const labels = {
  guest: ["ゲスト", "Guest", "访客", "ผู้เยี่ยมชม", "게스트"],
  edit: ["編集", "Edit", "编辑", "แก้ไข", "편집"],
  editProfile: ["プロフィール編集", "Edit profile", "编辑个人资料", "แก้ไขโปรไฟล์", "프로필 편집"],
  name: ["表示名", "Display name", "显示名称", "ชื่อที่แสดง", "표시 이름"],
  choose: ["写真を選ぶ", "Choose photo", "选择照片", "เลือกรูปภาพ", "사진 선택"],
  avatar: ["アバター", "Avatar", "头像", "รูปโปรไฟล์", "아바타"],
  local: ["写真と表示名はこのブラウザにのみ保存されます。", "Your photo and name are saved only in this browser.", "照片和名称仅保存在此浏览器。", "บันทึกรูปและชื่อในเบราว์เซอร์นี้เท่านั้น", "사진과 이름은 이 브라우저에만 저장됩니다."],
  save: ["保存する", "Save", "保存", "บันทึก", "저장"],
  invalidName: ["表示名を入力してください。", "Enter a display name.", "请输入名称。", "กรุณาใส่ชื่อ", "이름을 입력해 주세요."],
  invalidImage: ["別の写真を選んでください。", "Choose a different photo.", "请另选照片。", "กรุณาเลือกรูปอื่น", "다른 사진을 선택해 주세요."],
  error: ["保存できませんでした。ブラウザの設定や空き容量をご確認ください。", "Could not save. Check browser storage and settings.", "无法保存，请检查浏览器设置和存储空间。", "บันทึกไม่ได้ โปรดตรวจสอบพื้นที่และการตั้งค่าเบราว์เซอร์", "저장할 수 없습니다. 브라우저 설정과 저장 공간을 확인해 주세요."],
  bookings: ["予約", "Bookings", "预约", "การจอง", "예약"],
  follow: ["フォローする", "Follow", "关注", "ติดตาม", "팔로우"],
  following: ["フォロー中", "Following", "已关注", "กำลังติดตาม", "팔로잉"],
  unfollow: ["フォローを解除", "Unfollow", "取消关注", "เลิกติดตาม", "팔로우 취소"],
  emptyFollow: ["フォロー中のキャストはいません。", "You’re not following anyone yet.", "尚未关注任何人。", "ยังไม่ได้ติดตามใคร", "팔로우 중인 캐스트가 없습니다."],
  balance: ["所持ポイント", "Point balance", "可用积分", "แต้มคงเหลือ", "보유 포인트"],
  buy: ["ポイントを購入する", "Buy points", "购买积分", "ซื้อแต้ม", "포인트 구매"],
  history: ["履歴", "History", "记录", "ประวัติ", "내역"],
  points: ["ポイント履歴", "Point history", "积分记录", "ประวัติแต้ม", "포인트 내역"],
  emptyPoints: ["ポイントの増減はまだありません。", "No point transactions yet.", "暂无积分变动。", "ยังไม่มีประวัติแต้ม", "포인트 내역이 없습니다."],
  benefits: ["購入・特典", "Purchases & perks", "购买与福利", "การซื้อและสิทธิพิเศษ", "구매 및 혜택"],
  videos: ["購入した動画", "My videos", "已购视频", "วิดีโอที่ซื้อ", "구매한 동영상"],
  emptyVideos: ["購入・獲得した動画はありません。", "No purchased or won videos yet.", "暂无购买或获得的视频。", "ยังไม่มีวิดีโอที่ซื้อหรือได้รับ", "구매하거나 획득한 동영상이 없습니다."],
  activity: ["予約・履歴", "Bookings & history", "预约与记录", "การจองและประวัติ", "예약 및 내역"],
  reservations: ["予約の確認・履歴", "My bookings", "预约详情与记录", "ตรวจสอบและดูประวัติการจอง", "예약 확인 및 내역"],
  wins: ["ガチャ当選履歴", "Gacha prizes", "扭蛋中奖记录", "ประวัติรางวัลกาชา", "가챠 당첨 내역"],
  myShops: ["マイショップ", "My shops", "我的店铺", "ร้านของฉัน", "마이샵"],
  emptyShops: ["キープしたお店はまだありません。", "No kept shops yet.", "尚未收藏任何店铺。", "ยังไม่มีร้านที่เก็บไว้", "킵한 매장이 아직 없습니다."],
  sample: ["サンプル", "Sample", "示例", "ตัวอย่าง", "샘플"],
  expiry: ["有効期限", "Valid until", "有效期至", "ใช้ได้ถึง", "유효 기간"],
  discount: ["割引", " off", "优惠", " ส่วนลด", " 할인"],
};

export function accountText(lang) {
  const index = ["ja", "en", "zh", "th", "ko"].indexOf(lang);
  return (key) => labels[key][index] ?? labels[key][1];
}

const shapes = {
  edit: '<path d="m15 5 4 4M4 20l4.7-1L21 6.7a1.7 1.7 0 0 0 0-2.4L19.7 3a1.7 1.7 0 0 0-2.4 0L5 15.3 4 20Z"/>',
  mail: '<rect x="2.5" y="4.5" width="19" height="15" rx="4"/><path d="m3.5 6.5 7.2 5.6a2 2 0 0 0 2.6 0l7.2-5.6"/>',
  arrow: '<path d="m9 6 6 6-6 6"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8m-4-4v8"/>',
  video: '<rect x="2" y="4" width="20" height="16" rx="4" fill="currentColor" stroke="none"/><path d="m10 8.5 5.5 3.5-5.5 3.5z" fill="white" stroke="white" stroke-width="1.2"/>',
  goods: '<path d="M5 8h14l1.3 11a2 2 0 0 1-2 2H5.7a2 2 0 0 1-2-2z" fill="currentColor"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/><path d="M8 10a4 4 0 0 0 8 0" stroke="white"/>',
  coupon: '<g transform="rotate(-16 12 12)"><path d="M2 6h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4Z" fill="currentColor"/><path d="m10 15 4-6m-5 1h.1m5.8 4h.1" stroke="white"/></g>',
  gacha: '<circle cx="12" cy="9" r="7"/><circle cx="9" cy="11" r="1.6" fill="currentColor"/><circle cx="14.8" cy="8.8" r="1.4" fill="currentColor"/><path d="M6 15h12l2 6H4Z" fill="currentColor"/><path d="M10 18h4" stroke="white"/>',
  reservations: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-12.5 5 2.5 2.5 4-4"/>',
  purchases: '<path d="m5 21 3-2 4 2 4-2 3 2V3l-3 2-4-2-4 2-3-2ZM9 10h6m-6 4h4"/>',
  wins: '<path d="M4 12v9h16v-9M12 8v13M3 8h18v4H3zM12 8C2 8 5 0 9 3q2 1 3 5c10 0 7-8 3-5q-2 1-3 5Z"/>',
  shop: '<path d="M4 7 5.5 3h13L20 7M4 7h16M4 7v13h16V7M9.5 20v-6h5v6M2.5 7a2.8 2.8 0 0 0 5.5 0 2.8 2.8 0 0 0 5.5 0A2.8 2.8 0 0 0 19 7a2.8 2.8 0 0 0 2.5 0"/>',
  clock: '<path d="M3 11a9 9 0 1 1 1.5 6M3 6v5h5m4-4v5l3 2"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  heart: '<path d="M12 21 3.4 12.3A5.5 5.5 0 0 1 12 5.4a5.5 5.5 0 0 1 8.6 6.9Z" fill="currentColor"/>',
};

export function glyph(key) {
  return `<svg class="mp-icon" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${shapes[key]}</svg>`;
}

const colors = [
  ["#ffd1e5", "#302938", "#fff4dc"], ["#c8efff", "#fffaf1", "#382b3a"],
  ["#e6dcff", "#d78350", "#341e26"], ["#bbf2df", "#536082", "white"],
];

export function profileImage(src) {
  if (/^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(src)) return `<img alt="" src="${escape(src)}">`;
  const [bg, fur, ink] = colors[Number(src)] || colors[0];
  return `<svg viewBox="0 0 80 80" aria-hidden="true">
    <rect width="80" height="80" fill="${bg}"/>
    <path fill="#fff" d="m14 13 1.5 5L20 20l-4.5 1.5L14 26l-1.5-4.5L8 20l4.5-2zm51 12 1.5 4.5L71 31l-4.5 1.5L65 37l-1.5-4.5L59 31l4.5-1.5z"/>
    <g transform="rotate(-8 40 44)">
      <path fill="${fur}" d="M14 80Q15 66 22 62C8 55 15 39 19 34L21 17Q22 13 26 16L36 25Q42 24 47 26L58 18Q62 16 62 21L63 37Q77 56 58 64Q66 73 65 84Z"/>
      <path d="m24 29 1-8 6 6m21 2 6-5 1 9" fill="#ff9fbb"/>
      <g fill="${ink}"><ellipse cx="31" cy="43" rx="2.4" ry="3.7"/><ellipse cx="51" cy="43" rx="2.4" ry="3.7"/></g>
      <path d="M37 49q2 3 4 0 2 3 4 0" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" fill="none"/>
      <g fill="#ff8ca7"><ellipse cx="24" cy="48" rx="4" ry="2.2"/><ellipse cx="58" cy="48" rx="4" ry="2.2"/></g>
      <path d="M27 65q13 4 26 0" fill="none" stroke="#ff518b" stroke-width="4" stroke-linecap="round"/>
      <circle cx="40" cy="70" r="4.5" fill="#ffce63"/>
    </g></svg>`;
}

export function avatarOptions() {
  return colors.map((_, i) => `<button type="button" data-avatar="${i}">${profileImage(i)}</button>`).join("");
}

// Original coin illustration for the balance card.
export function pointArt() {
  return `<svg class="mp-coins" viewBox="0 0 200 168" aria-hidden="true">
    <defs>
      <linearGradient id="mp-edge"><stop stop-color="#ed841e"/><stop offset=".22" stop-color="#ffbe3b"/><stop offset=".48" stop-color="#ffec93"/><stop offset=".75" stop-color="#ffa922"/><stop offset="1" stop-color="#ec741c"/></linearGradient>
      <linearGradient id="mp-face" x2=".7" y2="1"><stop stop-color="#fff9bb"/><stop offset=".46" stop-color="#ffe36d"/><stop offset="1" stop-color="#ffb52d"/></linearGradient>
      <linearGradient id="mp-centre" x2=".6" y2="1"><stop stop-color="#ffa634"/><stop offset="1" stop-color="#ffda59"/></linearGradient>
      <g id="mp-stack">
        <path d="M0 0v9c0 15 75 15 75 0V0" fill="url(#mp-edge)" stroke="#e7861c"/>
        <ellipse cx="37.5" rx="37.5" ry="11" fill="url(#mp-face)" stroke="#fff0a0" stroke-width="1.5"/>
      </g>
      <path id="mp-spark" fill="#fff9db" d="M0-10Q1-1 8 0 1 1 0 10-1 1-8 0-1-1 0-10"/>
    </defs>
    <ellipse cx="105" cy="146" rx="75" ry="10" fill="#ae0a4e" opacity=".2"/>
    <use href="#mp-stack" x="32" y="128"/><use href="#mp-stack" x="32" y="117"/><use href="#mp-stack" x="32" y="106"/>
    <g transform="translate(121 87) rotate(17) scale(.91 1)">
      <circle r="53" cx="-6" cy="7" fill="url(#mp-edge)" stroke="#f98823" stroke-width="2"/>
      <circle r="53" fill="url(#mp-face)" stroke="#fff1a0" stroke-width="2"/>
      <circle r="42" fill="url(#mp-centre)" stroke="#fda333" stroke-width="2"/>
      <path d="M-40 11A42 42 0 0 0 41 8" stroke="#fff29b" fill="none" stroke-width="2.5"/>
      <path d="M-14 24V-20H3C25-20 25 8 3 8H-3V24Z M-3-11V-1H3C11-1 11-11 3-11Z" fill-rule="evenodd" fill="#ed851d" transform="translate(-1 3)"/>
      <path d="M-14 24V-20H3C25-20 25 8 3 8H-3V24Z M-3-11V-1H3C11-1 11-11 3-11Z" fill-rule="evenodd" fill="#fffadd"/>
    </g>
    <use href="#mp-spark" transform="translate(56 44) scale(1.35)"/><use href="#mp-spark" x="171" y="28"/>
    <use href="#mp-spark" x="175" y="126"/><use href="#mp-spark" x="22" y="90"/>
    <circle cx="35" cy="64" r="2.5" fill="#ffefce"/><circle cx="148" cy="17" r="2" fill="#fff"/>
  </svg>`;
}
