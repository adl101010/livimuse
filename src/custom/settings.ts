// LiviMuse: optional environment variables for the now-playing card. Read when
// used rather than at import, so they always see the container's environment.
// A missing or non-numeric value falls back to the default.

const envNumber = (name: string, fallback: number, min: number, max: number) => {
  const raw = process.env[name]?.trim();

  if (!raw) {
    return fallback;
  }

  const value = Number(raw);

  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(Math.max(value, min), max);
};

// How often the card's time updates. At least 2s to stay clear of Discord's edit limits.
export const cardRefreshMs = () => envNumber('LIVIMUSE_CARD_REFRESH_SECONDS', 5, 2, 3600) * 1000;

// Messages posted below the card before it reposts at the bottom. 0 = never repost.
export const repostAfterMessages = () => Math.round(envNumber('LIVIMUSE_REPOST_AFTER_MESSAGES', 3, 0, 1000));

// How long the channel must be quiet before reposting.
export const repostQuietMs = () => envNumber('LIVIMUSE_REPOST_QUIET_SECONDS', 5, 1, 3600) * 1000;

// Songs listed under "Up next". 0 = hide the section.
export const upNextCount = () => Math.round(envNumber('LIVIMUSE_UP_NEXT_COUNT', 3, 0, 10));

// Hours between yt-dlp update checks while running (needs YT_DLP_AUTO_UPDATE=true). 0 = only at startup.
export const ytDlpUpdateHours = () => {
  const hours = envNumber('LIVIMUSE_YT_DLP_UPDATE_HOURS', 24, 0, 24 * 7);
  return hours > 0 && hours < 1 ? 1 : hours;
};

const envList = (name: string, fallback = '') => (process.env[name] ?? fallback)
  .split(',')
  .map(item => item.trim())
  .filter(item => item.length > 0);

// Role name(s) allowed to control playback, e.g. "DJ" or "DJ,Music Mod". Unset = no restrictions.
export const djRoleNames = () => envList('LIVIMUSE_DJ_ROLE').map(name => name.toLowerCase());

// Name to show in "you need the DJ role" errors.
export const djRoleLabel = () => envList('LIVIMUSE_DJ_ROLE')[0] ?? 'DJ';

// Commands anyone can use when LIVIMUSE_DJ_ROLE is set, e.g. "play,queue,now-playing".
export const openCommands = () => envList('LIVIMUSE_OPEN_COMMANDS', 'play').map(name => name.replace(/^\//, '').toLowerCase());

// Non-DJ skip votes needed: more than this percent of listeners. 0 = any one vote, 100 = everyone.
export const voteSkipPercent = () => envNumber('LIVIMUSE_VOTE_SKIP_PERCENT', 50, 0, 100);

// Show the current song under the voice channel's name. "false" turns it off.
export const voiceStatusEnabled = () => process.env.LIVIMUSE_VOICE_STATUS?.trim().toLowerCase() !== 'false';

// Prepare the next song in the background while the current one plays. "false" turns it off.
export const preloadNextEnabled = () => process.env.LIVIMUSE_PRELOAD_NEXT?.trim().toLowerCase() !== 'false';

// Delete the bot's plain-text confirmations after this many seconds. 0 = keep them.
export const tidySeconds = () => {
  const seconds = envNumber('LIVIMUSE_TIDY_SECONDS', 60, 0, 3600);
  return seconds > 0 && seconds < 5 ? 5 : seconds;
};

// Control API (see README). Disabled unless a token is set.
export const apiToken = () => process.env.LIVIMUSE_API_TOKEN?.trim() ?? '';

export const apiPort = () => Math.round(envNumber('LIVIMUSE_API_PORT', 8787, 1, 65535));

export const apiBind = () => {
  const value = process.env.LIVIMUSE_API_BIND?.trim();
  return value === undefined || value === '' ? '0.0.0.0' : value;
};

// Skip a song whose audio hasn't moved for this long while playing. 0 = watchdog off.
export const stallSeconds = () => {
  const seconds = envNumber('LIVIMUSE_STALL_SECONDS', 15, 0, 600);
  return seconds > 0 && seconds < 5 ? 5 : seconds;
};

export const describeSettings = () => [
  `card refresh ${cardRefreshMs() / 1000}s`,
  repostAfterMessages() === 0 ? 'repost off' : `repost after ${repostAfterMessages()} messages + ${repostQuietMs() / 1000}s quiet`,
  `up next ${upNextCount()}`,
  `vote skip >${voteSkipPercent()}%`,
  voiceStatusEnabled() ? 'voice status on' : 'voice status off',
  preloadNextEnabled() ? 'preload next on' : 'preload next off',
  stallSeconds() === 0 ? 'watchdog off' : `watchdog ${stallSeconds()}s`,
  tidySeconds() === 0 ? 'tidy off' : `tidy after ${tidySeconds()}s`,
  apiToken() === '' ? 'api off' : `api on :${apiPort()}`,
  djRoleNames().length === 0 ? 'DJ role off' : `DJ role ${envList('LIVIMUSE_DJ_ROLE').join('/')}, open commands /${openCommands().join(' /')}`,
].join(', ');
