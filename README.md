# Beach, Please! Quest

A festival hackathon prototype connecting attendee quests, artist-led content campaigns, sponsor activations, and organizer operations. Built with Next.js 16, React 19, TypeScript, Zod, and a local FFmpeg worker.

The setting is **Beach, Please! · July 9–13, 2026 · Costinești, Romania**. This is an independent demo, not an official festival service. The demo clock keeps quests active through December 2030; lineup, schedule, attendance, and brand data are illustrative.

> **Shared demo, not production authentication.** Every visitor uses the same fixed identities and persistent state: Alex Morgan (`alex-morgan`, initially 2450 XP and a three-day streak), IAN’s manager (`ian`), the Orange sponsor reviewer, and the festival organizer. Switching roles is intentionally unrestricted. Do not expose this app as a service for real users or sensitive media.

## Run locally

Requirements: Bun, a Node.js version supported by Next.js 16, and **FFmpeg + ffprobe** for uploads, rendering, and the media tests. FFmpeg needs H.264 (`libx264`) and AAC encoding. No database or AI account is required.

```sh
bun install
cp .env.example .env.local
bun run dev
```

Open [localhost:3000](http://localhost:3000). In a **second terminal**, from the same project root:

```sh
bun run worker
```

The worker must use the same environment and data directory as Next. Without it, render jobs remain queued; the rest of the demo still works. To process at most one queued job and exit:

```sh
bun run worker --once
```

For a local production build, use `bun run build` (or `bun run build --webpack` if Turbopack IPC is blocked) followed by `bun run start`; the worker is still a separate process.

### Configuration

Start with [`.env.example`](.env.example). Keep credentials in `.env.local`, never in client code.

| Variable                       | Purpose                                                                                                                                |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `FESTIVAL_DATA_DIR`            | Persistent state, signing secret, uploads, and renders; defaults to `.data` relative to the working directory. Keep outside `public/`. |
| `DEMO_SESSION_SECRET`          | Optional signing secret, at least 32 characters. If omitted, a random secret is persisted privately in the data directory.             |
| `FFMPEG_PATH` / `FFPROBE_PATH` | Default to `/opt/homebrew/bin/ffmpeg` and `/opt/homebrew/bin/ffprobe`. Set absolute paths for other installations.                     |
| `OPENAI_API_KEY`               | Optional. Enables real concept/proposal generation; without it, clearly labeled deterministic demo templates are used.                 |
| `OPENAI_MODEL`                 | Structured-output-capable model; defaults to `gpt-4o-mini`.                                                                            |

With an AI key, song metadata and creative tone, or a quest objective, are sent to OpenAI. **Audio/video bytes are not sent or analyzed.** Provider charges and limits apply. Responses must pass strict JSON-schema output and Zod validation; failed calls report errors rather than silently substituting a successful demo result. AI actions are rate-limited server-side.

## Product areas

| Experience        | Routes                                                                                                           | Purpose                                                                                           |
| ----------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Attendee          | `/`, `/explore`, `/quests`, `/artists`, `/creator-hub`                                                           | Discover artists, accept quests, verify check-ins/trivia, and submit original campaign videos.    |
| Attendee progress | `/leaderboard`, `/rewards`, `/squad`, `/profile`, `/wrapped`                                                     | Explore demo progress, redeem rewards, and join/leave the fixed demo squad.                       |
| Artist            | `/artist`, `/artist/studio`, `/artist/campaigns`, `/artist/submissions`, `/artist/crowdcam`, `/artist/analytics` | Upload music, develop concepts, launch campaigns, review submissions, and queue vertical renders. |
| Sponsor           | `/sponsor`, `/sponsor/campaigns`, `/sponsor/quests`, `/sponsor/submissions`, `/sponsor/analytics`                | Draft activations, review Orange campaign submissions, and inspect demo participation.            |
| Organizer         | `/organizer`, `/organizer/quests`, `/organizer/live`, `/organizer/analytics`                                     | Approve generated quest proposals, issue station credentials, and toggle simulated zone status.   |

### Suggested walkthrough

1. **Attendee verification:** accept a QR quest, then use the explicitly labeled demo station token or paste a signed credential issued by the organizer. Tokens expire after five minutes and cannot be replayed. The organizer displays a real locally encoded QR. Camera scanning uses the browser’s BarcodeDetector API when available; other browsers can paste the signed token. Neither mode proves physical attendance. The coastline trivia answer is **Black Sea**.
2. **Artist-to-fan workflow:** open the artist studio, choose the seed song or upload rights-cleared audio, generate concepts, and launch an unlaunched concept. Launching creates an active campaign and linked video quest. As the attendee, upload an original video and submit with consent; return to the owning artist/sponsor review queue to approve it.
3. **Quest approval:** generate an organizer or sponsor proposal. Sponsors can save a browser-local handoff, then switch to organizer and load it. Only an organizer can publish the exact generated proposal; generation alone does not create an active quest.
4. **Real media output:** queue a valid 1–30-second trim and run the worker. Jobs progress through `queued → analyzing → rendering → completed` or `failed`. Completed MP4s can be previewed/downloaded. The seed track needs no uploaded source: its render uses synthetic demo sound and visuals.

Approval awards video quest XP **once to the creator**, not the reviewer. Uploading or rendering never awards XP. Reward redemption checks available XP (`xp - spentXp`), stock, and duplicate redemption atomically; lifetime XP remains unchanged. The two seed review submissions are labeled storyboards without uploaded fan footage and belong to other demo identities.

## Functional vs. illustrative

| Area                     | Working implementation                                                                                                                                         | Demo boundary                                                                                                                                                                               |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Quests and rewards       | Persistent acceptance, verification, one-time XP awards, final moderation decisions, balance/stock checks.                                                     | Rewards issue no real voucher, order, admission, or backstage access.                                                                                                                       |
| Identity and ownership   | Signed, expiring HttpOnly session; server-side role/action and fixed-identity ownership checks.                                                                | `x-demo-role` is client-selectable, **not authorization against a real user**. Sessions share state and media access; there is no per-user privacy boundary.                                |
| Uploads and media        | Private random storage keys, filename sanitization, bounded body reads, magic-byte/type/size checks, ffprobe stream checks, authenticated byte-range delivery. | Rights confirmation and consent are declarations, not copyright clearance or malware scanning.                                                                                              |
| Creative studio          | Optional AI concepts, campaign launch, real audio preview for uploads, measured uploaded-track duration.                                                       | Waveforms, BPM, mood, suggested segments, and concept scores are not measured audio intelligence or predicted performance. **Neon Nights is a synthetic demo track, not an IAN recording.** |
| Rendering / CrowdCam     | Local 720×1280 H.264/AAC MP4s: crop/scale, trim, generated title/branding overlay, and audio fades; audio/video/image or synthetic sources.                    | Basic single-source composition, not execution of an AI shot list. No multi-camera sync, angle selection, audio alignment, or automatic fan-POV stitching.                                  |
| Analytics and operations | Charts derived from shared state, persisted review decisions, and zone status toggles.                                                                         | Seed participation/occupancy is illustrative, not live sensors, social reach, verified impressions, or gate control.                                                                        |

Upload limits are **30 MiB audio / 80 MiB video / 10 MiB image**. Supported families: MP3, WAV, FLAC, Ogg, M4A; MP4, WebM; PNG, JPEG, WebP. Audio/video duration must be greater than zero and at most 600 seconds. Source trims must fit the media; some failures are reported during worker analysis rather than queue creation. Images are limited to 8192 pixels per side and 40 million pixels total. SVG/HTML uploads are not supported.

## Architecture

```text
Browser / role workspaces
    → Next.js Node-runtime API routes
    → Zod validation + session/role/ownership checks
    → serialized file transactions in .data/state.json

Separate Bun worker → same store/leased render queue → FFmpeg → private MP4
Optional OpenAI API → structured concepts/proposals (metadata/text only)
```

- [`lib/types.ts`](lib/types.ts): shared API/UI contract; [`lib/seed.ts`](lib/seed.ts): initial festival state.
- [`lib/server/`](lib/server): actions, signing, validation, AI, persistence, upload/media handling, and rendering.
- [`components/workspaces.tsx`](components/workspaces.tsx): artist, sponsor, and organizer workspace UI.
- [`scripts/render-worker.ts`](scripts/render-worker.ts): polling worker with renewable leases and recovery of abandoned jobs. Worker availability is a recent heartbeat, not a hosted service guarantee.
- [`database/001_reference.sql`](database/001_reference.sql): **reference PostgreSQL relational/RLS design only**. It is not an active database, applied migration, or completed production integration.

### API summary

| Endpoint              | Contract                                                                                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/festival`   | Returns the full `FestivalState` directly and bootstraps the signed demo cookie.                                                                                         |
| `POST /api/actions`   | JSON `{action,payload}`, with `x-demo-role: attendee\|artist\|sponsor\|organizer`; returns `{state,message,token?,proposal?,concepts?}`. Role defaults to attendee.      |
| `POST /api/upload`    | Multipart `file`, `kind=audio\|video\|image`, `rightsConfirmed=true`; returns `{asset,song?,state,message}`. Artist audio uploads also create a song.                    |
| `GET /api/media/[id]` | Session-required asset/completed-render delivery; supports `HEAD` and a single byte range. IDs resolve through private mappings, never client-supplied filesystem paths. |

Mutation bodies are validated server-side; action JSON is limited to 16 KiB. Errors are `{error}` with appropriate HTTP status codes. Cross-site/foreign-origin mutations are rejected. State responses are not cached. Full action payloads and security/operational details are in [`scripts/README.md`](scripts/README.md).

### Persistence and deployment limits

The API and worker share a directory lock and fsynced, atomically renamed snapshots, so separate processes on **one local filesystem** serialize mutations. State survives restarts; it is not stored only in React or browser storage. Private file mappings, nonce use, XP award records, and worker metadata are omitted from public festival state.

`.data/` is gitignored. Back it up if the demo matters. To reset, **stop both Next and the worker**, then delete the configured data directory; this removes progress, uploaded/rendered media, and the generated signing secret. Browser-local handoffs/concept bindings may also need clearing. Never delete lock files while a process is running.

This design is not for multi-machine/serverless ephemeral storage or untrusted production traffic. There is no production authentication, tenant isolation, payment/festival integration, object storage, or hardened media-processing sandbox. FFmpeg is a native-code decoder: production uploads need isolated resource-limited workers, scanning, retention/quotas, and real authentication/authorization.

## Checks

```sh
bun run test
bun run typecheck
bun run lint
```

The backend suite uses temporary storage and exercises unauthenticated/invalid requests, signed session persistence, QR expiry/replay, concurrent XP and reward mutations, approval ownership/idempotence, uploads, byte ranges, cross-process locking, and actual FFmpeg exports/worker recovery. It requires working FFmpeg/ffprobe paths. OpenAI transport is mocked in tests; no paid live AI call or reference-SQL deployment is tested. UI/browser testing is separate from this backend suite.
