import { loadLocale } from '../lib/localization';
import { createRequestMiddleware } from '../lib/request-context';

export const requestContextMiddleware = createRequestMiddleware({
  loadLocale,
  // Settings-only requests do not need to initialize authentication dependencies.
  readSession: async (key) => {
    const { readUserSession } = await import('../services/cookies/user-session.service');
    return readUserSession(key);
  },
  readUser: async (id) => {
    const { getUserSessionDataById } = await import('../services/users/user.service');
    return getUserSessionDataById(id);
  },
});
