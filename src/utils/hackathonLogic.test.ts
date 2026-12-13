import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCountdown,
  stepSpring2D,
  computeHeroScrollTransform,
  computeViewportMetrics,
  clampOrbitAngles,
  computeOrbitCameraPosition,
  filterMoments,
  splitOdometerDigits,
  getCountryTier,
  toggleHypeReaction,
  validateRegistrationInput,
  validateMomentInput,
  validateHypeInput,
  type HackMoment,
  type HypePost,
} from './hackathonLogic';

test('computeCountdown breaks down days, hours, minutes, seconds and clamps at 0', () => {
  const now = 1_700_000_000_000;
  const target = now + (2 * 86400 + 5 * 3600 + 14 * 60 + 9) * 1000;
  const parts = computeCountdown(target, now);
  assert.deepEqual(parts, {
    days: 2,
    hours: 5,
    minutes: 14,
    seconds: 9,
    expired: false,
  });

  const past = computeCountdown(now - 5000, now);
  assert.deepEqual(past, {
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    expired: true,
  });
});

test('stepSpring2D converges toward target without NaN or overshoot explosion', () => {
  let state = { x: 0, y: 0, vx: 0, vy: 0 };
  for (let i = 0; i < 200; i++) {
    state = stepSpring2D(state, 1, -0.5, 1 / 60, 16, 5.2);
  }
  assert.ok(Math.abs(state.x - 1) < 0.02, `expected x near 1, got ${state.x}`);
  assert.ok(Math.abs(state.y - -0.5) < 0.02, `expected y near -0.5, got ${state.y}`);
});

test('computeHeroScrollTransform matches headline tilt and depth push formulas', () => {
  const atTop = computeHeroScrollTransform(0, 900);
  assert.equal(atTop.hp, 0);
  assert.equal(atTop.rotY, 0);
  assert.equal(atTop.rotX, 0);
  assert.equal(atTop.zOffset, 0);

  const atHalf = computeHeroScrollTransform(450, 900);
  assert.equal(atHalf.hp, 0.5);
  assert.ok(Math.abs(atHalf.rotY - 0.45) < 1e-6);
  assert.ok(Math.abs(atHalf.rotX - -0.35) < 1e-6);
  assert.ok(Math.abs(atHalf.zOffset - -4.5) < 1e-6);
});

test('computeViewportMetrics guards zero, negative, and NaN viewport dimensions against NaN PlaneGeometry', () => {
  const edgeCases: [number, number][] = [
    [0, 0],
    [0, 900],
    [1440, 0],
    [-100, -200],
    [Number.NaN, Number.NaN],
    [Number.POSITIVE_INFINITY, 0],
  ];

  for (const [w, h] of edgeCases) {
    const m = computeViewportMetrics(w, h, 45, 14);
    assert.ok(Number.isFinite(m.width) && m.width > 0);
    assert.ok(Number.isFinite(m.height) && m.height > 0);
    assert.ok(Number.isFinite(m.aspect) && m.aspect > 0);
    assert.ok(Number.isFinite(m.ppu) && m.ppu > 0);
    assert.ok(Number.isFinite(m.visibleWidth) && m.visibleWidth > 0);
    assert.ok(Number.isFinite(m.visibleHeight) && m.visibleHeight > 0);
    assert.ok(Number.isFinite(m.headlinePlaneW) && m.headlinePlaneW >= 4.4 && m.headlinePlaneW <= 14.4);
    assert.ok(Number.isFinite(m.headlinePlaneH) && m.headlinePlaneH > 0);
  }

  const desktop = computeViewportMetrics(1440, 900, 45, 14);
  assert.equal(desktop.width, 1440);
  assert.equal(desktop.height, 900);
  assert.ok(Math.abs(desktop.aspect - 1.6) < 1e-6);
  assert.ok(desktop.headlinePlaneW <= 14.4 && desktop.headlinePlaneW >= 12);

  const mobile = computeViewportMetrics(390, 844, 45, 14);
  assert.equal(mobile.width, 390);
  assert.equal(mobile.height, 844);
  assert.ok(mobile.headlinePlaneW < desktop.headlinePlaneW);
  assert.ok(mobile.headlinePlaneW >= 4.4);
});

test('clampOrbitAngles and computeOrbitCameraPosition produce valid spherical orbit coordinates', () => {
  const clamped = clampOrbitAngles(5, -5);
  assert.equal(clamped.yaw, 1.15);
  assert.equal(clamped.pitch, -0.62);

  const nanSafe = clampOrbitAngles(Number.NaN, Number.POSITIVE_INFINITY);
  assert.equal(nanSafe.yaw, 0);
  assert.equal(nanSafe.pitch, 0);

  const center = computeOrbitCameraPosition(0, 0, 14, -2);
  assert.ok(Math.abs(center.x) < 1e-6);
  assert.ok(Math.abs(center.y - -2) < 1e-6);
  assert.ok(Math.abs(center.z - 14) < 1e-6);

  const angled = computeOrbitCameraPosition(0.7, 0.3, 14, 0);
  const dist = Math.hypot(angled.x, angled.y, angled.z);
  assert.ok(Math.abs(dist - 14) < 1e-6, `expected orbit radius 14, got ${dist}`);
  assert.ok(angled.x > 0 && angled.y > 0 && angled.z > 0);
});

test('filterMoments filters by category, team mode, and search query', () => {
  const sample: HackMoment[] = [
    {
      id: '1',
      image: '/a.jpg',
      caption: 'Whiteboard architecture session',
      author: 'Maya',
      handle: '@maya',
      countryCode: 'US',
      countryName: 'United States',
      category: 'Building',
      mode: 'Teams',
      tiltDeg: -1,
      tapeTone: 'butter',
      timestamp: '1h ago',
    },
    {
      id: '2',
      image: '/b.jpg',
      caption: 'Solo coffee setup in Tokyo',
      author: 'Kenji',
      handle: '@kenji',
      countryCode: 'JP',
      countryName: 'Japan',
      category: 'Setup',
      mode: 'Solo',
      tiltDeg: 2,
      tapeTone: 'mist',
      timestamp: '2h ago',
    },
  ];

  assert.equal(filterMoments(sample, { category: 'All', mode: 'Everyone', query: '' }).length, 2);
  assert.equal(filterMoments(sample, { category: 'Setup', mode: 'Everyone', query: '' }).length, 1);
  assert.equal(filterMoments(sample, { category: 'All', mode: 'Teams', query: '' }).length, 1);
  assert.equal(filterMoments(sample, { category: 'All', mode: 'Everyone', query: 'tokyo' })[0].id, '2');
});

test('splitOdometerDigits pads and splits counts accurately', () => {
  assert.deepEqual(splitOdometerDigits(348, 4), [0, 3, 4, 8]);
  assert.deepEqual(splitOdometerDigits(1204, 4), [1, 2, 0, 4]);
  assert.deepEqual(splitOdometerDigits(-5, 3), [0, 0, 0]);
});

test('getCountryTier maps counts into 0..5 green tiers', () => {
  assert.equal(getCountryTier(0, 462), 0);
  assert.equal(getCountryTier(10, 462), 1);
  assert.equal(getCountryTier(30, 462), 2);
  assert.equal(getCountryTier(70, 462), 3);
  assert.equal(getCountryTier(180, 462), 4);
  assert.equal(getCountryTier(462, 462), 5);
});

test('toggleHypeReaction increments and decrements safely without going negative', () => {
  const post: HypePost = {
    id: 'h1',
    author: 'Alex',
    country: 'CA',
    message: 'Let us ship!',
    fire: 0,
    heart: 5,
    barTone: 'mist',
    createdAt: 'now',
  };
  const inc = toggleHypeReaction(post, 'fire', false);
  assert.equal(inc.fire, 1);
  const dec = toggleHypeReaction(post, 'fire', true);
  assert.equal(dec.fire, 0);
});

test('form validators reject invalid inputs and accept valid submissions', () => {
  assert.ok(validateRegistrationInput({ name: 'A', email: 'bad', country: '', track: '' }));
  assert.equal(
    validateRegistrationInput({
      name: 'Maya Lin',
      email: 'maya@example.com',
      country: 'United States',
      track: 'Tools for Thinking & Making',
    }),
    null,
  );

  assert.ok(validateMomentInput({ image: '', caption: 'Hi', author: 'M', okToShare: false }));
  assert.equal(
    validateMomentInput({
      image: 'data:image/png;base64,abc',
      caption: 'Shipped our demo!',
      author: 'Maya',
      okToShare: true,
    }),
    null,
  );

  assert.ok(validateHypeInput({ author: '', country: '', message: 'hey' }));
  assert.equal(
    validateHypeInput({
      author: 'Team Moss',
      country: 'Berlin, DE',
      message: 'We just deployed our first playable build!',
    }),
    null,
  );
});
