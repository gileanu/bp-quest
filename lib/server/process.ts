import { spawn } from "node:child_process"
import { access } from "node:fs/promises"
import { ApiError } from "./errors"

export function ffmpegPath() {
  return process.env.FFMPEG_PATH || "/opt/homebrew/bin/ffmpeg"
}
export function ffprobePath() {
  return process.env.FFPROBE_PATH || "/opt/homebrew/bin/ffprobe"
}
export async function runProcess(
  binary: string,
  args: string[],
  timeout = 120_000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, {
      stdio: ["ignore", "pipe", "pipe"],
      shell: false,
    })
    let stdout = ""
    let stderr = ""
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      child.kill("SIGKILL")
    }, timeout)
    child.stdout.on("data", (data: Buffer) => {
      stdout = (stdout + data.toString()).slice(-128 * 1024)
    })
    child.stderr.on("data", (data: Buffer) => {
      stderr = (stderr + data.toString()).slice(-8192)
    })
    child.once("error", (error) => {
      clearTimeout(timer)
      reject(error)
    })
    child.once("close", (code) => {
      clearTimeout(timer)
      if (code === 0) resolve(stdout)
      else
        reject(
          new Error(
            timedOut
              ? "Media process timed out"
              : `Media process exited ${code}: ${stderr}`
          )
        )
    })
  })
}
export interface Probe {
  duration: number
  hasAudio: boolean
  hasVideo: boolean
  width: number
  height: number
}
export async function probeMedia(filename: string): Promise<Probe> {
  try {
    const output = await runProcess(
      ffprobePath(),
      [
        "-v",
        "error",
        "-protocol_whitelist",
        "file,pipe",
        "-show_entries",
        "format=duration:stream=codec_type,width,height,duration",
        "-of",
        "json",
        filename,
      ],
      15_000
    )
    const result = JSON.parse(output) as {
      format?: { duration?: string }
      streams?: {
        codec_type: string
        width?: number
        height?: number
        duration?: string
      }[]
    }
    const streams = result.streams || []
    const duration = Number(
      result.format?.duration ||
        streams.find((stream) => Number(stream.duration) > 0)?.duration ||
        0
    )
    const visual = streams.find((stream) => stream.codec_type === "video")
    return {
      duration: Number.isFinite(duration) ? duration : 0,
      hasAudio: streams.some((stream) => stream.codec_type === "audio"),
      hasVideo: Boolean(visual),
      width: visual?.width || 0,
      height: visual?.height || 0,
    }
  } catch (error) {
    console.error("Media probe failed", error)
    throw new ApiError(
      400,
      "Media could not be decoded. Upload a valid supported file."
    )
  }
}
export async function mediaToolsAvailable() {
  try {
    await Promise.all([access(ffmpegPath()), access(ffprobePath())])
    return true
  } catch {
    return false
  }
}
