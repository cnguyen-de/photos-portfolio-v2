# photos-portfolio-v2

Photo portfolio with a homepage slideshow, a gallery, albums, anonymous likes and editing tools for the owner on the normal pages.
It is one Nuxt 4 app that stores its data in SQLite and its photos on disk, so it needs no
Firebase or other external service except Google for the admin login.

## Develop

    pnpm install
    cp .env.example .env    # then fill in the values
    pnpm dev                # http://localhost:3000, data in ./data
    pnpm build && pnpm demo # http://localhost:3100 with sample photos and a login without Google

| Command            | What it does                                                   |
| ------------------ | -------------------------------------------------------------- |
| `pnpm check`       | format check, lint, type check                                 |
| `pnpm test`        | unit tests                                                     |
| `pnpm test:e2e`    | builds the app, then runs the browser tests with a fake Google |
| `pnpm db:generate` | writes a migration after a change to `server/db/schema.ts`     |

Migrations run when the server starts.

## Deploy on Coolify

1. Create a resource from this repository. Choose the build pack **Dockerfile** and port **3000**.
2. Under **Persistent Storage**, add a volume with the destination path `/data`. The container refuses
   to start without it, because every redeploy would otherwise delete the photos.
3. Set the environment variables:

   | Variable                          | Value                                                    |
   | --------------------------------- | -------------------------------------------------------- |
   | `NUXT_APP_SECRET`                 | at least 32 random characters, `openssl rand -base64 32` |
   | `NUXT_ADMIN_EMAILS`               | Google accounts that may manage photos, comma-separated  |
   | `NUXT_OAUTH_GOOGLE_CLIENT_ID`     | from the Google OAuth client                             |
   | `NUXT_OAUTH_GOOGLE_CLIENT_SECRET` | from the Google OAuth client                             |
   | `NUXT_MAX_UPLOAD_MB`              | optional, largest photo in megabytes, default 60         |

4. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create an OAuth
   client of type **Web application**. Add `https://<your domain>/auth/google` as an authorized
   redirect URI.
5. Keep the app at **one replica**. SQLite and the like limit live in that one container.

The image has its own health check on `/api/health`.

## Import the old site

Log in, open **Albums**, choose **Import from old site** in the bar at the bottom and press **Start import**. It reads the homepage, gallery
and album lists from the old site's Firestore database.

Firebase no longer serves the old image files while the Firebase project is on the free plan (it
answers with HTTP 402). There are two ways to get them in:

- Copy the image files into `/data/import/` in the volume. The names must match the ones in v1's
  storage bucket. The import page lists every missing name.
- Upgrade the old Firebase project to the Blaze plan for as long as the import takes.

Run the import again after adding files. It keeps what it already has, including edited titles, and adds
what is missing. Albums without photos are only visible to a logged-in admin. Photos and albums that were deleted here come back if they are still in the old
site's lists.

## Back up

Everything is in the `/data` volume: the database `photos.sqlite` and the folder `photos/`. Stop the app
in Coolify, copy the whole volume off the server, then start the app again. Copying while the app
runs can produce a backup whose database and photos do not match.
