import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider, { type GoogleProfile } from 'next-auth/providers/google';
import bcrypt from 'bcryptjs';
import { headers } from 'next/headers';
import { prisma } from './db';
import { hitRateLimit } from './rate-limit';
import { ipKey, requestContext } from './request-context';
import { onNewAccount } from './account-service';
import { createGuest } from './guest-service';
import { passwordMark, refreshToken } from './session-guard';

/** Compared against when no account has the email, so both answers take the same time. */
const NO_ACCOUNT_HASH = bcrypt.hashSync('no such account', 12);
/** The sign-in page turns this into its own message. */
const TOO_MANY = 'TOO_MANY_TRIES';

/** Google sign-in is offered only when both keys are set. */
export const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null;
        const email = credentials.email.toLowerCase();

        // Per 15 minutes: 10 tries for one email from one address, 150 from one address (a
        // classroom shares one), 100 for one email from everywhere. Emails are stored hashed.
        const ip = ipKey((req?.headers?.['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim());
        const who = ipKey(email);
        for (const [key, limit] of [[`signin:${ip}:${who}`, 10], [`signin-ip:${ip}`, 150], [`signin-email:${who}`, 100]] as const) {
          if (!(await hitRateLimit(key, limit, 15 * 60)).ok) throw new Error(TOO_MANY);
        }

        const user = await prisma.user.findUnique({ where: { email } });
        const matches = await bcrypt.compare(credentials.password, user?.password ?? NO_ACCOUNT_HASH);
        if (!user?.password || !matches) return null;

        return { id: user.id, email: user.email, name: user.name, role: user.role, isAdult: user.isAdult, pw: passwordMark(user.password) };
      },
    }),
    // Play before signing up. The person has just confirmed on screen that they are 18 or over.
    CredentialsProvider({
      id: 'guest',
      name: 'guest',
      credentials: { adult: { label: '18 or over', type: 'text' } },
      async authorize(credentials, req) {
        if (credentials?.adult !== 'yes') return null;
        const ip = (req?.headers?.['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim();
        if (!(await hitRateLimit(`guest:${ipKey(ip)}`, 100, 24 * 60 * 60)).ok) return null;
        const g = await createGuest();
        return { id: g.id, email: g.email, name: null, role: g.role, isAdult: true, pw: passwordMark(null) };
      },
    }),
    ...(googleEnabled
      ? [GoogleProvider({
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        })]
      : []),
  ],
  session: {
    strategy: 'jwt',
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== 'google') return true;
      const email = user.email?.toLowerCase();
      if (!email || (profile as GoogleProfile | undefined)?.email_verified !== true) return false;

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        // Google has proved the email belongs to this person. Remove any password
        // set before that proof, so nobody who registered the email earlier keeps access.
        if (existing.password) await prisma.user.update({ where: { id: existing.id }, data: { password: null } });
        return true;
      }

      const created = await prisma.user.create({ data: { email, name: user.name ?? null, role: 'USER', isAdult: false } });
      await onNewAccount(created.id, requestContext(await headers()), 'google', false);
      return true;
    },
    async jwt({ token, user, account }) {
      if (user) {
        if (account?.provider === 'google') {
          const dbUser = await prisma.user.findUnique({ where: { email: user.email!.toLowerCase() } });
          if (dbUser) {
            token.id = dbUser.id;
            token.role = dbUser.role;
            token.isAdult = dbUser.isAdult;
            token.pw = passwordMark(dbUser.password);
          }
        } else {
          const u = user as { id: string; role?: string; isAdult?: boolean; pw?: string };
          token.id = u.id;
          token.pw = u.pw;
          token.role = u.role ?? 'USER';
          token.isAdult = u.isAdult === true;
        }
      } else if (token.id) {
        // Cookies last 30 days, so every request checks them against the account as it is now.
        // If the database cannot be reached the cookie stands: guests cannot sign in again.
        const account = await prisma.user
          .findUnique({ where: { id: token.id as string }, select: { isAdult: true, role: true, password: true } })
          .catch(() => undefined);
        if (account === undefined) return token;
        const fresh = refreshToken(token, account);
        // next-auth clears the cookie when this callback throws.
        if (!fresh) throw new Error('SESSION_ENDED');
        return fresh;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const u = session.user as { id?: string; role?: string; isAdult?: boolean };
        u.id = token.id as string;
        u.role = token.role as string;
        u.isAdult = token.isAdult === true;
      }
      return session;
    },
  },
  pages: {
    signIn: '/sign-in',
    newUser: '/sign-up',
  },
  // No fallback: next-auth refuses to run in production without a secret.
  secret: process.env.NEXTAUTH_SECRET,
};
