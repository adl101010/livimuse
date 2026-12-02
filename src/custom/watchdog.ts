// LiviMuse: skip a song whose audio has stopped moving while the player still
// thinks it's playing. Whatever the cause (a broken stream, a load that never
// finishes, a missed end-of-song), the symptom is the same: silence, a frozen
// card and a stuck queue until someone restarts the container.
import {AudioPlayerStatus} from '@discordjs/voice';
import {Client} from 'discord.js';
import type Player from '../services/player.js';
import {STATUS} from '../services/player-types.js';
import {prettyTime} from '../utils/time.js';
import {clearStall, recordStall} from './playback-health.js';
import {stallSeconds} from './settings.js';

const CHECK_MS = 3000;

// While nothing is feeding Discord yet (the next song is loading), allow for the
// bounded steps of a normal load: joining voice, yt-dlp, and FFmpeg startup.
export const LOADING_ALLOWANCE_SECONDS = 90;

type Seen = {resource: unknown; playedMs: number; since: number};

export const createStallDetector = (limitSeconds: number) => {
  const seenByGuild = new Map<string, Seen>();

  // Returns true when this server's playback has been stuck for too long.
  return (guildId: string, player: Player, now: number): boolean => {
    const {resource, playedMs, audio} = player.getPlaybackProgress();

    // Not supposed to be making sound, or waiting for the voice connection (which has its own recovery).
    if (player.status !== STATUS.PLAYING || audio === AudioPlayerStatus.AutoPaused) {
      seenByGuild.delete(guildId);
      clearStall(guildId);
      return false;
    }

    const seen = seenByGuild.get(guildId);

    if (!seen || seen.resource !== resource || seen.playedMs !== playedMs) {
      // Only real progress clears a stall; a new, still silent resource doesn't.
      if (seen && playedMs > 0) {
        clearStall(guildId);
      }

      seenByGuild.set(guildId, {resource, playedMs, since: now});
      return false;
    }

    const feeding = audio === AudioPlayerStatus.Playing || audio === AudioPlayerStatus.Buffering;
    const allowed = feeding ? limitSeconds : Math.max(limitSeconds, LOADING_ALLOWANCE_SECONDS);

    if (now - seen.since < allowed * 1000) {
      return false;
    }

    // Start counting again, so it fires once more if skipping didn't help.
    seen.since = now;
    recordStall(guildId);
    return true;
  };
};

let started = false;

export const startWatchdog = (client: Client, lookup: (guildId: string) => Player): void => {
  const limit = stallSeconds();

  if (started || limit === 0) {
    return;
  }

  started = true;
  const isStalled = createStallDetector(limit);
  // A skip that hangs must not have more piled on top of it.
  const skipping = new Set<string>();

  setInterval(() => {
    for (const guild of client.guilds.cache.values()) {
      if (!guild.members.me?.voice.channelId) {
        clearStall(guild.id);
        continue;
      }

      const player = lookup(guild.id);

      if (isStalled(guild.id, player, Date.now())) {
        if (skipping.has(guild.id)) {
          console.error(`[livimuse watchdog] guild ${guild.id}: still stalled, and the previous skip hasn't finished`);
          continue;
        }

        console.error(`[livimuse watchdog] guild ${guild.id}: stalled at ${prettyTime(player.getPosition())} on "${player.getCurrent()?.title ?? 'unknown'}", skipping`);
        skipping.add(guild.id);

        player.skipStalledTrack()
          .catch((error: unknown) => {
            console.error(`[livimuse watchdog] guild ${guild.id}: couldn't skip: ${error instanceof Error ? error.message : String(error)}`);
          })
          .finally(() => {
            skipping.delete(guild.id);
          });
      }
    }
  }, CHECK_MS).unref();
};
