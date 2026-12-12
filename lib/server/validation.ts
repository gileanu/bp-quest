import { z } from "zod"

export const idSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9_-]+$/)
const text = (max: number) => z.string().trim().min(1).max(max)
const questId = z.object({ questId: idSchema }).strict()
export const proposalSchema = z
  .object({
    title: text(100),
    description: text(1200),
    mechanics: z.array(text(300)).min(1).max(8),
    audience: text(300),
    rewards: text(300),
    xp: z.number().int().min(25).max(500),
    verification: z.enum(["qr", "video", "trivia"]),
    period: text(200),
    strategy: text(600),
    safety: text(600),
  })
  .strict()
export const conceptSchema = z
  .object({
    title: text(100),
    format: text(120),
    hook: text(300),
    start: z.number().min(0).max(600),
    duration: z.number().min(3).max(30),
    shots: z.array(text(300)).min(1).max(8),
    onScreenText: text(150),
    editing: text(500),
    caption: text(500),
    hashtags: z.array(text(60)).max(10),
    audience: text(200),
    platform: text(100),
    rationale: text(600),
    score: z.number().int().min(0).max(100),
  })
  .strict()
export const conceptsSchema = z
  .object({ concepts: z.array(conceptSchema).length(3) })
  .strict()
function action<const T extends string, S extends z.ZodType>(
  name: T,
  payload: S
) {
  return z.object({ action: z.literal(name), payload }).strict()
}
const empty = z.object({}).strict().default({})
export const actionSchema = z.discriminatedUnion("action", [
  action("acceptQuest", questId),
  action(
    "completeQuest",
    z
      .object({
        questId: idSchema,
        token: z.string().min(1).max(4096).optional(),
        answer: text(300).optional(),
      })
      .strict()
  ),
  action("issueQr", questId),
  action("demoQr", questId),
  action(
    "submitContent",
    z
      .object({
        campaignId: idSchema,
        assetId: idSchema,
        caption: text(1500),
        consent: z.literal(true),
      })
      .strict()
  ),
  action("approveSubmission", z.object({ submissionId: idSchema }).strict()),
  action("rejectSubmission", z.object({ submissionId: idSchema }).strict()),
  action("redeemReward", z.object({ rewardId: idSchema }).strict()),
  action("toggleFavorite", z.object({ artistId: idSchema }).strict()),
  action("joinSquad", empty),
  action("leaveSquad", empty),
  action(
    "generateConcepts",
    z.object({ songId: idSchema, tone: text(120).optional() }).strict()
  ),
  action(
    "launchCampaign",
    z
      .object({
        conceptId: idSchema,
        songId: idSchema,
        title: text(100).optional(),
      })
      .strict()
  ),
  action(
    "createRender",
    z
      .object({
        songId: idSchema.optional(),
        assetId: idSchema.optional(),
        conceptId: idSchema.optional(),
        submissionId: idSchema.optional(),
        start: z.number().min(0).max(600).optional(),
        duration: z.number().min(1).max(30).optional(),
        title: text(120).optional(),
      })
      .strict()
  ),
  action("generateQuest", z.object({ objective: text(1000) }).strict()),
  action("approveQuest", z.object({ proposal: proposalSchema }).strict()),
  action("toggleZone", z.object({ zoneId: idSchema }).strict()),
])
export type Action = z.infer<typeof actionSchema>
