import { errorResponse } from "@/lib/server/errors"
import { json } from "@/lib/server/http"
import { requireActor, sameOrigin } from "@/lib/server/security"
import { handleUpload } from "@/lib/server/upload"

export const runtime = "nodejs"
export async function POST(request: Request) {
  try {
    sameOrigin(request)
    const actor = await requireActor(request)
    return json(await handleUpload(request, actor), 201)
  } catch (error) {
    return errorResponse(error)
  }
}
