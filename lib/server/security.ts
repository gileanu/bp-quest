import {
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { z } from "zod"
import type { Role } from "../types"
import { DEMO_ATTENDEE_ID } from "../seed"
import { check } from "./errors"
import { atomicWrite, dataDir, transaction } from "./store"

export const COOKIE_NAME = "bp_demo_session"
const roles = z.enum(["attendee", "artist", "sponsor", "organizer"])
export interface DemoSession {
  sub: typeof DEMO_ATTENDEE_ID
  sid: string
  exp: number
}
export interface Actor {
  role: Role
  userId: string
  sessionId: string
}
let secretCache: { dir: string; value: string } | undefined
async function secret() {
  if (process.env.DEMO_SESSION_SECRET) {
    check(
      process.env.DEMO_SESSION_SECRET.length >= 32,
      503,
      "DEMO_SESSION_SECRET must contain at least 32 characters."
    )
    return process.env.DEMO_SESSION_SECRET
  }
  const dir = dataDir()
  if (secretCache?.dir === dir) return secretCache.value
  const value = await transaction(async () => {
    const file = path.join(dir, "session-secret.txt")
    try {
      return await readFile(file, "utf8")
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e
      const generated = randomBytes(48).toString("base64url")
      await atomicWrite(file, generated)
      return generated
    }
  })
  secretCache = { dir, value }
  return value
}
function signature(value: string, key: string) {
  return createHmac("sha256", key).update(value).digest()
}
export async function signToken(kind: "session" | "qr", payload: unknown) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url")
  return `${body}.${signature(`${kind}:${body}`, await secret()).toString("base64url")}`
}
export async function verifyToken(
  kind: "session" | "qr",
  token: string
): Promise<unknown> {
  check(token.length <= 4096, 401, "Invalid or expired demo token.")
  const parts = token.split(".")
  check(
    parts.length === 2 && /^[A-Za-z0-9_-]+$/.test(parts[1]),
    401,
    "Invalid or expired demo token."
  )
  const expected = signature(`${kind}:${parts[0]}`, await secret())
  const supplied = Buffer.from(parts[1], "base64url")
  check(
    supplied.length === expected.length && timingSafeEqual(expected, supplied),
    401,
    "Invalid or expired demo token."
  )
  try {
    return JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"))
  } catch {
    throw new Error("Invalid signed payload")
  }
}
const sessionSchema = z
  .object({
    sub: z.literal(DEMO_ATTENDEE_ID),
    sid: z.string().uuid(),
    exp: z.number().int().positive(),
  })
  .strict()
export async function createSession() {
  const session: DemoSession = {
    sub: DEMO_ATTENDEE_ID,
    sid: randomUUID(),
    exp: Date.now() + 7 * 86400_000,
  }
  return { session, token: await signToken("session", session) }
}
export async function readSession(
  request: Request
): Promise<DemoSession | null> {
  const cookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((value) => value.trim())
    .find((value) => value.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1)
  if (!cookie) return null
  try {
    const parsed = sessionSchema.safeParse(await verifyToken("session", cookie))
    return parsed.success && parsed.data.exp > Date.now() ? parsed.data : null
  } catch {
    return null
  }
}
export async function requireActor(request: Request): Promise<Actor> {
  const session = await readSession(request)
  check(
    session,
    401,
    "Start the demo with GET /api/festival first. This is not real authentication."
  )
  const role = roles.safeParse(request.headers.get("x-demo-role") || "attendee")
  check(
    role.success,
    400,
    "x-demo-role must be attendee, artist, sponsor or organizer."
  )
  return { role: role.data, userId: session.sub, sessionId: session.sid }
}
export function requireRole(actor: Actor, ...allowed: Role[]) {
  check(
    allowed.includes(actor.role),
    403,
    `This action requires demo role: ${allowed.join(" or ")}.`
  )
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin")
  check(
    request.headers.get("sec-fetch-site") !== "cross-site",
    403,
    "Cross-site demo mutations are not allowed."
  )
  // Next can normalize request.url to its listening hostname (e.g. localhost),
  // while the browser legitimately used 127.0.0.1. Host is the browser's request
  // target; never accept an arbitrary X-Forwarded-Host as a CSRF allowlist.
  const url = new URL(request.url)
  const host = request.headers.get("host")
  const expectedOrigin = host ? `${url.protocol}//${host}` : url.origin
  check(
    !origin || origin === expectedOrigin,
    403,
    "Cross-origin demo mutations are not allowed."
  )
}
export function sessionCookie(token: string, request: Request) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : ""
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800${secure}`
}
const qrSchema = z
  .object({
    questId: z.string(),
    userId: z.literal(DEMO_ATTENDEE_ID),
    nonce: z.string().uuid(),
    exp: z.number().int(),
    demo: z.boolean(),
  })
  .strict()
export async function issueQuestToken(questId: string, demo: boolean) {
  return signToken("qr", {
    questId,
    userId: DEMO_ATTENDEE_ID,
    nonce: randomUUID(),
    exp: Date.now() + 5 * 60_000,
    demo,
  })
}
export async function verifyQuestToken(token: string) {
  const parsed = qrSchema.safeParse(await verifyToken("qr", token))
  check(
    parsed.success &&
      parsed.data.exp > Date.now() &&
      parsed.data.exp <= Date.now() + 5 * 60_000 + 5000,
    400,
    "QR token expired or invalid; request a fresh station token."
  )
  return parsed.data
}
