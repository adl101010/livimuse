// LiviMuse: a small record of playback trouble, so a stuck player can be seen from
// outside (the control API's /api/health). A hung player leaves the container "up",
// so Docker-level checks can't notice it. No song names or server IDs are kept
// here, because the health route needs no token.

export type StreamKind = 'playback' | 'preload';

export interface StreamFailure {
  kind: StreamKind;
  stream: string;
  code: string | null;
}

const stalledGuilds = new Set<string>();
let stallCount = 0;
let lastStallAt: Date | undefined;
let lastError: (StreamFailure & {at: Date}) | undefined;

export const recordStreamFailure = (failure: StreamFailure): void => {
  lastError = {...failure, at: new Date()};
};

export const recordStall = (guildId: string): void => {
  stalledGuilds.add(guildId);
  stallCount++;
  lastStallAt = new Date();
};

export const clearStall = (guildId: string): void => {
  stalledGuilds.delete(guildId);
};

export const playbackHealth = () => ({
  // True from the moment a stall is detected until that server's audio moves (or playback ends).
  stalled: stalledGuilds.size > 0,
  stalls: stallCount,
  lastStallAt: lastStallAt?.toISOString() ?? null,
  lastError: lastError ? {at: lastError.at.toISOString(), kind: lastError.kind, stream: lastError.stream, code: lastError.code} : null,
});
