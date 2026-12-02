import {AudioPlayerStatus} from '@discordjs/voice';
import {beforeEach, describe, expect, it} from 'vitest';
import {clearStall, playbackHealth} from '../src/custom/playback-health.js';
import {createStallDetector, LOADING_ALLOWANCE_SECONDS} from '../src/custom/watchdog.js';
import {STATUS} from '../src/services/player-types.js';

const GUILD = 'guild';

const makePlayer = () => {
  const state = {
    audio: AudioPlayerStatus.Playing as AudioPlayerStatus | null,
    playedMs: 1000,
    resource: {} as object,
    status: STATUS.PLAYING as STATUS,
  };
  const player = {
    getPlaybackProgress: () => ({audio: state.audio, playedMs: state.playedMs, resource: state.resource}),
    get status() {
      return state.status;
    },
  };

  return {player: player as never, state};
};

beforeEach(() => {
  clearStall(GUILD);
});

describe('stall detector', () => {
  it('stays quiet while audio keeps moving', () => {
    const detect = createStallDetector(15);
    const {player, state} = makePlayer();

    for (let second = 0; second <= 120; second += 3) {
      state.playedMs += 3000;
      expect(detect(GUILD, player, second * 1000)).toBe(false);
    }
  });

  it('fires once audio has been frozen for the limit, and again if it stays frozen', () => {
    const detect = createStallDetector(15);
    const {player} = makePlayer();

    expect(detect(GUILD, player, 0)).toBe(false);
    expect(detect(GUILD, player, 14_000)).toBe(false);
    expect(detect(GUILD, player, 15_000)).toBe(true);
    expect(playbackHealth().stalled).toBe(true);
    expect(detect(GUILD, player, 18_000)).toBe(false);
    expect(detect(GUILD, player, 30_000)).toBe(true);
  });

  it('gives a song that is still loading much longer', () => {
    const detect = createStallDetector(15);
    const {player, state} = makePlayer();
    state.audio = AudioPlayerStatus.Idle;

    detect(GUILD, player, 0);

    expect(detect(GUILD, player, 60_000)).toBe(false);
    expect(detect(GUILD, player, LOADING_ALLOWANCE_SECONDS * 1000)).toBe(true);
  });

  it.each([
    ['paused', STATUS.PAUSED, AudioPlayerStatus.Paused],
    ['idle', STATUS.IDLE, AudioPlayerStatus.Idle],
    ['waiting for voice', STATUS.PLAYING, AudioPlayerStatus.AutoPaused],
  ])('never fires while %s', (_label, status, audio) => {
    const detect = createStallDetector(15);
    const {player, state} = makePlayer();
    state.status = status;
    state.audio = audio;

    detect(GUILD, player, 0);

    expect(detect(GUILD, player, 600_000)).toBe(false);
  });

  it('clears the stall once the next song is producing audio, not merely loaded', () => {
    const detect = createStallDetector(15);
    const {player, state} = makePlayer();
    detect(GUILD, player, 0);
    detect(GUILD, player, 15_000);

    state.resource = {};
    state.playedMs = 0;
    detect(GUILD, player, 18_000);
    expect(playbackHealth().stalled).toBe(true);

    state.playedMs = 3000;
    detect(GUILD, player, 21_000);
    expect(playbackHealth().stalled).toBe(false);
    expect(playbackHealth().stalls).toBeGreaterThan(0);
  });
});
