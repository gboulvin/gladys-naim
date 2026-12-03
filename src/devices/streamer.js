// -----------------------------------------------------------------------------
// Device type: NAIM STREAMER, a music player of the `music` category.
//
// One streamer, reached on the home network (local only). Its state is READ by
// polling (Gladys polls once a minute at most) and after every command; what
// changed is published, and the scene triggers fire on the changes:
//   - `track_changed` when another track starts;
//   - `power_changed` when the streamer wakes up or goes to standby.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_POLL_FREQUENCIES,
  MUSIC_PLAYBACK_STATE,
} from '@gladysassistant/integration-sdk';
import { NaimClient, POWER, isValidHost, readStreamer } from '../naim.js';

const DEVICE_TYPE = 'streamer';
const logger = createLogger({ name: DEVICE_TYPE });

export const TRACK_CHANGED_TRIGGER = 'track_changed';
export const POWER_CHANGED_TRIGGER = 'power_changed';

// Feature keys. The music ones MUST equal the SDK music types: publishNowPlaying
// derives the external id `${device}:${type}` from them.
const FEATURE = { ...DEVICE_FEATURE_TYPES.MUSIC, POWER: 'power' };

/**
 * The platform id of the device: the streamer's address on the network. The
 * local API gives no serial number we can rely on, and the address is what the
 * user configured. Changing it creates a new device: give the streamer a fixed
 * address (DHCP reservation), as the documentation says.
 */
export function platformId(config) {
  return String(config.host || 'unconfigured')
    .toLowerCase()
    .replace(/[^a-z0-9.-]/g, '-');
}

// What the last read saw, to fire the triggers on a CHANGE only (a repeated
// frame is not an event: the core admits 300 events a minute).
let previous = { power: undefined, track: undefined };

/** Forget what the last read saw (tests, device re-creation). */
export function resetStreamerMemory() {
  previous = { power: undefined, track: undefined };
}

const createClient = (config) => new NaimClient(config);

const music = (name, type, extra = {}) => ({
  name,
  category: DEVICE_FEATURE_CATEGORIES.MUSIC,
  type,
  min: 0,
  max: 0,
  read_only: true,
  has_feedback: false,
  ...extra,
});

export const streamer = {
  key: DEVICE_TYPE,

  // Scene triggers this device fires (checked against the manifest by the tests).
  sceneTriggers: [TRACK_CHANGED_TRIGGER, POWER_CHANGED_TRIGGER],

  deviceExternalId(gladys, config = {}) {
    return gladys.externalIds(DEVICE_TYPE, platformId(config)).device;
  },

  buildDevice(gladys, config = {}) {
    const ids = gladys.externalIds(DEVICE_TYPE, platformId(config));
    const feature = (key, definition) => ({ ...definition, external_id: ids.feature(key) });
    const T = DEVICE_FEATURE_TYPES;
    return {
      name: 'Naim streamer',
      external_id: ids.device,
      // The poll frequency is read once, at creation: the user's own interval
      // is applied by the poller (createPoller in ./index.js).
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        feature(FEATURE.POWER, {
          name: 'Power',
          category: DEVICE_FEATURE_CATEGORIES.SWITCH,
          type: T.SWITCH.BINARY,
          min: 0,
          max: 1,
          read_only: false,
          has_feedback: true,
        }),
        feature(
          FEATURE.PLAYBACK_STATE,
          music('Playback', T.MUSIC.PLAYBACK_STATE, {
            max: MUSIC_PLAYBACK_STATE.BUFFERING,
            read_only: false,
            has_feedback: true,
          }),
        ),
        feature(FEATURE.TITLE, music('Title', T.MUSIC.TITLE)),
        feature(FEATURE.ARTIST, music('Artist', T.MUSIC.ARTIST)),
        feature(FEATURE.ALBUM, music('Album', T.MUSIC.ALBUM)),
        feature(FEATURE.ARTWORK, music('Artwork', T.MUSIC.ARTWORK)),
        feature(
          FEATURE.VOLUME,
          music('Volume', T.MUSIC.VOLUME, { max: 100, read_only: false, has_feedback: true }),
        ),
        feature(
          FEATURE.MUTE,
          music('Mute', T.MUSIC.MUTE, { max: 1, read_only: false, has_feedback: true }),
        ),
        feature(
          FEATURE.PREVIOUS,
          music('Previous', T.MUSIC.PREVIOUS, { max: 1, read_only: false }),
        ),
        feature(FEATURE.NEXT, music('Next', T.MUSIC.NEXT, { max: 1, read_only: false })),
      ],
    };
  },

  // Manifest action of the Configuration screen: check the connection.
  actions: {
    async test_connection(gladys, { config, client }) {
      if (!isValidHost(config.host)) {
        return {
          en: 'Fill in the streamer address first.',
          fr: "Renseignez d'abord l'adresse du streamer.",
          de: 'Geben Sie zuerst die Adresse des Streamers ein.',
          es: 'Indique primero la dirección del streamer.',
        };
      }
      const power = await (client ?? createClient(config)).getPower();
      return power === POWER.ON
        ? {
            en: 'Streamer reachable: it is on.',
            fr: 'Streamer joignable : il est allumé.',
            de: 'Streamer erreichbar: Er ist eingeschaltet.',
            es: 'Streamer accesible: está encendido.',
          }
        : {
            en: 'Streamer reachable: it is in standby.',
            fr: 'Streamer joignable : il est en veille.',
            de: 'Streamer erreichbar: Er befindet sich im Standby.',
            es: 'Streamer accesible: está en espera.',
          };
    },
  },

  /**
   * Read the streamer, publish what changed, fire the triggers. Shared by the
   * poll, the commands, the scene actions and the widget.
   */
  async refresh(gladys, { config, client }) {
    const ids = gladys.externalIds(DEVICE_TYPE, platformId(config));
    const state = await readStreamer(client ?? createClient(config));

    await gladys.publishState(ids.feature(FEATURE.POWER), state.power === POWER.ON ? 1 : 0);
    const nowPlaying = { ...state.nowPlaying };
    if (state.volume !== undefined) nowPlaying.volume = state.volume;
    if (state.mute !== undefined) nowPlaying.mute = state.mute ? 1 : 0;
    await gladys.publishNowPlaying(ids.device, nowPlaying);

    const track = state.nowPlaying.title
      ? `${state.nowPlaying.artist}\u0000${state.nowPlaying.title}`
      : '';
    const isFirstRead = previous.power === undefined;
    if (!isFirstRead && state.power !== previous.power) {
      await gladys.publishSceneEvent(POWER_CHANGED_TRIGGER, {
        device: ids.device,
        state: state.power,
      });
    }
    // A new track only: not at the first read (the integration just started),
    // not when the music stops (an empty title).
    if (!isFirstRead && track && track !== previous.track) {
      await gladys.publishSceneEvent(TRACK_CHANGED_TRIGGER, {
        device: ids.device,
        title: state.nowPlaying.title,
        artist: state.nowPlaying.artist,
        album: state.nowPlaying.album,
      });
    }
    previous = { power: state.power, track };
    return state;
  },

  async onPoll(gladys, config, client) {
    logger.debug('Polling the streamer...');
    await streamer.refresh(gladys, { config, client });
  },

  /** Run a command on the streamer, then publish its confirmed state. */
  async control(gladys, { config, client }, operation) {
    const naim = client ?? createClient(config);
    await operation(naim);
    // The streamer is the source of truth: publish what it reports, not what
    // was asked for.
    await streamer.refresh(gladys, { config, client: naim });
  },

  async onSetValue(gladys, { feature, value, config, client }) {
    const ids = gladys.externalIds(DEVICE_TYPE, platformId(config));
    const is = (key) => feature.external_id === ids.feature(key);
    logger.info(`Command received: ${feature.external_id} = ${value}`);
    let operation;
    if (is(FEATURE.POWER)) {
      operation = (c) => c.setPower(value === 1 ? POWER.ON : POWER.STANDBY);
    } else if (is(FEATURE.VOLUME)) {
      operation = (c) => c.setVolume(value);
    } else if (is(FEATURE.MUTE)) {
      operation = (c) => c.setMute(value === 1);
    } else if (is(FEATURE.PLAYBACK_STATE)) {
      const commands = {
        [MUSIC_PLAYBACK_STATE.PAUSED]: 'pause',
        [MUSIC_PLAYBACK_STATE.PLAYING]: 'play',
        [MUSIC_PLAYBACK_STATE.IDLE]: 'stop',
      };
      if (!commands[value]) throw new Error(`Unsupported playback state ${value}`);
      operation = (c) => c.sendCommand(commands[value]);
    } else if (is(FEATURE.PREVIOUS)) {
      operation = (c) => c.sendCommand('prev');
    } else if (is(FEATURE.NEXT)) {
      operation = (c) => c.sendCommand('next');
    } else {
      throw new Error(`No command for ${feature.external_id}`);
    }
    await streamer.control(gladys, { config, client }, operation);
  },
};
