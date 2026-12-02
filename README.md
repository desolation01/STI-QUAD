# STI Quad

A mobile-first campus social network for STI students. Students can publish photos and text, follow classmates, switch between For You and Following, reply, repost, save posts, and chat privately.

## Run locally

Copy `.env.example` to `.env` and set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. The browser uses only these two public settings. Git ignores the local environment file, SQLite data, uploads, and build output.

Run `python3 server.py` or `npm run dev` and open http://localhost:3000. Python 3.9 or later is required for this local server. Signed-out visitors see sample posts. Registration requires a recognized campus email or an individually approved address, a unique username, a password, a course or strand, and a year level. Quad derives the display name from the verified mailbox name. Students confirm their email before posting or messaging. Sign-in uses email and password. Each campus space has a Post button that selects the destination automatically.

The previous SQLite prototype is available on localhost at `/?demo=1`. Its accounts, photos, and conversations stay on the local computer. The Vercel build uses Supabase for student accounts and data.

## Supabase

For a new Supabase project, apply the SQL files in `supabase/migrations` in filename order. They create the Quad tables, private photo bucket, private Realtime channels, row-level security policies, and paginated timelines.

In Authentication → Hooks, enable the Before User Created hook with the Postgres function `public.quad_before_user_created`. Project owners can maintain exact email exceptions in `quad_private.registration_exceptions`. Keep personal exception addresses outside the repository. Enable the Email provider and Confirm email in Authentication. Set the Site URL to the eventual production origin and allow the local development origin under Redirect URLs. For student email delivery, configure a transactional email provider through Supabase Auth’s SMTP settings. [Supabase SMTP documentation](https://supabase.com/docs/guides/auth/auth-smtp)

Verified students can read campus posts. Students control their own profiles, reactions, follows, and bookmarks. Only the sender and recipient can read a direct message. Photos use signed URLs. Realtime channels carry change notifications, and the database enforces the reader's permissions when the client requests the updated contents.

## Vercel

Import the GitHub repository into Vercel. Add the two variables listed in `.env.example` to the target Vercel environments before building. The repository supplies `vercel.json`, the `npm run build` command, and the `dist` output directory. Use Node.js 22 or later.

To inspect the production build locally, run `npm run build` and `python3 -m http.server 4173 --directory dist`, then open http://localhost:4173. The build includes the publishable client settings in `config.js`. Keep database passwords, JWT signing secrets, and service-role credentials outside the frontend.

A confirmed campus email automatically adds the campus to the student’s profile and post byline. [Campus email formats](docs/campus-email.md)

## Regression checks

Run `sh tests/database.sh` with PostgreSQL 17 command-line tools on your PATH. It creates a temporary database cluster and checks verified membership, ownership, message and bookmark privacy, and pagination when unrelated students fill the feed.

The load test covers paginated feeds, posts, private messages, and hosted Realtime delivery. [Results and reproduction steps](docs/load-test.md)

## Assets

The STI logo and Global City campus photograph come from the [STI College website](https://www.sti.edu/) and its [Global City campus page](https://www.sti.edu/campuses/globalcity). Other sample photographs are from Unsplash. Sample portraits are from Random User. DM Sans and the pinned Supabase browser client include their licenses in `public/assets` and `public/vendor`.

Supabase enforces per-account write limits of 6 posts, 20 replies, 40 chat messages, 90 reactions, 30 follow changes and 10 profile edits per minute. Photo uploads have a separate allowance of 10 per 10 minutes. Counters are shared across devices.
