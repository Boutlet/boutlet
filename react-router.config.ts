import type { Config } from '@react-router/dev/config';

export default {
  // Config options...
  // Server-side render by default, to enable SPA mode set this to `false`
  ssr: true,
  ...(process.env.NODE_ENV !== 'production' && {
    allowedActionOrigins: ['localhost:3001'],
  }),
} satisfies Config;
