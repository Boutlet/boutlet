import { env } from '~/.server/lib/utils';

export const loader = async () => {
  if (env('NODE_ENV') !== 'development') {
    return {};
  }

  return { status: 'ok' };
};
