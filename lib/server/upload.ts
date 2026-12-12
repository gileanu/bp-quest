import { randomUUID } from "node:crypto"
import { rm } from "node:fs/promises"
import { z } from "zod"
import type { MediaAsset, Song } from "../types"
import { ownerId } from "./actions"
import { ApiError, check } from "./errors"
import { boundedBody } from "./http"
import { probeMedia } from "./process"
import { requireRole, type Actor } from "./security"
import {
  addActivity,
  atomicWrite,
  consumeRate,
  ensureStorage,
  privatePath,
  publicState,
  transaction,
} from "./store"

const MB = 1024 * 1024
const LIMITS = { audio: 30 * MB, video: 80 * MB, image: 10 * MB }
export function sniffMedia(
  data: Uint8Array,
  kind: MediaAsset["kind"]
): { mime: string; ext: string } {
  const b = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  const at = (value: string, offset = 0) =>
    b.subarray(offset, offset + value.length).toString("ascii") === value
  if (kind === "image") {
    if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
      return { mime: "image/png", ext: "png" }
    if (b[0] === 255 && b[1] === 216 && b[2] === 255)
      return { mime: "image/jpeg", ext: "jpg" }
    if (at("RIFF") && at("WEBP", 8)) return { mime: "image/webp", ext: "webp" }
  }
  if (kind === "audio") {
    if (at("RIFF") && at("WAVE", 8)) return { mime: "audio/wav", ext: "wav" }
    if (at("fLaC")) return { mime: "audio/flac", ext: "flac" }
    if (at("OggS")) return { mime: "audio/ogg", ext: "ogg" }
    if (
      at("ID3") ||
      (b[0] === 255 && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) !== 0)
    )
      return { mime: "audio/mpeg", ext: "mp3" }
    if (at("ftyp", 4)) return { mime: "audio/mp4", ext: "m4a" }
  }
  if (kind === "video") {
    if (at("ftyp", 4)) return { mime: "video/mp4", ext: "mp4" }
    if (b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])))
      return { mime: "video/webm", ext: "webm" }
  }
  throw new ApiError(
    415,
    "File signature does not match a supported media type (PNG/JPEG/WebP, MP3/WAV/FLAC/Ogg/M4A, MP4/WebM)."
  )
}
export function safeFilename(name: string) {
  return (
    name
      .replace(/\\/g, "/")
      .split("/")
      .pop()!
      .normalize("NFKC")
      .replace(/[^a-zA-Z0-9._ -]/g, "_")
      .replace(/^\.+/, "")
      .trim()
      .slice(0, 120) || "upload"
  )
}
export async function handleUpload(request: Request, actor: Actor) {
  requireRole(actor, "artist", "attendee")
  await transaction((store) =>
    consumeRate(store, `upload:${ownerId(actor)}`, 12)
  )
  const contentType = request.headers.get("content-type") || ""
  check(
    contentType.startsWith("multipart/form-data;") && contentType.length < 300,
    415,
    "Use multipart/form-data with a boundary."
  )
  const bytes = await boundedBody(request, 80 * MB + 64 * 1024)
  let form: FormData
  try {
    form = await new Response(bytes as BodyInit, {
      headers: { "Content-Type": contentType },
    }).formData()
  } catch {
    throw new ApiError(400, "Malformed multipart body.")
  }
  for (const key of form.keys())
    check(
      ["file", "kind", "rightsConfirmed"].includes(key) &&
        form.getAll(key).length === 1,
      400,
      "Use exactly one file, kind and rightsConfirmed field."
    )
  check(
    form.get("rightsConfirmed") === "true",
    400,
    "rightsConfirmed must be true; only upload media you have rights to use."
  )
  const kind = z.enum(["audio", "video", "image"]).parse(form.get("kind"))
  const file = form.get("file")
  check(file instanceof File, 400, "A file is required.")
  check(
    file.size > 0 && file.size <= LIMITS[kind],
    413,
    `${kind} upload limit is ${LIMITS[kind] / MB} MB (non-empty files only).`
  )
  const buffer = new Uint8Array(await file.arrayBuffer())
  const detected = sniffMedia(buffer, kind)
  const id = `asset-${randomUUID()}`
  const filename = `${id}.${detected.ext}`
  await ensureStorage()
  await atomicWrite(privatePath(filename), buffer)
  try {
    const probe = await probeMedia(privatePath(filename))
    check(
      kind === "audio" ? probe.hasAudio : probe.hasVideo,
      400,
      "Decoded media does not match the requested kind."
    )
    check(
      probe.width <= 8192 &&
        probe.height <= 8192 &&
        probe.width * probe.height <= 40_000_000,
      400,
      "Media dimensions exceed the safe demo limit."
    )
    if (kind !== "image")
      check(
        probe.duration > 0 && probe.duration <= 600,
        400,
        "Audio/video must have a known duration of 1–600 seconds."
      )
    const name = safeFilename(file.name)
    const asset: MediaAsset = {
      id,
      name,
      mime: detected.mime,
      size: file.size,
      kind,
      ownerId: ownerId(actor),
      rightsConfirmed: true,
      createdAt: new Date().toISOString(),
    }
    let song: Song | undefined
    if (kind === "audio" && actor.role === "artist") {
      song = {
        id: `song-${randomUUID()}`,
        title: name.replace(/\.[^.]+$/, ""),
        artistId: "ian",
        filename: name,
        assetId: id,
        duration: Math.round(probe.duration * 1000) / 1000,
        bpm: 120,
        mood: "Demo placeholder — not analyzed",
        genre: "Unclassified (demo)",
        analysisMode: "demo",
        segments: [
          {
            start: 0,
            end: Math.min(15, probe.duration),
            label: "Demo opening suggestion",
            reason:
              "Duration measured with ffprobe; BPM, mood and creative segment suggestions are demo placeholders, not audio analysis.",
          },
        ],
      }
    }
    return await transaction((store) => {
      store.state.assets.unshift(asset)
      store.files[id] = { filename }
      if (song) store.state.songs.unshift(song)
      const message = song
        ? "Audio stored privately. Duration measured; BPM/mood/segments remain explicitly DEMO placeholders."
        : "Rights-confirmed media stored privately. Uploads do not award XP."
      addActivity(store, message)
      return {
        asset,
        ...(song ? { song } : {}),
        state: publicState(store),
        message,
      }
    })
  } catch (error) {
    await rm(privatePath(filename), { force: true })
    throw error
  }
}
