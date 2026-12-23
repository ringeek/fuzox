import { escape } from "./components.js";

const paymentMethods = { card: "paymentCard", cash: "paymentCash" };

export function paymentLabel(method, t) {
  return Object.hasOwn(paymentMethods, method) ? t(paymentMethods[method]) : "";
}

export function paymentOptions(method, { t }, locked = false) {
  return `<fieldset class="payment-options" ${locked ? "disabled" : ""}>
    <legend>${t("paymentMethod")}</legend>
    <div class="choice-row">${Object.keys(paymentMethods).map((key) => `<label class="option">
      <input type="radio" name="payment" value="${key}" ${key === method ? "checked" : ""}>
      <span>${escape(paymentLabel(key, t))}</span></label>`).join("")}</div>
    ${method === "card" ? `<div class="payment-example" aria-label="${t("paymentDemo")}">
      <div><span>${t("cardNumber")}</span><b>•••• •••• •••• ••••</b></div>
      <div><span>${t("cardHolder")}</span><b>DEMO CARD</b></div>
      <div><span>${t("cardExpiry")}</span><b>MM / YY</b></div>
      <div><span>${t("cardSecurity")}</span><b>•••</b></div>
    </div><p class="muted">${t("paymentDemo")}</p>` : ""}
  </fieldset>`;
}
