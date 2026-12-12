import { randomUUID } from "node:crypto"
import { rm } from "node:fs/promises"
import type { MediaAsset, RenderJob } from "../types"
import { check } from "./errors"
import { textOverlay } from "./overlay"
import {
  ffmpegPath,
  mediaToolsAvailable,
  probeMedia,
  runProcess,
} from "./process"
import {
  addActivity,
  atomicWrite,
  privatePath,
  transaction,
  type Store,
} from "./store"

interface Claimed {
  job: RenderJob
  workerId: string
  store: Store
}
async function claim(workerId: string): Promise<Claimed | null> {
  return transaction((store) => {
    const now = Date.now()
    store.workerHeartbeat = now
    for (const job of store.state.renderJobs) {
      if (
        (job.status === "analyzing" || job.status === "rendering") &&
        (store.renders[job.id]?.leaseUntil || 0) < now
      ) {
        job.status = "queued"
        delete job.error
      }
    }
    const job = [...store.state.renderJobs]
      .reverse()
      .find((item) => item.status === "queued")
    if (!job) return null
    const meta = store.renders[job.id]
    check(meta, 500, "Render job has no private ownership record.")
    meta.workerId = workerId
    meta.leaseUntil = now + 90_000
    job.status = "analyzing"
    return {
      job: structuredClone(job),
      workerId,
      store: structuredClone(store),
    }
  })
}
function assetPath(store: Store, asset: MediaAsset) {
  const file = store.files[asset.id]
  check(file, 409, "Source media is missing from private storage.")
  return privatePath(file.filename)
}
async function render(claimed: Claimed): Promise<string> {
  const { job, store, workerId } = claimed
  const song = store.state.songs.find((item) => item.id === job.songId)
  const asset = store.state.assets.find((item) => item.id === job.assetId)
  const songAsset = song?.assetId
    ? store.state.assets.find((item) => item.id === song.assetId)
    : undefined
  const visual = asset && asset.kind !== "audio" ? asset : undefined
  const audio = songAsset || (asset?.kind === "audio" ? asset : undefined)
  const visualFile = visual ? assetPath(store, visual) : undefined
  const audioFile = audio ? assetPath(store, audio) : undefined
  const visualProbe = visualFile ? await probeMedia(visualFile) : undefined
  const audioProbe = audioFile ? await probeMedia(audioFile) : undefined
  if (visual?.kind === "video")
    check(
      visualProbe && job.start + job.duration <= visualProbe.duration + 0.1,
      400,
      "Trim exceeds source video duration."
    )
  if (audio)
    check(
      audioProbe && job.start + job.duration <= audioProbe.duration + 0.1,
      400,
      "Trim exceeds source audio duration."
    )
  const overlayName = `overlay-${randomUUID()}.png`
  const outputName = `${job.id}-${workerId}.mp4`
  const synthetic = !audioFile && !(visualProbe?.hasAudio && !song)
  await atomicWrite(
    privatePath(overlayName),
    textOverlay(
      job.title,
      synthetic
        ? "SYNTHETIC DEMO SOUNDTRACK"
        : "CREATOR MEDIA / RIGHTS CONFIRMED"
    )
  )
  try {
    const args = ["-nostdin", "-hide_banner", "-loglevel", "error", "-y"]
    if (visualFile) {
      if (visual?.kind === "image") args.push("-loop", "1")
      else args.push("-ss", String(job.start))
      args.push("-protocol_whitelist", "file,pipe", "-i", visualFile)
    } else args.push("-f", "lavfi", "-i", "testsrc2=size=720x1280:rate=30")
    let audioIndex = 0
    if (audioFile) {
      args.push(
        "-ss",
        String(job.start),
        "-protocol_whitelist",
        "file,pipe",
        "-i",
        audioFile
      )
      audioIndex = 1
    } else if (synthetic) {
      // Synthetic tones only: no commercial recordings or inferred music rights.
      args.push(
        "-f",
        "lavfi",
        "-i",
        "aevalsrc=0.16*sin(2*PI*110*t)*(0.55+0.45*sin(2*PI*2*t))+0.07*sin(2*PI*440*t):s=44100"
      )
      audioIndex = 1
    }
    const overlayIndex = audioIndex === 1 ? 2 : 1
    args.push(
      "-loop",
      "1",
      "-protocol_whitelist",
      "file,pipe",
      "-i",
      privatePath(overlayName)
    )
    args.push(
      "-filter_complex",
      `[0:v]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,setsar=1,fps=30[base];[base][${overlayIndex}:v]overlay=0:0:format=auto,format=yuv420p[v]`,
      "-map",
      "[v]",
      "-map",
      `${audioIndex}:a:0`,
      "-af",
      `afade=t=in:d=0.15,afade=t=out:st=${Math.max(0, job.duration - 0.4)}:d=0.4`,
      "-t",
      String(job.duration),
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "24",
      "-threads",
      "2",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-ar",
      "44100",
      "-movflags",
      "+faststart",
      "-map_metadata",
      "-1",
      privatePath(outputName)
    )
    await transaction((current) => {
      check(
        current.renders[job.id]?.workerId === workerId,
        409,
        "Worker lease lost."
      )
      const stored = current.state.renderJobs.find(
        (item) => item.id === job.id
      )!
      stored.status = "rendering"
    })
    await runProcess(ffmpegPath(), args, 120_000)
    const result = await probeMedia(privatePath(outputName))
    check(
      result.hasVideo &&
        result.hasAudio &&
        result.width === 720 &&
        result.height === 1280 &&
        result.duration >= job.duration - 0.2,
      500,
      "Rendered output did not pass audiovisual validation."
    )
    return outputName
  } catch (error) {
    await rm(privatePath(outputName), { force: true })
    throw error
  } finally {
    await rm(privatePath(overlayName), { force: true })
  }
}
export async function processNextRender(
  workerId = randomUUID()
): Promise<boolean> {
  const claimed = await claim(workerId)
  if (!claimed) return false
  let heartbeatBusy = false
  const heartbeat = setInterval(() => {
    if (heartbeatBusy) return
    heartbeatBusy = true
    void transaction((store) => {
      store.workerHeartbeat = Date.now()
      if (store.renders[claimed.job.id]?.workerId === workerId)
        store.renders[claimed.job.id].leaseUntil = Date.now() + 90_000
    })
      .catch((error) => console.error("Worker heartbeat failed", error))
      .finally(() => {
        heartbeatBusy = false
      })
  }, 10_000)
  try {
    check(
      await mediaToolsAvailable(),
      503,
      "FFmpeg/ffprobe unavailable. Set FFMPEG_PATH and FFPROBE_PATH."
    )
    const filename = await render(claimed)
    const saved = await transaction((store) => {
      const meta = store.renders[claimed.job.id]
      if (meta.workerId !== workerId) return false
      meta.filename = filename
      delete meta.leaseUntil
      const job = store.state.renderJobs.find(
        (item) => item.id === claimed.job.id
      )!
      job.status = "completed"
      job.completedAt = new Date().toISOString()
      addActivity(
        store,
        `Render completed: ${job.title}. Local 9:16 demo export; no XP awarded.`
      )
      return true
    })
    if (!saved) await rm(privatePath(filename), { force: true })
  } catch (error) {
    console.error(`Render ${claimed.job.id} failed`, error)
    await transaction((store) => {
      const meta = store.renders[claimed.job.id]
      if (meta.workerId !== workerId) return
      delete meta.leaseUntil
      const job = store.state.renderJobs.find(
        (item) => item.id === claimed.job.id
      )!
      job.status = "failed"
      job.error =
        error instanceof Error && error.message.startsWith("Trim exceeds")
          ? error.message
          : "Local rendering failed. Check worker logs and FFmpeg paths; uploaded media may be unsupported."
      job.completedAt = new Date().toISOString()
    })
  } finally {
    clearInterval(heartbeat)
  }
  return true
}
