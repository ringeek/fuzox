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
  login: ["ログイン", "Log in", "登录", "เข้าสู่ระบบ", "로그인"],
  logout: ["ログアウト", "Log out", "退出登录", "ออกจากระบบ", "로그아웃"],
  loginTitle: ["ログイン / 新規登録", "Log in / Create account", "登录 / 注册", "เข้าสู่ระบบ / สมัครสมาชิก", "로그인 / 회원가입"],
  loginLead: ["外部アカウントまたはメールアドレスでログインできます。", "Continue with a provider account or your email address.", "可使用外部账号或电子邮箱登录。", "เข้าสู่ระบบด้วยบัญชีผู้ให้บริการหรืออีเมล", "외부 계정 또는 이메일로 로그인할 수 있습니다."],
  demoNote: ["現在はデモ動作です：実際の外部ログインやコード送信は行われず、ログイン状態はこの端末のブラウザにのみ保存されます。", "Demo mode: no real sign-in or code delivery happens yet, and your session is stored only in this browser on this device.", "当前为演示模式：不会进行真实的外部登录或发送验证码，登录状态仅保存在此设备的浏览器中。", "โหมดสาธิต: ยังไม่มีการเข้าสู่ระบบจริงหรือส่งรหัส สถานะการเข้าสู่ระบบจะถูกบันทึกในเบราว์เซอร์ของอุปกรณ์นี้เท่านั้น", "현재 데모 모드입니다: 실제 외부 로그인이나 코드 전송은 이루어지지 않으며, 로그인 상태는 이 기기의 브라우저에만 저장됩니다."],
  orDivider: ["または", "or", "或", "หรือ", "또는"],
  emailLabel: ["メールアドレス", "Email address", "电子邮箱", "อีเมล", "이메일 주소"],
  sendCode: ["コードを送信する", "Send code", "发送验证码", "ส่งรหัส", "코드 보내기"],
  codeTitle: ["確認コードの入力", "Enter your code", "输入验证码", "ใส่รหัสยืนยัน", "확인 코드 입력"],
  codeLead: ["デモのため、コードは送信されません。下に表示されたコードを入力してください。", "Demo mode: no code was sent. Enter the code shown below.", "演示模式：验证码不会发送，请输入下方显示的验证码。", "โหมดสาธิต: ไม่ได้ส่งรหัสจริง กรุณาใส่รหัสที่แสดงด้านล่าง", "데모 모드라 코드가 전송되지 않습니다. 아래 표시된 코드를 입력해 주세요."],
  demoCodeLabel: ["デモ用コード", "Demo code", "演示验证码", "รหัสสาธิต", "데모 코드"],
  codeLabel: ["6桁のコード", "6-digit code", "6位验证码", "รหัส 6 หลัก", "6자리 코드"],
  verify: ["確認してログイン", "Verify & log in", "验证并登录", "ยืนยันและเข้าสู่ระบบ", "확인하고 로그인"],
  back: ["戻る", "Back", "返回", "ย้อนกลับ", "돌아가기"],
  invalidEmail: ["メールアドレスの形式をご確認ください。", "Check the email address format.", "请检查邮箱格式。", "กรุณาตรวจสอบรูปแบบอีเมล", "이메일 형식을 확인해 주세요."],
  invalidCode: ["コードが一致しません。表示された6桁のコードを入力してください。", "The code does not match. Enter the 6-digit code shown.", "验证码不正确，请输入显示的6位验证码。", "รหัสไม่ตรงกัน กรุณาใส่รหัส 6 หลักที่แสดง", "코드가 일치하지 않습니다. 표시된 6자리 코드를 입력해 주세요."],
  loggedInAs: ["ログイン中", "Logged in", "已登录", "เข้าสู่ระบบแล้ว", "로그인 중"],
  viaEmail: ["メールでログイン", "Email login", "邮箱登录", "เข้าสู่ระบบด้วยอีเมล", "이메일 로그인"],
  linkedTitle: ["アカウント連携", "Linked accounts", "关联账号", "บัญชีที่เชื่อมโยง", "연결된 계정"],
  connect: ["連携する", "Connect", "关联", "เชื่อมโยง", "연결"],
  disconnect: ["解除する", "Disconnect", "解除关联", "ยกเลิกการเชื่อมโยง", "연결 해제"],
  mainLogin: ["メインのログイン方法", "Main sign-in method", "主要登录方式", "วิธีเข้าสู่ระบบหลัก", "메인 로그인 방법"],
  loginCta: ["ログインすると、お気に入りや予約をこの端末でそのまま使えます。", "Log in to keep your favorites and bookings handy on this device.", "登录后可在此设备上直接使用收藏和预约。", "เข้าสู่ระบบเพื่อใช้รายการโปรดและการจองบนอุปกรณ์นี้", "로그인하면 즐겨찾기와 예약을 이 기기에서 바로 이용할 수 있습니다."],
  whatsappContinue: ["WhatsAppで続ける", "Continue with WhatsApp", "使用 WhatsApp 继续", "ดำเนินการต่อด้วย WhatsApp", "WhatsApp으로 계속"],
  phoneTitle: ["電話番号でログイン", "Log in with your phone number", "使用电话号码登录", "เข้าสู่ระบบด้วยเบอร์โทรศัพท์", "전화번호로 로그인"],
  phoneLead: ["WhatsApp（またはSMS）に確認コードを送る方式です。デモのため、実際には送信されません。次の画面に表示されるコードを入力してください。", "A code is sent to WhatsApp (or SMS). Demo mode: nothing is actually sent — enter the code shown on the next screen.", "验证码将发送至 WhatsApp（或短信）。演示模式：实际不会发送，请输入下一屏显示的验证码。", "รหัสจะถูกส่งไปยัง WhatsApp (หรือ SMS) โหมดสาธิต: ไม่ได้ส่งจริง กรุณาใส่รหัสที่แสดงในหน้าถัดไป", "WhatsApp(또는 SMS)으로 확인 코드를 보내는 방식입니다. 데모라 실제로 전송되지 않으니 다음 화면에 표시된 코드를 입력해 주세요."],
  phoneLabel: ["電話番号（国番号から）", "Phone number (with country code)", "电话号码（含国家区号）", "เบอร์โทรศัพท์ (พร้อมรหัสประเทศ)", "전화번호 (국가번호 포함)"],
  invalidPhone: ["電話番号をご確認ください（国番号を含む数字8桁以上）。", "Check the phone number (at least 8 digits, with country code).", "请检查电话号码（含国家区号，至少8位数字）。", "กรุณาตรวจสอบเบอร์โทรศัพท์ (ตัวเลขอย่างน้อย 8 หลัก พร้อมรหัสประเทศ)", "전화번호를 확인해 주세요 (국가번호 포함 숫자 8자리 이상)."],
  codeLeadWhatsApp: ["デモのため、WhatsApp／SMSへの送信は行われていません。下に表示されたコードを入力してください。", "Demo mode: nothing was sent to WhatsApp/SMS. Enter the code shown below.", "演示模式：未向 WhatsApp/短信发送，请输入下方显示的验证码。", "โหมดสาธิต: ไม่ได้ส่งไปยัง WhatsApp/SMS กรุณาใส่รหัสที่แสดงด้านล่าง", "데모 모드라 WhatsApp/SMS로 전송되지 않았습니다. 아래 표시된 코드를 입력해 주세요."],
  viaWhatsApp: ["WhatsAppでログイン", "WhatsApp login", "WhatsApp 登录", "เข้าสู่ระบบด้วย WhatsApp", "WhatsApp 로그인"],
  alertsTitle: ["アラート（通知）設定", "Alerts & notifications", "提醒（通知）设置", "การตั้งค่าการแจ้งเตือน", "알림 설정"],
  alertsLead: ["通知を受け取るチャンネルと種類を選べます。チャンネルは、ログインに使った方法のものだけ有効化できます。", "Choose which channels and alert types you want. A channel can be enabled only when it is the method you signed in with.", "可选择接收通知的渠道和类型。渠道仅限登录时使用的方式可启用。", "เลือกช่องทางและประเภทการแจ้งเตือน ช่องทางจะเปิดใช้ได้เมื่อเป็นวิธีที่ใช้เข้าสู่ระบบเท่านั้น", "알림을 받을 채널과 종류를 선택할 수 있습니다. 채널은 로그인에 사용한 방법인 경우에만 켤 수 있습니다."],
  alertOtherPrep: ["ログインに使った方法以外は準備中です", "Other channels are coming soon", "其他渠道准备中", "ช่องทางอื่นกำลังเตรียมการ", "다른 채널은 준비 중입니다"],
  alertsNote: ["設定はこの端末のブラウザにのみ保存されます。実際の通知送信はまだ行われません。", "Settings are stored only in this browser on this device. No notifications are actually sent yet.", "设置仅保存在此设备的浏览器中。目前尚不会实际发送通知。", "การตั้งค่าจะถูกบันทึกในเบราว์เซอร์ของอุปกรณ์นี้เท่านั้น ยังไม่มีการส่งการแจ้งเตือนจริง", "설정은 이 기기의 브라우저에만 저장됩니다. 실제 알림 전송은 아직 이루어지지 않습니다."],
  alertFavShift: ["お気に入りキャストの出勤開始", "A favorite cast member starts a shift", "收藏的成员开始上班", "สมาชิกที่ชื่นชอบเริ่มกะงาน", "즐겨찾기 캐스트의 출근 시작"],
  alertDiary: ["フォロー中キャストの新しい写メ日記", "New photo diary from a followed cast member", "关注成员的新照片日记", "ไดอารี่รูปใหม่จากสมาชิกที่ติดตาม", "팔로잉 캐스트의 새 사진 일기"],
  alertBooking: ["予約のリマインド", "Booking reminders", "预约提醒", "การเตือนการจอง", "예약 리마인더"],
  alertNeedLink: ["連携すると有効化できます", "Connect this channel to enable it", "关联后即可启用", "เชื่อมโยงช่องทางนี้เพื่อเปิดใช้งาน", "연결하면 켤 수 있습니다"],
  channelEmail: ["メール", "Email", "电子邮箱", "อีเมล", "이메일"],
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
