// -----------------------------------------------------------------------------
// Entry point of the Naim integration.
//
// This file only wires the SDK to the device catalog (src/devices/), the scene
// actions and the widgets: it holds no streamer logic. Handlers are registered
// BEFORE connect(). The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN
// and GLADYS_INTEGRATION_SELECTOR from the environment by itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  createPoller,
  findBlueprintByDevice,
} from './src/devices/index.js';
import { streamer } from './src/devices/streamer.js';
import { isValidHost } from './src/naim.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
});

// --- Command: the user acts on a controllable feature ------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  const blueprint = findBlueprintByDevice(gladys, device, config);
  if (!blueprint || typeof blueprint.onSetValue !== 'function') {
    // Throw: the SDK sends a success:false acknowledgement to Gladys.
    throw new Error(`No command handler for ${device.external_id}`);
  }
  await blueprint.onSetValue(gladys, { device, feature, value, config });
});

// --- Polling: Gladys asks to refresh a device --------------------------------
const pollDevice = createPoller();
gladys.onPoll(async (device) => {
  try {
    if (!(await pollDevice(gladys, device, config))) {
      logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
      return;
    }
    await gladys.setConnectionStatus(true);
  } catch (err) {
    await reportUnreachable(err);
    throw err;
  }
});

// --- Manifest actions: buttons in the Configuration screen -------------------
for (const blueprint of DEVICE_BLUEPRINTS) {
  for (const [actionKey, handler] of Object.entries(blueprint.actions ?? {})) {
    gladys.onAction(actionKey, (fields) => handler(gladys, { fields, config }));
  }
}

// --- Scene actions -----------------------------------------------------------
// Scene TRIGGERS need no handler: the streamer fires them with publishSceneEvent.
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config }),
    );
  }
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  // publishDiscoveredDevices is idempotent (upsert by external_id).
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  await checkStreamer();
  refreshWidgets(gladys);
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
    await checkStreamer();
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, prüfen Sie die Logs der Integration.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

// Application-level status shown in the Configuration screen: the integration
// can be RUNNING and still unable to reach its streamer.
async function checkStreamer() {
  if (!isValidHost(config.host)) {
    await gladys.setConnectionStatus(false, {
      en: 'Fill in the address of your Naim streamer.',
      fr: "Renseignez l'adresse de votre streamer Naim.",
      de: 'Geben Sie die Adresse Ihres Naim-Streamers ein.',
      es: 'Indique la dirección de su streamer Naim.',
    });
    return;
  }
  try {
    await streamer.refresh(gladys, { config });
    await gladys.setConnectionStatus(true);
  } catch (err) {
    await reportUnreachable(err);
  }
}

async function reportUnreachable(err) {
  logger.warn(`Streamer unreachable: ${err.message}`);
  await gladys
    .setConnectionStatus(false, {
      en: 'The Naim streamer does not answer: check its address and that it is on the network.',
      fr: "Le streamer Naim ne répond pas : vérifiez son adresse et qu'il est sur le réseau.",
      de: 'Der Naim-Streamer antwortet nicht: Prüfen Sie Adresse und Netzwerkverbindung.',
      es: 'El streamer Naim no responde: compruebe su dirección y que esté en la red.',
    })
    .catch(() => {});
}

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the Naim integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
