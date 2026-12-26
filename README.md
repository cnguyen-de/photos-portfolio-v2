# photos-portfolio-v2

Photo portfolio with a homepage slideshow, a gallery, albums, anonymous likes and editing tools for the owner on the normal pages.

The app is Nuxt 4, built into plain files without server-side rendering. One Cloudflare Worker does
the rest: the data is in D1, the photos are in R2, and Cloudflare Images makes the web sizes. The
only other service is Google, for the admin login.

## Develop

    pnpm install
    cp .env.example .env    # then fill in the values
    pnpm dev                # http://localhost:3000, data in .wrangler
    pnpm build && pnpm demo # http://localhost:3100 with sample photos and a login without Google

Cloudflare's runtime, database and storage come with the packages and run on your machine, without
an account.

| Command            | What it does                                                   |
| ------------------ | -------------------------------------------------------------- |
| `pnpm check`       | format check, lint, type check                                 |
| `pnpm test`        | unit tests                                                     |
| `pnpm test:e2e`    | builds the app, then runs the browser tests with a fake Google |
| `pnpm db:generate` | writes a migration after a change to `server/db/schema.ts`     |

## Put it online

### Once

1. Create the storage. R2 must be turned on in the Cloudflare dashboard first.

   ```bash
   pnpm wrangler login
   pnpm wrangler d1 create photos-portfolio --jurisdiction eu    # copy the database_id into wrangler.jsonc
   pnpm wrangler r2 bucket create photos-portfolio --jurisdiction eu
   pnpm run deploy                                               # prints the address of the site
   ```

   The storage is in the EU. That cannot be changed afterwards.

2. In the [Google Cloud console](https://console.cloud.google.com/auth/clients), create an OAuth
   client of the type **Web application**. Add `https://<address of the site>/auth/google` as an
   authorized redirect URI.
3. Store the secrets. Each command asks for the value:

   ```bash
   pnpm wrangler secret put NUXT_APP_SECRET      # openssl rand -base64 32
   pnpm wrangler secret put NUXT_ADMIN_EMAILS    # Google accounts that may manage photos, comma-separated
   pnpm wrangler secret put NUXT_OAUTH_GOOGLE_CLIENT_ID
   pnpm wrangler secret put NUXT_OAUTH_GOOGLE_CLIENT_SECRET
   ```

4. The site's own addresses are in the `deploy` script in `package.json`. Their domain must use
   Cloudflare's nameservers. The first deploy then creates the DNS records. Add the redirect URI of
   the new address to the Google client too.

### Every time

`pnpm run deploy` builds the app, updates the database and publishes both. A push alone does not.

### Limits

- A photo can be up to 20 MB, because Cloudflare Images accepts no more. JPEG, PNG, WebP, AVIF, GIF
  and HEIC work, TIFF does not. HEIC only works on the real site, not on your machine.
- Every upload makes three web sizes and a tiny blurred preview. The free plan includes 5,000 images a
  month, so about 1,250 photos.
- The free plan stores 10 GB of photos, originals included, and answers 100,000 requests a day.
  Every photo a visitor's browser has not cached yet is one request.

### After migration 0002

Photos and albums from before it have no blurred preview and no readable address yet. This adds both
once, after the deploy. The site works without it, and old links keep working.

    node scripts/backfill.ts            # this machine
    node scripts/backfill.ts --remote   # the real site

## Import the old site

    node scripts/import-v1.ts <folder with image files>            # this machine
    node scripts/import-v1.ts <folder with image files> --remote   # the real site

It reads the homepage, gallery and album lists from the old site's Firestore database. Firebase no
longer serves the old image files while the Firebase project is on the free plan (it answers with
HTTP 402). There are two ways to get them in:

- Put the image files into the folder. The names must match the ones in v1's storage bucket. The
  script lists every missing name.
- Upgrade the old Firebase project to the Blaze plan for as long as the import takes.

Run the import again after adding files. It keeps what it already has, including edited titles, and
adds what is missing. Albums without photos are only visible to a logged-in admin. Photos and albums
that were deleted here come back if they are still in the old site's lists.

## Back up

Cloudflare can take the database back to any minute of the last 7 days with
`pnpm wrangler d1 time-travel restore photos-portfolio`. For a copy of your own, run
`pnpm wrangler d1 export photos-portfolio --remote --output backup.sql`. Deleted photo files cannot
be restored, so keep the originals somewhere else too.
