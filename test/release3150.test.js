// 3.15.0: items 184 to 194 from the owner's notes of 2026-12-28.
import test from 'node:test';
import assert from 'node:assert/strict';
import {guessIcon} from '../src/ui/icons.js';

test('187: a player called a clock is a speaker, not a lock; a TV is a TV', () => {
  assert.equal(guessIcon({kind: 'media', name: 'Bedroom Clock', id: 'media_player.bedroom_clock'}), 'speaker');
  assert.equal(guessIcon({kind: 'media', name: 'Family Room TV', id: 'media_player.family_tv'}), 'tv');
  assert.equal(guessIcon({kind: 'media', name: 'Good Night Speaker', id: 'media_player.x'}), 'speaker', 'never a moon');
});

test('187: every camera has the camera icon, whatever it is called', () => {
  for (const [name, id] of [['Front Door', 'camera.front_door'], ['Garage', 'camera.garage'], ['Backyard', 'camera.backyard']]) {
    assert.equal(guessIcon({kind: 'camera', name, id}), 'camera', name);
    assert.equal(guessIcon({id}), 'camera', `${name} by its id alone`);
  }
});

test('187: a lock still guesses as a lock, a clock does not', () => {
  assert.equal(guessIcon({kind: 'action', domain: 'script', name: 'Front Lock', id: 'script.front_lock'}), 'lock');
  assert.equal(guessIcon({kind: 'action', domain: 'script', name: 'Lock up', id: 'script.lock_up'}), 'lock');
  assert.notEqual(guessIcon({kind: 'action', domain: 'script', name: 'Alarm clock', id: 'script.alarm_clock'}), 'lock');
  assert.equal(guessIcon({kind: 'action', domain: 'script', name: 'Open door', id: 'script.open'}), 'lock');
});

test('188: a Cielo-style "Gym HVAC" in the Gym keeps its full name; zone placeholders still take the room', async () => {
  const {buildModel} = await import('../src/core/model.js');
  const t = name => ({state: 'cool', attributes: {friendly_name: name, current_temperature: 22, temperature: 21, hvac_modes: ['cool', 'off']}});
  const ha = {states: {'climate.gym_hvac': t('Gym HVAC'), 'climate.z': t('Den NativeZone'), 'climate.lr': t('Living Room Thermostat')},
    areas: [{area_id: 'gym', name: 'Gym'}, {area_id: 'den', name: 'Den'}, {area_id: 'living', name: 'Living Room'}],
    entities: [{entity_id: 'climate.gym_hvac', area_id: 'gym'}, {entity_id: 'climate.z', area_id: 'den'}, {entity_id: 'climate.lr', area_id: 'living'}], devices: []};
  const m = buildModel(ha, {names: {}});
  assert.equal(m.entities['climate.gym_hvac'].name, 'Gym HVAC');
  assert.equal(m.entities['climate.z'].name, 'Den Thermostat');
  assert.equal(m.entities['climate.lr'].name, 'Living Room Thermostat');
});

test('190: with the keyboard open, popups move above it (phone: on top of it; elsewhere: centered in what is left)', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../src/ui/phone-styles.js', import.meta.url), 'utf8');
  assert.match(src, /\[data-layout=phone\]\[data-kb\] #sheet-root \.sheet\{bottom:var\(--kb,0px\)/);
  const css = (await import('node:fs')).readFileSync(new URL('../src/ui/styles.js', import.meta.url), 'utf8');
  assert.match(css, /\[data-kb\]:not\(\[data-layout=phone\]\) #sheet-root \.sheet\{top:calc\(\(100% - var\(--kb,0px\)\) \/ 2\)/);
  const idx = (await import('node:fs')).readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
  assert.match(idx, /pg\.style\.setProperty\('--kb', `\$\{kbH\}px`\)/, 'set from the height the keyboard takes, only while it is open');
});
