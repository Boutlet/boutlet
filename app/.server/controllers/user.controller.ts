import { type LoaderFunctionArgs, redirectDocument } from 'react-router';

import { clearUserSession } from '../services/session.service';

export const userLogout = async ({ request }: LoaderFunctionArgs) => {
  const setCookie = await clearUserSession(request);
  return redirectDocument('/', { headers: { 'Set-Cookie': setCookie } });
};
