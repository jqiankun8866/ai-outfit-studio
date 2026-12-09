const SLOTS = ['outer', 'top', 'dress', 'bottom'];
const FACETS = new Set(['color', 'style', 'silhouette', 'occasion']);
const FALLBACK_COLORS = [
  ['黑', '#242424'], ['白', '#eeeae1'], ['灰棕', '#8c8278'], ['灰', '#858585'],
  ['藏蓝', '#273349'], ['海军蓝', '#273349'], ['蓝', '#567a9b'], ['棕', '#80604a'],
  ['咖', '#80604a'], ['卡其', '#b2a084'], ['米', '#d9cbb6'], ['燕麦', '#d9cbb6'],
  ['红', '#a74747'], ['橄榄', '#787b50'], ['绿', '#68816a'], ['黄', '#d3b357'],
  ['粉', '#cd9d9f'], ['紫', '#87739a'], ['橙', '#c7844c'],
];
const SILHOUETTE_TAGS = [
  '直筒', '阔腿', '宽松', '修身', '合身', '廓形', '落肩', '收腰', '高腰', '低腰',
  '中腰', '短款', '中长', '长款', '短外套', '微喇', '锥形', 'a字', 'h型', '叠穿',
];
const DETAIL_TAGS = [
  '针织', '毛衣', '衬衫', '卫衣', '牛仔', '工装', '西裤', '西装', '夹克', '大衣',
  '风衣', '羽绒', '绗缝', '皮衣', '开衫', '半高领', '高领', '圆领', '翻领',
  'v领', '连帽', '无帽', '拉链', '纽扣', '条纹', '格纹', '纯色', '印花',
  '百褶', '连衣裙', '半裙', '灯芯绒', '缎面',
];
const OCCASION_ALIASES = new Map([
  ['commute', '通勤'], ['weekend', '周末'], ['outdoor', '户外'],
  ['office', '通勤'], ['上班', '通勤'], ['办公室', '通勤'], ['出游', '户外'],
  ['散步', '户外'], ['约会', '约会'], ['聚会', '聚会'],
]);
const STYLE_ALIASES = new Map([
  ['minimal', '简约'], ['minimalism', '简约'], ['极简', '简约'],
  ['casual', '休闲'], ['workwear', '工装'], ['commute', '通勤'],
  ['outdoor', '户外'], ['polished', '轻熟'], ['preppy', '学院'],
  ['老钱', '老钱风'], ['知识分子风', '知识分子'], ['美拉德风', '美拉德'],
]);
const BROAD_STYLE_TAGS = [
  '简约', '通勤', '工装', '休闲', '户外', '轻熟', '学院', '复古', '街头', '日系',
  '美式', '韩系', '意式', '法式', '甜美', '老钱风', '知识分子', '机能', '山系',
  '松弛', '慵懒', '中性', '新中式', '美拉德', '都市',
];
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const text = value => typeof value === 'string' ? value.toLowerCase().trim() : '';
const compareIds = (left, right) => left === right ? 0 : left < right ? -1 : 1;

function tokens(value) {
  const values = Array.isArray(value) ? value : [value];
  return new Set(values.flatMap(entry => text(entry).split(/[\s,，、/|·]+/u)).filter(Boolean));
}

function normalizeStyles(value, styleTags = [], generalTags = []) {
  const normalized = entries => [...tokens(entries)].map(token => STYLE_ALIASES.get(token) ?? token);
  const styles = new Set([...normalized(value), ...normalized(styleTags)]);
  for (const tag of normalized(generalTags)) if (BROAD_STYLE_TAGS.includes(tag)) styles.add(tag);
  // Keep the exact curated style and connect compound names through shared broader tags.
  const body = [...styles].join(' ');
  for (const broad of BROAD_STYLE_TAGS) if (body.includes(broad)) styles.add(broad);
  if (body.includes('老钱')) styles.add('老钱风');
  return styles;
}

function normalizeOccasions(value) {
  return new Set([...tokens(value)].map(token => OCCASION_ALIASES.get(token) ?? token));
}

function overlap(left, right) {
  if (!left.size || !right.size) return 0;
  let common = 0;
  for (const value of left) if (right.has(value)) common += 1;
  return common / (left.size + right.size - common);
}

function colorFeatures(item) {
  const colorName = text(item?.color);
  if (/未注明|未确认|未标明|未说明|未提供|未给出|不确定|不详|未知|不明|待核|待确认/u.test(colorName)) return null;
  let hex = text(item?.hex);
  if (!/^#[\da-f]{6}$/i.test(hex)) {
    hex = FALLBACK_COLORS.find(([name]) => colorName.includes(name))?.[1];
  }
  if (!hex) return null;
  const rgb = [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16) / 255);
  const linear = rgb.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  const [red, green, blue] = linear;
  const xyz = [
    (0.4124564 * red + 0.3575761 * green + 0.1804375 * blue) / 0.95047,
    0.2126729 * red + 0.7151522 * green + 0.0721750 * blue,
    (0.0193339 * red + 0.1191920 * green + 0.9503041 * blue) / 1.08883,
  ].map(value => value > (6 / 29) ** 3 ? value ** (1 / 3) : value / (3 * (6 / 29) ** 2) + 4 / 29);
  const lab = [116 * xyz[1] - 16, 500 * (xyz[0] - xyz[1]), 200 * (xyz[1] - xyz[2])];
  return {
    hex, lab, chroma: Math.hypot(lab[1], lab[2]),
    hue: (Math.atan2(lab[2], lab[1]) * 180 / Math.PI + 360) % 360,
  };
}

function itemFeatures(item) {
  const fields = [item?.name, ...(Array.isArray(item?.tags) ? item.tags : [])].map(text).join(' ');
  return {
    item,
    slot: item.slot,
    color: colorFeatures(item),
    shape: new Set(SILHOUETTE_TAGS.filter(tag => fields.includes(tag))),
    details: new Set(DETAIL_TAGS.filter(tag => fields.includes(tag))),
  };
}

function pairFeatures(left, right) {
  if (!left.color || !right.color) return null;
  const hueGap = Math.abs(left.color.hue - right.color.hue);
  return {
    slots: `${left.slot}/${right.slot}`,
    lightness: left.color.lab[0] - right.color.lab[0],
    chroma: left.color.chroma - right.color.chroma,
    hue: Math.min(hueGap, 360 - hueGap),
    chromatic: Math.min(left.color.chroma, right.color.chroma) >= 5,
  };
}

function lookFeatures(look, selectedIds) {
  const selected = selectedIds ? new Set(selectedIds) : null;
  const items = (Array.isArray(look.items) ? look.items : [])
    .filter(item => SLOTS.includes(item?.slot) && (!selected || selected.has(item.id)))
    .map(itemFeatures).sort((left, right) => SLOTS.indexOf(left.slot) - SLOTS.indexOf(right.slot));
  const pairs = [];
  for (let left = 0; left < items.length; left += 1) {
    for (let right = left + 1; right < items.length; right += 1) {
      const pair = pairFeatures(items[left], items[right]);
      if (pair) pairs.push(pair);
    }
  }
  return {
    items, pairs,
    styles: normalizeStyles(look.style, look.styleTags, look.tags),
    occasions: normalizeOccasions(look.occasions),
    shapes: new Set(items.flatMap(item => [...item.shape].map(tag => `${item.slot}:${tag}`))),
  };
}

function colorSimilarity(candidate, preferred) {
  const comparable = preferred.items.filter(item => item.color);
  if (!comparable.length) return 0;
  let itemFit = 0;
  for (const item of comparable) {
    const options = candidate.items.filter(other => other.slot === item.slot && other.color);
    itemFit += options.reduce((best, other) => Math.max(best,
      Math.exp(-Math.hypot(...item.color.lab.map((value, index) => value - other.color.lab[index])) / 24)), 0);
  }
  itemFit /= comparable.length;
  if (!preferred.pairs.length) return itemFit;
  const relations = preferred.pairs.map(pair => {
    const options = candidate.pairs.filter(other => other.slots === pair.slots);
    return options.reduce((best, other) => {
      const lightnessFit = Math.exp(-Math.abs(pair.lightness - other.lightness) / 20);
      const chromaFit = Math.exp(-Math.abs(pair.chroma - other.chroma) / 24);
      const hueFit = pair.chromatic && other.chromatic ? Math.exp(-Math.abs(pair.hue - other.hue) / 45) : 1;
      return Math.max(best, lightnessFit * 0.65 + chromaFit * 0.20 + hueFit * 0.15);
    }, 0);
  });
  return itemFit * 0.60 + relations.reduce((sum, fit) => sum + fit, 0) / relations.length * 0.40;
}

function selectedItemSimilarity(candidate, preferred) {
  if (!preferred.items.length) return 0;
  return preferred.items.reduce((total, item) => {
    const matches = candidate.items.filter(other => other.slot === item.slot);
    const best = matches.reduce((high, other) => {
      const detailFit = overlap(item.details, other.details);
      const shapeFit = overlap(item.shape, other.shape);
      const colorFit = colorSimilarity({ items: [other], pairs: [] }, { items: [item], pairs: [] });
      return Math.max(high, detailFit * 0.50 + shapeFit * 0.25 + colorFit * 0.25);
    }, 0);
    return total + best;
  }, 0) / preferred.items.length;
}

function collectSignals(looks, liked, marks) {
  const likedIds = new Set(Array.isArray(liked) ? liked : []);
  const signals = new Map();
  for (const look of looks) {
    const sourceId = JSON.stringify([look.source?.noteId || look.id, text(look.source?.variant)]);
    if (likedIds.has(look.id)) {
      signals.set(`${sourceId}:whole`, { facet: 'whole', features: lookFeatures(look), weight: 1 });
    }
    const mark = marks?.[look.id];
    if (!mark || typeof mark !== 'object') continue;
    const requestedIds = Array.isArray(mark.itemIds) ? mark.itemIds : [];
    const itemIds = requestedIds.filter(id => look.items.some(item => item.id === id));
    if (requestedIds.length && !itemIds.length) continue;
    const facets = new Set((Array.isArray(mark.facets) ? mark.facets : []).filter(facet => FACETS.has(facet)));
    const features = lookFeatures(look, itemIds.length ? itemIds : undefined);
    const selectionKey = itemIds.length ? JSON.stringify(features.items
      .map(piece => [piece.slot, text(piece.item.name), text(piece.item.color), text(piece.item.hex)])) : 'whole';
    for (const facet of facets) {
      if (facet === 'color' && !features.items.some(piece => piece.color)) continue;
      signals.set(`${sourceId}:${facet}:${selectionKey}`, { facet, features, weight: 1.8 });
    }
    if (!facets.size && itemIds.length) {
      signals.set(`${sourceId}:item:${selectionKey}`, { facet: 'item', features, weight: 2 });
    }
  }
  return [...signals.values()];
}

function signalFit(candidate, signal) {
  const preferred = signal.features;
  if (signal.facet === 'color') return colorSimilarity(candidate, preferred);
  if (signal.facet === 'style') return overlap(candidate.styles, preferred.styles);
  if (signal.facet === 'silhouette') return overlap(candidate.shapes, preferred.shapes);
  if (signal.facet === 'occasion') return overlap(candidate.occasions, preferred.occasions);
  if (signal.facet === 'item') return selectedItemSimilarity(candidate, preferred);
  // A full-look like provides limited overall evidence, never a vote for every garment.
  return overlap(candidate.styles, preferred.styles) * 0.40 + colorSimilarity(candidate, preferred) * 0.40
    + overlap(candidate.occasions, preferred.occasions) * 0.20;
}

function wardrobeFit(features, wardrobe) {
  if (!Array.isArray(wardrobe)) return 0;
  let best = 0;
  for (const owned of wardrobe) {
    const slot = SLOTS.includes(owned?.category) ? owned.category
      : ({ 上衣: 'top', 外套: 'outer', 下装: 'bottom', 裤子: 'bottom', 连衣裙: 'dress' })[owned?.category];
    if (!slot) continue;
    const color = colorFeatures({ color: owned.primaryColor, hex: owned.primaryColor });
    if (!color) continue;
    for (const piece of features.items.filter(item => item.slot === slot && item.color)) {
      const distance = Math.hypot(...color.lab.map((value, index) => value - piece.color.lab[index]));
      best = Math.max(best, Math.exp(-distance / 24));
    }
  }
  return best;
}

function searchableText(look) {
  return [look.title, look.style, ...(look.styleTags ?? []), ...(look.tags ?? []), ...(look.occasions ?? []),
    ...(look.items ?? []).flatMap(item => [item.name, item.color, ...(item.tags ?? [])])]
    .map(text).join(' ');
}

function contextFit(look, context, outdoor) {
  const terms = text(context).split(/[\s,，、/|]+/u).filter(Boolean);
  if (outdoor === true) terms.push('户外');
  const body = searchableText(look);
  const occasions = normalizeOccasions(look.occasions);
  const matched = terms.filter(term => body.includes(term) || occasions.has(OCCASION_ALIASES.get(term) ?? term));
  return terms.length ? matched.length / terms.length : 0;
}

function styleFamily(look) {
  const styles = [...normalizeStyles(look.style, look.styleTags, look.tags)];
  const body = styles.join(' ');
  for (const family of ['工装', '户外', '学院', '甜美', '复古', '轻熟', '通勤', '休闲', '简约']) {
    if (body.includes(family)) return family;
  }
  return styles.sort().join('/') || '未分类';
}

function diversify(ranked) {
  const remaining = [...ranked];
  const chosen = [];
  const recentStyles = [];
  while (remaining.length) {
    const distinct = remaining.filter(entry => !recentStyles.includes(entry.family));
    const eligible = distinct.length ? distinct : remaining;
    const recentSource = chosen.at(-1)?.look.source?.noteId;
    const differentSources = recentSource ? eligible.filter(entry => entry.look.source?.noteId !== recentSource) : eligible;
    const selected = (differentSources.length ? differentSources : eligible)[0];
    chosen.push(selected);
    remaining.splice(remaining.indexOf(selected), 1);
    recentStyles.push(selected.family);
    if (recentStyles.length > 2) recentStyles.shift();
  }
  return chosen.map(entry => ({ ...entry.look, matchReasons: entry.reasons }));
}

/** Describe metadata colors and their arrangement without assigning an aesthetic score. */
export function describePalette(look) {
  const features = lookFeatures(look ?? {});
  const upper = features.items.find(item => item.slot === 'outer' && item.color)
    ?? features.items.find(item => ['top', 'dress'].includes(item.slot) && item.color);
  const lower = features.items.find(item => item.slot === 'bottom' && item.color);
  const difference = upper && lower ? upper.color.lab[0] - lower.color.lab[0] : null;
  const gap = difference == null ? null : Math.abs(difference);
  let label = '配色信息待补充';
  if (gap != null && gap >= 24) label = difference > 0 ? '浅上深下，明暗分明' : '深上浅下，明暗分明';
  else if (gap != null) {
    const pair = pairFeatures(upper, lower);
    label = pair.chromatic && pair.hue >= 65 ? '色相对比，明度接近' : '低对比配色，层次柔和';
  } else if (features.items.some(item => item.color)) label = '单品配色参考';
  return {
    label,
    contrast: gap == null ? 'unknown' : gap >= 24 ? 'high' : gap >= 12 ? 'medium' : 'low',
    colors: features.items.filter(item => item.color)
      .map(item => ({ slot: item.slot, color: item.item.color || '', hex: item.color.hex })),
  };
}

/** Pass the full catalog here so a gender filter never erases feedback from other looks. */
export function rankLooks(looks, {
  liked = [], marks = {}, wardrobe = [], audience = 'all', excludedIds = [], context = '', outdoor = false,
} = {}) {
  if (!Array.isArray(looks)) return [];
  const unique = [...new Map(looks.filter(look => typeof look?.id === 'string' && Array.isArray(look.items))
    .map(look => [look.id, look])).values()].sort((left, right) => compareIds(left.id, right.id));
  const signals = collectSignals(unique, liked, marks);
  const excluded = new Set(Array.isArray(excludedIds) ? excludedIds : []);
  const ranked = unique.filter(look => !excluded.has(look.id) && (audience === 'all' || look.audience === audience)).map(look => {
    const features = lookFeatures(look);
    const evaluations = signals.map(signal => ({ signal, fit: signalFit(features, signal) }));
    const totalWeight = signals.reduce((total, signal) => total + signal.weight, 0);
    const preferenceFit = totalWeight ? evaluations.reduce((total, entry) => total + entry.fit * entry.signal.weight, 0) / totalWeight : 0;
    const ownedFit = wardrobeFit(features, wardrobe);
    const requestedFit = contextFit(look, context, outdoor);
    const reasons = [];
    if (requestedFit > 0) reasons.push('符合这次查找的穿搭场景');
    const best = evaluations.filter(entry => entry.fit > 0.45).sort((left, right) => right.fit * right.signal.weight - left.fit * left.signal.weight)[0];
    if (best) reasons.push(({
      color: '接近你标记的单品配色与明暗关系', style: '接近你标记的穿搭风格',
      silhouette: '包含你标记的单品轮廓', occasion: '符合你标记的使用场景',
      item: '包含与你标记单品相似的款式', whole: '接近你喜欢过的整套搭配',
    })[best.signal.facet]);
    if (ownedFit > 0.65) reasons.push('衣库里有相近品类与颜色，方便参考搭配');
    if (!reasons.length) reasons.push('换一种搭配方向看看');
    return { look, family: styleFamily(look), score: requestedFit * 3 + preferenceFit + ownedFit * 0.04, reasons };
  });
  ranked.sort((left, right) => right.score - left.score || compareIds(left.look.id, right.look.id));
  return diversify(ranked);
}

/** Local lexical search over verified garment fields, preserving the catalog look shape. */
export function searchLooks(looks, query, audience = 'all') {
  if (!Array.isArray(looks)) return [];
  const terms = [...tokens(query)];
  return looks.filter(look => look && (audience === 'all' || look.audience === audience)).map(look => {
    const body = searchableText(look);
    const matchCount = terms.filter(term => body.includes(term) || body.includes(OCCASION_ALIASES.get(term) ?? term)).length;
    return { look, matchCount };
  }).filter(entry => !terms.length || entry.matchCount > 0)
    .sort((left, right) => right.matchCount - left.matchCount || compareIds(left.look.id, right.look.id))
    .map(entry => entry.look);
}
