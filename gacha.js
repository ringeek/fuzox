import { buttonLink, escape, pageTitle, personName, photo } from "./components.js";
import { drawCost, drawRarity, rarities, rewardRarity, stockFor } from "./wallet.js";

function rewardCard(reward, { t, members, lang }) {
  const member = members.find(({ id }) => id === reward.cast);
  const rarity = rewardRarity(reward);
  return `<li class="reward-card reward--${rarity.toLowerCase()}" data-rarity="${rarity}">
    ${photo({ label: t(reward.type), shape: "wide" })}
    <div class="reward-copy"><div class="reward-badges"><span class="rarity-badge">${rarity}</span>
      <span class="reward-type">${t(reward.type)}</span></div>
      <strong>${t(reward.type === "video" ? "prizeVideo" : "prizeCoupon")}</strong>
      ${member ? `<small>${escape(personName(member, lang))}</small>` : ""}
    </div>
  </li>`;
}

export function gachaPage(context) {
  const { member, members, wallet, t, lang, url, ui } = context;
  const chosen = member ?? members.find((candidate) => stockFor(candidate, wallet) > 0) ?? members[0];
  const stock = chosen ? stockFor(chosen, wallet) : 0;
  const blocked = stock === 0 ? "outOfStock" : wallet.points < drawCost ? "lowBalance" : "";
  const collection = wallet.rewards.slice().reverse();
  if (ui.collectionOrder === "rarity") collection.sort((a, b) =>
    rarities.indexOf(rewardRarity(b)) - rarities.indexOf(rewardRarity(a)));
  return `<main id="main" class="container content-page narrow-page">
    ${pageTitle(t("gachaTitle"))}
    <section class="panel draw-panel">
      <div class="balance"><span>${t("pointsLabel")}</span><strong>${t("points", { count: wallet.points })}</strong></div>
      ${buttonLink(url("points"), t("buyPoints"), "dark")}
      <label class="field">${t("selectCast")}
        <select data-field="gachaCast" ${ui.drawing ? "disabled" : ""}>
          ${members.map((candidate) => `<option value="${candidate.id}" ${candidate.id === chosen?.id ? "selected" : ""}>
            ${escape(personName(candidate, lang))} · ${t("gachaStock", { count: stockFor(candidate, wallet) })}
          </option>`).join("")}
        </select>
      </label>
      <div class="draw-choices">${[1, 10].map((count) => `<button class="button button--primary" type="button"
        data-action="draw" data-cast="${chosen?.id ?? ""}" data-draw-count="${count}"
        ${ui.drawing || stock < count || wallet.points < count * drawCost ? "disabled" : ""}>
          <strong>${t(count === 1 ? "gachaSingle" : "gachaTen")}</strong>
          <span>${t("points", { count: count * drawCost })}</span>
      </button>`).join("")}</div>
      ${blocked || ui.drawError ? `<p class="error-notice" role="status">${t(ui.drawError || blocked)}</p>` : ""}
      ${stock < 10 ? `<p class="muted">${t("tenUnavailable")}</p>` : ""}
    </section>
    ${ui.drawResults?.length && !ui.drawing ? `<section class="panel" aria-labelledby="result-title">
      <h2 id="result-title" tabindex="-1">${t("gachaResult")}</h2>
      <ul class="reward-grid draw-results">${ui.drawResults.map((reward) => rewardCard(reward, context)).join("")}</ul>
    </section>` : ""}
    <section class="panel">
      <div class="collection-heading"><h2>${t("gachaCollection")}</h2>
        ${collection.length ? `<label class="field"><span class="sr-only">${t("collectionOrder")}</span>
          <select data-field="collectionOrder">
            <option value="new" ${ui.collectionOrder === "new" ? "selected" : ""}>${t("orderNew")}</option>
            <option value="rarity" ${ui.collectionOrder === "rarity" ? "selected" : ""}>${t("orderRarity")}</option>
          </select></label>` : ""}
      </div>
      ${collection.length ? `<ul class="reward-grid reward-collection">${collection.map((reward) =>
        rewardCard(reward, context)).join("")}</ul>` : `<p class="empty-state">${t("emptyCollection")}</p>`}
    </section>
    ${ui.drawing ? `<dialog class="gacha-overlay" aria-labelledby="gacha-animation-title">
      <div class="gacha-stage"><div class="gacha-rays" aria-hidden="true"></div>
        <div class="gacha-capsule" aria-hidden="true"><span></span><span></span></div>
        <h2 id="gacha-animation-title">${t("gachaDrawing")}</h2>
        <button class="button button--light" type="button" data-action="gachaSkip"
          ${ui.drawBatch?.outcomes ? "" : "disabled"}>${t("gachaSkip")}</button>
      </div>
    </dialog>` : ""}
  </main>`;
}

export function finishDraw({ ui, render }) {
  const batch = ui.drawBatch;
  if (!batch?.outcomes) return;
  clearTimeout(batch.timer);
  ui.drawResults = batch.outcomes;
  ui.drawBatch = null;
  ui.drawing = false;
  if (document.querySelector(".draw-panel")) {
    render("#result-title");
    document.querySelector("#result-title")?.scrollIntoView({ block: "nearest" });
  }
}

export async function drawRewards(control, context) {
  const { ui, members, transact, render } = context;
  if (ui.drawing) return;
  const member = members.find(({ id }) => id === control.dataset.cast);
  const count = Number(control.dataset.drawCount);
  if (!member || ![1, 10].includes(count)) return;
  ui.drawing = true;
  ui.drawError = "";
  const batch = { outcomes: null, timer: null, started: performance.now() };
  ui.drawBatch = batch;
  render();
  const outcomes = await transact((state) => {
    if (state.points < count * drawCost || stockFor(member, state) < count) return false;
    const timestamp = Date.now();
    const rewards = Array.from({ length: count }, () =>
      ({ cast: member.id, type: Math.random() < .5 ? "video" : "coupon", rarity: drawRarity() }));
    state.points -= count * drawCost;
    state.rewards.push(...rewards);
    state.history.push(...rewards.map(({ cast, type, rarity }) =>
      ({ type: "gacha", timestamp, cast, result: type, cost: drawCost, rarity })));
    return rewards;
  });
  if (!outcomes) {
    ui.drawBatch = null;
    ui.drawing = false;
    ui.drawError = "drawFailed";
    if (document.querySelector(".draw-panel")) render();
    return;
  }
  batch.outcomes = outcomes;
  const skip = document.querySelector('[data-action="gachaSkip"]');
  if (skip) skip.disabled = false;
  batch.timer = setTimeout(() => finishDraw(context), Math.max(0, 1900 - (performance.now() - batch.started)));
}
