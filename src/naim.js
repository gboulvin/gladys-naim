// -----------------------------------------------------------------------------
// Client of the local HTTP API of a Naim streamer (Uniti, Star, Atom, Nova,
// Mu-so, ND5 XS 2...). The streamer answers on port 15081 of the home network:
// no account, no cloud.
//
//   GET /power               -> power state        PUT /power?system=on|lona
//   GET /levels/room         -> volume and mute    PUT /levels/room?volume=N|mute=0|1
//   GET /nowplaying          -> what plays         PUT /nowplaying?cmd=play|pause|stop|next|prev
//   GET /inputs              -> list of the inputs
//   GET /system              -> identity of the streamer
//
// The streamer's firmware answers loosely typed JSON (numbers as strings...):
// the parsers below accept both and never throw on a missing key.
// -----------------------------------------------------------------------------

import { MUSIC_PLAYBACK_STATE } from '@gladysassistant/integration-sdk';

const REQUEST_TIMEOUT_MS = 5000;

export const POWER = { ON: 'on', STANDBY: 'standby' };
export const PLAYER_COMMANDS = ['play', 'pause', 'stop', 'next', 'prev'];

/** Validate the host, so a typo cannot build a URL pointing elsewhere. */
export function isValidHost(host) {
  return typeof host === 'string' && /^[a-zA-Z0-9]([a-zA-Z0-9.-]*[a-zA-Z0-9])?$/.test(host);
}

const asText = (value) => (typeof value === 'string' ? value : value == null ? '' : String(value));

/** `{ system: 'on' }` or `{ state: 'lona' }` -> 'on' | 'standby'. */
export function parsePower(json) {
  const raw = asText(json?.system ?? json?.state ?? json?.power).toLowerCase();
  return raw === 'on' || raw === 'true' || raw === '1' ? POWER.ON : POWER.STANDBY;
}

/** `{ volume: '30', mute: '0' }` -> `{ volume: 30, mute: false }`. */
export function parseLevels(json) {
  const volume = Number(json?.volume);
  const mute = asText(json?.mute).toLowerCase();
  return {
    volume: Number.isFinite(volume) ? Math.min(100, Math.max(0, Math.round(volume))) : 0,
    mute: mute === '1' || mute === 'true',
  };
}

/** What plays, mapped on the SDK's now-playing vocabulary. */
export function parseNowPlaying(json) {
  const transport = asText(json?.transportState ?? json?.state).toLowerCase();
  let playbackState = MUSIC_PLAYBACK_STATE.IDLE;
  if (transport === 'playing') playbackState = MUSIC_PLAYBACK_STATE.PLAYING;
  else if (transport === 'paused') playbackState = MUSIC_PLAYBACK_STATE.PAUSED;
  else if (transport === 'buffering' || transport === 'transitioning') {
    playbackState = MUSIC_PLAYBACK_STATE.BUFFERING;
  }
  const artwork = asText(json?.artwork ?? json?.artworkUrl);
  return {
    playback_state: playbackState,
    title: asText(json?.title ?? json?.trackName),
    artist: asText(json?.artistName ?? json?.artist),
    album: asText(json?.albumName ?? json?.album),
    artwork_url: /^https?:\/\//.test(artwork) ? artwork : null,
  };
}

export class NaimClient {
  /**
   * @param {{ host: string, port: number }} config
   * @param {typeof fetch} [fetchImpl] injectable, tests never touch the network
   */
  constructor({ host, port }, fetchImpl = fetch) {
    if (!isValidHost(host)) {
      throw new Error('Naim: no valid streamer address, fill it in the integration configuration.');
    }
    this.baseUrl = `http://${host}:${port}`;
    this.fetch = fetchImpl;
  }

  async request(path, { method = 'GET', query } = {}) {
    const url = new URL(path, this.baseUrl);
    for (const [key, value] of Object.entries(query ?? {})) {
      url.searchParams.set(key, String(value));
    }
    const response = await this.fetch(url, {
      method,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`Naim: ${method} ${path} answered HTTP ${response.status}`);
    }
    const text = await response.text();
    return text ? JSON.parse(text) : {};
  }

  async getSystem() {
    return this.request('/system');
  }

  async getPower() {
    return parsePower(await this.request('/power'));
  }

  async setPower(power) {
    await this.request('/power', {
      method: 'PUT',
      // `lona` is the streamer's low-power standby.
      query: { system: power === POWER.ON ? 'on' : 'lona' },
    });
  }

  async getLevels() {
    return parseLevels(await this.request('/levels/room'));
  }

  async setVolume(volume) {
    const level = Math.min(100, Math.max(0, Math.round(Number(volume))));
    await this.request('/levels/room', { method: 'PUT', query: { volume: level } });
  }

  async setMute(mute) {
    await this.request('/levels/room', { method: 'PUT', query: { mute: mute ? 1 : 0 } });
  }

  async getNowPlaying() {
    return parseNowPlaying(await this.request('/nowplaying'));
  }

  async sendCommand(command) {
    if (!PLAYER_COMMANDS.includes(command)) {
      throw new Error(`Naim: unknown player command "${command}"`);
    }
    await this.request('/nowplaying', { method: 'PUT', query: { cmd: command } });
  }
}

/** The streamer's current state, in one read. A sleeping streamer plays nothing. */
export async function readStreamer(client) {
  const power = await client.getPower();
  if (power !== POWER.ON) {
    return {
      power,
      // Unknown while asleep: the last published level stays.
      volume: undefined,
      mute: undefined,
      nowPlaying: { ...parseNowPlaying({}), artwork_url: null },
    };
  }
  const [levels, nowPlaying] = await Promise.all([client.getLevels(), client.getNowPlaying()]);
  return { power, ...levels, nowPlaying };
}
