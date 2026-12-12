import { randomUUID } from "node:crypto"
import { processNextRender } from "../lib/server/renderer"

const workerId = randomUUID()
const once = process.argv.includes("--once")
let stopping = false
process.on("SIGINT", () => {
  stopping = true
})
process.on("SIGTERM", () => {
  stopping = true
})
console.log(
  `Festival DEMO render worker ${workerId}. ${once ? "One queued job, then exit." : "Polling the local store; Ctrl-C stops after current job."}`
)
do {
  try {
    const processed = await processNextRender(workerId)
    if (once) break
    if (!processed) await new Promise((resolve) => setTimeout(resolve, 1500))
  } catch (error) {
    console.error("Worker store failure", error)
    if (once) {
      process.exitCode = 1
      break
    }
    await new Promise((resolve) => setTimeout(resolve, 3000))
  }
} while (!stopping)
