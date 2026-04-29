import { betterAuth, BetterAuthOptions } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { bearer, jwt } from 'better-auth/plugins';
import { db } from './database.js';
import {
  user,
  session,
  account,
  verification,
  jwks,
} from '../modules/auth/auth.schema.js';

const authConfig = {
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: { user, session, account, verification, jwks },
  }),
  emailAndPassword: {
    enabled: true,
  },
  plugins: [jwt(), bearer()],
} satisfies BetterAuthOptions;

export const auth = betterAuth(authConfig);

export type Auth = typeof auth;
