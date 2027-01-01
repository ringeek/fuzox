import { assetURL, avatar, breadcrumbs, buttonLink, escape, homeSegment, pageTitle, personName, photo, photoSource, shopBracket, shopBracketText } from "./components.js";
import { courseGachaSection } from "./course-gacha.js";
import { noPhoto } from "./directory.js";
import { drawSettings, syncDrawSetting, unlockAudio } from "./gacha-effects.js";
import { makeDrawStage } from "./gacha-stage.js";
import { japanTime } from "./schedule.js";
import { localLabel } from "./shops.js";
import { drawCost, drawRarity, rarities, rarityOdds, rewardRarity, stockFor } from "./wallet.js";

/* ---------- v27: free daily draw + gacha pools ----------
   One free draw per JST day, drawn from the limited pool. The used day is
   stored as a JST date string; the countdown targets the next JST
   midnight and ticks once per second while the page is open. */
const freeKey = "fuzox.gachaFree.v1";
const machineThemes = ["pink", "gold", "blue", "mint"];

function freeAvailable() {
  try { return localStorage.getItem(freeKey) !== japanTime(new Date()).date; }
  catch { return false; }
}

function markFreeUsed() {
  try { localStorage.setItem(freeKey, japanTime(new Date()).date); } catch {}
}

function msUntilNextFree() {
  const jst = new Date(Date.now() + 9 * 3600 * 1000);
  const nextMidnight = Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate() + 1);
  return Math.max(0, nextMidnight - jst.getTime());
}

function formatHMS(ms) {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

let countdownTimer;
function startCountdownTicker() {
  if (countdownTimer) return;
  countdownTimer = setInterval(() => {
    const nodes = document.querySelectorAll("[data-free-time]");
    if (!nodes.length) {
      clearInterval(countdownTimer);
      countdownTimer = null;
      return;
    }
    const label = formatHMS(msUntilNextFree());
    nodes.forEach((node) => { node.textContent = label; });
  }, 1000);
}

export function gachaPools(context) {
  const { members, wallet } = context;
  const stocked = (list) => list.filter((member) => stockFor(member, wallet) > 0);
  const byActivity = [...members].sort((a, b) =>
    (b.activity?.today ?? 0) - (a.activity?.today ?? 0) || b.rating - a.rating);
  const limited = byActivity.slice(0, 8);
  const shopIds = ["osaka-aiconnect-umeda", "osaka-aiconnect", "osaka-casabianca"];
  const shopPools = shopIds
    .map((shopId) => ({ shopId, pool: members.filter((member) => member.shopId === shopId) }))
    .filter(({ pool }) => pool.length);
  const newCast = members.filter((member) => member.isNew);
  const castPicks = stocked([...members].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount)).slice(0, 8);
  return { limited, shopPools, newCast, castPicks, stocked };
}

export function poolMembers(poolKey, context) {
  const pools = gachaPools(context);
  if (poolKey === "limited") return pools.limited;
  if (poolKey === "new") return pools.newCast;
  if (poolKey?.startsWith("shop:")) {
    return pools.shopPools.find(({ shopId }) => shopId === poolKey.slice(5))?.pool ?? [];
  }
  return [];
}

/* Pool draw entry point (flows.js drawPool / drawFree actions): choose a
   stocked member at random, then run the standard draw with the clicked
   button as the stage anchor. Free draws carry data-free="1". */
export async function drawPool(control, context) {
  const pool = poolMembers(control.dataset.pool, context);
  const stocked = pool.filter((member) => stockFor(member, context.wallet) > 0);
  if (!stocked.length) return;
  const member = stocked[Math.floor(Math.random() * stocked.length)];
  control.dataset.cast = member.id;
  await drawRewards(control, context);
}

function tiltedPhotos(members, context) {
  const sources = [];
  for (const member of members) {
    const source = member.media.photos.map(photoSource).find(Boolean);
    if (source) sources.push(source);
    if (sources.length >= 3) break;
  }
  while (sources.length && sources.length < 3) sources.push(sources[sources.length % sources.length]);
  return sources.map((src, index) => `<img class="gx-tilt gx-tilt--${index}" src="${escape(src)}" alt="" loading="lazy" decoding="async">`).join("");
}

function gxCard({ theme, title, sub, members, poolKey, castMember, context }) {
  const { t, lang, wallet } = context;
  const member = castMember ?? members[0];
  if (!member) return "";
  const canDraw = castMember
    ? stockFor(castMember, wallet) > 0 && wallet.points >= drawCost
    : members.some((candidate) => stockFor(candidate, wallet) > 0) && wallet.points >= drawCost;
  const photos = castMember
    ? (() => { const own = castMember.media.photos.map(photoSource).filter(Boolean);
        /* v73: the fallback must be a resolved asset URL like the mapped
           entries — pushing the bare file name made the browser request
           /NOPHOTO-01.jpg from the page root (404). */
        if (!own.length) own.push(photoSource(noPhoto));
        while (own.length && own.length < 3) own.push(own[own.length % own.length]);
        return own.slice(0, 3).map((src, index) => `<img class="gx-tilt gx-tilt--${index}" src="${escape(src)}" alt="" loading="lazy" decoding="async">`).join(""); })()
    : tiltedPhotos(members, context);
  const drawAttrs = castMember
    ? `data-action="draw" data-cast="${escape(castMember.id)}" data-draw-count="1"`
    : `data-action="drawPool" data-pool="${escape(poolKey)}" data-draw-count="1"`;
  return `<article class="gx-card gx-theme--${theme}">
    <div class="gx-band">
      <img class="gx-machine" src="${assetURL(`assets/site/gacha-machine-${theme}.webp`)}" alt="" loading="lazy" decoding="async">
      <div class="gx-tilts">${photos}</div>
    </div>
    <div class="gx-body">
      <div class="gx-id">${avatar(member, lang)}<div class="gx-name">
        <strong>${escape(title)}</strong>${sub ? `<span>${escape(sub)}</span>` : ""}
      </div></div>
      <div class="gx-foot">
        <span class="gx-price">${escape(t("gachaFrom", { count: drawCost }))}</span>
        <button type="button" class="gx-draw" ${drawAttrs} ${canDraw ? "" : "disabled"}>${escape(t("gachaSingle"))}</button>
      </div>
    </div>
  </article>`;
}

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
  const pools = gachaPools(context);
  const featured = pools.limited[0];
  const free = freeAvailable();
  if (!free) startCountdownTicker();
  const shopName = (shopId) => {
    const shop = context.shops?.find(({ id }) => id === shopId);
    return shop ? localLabel(shop.name, lang) : shopId;
  };
  const castCardFor = (castMember, index) => gxCard({
    theme: machineThemes[index % machineThemes.length],
    title: personName(castMember, lang),
    sub: `${t(castMember.area)} · ${t("gachaStock", { count: stockFor(castMember, wallet) })}`,
    members: [castMember], castMember, context,
  });
  return `<main id="main" class="container content-page narrow-page gacha-page">
    ${breadcrumbs(context, [homeSegment(context), [null, t("gachaTitle")]])}
    ${pageTitle(t("gachaTitle"))}
    <section class="gx-hero">
      <img class="gx-hero-art" src="${assetURL("assets/site/gacha-hero-v27.webp")}" alt="" loading="eager">
      <div class="gx-hero-copy">
        <span class="gx-hero-chip">${t("limitedGacha")}</span>
        <p class="gx-hero-title">${t("gachaHeroCopy")}</p>
        <p class="gx-hero-count">${free
          ? t("freeReady")
          : t("nextFreeIn", { time: formatHMS(msUntilNextFree()) }).replace(formatHMS(msUntilNextFree()), `<span data-free-time>${formatHMS(msUntilNextFree())}</span>`)}</p>
        <div class="gx-hero-actions">
          ${free ? `<button type="button" class="gx-free" data-action="drawFree" data-pool="limited" data-draw-count="1" data-free="1">${t("freeDraw")}</button>` : ""}
          <button type="button" class="gx-draw gx-draw--hero" data-action="drawPool" data-pool="limited" data-draw-count="1"
            ${pools.stocked(pools.limited).length && wallet.points >= drawCost ? "" : "disabled"}>${t("gachaSingle")}</button>
          <span class="gx-hero-points">${t("pointsLabel")} <strong>${t("points", { count: wallet.points })}</strong></span>
        </div>
      </div>
      ${featured ? `<a class="gx-hero-feature" href="${escape(url("detail", { cast: featured.id }))}" data-route>
        ${photo({ src: featured.media.photos.find((name) => photoSource(name)) ?? noPhoto, alt: personName(featured, lang), label: t("photo"), shape: "square" })}
        <span>${escape(personName(featured, lang))}</span>
      </a>` : ""}
    </section>

    <section class="gx-section" aria-labelledby="gx-shops-title">
      <h2 id="gx-shops-title">${t("shopLimitedGacha")}</h2>
      <div class="gx-grid">
        ${pools.shopPools.map(({ shopId, pool }, index) => gxCard({
          theme: machineThemes[(index + 1) % machineThemes.length],
          title: shopName(shopId),
          sub: t("countCast", { count: pool.length }),
          members: pool, poolKey: `shop:${shopId}`, context,
        })).join("")}
        ${pools.newCast.length ? gxCard({
          theme: "mint",
          title: t("newCastGacha"),
          sub: t("countCast", { count: pools.newCast.length }),
          members: pools.newCast, poolKey: "new", context,
        }) : ""}
      </div>
    </section>

    ${courseGachaSection(context)}

    <section class="gx-section" aria-labelledby="gx-cast-title">
      <h2 id="gx-cast-title">${t("castGacha")}</h2>
      <div class="gx-grid">
        ${pools.castPicks.map((castMember, index) => castCardFor(castMember, index)).join("")}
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
        ${photo({ src: chosen.media.photos[0] ?? noPhoto, alt: personName(chosen, lang), label: t("photo") })}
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
  const free = control.dataset.free === "1" && freeAvailable();
  const costEach = free ? 0 : drawCost;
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
      if (state.points < count * costEach || stockFor(member, state) < count) return false;
      const timestamp = Date.now();
      const rewards = decideRewards(member, count, state);
      state.points -= count * costEach;
      state.rewards.push(...rewards);
      state.history.push(...rewards.map(({ cast, type, rarity }) =>
        ({ type: "gacha", timestamp, cast, result: type, cost: costEach, rarity })));
      return { rewards, points: state.points, stock: stockFor(member, state) };
    });
    if (ui.drawBatch !== batch) return;
    if (!result) throw new Error("Draw unavailable");
    if (free) markFreeUsed();
    ui.lastDraw = true;
    await batch.run(result);
  } catch {
    if (ui.drawBatch !== batch) return;
    cancelDraw(ui);
    ui.drawError = "drawFailed";
    render("#page-title");
  }
}
