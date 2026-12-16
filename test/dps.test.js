'use strict';

const assert = require('assert');
const { DP, fromRaw, toRaw, outputStateFromDps } = require('../lib/dps');

// Scaling: raw tenths <-> real degrees
assert.strictEqual(fromRaw(251), 25.1, 'fromRaw(251) should be 25.1');
assert.strictEqual(fromRaw(0), 0, 'fromRaw(0) should be 0');
assert.strictEqual(fromRaw(-55), -5.5, 'fromRaw handles negatives');
assert.strictEqual(fromRaw(null), null, 'fromRaw(null) stays null');
assert.strictEqual(fromRaw(undefined), null, 'fromRaw(undefined) stays null');

assert.strictEqual(toRaw(24), 240, 'toRaw(24) should be 240');
assert.strictEqual(toRaw(25.1), 251, 'toRaw(25.1) should be 251');
assert.strictEqual(toRaw(-5.5), -55, 'toRaw handles negatives');
assert.strictEqual(toRaw(25.14), 251, 'toRaw rounds to one decimal');

// Round-trip
for (const v of [-50, -12.3, 0, 0.1, 25.1, 99.9]) {
  assert.strictEqual(fromRaw(toRaw(v)), v, `round-trip for ${v}`);
}

// Output state from relay DP (115)
assert.strictEqual(outputStateFromDps({ [DP.RELAY_STATE]: 1 }), 'cooling');
assert.strictEqual(outputStateFromDps({ [DP.RELAY_STATE]: 2 }), 'idle');
assert.strictEqual(outputStateFromDps({ [DP.RELAY_STATE]: 3 }), 'heating');
assert.strictEqual(outputStateFromDps({ [DP.RELAY_STATE]: 99 }), 'idle', 'unknown relay value -> idle');

// Output state falls back to heating/cooling booleans when 115 is absent
assert.strictEqual(outputStateFromDps({ [DP.HEATING_OUTPUT]: true }), 'heating');
assert.strictEqual(outputStateFromDps({ [DP.COOLING_OUTPUT]: true }), 'cooling');
assert.strictEqual(outputStateFromDps({ [DP.HEATING_OUTPUT]: false, [DP.COOLING_OUTPUT]: false }), 'idle');

// Relay DP takes precedence over the booleans
assert.strictEqual(
  outputStateFromDps({ [DP.RELAY_STATE]: 3, [DP.COOLING_OUTPUT]: true }),
  'heating',
  'relay state wins over booleans',
);

// No relevant dps -> null (nothing to update)
assert.strictEqual(outputStateFromDps({ 999: 1 }), null);

console.log('All dps.js tests passed.');
