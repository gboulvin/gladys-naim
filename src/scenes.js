// -----------------------------------------------------------------------------
// Scene actions (SDK v0.14+, Gladys 5.1+): operations a scene author places in
// a scene. Each one is declared in the manifest `scene_actions` field and
// handled here, keyed by that same `key`; index.js registers every entry with
// `gladys.onSceneAction(key, ...)`.
//
// Fields arrive RESOLVED (variables substituted, defaults applied, validated by
// the core). Throwing fails THIS action only. Never fire a scene event as a
// consequence of an action received here, a scene could loop through us: the
// refresh that follows a command may fire `track_changed` for a real change of
// the streamer, which is the streamer's event, not the action's.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { streamer } from './devices/streamer.js';
import { POWER } from './naim.js';

const logger = createLogger({ name: 'scenes' });

const PLAYER_COMMANDS = ['play', 'pause', 'stop', 'next', 'prev'];

export const SCENE_ACTIONS = {
  async set_volume(gladys, { fields, config, client }) {
    const volume = Math.min(100, Math.max(0, Math.round(Number(fields.volume))));
    if (!Number.isFinite(volume)) throw new Error('Invalid volume');
    logger.info(`Scene action set_volume <- ${volume}`);
    await streamer.control(gladys, { config, client }, (c) => c.setVolume(volume));
    return { volume };
  },

  async player_command(gladys, { fields, config, client }) {
    if (!PLAYER_COMMANDS.includes(fields.command)) {
      throw new Error(`Unknown command "${fields.command}"`);
    }
    logger.info(`Scene action player_command <- ${fields.command}`);
    await streamer.control(gladys, { config, client }, (c) => c.sendCommand(fields.command));
    return { sent: true };
  },

  async set_power(gladys, { fields, config, client }) {
    const power = fields.state === POWER.ON ? POWER.ON : POWER.STANDBY;
    logger.info(`Scene action set_power <- ${power}`);
    await streamer.control(gladys, { config, client }, (c) => c.setPower(power));
    return { state: power };
  },
};
