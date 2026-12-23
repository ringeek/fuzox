import { escape, pageTitle } from "./components.js";
import { castCard } from "./directory.js";
import { shiftForDate } from "./schedule.js";
import { prioritizeShops, shopCard } from "./shops.js";

export const rankingPeriods = ["today", "week", "overall"];

export function rankingPage(context) {
  const { t, target, period, url, members, shops, day } = context;
  const tabs = (options, label, active) => `<nav class="ranking-tabs" aria-label="${t(label)}">
    ${options.map(([key, title, params]) => `<a class="chip" data-route data-stay="ranking" href="${escape(url("ranking", params))}"
      ${key === active ? 'aria-current="page"' : ""}>${t(title)}</a>`).join("")}
  </nav>`;
  const byRating = (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount || a.id.localeCompare(b.id);
  const ranked = [...(target === "shops" ? shops : members)].sort((a, b) =>
    (period === "overall" ? 0 : (b.activity?.[period] ?? 0) - (a.activity?.[period] ?? 0)) || byRating(a, b));
  const entries = (target === "shops" ? prioritizeShops(ranked) : ranked).slice(0, 12);
  return `<main id="main" class="container content-page feed-container">
    ${pageTitle(t("ranking"))}
    ${tabs([["cast", "cast", { target: "cast", period }], ["shops", "shopTarget", { target: "shops", period }]], "target", target)}
    ${tabs(rankingPeriods.map((key) => [key, `rank${key[0].toUpperCase()}${key.slice(1)}`, { target, period: key }]), "period", period)}
    <ol class="rank-list" data-ranking="${target}">
      ${entries.map((item, index) => `<li class="rank-entry ${index < 3 ? `rank-medal-${index + 1}` : ""}">
        <span class="rank-number" aria-label="${t("rankNumber", { rank: index + 1 })}">${index + 1}</span>
        <ul>${target === "shops" ? shopCard(item, context) : castCard(item, shiftForDate(item, day), context)}</ul></li>`).join("")}
    </ol>
  </main>`;
}
