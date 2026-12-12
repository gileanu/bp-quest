import { mkdir, open, readFile, rename, rm, stat } from "node:fs/promises"
import { randomUUID } from "node:crypto"
import path from "node:path"
import { createSeed } from "../seed"
import type { FestivalState, QuestProposal } from "../types"
import { ApiError } from "./errors"

export interface PrivateAsset {
  filename: string
}
export interface PrivateRender {
  ownerId: string
  filename?: string
  leaseUntil?: number
  workerId?: string
}
export interface Store {
  version: 1
  state: FestivalState
  files: Record<string, PrivateAsset>
  renders: Record<string, PrivateRender>
  conceptSongs: Record<string, string>
  usedNonces: Record<string, number>
  awards: Record<string, number>
  proposals: Record<
    string,
    { proposal: QuestProposal; approvedQuestId?: string }
  >
  rates: Record<string, number[]>
  workerHeartbeat?: number
}
export function dataDir() {
  return path.resolve(
    process.env.FESTIVAL_DATA_DIR || path.join(process.cwd(), ".data")
  )
}
export function privatePath(filename: string) {
  if (!/^[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(filename))
    throw new Error("Invalid private storage key")
  return path.join(dataDir(), "media", filename)
}
export async function ensureStorage() {
  await mkdir(path.join(dataDir(), "media"), { recursive: true, mode: 0o700 })
}
export async function atomicWrite(
  filename: string,
  contents: string | Uint8Array
) {
  const temp = `${filename}.${randomUUID()}.tmp`
  const file = await open(temp, "wx", 0o600)
  try {
    await file.writeFile(contents)
    await file.sync()
  } finally {
    await file.close()
  }
  try {
    await rename(temp, filename)
  } catch (error) {
    await rm(temp, { force: true })
    throw error
  }
  const directory = await open(path.dirname(filename), "r")
  try {
    await directory.sync()
  } finally {
    await directory.close()
  }
}
function freshStore(): Store {
  return {
    version: 1,
    state: createSeed(),
    files: {},
    renders: {},
    conceptSongs: {
      "concept-wave": "song-neon",
      "concept-neon": "song-neon",
      "concept-squad": "song-neon",
    },
    usedNonces: {},
    awards: {},
    proposals: {},
    rates: {},
  }
}
async function load(): Promise<Store> {
  try {
    const store = JSON.parse(
      await readFile(path.join(dataDir(), "state.json"), "utf8")
    ) as Store
    if (
      store.version !== 1 ||
      !store.state?.profile ||
      !store.files ||
      !store.awards
    )
      throw new Error(
        "Unsupported or corrupt local store; preserve it for recovery."
      )
    return store
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return freshStore()
    throw error
  }
}

// The directory lock is shared by Next and the external worker on ONE local host.
// Never steal a live process's lock: a timeout fails the request rather than risking XP races.
async function lock(): Promise<() => Promise<void>> {
  await ensureStorage()
  const lockPath = path.join(dataDir(), "transaction.lock")
  const deadline = Date.now() + 15_000
  while (true) {
    try {
      await mkdir(lockPath, { mode: 0o700 })
      try {
        await atomicWrite(
          path.join(lockPath, "owner.json"),
          JSON.stringify({ pid: process.pid })
        )
      } catch (error) {
        await rm(lockPath, { recursive: true, force: true })
        throw error
      }
      return () => rm(lockPath, { recursive: true, force: true })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
      try {
        const age = Date.now() - (await stat(lockPath)).mtimeMs
        if (age > 30_000) {
          let alive = true
          try {
            const owner = JSON.parse(
              await readFile(path.join(lockPath, "owner.json"), "utf8")
            ) as { pid: number }
            if (!Number.isSafeInteger(owner.pid) || owner.pid <= 0)
              throw new Error("Invalid lock owner")
            try {
              process.kill(owner.pid, 0)
            } catch (e) {
              if ((e as NodeJS.ErrnoException).code === "ESRCH") alive = false
            }
          } catch (e) {
            if ((e as NodeJS.ErrnoException).code === "ENOENT") alive = false
          }
          if (!alive) {
            // Serialize stale-lock recovery too. A rename alone has a TOCTOU race:
            // two reapers could otherwise move a new owner's directory.
            const recovery = path.join(dataDir(), "recovery.lock")
            let recovering = false
            try {
              await mkdir(recovery, { mode: 0o700 })
              recovering = true
            } catch (e) {
              if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e
            }
            if (recovering) {
              try {
                if (Date.now() - (await stat(lockPath)).mtimeMs > 30_000) {
                  let dead = false
                  try {
                    const current = JSON.parse(
                      await readFile(path.join(lockPath, "owner.json"), "utf8")
                    ) as { pid: number }
                    if (Number.isSafeInteger(current.pid) && current.pid > 0) {
                      try {
                        process.kill(current.pid, 0)
                      } catch (e) {
                        dead = (e as NodeJS.ErrnoException).code === "ESRCH"
                      }
                    }
                  } catch (e) {
                    dead = (e as NodeJS.ErrnoException).code === "ENOENT"
                  }
                  if (dead) await rm(lockPath, { recursive: true, force: true })
                }
              } finally {
                await rm(recovery, { recursive: true, force: true })
              }
            }
          }
        }
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e
      }
      if (Date.now() > deadline)
        throw new ApiError(503, "Local store is busy. Retry shortly.")
      await new Promise((resolve) =>
        setTimeout(resolve, 15 + Math.random() * 30)
      )
    }
  }
}
export async function transaction<T>(
  fn: (store: Store) => T | Promise<T>
): Promise<T> {
  const release = await lock()
  try {
    const store = await load()
    const result = await fn(store)
    await atomicWrite(path.join(dataDir(), "state.json"), JSON.stringify(store))
    return result
  } finally {
    await release()
  }
}
export function publicState(store: Store): FestivalState {
  const state = structuredClone(store.state)
  state.concepts = state.concepts.map((concept) => ({
    ...concept,
    songId: store.conceptSongs[concept.id],
  }))
  state.aiConfigured = Boolean(process.env.OPENAI_API_KEY)
  state.workerAvailable = Boolean(
    store.workerHeartbeat && Date.now() - store.workerHeartbeat < 30_000
  )
  return state
}
export function addActivity(store: Store, text: string) {
  store.state.activity.unshift({
    id: randomUUID(),
    text,
    at: new Date().toISOString(),
  })
  store.state.activity = store.state.activity.slice(0, 80)
}
export function consumeRate(
  store: Store,
  key: string,
  limit = 6,
  windowMs = 60_000
) {
  const now = Date.now()
  const recent = (store.rates[key] || []).filter((at) => now - at < windowMs)
  if (recent.length >= limit)
    throw new ApiError(429, "Demo rate limit reached. Try again in a minute.")
  store.rates[key] = [...recent, now]
}
