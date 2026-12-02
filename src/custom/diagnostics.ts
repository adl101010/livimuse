// LiviMuse: log when Discord rate-limits us. discord.js waits these out silently,
// so a throttled route looks exactly like a hang. One line per event; the URL is
// left out because interaction webhook URLs contain tokens.
import type {Client} from 'discord.js';

interface RateLimitInfo {
  method: string;
  route: string;
  timeToReset: number;
  limit: number;
  global: boolean;
}

let started = false;

export const formatRateLimit = ({method, route, timeToReset, limit, global}: RateLimitInfo) =>
  `[livimuse discord] rate limited: ${method} ${route} waiting ${Math.round(timeToReset)}ms (limit ${limit}${global ? ', global' : ''})`;

export const startDiagnostics = (client: Pick<Client, 'rest'>): void => {
  if (started) {
    return;
  }

  started = true;
  client.rest.on('rateLimited', info => {
    console.warn(formatRateLimit(info));
  });
};
