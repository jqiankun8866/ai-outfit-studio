import assert from 'node:assert/strict';
import test from 'node:test';
import { catalog as demoCatalog, profiles, occasions } from '../public/catalog.mjs';
import { outfitIdentity, recommendOutfits } from '../public/recommender.mjs';

function garment(id, category, overrides = {}) {
  return {
    id, name: id, category, audience: 'unisex', color: '灰色', hex: '#606364', price: 100,
    warmth: 2, style: ['简约'], occasions: ['commute', 'weekend', 'outdoor'], stock: true,
    ...overrides,
  };
}

const outer = garment('outer', 'outer');
const top = garment('top', 'top');
const bottom = garment('bottom', 'bottom');
const shoes = garment('shoes', 'shoes');
const basicCatalog = [outer, top, bottom, shoes];

function recommend(overrides) {
  return recommendOutfits({
    catalog: basicCatalog, anchorId: 'outer', profileId: 'xu', occasion: 'commute', budget: 400,
    ...overrides,
  });
}

test('every eligible recommendation retains the anchor and respects slots, stock, audience and price', () => {
  const catalog = [
    ...basicCatalog,
    garment('wrong-audience', 'top', { audience: 'female' }),
    garment('unavailable', 'bottom', { stock: false }),
    garment('too-expensive-together', 'shoes', { price: 111 }),
    garment('too-expensive-alone', 'bottom', { price: 401 }),
    garment('wrong-slot', 'bag', { price: 0 }),
    garment('valid-top', 'top', { audience: 'male', price: 90 }),
  ];
  const results = recommend({ catalog, limit: 20 });
  assert.equal(results.length, 2);
  for (const result of results) {
    assert.deepEqual(result.items.map(item => item.category), ['outer', 'top', 'bottom', 'shoes']);
    assert.equal(result.items[0], outer);
    assert.equal(result.items[2], bottom);
    assert.equal(result.items[3], shoes);
    assert.ok(result.total <= 400);
    assert.ok(result.score >= 0 && result.score <= 100);
    assert.ok(result.reasons.length > 0);
  }
});

test('recommends without an outer layer for a top anchor when an outer layer exceeds budget', () => {
  const [result, ...extras] = recommend({ anchorId: 'top', budget: 300 });
  assert.equal(extras.length, 0);
  assert.deepEqual(result.items, [top, bottom, shoes]);
  assert.equal(result.total, 300);
  assert.deepEqual(recommend({ anchorId: 'outer', budget: 399.99 }), []);
  assert.deepEqual(recommend({ anchorId: 'outer', budget: 399.999 }), []);
});

test('handles prices in cents, zero-cost owned pieces and an exact budget', () => {
  const catalog = [
    garment('owned-top', 'top', { price: 0 }),
    garment('bottom', 'bottom', { price: 0.10 }),
    garment('shoes', 'shoes', { price: 0.19 }),
  ];
  const results = recommend({ catalog, anchorId: 'owned-top', budget: 0.29 });
  assert.equal(results.length, 1);
  assert.equal(results[0].total, 0.29);
  assert.deepEqual(recommend({ catalog, anchorId: 'owned-top', budget: 0.28 }), []);
});

test('returns an empty list for impossible and malformed requests', () => {
  for (const overrides of [
    { anchorId: 'unknown' },
    { catalog: [outer, top, shoes] },
    { catalog: [outer, top, bottom, { ...shoes, stock: false }] },
    { catalog: [{ ...outer, audience: 'male' }, top, bottom, shoes], profileId: 'he' },
    { profileId: 'constructor' },
    { occasion: 'constructor' },
    { budget: NaN }, { budget: -1 }, { budget: 1n }, { limit: 0 },
  ]) assert.deepEqual(recommend(overrides), []);
  assert.deepEqual(recommendOutfits(), []);
});

test('changing occasion or profile can change the highest ranked outfit', () => {
  const core = [outer, bottom, shoes];
  const commuteTop = garment('office', 'top', { style: ['通勤'], occasions: ['commute'] });
  const outdoorTop = garment('trail', 'top', { style: ['户外'], occasions: ['outdoor'], warmth: 3 });
  const catalog = [...core, commuteTop, outdoorTop];
  assert.equal(recommend({ catalog, limit: 1 })[0].items[1], commuteTop);
  assert.equal(recommend({ catalog, occasion: 'outdoor', profileId: 'ye', limit: 1 })[0].items[1], outdoorTop);

  const commute = garment('office', 'top', { style: ['通勤'] });
  const workwear = garment('workwear', 'top', { style: ['工装'] });
  const sharedCatalog = [...core, workwear, commute];
  assert.equal(recommend({ catalog: sharedCatalog, limit: 1 })[0].items[1], commute);
  assert.equal(recommend({ catalog: sharedCatalog, profileId: 'ye', limit: 1 })[0].items[1], workwear);
});

test('rank favors coherent colors and supports alternative palettes', () => {
  const red = garment('red', 'outer', { hex: '#d7191c' });
  const brightBlue = garment('a-blue', 'top', { hex: '#054bef' });
  const mutedRed = garment('z-red', 'top', { hex: '#a24543' });
  const results = recommend({ catalog: [red, brightBlue, mutedRed, bottom, shoes], anchorId: 'red' });
  assert.equal(results[0].items[1], mutedRed);
  assert.equal(results[1].items[1], brightBlue);
});

test('last recorded vote for an outfit changes its rank without violating constraints', () => {
  const alternate = garment('z-top', 'top');
  const catalog = [...basicCatalog, alternate];
  const [first, second] = recommend({ catalog });
  const secondLike = { outfitId: second.id, action: 'like', itemIds: second.items.map(item => item.id) };
  const [boosted] = recommend({ catalog, feedback: [secondLike], limit: 1 });
  assert.equal(boosted.id, second.id);
  assert.ok(boosted.reasons.some(reason => reason.includes('喜欢')));
  const [afterSwitch] = recommend({ catalog, feedback: [secondLike, secondLike, { ...secondLike, action: 'dislike' }] });
  assert.equal(afterSwitch.id, first.id);
  assert.deepEqual(recommend({ catalog, budget: 399, feedback: [secondLike] }), []);
});

test('top two equal-scoring outfits use different remaining pieces when possible', () => {
  const catalog = [
    outer,
    garment('top-a', 'top'), garment('top-b', 'top'),
    garment('bottom-a', 'bottom'), garment('bottom-b', 'bottom'),
    garment('shoes-a', 'shoes'), garment('shoes-b', 'shoes'),
  ];
  const results = recommend({ catalog, limit: 2 });
  const firstOtherPieces = new Set(results[0].items.slice(1).map(item => item.id));
  assert.ok(results[1].items.slice(1).every(item => !firstOtherPieces.has(item.id)));
  assert.deepEqual(recommend({ catalog: [...catalog].reverse(), limit: 2 }), results);
});

test('outfit identity is reorder-stable and delimiters inside item IDs do not collide', () => {
  assert.equal(outfitIdentity(basicCatalog), outfitIdentity([...basicCatalog].reverse()));
  assert.notEqual(
    outfitIdentity([garment('a:b', 'top'), garment('c', 'bottom'), shoes]),
    outfitIdentity([garment('a', 'top'), garment('b:c', 'bottom'), shoes]),
  );
  assert.equal(recommend()[0].id, outfitIdentity(basicCatalog));
});

test('the bundled catalog supports three distinct outfits for all default profiles and scenes', () => {
  for (const profile of profiles) {
    for (const occasion of occasions) {
      const results = recommendOutfits({
        catalog: demoCatalog, anchorId: profile.anchorId, profileId: profile.id,
        occasion: occasion.id, budget: 800,
      });
      assert.equal(new Set(results.map(result => result.id)).size, 3, `${profile.id}/${occasion.id}`);
      for (const result of results) {
        assert.ok(result.items.some(item => item.id === profile.anchorId));
        assert.ok(result.items.every(item => item.stock && [profile.audience, 'unisex'].includes(item.audience)));
        assert.ok(result.total <= 800);
      }
    }
  }
});
