// -----------------------------------------------------------------------------
// Dashboard widgets (SDK v0.14+, Gladys 5.1+). The manifest `widgets` field
// declares the identity; at runtime the integration returns a DECLARATIVE
// content the core renders with its own theme. Each entry of WIDGETS is keyed
// by the widget `key` and exposes `get` and, for the buttons, `action`.
// -----------------------------------------------------------------------------

import { createLogger, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';
import { streamer } from './devices/streamer.js';
import { POWER } from './naim.js';

const logger = createLogger({ name: 'widgets' });

export const NOW_PLAYING_WIDGET = 'now_playing';

// Keys of the `button` actions of the content.
export const ACTIONS = {
  PREVIOUS: 'previous',
  PLAY_PAUSE: 'play_pause',
  NEXT: 'next',
  POWER: 'power',
};

export const WIDGETS = {
  [NOW_PLAYING_WIDGET]: {
    // The tiles are device-bound: LIVE, they follow the published states.
    // Only the buttons are static, so the content never needs a refresh.
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${NOW_PLAYING_WIDGET}`);
      const device = streamer.buildDevice(gladys, config);
      const featureId = (type) => device.features.find((f) => f.type === type).external_id;
      const M = DEVICE_FEATURE_TYPES.MUSIC;
      return {
        ttl_seconds: 3600,
        components: [
          {
            type: 'value',
            label: { en: 'Title', fr: 'Titre', de: 'Titel', es: 'Título' },
            device_feature: featureId(M.TITLE),
          },
          {
            type: 'value',
            label: { en: 'Artist', fr: 'Artiste', de: 'Künstler', es: 'Artista' },
            device_feature: featureId(M.ARTIST),
          },
          {
            type: 'value',
            label: { en: 'Volume', fr: 'Volume', de: 'Lautstärke', es: 'Volumen' },
            icon: 'volume-2',
            device_feature: featureId(M.VOLUME),
          },
          {
            type: 'button',
            label: { en: 'Previous', fr: 'Précédent', de: 'Zurück', es: 'Anterior' },
            icon: 'skip-back',
            style: 'secondary',
            action: { key: ACTIONS.PREVIOUS },
          },
          {
            type: 'button',
            label: {
              en: 'Play / Pause',
              fr: 'Lecture / Pause',
              de: 'Wiedergabe / Pause',
              es: 'Reproducir / Pausa',
            },
            icon: 'play',
            style: 'primary',
            action: { key: ACTIONS.PLAY_PAUSE },
          },
          {
            type: 'button',
            label: { en: 'Next', fr: 'Suivant', de: 'Weiter', es: 'Siguiente' },
            icon: 'skip-forward',
            style: 'secondary',
            action: { key: ACTIONS.NEXT },
          },
          {
            type: 'button',
            label: {
              en: 'On / Standby',
              fr: 'Marche / Veille',
              de: 'Ein / Standby',
              es: 'Encender / Espera',
            },
            icon: 'power',
            style: 'secondary',
            action: { key: ACTIONS.POWER },
          },
        ],
      };
    },

    // Resolve a short toast (≤ 200 characters). Throwing acks the action as
    // failed: the message reaches the user.
    async action(gladys, { actionKey, config, client }) {
      logger.info(`onWidgetAction <- ${NOW_PLAYING_WIDGET}.${actionKey}`);
      const context = { config, client };
      let message;
      if (actionKey === ACTIONS.PREVIOUS || actionKey === ACTIONS.NEXT) {
        const command = actionKey === ACTIONS.NEXT ? 'next' : 'prev';
        await streamer.control(gladys, context, (c) => c.sendCommand(command));
        message = { en: 'Done.', fr: 'Fait.', de: 'Erledigt.', es: 'Hecho.' };
      } else if (actionKey === ACTIONS.PLAY_PAUSE) {
        // Toggle on what the streamer REPORTS now, not on a cached state.
        const { nowPlaying } = await streamer.refresh(gladys, context);
        const playing = nowPlaying.playback_state === 1;
        await streamer.control(gladys, context, (c) => c.sendCommand(playing ? 'pause' : 'play'));
        message = playing
          ? { en: 'Paused.', fr: 'Mis en pause.', de: 'Pausiert.', es: 'En pausa.' }
          : { en: 'Playing.', fr: 'Lecture.', de: 'Wiedergabe.', es: 'Reproduciendo.' };
      } else if (actionKey === ACTIONS.POWER) {
        const { power } = await streamer.refresh(gladys, context);
        const target = power === POWER.ON ? POWER.STANDBY : POWER.ON;
        await streamer.control(gladys, context, (c) => c.setPower(target));
        message =
          target === POWER.ON
            ? {
                en: 'Streamer on.',
                fr: 'Streamer allumé.',
                de: 'Streamer ein.',
                es: 'Streamer encendido.',
              }
            : {
                en: 'Streamer in standby.',
                fr: 'Streamer en veille.',
                de: 'Streamer im Standby.',
                es: 'Streamer en espera.',
              };
      } else {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      return message;
    },
  },
};

/** Ask the core to re-pull every widget now (after a config change). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
