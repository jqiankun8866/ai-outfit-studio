import assert from 'node:assert/strict';
import test from 'node:test';
import { describePalette, rankLooks, searchLooks } from '../public/mobile-ranking.mjs';

function look(id, {
  audience = 'male', style = '通勤', colors = ['#e4e0d5', '#263344'],
  topName = '合身圆领针织', bottomName = '直筒长裤', topTags = [], bottomTags = [],
  occasions = ['commute'], sourceNote = id,
} = {}) {
  return {
    id, audience, title: `${style}搭配 ${id}`, style, occasions, tags: [style],
    items: [
      { id: `${id}-top`, slot: 'top', name: topName, color: '浅米色', hex: colors[0], tags: topTags },
      { id: `${id}-bottom`, slot: 'bottom', name: bottomName, color: '深蓝色', hex: colors[1], tags: bottomTags },
    ],
    source: { noteId: sourceNote, title: '公开穿搭来源', author: '示例作者', url: `https://www.xiaohongshu.com/explore/${sourceNote}` },
  };
}

test('palette labels describe the direction of lightness contrast rather than assigning beauty', () => {
  const lightUpper = describePalette(look('light'));
  const darkUpper = describePalette(look('dark', { colors: ['#263344', '#e4e0d5'] }));
  assert.match(lightUpper.label, /浅上深下/);
  assert.match(darkUpper.label, /深上浅下/);
  assert.equal(lightUpper.contrast, 'high');
  assert.equal(darkUpper.contrast, 'high');
  assert.equal(lightUpper.colors.length, 2);
  assert.equal(lightUpper.score, undefined);
  assert.match(describePalette(look('quiet', { colors: ['#707070', '#7b7b7b'] })).label, /低对比/);
  assert.match(describePalette({ items: [] }).label, /待补充/);
});

test('color-only feedback does not turn the liked look style into a preference', () => {
  const seed = look('seed', { style: '通勤' });
  const closePalette = look('z-close', { style: '工装' });
  const matchingStyle = look('a-style', { style: '通勤', colors: ['#f03945', '#26cb29'] });
  const results = rankLooks([seed, matchingStyle, closePalette], {
    marks: { seed: { facets: ['color'], itemIds: [], note: '我只标了配色' } }, excludedIds: ['seed'],
  });
  assert.equal(results[0].id, 'z-close');
  assert.match(results[0].matchReasons[0], /配色与明暗关系/);
  assert.ok(results[0].matchReasons.every(reason => !reason.includes('风格')));
});

test('color feedback is bound to the selected clothing slot, not any occurrence of that color', () => {
  const seed = look('seed', { colors: ['#6d2328', '#eeeeee'] });
  const rightSlot = look('z-right', { colors: ['#6d2328', '#111111'] });
  const wrongSlot = look('a-wrong', { colors: ['#eeeeee', '#6d2328'] });
  const results = rankLooks([seed, rightSlot, wrongSlot], {
    marks: { seed: { itemIds: ['seed-top'], facets: ['color'] } }, excludedIds: ['seed'],
  });
  assert.equal(results[0].id, rightSlot.id);
});

test('a palette preference distinguishes swapped dark and light slots and contrast levels', () => {
  const seed = look('seed');
  const right = look('z-right', { colors: ['#d8d9d0', '#27374d'] });
  const reverse = look('a-reverse', { colors: ['#27374d', '#d8d9d0'] });
  const flat = look('b-flat', { colors: ['#777777', '#727272'] });
  const results = rankLooks([seed, reverse, flat, right], {
    marks: { seed: { itemIds: [], facets: ['color'] } }, excludedIds: ['seed'],
  });
  assert.equal(results[0].id, right.id);
});

test('explicit style feedback does not learn the marked colors', () => {
  const seed = look('seed');
  const requestedStyle = look('z-style', { colors: ['#e3444b', '#54d867'] });
  const requestedPalette = look('a-color', { style: '工装' });
  const results = rankLooks([seed, requestedStyle, requestedPalette], {
    marks: { seed: { facets: ['style'] } }, excludedIds: ['seed'],
  });
  assert.equal(results[0].id, requestedStyle.id);
  assert.match(results[0].matchReasons[0], /风格/);
});

test('curated broad style tags connect different exact style names', () => {
  const seed = { ...look('seed', { style: '橄榄马甲' }), styleTags: ['复古', 'preppy'] };
  const related = { ...look('z-related', { style: '书卷叠穿' }), styleTags: ['学院', '复古'] };
  const other = { ...look('a-other', { style: '皮衣街头' }), styleTags: ['街头'] };
  const results = rankLooks([seed, related, other], {
    marks: { seed: { facets: ['style'] } }, excludedIds: ['seed'],
  });
  assert.equal(results[0].id, related.id);
  assert.ok(results[0].matchReasons.some(reason => reason.includes('风格')));
  assert.deepEqual(searchLooks([related, other], '学院'), [related]);
});

test('exact style signals deduplicate within a source variant but preserve distinct source looks', () => {
  const seedA = look('seed-a', { style: '款式甲', colors: ['#eeeeee', '#111111'], sourceNote: 'note-a' });
  const seedB = look('seed-b', { style: '款式乙', colors: ['#b4233d', '#249445'], sourceNote: 'note-b' });
  const candidateA = look('z-target-a', { style: '款式甲', colors: ['#eeeeee', '#111111'] });
  const candidateB = look('a-target-b', { style: '款式乙', colors: ['#b4233d', '#249445'] });
  const copy = { ...seedA, id: 'seed-a-copy' };
  const options = {
    liked: ['seed-a', 'seed-b', 'seed-a-copy'], excludedIds: ['seed-a', 'seed-b', 'seed-a-copy'],
  };
  const baseline = rankLooks([seedA, seedB, candidateA, candidateB], options);
  assert.deepEqual(rankLooks([seedA, copy, seedB, candidateA, candidateB], options), baseline);
  const variantOne = { ...seedA, source: { ...seedA.source, variant: 'Look1' } };
  const sameVariant = { ...copy, source: { ...copy.source, variant: 'Look1' } };
  assert.deepEqual(rankLooks([variantOne, sameVariant, seedB, candidateA, candidateB], options), baseline);
  const differentVariant = { ...copy, source: { ...copy.source, variant: 'Look2' } };
  assert.equal(rankLooks([variantOne, differentVariant, seedB, candidateA, candidateB], options)[0].id, candidateA.id);

  const markedCopy = { ...copy, items: copy.items.map((item, index) => ({ ...item, id: `copy-${index}` })) };
  const markOptions = {
    excludedIds: options.excludedIds,
    marks: {
      'seed-a': { itemIds: ['seed-a-top'], facets: ['color'] },
      'seed-b': { itemIds: ['seed-b-top'], facets: ['color'] },
    },
  };
  const singleMarks = rankLooks([seedA, seedB, candidateA, candidateB], markOptions);
  const duplicateMarks = rankLooks([seedA, markedCopy, seedB, candidateA, candidateB], {
    ...markOptions, marks: { ...markOptions.marks, 'seed-a-copy': { itemIds: ['copy-0'], facets: ['color'] } },
  });
  assert.deepEqual(duplicateMarks, singleMarks);
});

test('uncertain color labels never create color evidence, including a stale fallback hex', () => {
  const seed = look('seed');
  seed.items[0] = { ...seed.items[0], color: '浅灰色（未注明色相）', hex: '#808080' };
  seed.items[1] = { ...seed.items[1], color: '未注明', hex: null };
  const candidates = [look('z-similar'), look('a-other', { colors: ['#ab2233', '#33aa55'] })];
  const baseline = rankLooks([seed, ...candidates], { excludedIds: ['seed'] });
  assert.deepEqual(rankLooks([seed, ...candidates], {
    marks: { seed: { facets: ['color'] } }, excludedIds: ['seed'],
  }), baseline);
  const palette = describePalette(seed);
  assert.equal(palette.contrast, 'unknown');
  assert.deepEqual(palette.colors, []);
});

test('item marks learn specific clothing details within that slot', () => {
  const seed = look('seed', { topName: '短款条纹针织开衫', topTags: ['v领', '短款'] });
  const specific = look('z-detail', { topName: '短款条纹针织开衫', topTags: ['v领', '短款'], colors: ['#cfc8b7', '#263344'] });
  const generic = look('a-generic', { topName: '合身纯色衬衫', topTags: ['翻领'], colors: ['#e4e0d5', '#263344'] });
  const results = rankLooks([seed, specific, generic], {
    marks: { seed: { itemIds: ['seed-top'], facets: [] } }, excludedIds: ['seed'],
  });
  assert.equal(results[0].id, specific.id);
  assert.match(results[0].matchReasons[0], /单品相似/);
});

test('silhouette feedback remains bound to the marked garment category', () => {
  const seed = look('seed', { bottomName: '高腰阔腿长裤' });
  const correct = look('z-correct', { bottomName: '高腰阔腿西裤' });
  const unrelated = look('a-unrelated', { topName: '宽松廓形衬衫', bottomName: '修身直筒长裤' });
  const results = rankLooks([seed, correct, unrelated], {
    marks: { seed: { itemIds: ['seed-bottom'], facets: ['silhouette'] } }, excludedIds: ['seed'],
  });
  assert.equal(results[0].id, correct.id);
});

test('gender filtering keeps preferences learned from the full catalog', () => {
  const seed = look('male-seed');
  const close = look('z-female', { audience: 'female' });
  const other = look('a-female', { audience: 'female', colors: ['#e3444b', '#54d867'], style: '工装' });
  const results = rankLooks([seed, close, other], { liked: ['male-seed'], audience: 'female' });
  assert.equal(results[0].id, close.id);
  assert.ok(results.every(result => result.audience === 'female'));
  assert.deepEqual(rankLooks([seed, close], { audience: 'female', excludedIds: [close.id] }), []);
});

test('excluded or neutral skipped looks provide no negative taste inference', () => {
  const seed = look('seed');
  const related = look('a-related');
  const other = look('z-other', { style: '工装' });
  const withoutSeed = rankLooks([related, other]);
  const skippedSeed = rankLooks([seed, related, other], { excludedIds: [seed.id] });
  assert.deepEqual(skippedSeed, withoutSeed);
});

test('a stale selected item never becomes a new whole-look preference', () => {
  const seed = look('seed');
  const others = [look('a-colour', { style: '工装' }), look('b-other')];
  const baseline = rankLooks([seed, ...others], { excludedIds: ['seed'] });
  assert.deepEqual(rankLooks([seed, ...others], {
    excludedIds: ['seed'], marks: { seed: { itemIds: ['deleted-item'], facets: ['color'] } },
  }), baseline);
});

test('owned garments are weak matching evidence and cannot override explicit color feedback', () => {
  const seed = look('seed');
  const preferred = look('z-preferred');
  const ownedMatch = look('a-owned', { colors: ['#bf3434', '#a8c54f'] });
  const results = rankLooks([seed, preferred, ownedMatch], {
    marks: { seed: { itemIds: [], facets: ['color'] } }, excludedIds: ['seed'],
    wardrobe: [{ name: '旧红色衣服', category: 'top', primaryColor: '红色' }],
  });
  assert.equal(results[0].id, preferred.id);
  const ownedOnly = rankLooks([preferred, ownedMatch], {
    wardrobe: [{ name: '旧红色衣服', category: 'top', primaryColor: '红色' }],
  });
  assert.ok(ownedOnly[0].matchReasons.every(reason => !reason.includes('喜欢')));
});

test('the first three recommendations span three styles when candidates allow it', () => {
  const seed = look('seed');
  const looks = [seed, look('a-one'), look('a-two'), look('a-three'),
    look('b-work', { style: '工装' }), look('c-preppy', { style: '学院' })];
  const ranked = rankLooks(looks, { liked: ['seed'], excludedIds: ['seed'] });
  assert.equal(new Set(ranked.slice(0, 3).map(result => result.style)).size, 3);
  const scarce = rankLooks(looks.slice(0, 4), { excludedIds: ['seed'] });
  assert.equal(scarce.length, 3);
});

test('current context takes priority for the first result and does not mutate taste state', () => {
  const preferred = look('a-office');
  const outdoor = look('z-outdoor', { style: '户外', occasions: ['outdoor'] });
  const liked = ['a-office'];
  const marks = {};
  assert.equal(rankLooks([preferred, outdoor], { liked, context: 'outdoor' })[0].id, outdoor.id);
  assert.equal(rankLooks([preferred, outdoor], { liked, outdoor: true })[0].id, outdoor.id);
  assert.deepEqual(liked, ['a-office']);
  assert.deepEqual(marks, {});
});

test('ranking is deterministic, keeps source metadata and leaves source records unchanged', () => {
  const looks = [look('z'), look('a'), look('c', { style: '工装' })];
  const before = structuredClone(looks);
  const result = rankLooks(looks);
  assert.deepEqual(rankLooks([...looks].reverse()), result);
  assert.deepEqual(looks, before);
  for (const entry of result) {
    const original = looks.find(original => original.id === entry.id);
    assert.deepEqual(entry.source, original.source);
    assert.deepEqual(entry.items, original.items);
    assert.ok(entry.matchReasons.length > 0);
  }
});

test('search indexes garment details and scene aliases, with an audience filter', () => {
  const work = look('work', { topName: '条纹针织开衫', occasions: ['weekend'] });
  const female = look('female', { audience: 'female', topName: '条纹针织开衫' });
  const office = look('office', { topName: '纯色白衬衫' });
  assert.deepEqual(searchLooks([work, female, office], '条纹 针织', 'male'), [work]);
  assert.ok(searchLooks([work, female, office], 'commute').some(result => result.id === office.id));
  assert.deepEqual(searchLooks([work, female, office], '不存在的图案'), []);
  assert.equal(searchLooks([work, female, office], '').length, 3);
  assert.deepEqual(searchLooks(null, ''), []);
});
