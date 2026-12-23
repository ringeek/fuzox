import { escape, icon, personName, photoSource } from "./components.js";
import { buzz, silence, sound, stageParticles, unlockAudio } from "./gacha-effects.js";
import { drawCost, rarities } from "./wallet.js";

const rarityRank = (rarity) => rarities.indexOf(rarity);
const singleDuration = { N: 500, R: 500, SR: 1600, SSR: 1930 };
const lowerRarity = { SR: "R", SSR: "SR" };
const waitAction = (label, action, attrs = "") => `<button type="button" class="draw-control"
  data-stage-action="${action}" ${attrs}>${escape(label)}</button>`;

const door = `<div class="draw-theatre" aria-hidden="true">
  <div class="draw-neon">FUZOX</div><span class="draw-light"></span><span class="draw-light draw-light--right"></span>
  <div class="draw-door"><div class="draw-door-light"></div><div class="draw-door-leaf"></div><div class="draw-door-leaf"></div></div>
  <div class="draw-charge-ring"></div>
</div>`;

function sparkLines() {
  return `<svg class="draw-sparks" viewBox="0 0 240 160" aria-hidden="true">
    <path d="M4 95 L50 67 L72 69 L96 33 L130 42 L152 19 L194 23 L224 2"/>
    <path d="M0 145 L32 123 L65 133 L82 101 L126 111 L153 73 L174 81 L230 51"/>
  </svg>`;
}

export function makeDrawStage(control, { member, count, points, t, lang, repeated, onAction }) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const name = personName(member, lang);
  const source = member.media.photos.map(photoSource).find(Boolean);
  const preload = source ? new Image() : null;
  if (preload) preload.src = source;

  const dialog = document.createElement("dialog");
  dialog.className = "gacha-overlay";
  dialog.dataset.phase = "commit";
  dialog.dataset.count = count;
  dialog.setAttribute("aria-label", t("gachaDrawing"));
  dialog.innerHTML = `<div class="draw-stage">
    <header class="draw-stage-header">
      <span class="draw-stage-points">${escape(t("points", { count: points }))}</span>
      ${waitAction(t("gachaSkip"), "skip", "autofocus")}
    </header>
    <canvas class="draw-particles" aria-hidden="true"></canvas>
    <div class="draw-scene"></div>
    <p class="sr-only" aria-live="polite"></p>
  </div>`;
  const stage = dialog.querySelector(".draw-stage");
  const scene = dialog.querySelector(".draw-scene");
  const status = dialog.querySelector("[aria-live]");
  const skip = dialog.querySelector('[data-stage-action="skip"]');
  const balance = dialog.querySelector(".draw-stage-points");
  const particles = stageParticles(dialog.querySelector("canvas"), !reduced);
  stage.classList.toggle("draw-stage--light", particles.lightDevice);
  document.body.append(dialog);
  document.documentElement.classList.add("draw-lock");
  dialog.showModal();
  if (!reduced) control.animate([{ transform: "scale(.96)" }, { transform: "scale(1)" }], 125);
  unlockAudio();
  sound("commit");
  buzz("commit");

  let disposed = false;
  let skipLead = false;
  let all = false;
  let frame = 0;
  let cancelWait;
  let tapWait;
  let cutIns = 0;
  let results;
  let packed = false;
  let sorted = [];
  const opened = new Set();

  function wait(ms, tappable = false) {
    if (disposed) return Promise.resolve();
    return new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        cancelWait = tapWait = undefined;
        resolve();
      };
      const timer = ms === Infinity ? undefined : setTimeout(finish, ms);
      cancelWait = finish;
      tapWait = tappable ? finish : undefined;
    });
  }

  function phase(next, markup, rarity = "") {
    if (disposed) return;
    const previous = dialog.dataset.phase;
    const focusMoved = scene.contains(document.activeElement);
    dialog.dataset.phase = next;
    dialog.dataset.rarity = rarity;
    scene.innerHTML = markup;
    skip.hidden = next === "finish";
    if (focusMoved || (skip.hidden && document.activeElement === skip) || (next === "cards" && previous !== next)) {
      (scene.querySelector("[data-stage-focus]") ?? (!skip.hidden ? skip : scene.querySelector("button")))?.focus({ preventScroll: true });
    }
  }

  function image(reward, eager) {
    const face = reward.type === "video" && preload?.complete && preload.naturalWidth > 0;
    return face ? `<img class="draw-photo" src="${escape(source)}" alt="" ${eager ? "" : 'loading="lazy"'}>`
      : `<span class="draw-ticket" aria-hidden="true">F</span>`;
  }

  function badge(rarity) {
    return `<span class="draw-rarity">${rarity}</span>`;
  }

  function label(reward) {
    return t(reward.type === "video" ? "prizeVideo" : "prizeCoupon");
  }

  function rewardCard(reward, rarity = reward.rarity, expanded = false) {
    return `<div class="draw-reward draw-reward--${rarity.toLowerCase()} ${expanded ? "draw-reward--expanded" : ""}" data-card-rarity="${rarity}">
      <div class="draw-art">${image(reward, expanded)}${badge(rarity)}
        ${reward.isNew ? `<span class="draw-new">${t("drawNew")}</span>` : ""}
      </div>
      <div class="draw-reward-copy"><strong>${escape(name)}</strong><span>${expanded ? escape(label(reward))
        : `${icon(reward.type === "video" ? "video" : "gacha")}${escape(t(reward.type))}`}</span></div>
    </div>`;
  }

  function cardGrid(finished, flipping = -1) {
    return `<ol class="draw-card-grid">${sorted.map((reward, index) =>
      `<li${flipping === index ? ' class="draw-grid-flip"' : ""}>${opened.has(index)
        ? finished ? `<button type="button" data-stage-action="expand" data-index="${index}"
            aria-label="${escape(`${reward.rarity} · ${name} · ${t(reward.type)}`)}">${rewardCard(reward)}</button>` : rewardCard(reward)
        : `<span class="draw-card-back" aria-label="${escape(t("drawUnopened"))}">F</span>`}</li>`).join("")}</ol>`;
  }

  function grid(flipping) {
    phase("cards", `<div class="draw-grid-head"><h2>${t("gachaResult")}</h2>
      ${waitAction(t("drawAll"), "all", "data-stage-focus")}</div>${cardGrid(false, flipping)}
      ${waitAction(t("drawOpen"), "tap")}`);
  }

  function summary() {
    const groups = rarities.slice().reverse().map((rarity) => [rarity, sorted.filter((award) => award.rarity === rarity).length]);
    groups.push([t("drawNew"), sorted.filter((award) => award.isNew).length]);
    return `<div class="draw-summary">${groups.filter(([, quantity]) => quantity)
      .map(([label, quantity]) => `<span>${escape(label)} ×${quantity}</span>`).join("")}</div>`;
  }

  function finish(expanded) {
    if (disposed) return;
    particles.stop();
    const { stock, points } = results;
    const blocked = (quantity) => stock < quantity || points < quantity * drawCost ? "disabled" : "";
    phase("finish", `<div class="draw-finished">
      <h2>${t("gachaResult")}</h2>
      ${sorted.some(({ rarity }) => rarity === "SSR") ? `<p class="draw-ssr-banner">${t("drawWonSSR")}</p>` : ""}
      ${summary()}
      ${count === 1 || expanded ? rewardCard(expanded ?? sorted[0], undefined, true) : cardGrid(true)}
      ${expanded && count === 10 ? waitAction(t("drawClose"), "back", "data-stage-focus") : ""}
      <footer class="draw-result-actions">
        ${waitAction(`${t("drawAgain")} · ${t("points", { count: drawCost * 10 })}`, "ten", blocked(10))}
        ${waitAction(`${t("gachaSingle")} · ${t("points", { count: drawCost })}`, "single", blocked(1))}
        <p>${t("drawRemaining", { count: stock })}${stock < 10 ? ` · ${t("tenUnavailable")}`
          : points < drawCost * 10 ? ` · ${t("lowBalance")}` : ""}</p>
        ${waitAction(t("drawCollect"), "collection")}
        ${waitAction(t("drawClose"), "close", "data-stage-focus")}
      </footer>
    </div>`);
  }

  async function revealCard(reward, mode, position) {
    if (reward.presentation?.variant === "upgrade") {
      const lower = lowerRarity[reward.rarity];
      phase("upgrade", rewardCard(reward, lower, true), lower);
      await wait(reduced ? 180 : 350);
      if (disposed) return;
      phase("promotion", `${rewardCard(reward, undefined, true)}${sparkLines()}
        <div class="draw-rings"></div><p class="draw-promotion-label">${lower} → ${reward.rarity}</p>`, reward.rarity);
      sound("upgrade");
      buzz("upgrade");
      await wait(reduced ? 200 : 550);
    }
    if (disposed) return;
    if (reward.presentation?.cutIn) {
      phase("cut-in", `<div class="draw-cut-in">
        <div class="draw-cut-art">${image(reward, true)}</div>
        <div class="draw-cut-caption">${badge("SSR")}
          ${reward.isNew ? `<span class="draw-new">${t("drawNew")}</span>` : ""}
          <strong>${escape(name)}</strong><span>${escape(label(reward))}</span>
        </div>
      </div>${reduced ? waitAction(t("drawContinue"), "tap", "data-stage-focus") : ""}`, "SSR");
      status.textContent = `SSR · ${name} · ${label(reward)}`;
      silence();
      sound("fanfare");
      if (count > 1 || skipLead) buzz("SSR");
      particles.burst("SSR", reward.isNew);
      if (reward.isNew) sound("fresh");
      if (reduced) {
        await wait(300);
        await wait(Infinity, true);
      } else {
        await wait(cutIns++ ? 800 : 1200);
      }
    }
    if (disposed) return;
    const rarity = reward.rarity;
    const rare = rarityRank(rarity) >= rarityRank("SR");
    if (count > 1 || skipLead) {
      if (rarity === "SR") sound("rare");
      else if (rarity !== "SSR") sound("flip");
      if (rarity !== "SSR") buzz(rarity);
    }
    if (reward.isNew && rarity !== "SSR") sound("fresh");
    if (count === 10 && !rare) {
      opened.add(position);
      grid(position);
      await wait(250, true);
      return;
    }
    if (mode === "each" || rare) {
      phase("reveal", `${rewardCard(reward, undefined, count === 1 || rare)}
        ${rare ? '<div class="draw-rings"></div>' : ""}`, rarity);
      if (rarity === "SR" && (count > 1 || skipLead)) particles.burst(rarity);
      if (rarity === "SSR" && !reduced) await wait(67);
      const duration = count === 1
        ? (skipLead ? (rarity === "SSR" ? 420 : 580) : singleDuration[rarity])
        : (packed ? 300 : mode === "all" || rarity === "SSR" ? 400 : 600);
      await wait(reduced ? Math.min(250, duration) : duration, count === 1);
    }
  }

  function countPoints(from, to) {
    const start = performance.now();
    const step = (now) => {
      const ratio = Math.min(1, (now - start) / 400);
      balance.textContent = t("points", { count: Math.round(from + (to - from) * ratio) });
      if (ratio < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  async function run(outcome) {
    if (disposed) return;
    results = outcome;
    sorted = [...outcome.rewards].sort((a, b) => rarityRank(a.rarity) - rarityRank(b.rarity));
    const top = sorted.at(-1).rarity;
    packed = sorted.filter(({ rarity }) => rarity === "SSR").length >= 4;
    countPoints(outcome.points + count * drawCost, outcome.points);
    if (!skipLead && !reduced) await wait(100);
    if (disposed) return;
    if (!skipLead) {
      phase("charge", `${door}<h2>${t("drawCharge")}</h2>${waitAction(t("drawContinue"), "tap", "data-stage-focus")}`, top);
      sound("charge");
      if (rarityRank(top) >= rarityRank("SR")) sound("chargeSR");
      if (top === "SSR") sound("chargeSSR");
      await wait(reduced ? 150 : repeated ? 700 : count === 10 ? 1200 : 1000, true);
    }
    if (disposed) return;
    if (!skipLead && top === "SSR") {
      silence();
      phase("silence", door, top);
      await wait(250, true);
    }
    if (disposed) return;
    if (!skipLead) {
      phase("release", `${door}<div class="draw-flash"></div>
        ${badge(top)}${waitAction(t("drawContinue"), "tap", "data-stage-focus")}`, top);
      if (top === "SSR") sound("blue");
      else if (top === "SR") sound("rare");
      else {
        sound("common");
        if (top === "R") sound("blue");
      }
      buzz(top);
      particles.burst(top);
      await wait(reduced ? 150 : 790, true);
    }
    if (disposed) return;
    if (count === 1) {
      await revealCard(sorted[0], "each");
    } else {
      grid();
      if (reduced) await wait(Infinity, true);
      else await wait(skipLead ? 1200 : 530, true);
      for (let index = 0; index < sorted.length && !disposed; index++) {
        if (all && rarityRank(sorted[index].rarity) < rarityRank("SR")) {
          opened.add(index);
          continue;
        }
        await revealCard(sorted[index], all ? "all" : "each", index);
        if (disposed) return;
        opened.add(index);
        if (index === sorted.length - 1) break;
        grid();
        const common = rarityRank(sorted[index].rarity) < rarityRank("SR");
        await wait(all ? 40 : packed ? 80 : common ? 200 : 430, true);
      }
    }
    if (disposed) return;
    sound("flip");
    if (!reduced && !skipLead && !all) await wait(180);
    finish();
  }

  function advance(action, index) {
    const current = dialog.dataset.phase;
    if (action === "skip") {
      if (["commit", "charge", "silence", "release"].includes(current)) {
        skipLead = true;
        silence();
        tapWait?.();
      } else if (count === 10 && ["cards", "reveal", "cut-in", "upgrade", "promotion"].includes(current)) {
        all = true;
        if (current === "cards") tapWait?.();
      } else if (current === "reveal") {
        tapWait?.();
      }
    } else if (action === "all" && current === "cards") {
      all = true;
      tapWait?.();
    } else if (action === "tap") {
      if (current !== "silence" && (current !== "cut-in" || reduced)) tapWait?.();
    } else if (current === "finish") {
      if (action === "expand") finish(sorted[index]);
      else if (action === "back") finish();
      else onAction(action, results);
    }
  }

  dialog.addEventListener("click", (event) => {
    const button = event.target.closest("[data-stage-action]");
    advance(button?.dataset.stageAction ?? "tap", Number(button?.dataset.index));
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    advance(dialog.dataset.phase === "finish" ? "close" : "skip");
  });

  phase("commit", `${door}<h2>${t("gachaDrawing")}</h2>`);

  return {
    run,
    close() {
      disposed = true;
      cancelWait?.();
      cancelAnimationFrame(frame);
      particles.stop();
      silence();
      dialog.close();
      dialog.remove();
      document.documentElement.classList.remove("draw-lock");
    },
  };
}
