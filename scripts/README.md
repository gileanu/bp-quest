# Beach, Please! local demo backend

**Not real authentication, not an official festival integration.** Every visitor shares the same fixed demo identities and state: attendee Alex Morgan (`alex-morgan`), IAN's manager (`ian`), Orange sponsor reviewer, festival organizer. `x-demo-role` is an intentionally insecure, client-selectable demo role switch. It is not a permission boundary against a person who can change their own header. Action ownership *within* each selected role is enforced. Session cookies are signed, expire in seven days, HttpOnly, SameSite=Strict, Secure over HTTPS. Mutations reject cross-site requests and foreign Origin values. No CORS support is provided.

## Run

Use the existing Next development/start command. All routes use the Node runtime. Zod must be an explicit dependency in the parent project's package manifest (currently transitively available). No other new dependencies are needed.

Worker, from the project root, using the same environment/data directory as Next:

```sh
bun run scripts/render-worker.ts
bun run scripts/render-worker.ts --once
bun test tests/backend.test.ts
bunx tsc --noEmit --incremental false
```

`--once` claims at most one queued job and exits, including when no work is queued. Without it, the worker polls every 1.5 seconds; SIGINT/SIGTERM stops after the current job. **Parent package script contract:** add `"worker": "bun run scripts/render-worker.ts"` to enable the requested `bun run worker`. This implementation does not edit `package.json`.

Worker status is a persisted heartbeat (fresh for 30 seconds), not a claim that a hosted worker service exists. Jobs move `queued → analyzing → rendering → completed|failed`. A 90-second renewable lease permits recovery after a crashed worker. FFmpeg execution is bounded to 120 seconds; ffprobe to 15 seconds. Each output is a real 720×1280 H.264/AAC MP4 with fast-start metadata, a locally generated bitmap title/branding overlay, a trim and audio fades. Audio, image, video and synthetic sources are supported. With no uploaded source, FFmpeg generates a labeled test-pattern/synthetic-tone demo; **Neon Nights is not an IAN recording**. BPM/mood/segments are demo placeholders, not measured audio analysis. ffprobe measures uploaded track duration only. There are no third-party music rights implied.

## HTTP contract

All state-bearing responses are `Cache-Control: no-store`. Errors are `{ "error": "message" }`, with 400 validation, 401 absent/expired session, 403 role/ownership/origin, 404 unknown ID, 409 conflict, 413 body/size limit, 415 media/content type, 416 range, 429 AI/upload/render/station rate limit, 502 AI failure, or 503 busy local store.

1. `GET /api/festival` → the **full `FestivalState` directly**, not wrapped. Sets `bp_demo_session` if absent/invalid/expired. Retain the cookie for subsequent requests. The header does not affect this shared seed.
2. `POST /api/actions`, `Content-Type: application/json`, cookie, `x-demo-role: attendee|artist|sponsor|organizer`. Body `{ "action": "acceptQuest", "payload": { "questId": "quest-stage" } }`. Role defaults to attendee; role fields in JSON are rejected. Returns `ActionResult`: `{state,message,token?,proposal?,concepts?}`. JSON is strictly validated, unknown fields rejected, body limited to 16 KiB even without Content-Length.
3. `POST /api/upload`, cookie and role header, multipart fields **exactly** `file`, `kind=audio|video|image`, `rightsConfirmed=true`. Returns status 201 `{asset,song?,state,message}`. Artist audio uploads create an IAN song; attendee uploads do not. No additional title field. Original filenames are display-only and sanitized; storage uses random keys. Limits: audio 30 MiB, video 80 MiB, image 10 MiB; the entire multipart request is streamed into bounded memory (80 MiB + 64 KiB envelope), then parsed. A declared Content-Length is checked but not trusted. Supported signatures: MP3/WAV/FLAC/Ogg/M4A, MP4/WebM, PNG/JPEG/WebP; SVG/HTML are rejected. ffprobe must decode the expected stream type. Media dimensions ≤8192 per side / 40 million pixels, audio/video duration >0 and ≤600 seconds. Rendering a trim longer than a source fails with a job error. Consent does not transfer copyright; rights remain the uploader's responsibility.
4. `GET|HEAD /api/media/{asset.id or completed renderJob.id}`, cookie required. Supports one RFC-style byte range, suffix/open-ended ranges, 206 and 416 with Content-Range. Files are resolved only through private ID mappings, never paths supplied by clients. All demo identities share media access, so `<video src>` does not need a role header. Private storage means outside `public/`, **not privacy between these shared demo users**. A missing/incomplete render returns 404.

### Actions

| Action | Payload | Role / behavior |
|---|---|---|
| `acceptQuest` | `{questId}` | attendee; capacity/deadline/status checked; repeat accept is idempotent |
| `completeQuest` | `{questId,token?,answer?}` | attendee; accepted active quest; QR or trivia only; video always forbidden |
| `demoQr` | `{questId}` | attendee; explicitly DEMO station bypass, five-minute signed token |
| `issueQr` | `{questId}` | organizer; five-minute station token for the fixed demo attendee |
| `submitContent` | `{campaignId,assetId,caption,consent:true}` | attendee; own rights-confirmed **video**, active campaign; auto-accepts associated quest; pending, no XP |
| `approveSubmission` / `rejectSubmission` | `{submissionId}` | IAN manager for IAN's non-sponsored campaigns; Orange sponsor for Orange campaigns only. Review is final; identical review is idempotent. Approval requires consent and awards video quest XP once to its creator, not the reviewer |
| `redeemReward` | `{rewardId}` | attendee; once per reward, stock and `xp-spentXp` enforced atomically; lifetime XP/leaderboard are not reduced |
| `toggleFavorite` | `{artistId}` | attendee |
| `joinSquad` / `leaveSquad` | `{}` or omitted payload | attendee; fixed `squad-coastal-crew`, no real social backend |
| `generateConcepts` | `{songId,tone?}` | artist; own IAN song; three concepts; six requests/minute shared across the artist role |
| `launchCampaign` | `{conceptId,songId,title?}` | artist; own matching concept/song; creates an active campaign and associated video quest; duplicate active launch blocked |
| `createRender` | `{songId?,assetId?,conceptId?,submissionId?,start?,duration?,title?}` | artist/attendee; own media or artist's consented campaign submission; matching concept/song; attendee songs must be shared by active campaign. No source defaults to synthetic Neon Nights. Duration 1–30 seconds, start 0–600, song trim validated immediately, other source trim at worker analysis. Rendering never awards XP |
| `generateQuest` | `{objective}` | organizer/sponsor; saved **proposal only**, six AI requests/minute per role; no active quest yet |
| `approveQuest` | `{proposal: QuestProposal}` | organizer only; resend the exact generated object. Hash-backed draft registry rejects invented/modified proposals and duplicate approvals. Video proposals get an associated Orange demo-review campaign |
| `toggleZone` | `{zoneId}` | organizer; illustrative status only, no actual crowd-control integration |

Trivia accepts `Black Sea`, `the Black Sea`, `Marea Neagră` (case-insensitive). Generated trivia quests use the same standard coastline question. QR signatures use HMAC-SHA256 with timing-safe verification, a domain distinct from sessions, five-minute expiry, fixed attendee/quest binding and a persisted single-use nonce. A replay returns 409. New tokens for a completed quest never award XP again. Rate limits use fixed role/identity keys, so obtaining a new session does not reset them.

Seed quest IDs: `quest-stage`, `quest-creator`, `quest-sponsor`, `quest-trivia`, `quest-green`, `quest-rava`. Song `song-neon`; concepts `concept-wave`, `concept-neon`, `concept-squad`; campaigns `campaign-neon`, `campaign-orange`; seed pending submissions `submission-demo-neon`, `submission-demo-orange`. Seed submissions are clearly marked synthetic storyboards, not real fan videos; they exercise review without claiming uploaded footage. Their XP goes to their own demo leaderboard identities. The attendee starts with 2450 XP and streak 3. Initial concept-wave is already launched as campaign-neon; use a different/generated concept to launch another campaign.

Festival branding uses July 9–13, 2026, Costinești. This is an **illustrative demo festival clock**: quests are open January 2026 through December 2030 so demonstrations work after the event dates. Lineup, schedules, audience counts, zones, rewards and sponsorships are demo content, not an official live integration. Images are local `/images/*` references supplied by the frontend owner.

## Persistence and operational limits

`FESTIVAL_DATA_DIR` defaults to `.data` under the working directory. It must be gitignored by the parent. Keep it outside `public/`. The store has schema version 1 and never silently resets corrupt data. All read-modify-write operations in both Next and the worker use an OS directory lock, fsynced temporary snapshots and atomic rename on one local filesystem. Private ownership, file paths, nonce use, XP ledger, rate windows and proposal registry are never included in API state. The random signing secret is persisted with mode 0600 unless `DEMO_SESSION_SECRET` (≥32 characters) is set. The media directory is mode 0700 at creation.

Not designed for multiple machines, serverless ephemeral disks, NFS, untrusted OS users, high throughput, or real users. This is a global demo state, not per-session isolation. Reads also acquire the lock/write a snapshot for simplicity. A live owner's lock is never stolen: requests time out after 15 seconds rather than risk double-awards. Dead process locks older than 30 seconds are recoverable on a later request; stale recovery itself is serialized. If a process dies while recovering a stale lock, stop all API/worker processes and inspect/remove `recovery.lock` manually. Never remove a lock while an owner is alive. To reset: stop both processes, then remove the selected data directory; all media and the generated signing secret will also be lost. Expiring session cookies will be replaced on the next festival GET.

There is no production auth, object storage, malware scanning, hardened FFmpeg sandbox, payment, festival admission, physical geolocation, real sponsor API, or background cloud service. For untrusted production uploads, use isolated resource-limited transcoding, storage quotas/retention, scanning, real auth and a relational transactional ledger. Local FFmpeg disables network input protocols but is not an OS sandbox. Media decoding is a native-code attack surface. See `database/001_reference.sql` for a **non-deployed PostgreSQL RLS design**, not an active integration.

With `OPENAI_API_KEY`, metadata/tone/objective leaves the machine for `api.openai.com` and incurs provider costs. Strict JSON-schema structured output is validated again with Zod; failures save nothing and do not silently impersonate a successful AI call. Without a key, no AI network call is made; messages and rationale label deterministic demo templates. There is no fabricated audio intelligence. The key is read only on the server.
