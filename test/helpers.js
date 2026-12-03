// A fake Naim client: records the commands and answers a scripted state.
export function fakeClient(initial = {}) {
  const state = {
    power: 'on',
    levels: { volume: 30, mute: false },
    nowPlaying: {
      playback_state: 1,
      title: 'Song A',
      artist: 'Artist A',
      album: 'Album A',
      artwork_url: null,
    },
    ...initial,
  };
  const calls = [];
  return {
    state,
    calls,
    getPower: async () => state.power,
    getLevels: async () => state.levels,
    getNowPlaying: async () => state.nowPlaying,
    setPower: async (power) => {
      calls.push(['setPower', power]);
      state.power = power;
    },
    setVolume: async (volume) => {
      calls.push(['setVolume', volume]);
      state.levels = { ...state.levels, volume };
    },
    setMute: async (mute) => {
      calls.push(['setMute', mute]);
      state.levels = { ...state.levels, mute };
    },
    sendCommand: async (command) => {
      calls.push(['sendCommand', command]);
    },
  };
}
