import { assetURL, buttonLink, escape, pageTitle, personName, photo, shopBracket, shopBracketText } from "./components.js";
import { noPhoto } from "./directory.js";
import { drawSettings, syncDrawSetting, unlockAudio } from "./gacha-effects.js";
import { makeDrawStage } from "./gacha-stage.js";
import { drawCost, drawRarity, rarities, rarityOdds, rewardRarity, stockFor } from "./wallet.js";

function rewardCard(reward, context) {
  const { t, members, lang } = context;
  const member = members.find(({ id }) => id === reward.cast);
  const rarity = rewardRarity(reward);
  const src = reward.type === "video" ? (member?.media.photos[0] ?? noPhoto) : undefined;
  return `<li class="reward-card reward--${rarity.toLowerCase()}" data-rarity="${rarity}">
    ${photo({ src, alt: member ? personName(member, lang) : "", label: t(reward.type), shape: "wide" })}
    <div class="reward-copy"><div class="reward-badges"><span class="rarity-badge">${rarity}</span>
      <span class="reward-type">${t(reward.type)}</span>${reward.isNew ? `<span class="collection-new">${t("drawNew")}</span>` : ""}</div>
      <strong>${t(reward.type === "video" ? "prizeVideo" : "prizeCoupon")}</strong>
      ${member ? `<small>${escape(personName(member, lang))}${shopBracket(member, context)}</small>` : ""}
    </div>
  </li>`;
}

export function gachaPage(context) {
  const { member, members, wallet, t, lang, url, ui } = context;
  const chosen = member ?? members.find((candidate) => stockFor(candidate, wallet) > 0) ?? members[0];
  const stock = chosen ? stockFor(chosen, wallet) : 0;
  const blocked = stock === 0 ? "outOfStock" : wallet.points < drawCost ? "lowBalance" : "";
  const collection = wallet.rewards.slice().reverse();
  const effects = drawSettings();
  if (ui.collectionOrder === "rarity") collection.sort((a, b) =>
    rarities.indexOf(rewardRarity(b)) - rarities.indexOf(rewardRarity(a)));
  const pickupPhoto = chosen?.media.photos[0] ?? noPhoto;
  return `<main id="main" class="container content-page narrow-page gacha-page">
    ${pageTitle(t("gachaTitle"))}
    <section class="gacha-hero">
      <img class="gacha-hero-art" src="${assetURL("assets/site/banner-gacha.webp")}" alt="" loading="eager">
      <div class="gacha-hero-copy">
        <p class="gacha-tagline">${t("gachaTagline")}</p>
        <div class="gacha-hero-stats">
          <span>${t("pointsLabel")} <strong>${t("points", { count: wallet.points })}</strong></span>
          <span>${t("gachaStock", { count: stock })}</span>
        </div>
      </div>
    </section>
    <section class="panel rarity-guide" aria-labelledby="rarity-guide-title">
      <h2 id="rarity-guide-title">${t("rarityGuide")}</h2>
      <ul class="rarity-list">${rarities.map((rarity) => `<li class="rarity-chip rarity--${rarity.toLowerCase()}">
        <span class="rarity-badge">${rarity}</span><span>${rarityOdds[rarity]}%</span></li>`).join("")}</ul>
    </section>
    ${chosen ? `<section class="panel pickup-panel">
      <h2>${t("pickupCast")}</h2>
      <div class="pickup-card">
        ${photo({ src: pickupPhoto, alt: personName(chosen, lang), label: t("photo") })}
        <div class="pickup-copy"><strong>${escape(personName(chosen, lang))}</strong>${shopBracket(chosen, context)}
          <span>${t("gachaStock", { count: stock })}</span>
          <span>${t("gachaCost", { count: drawCost })}</span></div>
      </div>
    </section>` : ""}
    <section class="panel draw-panel">
      <div class="balance"><span>${t("pointsLabel")}</span><strong>${t("points", { count: wallet.points })}</strong></div>
      ${buttonLink(url("points"), t("buyPoints"), "dark")}
      <label class="field">${t("selectCast")}
        <select data-field="gachaCast" ${ui.drawing ? "disabled" : ""}>
          ${members.map((candidate) => `<option value="${candidate.id}" ${candidate.id === chosen?.id ? "selected" : ""}>
            ${escape(personName(candidate, lang))}${escape(shopBracketText(candidate, context))} · ${t("gachaStock", { count: stockFor(candidate, wallet) })}
          </option>`).join("")}
        </select>
      </label>
      <div class="draw-choices">${[1, 10].map((count) => `<button class="button button--primary" type="button"
        data-action="draw" data-cast="${chosen?.id ?? ""}" data-draw-count="${count}"
        ${ui.drawing || stock < count || wallet.points < count * drawCost ? "disabled" : ""}>
          <strong>${t(count === 1 ? "gachaSingle" : "gachaTen")}</strong>
          <span>${t("points", { count: count * drawCost })}</span>
      </button>`).join("")}</div>
      <div class="draw-links">${buttonLink(url("account"), t("history"), "light")}</div>
      ${blocked || ui.drawError ? `<p class="error-notice" role="status">${t(ui.drawError || blocked)}</p>` : ""}
      ${stock < 10 ? `<p class="muted">${t("tenUnavailable")}</p>` : ""}
      <p class="draw-odds">${t("drawOdds")} <span>${rarities.map((rarity) => `${rarity} ${rarityOdds[rarity]}%`).join(" · ")}</span></p>
      <fieldset class="draw-settings"><legend>${t("drawEffects")}</legend>
        ${[["sound", "drawSound"], ["vibration", "drawVibration"]].map(([key, label]) =>
          `<label><input type="checkbox" data-field="drawEffect" data-effect="${key}" ${effects[key] ? "checked" : ""}>
            ${t(label)}</label>`).join("")}
      </fieldset>
    </section>
    <section class="panel" aria-labelledby="gacha-collection-title">
      <div class="collection-heading"><h2 id="gacha-collection-title" tabindex="-1">${t("gachaCollection")}</h2>
        ${collection.length ? `<label class="field"><span class="sr-only">${t("collectionOrder")}</span>
          <select data-field="collectionOrder">
            <option value="new" ${ui.collectionOrder === "new" ? "selected" : ""}>${t("orderNew")}</option>
            <option value="rarity" ${ui.collectionOrder === "rarity" ? "selected" : ""}>${t("orderRarity")}</option>
          </select></label>` : ""}
      </div>
      ${collection.length ? `<ul class="reward-grid reward-collection">${collection.map((reward) =>
        rewardCard(reward, context)).join("")}</ul>` : `<p class="empty-state">${t("emptyCollection")}</p>`}
    </section>
  </main>`;
}

export function drawSettingChanged(control) {
  syncDrawSetting(control.dataset.effect, control.checked);
  if (control.dataset.effect === "sound" && control.checked) unlockAudio();
}

export function cancelDraw(ui) {
  if (!ui.drawBatch) return;
  ui.drawBatch.close();
  ui.drawBatch = null;
  ui.drawing = false;
}

const rewardKey = ({ cast, type, rarity }) => `${cast}/${type}/${rewardRarity({ rarity })}`;

function decideRewards(member, count, state) {
  const owned = new Set(state.rewards.map(rewardKey));
  const seed = (Math.random() * 0x100000000) >>> 0;
  const eligible = [];
  const rewards = Array.from({ length: count }, (_, index) => {
    const type = Math.random() < .5 ? "video" : "coupon";
    const rarity = drawRarity();
    const reward = { cast: member.id, type, rarity, isNew: false,
      presentation: { variant: "straight", cutIn: rarity === "SSR" } };
    const key = rewardKey(reward);
    reward.isNew = !owned.has(key);
    owned.add(key);
    // Derive the presentation from the batch seed and original draw index.
    let mixed = seed ^ Math.imul(index + 1, 0x9e3779b9);
    mixed = Math.imul(mixed ^ (mixed >>> 16), 0x21f0aaad);
    mixed = Math.imul(mixed ^ (mixed >>> 15), 0x735a2d97);
    const roll = ((mixed ^ (mixed >>> 15)) >>> 0) / 0x100000000;
    if ((rarity === "SSR" && roll < .5) || (rarity === "SR" && roll < .3)) eligible.push(index);
    return reward;
  });
  eligible.sort((a, b) => rarities.indexOf(rewards[b].rarity) - rarities.indexOf(rewards[a].rarity) || b - a);
  for (const index of eligible.slice(0, 2)) rewards[index].presentation.variant = "upgrade";
  return rewards;
}

export async function drawRewards(control, context, repeat) {
  const { ui, members, transact, render, t, lang } = context;
  if (ui.drawing) return;
  const member = members.find(({ id }) => id === control.dataset.cast);
  const count = Number(repeat?.count ?? control.dataset.drawCount);
  if (!member || ![1, 10].includes(count)) return;
  ui.drawing = true;
  ui.drawError = "";
  const batch = makeDrawStage(control, {
    member, count, points: repeat?.points ?? context.wallet.points, t, lang, repeated: Boolean(repeat || ui.lastDraw),
    onAction(action, result) {
      cancelDraw(ui);
      render(action === "collection" ? "#gacha-collection-title" : `[data-draw-count="${count}"]`);
      if (action === "collection") document.querySelector("#gacha-collection-title")?.scrollIntoView({ block: "start" });
      if (action === "ten" || action === "single") {
        const nextCount = action === "ten" ? 10 : 1;
        const next = document.querySelector(`[data-draw-count="${nextCount}"]`);
        if (next && !next.disabled) drawRewards(next, context, { count: nextCount, points: result.points });
      }
    },
  });
  ui.drawBatch = batch;
  try {
    const result = await transact((state) => {
      if (state.points < count * drawCost || stockFor(member, state) < count) return false;
      const timestamp = Date.now();
      const rewards = decideRewards(member, count, state);
      state.points -= count * drawCost;
      state.rewards.push(...rewards);
      state.history.push(...rewards.map(({ cast, type, rarity }) =>
        ({ type: "gacha", timestamp, cast, result: type, cost: drawCost, rarity })));
      return { rewards, points: state.points, stock: stockFor(member, state) };
    });
    if (ui.drawBatch !== batch) return;
    if (!result) throw new Error("Draw unavailable");
    ui.lastDraw = true;
    await batch.run(result);
  } catch {
    if (ui.drawBatch !== batch) return;
    cancelDraw(ui);
    ui.drawError = "drawFailed";
    render("#page-title");
  }
}
