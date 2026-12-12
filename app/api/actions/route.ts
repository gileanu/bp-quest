import { executeAction } from "@/lib/server/actions"
import { errorResponse } from "@/lib/server/errors"
import { json, readJson } from "@/lib/server/http"
import { requireActor, sameOrigin } from "@/lib/server/security"

export const runtime = "nodejs"
export async function POST(request: Request) {
  try {
    sameOrigin(request)
    const actor = await requireActor(request)
    return json(await executeAction(actor, await readJson(request)))
  } catch (error) {
    return errorResponse(error)
  }
}
