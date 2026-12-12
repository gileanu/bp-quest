import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { randomUUID } from "node:crypto"
import { GET as festival } from "../app/api/festival/route"
import { POST as actions } from "../app/api/actions/route"
import { POST as upload } from "../app/api/upload/route"
import { GET as media } from "../app/api/media/[id]/route"
import { sameOrigin, signToken } from "../lib/server/security"
import {
  atomicWrite,
  dataDir,
  privatePath,
  publicState,
  transaction,
} from "../lib/server/store"
import { processNextRender } from "../lib/server/renderer"
import { ffmpegPath, probeMedia, runProcess } from "../lib/server/process"
import { parseRange } from "../lib/server/media"
import { textOverlay } from "../lib/server/overlay"
import type {
  ActionResult,
  FestivalState,
  MediaAsset,
  QuestProposal,
} from "../lib/types"

test("same-origin validation honors the requested Host, not Next's listening hostname", () => {
  const target = "http://localhost:3107/api/actions"
  assert.doesNotThrow(() =>
    sameOrigin(
      new Request(target, {
        headers: {
          host: "127.0.0.1:3107",
          origin: "http://127.0.0.1:3107",
          "sec-fetch-site": "same-origin",
        },
      })
    )
  )
  assert.throws(() =>
    sameOrigin(
      new Request(target, {
        headers: { host: "127.0.0.1:3107", origin: "http://evil.example" },
      })
    )
  )
  assert.throws(() =>
    sameOrigin(
      new Request(target, {
        headers: {
          host: "127.0.0.1:3107",
          origin: "http://evil.example",
          "x-forwarded-host": "evil.example",
        },
      })
    )
  )
  assert.throws(() =>
    sameOrigin(
      new Request(target, {
        headers: {
          host: "127.0.0.1:3107",
          origin: "http://127.0.0.1:3107",
          "sec-fetch-site": "cross-site",
        },
      })
    )
  )
})

const URL = "http://localhost:3000"

test("file-persistent festival demo backend", async (suite) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "bp-quest-test-"))
  const savedEnv = {
    dir: process.env.FESTIVAL_DATA_DIR,
    secret: process.env.DEMO_SESSION_SECRET,
    ai: process.env.OPENAI_API_KEY,
  }
  process.env.FESTIVAL_DATA_DIR = dir
  process.env.DEMO_SESSION_SECRET =
    "test-only-secret-more-than-thirty-two-characters"
  delete process.env.OPENAI_API_KEY
  let cookie = ""
  let attendeeVideo: MediaAsset
  let artistSongId = ""
  let generatedProposal: QuestProposal

  async function act(
    action: string,
    payload: Record<string, unknown> = {},
    role = "attendee"
  ) {
    const response = await actions(
      new Request(`${URL}/api/actions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie,
          "x-demo-role": role,
        },
        body: JSON.stringify({ action, payload }),
      })
    )
    return {
      status: response.status,
      body: (await response.json()) as ActionResult & { error?: string },
    }
  }
  async function state() {
    return (await (
      await festival(
        new Request(`${URL}/api/festival`, { headers: { cookie } })
      )
    ).json()) as FestivalState
  }
  async function sendFile(
    bytes: Uint8Array,
    filename: string,
    kind: string,
    role = "attendee",
    rights = "true"
  ) {
    const form = new FormData()
    form.set("file", new File([bytes as BlobPart], filename))
    form.set("kind", kind)
    form.set("rightsConfirmed", rights)
    const response = await upload(
      new Request(`${URL}/api/upload`, {
        method: "POST",
        headers: { cookie, "x-demo-role": role },
        body: form,
      })
    )
    return { status: response.status, body: await response.json() }
  }
  try {
    await suite.test(
      "seed contract and signed HttpOnly bootstrap session",
      async () => {
        const response = await festival(new Request(`${URL}/api/festival`))
        assert.equal(response.status, 200)
        const setCookie = response.headers.get("set-cookie")!
        assert.match(setCookie, /HttpOnly/)
        assert.match(setCookie, /SameSite=Strict/)
        cookie = setCookie.split(";")[0]
        const seed = (await response.json()) as FestivalState
        assert.equal(seed.profile.name, "Alex Morgan")
        assert.equal(seed.profile.xp, 2450)
        assert.equal(seed.profile.streak, 3)
        assert.equal(seed.songs[0].artistId, "ian")
        assert.equal(seed.songs[0].analysisMode, "demo")
        assert.equal(seed.artists.length, 6)
        assert.equal(seed.concepts.length, 3)
        assert.equal(seed.campaigns.length, 2)
        assert.equal(seed.mode, "demo")
        assert.equal(seed.aiConfigured, false)
        assert.equal(seed.workerAvailable, false)
        assert.ok(
          seed.quests.some((quest) => quest.image === "/images/quest-stage.jpg")
        )
        assert.ok(!JSON.stringify(seed).includes("session-secret"))
        assert.ok(!("files" in seed))
        const repeat = await festival(
          new Request(`${URL}/api/festival`, { headers: { cookie } })
        )
        assert.equal(repeat.headers.get("set-cookie"), null)
        const persisted = JSON.parse(
          await readFile(path.join(dataDir(), "state.json"), "utf8")
        )
        assert.equal(persisted.state.profile.xp, 2450)
      }
    )

    await suite.test(
      "unauthenticated and tampered/expired sessions are rejected",
      async () => {
        const make = (session?: string) =>
          new Request(`${URL}/api/actions`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(session ? { cookie: session } : {}),
            },
            body: JSON.stringify({ action: "joinSquad" }),
          })
        assert.equal((await actions(make())).status, 401)
        assert.equal((await actions(make(`${cookie}tampered`))).status, 401)
        const expired = await signToken("session", {
          sub: "alex-morgan",
          sid: randomUUID(),
          exp: Date.now() - 1000,
        })
        assert.equal(
          (await actions(make(`bp_demo_session=${expired}`))).status,
          401
        )
        assert.equal(
          (await upload(new Request(`${URL}/api/upload`, { method: "POST" })))
            .status,
          401
        )
        assert.equal(
          (
            await media(new Request(`${URL}/api/media/foo`), {
              params: Promise.resolve({ id: "foo" }),
            })
          ).status,
          401
        )
      }
    )

    await suite.test(
      "strict validation, bounded bodies, origin and role checks",
      async () => {
        assert.equal((await act("grantXp", { xp: 99999 })).status, 400)
        assert.equal(
          (await act("acceptQuest", { questId: "quest-stage", xp: 99999 }))
            .status,
          400
        )
        assert.equal(
          (await act("acceptQuest", { questId: "../../state" })).status,
          400
        )
        assert.equal((await act("joinSquad", {}, "admin")).status, 400)
        const headers = { "Content-Type": "application/json", cookie }
        assert.equal(
          (
            await actions(
              new Request(`${URL}/api/actions`, {
                method: "POST",
                headers,
                body: "{",
              })
            )
          ).status,
          400
        )
        assert.equal(
          (
            await actions(
              new Request(`${URL}/api/actions`, {
                method: "POST",
                headers: { ...headers, origin: "https://evil.example" },
                body: '{"action":"joinSquad"}',
              })
            )
          ).status,
          403
        )
        const streamed = new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode("x".repeat(17000)))
            controller.close()
          },
        })
        assert.equal(
          (
            await actions(
              new Request(`${URL}/api/actions`, {
                method: "POST",
                headers,
                body: streamed,
              })
            )
          ).status,
          413
        )
        assert.equal(
          (await act("issueQr", { questId: "quest-stage" })).status,
          403
        )
        assert.equal(
          (await act("toggleZone", { zoneId: "zone-main" }, "artist")).status,
          403
        )
        assert.equal(
          (
            await act(
              "approveSubmission",
              { submissionId: "submission-demo-orange" },
              "artist"
            )
          ).status,
          403
        )
        assert.equal(
          (
            await act(
              "approveSubmission",
              { submissionId: "submission-demo-neon" },
              "sponsor"
            )
          ).status,
          403
        )
        assert.equal((await state()).profile.xp, 2450)
      }
    )

    await suite.test(
      "QR is quest-bound, expiring, replay-safe and XP is atomic under concurrency",
      async () => {
        assert.equal(
          (await act("acceptQuest", { questId: "quest-stage" })).status,
          200
        )
        const issued = await act("demoQr", { questId: "quest-stage" })
        assert.equal(issued.status, 200)
        assert.match(issued.body.message, /DEMO/)
        const token = issued.body.token!
        const expired = await signToken("qr", {
          questId: "quest-stage",
          userId: "alex-morgan",
          nonce: randomUUID(),
          exp: Date.now() - 1,
          demo: true,
        })
        assert.equal(
          (
            await act("completeQuest", {
              questId: "quest-stage",
              token: expired,
            })
          ).status,
          400
        )
        assert.equal(
          (
            await act("completeQuest", {
              questId: "quest-stage",
              token: `${token}X`,
            })
          ).status,
          401
        )
        await act("acceptQuest", { questId: "quest-green" })
        assert.equal(
          (await act("completeQuest", { questId: "quest-green", token }))
            .status,
          400
        )
        const results = await Promise.all(
          Array.from({ length: 8 }, () =>
            act("completeQuest", { questId: "quest-stage", token })
          )
        )
        assert.equal(
          results.filter((result) => result.status === 200).length,
          1
        )
        assert.equal(
          results.filter((result) => result.status === 409).length,
          7
        )
        assert.equal((await state()).profile.xp, 2650)
        const fresh = await act(
          "issueQr",
          { questId: "quest-stage" },
          "organizer"
        )
        assert.equal(
          (
            await act("completeQuest", {
              questId: "quest-stage",
              token: fresh.body.token,
            })
          ).status,
          200
        )
        assert.equal((await state()).profile.xp, 2650)
      }
    )

    await suite.test(
      "trivia idempotence and video cannot bypass approval",
      async () => {
        await act("acceptQuest", { questId: "quest-trivia" })
        assert.equal(
          (
            await act("completeQuest", {
              questId: "quest-trivia",
              answer: "Atlantic",
            })
          ).status,
          400
        )
        assert.equal(
          (
            await act("completeQuest", {
              questId: "quest-trivia",
              answer: "Black Sea",
            })
          ).status,
          200
        )
        assert.equal(
          (
            await act("completeQuest", {
              questId: "quest-trivia",
              answer: "Black Sea",
            })
          ).status,
          200
        )
        await act("acceptQuest", { questId: "quest-creator" })
        assert.equal(
          (
            await act("completeQuest", {
              questId: "quest-creator",
              answer: "approved",
            })
          ).status,
          403
        )
        assert.equal((await state()).profile.xp, 2750)
      }
    )

    await suite.test(
      "rewards serialize spending, prevent duplicate redemptions, preserve lifetime XP",
      async () => {
        const results = await Promise.all(
          Array.from({ length: 5 }, () =>
            act("redeemReward", { rewardId: "reward-shirt" })
          )
        )
        assert.equal(
          results.filter((result) => result.status === 200).length,
          1
        )
        assert.equal(
          results.filter((result) => result.status === 409).length,
          4
        )
        const current = await state()
        assert.equal(current.profile.xp, 2750)
        assert.equal(current.profile.spentXp, 1500)
        assert.equal(
          current.rewards.find((reward) => reward.id === "reward-shirt")!.stock,
          19
        )
        assert.equal(
          (await act("redeemReward", { rewardId: "reward-backstage" })).status,
          409
        )
        await transaction((store) => {
          store.state.rewards.find(
            (reward) => reward.id === "reward-drink"
          )!.stock = 0
        })
        assert.equal(
          (await act("redeemReward", { rewardId: "reward-drink" })).status,
          409
        )
      }
    )

    await suite.test(
      "real uploads reject false signatures/rights and create private decoded media",
      async () => {
        const bad = new TextEncoder().encode("<svg onload=alert(1)>")
        assert.equal((await sendFile(bad, "bad.png", "image")).status, 415)
        assert.equal(
          (await sendFile(bad, "bad.mp4", "video", "attendee", "false")).status,
          400
        )
        const source = path.join(dir, "test-source.mp4")
        await runProcess(
          ffmpegPath(),
          [
            "-nostdin",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=size=160x284:rate=15",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:sample_rate=44100",
            "-t",
            "4",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            source,
          ],
          30_000
        )
        const video = await sendFile(
          await readFile(source),
          "../../my-clip.mp4",
          "video"
        )
        assert.equal(video.status, 201)
        attendeeVideo = video.body.asset
        assert.equal(attendeeVideo.name, "my-clip.mp4")
        assert.equal(attendeeVideo.ownerId, "alex-morgan")
        assert.equal(attendeeVideo.mime, "video/mp4")
        assert.equal(video.body.song, undefined)
        assert.equal(video.body.state.profile.xp, 2750)
        assert.equal(
          (await sendFile(await readFile(source), "pretend.mp3", "audio"))
            .status,
          201
        ) // MP4 container with an actual audio stream is valid M4A input.
        const wav = path.join(dir, "track.wav")
        await runProcess(
          ffmpegPath(),
          [
            "-nostdin",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=220:sample_rate=44100",
            "-t",
            "5",
            wav,
          ],
          30_000
        )
        const audio = await sendFile(
          await readFile(wav),
          "original.wav",
          "audio",
          "artist"
        )
        assert.equal(audio.status, 201)
        assert.equal(audio.body.song.analysisMode, "demo")
        assert.equal(audio.body.song.duration, 5)
        assert.equal(audio.body.song.artistId, "ian")
        artistSongId = audio.body.song.id
        const tooLarge = new Request(`${URL}/api/upload`, {
          method: "POST",
          headers: {
            cookie,
            "content-type": "multipart/form-data; boundary=test",
            "content-length": String(81 * 1024 * 1024),
          },
          body: "x",
        })
        assert.equal((await upload(tooLarge)).status, 413)
      }
    )

    await suite.test(
      "consent and owner approval are required, repeated approval cannot mint XP",
      async () => {
        const payload = {
          campaignId: "campaign-neon",
          assetId: attendeeVideo.id,
          caption: "My original demo clip",
          consent: true,
        }
        assert.equal(
          (await act("submitContent", { ...payload, consent: false })).status,
          400
        )
        const submitted = await act("submitContent", payload)
        assert.equal(submitted.status, 200)
        assert.equal(submitted.body.state.profile.xp, 2750)
        const submissionId = submitted.body.state.submissions.find(
          (submission) => submission.assetId === attendeeVideo.id
        )!.id
        assert.equal((await act("submitContent", payload)).status, 409)
        assert.equal(
          (await act("approveSubmission", { submissionId }, "sponsor")).status,
          403
        )
        assert.equal(
          (await act("approveSubmission", { submissionId })).status,
          403
        )
        const approved = await Promise.all(
          Array.from({ length: 5 }, () =>
            act("approveSubmission", { submissionId }, "artist")
          )
        )
        assert.ok(approved.every((result) => result.status === 200))
        assert.equal((await state()).profile.xp, 3150)
        assert.equal(
          (await act("rejectSubmission", { submissionId }, "artist")).status,
          409
        )
        await act(
          "approveSubmission",
          { submissionId: "submission-demo-orange" },
          "sponsor"
        )
        assert.equal((await state()).profile.xp, 3150) // Demo David, not Alex, receives this award.
        assert.equal(
          (await state()).leaderboard.find(
            (person) => person.id === "demo-david"
          )!.xp,
          3350
        )
      }
    )

    await suite.test(
      "AI fallback is explicit, ownership enforced and drafts require exact organizer approval",
      async () => {
        assert.equal(
          (await act("generateConcepts", { songId: "song-neon" })).status,
          403
        )
        const concepts = await act(
          "generateConcepts",
          { songId: artistSongId, tone: "warm" },
          "artist"
        )
        assert.equal(concepts.status, 200)
        assert.equal(concepts.body.concepts!.length, 3)
        assert.match(concepts.body.message, /DEMO/)
        assert.ok(
          concepts.body.concepts!.every(
            (concept) => concept.start + concept.duration <= 5
          )
        )
        const concept = concepts.body.concepts![0]
        assert.equal(
          (
            await act(
              "launchCampaign",
              { songId: "song-neon", conceptId: concept.id },
              "artist"
            )
          ).status,
          403
        )
        const launch = await act(
          "launchCampaign",
          { songId: artistSongId, conceptId: concept.id },
          "artist"
        )
        assert.equal(launch.status, 200)
        assert.ok(
          launch.body.state.quests.some(
            (quest) => quest.campaignId === launch.body.state.campaigns[0].id
          )
        )
        assert.equal(
          (
            await act(
              "launchCampaign",
              { songId: artistSongId, conceptId: concept.id },
              "artist"
            )
          ).status,
          409
        )
        const before = (await state()).quests.length
        const generated = await act(
          "generateQuest",
          { objective: "Help fans discover emerging artists" },
          "sponsor"
        )
        assert.equal(generated.status, 200)
        assert.match(generated.body.message, /DEMO/)
        generatedProposal = generated.body.proposal!
        assert.equal((await state()).quests.length, before)
        assert.equal(
          (
            await act(
              "approveQuest",
              { proposal: generatedProposal },
              "sponsor"
            )
          ).status,
          403
        )
        assert.equal(
          (
            await act(
              "approveQuest",
              { proposal: { ...generatedProposal, xp: 500 } },
              "organizer"
            )
          ).status,
          400
        )
        assert.equal(
          (
            await act(
              "approveQuest",
              { proposal: generatedProposal },
              "organizer"
            )
          ).status,
          200
        )
        assert.equal((await state()).quests.length, before + 1)
        assert.equal(
          (
            await act(
              "approveQuest",
              { proposal: generatedProposal },
              "organizer"
            )
          ).status,
          409
        )
      }
    )

    await suite.test(
      "configured OpenAI uses strict structured output and rejects invalid model output without saving",
      async () => {
        const originalFetch = globalThis.fetch
        let calls = 0
        process.env.OPENAI_API_KEY = "test-key-never-sent-to-network"
        globalThis.fetch = (async (
          url: string | URL | Request,
          init?: RequestInit
        ) => {
          calls += 1
          assert.equal(url, "https://api.openai.com/v1/chat/completions")
          const request = JSON.parse(String(init?.body))
          assert.equal(request.response_format.type, "json_schema")
          assert.equal(request.response_format.json_schema.strict, true)
          assert.equal(
            request.response_format.json_schema.schema.additionalProperties,
            false
          )
          assert.ok(init?.signal)
          const proposal = {
            ...generatedProposal,
            title: "Structured model draft",
            xp: calls === 1 ? 125 : 99999,
          }
          return Response.json({
            choices: [
              {
                finish_reason: "stop",
                message: { content: JSON.stringify(proposal) },
              },
            ],
          })
        }) as typeof fetch
        try {
          const before = await transaction(
            (store) => Object.keys(store.proposals).length
          )
          const valid = await act(
            "generateQuest",
            { objective: "A safe staffed discovery station" },
            "organizer"
          )
          assert.equal(valid.status, 200)
          assert.match(valid.body.message, /AI draft/)
          assert.equal(
            await transaction((store) => Object.keys(store.proposals).length),
            before + 1
          )
          const invalid = await act(
            "generateQuest",
            { objective: "Another safe discovery station" },
            "organizer"
          )
          assert.equal(invalid.status, 502)
          assert.equal(
            await transaction((store) => Object.keys(store.proposals).length),
            before + 1
          )
          assert.equal(calls, 2)
        } finally {
          globalThis.fetch = originalFetch
          delete process.env.OPENAI_API_KEY
        }
      }
    )

    await suite.test("AI rate limits persist across new sessions", async () => {
      for (let i = 0; i < 5; i++)
        assert.equal(
          (
            await act(
              "generateQuest",
              { objective: `Safe demo objective ${i}` },
              "sponsor"
            )
          ).status,
          200
        )
      const fresh = await festival(new Request(`${URL}/api/festival`))
      cookie = fresh.headers.get("set-cookie")!.split(";")[0]
      assert.equal(
        (await act("generateQuest", { objective: "Over the limit" }, "sponsor"))
          .status,
        429
      )
    })

    await suite.test(
      "render ownership, real synthetic/video/image/audio FFmpeg exports, no XP",
      async () => {
        const foreignId = "asset-foreign"
        await transaction((store) => {
          store.state.assets.push({
            id: foreignId,
            name: "Other creator",
            mime: "video/mp4",
            kind: "video",
            size: 1,
            ownerId: "not-alex",
            rightsConfirmed: true,
            createdAt: new Date().toISOString(),
          })
        })
        assert.equal(
          (await act("createRender", { assetId: foreignId, duration: 1 }))
            .status,
          403
        )
        assert.equal(
          (
            await act(
              "createRender",
              { songId: "song-neon", start: 44, duration: 5 },
              "artist"
            )
          ).status,
          400
        )
        const initialXp = (await state()).profile.xp
        const image = await sendFile(
          textOverlay("Original demo image", "TEST IMAGE"),
          "image.png",
          "image"
        )
        assert.equal(image.status, 201)
        for (const [role, payload] of [
          [
            "artist",
            { songId: "song-neon", duration: 1, title: "Synthetic test" },
          ],
          [
            "attendee",
            {
              assetId: attendeeVideo.id,
              start: 1,
              duration: 1,
              title: "Real uploaded video",
            },
          ],
          [
            "attendee",
            {
              assetId: image.body.asset.id,
              duration: 1,
              title: "Still image composition",
            },
          ],
          [
            "artist",
            {
              songId: artistSongId,
              duration: 1,
              title: "Uploaded audio composition",
            },
          ],
        ] as const) {
          const queued = await act("createRender", payload, role)
          assert.equal(queued.status, 200)
          const id = queued.body.state.renderJobs[0].id
          assert.equal(queued.body.state.renderJobs[0].status, "queued")
          assert.equal(await processNextRender(), true)
          const current = await state()
          const job = current.renderJobs.find((item) => item.id === id)!
          assert.equal(job.status, "completed", job.error)
          assert.equal(current.workerAvailable, true)
          const filename = await transaction(
            (store) => store.renders[id].filename!
          )
          const probe = await probeMedia(privatePath(filename))
          assert.equal(probe.width, 720)
          assert.equal(probe.height, 1280)
          assert.equal(probe.hasAudio, true)
          const partial = await media(
            new Request(`${URL}/api/media/${id}`, {
              headers: { cookie, range: "bytes=0-31" },
            }),
            { params: Promise.resolve({ id }) }
          )
          assert.equal(partial.status, 206)
          assert.equal((await partial.arrayBuffer()).byteLength, 32)
          assert.match(partial.headers.get("content-range")!, /^bytes 0-31\//)
        }
        assert.equal((await state()).profile.xp, initialXp)
        assert.equal(await processNextRender(), false)
        const bad = await act("createRender", {
          assetId: attendeeVideo.id,
          start: 3,
          duration: 10,
        })
        const originalError = console.error
        let loggedFailure = false
        console.error = () => {
          loggedFailure = true
        }
        try {
          await processNextRender()
        } finally {
          console.error = originalError
        }
        assert.equal(loggedFailure, true)
        assert.equal(
          (await state()).renderJobs.find(
            (job) => job.id === bad.body.state.renderJobs[0].id
          )!.status,
          "failed"
        )
      }
    )

    await suite.test(
      "external worker invocation recovers a stale lease and writes a completed MP4",
      async () => {
        const queued = await act(
          "createRender",
          { songId: "song-neon", duration: 1 },
          "artist"
        )
        assert.equal(queued.status, 200)
        const id = queued.body.state.renderJobs[0].id
        await transaction((store) => {
          store.state.renderJobs.find((job) => job.id === id)!.status =
            "rendering"
          store.renders[id].workerId = "crashed-worker"
          store.renders[id].leaseUntil = Date.now() - 1000
        })
        const output = await runProcess(
          process.execPath,
          ["run", "scripts/render-worker.ts", "--once"],
          30_000
        )
        assert.match(output, /One queued job/)
        assert.equal(
          (await state()).renderJobs.find((job) => job.id === id)!.status,
          "completed"
        )
      }
    )

    await suite.test(
      "media range semantics and arbitrary paths rejected",
      async () => {
        assert.deepEqual(parseRange("bytes=-4", 10), { start: 6, end: 9 })
        assert.deepEqual(parseRange("bytes=3-", 10), { start: 3, end: 9 })
        assert.deepEqual(parseRange("bytes=0-999", 10), { start: 0, end: 9 })
        assert.throws(() => parseRange("bytes=10-", 10))
        assert.throws(() => parseRange("bytes=0-1,3-4", 10))
        const id = attendeeVideo.id
        const head = await media(
          new Request(`${URL}/api/media/${id}`, {
            method: "HEAD",
            headers: { cookie },
          }),
          { params: Promise.resolve({ id }) }
        )
        assert.equal(head.status, 200)
        assert.equal(await head.text(), "")
        const invalid = await media(
          new Request(`${URL}/api/media/${id}`, {
            headers: { cookie, range: "bytes=999999999-" },
          }),
          { params: Promise.resolve({ id }) }
        )
        assert.equal(invalid.status, 416)
        assert.match(invalid.headers.get("content-range")!, /^bytes \*\//)
        assert.equal(
          (
            await media(
              new Request(`${URL}/api/media/secret`, { headers: { cookie } }),
              { params: Promise.resolve({ id: "../../session-secret.txt" }) }
            )
          ).status,
          400
        )
      }
    )

    await suite.test(
      "mutations serialize across independent Bun processes",
      async () => {
        const before = (await state()).profile.streak
        const script =
          "const {transaction}=await import('./lib/server/store.ts');for(let i=0;i<8;i++)await transaction(s=>{s.state.profile.streak+=1});"
        await Promise.all([
          runProcess(process.execPath, ["-e", script], 30_000),
          runProcess(process.execPath, ["-e", script], 30_000),
        ])
        assert.equal((await state()).profile.streak, before + 16)
        await atomicWrite(path.join(dir, "atomic-check.txt"), "persisted")
        assert.equal(
          await readFile(path.join(dir, "atomic-check.txt"), "utf8"),
          "persisted"
        )
        assert.equal(
          (await transaction(publicState)).profile.streak,
          before + 16
        )
      }
    )
    await suite.test(
      "generated signing secret survives across API processes",
      async () => {
        delete process.env.DEMO_SESSION_SECRET
        const response = await festival(new Request(`${URL}/api/festival`))
        assert.equal(response.status, 200)
        const token = response.headers
          .get("set-cookie")!
          .split(";")[0]
          .split("=")[1]
        const secret = await readFile(
          path.join(dir, "session-secret.txt"),
          "utf8"
        )
        assert.ok(secret.length >= 32)
        const script =
          "const {verifyToken}=await import('./lib/server/security.ts');const session=await verifyToken('session',process.argv.at(-1));if(session.sub!=='alex-morgan')throw new Error('Wrong fixed identity');"
        await runProcess(process.execPath, ["-e", script, token], 30_000)
      }
    )
  } finally {
    if (savedEnv.dir === undefined) delete process.env.FESTIVAL_DATA_DIR
    else process.env.FESTIVAL_DATA_DIR = savedEnv.dir
    if (savedEnv.secret === undefined) delete process.env.DEMO_SESSION_SECRET
    else process.env.DEMO_SESSION_SECRET = savedEnv.secret
    if (savedEnv.ai === undefined) delete process.env.OPENAI_API_KEY
    else process.env.OPENAI_API_KEY = savedEnv.ai
    await rm(dir, { recursive: true, force: true })
  }
})
