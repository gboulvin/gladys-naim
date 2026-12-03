import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { resetStreamerMemory } from '../src/devices/streamer.js';
import { NOW_PLAYING_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { fakeClient } from './helpers.js';

const gladys = createFakeGladys();
const config = normalizeConfig({ host: '192.168.1.50' });
const widget = WIDGETS[NOW_PLAYING_WIDGET];
const getContent = () =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config });

beforeEach(() => resetStreamerMemory());

test('the now_playing content is rendered exactly as sent', async () => {
  assert.deepEqual(validateWidgetContent(await getContent()), []);
});

test('the live tiles reference features the integration publishes', async () => {
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = (await getContent()).components.filter((c) => c.device_feature);
  assert.ok(tiles.length > 0);
  for (const tile of tiles) assert.ok(featureIds.has(tile.device_feature), tile.device_feature);
});

test('every button is handled and answers a short multi-language toast', async () => {
  const buttons = (await getContent()).components.filter((c) => c.type === 'button');
  assert.ok(buttons.length > 0);
  for (const { action } of buttons) {
    const client = fakeClient();
    const message = await widget.action(gladys, { actionKey: action.key, config, client });
    assert.ok(message.en && message.fr && message.de && message.es);
    assert.ok(message.en.length <= 200);
  }
});

test('play/pause toggles from what the streamer reports', async () => {
  const client = fakeClient();
  await widget.action(gladys, { actionKey: 'play_pause', config, client });
  assert.deepEqual(client.calls, [['sendCommand', 'pause']]);
  const idle = fakeClient({
    nowPlaying: { playback_state: 0, title: '', artist: '', album: '', artwork_url: null },
  });
  await widget.action(gladys, { actionKey: 'play_pause', config, client: idle });
  assert.deepEqual(idle.calls, [['sendCommand', 'play']]);
});

test('the power button toggles the streamer', async () => {
  const client = fakeClient();
  await widget.action(gladys, { actionKey: 'power', config, client });
  assert.deepEqual(client.calls, [['setPower', 'standby']]);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(gladys, { actionKey: 'unknown', config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
