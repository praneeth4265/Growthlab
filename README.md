This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

GrowthLab uses a local SQLite database only for development. Vercel requires a hosted database because its filesystem is not persistent and `dev.db` is intentionally excluded from deployments.

Before deploying, create a libSQL/Turso database and add these Vercel environment variables for the Production, Preview, and Development environments:

```text
TURSO_DATABASE_URL=libsql://your-database-your-org.turso.io
TURSO_AUTH_TOKEN=your-turso-auth-token
NEXTAUTH_SECRET=a-long-random-secret
NEXTAUTH_URL=https://your-production-domain.vercel.app
```

Then update and seed the hosted database, **before** merging into `main`. Set the values for one terminal window only. Do not put them in `.env`: local development would then use the live database.

In PowerShell:

```powershell
$env:TURSO_DATABASE_URL="libsql://your-database-your-org.turso.io"
$env:TURSO_AUTH_TOKEN="your-turso-auth-token"
npm run db:push:turso              # shows the changes, changes nothing
npm run db:push:turso -- --apply   # applies them
npm run db:seed
```

`npm run db:push` is for the local database only: Prisma's CLI does not accept `libsql://` addresses. `db:push:turso` compares the live tables with `prisma/schema.prisma`, rehearses the changes on an empty copy, applies them in one transaction and compares row counts. It refuses changes that would delete data.

The seed creates the scenarios only. It creates an admin account only when `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` (12+ characters) are set in the terminal running it. Never commit those values. It also locks the old `admin@growthlab.dev` and `demo@growthlab.dev` accounts if they still use the passwords published in earlier docs. For a local demo learner, set `SEED_DEMO_PASSWORD`; that account is never created when `NODE_ENV=production`.

Run `npm run db:push:turso` again after pulling schema changes.

Do not set `DATABASE_URL=file:./dev.db` in Vercel.
