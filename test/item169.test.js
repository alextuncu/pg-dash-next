// Item 169: skip a Kiosk Satellite alarm's next ring, one alarm at a time, through the kiosk's alarm_list and alarm_skip actions.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ksAlarmKiosks, ksNodeName, ksAlarmFrom, ksAlarmsFrom, ksListMessage, ksSkipMessage, ksSkipped, ksCanSkip} from '../src/core/ksalarms.js';
import {alarmsSheet} from '../src/ui/alarms.js';

const NOW = Date.UTC(2026, 9, 5, 10, 0);
const raw = (id, time, extra = {}) => ({alarm_id: id, label: `Alarm ${id}`, time, days: ['mon', 'tue', 'wed', 'thu', 'fri'], enabled: true, next_ring: '2026-10-05T12:00:00.000Z', skipped_ring: null, ...extra});

test('kiosks are found by their two actions, this one first', () => {
  const services = {esphome: {ks_bedroom_tablet_alarm_list: {}, ks_bedroom_tablet_alarm_skip: {}, ks_kitchen_display_alarm_list: {}, ks_kitchen_display_alarm_skip: {},
    old_kiosk_alarm_list: {}, ks_kitchen_display_notification: {}}, light: {turn_on: {}}};
  assert.deepEqual(ksAlarmKiosks(services, 'Kitchen Display').map(k => [k.node, k.name, k.own]),
    [['ks_kitchen_display', 'Kitchen Display', true], ['ks_bedroom_tablet', 'Bedroom Tablet', false]]);
  assert.equal(ksAlarmKiosks(services, 'KS Bedroom Tablet')[0].node, 'ks_bedroom_tablet');
  assert.deepEqual(ksAlarmKiosks({}, 'x'), []);
  assert.deepEqual(ksAlarmKiosks(undefined), []);
  assert.equal(ksNodeName('ks_amazon_kftuwi'), 'Amazon Kftuwi');
});

test('an alarm from the kiosk’s answer, in the shape its docs give', () => {
  const a = ksAlarmFrom(raw('k3v9x2qa', '07:00', {skipped_ring: '2026-10-02T12:00:00.000Z'}));
  assert.deepEqual(a, {id: 'k3v9x2qa', label: 'Alarm k3v9x2qa', time: '07:00', days: [1, 2, 3, 4, 5], on: true, next: Date.UTC(2026, 9, 5, 12), skipped: Date.UTC(2026, 9, 2, 12)});
  assert.equal(ksAlarmFrom({...raw('a', '25:00')}), null);
  assert.equal(ksAlarmFrom({...raw('', '07:00')}), null);
  assert.equal(ksAlarmFrom(raw('b', '07:00', {next_ring: null})).next, null);
  // a call_service result and the bare response both read; sorted by time of day, so a skip doesn't move a row
  const list = ksAlarmsFrom({context: {}, response: {alarms: [raw('c', '06:45'), raw('d', '06:30'), {junk: 1}]}});
  assert.deepEqual(list.map(x => x.id), ['d', 'c']);
  assert.deepEqual(ksAlarmsFrom({alarms: [raw('e', '05:00')]}).map(x => x.id), ['e']);
  assert.deepEqual(ksAlarmsFrom(null), []);
});

test('the two websocket messages', () => {
  assert.deepEqual(ksListMessage('ks_bedroom_tablet'), {type: 'call_service', domain: 'esphome', service: 'ks_bedroom_tablet_alarm_list', service_data: {}, return_response: true});
  assert.deepEqual(ksSkipMessage('ks_bedroom_tablet', 'k3'), {type: 'call_service', domain: 'esphome', service: 'ks_bedroom_tablet_alarm_skip', service_data: {alarm_id: 'k3'}, return_response: true});
});

test('a skip counts only while it’s ahead; Skip only for an alarm that’s on with a ring', () => {
  const a = ksAlarmFrom(raw('a', '07:00', {skipped_ring: '2026-10-05T11:00:00.000Z'}));
  assert.equal(ksSkipped(a, NOW), true);
  assert.equal(ksSkipped(a, Date.UTC(2026, 9, 5, 11, 1)), false);
  assert.equal(ksCanSkip(a), true);
  assert.equal(ksCanSkip({...a, on: false}), false);
  assert.equal(ksCanSkip({...a, next: null}), false);
});

test('the Alarms popup lists each tablet’s alarms with Skip next, each on its own', () => {
  const by = {ks_bed: {alarms: ksAlarmsFrom({alarms: [raw('a1', '06:00'), raw('a2', '06:15', {skipped_ring: '2026-10-05T11:00:00.000Z', next_ring: '2026-10-06T11:15:00.000Z'}), raw('a3', '06:30'), raw('a4', '09:00', {enabled: false, next_ring: null, days: []})]})},
    ks_kit: {error: true, alarms: null}};
  const ctx = {alarms: [], states: {}, user: {is_admin: false}, now: NOW, use24: false,
    ksAlarms: {kiosks: [{node: 'ks_bed', name: 'Bed', own: true}, {node: 'ks_kit', name: 'Kitchen', own: false}], by, busy: 'ks_bed/a3'}};
  const html = alarmsSheet(ctx, {type: 'alarms'});
  assert.match(html, /Tablet alarms/);
  assert.match(html, /Bed · this tablet/);
  assert.match(html, /data-act="ks-skip" data-node="ks_bed" data-id="a1" >/);
  assert.doesNotMatch(html, /data-id="a2"/);                  // skipped: no second Skip
  assert.match(html, /Skipping today · next tomorrow/);
  assert.match(html, /data-id="a3" disabled>.*Skipping…/);    // the one being skipped
  assert.doesNotMatch(html, /data-id="a4"/);                  // off: nothing to skip
  assert.match(html, /Once · Off/);
  assert.match(html, /Couldn’t read this tablet’s alarms/);
  assert.match(html, /turn that alarm off and on in Kiosk Satellite/);
  assert.match(html, /On your tablets/);
  assert.doesNotMatch(html, /No alarms yet/);
  // no kiosk with the actions: nothing new shows
  assert.doesNotMatch(alarmsSheet({...ctx, ksAlarms: null}, {type: 'alarms'}), /Tablet alarms/);
});
