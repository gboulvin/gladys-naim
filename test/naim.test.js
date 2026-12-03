import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NaimClient,
  isValidHost,
  parseLevels,
  parseNowPlaying,
  parsePower,
  readStreamer,
} from '../src/naim.js';
import { fakeClient } from './helpers.js';

const answer =
  (body, status = 200) =>
  async () =>
    new Response(JSON.stringify(body), { status });

test('parsePower reads the loosely typed answers', () => {
  assert.equal(parsePower({ system: 'on' }), 'on');
  assert.equal(parsePower({ state: 'lona' }), 'standby');
  assert.equal(parsePower({}), 'standby');
});

test('parseLevels coerces strings and clamps the volume', () => {
  assert.deepEqual(parseLevels({ volume: '42', mute: '1' }), { volume: 42, mute: true });
  assert.deepEqual(parseLevels({ volume: '250', mute: '0' }), { volume: 100, mute: false });
  assert.deepEqual(parseLevels({}), { volume: 0, mute: false });
});

test('parseNowPlaying maps the transport state and keeps http artwork only', () => {
  const playing = parseNowPlaying({
    transportState: 'playing',
    title: 'T',
    artistName: 'A',
    albumName: 'B',
    artwork: 'http://192.168.1.50/art.jpg',
  });
  assert.deepEqual(playing, {
    playback_state: 1,
    title: 'T',
    artist: 'A',
    album: 'B',
    artwork_url: 'http://192.168.1.50/art.jpg',
  });
  assert.equal(parseNowPlaying({ transportState: 'paused' }).playback_state, 0);
  assert.equal(parseNowPlaying({}).playback_state, 2);
  assert.equal(parseNowPlaying({ artwork: 'javascript:alert(1)' }).artwork_url, null);
});

test('isValidHost refuses anything but a host name or an address', () => {
  assert.ok(isValidHost('192.168.1.50'));
  assert.ok(isValidHost('naim-uniti.local'));
  for (const bad of ['', 'a/b', 'host:80', 'a b', 'evil.com/@x', undefined]) {
    assert.equal(isValidHost(bad), false, String(bad));
  }
});

test('the client builds the local URLs and sends the commands', async () => {
  const requests = [];
  const client = new NaimClient({ host: '192.168.1.50', port: 15081 }, async (url, init) => {
    requests.push([init.method, `${url.pathname}${url.search}`]);
    return new Response('{}');
  });
  await client.setVolume(55.4);
  await client.setMute(true);
  await client.setPower('standby');
  await client.sendCommand('next');
  assert.deepEqual(requests, [
    ['PUT', '/levels/room?volume=55'],
    ['PUT', '/levels/room?mute=1'],
    ['PUT', '/power?system=lona'],
    ['PUT', '/nowplaying?cmd=next'],
  ]);
  await assert.rejects(client.sendCommand('rm -rf'), /unknown player command/);
});

test('the client refuses a missing address and surfaces HTTP errors', async () => {
  assert.throws(() => new NaimClient({ host: '', port: 15081 }), /no valid streamer address/);
  const client = new NaimClient({ host: 'naim.local', port: 15081 }, answer({}, 500));
  await assert.rejects(client.getPower(), /HTTP 500/);
});

test('readStreamer skips the levels and the track of a streamer in standby', async () => {
  const state = await readStreamer(fakeClient({ power: 'standby' }));
  assert.equal(state.power, 'standby');
  assert.equal(state.volume, undefined);
  assert.equal(state.nowPlaying.title, '');
});
