/**
 * 分級單字池（依長度由短到長）。難度越高，越長的字出現機率越大。
 * 主題偏賽車 / 電馭叛客以呼應視覺風格。
 */

export const WORD_TIERS: string[][] = [
  // Tier 0：2–3 字母（入門）
  [
    "go", "run", "hit", "rev", "gas", "fix", "jet", "zip", "max", "fox",
    "neo", "byte", "amp", "ion", "arc", "vex", "hex", "joy",
  ],
  // Tier 1：4–5 字母
  [
    "dash", "neon", "turbo", "laser", "drift", "boost", "pixel", "glitch",
    "spark", "blade", "chase", "nitro", "metal", "pulse", "razor", "viper",
    "storm", "flare",
  ],
  // Tier 2：6–7 字母
  [
    "engine", "rocket", "plasma", "matrix", "vortex", "cobalt", "cyborg",
    "photon", "saturn", "katana", "vector", "static", "render", "octane",
    "shadow", "cipher",
  ],
  // Tier 3：8+ 字母（高手）
  [
    "velocity", "cyberpunk", "overdrive", "adrenaline", "hologram",
    "nightfall", "synthwave", "megacity", "afterburn", "downforce",
    "checkpoint", "horizonline",
  ],
];

/** 依難度 0..1 取得各 tier 權重（高難度偏向後段 tier）。 */
function tierWeights(difficulty: number): number[] {
  const d = Math.max(0, Math.min(1, difficulty));
  return [
    Math.max(0.05, 1 - d * 1.6), // tier0 隨難度快速下降
    0.6 + d * 0.2,
    0.15 + d * 0.9,
    Math.max(0, d * 1.2 - 0.2), // tier3 後段才出現
  ];
}

/**
 * 依難度挑一個單字。盡量避開 `excludeFirstLetters`（已在場 ACTIVE 字的首字母）
 * 以降低首字鎖定的歧義；若同 tier 內找不到合適者則退回任意字。
 */
export function pickWord(
  difficulty: number,
  excludeFirstLetters: Set<string>,
  rng: () => number = Math.random,
): string {
  const weights = tierWeights(difficulty);
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  let tier = 0;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) {
      tier = i;
      break;
    }
  }
  const pool = WORD_TIERS[tier];
  const candidates = pool.filter((w) => !excludeFirstLetters.has(w[0]));
  const list = candidates.length > 0 ? candidates : pool;
  return list[Math.floor(rng() * list.length)];
}
