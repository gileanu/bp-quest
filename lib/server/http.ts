import { ApiError, check } from "./errors"

export async function boundedBody(
  request: Request | Response,
  max: number
): Promise<Uint8Array> {
  const length = request.headers.get("content-length")
  if (length !== null)
    check(
      /^\d+$/.test(length) && Number(length) <= max,
      413,
      `Request exceeds ${max} bytes.`
    )
  const reader = request.body?.getReader()
  if (!reader) return new Uint8Array()
  const chunks: Uint8Array[] = []
  let total = 0
  let timedOut = false
  const deadline = setTimeout(() => {
    timedOut = true
    void reader.cancel("Body read deadline").catch(() => {})
  }, 30_000)
  let finished = false
  try {
    while (true) {
      const { value, done } = await reader.read()
      check(!timedOut, 408, "Request body read timed out.")
      if (done) {
        finished = true
        break
      }
      total += value.byteLength
      if (total > max) {
        await reader.cancel()
        throw new ApiError(413, `Request exceeds ${max} bytes.`)
      }
      chunks.push(value)
    }
    const output = new Uint8Array(total)
    let offset = 0
    for (const chunk of chunks) {
      output.set(chunk, offset)
      offset += chunk.length
    }
    return output
  } finally {
    clearTimeout(deadline)
    if (!finished) await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
export async function readJson(
  request: Request,
  max = 16 * 1024
): Promise<unknown> {
  check(
    request.headers.get("content-type")?.split(";")[0].trim() ===
      "application/json",
    415,
    "Use Content-Type: application/json."
  )
  try {
    return JSON.parse(new TextDecoder().decode(await boundedBody(request, max)))
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(400, "Malformed JSON body.")
  }
}
export function json(value: unknown, status = 200, headers?: HeadersInit) {
  const result = new Headers(headers)
  result.set("Cache-Control", "no-store")
  result.set("X-Content-Type-Options", "nosniff")
  return Response.json(value, { status, headers: result })
}
