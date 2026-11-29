<p align="center">
  <img src="src/assets/shilpsetu-mark.png" alt="ShipSeetu Exchange logo" width="96" height="96" />
</p>

<h1 align="center">ShipSeetu Exchange</h1>

<p align="center">
  <strong>From craft to commerce in 60 seconds.</strong><br/>
  A mobile-first, voice-first commerce app that helps Indian artisans turn a photo and a voice note
  into a finished, priced, buyer-ready product listing — in their own language.
</p>

<p align="center">
  <a href="https://shilpsetu.lovable.app">Live App</a>
</p>

---

## What it does

**For artisans**

- Snap a product photo — AI cleans the background and builds a studio-quality image
- Speak about the craft in Hindi, Marathi, Tamil, Kannada, Telugu, or English — AI transcribes and understands it
- AI writes the full listing: title, story, materials, keywords
- AI price advisor suggests a fair range based on materials, time, and effort
- Publish once — the listing appears instantly on every buyer's phone
- Manage catalog: edit, mark out of stock, or unlist products

**For buyers & organisations**

- Explore a live marketplace feed with search and filters (craft, location, max price)
- View rich product pages with the artisan's story
- Send inquiries and bulk-order requests directly to the artisan

**AI Bargain Coach** (the hero feature)

- Buyer makes the first offer on their own — no AI interference
- The artisan's AI coach then suggests a fair counter-offer with three plain-language reasons and a ready-to-send reply
- Once the artisan responds, the buyer's coach unlocks to help them close the deal
- Full offer history, accept / counter / decline flow

**Accounts & languages**

- Sign in with email or Google for studio and inquiry features. Browse the marketplace as a guest.
- Full UI in 6 languages: English, हिन्दी, मराठी, தமிழ், తెలుగు, ಕನ್ನಡ
- Installable as an Android/iOS home-screen app (PWA)

## Tech stack

| Layer        | Choice                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------ |
| Framework    | React 19 + TypeScript, TanStack Start (SSR) & TanStack Router                                                |
| Styling      | Tailwind CSS v4 with semantic design tokens, shadcn/ui + Radix primitives                                    |
| Backend      | Project-owned Supabase Auth, Postgres, private Storage and Realtime                                          |
| AI           | Gemini API for voice, listing drafts, negotiation and photo cleanup. Pricing uses the artisan’s cost inputs. |
| State        | TanStack Query + a custom app store with realtime sync                                                       |
| Testing      | TypeScript checks, production build and Playwright smoke testing                                             |
| Distribution | Installable PWA with a Node server                                                                           |

## Design language

The original craft icon anchors a forest, patina, ivory and clay palette. The app uses self-hosted Ek Type Anek across English, Hindi, Marathi, Tamil, Kannada and Telugu. See [the design and UX plan](DESIGN.md).

## Run locally

Use Node.js 22.12+ and Bun. The app runs with TanStack Start and Nitro.

```sh
bun install --frozen-lockfile
bun run dev
```

Open http://localhost:5173. For a production build, run `bun run build` and `bun run start`.

## Connect services you control

1. Open [the Exchange Supabase project](https://supabase.com/dashboard/project/mabtrkwtmndnttannaxp). For a separate environment, create a project and apply `supabase/migrations` in order before running the app.
2. Copy `.env.example` to `.env.local` for development. Add the new project’s URL and publishable key. Put its Supabase server secret in `SUPABASE_SERVICE_ROLE_KEY` and a [Google AI Studio key](https://aistudio.google.com/app/apikey) in `GEMINI_API_KEY`. Keep both secrets out of Git and out of every `VITE_` variable.
3. Enable email and configure [Google sign-in in Supabase](https://supabase.com/docs/guides/auth/social-login/auth-google). Set the public Site URL and allowed redirect URLs for local and hosted `/auth`. The flow can return to a protected route using the `next` query parameter. Set up a production SMTP provider if you enable email confirmation.
4. On the host, set the same server variables and set `VITE_PUBLIC_SITE_URL` to the public origin before building. Build and run the Node output. `GEMINI_TEXT_MODEL` and `GEMINI_IMAGE_MODEL` can override the model defaults.

Supabase hashes email passwords. The app does not store passwords. Private app routes verify sessions on the server and in the browser. Database policies and ownership RPCs control access to private records independently of the UI.

## How publishing works

1. An artisan records up to 60 seconds or types. The server transcribes the recording in the spoken languages. The artisan can play it back, retry transcription, and edit the text.
2. The server accepts three new listing photos per signed-in account per India calendar day. Replaying the same upload reuses its slot. Originals and studio edits are stored privately. The artisan can compare the two versions and choose which to publish.
3. The listing API compares the original photo, the selected studio version when present, and the maker’s words. It returns an editable title, description, category, craft, material and keywords. Visible disagreement is surfaced for review. The artisan confirms the details and price or writes the listing by hand.
4. Publish commits the listing and its ownership to Postgres. The marketplace reads published records and refreshes on changes. Only the selected version of a published or sold-out listing’s photo is served publicly.

Voice transcription, draft generation and Bargain Coach each have a separate daily account limit. Provider quotas apply independently. Missing Gemini credentials leave the type, original-photo and manual editing paths available.

## Team workflow

| Owner | Branch | Work |
| --- | --- | --- |
| `Itsmedexexplorer` | `release/platform` | Secrets, email and Google sign-in, staging deployment and final merge approval |
| `cbharshainfinity07` | `feature/voice-photo-qa` | Voice transcription and photo checks, mixed-language samples, retries and original-versus-studio accuracy |
| `Deekshith-j` | `feature/marketplace-ux` | Marketplace and inventory UX, keyboard-accessible filters, responsive layouts and listing states |

Open a pull request from your branch into `main`. Include what changed, how you tested it and screenshots for UI work. Every push and pull request runs TypeScript, unit tests, database migration tests, a production build, and Chromium tests. A failure links to its logs and, for browser failures, an artifact with traces. The PR gets a comment to fix the failure, which clears when the latest passing run completes. Merging to `main` requires the `Verify app` check and a review.

Set up checks for your local checkout once after cloning.

```sh
bun install --frozen-lockfile
bunx playwright install chromium
bun run setup:hooks
bun run verify
```

GitHub checks commits pushed to GitHub. The installed Git hooks also run the suite after a local pull that updates your checkout and before a push. A failure blocks the local push and prints how to rerun the checks. After a pull, fix the working copy and rerun `bun run verify`. The suite uses isolated database fixtures and provider responses. It needs no live keys.

## Deploy to Render

`render.yaml` defines the Free Node web service in Singapore. It tracks `main`, deploys after CI passes, binds to Render's assigned port, and checks `/api/health` before switching traffic. Connect the private GitHub repository through Render's GitHub integration, then create the Blueprint from `main` and enter the Supabase and Gemini settings in Render. Supabase remains the database, Auth, and Storage provider. Set the Supabase Site URL and allowed Auth redirects to the new Render origin once it is assigned.

Set the GitHub repository variable `RENDER_SERVICE_URL` to the demo's deployed origin. Once this workflow is on `main`, GitHub sends a health request every ten minutes from December 1 through December 3, 2026 (India time). The job stops sending traffic after that window. Render Free can sleep after 15 idle minutes, and a delayed GitHub run can cause a cold start. Keep the GitHub Actions and Render Free quotas in mind when the demo shares a workspace with other services.

## Local guest preview

**Continue as guest** is available on localhost with the development server. It opens the same studio screens and keeps preview listings, profiles and inquiries in the browser tab. It can browse the public catalog and use the sample listing flow. Preview actions make no live listing, inquiry or AI requests.

Set `VITE_ENABLE_GUEST_LOGIN=false` to turn off the preview in development. Production builds always disable it.

## Project structure

```
src/
  routes/        # one file per screen (splash, capture, voice, listing, market, negotiate, ...)
  routes/api/    # server endpoints (photo enhancement)
  lib/           # store, i18n, AI functions, validation, realtime sync, share utils
  components/    # shadcn/ui + ShipSeetu Exchange UI primitives
public/          # PWA manifest, icons, favicon
supabase/        # database migrations
```

---

Built with care for India's artisans. 🧡
