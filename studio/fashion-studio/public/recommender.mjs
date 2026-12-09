const SLOTS = ['outer', 'top', 'bottom', 'shoes'];
const SLOT_ORDER = new Map(SLOTS.map((category, index) => [category, index]));

const PROFILES = new Map([
  ['xu', { audience: 'male', tags: ['minimal', 'commute'] }],
  ['ye', { audience: 'male', tags: ['workwear', 'casual', 'outdoor'] }],
  ['he', { audience: 'female', tags: ['proportion', 'minimal', 'casual'] }],
  ['qiu', { audience: 'female', tags: ['polished', 'commute', 'minimal'] }],
]);

const OCCASIONS = new Map([
  ['commute', { name: '通勤', warmth: 6 }],
  ['weekend', { name: '周末休闲', warmth: 5 }],
  ['outdoor', { name: '户外出行', warmth: 7 }],
]);

const TAGS = new Map([
  ['简约', 'minimal'], ['极简', 'minimal'], ['通勤', 'commute'],
  ['工装', 'workwear'], ['休闲', 'casual'], ['户外', 'outdoor'],
  ['轻熟', 'polished'], ['比例', 'proportion'],
]);

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const compareText = (left, right) => left === right ? 0 : left < right ? -1 : 1;

/** The same combination keeps its ID across changes to price, rank and anchor. */
export function outfitIdentity(items) {
  const ids = [...items]
    .sort((left, right) => SLOT_ORDER.get(left.category) - SLOT_ORDER.get(right.category))
    .map(item => encodeURIComponent(item.id));
  return `outfit:${ids.join(':')}`;
}

function normalizedTags(tags) {
  return new Set((Array.isArray(tags) ? tags : []).filter(tag => typeof tag === 'string')
    .map(tag => tag.trim().toLowerCase()).map(tag => TAGS.get(tag) ?? tag));
}

function colorTone(hex) {
  if (typeof hex !== 'string' || !/^#[a-f\d]{6}$/i.test(hex)) return null;
  const [red, green, blue] = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
  const high = Math.max(red, green, blue);
  const low = Math.min(red, green, blue);
  const chroma = high - low;
  let hue = 0;
  if (chroma > 0) {
    if (high === red) hue = (green - blue) / chroma;
    else if (high === green) hue = 2 + (blue - red) / chroma;
    else hue = 4 + (red - green) / chroma;
  }
  return { hue: (hue * 60 + 360) % 360, chroma };
}

function colorPair(left, right) {
  // Unknown colors still permit a recommendation, with a smaller score.
  if (!left || !right) return 0.65;
  if (left.chroma < 0.12 || right.chroma < 0.12) return 0.97;
  const hueDifference = Math.abs(left.hue - right.hue);
  const distance = Math.min(hueDifference, 360 - hueDifference);
  if (distance <= 40) return 0.99;
  if (left.chroma < 0.30 && right.chroma < 0.30) return 0.87;
  if (distance >= 145) return 0.73;
  return 0.49;
}

function paletteFit(items) {
  let total = 0;
  let pairs = 0;
  for (let left = 0; left < items.length; left += 1) {
    for (let right = left + 1; right < items.length; right += 1) {
      total += colorPair(items[left].tone, items[right].tone);
      pairs += 1;
    }
  }
  // A single accent has room to stand out. Several high-chroma pieces compete.
  const vivid = items.filter(item => item.tone?.chroma >= 0.43).length;
  return clamp(total / pairs - Math.max(0, vivid - 1) * 0.08, 0, 1);
}

function readFeedback(feedback) {
  const byOutfit = new Map();
  if (Array.isArray(feedback)) {
    for (const entry of feedback) {
      if (typeof entry?.outfitId !== 'string' || !['like', 'dislike'].includes(entry.action)) continue;
      byOutfit.set(entry.outfitId, entry);
    }
  }

  const exact = new Map();
  const itemVotes = new Map();
  for (const [id, entry] of byOutfit) {
    const sign = entry.action === 'like' ? 1 : -1;
    exact.set(id, sign);
    const itemIds = Array.isArray(entry.itemIds) ? new Set(entry.itemIds) : [];
    for (const itemId of itemIds) {
      if (typeof itemId !== 'string') continue;
      itemVotes.set(itemId, (itemVotes.get(itemId) ?? 0) + sign);
    }
  }
  return { exact, itemVotes };
}

function eligibleCatalog(catalog, audience, budgetCents) {
  const items = new Map();
  for (const item of catalog) {
    if (typeof item?.id !== 'string' || !item.id || !item.id.isWellFormed() || items.has(item.id)
        || !SLOT_ORDER.has(item.category) || item.stock !== true
        || (item.audience !== audience && item.audience !== 'unisex')
        || !Number.isFinite(item.price) || item.price < 0) continue;
    const cents = Math.round(item.price * 100);
    if (!Number.isSafeInteger(cents) || cents > budgetCents) continue;
    items.set(item.id, {
      item, cents, tone: colorTone(item.hex), tags: normalizedTags(item.style),
      warmth: Number.isFinite(item.warmth) ? clamp(item.warmth, 1, 3) : 1,
    });
  }
  return items;
}

function assessOutfit(pieces, total, options) {
  const { anchorId, occasion, situation, profile, budgetCents, preferences } = options;
  const items = pieces.map(piece => piece.item);
  const id = outfitIdentity(items);
  const situationCount = items.filter(item => Array.isArray(item.occasions) && item.occasions.includes(occasion)).length;
  const matchedTags = pieces.filter(piece => profile.tags.some(tag => piece.tags.has(tag))).length;
  const wardrobeWarmth = pieces.filter(piece => piece.item.category !== 'shoes')
    .reduce((sum, piece) => sum + piece.warmth, 0);
  const warmthFit = clamp(1 - Math.abs(situation.warmth - wardrobeWarmth) / situation.warmth, 0, 1);
  const colorFit = paletteFit(pieces);
  const budgetFit = budgetCents === 0 ? 1 : 0.5 + 0.5 * (1 - total / budgetCents);

  const alternatives = items.filter(item => item.id !== anchorId).map(item => item.id);
  const exactVote = preferences.exact.get(id) ?? 0;
  const sharedItemFit = alternatives.reduce((sum, itemId) =>
    sum + clamp(preferences.itemVotes.get(itemId) ?? 0, -2, 2), 0) / alternatives.length;

  const baseScore = 29 * situationCount / items.length + 23 * colorFit + 17 * warmthFit
    + 21 * matchedTags / items.length + 10 * budgetFit;
  const feedbackAdjustment = (exactVote < 0 ? 24 : 12) * exactVote + 2 * sharedItemFit;
  const reasons = [];
  if (exactVote > 0 || sharedItemFit > 0) reasons.push('参考了你喜欢的搭配');
  if (situationCount > 0) reasons.push(`${situationCount} 件单品适合${situation.name}`);
  if (colorFit >= 0.86) reasons.push('以中性色或相近色搭配，颜色更协调');
  if (warmthFit >= 0.8 && pieces.some(piece => piece.item.category === 'outer')) reasons.push('外套与内搭形成叠穿层次');
  if (matchedTags >= items.length / 2) reasons.push('符合所选形象的穿搭风格');
  reasons.push('整套价格在设定预算内');

  return {
    result: {
      id, items, total: total / 100,
      score: Math.round(clamp(baseScore + feedbackAdjustment, 0, 100) * 10) / 10,
      reasons: reasons.slice(0, 3),
    },
    rank: baseScore + feedbackAdjustment,
    alternatives: new Set(alternatives),
  };
}

function similarity(left, right) {
  let shared = 0;
  for (const id of left) {
    if (right.has(id)) shared += 1;
  }
  return shared / (left.size + right.size - shared);
}

function chooseVaried(candidates, limit) {
  candidates.sort((left, right) => right.rank - left.rank || compareText(left.result.id, right.result.id));
  const chosen = [];
  while (candidates.length && chosen.length < limit) {
    let bestIndex = 0;
    let bestRank = -Infinity;
    for (const [index, candidate] of candidates.entries()) {
      const closest = chosen.reduce((high, previous) =>
        Math.max(high, similarity(candidate.alternatives, previous.alternatives)), 0);
      const diversifiedRank = candidate.rank - 18 * closest;
      if (diversifiedRank > bestRank) {
        bestIndex = index;
        bestRank = diversifiedRank;
      }
    }
    const [best] = candidates.splice(bestIndex, 1);
    chosen.push(best);
  }
  return chosen.map(candidate => candidate.result);
}

/** Build valid outfits by keeping the chosen piece and filling the remaining slots. */
export function recommendOutfits({ catalog, anchorId, profileId, occasion, budget, feedback = [], limit = 3 } = {}) {
  const profile = PROFILES.get(profileId);
  const situation = OCCASIONS.get(occasion);
  if (!Array.isArray(catalog) || !profile || !situation || !Number.isFinite(budget) || budget < 0
      || !Number.isInteger(limit) || limit < 1) return [];
  const budgetCents = Math.floor((budget + Math.max(1, budget) * Number.EPSILON) * 100);
  if (!Number.isSafeInteger(budgetCents)) return [];

  const eligible = eligibleCatalog(catalog, profile.audience, budgetCents);
  const anchor = eligible.get(anchorId);
  if (!anchor) return [];

  const pools = new Map(SLOTS.map(slot => [slot, []]));
  for (const piece of eligible.values()) pools.get(piece.item.category).push(piece);
  if (anchor.item.category !== 'outer') pools.get('outer').unshift(null);
  pools.set(anchor.item.category, [anchor]);
  if (SLOTS.some(slot => !pools.get(slot).length)) return [];

  const options = { anchorId, occasion, situation, profile, budgetCents, preferences: readFeedback(feedback) };
  const candidates = [];
  function fillNextSlot(index, pieces, total) {
    if (index === SLOTS.length) {
      candidates.push(assessOutfit(pieces, total, options));
      return;
    }

    for (const piece of pools.get(SLOTS[index])) {
      if (!piece) {
        fillNextSlot(index + 1, pieces, total);
        continue;
      }
      const nextTotal = total + piece.cents;
      if (nextTotal > budgetCents) continue;
      pieces.push(piece);
      fillNextSlot(index + 1, pieces, nextTotal);
      pieces.pop();
    }
  }

  fillNextSlot(0, [], 0);
  return chooseVaried(candidates, limit);
}
