import { createReadStream } from "node:fs"
import { stat } from "node:fs/promises"
import { Readable } from "node:stream"
import { check } from "./errors"
import { requireActor } from "./security"
import { privatePath, transaction } from "./store"
import { idSchema } from "./validation"

export function parseRange(
  header: string | null,
  size: number
): { start: number; end: number } | null {
  if (!header) return null
  const match = /^bytes=(\d*)-(\d*)$/.exec(header)
  check(
    match && (match[1] || match[2]),
    416,
    "Only one valid byte range is supported."
  )
  let start: number
  let end: number
  if (!match[1]) {
    const suffix = Number(match[2])
    check(
      Number.isSafeInteger(suffix) && suffix > 0,
      416,
      "Invalid byte range."
    )
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = Number(match[1])
    end = match[2] ? Number(match[2]) : size - 1
    check(
      Number.isSafeInteger(start) && Number.isSafeInteger(end),
      416,
      "Invalid byte range."
    )
    end = Math.min(end, size - 1)
  }
  check(
    start < size && start >= 0 && end >= start,
    416,
    "Byte range is outside this media file."
  )
  return { start, end }
}
export async function serveMedia(request: Request, rawId: string) {
  await requireActor(request)
  const id = idSchema.parse(rawId)
  // All demo sessions expose the same fixed identities and shared festival state.
  // There is no cross-user privacy boundary; private means non-public filesystem storage.
  const media = await transaction((store) => {
    const asset = store.state.assets.find((item) => item.id === id)
    if (asset && store.files[id])
      return { filename: store.files[id].filename, mime: asset.mime }
    const job = store.state.renderJobs.find((item) => item.id === id)
    const filename = store.renders[id]?.filename
    check(
      job?.status === "completed" && filename,
      404,
      "Media not found or render is not complete."
    )
    return { filename, mime: "video/mp4" }
  })
  const filename = privatePath(media.filename)
  let size: number
  try {
    size = (await stat(filename)).size
  } catch {
    return Response.json(
      { error: "Media file is missing from local storage." },
      { status: 404 }
    )
  }
  const headers = new Headers({
    "Content-Type": media.mime,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": "inline",
    "Cross-Origin-Resource-Policy": "same-origin",
  })
  let range: ReturnType<typeof parseRange>
  try {
    range = parseRange(request.headers.get("range"), size)
  } catch {
    headers.set("Content-Range", `bytes */${size}`)
    return new Response(null, { status: 416, headers })
  }
  const start = range?.start ?? 0
  const end = range?.end ?? size - 1
  headers.set("Content-Length", String(end - start + 1))
  if (range) headers.set("Content-Range", `bytes ${start}-${end}/${size}`)
  const body =
    request.method === "HEAD"
      ? null
      : (Readable.toWeb(
          createReadStream(filename, { start, end })
        ) as ReadableStream<Uint8Array>)
  return new Response(body, { status: range ? 206 : 200, headers })
}
