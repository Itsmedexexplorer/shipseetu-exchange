<p align="center">
  <img src="src/assets/shilpsetu-mark.png" alt="ShilpSetu logo" width="96" height="96" />
</p>

<h1 align="center">ShilpSetu</h1>

<p align="center">
  <strong>From craft to commerce in 60 seconds.</strong><br/>
  A mobile-first, voice-first commerce app that helps Indian artisans turn a photo and a voice note
  into a finished, priced, buyer-ready product listing — in their own language.
</p>

---

## What it does

**For artisans**

- Snap a product photo — AI cleans the background and builds a studio-quality image
- Speak about the craft in Hindi, Marathi, Tamil, Kannada, Telugu, or English — AI transcribes and understands it
- AI writes the full listing: title, story, materials, keywords
- AI price advisor suggests a fair range based on materials, time, and effort
- Publish once — the listing appears instantly on every buyer's phone
- Listen to a draft and dictate corrections to its title, price per piece, or stock quantity
- Manage catalog: edit, mark out of stock, or unlist products
- Say the new stock quantity from an inventory row, then confirm the change
- Hear buyer inquiries and dictate editable replies that buyers can read in the app

**For buyers & organisations**

- Explore a live marketplace feed with search and filters (craft, location, max price)
- View rich product pages with the artisan's story
- Send inquiries and bulk-order requests directly to the artisan

**AI Bargain Coach** (the hero feature)

- Buyer makes the first offer on their own — no AI interference
- The artisan's AI coach then suggests a fair counter-offer with three plain-language reasons and a ready-to-send reply
- Once the artisan responds, the buyer's coach unlocks to help them close the deal
- Full offer history, accept / counter / decline flow
- Hear the current offer and coach suggestion, then dictate and confirm a per-piece counter with the order total shown separately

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

### Google sign-in

Create a Google OAuth **Web application** client with `http://localhost:5174` under
**Authorized JavaScript origins** and
`https://mabtrkwtmndnttannaxp.supabase.co/auth/v1/callback` under **Authorized redirect URIs**
for the ShilpSetu Supabase project. For another Supabase project, use the callback shown in its
Google provider settings.

The project owner enables Google in Supabase Auth, enters the Client ID and Secret there, and
adds `http://localhost:5174/auth` to Supabase's **Redirect URLs**. The app uses the Supabase URL
and publishable key from `.env.local`. Keep the Google secret in Supabase.

Run `bun run dev --host localhost --port 5174 --strictPort`, open
`http://localhost:5174/auth`, and select **Continue with Google**. A login started from a
protected page returns to that page after Google sign-in.

## Run with Docker

With Docker and Compose 2.24 or later, run the following from the repository root.

```sh
docker compose up --build
```

Open [ShilpSetu](http://localhost:3000) or check [service health](http://localhost:3000/api/health). `docker-compose.yml` publishes port 3000 and starts the production build without any API keys or dotenv file. On the landing screen choose **Try the studio as a guest**, then **Continue as guest** and **Load sample workspace**. The sample lists and orders stay in your browser.

If port 3000 is in use, set `SHILPSETU_HOST_PORT=3001` in the shell before starting Compose. In PowerShell, run `$env:SHILPSETU_HOST_PORT = '3001'`. Then open `http://localhost:3001`. Set `SHILPSETU_BIND_ADDRESS=127.0.0.1` for loopback access only.

To run the image directly with a configured `.env.local` file, use these commands.

```sh
docker build -t shilpsetu .
docker run --rm --env-file .env.local -p 127.0.0.1:3000:3000 shilpsetu
```

The image uses port 3000 by default. If you override `PORT`, use the same container port in the `-p` mapping. For Google sign-in in the container, allow `http://localhost:3000/auth` in Supabase Auth’s redirect URLs.

For Docker, the Supabase URL, publishable key, and optional `VITE_PUBLIC_SITE_URL` are provided at runtime. Gemini, BHASHINI and the Supabase server key stay in runtime environment variables. The image build excludes local environment files.

## Connect services you control

1. Open [the ShilpSetu Supabase project](https://supabase.com/dashboard/project/mabtrkwtmndnttannaxp). For a separate environment, create a project and apply `supabase/migrations` in order before running the app.
2. Copy `.env.example` to `.env.local` for development. Add the new project’s URL and publishable key. Put its Supabase server secret in `SUPABASE_SERVICE_ROLE_KEY` and a [Google AI Studio key](https://aistudio.google.com/app/apikey) in `GEMINI_API_KEY`. Keep both secrets out of Git and out of every `VITE_` variable.
3. Enable email and configure [Google sign-in in Supabase](https://supabase.com/docs/guides/auth/social-login/auth-google). Set the public Site URL and allowed redirect URLs for local and hosted `/auth`. The flow can return to a protected route using the `next` query parameter. Set up a production SMTP provider if you enable email confirmation.
4. On the host, set the same server variables and set `VITE_PUBLIC_SITE_URL` to the public origin before building. Build and run the Node output. `GEMINI_TEXT_MODEL` and `GEMINI_IMAGE_MODEL` can override the model defaults.

Supabase hashes email passwords. The app does not store passwords. Private app routes verify sessions on the server and in the browser. Database policies and ownership RPCs control access to private records independently of the UI.

### Speech and AI setup

- Set `BHASHINI_INFERENCE_KEY` and the `BHASHINI_ASR_*` service IDs your project is approved to use. Follow the [BHASHINI streaming ASR guide](https://bhashini-developer-portal.bhashini.co.in/docs/api/websocket-asr-api) to select models for each enabled language. Run the streaming service on one Node instance or use sticky routing so each audio chunk reaches the instance that opened its provider socket.
- Use localhost or HTTPS and allow microphone access. Languages without configured BHASHINI service IDs can use the browser’s speech recognition when available. Typing and the original voice-note flow remain available. Some browsers send speech to their own recognition service.
- Gemini powers listing extraction, photo cleanup, assistant intent parsing, story drafts and chat translation. The assistant, story and translation share the coach request budget. Provider availability and API quotas depend on your account.
- Apply all Supabase migrations, including `20261129180000_artisan_draft_sync.sql`, to enable signed-in draft backup and restore. An open studio tab keeps draft edits locally during a connection loss and retries synchronization when connectivity returns. Open the app while connected first.

### Try the upgraded flows

1. Take or upload a photo, then dictate in your chosen language on the voice screen. Review the editable title, category, craft, materials, description, price and quantity. The price step can compare cost and margin with matching marketplace asking prices when comparable listings exist. Review and confirm before publishing.
2. In Studio, open **Artisan assistant**. Ask about inventory, orders and the value of accepted orders. Confirm a proposed stock change to save it. The app tracks agreed order values and does not track payments.
3. On the marketplace, use **Search by photo** to rank available listing photos by visual similarity. The query photo is processed in the browser. A published product’s craft passport link and QR open its details, including the recorded origin and maker information.
4. In Profile, open **Artisan story** to draft or edit a story, then save it. Inquiry messages can be translated on demand and read aloud. Save a signed-in listing draft, disconnect, edit it, then reconnect to see its backup status.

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

Open a pull request from your branch into `main`. Include what changed, how you tested it and screenshots for UI work. Run `bun run typecheck` and `bun run build`. Wait for a reviewer to verify the changed flow before merging.

## Local guest preview

**Continue as guest** is available on localhost with the development server and in the unconfigured Docker demo. It opens the same studio screens and keeps preview listings, profiles and inquiries in the browser tab. It can browse the public catalog and use the sample listing flow. Preview actions make no live listing, inquiry or AI requests.

Set `VITE_ENABLE_GUEST_LOGIN=false` to turn off the preview in development. Compose enables the production demo with `SHILPSETU_DEMO_MODE=1`, which takes effect only when Supabase is unconfigured. Set `SHILPSETU_DEMO_MODE=0` in the shell to disable it. Copy `.env.example` to `.env.local` and configure the services above to enable sign-in and live AI features.

## Project structure

```
src/
  routes/        # one file per screen (splash, capture, voice, listing, market, negotiate, ...)
  routes/api/    # server endpoints (photo enhancement)
  lib/           # store, i18n, AI functions, validation, realtime sync, share utils
  components/    # shadcn/ui + ShilpSetu UI primitives
public/          # PWA manifest, icons, favicon
supabase/        # database migrations
```

---

Built with care for India's artisans. 🧡
