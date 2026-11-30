<p align="center">
  <img src="src/assets/shilpsetu-mark.png" alt="ShilpSetu logo" width="96" height="96" />
</p>

<h1 align="center">ShilpSetu</h1>

<p align="center">
  <strong>Turn a photo and a voice note into a craft listing.</strong><br/>
  A mobile-first, voice-first commerce app that helps Indian artisans turn a photo and a voice note
  into a finished, priced, buyer-ready product listing — in their own language.
</p>

---

## Quick start · Docker demo

Use Docker Desktop or Docker Engine with Compose 2.24+. Run these commands from a terminal.

```sh
git clone https://github.com/Itsmedexexplorer/shipseetu-exchange.git
cd shipseetu-exchange
docker compose up --build
```

1. Keep the terminal open and visit [localhost:3000](http://localhost:3000).
2. Choose **Try the studio as a guest → Continue as guest → Load sample workspace**.
3. Open the studio, sample inventory and orders. On capture, **Use camera** requests a live camera and the gallery button selects a file. Guests can also use the sample photo.
4. Press Ctrl+C in the terminal, then run `docker compose down` to remove the demo container.

The demo uses sample data and needs zero credentials. Use a checkout without a configured `.env.local` for the guest walkthrough. Live accounts, listings and AI require the services below.

[Develop locally](#develop-locally) · [Connect services](#connect-services) · [Verify changes](#verify-changes) · [Project structure](#project-structure) · [Troubleshooting](#troubleshooting)

## Develop locally

1. Install Git, Bun and Node.js 24.18.0, the version used by the Docker image.
2. Clone the repository, enter its directory, and run the following. Docker is optional for this workflow.

   ```sh
   bun install --frozen-lockfile
   bun run dev --host localhost --port 5173 --strictPort
   ```

3. Open [localhost:5173](http://localhost:5173). Localhost development also supports guest preview. Restart the dev server after changing environment variables.
4. To run a local production build, stop the dev server and run `bun run build` followed by `bun run start`. Open [localhost:3000](http://localhost:3000).

## Connect services

Use a project you control for development. The committed [environment template](.env.example) lists supported variables.

1. **Create a Supabase project.** Apply the SQL files in [supabase/migrations](supabase/migrations) in filename order in the Supabase SQL Editor. Use a fresh project for a first-time setup.
2. **Create your local config.** Copy `.env.example` to `.env.local` with `cp .env.example .env.local` in Bash or `Copy-Item .env.example .env.local` in PowerShell. Fill in the project URL and publishable key in both the `SUPABASE_*` and matching `VITE_SUPABASE_*` fields. Set `SUPABASE_SERVICE_ROLE_KEY` to the server secret.
3. **Enable email sign-in.** In Supabase Authentication, enable the Email provider. Under URL Configuration, set the site URL to the origin you use and add its exact `/auth` redirect URL. Open that URL and test email sign-in. Configure SMTP if you enable email confirmation for production.
4. **Enable Google sign-in.** Create a Google OAuth Web application client. Add your app origin as an Authorized JavaScript origin and the callback shown in Supabase’s Google provider screen as an Authorized redirect URI. Enter the Google client ID and secret in Supabase, enable the provider, and test Google sign-in from the app’s `/auth` screen.
5. **Enable AI.** Set `GEMINI_API_KEY` using a key from [Google AI Studio](https://aistudio.google.com/app/apikey). The optional text and image model variables are listed in the template. See [Speech and AI setup](#speech-and-ai-setup) for language-specific streaming.
6. **Verify with your services.** Restart the app, sign in, record a short craft description, add a photo, and review the draft. Use a test listing to check publishing and marketplace visibility.

Keep `.env.local` out of Git. Keep the Supabase server secret, Gemini key and BHASHINI key out of all `VITE_` variables. Store the Google OAuth secret in Supabase.

| Feature | Configuration |
| --- | --- |
| Docker guest demo | None. Compose enables the demo by default. |
| Live marketplace and email sign-in | Supabase URL and publishable key, database migrations, and the Email provider for sign-in |
| Google sign-in | Supabase configuration plus the Google OAuth client ID and secret in Supabase |
| Signed-in photo processing and AI drafts | Supabase server secret and `GEMINI_API_KEY` |
| Optional streaming dictation | `BHASHINI_INFERENCE_KEY` and the service IDs for the languages you enable |

### Docker with your services

After creating `.env.local`, run `docker compose up --build`. Compose reads that file if present. The app uses the configured Supabase project. Add `http://localhost:3000/auth` to Supabase’s allowed redirects when testing Docker sign-in. On Render, supply the same credentials through the service’s environment settings, set `VITE_PUBLIC_SITE_URL` to the deployed origin, and add that origin’s `/auth` URL to Supabase. Deploy with the root [Dockerfile](Dockerfile) and use `/api/health` as the health-check path.

The GitHub Actions **ShilpSetu Render health check** runs every five minutes from the default branch and can also run manually. It uses the public health endpoint and needs no secrets. GitHub may delay or skip scheduled runs, so free Render instances can still go idle. A continually running free service consumes the workspace’s [free instance hours](https://render.com/docs/free#monthly-usage-limits). Review Actions minutes for private repositories and disable the workflow from the Actions tab when you no longer need it.

### Speech and AI setup

- Set `BHASHINI_INFERENCE_KEY` and the `BHASHINI_ASR_*` service IDs your project is approved to use. Follow the [BHASHINI streaming ASR guide](https://bhashini-developer-portal.bhashini.co.in/docs/api/websocket-asr-api) to select models for each enabled language. Run the streaming service on one Node instance or use sticky routing so each audio chunk reaches the instance that opened its provider socket.
- Use localhost or HTTPS and allow microphone access. Languages without configured BHASHINI service IDs can use the browser’s speech recognition when available. Typing and the original voice-note flow remain available. Some browsers send speech to their own recognition service.
- New listings start with live dictation in the app language or the language saved in the draft. Change **Spoken language** if needed. Words appear in the editor as the browser or BHASHINI recognizes them. Signed-in artisans can also choose **Detect language after recording** to have Gemini identify and transcribe an unknown language once they stop.
- Draft generation uses `GEMINI_LISTING_MODEL` (defaults to `gemini-3.5-flash-lite`) for the photo and transcript. English, Hindi, Kannada, Tamil, Telugu and Marathi dictation can prefill selling price, stock, material cost, labour, packaging and production time. Guest mode and AI failures use the transcript to fill clearly stated values. Artisans can use the original photo without running cleanup.
- The photo studio uses [U²-Net small](https://github.com/xuebinqin/U-2-Net) and ONNX Runtime Web to remove backgrounds on-device, including in guest mode. The first use loads the model and runtime from ShilpSetu. Previewing takes no upload slot. Signed-in accounts can create up to five new products per India calendar day. The [model license](public/studio-cutout-LICENSE.txt) ships with the model.
- Gemini powers listing extraction, assistant intent parsing, story drafts and chat translation. The assistant, story and translation share the coach request budget. Provider availability and API quotas depend on your account.
- Apply all Supabase migrations, including `20261129180000_artisan_draft_sync.sql`, to enable signed-in draft backup and restore. An open studio tab keeps draft edits locally during a connection loss and retries synchronization when connectivity returns. Open the app while connected first.

### Try the upgraded flows

1. Take or upload a photo, then dictate in your chosen language on the voice screen. Review the editable title, category, craft, materials, description, price and quantity. The price step can compare cost and margin with matching marketplace asking prices when comparable listings exist. Review and confirm before publishing.
2. In Studio, open **Artisan assistant**. Ask about inventory, orders and the value of accepted orders. Confirm a proposed stock change to save it. The app tracks agreed order values and does not track payments.
3. On the marketplace, use **Search by photo** to rank available listing photos by visual similarity. The query photo is processed in the browser. A published product’s craft passport link and QR open its details, including the recorded origin and maker information.
4. In Profile, open **Artisan story** to draft or edit a story, then save it. Inquiry messages can be translated on demand and read aloud. Save a signed-in listing draft, disconnect, edit it, then reconnect to see its backup status.

## How publishing works

1. An artisan records up to 60 seconds or types. The server transcribes the recording in the spoken languages. The artisan can play it back, retry transcription, and edit the text.
2. The server accepts five new listing photos per signed-in account per India calendar day. Replaying the same upload reuses its slot. Originals and studio edits are stored privately. The artisan can compare the two versions and choose which to publish.
3. The listing API compares the original photo, the selected studio version when present, and the maker’s words. It returns an editable title, description, category, craft, material and keywords. Visible disagreement is surfaced for review. The artisan confirms the details and price or writes the listing by hand.
4. Publish commits the listing and its ownership to Postgres. The marketplace reads published records and refreshes on changes. Only the selected version of a published or sold-out listing’s photo is served publicly.

Voice transcription, draft generation and Bargain Coach each have a separate daily account limit. Provider quotas apply independently. Missing Gemini credentials leave the type, original-photo and manual editing paths available.

## Verify changes

Run these checks from the repository root before opening a PR.

```sh
bun install --frozen-lockfile
bun run typecheck
bun run build
docker compose up --build
```

With a clean checkout and no `.env.local`, confirm the landing page, guest studio and marketplace load. Try a wrong URL to check the branded 404, and open [/api/health](http://localhost:3000/api/health). In the studio, verify that **Use camera** asks for camera access and the gallery button opens the file chooser. For UI changes, check a phone and a desktop viewport.

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| Port 3000 is in use | Set `SHILPSETU_HOST_PORT=3001` in the shell. In PowerShell, run `$env:SHILPSETU_HOST_PORT = '3001'`. Restart Compose and open localhost:3001. |
| Guest entry is missing | Start with no configured `.env.local` and check that `SHILPSETU_DEMO_MODE` is enabled for Compose. |
| Camera or microphone fails | Use localhost or HTTPS, grant browser permission, and check that the device has an available camera or mic. Try the gallery or typed input if needed. |
| Google returns to the wrong URL | Check the Supabase Site URL, the allowed app `/auth` URL, and Google’s Supabase callback URI. |
| AI is unavailable | Check server-side key, selected models and provider quota. Try the original photo and manual editor while restoring the service. |
| Container exits | Run `docker compose logs shilpsetu` and check the first application error. |

## Project structure

| Path | Responsibility |
| --- | --- |
| [src/routes](src/routes) | Public pages, including onboarding and the marketplace |
| [Private routes](src/routes/_authenticated) | Session-protected studio, capture, catalog, orders and profile |
| [src/routes/api](src/routes/api) | Server endpoints, including health and listing photos |
| [src/components/shilp](src/components/shilp) | App UI, shared loading and error states |
| [src/lib](src/lib) | App state, translations, AI and listing logic |
| [src/integrations/supabase](src/integrations/supabase) | Supabase clients, public config and session verification |
| [supabase/migrations](supabase/migrations) | Schema, ownership RPCs, access policies and storage setup |
| [Dockerfile](Dockerfile), [docker-compose.yml](docker-compose.yml) | Production image and local demo |
| [.github/workflows](.github/workflows) | PR verification and Docker smoke checks |
| [DESIGN.md](DESIGN.md) | Design and UX plan |

Private routes verify sessions on the server and in the browser. Ownership RPCs and database policies independently control access to private data.

## Team workflow

| Owner | Branch | Work |
| --- | --- | --- |
| `Itsmedexexplorer` | `release/platform` | Secrets, email and Google sign-in, staging deployment and final merge approval |
| `cbharshainfinity07` | `feature/voice-photo-qa` | Voice transcription and photo checks, mixed-language samples, retries and original-versus-studio accuracy |
| `Deekshith-j` | `feature/marketplace-ux` | Marketplace and inventory UX, keyboard-accessible filters, responsive layouts and listing states |

Open a pull request from your branch into `main`. Include what changed, how you tested it and screenshots for UI work. Run `bun run typecheck` and `bun run build`. Wait for a reviewer to verify the changed flow before merging.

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
