"use client"

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import Link from "next/link"
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  AudioLines,
  Check,
  CheckCheck,
  ChevronRight,
  Clapperboard,
  Clock3,
  Copy,
  Film,
  FlaskConical,
  Lightbulb,
  LoaderCircle,
  MapPin,
  Megaphone,
  Music2,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Users,
  Waves,
  X,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type {
  Act,
  Campaign,
  CreativeConcept,
  FestivalState,
  Notify,
  QuestProposal,
  Role,
  Song,
  WorkspaceProps,
} from "@/lib/types"
import { DEMO_ARTIST_ID, DEMO_SPONSOR } from "@/lib/seed"
import { StationQr } from "@/components/station-qr"
import "./workspaces.css"

const media = (id: string) => `/api/media/${encodeURIComponent(id)}`
const number = (value: number) => value.toLocaleString("en-US")
const clock = (value: number) =>
  `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, "0")}`
const inProgress = (status: string) =>
  ["queued", "analyzing", "rendering"].includes(status)
type ViewProps = WorkspaceProps & { role: Role; busy: boolean }

function Status({
  children,
  tone = "neutral",
}: {
  children: ReactNode
  tone?: string
}) {
  return (
    <span className={`w-status w-status-${tone}`}>
      <i />
      {children}
    </span>
  )
}
function Panel({
  title,
  eyebrow,
  extra,
  children,
  className = "",
}: {
  title: string
  eyebrow?: string
  extra?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`w-panel ${className}`}>
      <header className="w-panel-head">
        <div>
          {eyebrow && <span className="w-eyebrow">{eyebrow}</span>}
          <h2>{title}</h2>
        </div>
        {extra}
      </header>
      {children}
    </section>
  )
}
function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="w-empty">
      <Clapperboard size={27} />
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  )
}
function Stat({
  label,
  value,
  detail,
  icon,
}: {
  label: string
  value: string | number
  detail: string
  icon: ReactNode
}) {
  return (
    <div className="w-stat">
      <div className="w-between">
        <span>{label}</span>
        {icon}
      </div>
      <strong>{typeof value === "number" ? number(value) : value}</strong>
      <small>{detail}</small>
    </div>
  )
}
async function copy(text: string, notify: Notify) {
  try {
    await navigator.clipboard.writeText(text)
    notify("Copied to clipboard.", "success")
  } catch {
    notify("Clipboard unavailable. Select and copy the text manually.", "error")
  }
}
function ownedCampaigns(state: FestivalState, role: Role) {
  return state.campaigns.filter(
    (c) =>
      role === "organizer" ||
      (role === "sponsor"
        ? c.sponsor === DEMO_SPONSOR
        : c.artistId === DEMO_ARTIST_ID && !c.sponsor)
  )
}

export function Workspaces({
  role,
  section,
  ...props
}: WorkspaceProps & { role: Role; section: string }) {
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const pending = props.state.renderJobs.some((job) => inProgress(job.status))
  const refreshRef = useRef(props.refresh)
  useEffect(() => {
    refreshRef.current = props.refresh
  }, [props.refresh])
  useEffect(() => {
    if (!pending) return
    let refreshing = false
    const timer = window.setInterval(async () => {
      if (refreshing) return
      refreshing = true
      try {
        await refreshRef.current()
      } catch {
        /* Parent owns refresh error reporting. */
      } finally {
        refreshing = false
      }
    }, 4000)
    return () => window.clearInterval(timer)
  }, [pending])
  const act: Act = async (action, payload) => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      return await props.act(action, payload)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  const view = { ...props, act, role, busy }
  const page = section.split("/").filter(Boolean).pop() || "overview"
  const isArtist = role === "artist"
  const isStudio = isArtist && ["studio", "campaigns"].includes(page)
  const isReview =
    ["submissions", "review", "content"].includes(page) && role !== "organizer"
  const isLab = isArtist && page === "crowdcam"
  const isGenerator =
    !isArtist &&
    ["quests", "generator", "ai", "ai-quests", "campaigns"].includes(page)
  const title = isStudio
    ? "Your sound. Their next story."
    : isReview
      ? "Great stories start with your approval."
      : isLab
        ? "One crowd. A thousand perspectives."
        : isGenerator
          ? "Turn an objective into an experience."
          : role === "organizer"
            ? "The festival, in focus."
            : role === "sponsor"
              ? "Make your presence mean more."
              : page === "analytics"
                ? "Beyond the headline numbers."
                : "Your next wave starts here."
  return (
    <div className="w-workspace">
      <div className="w-breadcrumb">
        {isArtist
          ? "IAN · Artist workspace"
          : role === "sponsor"
            ? "Orange · Partner workspace"
            : "Festival operations"}
        <ChevronRight size={12} />
        <span>{page === role ? "Overview" : page.replaceAll("-", " ")}</span>
      </div>
      <header className="w-page-head">
        <div>
          <span className="w-eyebrow">
            BEACH, PLEASE! /{" "}
            {role === "organizer"
              ? "CONTROL ROOM"
              : isArtist
                ? "CREATOR SUITE"
                : "PARTNER INTELLIGENCE"}
          </span>
          <h1>{title}</h1>
          <p>
            {isArtist
              ? "From the first idea to a fan-made moment. Keep every part of the process moving."
              : role === "sponsor"
                ? "Build better activations with consent-led content and transparent reporting."
                : "A shared view of quests, capacity, and the experiences connecting them."}
          </p>
        </div>
        <Status tone="lime">Demo workspace</Status>
      </header>
      {isStudio ? (
        <Studio {...view} />
      ) : isReview ? (
        <Reviews {...view} />
      ) : isLab ? (
        <CrowdCam {...view} />
      ) : isGenerator ? (
        <>
          <QuestBuilder key={role} {...view} />
          {role === "organizer" ? (
            <QuestInventory {...view} />
          ) : (
            <CampaignList {...view} />
          )}
        </>
      ) : (
        <>
          <Overview {...view} analytics={page === "analytics"} />
          {role === "organizer" ? (
            <>
              <Operations {...view} />
              <QuestBuilder key={role} {...view} />
            </>
          ) : (
            <CampaignList {...view} />
          )}
        </>
      )}
      <footer className="w-disclaimer">
        <FlaskConical size={14} />
        Shared local demo · July 9–13, 2026, Costinești · Seed counts are
        illustrative, not live festival telemetry. Demo roles are not production
        authentication.
      </footer>
    </div>
  )
}

function Overview({
  state,
  role,
  analytics,
}: ViewProps & { analytics: boolean }) {
  const campaigns = ownedCampaigns(state, role)
  const submissions = state.submissions.filter((s) =>
    campaigns.some((c) => c.id === s.campaignId)
  )
  const quests = state.quests.filter(
    (q) => role === "organizer" || campaigns.some((c) => c.questId === q.id)
  )
  const joined = quests.reduce((sum, q) => sum + q.participants, 0)
  const approved = submissions.filter((s) => s.status === "approved").length
  const pending = submissions.filter((s) => s.status === "pending").length
  const chart = campaigns.map((c) => ({
    name: c.title.length > 21 ? `${c.title.slice(0, 21)}…` : c.title,
    Joined: state.quests.find((q) => q.id === c.questId)?.participants || 0,
    Submitted: submissions.filter((s) => s.campaignId === c.id).length,
    Approved: submissions.filter(
      (s) => s.campaignId === c.id && s.status === "approved"
    ).length,
  }))
  const occupancy = state.zones.reduce((sum, z) => sum + z.occupancy, 0)
  return (
    <>
      {!analytics && (
        <section className="w-hero">
          <div>
            <Status tone="purple">
              {role === "artist"
                ? "FROM SOUND TO STORY"
                : role === "sponsor"
                  ? "EXPERIENCES > IMPRESSIONS"
                  : "DEMO FESTIVAL CLOCK"}
            </Status>
            <h2>
              {role === "artist"
                ? "Don't just release it.\nLet them create with it."
                : role === "sponsor"
                  ? "Less noise.\nMore real participation."
                  : "Big energy.\nA clear picture."}
            </h2>
            <p>
              {role === "artist"
                ? "Upload a track, find your moment, and put a creative brief in your fans' hands."
                : role === "sponsor"
                  ? "Give festivalgoers a reason to connect. Every reported submission comes from this workspace's actual state."
                  : "Illustrative crowd counts and real demo actions, together in one operations workspace."}
            </p>
            <Link
              className="w-link-button"
              href={`/${role}/${role === "artist" ? "studio" : "quests"}`}
            >
              <Plus size={16} />
              {role === "artist" ? "Open creative studio" : "Create a quest"}
              <ArrowRight size={15} />
            </Link>
          </div>
          <div className="w-record-art" aria-hidden="true">
            <span>BEACH, PLEASE!</span>
            <Waves size={84} strokeWidth={1} />
            <strong>
              {role === "artist" ? "SOUND\nIN MOTION." : "MAKE\nMOMENTS."}
            </strong>
            <small>09—13 JUL / COSTINEȘTI</small>
          </div>
        </section>
      )}
      <div className="w-stats">
        <Stat
          label={role === "organizer" ? "Zone occupancy" : "Quest participants"}
          value={role === "organizer" ? occupancy : joined}
          detail={
            role === "organizer"
              ? "Simulated counts · not sensors"
              : "Seed demo baseline + accepted quests"
          }
          icon={<Users size={17} />}
        />
        <Stat
          label="Active quests"
          value={quests.filter((q) => q.status === "active").length}
          detail={
            role === "organizer"
              ? "Across the demo festival"
              : "Linked to your campaigns"
          }
          icon={<Megaphone size={17} />}
        />
        <Stat
          label="Awaiting review"
          value={pending}
          detail="Includes labeled seed storyboards"
          icon={<Clock3 size={17} />}
        />
        <Stat
          label="Approved content"
          value={approved}
          detail="Actual review decisions · not views"
          icon={<CheckCheck size={17} />}
        />
      </div>
      <div className="w-grid-two">
        <Panel
          title="Participation, not impressions"
          eyebrow="OPERATIONAL SNAPSHOT"
          extra={<Status>Demo-state chart</Status>}
        >
          <p className="w-note">
            Current campaign counts. Participant totals include seeded demo
            baselines; submissions and approvals reflect stored records. This is
            not a historical or reach report.
          </p>
          <div className="w-chart">
            {chart.length ? (
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                initialDimension={{ width: 640, height: 260 }}
              >
                <BarChart
                  data={chart}
                  accessibilityLayer
                  margin={{ top: 18, right: 8, left: -20, bottom: 8 }}
                >
                  <CartesianGrid stroke="#2c2d30" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: "#a1a1aa", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: "#a1a1aa", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "#ffffff06" }}
                    contentStyle={{
                      background: "#191a1d",
                      border: "1px solid #2c2d30",
                      borderRadius: 10,
                      color: "#f4f4f5",
                    }}
                  />
                  <Bar
                    dataKey="Joined"
                    fill="#d6fa54"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={34}
                  />
                  <Bar
                    dataKey="Submitted"
                    fill="#a78bfa"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={34}
                  />
                  <Bar
                    dataKey="Approved"
                    fill="#65bba4"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={34}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Empty title="Your first activation starts here">
                Create a quest to begin collecting participation data.
              </Empty>
            )}
          </div>
          <div className="w-legend">
            <span>
              <i />
              Joined
            </span>
            <span>
              <i />
              Submitted
            </span>
            <span>
              <i />
              Approved
            </span>
          </div>
        </Panel>
        <Panel title="Workspace activity" eyebrow="THE LATEST">
          <div className="w-activity">
            {state.activity.slice(0, 5).map((item) => (
              <div key={item.id}>
                <span className="w-activity-dot">
                  <Activity size={13} />
                </span>
                <div>
                  <p>{item.text}</p>
                  <small>
                    {new Date(item.at).toLocaleString("en-GB", {
                      timeZone: "Europe/Bucharest",
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    · Bucharest
                  </small>
                </div>
              </div>
            ))}
          </div>
          <div className="w-callout">
            <ShieldCheck size={18} />
            <p>
              No invented reach, ROI, or audience attribution. Decisions and
              counts come from the shared demo state.
            </p>
          </div>
        </Panel>
      </div>
    </>
  )
}

function CampaignList({ state, role }: ViewProps) {
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState("all")
  const [selected, setSelected] = useState<Campaign | null>(null)
  const campaigns = ownedCampaigns(state, role).filter(
    (c) =>
      (filter === "all" || c.status === filter) &&
      `${c.title} ${c.brief}`.toLowerCase().includes(query.toLowerCase())
  )
  const current = state.campaigns.find((c) => c.id === selected?.id)
  const quest = state.quests.find((q) => q.id === current?.questId)
  return (
    <Panel
      title="Your campaigns"
      eyebrow="IDEAS OUT IN THE WORLD"
      extra={
        <span className="w-muted">
          {ownedCampaigns(state, role).length} total
        </span>
      }
    >
      <div className="w-toolbar">
        <div className="w-tabs" aria-label="Campaign status">
          {["all", "active", "draft", "completed"].map((value) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={filter === value ? "w-tab-active" : ""}
            >
              {value}
            </button>
          ))}
        </div>
        <Input
          className="w-input w-search"
          aria-label="Search campaigns"
          placeholder="Search campaigns…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="w-campaign-list">
        {campaigns.length ? (
          campaigns.map((c) => {
            const q = state.quests.find((q) => q.id === c.questId)
            const submissions = state.submissions.filter(
              (s) => s.campaignId === c.id
            )
            return (
              <article className="w-campaign" key={c.id}>
                <div
                  className={`w-campaign-icon ${c.sponsor ? "w-orange" : ""}`}
                >
                  <Megaphone size={23} />
                </div>
                <div className="w-campaign-main">
                  <div className="w-inline">
                    <h3>{c.title}</h3>
                    <Status tone={c.status === "active" ? "lime" : "neutral"}>
                      {c.status}
                    </Status>
                  </div>
                  <p>{c.brief}</p>
                  <div className="w-meta">
                    <span>
                      <Users size={12} />
                      {q ? number(q.participants) : 0} /{" "}
                      {number(c.maxParticipants)} participants
                    </span>
                    <span>
                      <Film size={12} />
                      {submissions.length} submissions
                    </span>
                    <span>{c.xp} XP / creator</span>
                  </div>
                </div>
                <Button
                  className="w-btn w-btn-quiet"
                  onClick={() => setSelected(c)}
                >
                  View brief
                  <ArrowRight size={14} />
                </Button>
              </article>
            )
          })
        ) : (
          <Empty title="No matching campaigns">
            Try another filter, or launch a concept from the studio.
          </Empty>
        )}
      </div>
      <Dialog
        open={!!current}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
      >
        <DialogContent className="w-dialog">
          <DialogHeader>
            <DialogTitle>{current?.title}</DialogTitle>
            <DialogDescription>
              Campaign brief and attendee quest
            </DialogDescription>
          </DialogHeader>
          {current && (
            <>
              <p>{current.brief}</p>
              <div className="w-detail-grid">
                <div>
                  <small>Creator reward</small>
                  <strong>{current.xp} XP</strong>
                </div>
                <div>
                  <small>Participation limit</small>
                  <strong>{number(current.maxParticipants)}</strong>
                </div>
                <div>
                  <small>Deadline</small>
                  <strong>
                    {new Date(current.deadline).toLocaleDateString("en-GB", {
                      timeZone: "UTC",
                    })}
                  </strong>
                </div>
                <div>
                  <small>Quest status</small>
                  <strong>{quest?.status || "No linked quest"}</strong>
                </div>
              </div>
              <div className="w-callout">
                <ShieldCheck size={19} />
                <p>{current.permissions}</p>
              </div>
              {quest && (
                <div>
                  <h3>{quest.title}</h3>
                  <ul className="w-list">
                    {quest.requirements.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
              <Link
                className="w-link-button"
                href={`/${role}/${role === "organizer" ? "quests" : "submissions"}`}
              >
                Open{" "}
                {role === "organizer" ? "quest management" : "review queue"}
                <ArrowRight size={15} />
              </Link>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Panel>
  )
}

function UploadBox({
  kind,
  role,
  notify,
  refresh,
  onUploaded,
}: Pick<ViewProps, "role" | "notify" | "refresh"> & {
  kind: "audio" | "video"
  onUploaded: (result: { asset: { id: string }; song?: Song }) => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const [rights, setRights] = useState(false)
  const [uploading, setUploading] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const uploadingRef = useRef(false)
  const max = kind === "audio" ? 30 : 80
  function choose(value?: File) {
    if (!value || uploadingRef.current) return
    if (value.size > max * 1024 * 1024) {
      notify(`Choose a file under ${max} MiB.`, "error")
      return
    }
    setFile(value)
    setRights(false)
  }
  async function upload() {
    if (!file || !rights || uploadingRef.current) return
    uploadingRef.current = true
    setUploading(true)
    try {
      const form = new FormData()
      form.append("file", file)
      form.append("kind", kind)
      form.append("rightsConfirmed", "true")
      const response = await fetch("/api/upload", {
        method: "POST",
        headers: { "x-demo-role": role },
        body: form,
        credentials: "same-origin",
        signal: AbortSignal.timeout(120000),
      })
      const result = await response.json()
      if (!response.ok)
        throw new Error(result.error || "Upload failed. Please try again.")
      if (!result.asset?.id)
        throw new Error("The upload response did not include a media asset.")
      onUploaded(result)
      setFile(null)
      setRights(false)
      if (input.current) input.current.value = ""
      notify(result.message || "Media uploaded.", "success")
      try {
        await refresh()
      } catch {
        notify(
          "Media saved, but the workspace could not refresh. Reload to see it.",
          "info"
        )
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "Upload failed.", "error")
    } finally {
      uploadingRef.current = false
      setUploading(false)
    }
  }
  return (
    <div className="w-upload">
      <label
        className="w-dropzone"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          choose(e.dataTransfer.files[0])
        }}
      >
        <UploadCloud size={29} />
        <strong>
          {file
            ? file.name
            : kind === "audio"
              ? "Drop your next big track"
              : "Bring your own perspective"}
        </strong>
        <span>
          {file
            ? `${(file.size / 1024 / 1024).toFixed(1)} MiB · click to replace`
            : "Drag a file here, or click to browse"}
        </span>
        <input
          ref={input}
          type="file"
          accept={kind === "audio" ? ".mp3,.wav,.flac,.ogg,.m4a" : ".mp4,.webm"}
          disabled={uploading}
          onChange={(e) => choose(e.target.files?.[0])}
          aria-label={`Select ${kind} file`}
        />
      </label>
      <label className="w-consent">
        <input
          type="checkbox"
          checked={rights}
          disabled={uploading}
          onChange={(e) => setRights(e.target.checked)}
        />
        <span>
          I own or have permission to use this{" "}
          {kind === "audio" ? "music" : "footage"}, including the people
          featured.
        </span>
      </label>
      <Button
        className="w-btn"
        disabled={!file || !rights || uploading}
        onClick={upload}
      >
        {uploading ? (
          <LoaderCircle className="w-spin" size={16} />
        ) : (
          <UploadCloud size={16} />
        )}
        {uploading
          ? "Uploading & validating…"
          : `Upload ${kind === "audio" ? "track" : "clip"}`}
      </Button>
      <p className="w-note">
        {kind === "audio"
          ? "MP3, WAV, FLAC, Ogg, M4A · 30 MiB max. Duration is probed; waveform, mood and segments are demo suggestions, not measured audio analysis."
          : "MP4, WebM · 80 MiB max. Up to 10 minutes. Consent does not transfer copyright."}{" "}
        Media is shared across demo roles, not private to you.
      </p>
    </div>
  )
}

const CONCEPT_KEY = "bp-quest:concept-songs"
function conceptSnapshot() {
  try {
    return localStorage.getItem(CONCEPT_KEY) || "{}"
  } catch {
    return "{}"
  }
}
function subscribeConcepts(callback: () => void) {
  window.addEventListener("storage", callback)
  window.addEventListener("w-concepts-change", callback)
  return () => {
    window.removeEventListener("storage", callback)
    window.removeEventListener("w-concepts-change", callback)
  }
}
function parseBindings(raw: string): Record<string, string> {
  try {
    const value: unknown = JSON.parse(raw)
    return value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value).filter(
            ([, songId]) => typeof songId === "string"
          )
        )
      : {}
  } catch {
    return {}
  }
}
const emptyConceptSnapshot = () => "{}"

function Studio(props: ViewProps) {
  const { state, act, busy } = props
  const songs = state.songs.filter((s) => s.artistId === DEMO_ARTIST_ID)
  const [songId, setSongId] = useState(songs[0]?.id || "")
  const [bindings, setBindings] = useState<Record<string, string>>({
    "concept-wave": "song-neon",
    "concept-neon": "song-neon",
    "concept-squad": "song-neon",
  })
  // Retain older browser-generated associations as a fallback for an in-flight demo session.
  const storedBindings = parseBindings(
    useSyncExternalStore(
      subscribeConcepts,
      conceptSnapshot,
      emptyConceptSnapshot
    )
  )
  const [tone, setTone] = useState("Coastal energy, authentic fan POV")
  const song = songs.find((s) => s.id === songId) || songs[0]
  const concepts = state.concepts.filter(
    (c) =>
      (c.songId ||
        bindings[c.id] ||
        storedBindings[c.id] ||
        state.campaigns.find((p) => p.conceptId === c.id)?.songId) === song?.id
  )
  async function generate() {
    if (!song) return
    const result = await act("generateConcepts", {
      songId: song.id,
      ...(tone.trim() ? { tone: tone.trim() } : {}),
    })
    if (result?.concepts) {
      const next = {
        ...storedBindings,
        ...bindings,
        ...Object.fromEntries(result.concepts.map((c) => [c.id, song.id])),
      }
      setBindings(next)
      try {
        localStorage.setItem(CONCEPT_KEY, JSON.stringify(next))
        window.dispatchEvent(new Event("w-concepts-change"))
      } catch {
        props.notify(
          "Concepts generated. Browser storage is unavailable, so unlaunched concepts may need regenerating after navigation.",
          "info"
        )
      }
    }
  }
  return (
    <>
      <div className="w-workflow">
        <span className="w-workflow-active">
          <b>01</b> Upload & find the moment
        </span>
        <ChevronRight size={14} />
        <span>
          <b>02</b> Shape the idea
        </span>
        <ChevronRight size={14} />
        <span>
          <b>03</b> Launch & create
        </span>
      </div>
      <div className="w-studio-grid">
        <Panel
          title="Find your 15 seconds"
          eyebrow="THE SOUND"
          extra={<AudioLines size={21} />}
        >
          <label className="w-field">
            Track library
            <select
              className="w-select"
              value={song?.id || ""}
              onChange={(e) => setSongId(e.target.value)}
            >
              {songs.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>
          {song ? (
            <SongEditor key={song.id} song={song} {...props} />
          ) : (
            <Empty title="The studio is ready">
              Upload music you have permission to use to get started.
            </Empty>
          )}
        </Panel>
        <Panel title="Start with your sound" eyebrow="UPLOAD A TRACK">
          <UploadBox
            {...props}
            kind="audio"
            onUploaded={(result) => {
              if (result.song) setSongId(result.song.id)
            }}
          />
        </Panel>
      </div>
      <Panel
        title="A great track deserves a great idea."
        eyebrow="CREATIVE DIRECTION"
        extra={
          <Status tone="purple">
            {state.aiConfigured ? "AI · metadata only" : "Demo concept engine"}
          </Status>
        }
      >
        <div className="w-generate">
          <label className="w-field">
            Creative tone
            <Input
              className="w-input"
              maxLength={120}
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              placeholder="A mood, an audience, a direction…"
            />
          </label>
          <Button className="w-btn" disabled={!song || busy} onClick={generate}>
            {busy ? (
              <LoaderCircle size={16} className="w-spin" />
            ) : (
              <Sparkles size={16} />
            )}
            Generate 3 concepts
          </Button>
        </div>
        <p className="w-note">
          {state.aiConfigured
            ? "Song metadata and your tone are sent to the configured AI provider; provider charges may apply. Audio is not analyzed."
            : "No AI key configured. These are deterministic editorial templates, not audio intelligence or predicted performance."}
        </p>
        <div className="w-concept-grid">
          {song &&
            concepts.map((concept, i) => (
              <ConceptCard
                key={concept.id}
                concept={concept}
                song={song}
                index={i}
                {...props}
              />
            ))}
        </div>
        {!concepts.length && (
          <Empty title="Let's find your creative direction">
            Generate three concepts for the selected track. New uploads need
            their own concepts.
          </Empty>
        )}
      </Panel>
      <RenderQueue {...props} />
      <CampaignList {...props} />
    </>
  )
}

function SongEditor({ song, act, busy, notify }: { song: Song } & ViewProps) {
  const audio = useRef<HTMLAudioElement>(null)
  const [position, setPosition] = useState(0)
  const [start, setStart] = useState(song.segments[0]?.start || 0)
  const [duration, setDuration] = useState(Math.min(15, song.duration))
  const valid =
    Number.isFinite(start) &&
    Number.isFinite(duration) &&
    start >= 0 &&
    duration >= 1 &&
    duration <= 30 &&
    start + duration <= song.duration + 0.01
  function seek(value: number) {
    setPosition(value)
    if (audio.current && Number.isFinite(audio.current.duration))
      audio.current.currentTime = value
  }
  return (
    <div className="w-song">
      <div className="w-song-title">
        <div className="w-track-icon">
          <Music2 size={24} />
        </div>
        <div>
          <h3>{song.title}</h3>
          <p>
            {song.assetId
              ? "Your uploaded track"
              : "Synthetic demo soundtrack · not an IAN recording"}
          </p>
        </div>
        <span className="w-mono">{clock(song.duration)}</span>
      </div>
      <div className="w-wave-wrap">
        <div className="w-wave" aria-hidden="true">
          {Array.from({ length: 84 }, (_, i) => (
            <i
              key={i}
              className={
                (i / 84) * song.duration >= start &&
                (i / 84) * song.duration <= start + duration
                  ? "w-wave-selected"
                  : ""
              }
              style={{
                height: `${14 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.31)) * 70}%`,
              }}
            />
          ))}
        </div>
        <input
          className="w-seek"
          type="range"
          min={0}
          max={song.duration}
          step={0.1}
          value={position}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Preview position in seconds"
        />
        <div className="w-between w-mono">
          <span>{clock(position)}</span>
          <span>{clock(song.duration)}</span>
        </div>
      </div>
      <p className="w-note">
        Illustrative waveform, not extracted from audio. BPM is not measured.
      </p>
      {song.assetId ? (
        <audio
          ref={audio}
          className="w-audio"
          src={media(song.assetId)}
          controls
          preload="metadata"
          onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
          onError={() =>
            notify(
              "Track preview unavailable. Check the local media service.",
              "error"
            )
          }
        />
      ) : (
        <div className="w-callout">
          <FlaskConical size={17} />
          <p>
            No source audio is stored for this seed track. Queue a render to
            hear its synthetic demo beat.
          </p>
        </div>
      )}
      <div className="w-between w-section-label">
        <strong>Suggested moments</strong>
        <Status>Demo editorial cuts</Status>
      </div>
      <div className="w-segments">
        {song.segments.map((segment, i) => (
          <button
            key={i}
            className={
              start === segment.start
                ? "w-segment w-segment-active"
                : "w-segment"
            }
            title={segment.reason}
            onClick={() => {
              setStart(segment.start)
              setDuration(Math.min(30, segment.end - segment.start))
              seek(segment.start)
            }}
          >
            <span>{segment.label}</span>
            <small>
              {clock(segment.start)} — {clock(segment.end)}
            </small>
          </button>
        ))}
      </div>
      <div className="w-trim">
        <label className="w-field">
          Start (seconds)
          <Input
            className="w-input"
            type="number"
            min={0}
            max={song.duration}
            step={0.1}
            value={Number.isNaN(start) ? "" : start}
            onChange={(e) => setStart(e.target.valueAsNumber)}
          />
        </label>
        <label className="w-field">
          Length (1–30s)
          <Input
            className="w-input"
            type="number"
            min={1}
            max={Math.min(30, song.duration)}
            step={0.1}
            value={Number.isNaN(duration) ? "" : duration}
            onChange={(e) => setDuration(e.target.valueAsNumber)}
          />
        </label>
        <Button
          className="w-btn w-btn-quiet"
          disabled={busy || !valid}
          onClick={() =>
            act("createRender", {
              songId: song.id,
              start,
              duration,
              title: `${song.title} · studio cut`.slice(0, 120),
            })
          }
        >
          <Clapperboard size={16} />
          Queue preview
        </Button>
      </div>
      {!valid && (
        <p className="w-error">
          Choose a 1–30 second cut that ends within the track.
        </p>
      )}
    </div>
  )
}

function ConceptCard({
  concept,
  song,
  index,
  state,
  act,
  busy,
}: { concept: CreativeConcept; song: Song; index: number } & ViewProps) {
  const [open, setOpen] = useState(false)
  const launched = state.campaigns.some(
    (c) => c.conceptId === concept.id && c.status === "active"
  )
  const actions = (
    <div className="w-actions">
      <Button
        className="w-btn"
        disabled={busy || launched}
        onClick={() =>
          act("launchCampaign", { conceptId: concept.id, songId: song.id })
        }
      >
        {launched ? <Check size={15} /> : <Megaphone size={15} />}
        {launched ? "Campaign active" : "Launch campaign"}
      </Button>
      <Button
        className="w-btn w-btn-quiet"
        disabled={busy}
        onClick={() =>
          act("createRender", { conceptId: concept.id, songId: song.id })
        }
      >
        <Clapperboard size={15} />
        Queue render
      </Button>
    </div>
  )
  return (
    <article className="w-concept">
      <div className={`w-concept-visual w-concept-visual-${index % 3}`}>
        <span>CONCEPT {String(index + 1).padStart(2, "0")}</span>
        <div aria-hidden="true">
          {index % 3 === 0 ? (
            <Waves size={54} strokeWidth={1} />
          ) : index % 3 === 1 ? (
            <AudioLines size={54} strokeWidth={1} />
          ) : (
            <Users size={54} strokeWidth={1} />
          )}
        </div>
        <small>
          {concept.platform} · {concept.duration}s
        </small>
      </div>
      <div className="w-concept-body">
        <span className="w-eyebrow">{concept.format}</span>
        <h3>{concept.title}</h3>
        <p>“{concept.hook}”</p>
        <div className="w-meta">
          <span>
            {clock(concept.start)} — {clock(concept.start + concept.duration)}
          </span>
          <span>9:16 creative brief</span>
        </div>
        <Button
          className="w-btn w-btn-quiet w-full"
          onClick={() => setOpen(true)}
        >
          Explore concept
          <ArrowRight size={14} />
        </Button>
        {actions}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-dialog w-dialog-wide">
          <DialogHeader>
            <DialogTitle>{concept.title}</DialogTitle>
            <DialogDescription>
              {concept.format} · {concept.platform} · {concept.duration}s,
              starting at {clock(concept.start)}. Creative guidance, not a
              finished edit.
            </DialogDescription>
          </DialogHeader>
          <blockquote className="w-hook">{concept.hook}</blockquote>
          <div>
            <span className="w-eyebrow">SHOT BY SHOT</span>
            <ol className="w-shots">
              {concept.shots.map((shot, i) => (
                <li key={i}>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  {shot}
                </li>
              ))}
            </ol>
          </div>
          <div className="w-detail-grid">
            <div>
              <small>On-screen text</small>
              <p>{concept.onScreenText}</p>
            </div>
            <div>
              <small>Editing direction</small>
              <p>{concept.editing}</p>
            </div>
            <div>
              <small>Audience</small>
              <p>{concept.audience}</p>
            </div>
            <div>
              <small>Caption</small>
              <p>{concept.caption}</p>
            </div>
          </div>
          <p className="w-purple-text">{concept.hashtags.join(" ")}</p>
          <div className="w-callout">
            <Lightbulb size={19} />
            <p>
              {concept.rationale} Concepts are briefs; the local renderer
              creates a basic trim/overlay, not the suggested multi-shot edit.
            </p>
          </div>
          {actions}
        </DialogContent>
      </Dialog>
    </article>
  )
}

function RenderQueue({ state, act, busy, notify, refresh }: ViewProps) {
  const jobs = state.renderJobs.filter(
    (job) =>
      state.songs.some(
        (s) => s.id === job.songId && s.artistId === DEMO_ARTIST_ID
      ) ||
      state.assets.some(
        (a) => a.id === job.assetId && a.ownerId === DEMO_ARTIST_ID
      ) ||
      state.submissions.some(
        (s) =>
          s.id === job.submissionId &&
          ownedCampaigns(state, "artist").some((c) => c.id === s.campaignId)
      )
  )
  const [refreshing, setRefreshing] = useState(false)
  async function reload() {
    setRefreshing(true)
    try {
      await refresh()
    } catch {
      notify("Could not refresh the render queue.", "error")
    } finally {
      setRefreshing(false)
    }
  }
  return (
    <Panel
      title="From idea to MP4"
      eyebrow="RENDER QUEUE"
      extra={
        <Button
          className="w-btn w-btn-quiet"
          disabled={refreshing}
          onClick={reload}
        >
          <RefreshCw size={14} className={refreshing ? "w-spin" : ""} />
          Refresh
        </Button>
      }
    >
      <div className="w-worker">
        <div>
          <Status tone={state.workerAvailable ? "lime" : "amber"}>
            {state.workerAvailable
              ? "Worker heartbeat online"
              : "Local worker not detected"}
          </Status>
          <p>
            Run <code>bun run scripts/render-worker.ts</code> in a separate
            terminal with FFmpeg + ffprobe installed. Jobs stay queued until a
            worker runs. Pending jobs refresh every 4 seconds.
          </p>
        </div>
        <Button
          className="w-btn w-btn-quiet"
          aria-label="Copy worker command"
          onClick={() => copy("bun run scripts/render-worker.ts", notify)}
        >
          <Copy size={15} />
        </Button>
      </div>
      <div className="w-render-grid">
        {jobs.map((job) => (
          <article key={job.id} className="w-render">
            <div className="w-between">
              <h3>{job.title}</h3>
              <Status
                tone={
                  job.status === "completed"
                    ? "lime"
                    : job.status === "failed"
                      ? "red"
                      : "purple"
                }
              >
                {job.status}
              </Status>
            </div>
            <p className="w-meta">
              {clock(job.start)} + {job.duration}s · 720 × 1280 · H.264 / AAC
            </p>
            {job.status === "completed" ? (
              <>
                <video
                  className="w-render-video"
                  src={media(job.id)}
                  controls
                  playsInline
                  preload="metadata"
                />
                <a
                  className="w-link-button w-link-secondary"
                  href={media(job.id)}
                  download={`${job.title}.mp4`}
                >
                  <ArrowDownToLine size={15} />
                  Download MP4
                </a>
              </>
            ) : job.status === "failed" ? (
              <>
                <p className="w-error">
                  {job.error || "The worker could not complete this render."}
                </p>
                <Button
                  className="w-btn w-btn-quiet"
                  disabled={busy}
                  onClick={() =>
                    act(
                      "createRender",
                      Object.fromEntries(
                        Object.entries({
                          songId: job.songId,
                          assetId: job.assetId,
                          conceptId: job.conceptId,
                          submissionId: job.submissionId,
                          start: job.start,
                          duration: job.duration,
                          title: job.title,
                        }).filter(([, value]) => value !== undefined)
                      )
                    )
                  }
                >
                  Retry as new job
                </Button>
              </>
            ) : (
              <div className="w-render-pending">
                <LoaderCircle size={24} className="w-spin" />
                <span>
                  {job.status === "queued"
                    ? "Waiting for the local worker"
                    : "Preparing your video"}
                </span>
              </div>
            )}
          </article>
        ))}
      </div>
      {!jobs.length && (
        <Empty title="Your next story is in the making">
          Queue a studio cut, a concept render, or an approved submission.
          No-source seed renders use a labeled test pattern and synthetic audio.
        </Empty>
      )}
    </Panel>
  )
}

function Reviews(props: ViewProps) {
  const { state, role, act, busy } = props
  const [filter, setFilter] = useState("pending")
  const [decision, setDecision] = useState<{
    id: string
    approve: boolean
  } | null>(null)
  const [durations, setDurations] = useState<Record<string, number>>({})
  const campaigns = ownedCampaigns(state, role)
  const all = state.submissions.filter((s) =>
    campaigns.some((c) => c.id === s.campaignId)
  )
  const submissions = all.filter((s) => filter === "all" || s.status === filter)
  const reviewing = state.submissions.find((s) => s.id === decision?.id)
  return (
    <>
      <Panel
        title="The creator review queue"
        eyebrow="CONSENT FIRST, ALWAYS"
        extra={
          <Status tone="purple">
            {all.filter((s) => s.status === "pending").length} pending
          </Status>
        }
      >
        <p className="w-note">
          Review is final. Approval awards the linked quest’s XP to the creator
          once, never to the reviewer. Seed storyboards are synthetic examples,
          not uploaded fan footage.
        </p>
        <div className="w-tabs w-tabs-spaced">
          {["pending", "approved", "rejected", "all"].map((value) => (
            <button
              key={value}
              aria-pressed={filter === value}
              className={filter === value ? "w-tab-active" : ""}
              onClick={() => setFilter(value)}
            >
              {value}
              <span>
                {value === "all"
                  ? all.length
                  : all.filter((s) => s.status === value).length}
              </span>
            </button>
          ))}
        </div>
        <div className="w-review-grid">
          {submissions.map((s) => {
            const c = campaigns.find((c) => c.id === s.campaignId)
            const song = state.songs.find((song) => song.id === c?.songId)
            return (
              <article className="w-review" key={s.id}>
                {s.assetId ? (
                  <video
                    className="w-review-video"
                    src={media(s.assetId)}
                    controls
                    playsInline
                    preload="metadata"
                    onLoadedMetadata={(e) => {
                      const length = e.currentTarget.duration
                      if (Number.isFinite(length))
                        setDurations((previous) => ({
                          ...previous,
                          [s.id]: length,
                        }))
                    }}
                  />
                ) : (
                  <div className="w-storyboard">
                    <Film size={35} strokeWidth={1} />
                    <strong>Demo storyboard</strong>
                    <span>No fan video uploaded</span>
                  </div>
                )}
                <div className="w-review-body">
                  <div className="w-between">
                    <h3>{s.userName}</h3>
                    <Status
                      tone={
                        s.status === "approved"
                          ? "lime"
                          : s.status === "rejected"
                            ? "red"
                            : "purple"
                      }
                    >
                      {s.status}
                    </Status>
                  </div>
                  <small>{c?.title}</small>
                  <p>{s.caption}</p>
                  <div className="w-meta">
                    <span>
                      <ShieldCheck size={13} />
                      {s.consent
                        ? "Creator consent recorded"
                        : "Consent missing"}
                    </span>
                  </div>
                  {s.status === "pending" && (
                    <div className="w-actions">
                      <Button
                        className="w-btn"
                        disabled={busy || !s.consent}
                        onClick={() => setDecision({ id: s.id, approve: true })}
                      >
                        <Check size={15} />
                        Approve
                      </Button>
                      <Button
                        className="w-btn w-btn-quiet"
                        disabled={busy}
                        onClick={() =>
                          setDecision({ id: s.id, approve: false })
                        }
                      >
                        <X size={15} />
                        Reject
                      </Button>
                    </div>
                  )}
                  {role === "artist" && s.status === "approved" && (
                    <Button
                      className="w-btn w-btn-quiet w-full"
                      disabled={
                        busy ||
                        (s.assetId
                          ? !durations[s.id] || durations[s.id] < 1
                          : false)
                      }
                      onClick={() =>
                        act("createRender", {
                          submissionId: s.id,
                          start: 0,
                          duration: Math.min(
                            15,
                            durations[s.id] || 15,
                            song?.duration || 15
                          ),
                          title: `${s.userName} · fan story`.slice(0, 120),
                        })
                      }
                    >
                      <Clapperboard size={15} />
                      {s.assetId
                        ? "Queue creator render"
                        : "Queue synthetic demo render"}
                    </Button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
        {!submissions.length && (
          <Empty title="All caught up">
            No {filter === "all" ? "" : filter} submissions in your campaigns.
            Creator uploads enter this queue from the attendee app.
          </Empty>
        )}
      </Panel>
      <Dialog
        open={!!decision}
        onOpenChange={(open) => {
          if (!open) setDecision(null)
        }}
      >
        <DialogContent className="w-dialog">
          <DialogHeader>
            <DialogTitle>
              {decision?.approve
                ? "Approve this creator's story?"
                : "Reject this submission?"}
            </DialogTitle>
            <DialogDescription>
              {reviewing?.userName} · This decision is final.{" "}
              {decision?.approve
                ? "The creator receives the linked quest XP once. Rendering is a separate action."
                : "No XP will be awarded and this submission cannot be reopened."}
            </DialogDescription>
          </DialogHeader>
          <div className="w-actions">
            <Button
              className="w-btn"
              disabled={busy}
              onClick={async () => {
                if (!decision) return
                const result = await act(
                  decision.approve ? "approveSubmission" : "rejectSubmission",
                  { submissionId: decision.id }
                )
                if (result) setDecision(null)
              }}
            >
              {busy ? (
                <LoaderCircle size={15} className="w-spin" />
              ) : (
                <Check size={15} />
              )}
              Confirm {decision?.approve ? "approval" : "rejection"}
            </Button>
            <Button
              className="w-btn w-btn-quiet"
              onClick={() => setDecision(null)}
            >
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {role === "artist" && <RenderQueue {...props} />}
    </>
  )
}

const DRAFT_KEY = "bp-quest:proposal-handoff"
function isProposal(value: unknown): value is QuestProposal {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false
  const item = value as Record<string, unknown>
  return (
    [
      "title",
      "description",
      "audience",
      "rewards",
      "period",
      "strategy",
      "safety",
    ].every((key) => typeof item[key] === "string") &&
    Array.isArray(item.mechanics) &&
    item.mechanics.every((step) => typeof step === "string") &&
    typeof item.xp === "number" &&
    Number.isFinite(item.xp) &&
    ["qr", "video", "trivia"].includes(String(item.verification))
  )
}
function QuestBuilder({ state, role, act, busy, notify }: ViewProps) {
  const [objective, setObjective] = useState(
    role === "sponsor"
      ? "Bring fans to the Orange sunset lounge through an original, consent-led video challenge."
      : "Encourage fans to discover the smaller stages without directing crowds into busy areas."
  )
  const [proposal, setProposal] = useState<QuestProposal | null>(null)
  const [published, setPublished] = useState(false)
  async function generate() {
    const result = await act("generateQuest", { objective: objective.trim() })
    if (result?.proposal) {
      setProposal(result.proposal)
      setPublished(false)
    }
  }
  function save() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(proposal))
      notify(
        "Draft saved in this browser. Switch to organizer and load the saved handoff.",
        "success"
      )
    } catch {
      notify(
        "Browser storage is unavailable. Copy the proposal instead.",
        "error"
      )
    }
  }
  function load() {
    try {
      const value: unknown = JSON.parse(
        localStorage.getItem(DRAFT_KEY) || "null"
      )
      if (!isProposal(value)) {
        notify("No saved proposal handoff in this browser yet.", "info")
        return
      }
      setProposal(value)
      setPublished(false)
      notify("Saved handoff loaded. Review before publishing.", "info")
    } catch {
      notify("Could not read the saved proposal.", "error")
    }
  }
  return (
    <Panel
      title="A little intelligence. A lot of possibility."
      eyebrow="AI QUEST BUILDER"
      extra={
        <Status tone="purple">
          {state.aiConfigured ? "AI configured" : "Deterministic demo"}
        </Status>
      }
    >
      <div className="w-builder-grid">
        <div>
          <label className="w-field">
            What should this activation achieve?
            <textarea
              className="w-textarea"
              rows={5}
              maxLength={1000}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
            />
          </label>
          <p className="w-note">
            {state.aiConfigured
              ? "Your objective is sent to the configured AI provider; charges may apply."
              : "No external AI calls. A labeled demo template is generated locally."}{" "}
            Generating a proposal does not publish a quest.
          </p>
          <div className="w-actions">
            <Button
              className="w-btn"
              disabled={busy || !objective.trim()}
              onClick={generate}
            >
              {busy ? (
                <LoaderCircle className="w-spin" size={16} />
              ) : (
                <Sparkles size={16} />
              )}
              Generate proposal
            </Button>
            {role === "organizer" && (
              <Button className="w-btn w-btn-quiet" onClick={load}>
                Load saved handoff
              </Button>
            )}
          </div>
          <div className="w-callout">
            <ShieldCheck size={19} />
            <p>
              Only an organizer can approve a generated proposal. Video quests
              create an Orange-reviewed campaign; participants earn XP after
              review, not upload.
            </p>
          </div>
        </div>
        <div className="w-proposal">
          {proposal ? (
            <>
              <div className="w-between">
                <span className="w-eyebrow">
                  {published ? "PUBLISHED TO DEMO" : "PROPOSAL / NOT LIVE"}
                </span>
                <Status tone={published ? "lime" : "purple"}>
                  {proposal.xp} XP
                </Status>
              </div>
              <h3>{proposal.title}</h3>
              <p>{proposal.description}</p>
              <ol className="w-list">
                {proposal.mechanics.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ol>
              <div className="w-detail-grid">
                <div>
                  <small>Audience</small>
                  <p>{proposal.audience}</p>
                </div>
                <div>
                  <small>Reward & verification</small>
                  <p>
                    {proposal.rewards} · {proposal.verification}
                  </p>
                </div>
              </div>
              <p className="w-note">{proposal.period}</p>
              <details className="w-details">
                <summary>Strategy & safety review</summary>
                <p>{proposal.strategy}</p>
                <p>{proposal.safety}</p>
              </details>
              <div className="w-actions">
                {role === "organizer" ? (
                  <Button
                    className="w-btn"
                    disabled={busy || published}
                    onClick={async () => {
                      const result = await act("approveQuest", { proposal })
                      if (result) setPublished(true)
                    }}
                  >
                    <Check size={15} />
                    {published ? "Quest published" : "Approve & publish quest"}
                  </Button>
                ) : (
                  <Button className="w-btn" onClick={save}>
                    <Check size={15} />
                    Save draft for organizer
                  </Button>
                )}
                <Button
                  className="w-btn w-btn-quiet"
                  onClick={() =>
                    copy(JSON.stringify(proposal, null, 2), notify)
                  }
                >
                  <Copy size={14} />
                  Copy proposal
                </Button>
              </div>
            </>
          ) : (
            <Empty title="Your next activation, outlined">
              Describe a clear objective. Get mechanics, rewards, audience,
              verification, and safety guidance to review.
            </Empty>
          )}
        </div>
      </div>
    </Panel>
  )
}

function Operations(props: ViewProps) {
  const { state, act, busy } = props
  return (
    <>
      <div className="w-grid-two">
        <Panel
          title="Space to make memories"
          eyebrow="SIMULATED ZONE CAPACITY"
          extra={<Status tone="amber">Not live sensors</Status>}
        >
          <div className="w-zones">
            {state.zones.map((zone) => {
              const percent = Math.round((zone.occupancy / zone.capacity) * 100)
              return (
                <article key={zone.id}>
                  <div className="w-between">
                    <div className="w-inline">
                      <MapPin size={16} />
                      <h3>{zone.name}</h3>
                    </div>
                    <Status
                      tone={zone.status === "restricted" ? "amber" : "lime"}
                    >
                      {zone.status}
                    </Status>
                  </div>
                  <div
                    className="w-capacity"
                    role="meter"
                    aria-label={`${zone.name} simulated occupancy`}
                    aria-valuenow={zone.occupancy}
                    aria-valuemin={0}
                    aria-valuemax={zone.capacity}
                  >
                    <i style={{ width: `${Math.min(100, percent)}%` }} />
                  </div>
                  <div className="w-between">
                    <small>
                      {number(zone.occupancy)} / {number(zone.capacity)} ·{" "}
                      {percent}%
                    </small>
                    <Button
                      className="w-btn w-btn-quiet"
                      disabled={busy}
                      onClick={() => act("toggleZone", { zoneId: zone.id })}
                    >
                      {zone.status === "open" ? "Restrict zone" : "Reopen zone"}
                    </Button>
                  </div>
                </article>
              )
            })}
          </div>
          <p className="w-note">
            Toggles change the demo status only. They do not control gates,
            dispatch staff, or change simulated occupancy.
          </p>
        </Panel>
        <Station {...props} />
      </div>
      <QuestInventory {...props} />
    </>
  )
}

function Station({ state, act, busy, notify }: ViewProps) {
  const quests = state.quests.filter(
    (q) => q.verification === "qr" && q.status === "active"
  )
  const [questId, setQuestId] = useState(quests[0]?.id || "")
  const [credential, setCredential] = useState<{
    token: string
    title: string
    issued: string
  } | null>(null)
  const selected = quests.find((q) => q.id === questId) || quests[0]
  return (
    <Panel
      title="A check-in that checks out"
      eyebrow="SIGNED STATION CREDENTIAL"
    >
      <div className="w-station-art" aria-hidden="true">
        <QrCode size={58} strokeWidth={1} />
        <ShieldCheck size={25} />
      </div>
      <p className="w-note">
        Issue a signed, single-use token for the fixed demo attendee, Alex
        Morgan. Display the generated QR for camera scanning in a supported
        browser, or copy its token into the attendee’s check-in dialog.
      </p>
      <label className="w-field">
        QR-verified quest
        <select
          className="w-select"
          value={selected?.id || ""}
          onChange={(e) => setQuestId(e.target.value)}
        >
          {quests.map((q) => (
            <option key={q.id} value={q.id}>
              {q.title}
            </option>
          ))}
        </select>
      </label>
      <Button
        className="w-btn w-full"
        disabled={busy || !selected}
        onClick={async () => {
          if (!selected) return
          const result = await act("issueQr", { questId: selected.id })
          if (result?.token)
            setCredential({
              token: result.token,
              title: selected.title,
              issued: new Date().toLocaleTimeString("en-GB"),
            })
        }}
      >
        <QrCode size={16} />
        Issue station token
      </Button>
      <div className="w-callout">
        <Clock3 size={18} />
        <p>
          Valid for 5 minutes, bound to one quest and attendee. The attendee
          must accept the quest before verification. Tokens cannot be replayed.
        </p>
      </div>
      <Dialog
        open={!!credential}
        onOpenChange={(open) => {
          if (!open) setCredential(null)
        }}
      >
        <DialogContent className="w-dialog">
          <DialogHeader>
            <DialogTitle>Signed demo station token</DialogTitle>
            <DialogDescription>
              {credential?.title} · issued at {credential?.issued}, expires 5
              minutes later. For Alex Morgan only.
            </DialogDescription>
          </DialogHeader>
          {credential && <StationQr token={credential.token} />}
          <textarea
            className="w-textarea w-token"
            readOnly
            rows={6}
            value={credential?.token || ""}
            aria-label="Signed station token"
            onFocus={(e) => e.currentTarget.select()}
          />
          <Button
            className="w-btn"
            onClick={() => credential && copy(credential.token, notify)}
          >
            <Copy size={16} />
            Copy signed token
          </Button>
          <p className="w-note">
            Switch to the attendee workspace, accept this quest, open Scan QR,
            then scan or paste this token. This credential is for demo quest
            verification, not festival admission.
          </p>
        </DialogContent>
      </Dialog>
    </Panel>
  )
}

function QuestInventory({ state }: ViewProps) {
  return (
    <Panel
      title="Experiences on the ground"
      eyebrow="QUEST INVENTORY"
      extra={<span className="w-muted">{state.quests.length} quests</span>}
    >
      <div className="w-table-wrap">
        <table className="w-table">
          <thead>
            <tr>
              <th>Quest</th>
              <th>Verification</th>
              <th>Participants / limit</th>
              <th>Reward</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {state.quests.map((q) => (
              <tr key={q.id}>
                <td>
                  <strong>{q.title}</strong>
                  <small>
                    {q.location} · {q.category}
                  </small>
                </td>
                <td>
                  {q.verification === "video"
                    ? "Video + manual review"
                    : q.verification === "qr"
                      ? "Signed station token"
                      : "Coastline trivia"}
                </td>
                <td>
                  {number(q.participants)} / {number(q.limit)}
                </td>
                <td>{q.xp} XP</td>
                <td>
                  <Status tone={q.status === "active" ? "lime" : "neutral"}>
                    {q.status}
                  </Status>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}

function CrowdCam(props: ViewProps) {
  const { state, act, busy } = props
  const clips = state.assets.filter(
    (a) => a.kind === "video" && a.ownerId === DEMO_ARTIST_ID
  )
  const [clipId, setClipId] = useState(clips[0]?.id || "")
  const [lengths, setLengths] = useState<Record<string, number>>({})
  const clip = clips.find((c) => c.id === clipId) || clips[0]
  return (
    <>
      <section className="w-lab-banner">
        <FlaskConical size={29} />
        <div>
          <span className="w-eyebrow">CROWDCAM / CONCEPT LAB</span>
          <h2>The crowd has the best angle.</h2>
          <p>
            A working single-clip upload and render sandbox. Multi-camera
            synchronization, angle selection, audio alignment, and automatic
            fan-POV stitching are not implemented.
          </p>
        </div>
        <Status tone="purple">Experimental</Status>
      </section>
      <div className="w-grid-two">
        <Panel title="Bring a perspective" eyebrow="01 / YOUR FOOTAGE">
          <UploadBox
            {...props}
            kind="video"
            onUploaded={(result) => setClipId(result.asset.id)}
          />
        </Panel>
        <Panel
          title="One clip. A real output."
          eyebrow="02 / SINGLE-CLIP RENDER"
        >
          {clip ? (
            <>
              <label className="w-field">
                Your uploaded clips
                <select
                  className="w-select"
                  value={clip.id}
                  onChange={(e) => setClipId(e.target.value)}
                >
                  {clips.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <video
                key={clip.id}
                className="w-lab-video"
                src={media(clip.id)}
                controls
                playsInline
                preload="metadata"
                onLoadedMetadata={(e) => {
                  const length = e.currentTarget.duration
                  if (Number.isFinite(length))
                    setLengths((previous) => ({
                      ...previous,
                      [clip.id]: length,
                    }))
                }}
              />
              <Button
                className="w-btn"
                disabled={busy || !lengths[clip.id] || lengths[clip.id] < 1}
                onClick={() =>
                  act("createRender", {
                    assetId: clip.id,
                    start: 0,
                    duration: Math.min(15, lengths[clip.id]),
                    title: "CrowdCam · single-clip lab",
                  })
                }
              >
                <Clapperboard size={16} />
                Render first {Math.min(
                  15,
                  Math.floor(lengths[clip.id] || 15)
                )}{" "}
                seconds
              </Button>
              <p className="w-note">
                A basic vertical trim with branding overlay and fades, using
                this clip’s source audio. Not an AI-directed edit or
                multi-camera mix.
              </p>
            </>
          ) : (
            <Empty title="Your point of view goes here">
              Upload a rights-cleared clip on the left, then queue a real
              vertical MP4 with the local worker.
            </Empty>
          )}
          <details className="w-details">
            <summary>Before you point the camera</summary>
            <ul className="w-list">
              <li>
                Record only where filming is allowed; do not block walkways.
              </li>
              <li>Get permission from everyone identifiable in your clip.</li>
              <li>
                Never imply that a synthetic render is official artist footage.
              </li>
              <li>
                Use the review queue for consented fan submissions, not this
                manager-upload lab.
              </li>
            </ul>
          </details>
        </Panel>
      </div>
      <RenderQueue {...props} />
    </>
  )
}
