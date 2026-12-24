import { escape } from "./components.js";

/* Viewer-side social state (v26). Follows live in the wallet
   (wallet.following) — the same store the account page maintains — so
   every follow control shares one state. Votes (like / bad) store only
   the viewer's own choice per item in their own keys; no counts are
   ever derived or displayed. */

export const clipVotesKey = "fuzox.votes.v1";
export const diaryVotesKey = "fuzox.diaryVotes.v1";
export const profileKey = "fuzox.profile.v1";
const walletKey = "fuzox.wallet.v1";

function readJSON(key, fallback) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? "null");
    return parsed ?? fallback;
  } catch { return fallback; }
}

function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

function readWalletBlob() {
  const parsed = readJSON(walletKey, {});
  return parsed && typeof parsed === "object" ? parsed : {};
}

export function readFollows() {
  const list = readWalletBlob().following;
  return new Set(Array.isArray(list) ? list.filter((id) => typeof id === "string") : []);
}

/* Returns the new state (true = now following). Persists through the
   wallet transaction when a context is available (reel / diary), so the
   change lands in the same store the account page reads. */
export function toggleFollow(castId, context) {
  const now = !readFollows().has(castId);
  const apply = (state) => {
    const ids = new Set(Array.isArray(state.following) ? state.following : []);
    if (now) ids.add(castId); else ids.delete(castId);
    state.following = [...ids];
  };
  if (context?.transact) {
    context.transact(apply).catch(() => {});
  } else {
    const wallet = readWalletBlob();
    apply(wallet);
    writeJSON(walletKey, wallet);
  }
  return now;
}

export function readVotes(key) {
  const parsed = readJSON(key, {});
  const votes = {};
  if (parsed && typeof parsed === "object") {
    for (const [id, kind] of Object.entries(parsed)) {
      if (kind === "like" || kind === "bad") votes[id] = kind;
    }
  }
  return votes;
}

/* Like and bad are mutually exclusive; voting the same kind again clears it.
   Returns the resulting vote ("like" | "bad" | null). */
export function toggleVote(key, id, kind) {
  const votes = readVotes(key);
  const next = votes[id] === kind ? null : kind;
  if (next) votes[id] = next; else delete votes[id];
  writeJSON(key, votes);
  return next;
}

export function readProfile() {
  const parsed = readJSON(profileKey, {});
  return { name: typeof parsed?.name === "string" ? parsed.name.slice(0, 40) : "" };
}

export function writeProfile(profile) {
  writeJSON(profileKey, { name: String(profile.name ?? "").slice(0, 40) });
}

export const svgIcons = {
  thumbUp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 21h4V9H1v12zm20-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L12.17 1 5.59 7.59C5.22 7.95 5 8.45 5 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/></svg>',
  thumbDown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23 3h-4v12h4V3zM1 14c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.58-6.59c.37-.36.59-.86.59-1.41V5c0-1.1-.9-2-2-2H7c-.83 0-1.54.5-1.84 1.22L2.14 11.27C2.05 11.5 2 11.74 2 12v2z"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>',
  volumeOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>',
  volumeOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>',
  expand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>',
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
};

/* Follow toggle button used on pages (detail, diary). The reel and the
   diary viewer render their own compact variants but share the state.
   Every variant carries data-cast plus a .follow-state-icon span so one
   sync pass can update them all in place. */
export function followButton(member, context, follows = readFollows()) {
  const { t, lang } = context;
  const active = follows.has(member.id);
  const name = member.name?.[lang] ?? member.name?.en ?? member.id;
  return `<button type="button" class="follow-button${active ? " is-on" : ""}"
    data-action="followToggle" data-cast="${escape(member.id)}"
    aria-pressed="${active}" aria-label="${escape(t(active ? "following" : "follow"))} · ${escape(name)}">
    <span class="follow-state-icon" aria-hidden="true">${active ? svgIcons.check : svgIcons.plus}</span><span class="follow-button-text">${escape(t(active ? "following" : "follow"))}</span>
  </button>`;
}

/* Keep every follow control for a cast in sync after an in-place toggle
   (reel / diary viewer), where a full re-render would destroy the overlay. */
export function syncFollowButtons(castId, active, context) {
  document.querySelectorAll(`[data-cast="${castId}"][data-action="followToggle"], [data-cast="${castId}"][data-action="reelFollow"], [data-cast="${castId}"][data-action="diaryFollow"]`)
    .forEach((button) => {
      button.classList.toggle("is-on", active);
      button.setAttribute("aria-pressed", String(active));
      const icon = button.querySelector(".follow-state-icon");
      if (icon) icon.innerHTML = active ? svgIcons.check : svgIcons.plus;
      const text = button.querySelector(".follow-button-text");
      if (text && context) text.textContent = context.t(active ? "following" : "follow");
    });
}

export async function shareLink(url, title, onCopied) {
  if (navigator.share) {
    try { await navigator.share({ title: title || "FUZOX", url }); } catch {}
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    onCopied?.();
  } catch {
    const area = document.createElement("textarea");
    area.value = url;
    document.body.append(area);
    area.select();
    try { document.execCommand("copy"); onCopied?.(); } catch {}
    area.remove();
  }
}
