// Rates and deltas use percentage points. Only the presentation layer rounds them.
const Z95 = 1.959963984540054;
const valid = (k, n) => Number.isSafeInteger(n) && Number.isSafeInteger(k) && n >= k && k >= 0;

export function wilson95(count, rounds) {
  if (!valid(count, rounds)) throw new RangeError("Expected 0 ≤ count ≤ rounds, both integers.");
  if (!rounds) return null;
  const p = count / rounds, z2 = Z95 ** 2;
  const denominator = 1 + z2 / rounds;
  const center = p + z2 / (2 * rounds);
  const radius = Z95 * Math.sqrt((p * (1 - p) + z2 / (4 * rounds)) / rounds);
  return [
    count === 0 ? 0 : 100 * (center - radius) / denominator,
    count === rounds ? 100 : 100 * (center + radius) / denominator,
  ];
}

export const reliability = n => n >= 30 ? "High" : n >= 12 ? "Moderate" : "Small Sample";

export function rate(count, rounds) {
  const ci = wilson95(count, rounds);
  return { count, rounds, pct: rounds ? 100 * count / rounds : null, ci, reliability: reliability(rounds) };
}

// Two-sided Fisher exact test. Successive probability ratios avoid factorial overflow.
// Shift all log weights by their maximum before summing the fixed-margin tables.
export function fisherExact(a, n, b, m) {
  if (!valid(a, n) || !valid(b, m)) throw new RangeError("Invalid contingency table.");
  if (!n || !m) return null;
  const k = a + b, low = Math.max(0, k - m), high = Math.min(k, n);
  const weights = [0];
  let max = 0;
  for (let x = low, w = 0; x < high; x++) {
    w += Math.log(((n - x) * (k - x)) / ((x + 1) * (m - k + x + 1)));
    weights.push(w);
    max = Math.max(max, w);
  }
  const threshold = weights[a - low] + 1e-8;
  let extreme = 0, all = 0;
  for (const w of weights) {
    const probability = Math.exp(w - max);
    all += probability;
    if (w <= threshold) extreme += probability;
  }
  return Math.min(1, extreme / all);
}

export function drift(a, n, b, m) {
  const baseline = rate(a, n), recent = rate(b, m);
  const delta = n && m ? recent.pct - baseline.pct : null;
  const p = fisherExact(a, n, b, m);
  const alert = Math.min(n, m) >= 6 && Math.abs(delta) >= 15 && p < 0.05;
  return { baseline, recent, delta, p, alert };
}

export const BUY_STATES = ["Pistol", "Eco / Save", "Half-Buy / Force", "Full Buy", "Bonus", "Unknown"];

export function classifyBuy({ buy, number, bonus, force, equipmentValue } = {}) {
  const key = typeof buy === "string" ? buy.toLowerCase().replace(/[^a-z]/g, "") : "";
  if (/^pistol/.test(key)) return BUY_STATES[0];
  if (/^(eco|save|low)/.test(key)) return BUY_STATES[1];
  if (/^(force|half|partial|light)/.test(key)) return BUY_STATES[2];
  if (/^(full|rifle)/.test(key)) return BUY_STATES[3];
  if (/^bonus/.test(key)) return BUY_STATES[4];
  if (number === 1 || number === 13) return BUY_STATES[0];
  if (bonus === true) return BUY_STATES[4];
  if (force === true) return BUY_STATES[2];
  // Per-player equipment value at barrier drop, not remaining credits.
  if (!Number.isFinite(equipmentValue) || equipmentValue < 0) return "Unknown";
  return BUY_STATES[equipmentValue < 1500 ? 1 : equipmentValue < 3900 ? 2 : 3];
}

export function winLift(rounds, present) {
  const wins = [0, 0], known = [0, 0];
  for (const round of rounds) {
    if (typeof round.won !== "boolean") continue;
    const i = present(round) ? 1 : 0;
    known[i]++;
    if (round.won) wins[i]++;
  }
  const withEvent = rate(wins[1], known[1]), without = rate(wins[0], known[0]);
  return { withEvent, without, lift: known[1] && known[0] ? withEvent.pct - without.pct : null };
}

export function tendencies(rounds, present) {
  const games = [...new Set(rounds.map(r => r.game))];
  const recent = new Set(games.slice(Math.ceil(games.length / 2)));
  const compare = group => {
    const counts = [0, 0], totals = [0, 0];
    for (const r of rounds) {
      const i = group(r);
      if (i == null) continue;
      totals[i]++;
      if (present(r)) counts[i]++;
    }
    return drift(counts[0], totals[0], counts[1], totals[1]);
  };
  return {
    half: compare(r => r.number > 0 && r.number <= 24 ? Number((r.number - 1) % 12 >= 6) : null),
    series: compare(r => Number(recent.has(r.game))),
  };
}

export function correlations(rounds, present) {
  const economy = BUY_STATES.map(buy => {
    const group = rounds.filter(r => r.buy === buy);
    return { buy, ...rate(group.filter(present).length, group.length), ...winLift(group, present) };
  });
  return { economy, ...winLift(rounds, present), trend: tendencies(rounds, present) };
}

export function entropy(counts) {
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (!total) return null;
  if (counts.length < 2) return 0;
  return -100 * counts.reduce((sum, count) => {
    const p = count / total;
    return count ? sum + p * Math.log2(p) : sum;
  }, 0) / Math.log2(counts.length);
}
