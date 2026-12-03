import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { resetStreamerMemory } from '../src/devices/streamer.js';
import { normalizeConfig } from '../src/config.js';
import { fakeClient } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ host: '192.168.1.50' });

beforeEach(() => resetStreamerMemory());

const declared = (key) => manifest.scene_actions.find((a) => a.key === key);

async function run(key, fields) {
  const gladys = createFakeGladys();
  const client = fakeClient();
  const outputs = await SCENE_ACTIONS[key](gladys, { fields, config, client });
  // The core drops outputs the manifest does not declare.
  for (const output of Object.keys(outputs)) {
    assert.ok(
      declared(key).outputs.some((o) => o.key === output),
      `output ${output}`,
    );
  }
  return { outputs, client };
}

test('set_volume sets the level and returns it', async () => {
  const { outputs, client } = await run('set_volume', { volume: 42 });
  assert.deepEqual(outputs, { volume: 42 });
  assert.deepEqual(client.calls, [['setVolume', 42]]);
});

test('set_volume clamps an out of range level', async () => {
  const { outputs } = await run('set_volume', { volume: 400 });
  assert.deepEqual(outputs, { volume: 100 });
});

test('player_command sends the command and refuses an unknown one', async () => {
  const { outputs, client } = await run('player_command', { command: 'pause' });
  assert.deepEqual(outputs, { sent: true });
  assert.deepEqual(client.calls, [['sendCommand', 'pause']]);
  await assert.rejects(run('player_command', { command: 'format' }), /Unknown command/);
});

test('set_power wakes the streamer or puts it in standby', async () => {
  assert.deepEqual((await run('set_power', { state: 'on' })).outputs, { state: 'on' });
  const off = await run('set_power', { state: 'standby' });
  assert.deepEqual(off.outputs, { state: 'standby' });
  assert.deepEqual(off.client.calls, [['setPower', 'standby']]);
});
