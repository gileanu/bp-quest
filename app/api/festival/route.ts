import { errorResponse } from "@/lib/server/errors"
import { json } from "@/lib/server/http"
import {
  createSession,
  readSession,
  sessionCookie,
} from "@/lib/server/security"
import { publicState, transaction } from "@/lib/server/store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  try {
    const existing = await readSession(request)
    const created = existing ? undefined : await createSession()
    const state = await transaction(publicState)
    return json(
      state,
      200,
      created
        ? { "Set-Cookie": sessionCookie(created.token, request) }
        : undefined
    )
  } catch (error) {
    return errorResponse(error)
  }
}
