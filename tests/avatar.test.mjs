import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeHiker, animateHiker, HIKER_ACTION_DURATION } from '../src/avatar.js';

test('Greeting and jump finish in a neutral pose without moving the ground footprint', () => {
  const avatar = makeHiker();
  avatar.position.set(4, 2, -3);
  const original = avatar.position.clone();
  const { body, arms, head } = avatar.userData;
  assert.equal(animateHiker(avatar, 0, 0, false, { type: 'wave', elapsed: 0.5 }), 0);
  assert.ok(arms[1].rotation.z > 1.5);
  const height = animateHiker(avatar, 0, 0, false, { type: 'jump', elapsed: 0.4 });
  assert.ok(height > 0.65 && height <= 0.72);
  assert.ok(avatar.position.equals(original));
  for (const type of ['wave', 'jump']) {
    assert.equal(animateHiker(avatar, 0, 0, false, { type, elapsed: HIKER_ACTION_DURATION[type] }), 0);
    assert.equal(body.position.y, 1.23);
    assert.equal(head.rotation.z, 0);
    assert.ok(arms.every(arm => arm.rotation.x === 0 && arm.rotation.z === 0));
  }
  // Interrupting with the existing walking cycle must also clear the greeting.
  animateHiker(avatar, 0, 0, false, { type: 'wave', elapsed: 0.5 });
  animateHiker(avatar, 0.1, 1);
  assert.ok(arms.every(arm => arm.rotation.z === 0));
  assert.notEqual(avatar.userData.legs[0].rotation.x, 0);
});

test('Reduced motion uses a static greeting for either action and never jumps', () => {
  const avatar = makeHiker();
  for (const type of ['wave', 'jump']) {
    for (const elapsed of [0.1, 0.3, 0.6]) {
      assert.equal(animateHiker(avatar, 0.5, 1, true, { type, elapsed }), 0);
      assert.equal(avatar.userData.arms[1].rotation.z, 2.25);
      assert.equal(avatar.userData.body.position.y, 1.23);
    }
  }
  animateHiker(avatar, 0, 0, true);
  assert.equal(avatar.userData.arms[1].rotation.z, 0);
});
