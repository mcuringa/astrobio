import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ShipSystems, initialSystems } from './ship-status.js';

test('ship systems initialize in mission order and retain individual puzzle updates', () => {
  const ship = new ShipSystems();
  assert.deepEqual(ship.snapshot(), initialSystems);
  assert.equal(Object.keys(ship.snapshot()).at(-1), 'propulsion');
  ship.update({ life_support: 'NOMINAL' });
  assert.deepEqual(ship.snapshot(), { ...initialSystems, life_support: 'NOMINAL' });
  const copy = ship.snapshot();
  copy.propulsion = 'NOMINAL';
  assert.equal(ship.snapshot().propulsion, 'STANDBY');
});

test('invalid or permanently damaged system updates are rejected atomically', () => {
  const ship = new ShipSystems();
  for (const patch of [null, [], {}, { unknown: 'NOMINAL' }, { oxygen_level: 'INVALID' },
    { communications: 'NOMINAL' }, { life_support: 'NOMINAL', autopilot: 'NOMINAL' }]) {
    assert.throws(() => ship.update(patch));
    assert.deepEqual(ship.snapshot(), initialSystems);
  }
});

test('life support goes online for the target mix and degrades when it leaves tolerance', () => {
  const ship = new ShipSystems();
  assert.equal(ship.applyAir({ oxygen: 21, nitrogen: 78, argon: 1 }), 'Life support optimal.');
  assert.equal(ship.snapshot().life_support, 'ONLINE');
  assert.equal(ship.applyAir({ oxygen: 20, nitrogen: 79, argon: 2 }), null);
  assert.equal(ship.snapshot().life_support, 'ONLINE');
  assert.equal(ship.applyAir({ oxygen: 22, nitrogen: 77, argon: 1.5 }), null);
  assert.equal(ship.applyAir({ oxygen: 21, nitrogen: 78, argon: 3 }), 'Life support degraded.');
  assert.equal(ship.snapshot().life_support, 'DEGRADED');
  assert.equal(ship.applyAir({ oxygen: 19, nitrogen: 78, argon: 1 }), null);
  assert.equal(ship.applyAir({ oxygen: 21, nitrogen: 78, argon: 2 }), 'Life support optimal.');
  assert.equal(ship.snapshot().communications, 'DAMAGED');
  assert.equal(ship.snapshot().autopilot, 'DAMAGED');
});

test('invalid air cannot change life support state', () => {
  const ship = new ShipSystems();
  assert.throws(() => ship.applyAir({ oxygen: 21, nitrogen: 78 }));
  assert.deepEqual(ship.snapshot(), initialSystems);
});
