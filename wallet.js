export const walletKey = "fuzox.wallet.v1";
export const drawCost = 30;
export const rarityOdds = { N: 55, R: 30, SR: 11, SSR: 4 };
export const rarities = Object.keys(rarityOdds);
export const pointPacks = [
  { points: 100, price: 1000 },
  { points: 300, price: 2900 },
  { points: 600, price: 5600 },
];

export function defaultWallet() {
  return {
    points: 120, rewards: [], courseTickets: [], reservations: [], favorites: [], shopFavorites: [], history: [],
    conversations: {
      "FX-002": [{ notice: true, reply: true, unread: true, sentAt: Date.parse("2026-12-22T18:30:00+09:00") }],
      "FX-007": [{ notice: true, reply: true, unread: true, sentAt: Date.parse("2026-12-23T09:15:00+09:00") }],
    },
  };
}

export function rewardRarity(reward) {
  return Object.hasOwn(rarityOdds, reward.rarity) ? reward.rarity : "N";
}

export function drawRarity(roll = Math.random()) {
  let cumulative = 0;
  return rarities.find((rarity) => {
    cumulative += rarityOdds[rarity];
    return roll * 100 < cumulative;
  }) ?? "SSR";
}

export function readWallet(value) {
  if (!value) return defaultWallet();
  try {
    const saved = JSON.parse(value);
    return { ...defaultWallet(), ...saved };
  } catch {
    return defaultWallet();
  }
}

export function stockFor(member, wallet) {
  const won = wallet.rewards.filter((reward) => reward.cast === member.id).length;
  return Math.max(0, member.gachaStock - won);
}

export function unreadCount(wallet) {
  return Object.values(wallet.conversations).reduce((count, thread) =>
    count + thread.filter((entry) => entry.unread).length, 0);
}
