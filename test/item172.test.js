// Item 172: histories name who did it from the person entities, read by their keys, so a state without entity_id can't break them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {userPeople} from '../src/core/family.js';

test('users to their person’s name, skipping states without one and odd states', () => {
  const states = {
    'person.sam': {entity_id: 'person.sam', attributes: {user_id: 'u1', friendly_name: 'Sam'}},
    'person.mia': {attributes: {user_id: 'u2'}},             // no entity_id: named by its key
    'person.leo': {attributes: {}},                          // no login
    'light.lamp': {attributes: {user_id: 'u3'}},
    'sensor.broken': null,
  };
  assert.deepEqual(userPeople(states), {u1: 'Sam', u2: 'person.mia'});
  assert.deepEqual(userPeople(undefined), {});
});
