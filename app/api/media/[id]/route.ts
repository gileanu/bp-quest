import { errorResponse } from "@/lib/server/errors"
import { serveMedia } from "@/lib/server/media"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
type Context = { params: Promise<{ id: string }> }
export async function GET(request: Request, context: Context) {
  try {
    const { id } = await context.params
    return await serveMedia(request, id)
  } catch (error) {
    return errorResponse(error)
  }
}
export const HEAD = GET
