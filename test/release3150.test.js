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
