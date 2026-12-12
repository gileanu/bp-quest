import { ZodError } from "zod"

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
  }
}
export function check(
  condition: unknown,
  status: number,
  message: string
): asserts condition {
  if (!condition) throw new ApiError(status, message)
}
export function errorResponse(error: unknown): Response {
  if (error instanceof ApiError)
    return Response.json(
      { error: error.message },
      { status: error.status, headers: { "Cache-Control": "no-store" } }
    )
  if (error instanceof ZodError)
    return Response.json(
      {
        error: error.issues
          .map(
            (issue) => `${issue.path.join(".") || "request"}: ${issue.message}`
          )
          .join("; "),
      },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    )
  console.error("Festival backend error", error)
  return Response.json(
    { error: "Local demo backend failed. Check server logs." },
    { status: 500, headers: { "Cache-Control": "no-store" } }
  )
}
