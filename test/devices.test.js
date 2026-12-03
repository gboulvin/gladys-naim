import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  createPoller,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import {
  POWER_CHANGED_TRIGGER,
  TRACK_CHANGED_TRIGGER,
  resetStreamerMemory,
  streamer,
} from '../src/devices/streamer.js';
import { normalizeConfig } from '../src/config.js';
import { fakeClient } from './helpers.js';

const config = normalizeConfig({ host: '192.168.1.50' });

beforeEach(() => resetStreamerMemory());

const featureOf = (gladys, key) => ({
  external_id: gladys.externalIds('streamer', '192.168.1.50').feature(key),
});

test('Gladys accepts the discovery payload', async () => {
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  assert.equal(gladys.fake.discoveredDevices.length, DEVICE_BLUEPRINTS.length);
});

test('every feature carries the columns Gladys needs to create it', () => {
  const gladys = createFakeGladys();
  for (const device of buildDiscoveredDevices(gladys, config)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(feature.name, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('the device is polled once a minute and found again from its external_id', () => {
  const gladys = createFakeGladys();
  const device = streamer.buildDevice(gladys, config);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(findBlueprintByDevice(gladys, device, config), streamer);
});

test('the external id follows the streamer address, never a label', () => {
  const gladys = createFakeGladys();
  assert.match(streamer.deviceExternalId(gladys, config), /:streamer:192\.168\.1\.50$/);
});

test('the poll publishes the power, the now playing and the levels', async () => {
  const gladys = createFakeGladys();
  await streamer.onPoll(gladys, config, fakeClient());
  const published = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id, s.text ?? s.state]),
  );
  const ids = gladys.externalIds('streamer', '192.168.1.50');
  assert.equal(published[ids.feature('power')], 1);
  assert.equal(published[ids.feature('title')], 'Song A');
  assert.equal(published[ids.feature('volume')], 30);
});

test('no trigger fires at the first read, then one per new track', async () => {
  const gladys = createFakeGladys();
  const client = fakeClient();
  await streamer.refresh(gladys, { config, client });
  assert.equal(gladys.fake.sceneEvents.length, 0);

  await streamer.refresh(gladys, { config, client });
  assert.equal(gladys.fake.sceneEvents.length, 0, 'same track: no event');

  client.state.nowPlaying = { ...client.state.nowPlaying, title: 'Song B' };
  await streamer.refresh(gladys, { config, client });
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [{ key, data }] = gladys.fake.sceneEvents;
  assert.equal(key, TRACK_CHANGED_TRIGGER);
  assert.deepEqual(data, {
    device: streamer.deviceExternalId(gladys, config),
    title: 'Song B',
    artist: 'Artist A',
    album: 'Album A',
  });
});

test('power_changed fires when the streamer goes to standby, not the track trigger', async () => {
  const gladys = createFakeGladys();
  const client = fakeClient();
  await streamer.refresh(gladys, { config, client });
  client.state.power = 'standby';
  await streamer.refresh(gladys, { config, client });
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => [e.key, e.data.state]),
    [[POWER_CHANGED_TRIGGER, 'standby']],
  );
});

test('onSetValue routes each feature to its command and publishes the confirmed state', async () => {
  const gladys = createFakeGladys();
  const client = fakeClient();
  const run = (key, value) =>
    streamer.onSetValue(gladys, { feature: featureOf(gladys, key), value, config, client });
  await run('volume', 45);
  await run('mute', 1);
  await run('power', 0);
  await run('playback_state', 0);
  await run('playback_state', 1);
  await run('playback_state', 2);
  await run('next', 1);
  await run('previous', 1);
  assert.deepEqual(client.calls, [
    ['setVolume', 45],
    ['setMute', true],
    ['setPower', 'standby'],
    ['sendCommand', 'pause'],
    ['sendCommand', 'play'],
    ['sendCommand', 'stop'],
    ['sendCommand', 'next'],
    ['sendCommand', 'prev'],
  ]);
});

test('onSetValue rejects an unsupported value or feature', async () => {
  const gladys = createFakeGladys();
  const client = fakeClient();
  await assert.rejects(
    streamer.onSetValue(gladys, {
      feature: featureOf(gladys, 'playback_state'),
      value: 3,
      config,
      client,
    }),
    /Unsupported playback state/,
  );
  await assert.rejects(
    streamer.onSetValue(gladys, { feature: featureOf(gladys, 'title'), value: 1, config, client }),
    /No command/,
  );
});

test('the test_connection action reports the streamer state or a missing address', async () => {
  const gladys = createFakeGladys();
  const on = await streamer.actions.test_connection(gladys, { config, client: fakeClient() });
  assert.match(on.en, /on/);
  const off = await streamer.actions.test_connection(gladys, {
    config,
    client: fakeClient({ power: 'standby' }),
  });
  assert.match(off.en, /standby/);
  const none = await streamer.actions.test_connection(gladys, { config: normalizeConfig() });
  assert.match(none.en, /Fill in/);
});

test('the poller applies the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const gladys = createFakeGladys();
  const polls = [];
  const original = streamer.onPoll;
  streamer.onPoll = async () => polls.push(Date.now());
  try {
    const poll = createPoller();
    const device = { external_id: streamer.deviceExternalId(gladys, config) };
    const slow = { ...config, poll_frequency: 300 };
    assert.equal(await poll(gladys, device, slow), true);
    t.mock.timers.tick(60_000);
    assert.equal(await poll(gladys, device, slow), false, 'not due yet');
    t.mock.timers.tick(240_000);
    assert.equal(await poll(gladys, device, slow), true);
    assert.equal(await poll(gladys, { external_id: 'ext:other' }, slow), false);
  } finally {
    streamer.onPoll = original;
  }
});
