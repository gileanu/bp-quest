"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import {
  ArrowDownToLine,
  ArrowRight,
  AudioLines,
  Camera,
  Check,
  CheckCheck,
  ChevronRight,
  Clapperboard,
  Clock3,
  Compass,
  Crown,
  Gift,
  Heart,
  Leaf,
  LoaderCircle,
  MapPin,
  Mic2,
  Music2,
  Play,
  ShieldCheck,
  Shirt,
  Sparkles,
  Star,
  Ticket,
  Trophy,
  UploadCloud,
  Users,
  Waves,
  Wine,
  Zap,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type {
  Act,
  Artist,
  FestivalState,
  Notify,
  Quest,
  WorkspaceProps,
} from "@/lib/types"

const fmt = (n: number) => n.toLocaleString("en-US")
function Avatar({
  name = "Alex Morgan",
  color = "lime",
}: {
  name?: string
  color?: string
}) {
  return (
    <span className={`user-avatar avatar-${color}`}>
      {name
        .split(" ")
        .map((s) => s[0])
        .slice(0, 2)
        .join("")}
    </span>
  )
}
type Props = WorkspaceProps & {
  section: string
  openQuest: (q: Quest) => void
  openArtist: (a: Artist) => void
}
function Heading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string
  title: string
  description: string
  children?: React.ReactNode
}) {
  return (
    <div className="page-heading subpage-heading">
      <div>
        <div className="eyebrow">
          <span className="tiny-dot" />
          {eyebrow}
        </div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </div>
  )
}
const categoryIcon = {
  Music: Mic2,
  Creator: Clapperboard,
  Explore: Compass,
  Sponsor: Gift,
  Sustainability: Leaf,
}
export function QuestCard({
  quest,
  state,
  onOpen,
}: {
  quest: Quest
  state: FestivalState
  onOpen: () => void
}) {
  const Icon = categoryIcon[quest.category]
  const complete = state.profile.completedQuestIds.includes(quest.id)
  const accepted = state.profile.acceptedQuestIds.includes(quest.id)
  return (
    <button className="quest-card" onClick={onOpen}>
      <div
        className={`quest-card-image quest-image-${quest.category.toLowerCase()}`}
        style={{ backgroundImage: `url(${quest.image})` }}
      >
        <span
          className={`quest-category category-${quest.category.toLowerCase()}`}
        >
          <Icon size={11} />
          {quest.category.toUpperCase()}
        </span>
        <span className="quest-xp">
          <Zap size={12} fill="currentColor" />+{quest.xp} XP
        </span>
        {quest.verification === "video" && (
          <span className="quest-play">
            <Play size={19} fill="currentColor" />
          </span>
        )}
        <span className="image-bottom-tag">
          {complete ? (
            <>
              <CheckCheck size={11} /> COMPLETED
            </>
          ) : accepted ? (
            <>
              <Check size={11} /> IN PROGRESS
            </>
          ) : quest.category === "Sponsor" ? (
            "POWERED BY ORANGE"
          ) : quest.category === "Creator" ? (
            "YOUR MOMENT. YOUR CONTENT."
          ) : (
            "MAKE SOME NOISE."
          )}
        </span>
      </div>
      <div className="quest-card-body">
        <div className="quest-card-meta">
          <span>
            <i className={`difficulty-${quest.difficulty.toLowerCase()}`} />
            {quest.difficulty}
          </span>
          <span>
            {quest.verification === "video"
              ? "Creator mission"
              : quest.verification === "trivia"
                ? "Quick challenge"
                : "Festival check-in"}
          </span>
        </div>
        <h3>{quest.title}</h3>
        <p>
          {quest.category === "Music"
            ? "Find your people in the crowd. Make it a moment."
            : quest.category === "Creator"
              ? "Turn your festival POV into something worth sharing."
              : quest.description}
        </p>
        <div className="quest-card-footer">
          <span>
            <MapPin size={12} />
            {quest.location}
          </span>
          <span className={complete ? "complete-label" : ""}>
            {complete ? <CheckCheck size={16} /> : <ArrowRight size={16} />}
          </span>
        </div>
      </div>
    </button>
  )
}
function QuestGrid({
  state,
  openQuest,
  home = false,
  creatorOnly = false,
}: {
  state: FestivalState
  openQuest: (q: Quest) => void
  home?: boolean
  creatorOnly?: boolean
}) {
  const [filter, setFilter] = useState("For you")
  const [query, setQuery] = useState("")
  const categories = creatorOnly
    ? ["For you", "In progress", "Completed"]
    : ["For you", "Music", "Creator", "Explore", "High XP", "In progress"]
  let quests = state.quests.filter(
    (q) => q.status === "active" && (!creatorOnly || q.verification === "video")
  )
  if (filter === "High XP") quests = [...quests].sort((a, b) => b.xp - a.xp)
  else if (filter === "In progress")
    quests = quests.filter(
      (q) =>
        state.profile.acceptedQuestIds.includes(q.id) &&
        !state.profile.completedQuestIds.includes(q.id)
    )
  else if (filter === "Completed")
    quests = quests.filter((q) =>
      state.profile.completedQuestIds.includes(q.id)
    )
  else if (filter !== "For you")
    quests = quests.filter((q) => q.category === filter)
  quests = quests.filter((q) =>
    `${q.title} ${q.location}`.toLowerCase().includes(query.toLowerCase())
  )
  if (home) quests = quests.slice(0, 3)
  return (
    <section className="quest-section">
      <div className="section-heading">
        <div>
          <h2>
            {home
              ? "Your next move"
              : creatorOnly
                ? "Open creator missions"
                : "Find your next quest"}
            <span className="small-pill">
              {creatorOnly ? "CREATE & EARN" : "PICK YOUR ADVENTURE"}
            </span>
          </h2>
          <p>
            {home
              ? "A little challenge. A great story. A lot of XP."
              : "Real experiences. Real memories. One quest at a time."}
          </p>
        </div>
        {home && (
          <Link href="/quests" className="text-link">
            All quests <ArrowRight size={14} />
          </Link>
        )}
      </div>
      <div className="filter-row">
        <div className="filter-tabs" aria-label="Filter quests">
          {categories.map((f, i) => (
            <button
              key={f}
              className={filter === f ? "filter-active" : ""}
              onClick={() => setFilter(f)}
            >
              {i === 0 && <Sparkles size={12} />}
              {f}
            </button>
          ))}
        </div>
        {!home && (
          <label className="quest-search">
            <span className="sr-only">Search quests</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search missions…"
            />
          </label>
        )}
        {home && (
          <span className="recommend-label">
            <Sparkles size={11} /> Handpicked for you
          </span>
        )}
      </div>
      <div className={`quest-grid ${home ? "home-quest-grid" : ""}`}>
        {quests.map((q) => (
          <QuestCard
            key={q.id}
            quest={q}
            state={state}
            onOpen={() => openQuest(q)}
          />
        ))}
      </div>
      {quests.length === 0 && (
        <div className="empty-state">
          <Compass size={30} />
          <h3>A little quiet here.</h3>
          <p>Try another filter or accept a new quest to get started.</p>
          <Button
            className="primary-action"
            onClick={() => {
              setFilter("For you")
              setQuery("")
            }}
          >
            Explore quests <ArrowRight size={14} />
          </Button>
        </div>
      )}
    </section>
  )
}
function ArtistGrid({
  state,
  openArtist,
  home = false,
}: {
  state: FestivalState
  openArtist: (a: Artist) => void
  home?: boolean
}) {
  const [filter, setFilter] = useState("All artists")
  const artists = state.artists.filter((a) =>
    filter === "Your favorites"
      ? state.profile.favoriteArtistIds.includes(a.id)
      : filter === "New discoveries"
        ? a.emerging
        : true
  )
  return (
    <section className="artist-section">
      <div className="section-heading">
        <div>
          <h2>
            {home ? "The soundtrack to your summer" : "Find your next favorite"}
            {home && <AudioLines size={17} className="purple-text" />}
          </h2>
          <p>
            {home
              ? "Big names. New discoveries. All your kind of energy."
              : "Illustrative lineup and schedule. Save your favorites and discover a new sound."}
          </p>
        </div>
        {home && (
          <Link href="/artists" className="text-link">
            Full lineup <ArrowRight size={14} />
          </Link>
        )}
      </div>
      {!home && (
        <div className="filter-tabs artist-filters">
          {["All artists", "Your favorites", "New discoveries"].map((f) => (
            <button
              key={f}
              className={f === filter ? "filter-active" : ""}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>
      )}
      <div className={`artist-grid ${home ? "home-artist-grid" : ""}`}>
        {artists.slice(0, home ? 4 : 20).map((a, i) => (
          <button
            className="artist-card"
            key={a.id}
            onClick={() => openArtist(a)}
          >
            <span
              className={`artist-image artist-color-${i % 4}`}
              style={{ backgroundImage: `url(${a.image})` }}
            >
              {["ian", "rava"].includes(a.id) && (
                <span className="artist-artwork">
                  <AudioLines size={52} strokeWidth={1} />
                  <b>{a.name}</b>
                </span>
              )}
              <span className="artist-image-shade" />
              <span className="artist-view">
                <ArrowRight size={17} />
              </span>
              {state.profile.favoriteArtistIds.includes(a.id) && (
                <Heart
                  className="artist-favorited"
                  size={15}
                  fill="currentColor"
                />
              )}
              {a.emerging && <span className="emerging-tag">NEXT WAVE</span>}
              <span className="artist-name">{a.name}</span>
            </span>
            <span className="artist-card-info">
              <span>
                {a.time.split(" · ")[0]} <i />
                {a.stage}
              </span>
              <small>{a.genre}</small>
            </span>
          </button>
        ))}
      </div>
      {artists.length === 0 && (
        <div className="empty-state">
          <Heart size={28} />
          <h3>Your lineup starts with a favorite.</h3>
          <p>Open an artist profile and tap the heart.</p>
        </div>
      )}
    </section>
  )
}
export function AttendeeViews(props: Props) {
  const { section, state, openQuest, openArtist, act, notify, refresh } = props
  if (section === "home")
    return (
      <>
        <QuestGrid state={state} openQuest={openQuest} home />
        <ArtistGrid state={state} openArtist={openArtist} home />
        <div className="creator-strip">
          <span className="creator-strip-icon">
            <Clapperboard size={25} />
          </span>
          <div>
            <span className="eyebrow">FROM THE CROWD TO THE CREATIVE TEAM</span>
            <h3>Your POV deserves a bigger stage.</h3>
            <p>
              Create for your favorite artists. Earn XP. Be part of the story.
            </p>
          </div>
          <Link href="/creator-hub" className="secondary-action">
            Enter Creator Hub <ArrowRight size={14} />
          </Link>
          <span className="creator-strip-decor">✳</span>
        </div>
      </>
    )
  if (section === "quests")
    return (
      <>
        <Heading
          eyebrow="PLAY YOUR WAY"
          title="Good times. Great quests."
          description="There’s more to the festival than the front row. Go find it."
        />
        <QuestGrid state={state} openQuest={openQuest} />
      </>
    )
  if (section === "artists")
    return (
      <>
        <Heading
          eyebrow="TURN IT UP"
          title="Your kind of loud."
          description="Headliners, hidden gems, and the set you’ll be talking about all summer."
        />
        <ArtistGrid state={state} openArtist={openArtist} />
      </>
    )
  if (section === "explore")
    return (
      <>
        <Heading
          eyebrow="WANDER A LITTLE"
          title="Follow the good energy."
          description="Discover your next stage, mission, or unexpected favorite."
        />
        <div className="explore-grid">
          <section className="festival-map panel">
            <div className="section-topline">
              <h2>Your festival, mapped.</h2>
              <span className="demo-tag">
                <i />
                ILLUSTRATIVE MAP
              </span>
            </div>
            <div className="map-canvas">
              <div className="map-coastline">
                <Waves size={30} />
                <span>THE BLACK SEA</span>
              </div>
              <div className="map-path path-one" />
              <div className="map-path path-two" />
              {state.zones.map((zone, i) => (
                <button
                  key={zone.id}
                  className={`map-pin map-pin-${i} ${zone.status === "restricted" ? "map-pin-restricted" : ""}`}
                  onClick={() =>
                    notify(
                      `${zone.name}: ${fmt(zone.occupancy)} / ${fmt(zone.capacity)} simulated occupancy. ${zone.status === "restricted" ? "Restricted — do not enter." : "Follow staff directions; never rush."}`,
                      "info"
                    )
                  }
                >
                  <span>
                    {i === 2 ? <Gift size={19} /> : <Music2 size={19} />}
                  </span>
                  <strong>{zone.name}</strong>
                  <small>
                    {zone.status === "restricted"
                      ? "Restricted"
                      : `${Math.round((zone.occupancy / zone.capacity) * 100)}% · simulated`}
                  </small>
                </button>
              ))}
              <span className="map-you">
                <i /> YOU’RE HERE{" "}
                <small>Demo marker · no location tracked</small>
              </span>
            </div>
            <p className="fine-print">
              Not a navigation or safety map. Occupancy is simulated, not live.
              Always follow official signage and festival staff.
            </p>
          </section>
          <section className="discovery-feature panel">
            <span className="discovery-icon">
              <Sparkles size={29} />
            </span>
            <span className="eyebrow">THE NEXT WAVE</span>
            <h2>
              Big energy.
              <br />
              New name.
            </h2>
            <p>
              Into Romanian trap? Meet RAVA, your next discovery-stage favorite.
              An editorial demo pick based on your saved artists.
            </p>
            <Button
              className="primary-action"
              onClick={() =>
                openArtist(
                  state.artists.find((a) => a.id === "rava") || state.artists[0]
                )
              }
            >
              Discover RAVA <ArrowRight size={15} />
            </Button>
            <span className="discovery-note">
              <ShieldCheck size={12} /> Optional discovery. No rushing the
              crowd.
            </span>
          </section>
        </div>
        <QuestGrid state={state} openQuest={openQuest} />
      </>
    )
  if (section === "creator-hub")
    return (
      <>
        <Heading
          eyebrow="MAKE THE MOMENT YOURS"
          title="The crowd is the creative team."
          description="Make original content for artists you love. Get credit. Earn your place."
        />
        <div className="creator-intro">
          <Clapperboard size={38} />
          <div>
            <h2>
              You don’t need a million followers.
              <br />
              Just a point of view.
            </h2>
            <p>
              Choose a brief → upload original footage → submit with consent →
              earn XP after approval.
            </p>
          </div>
          <span className="creator-intro-badge">
            FAN POWERED.
            <br />
            <b>CREATOR FIRST.</b>
          </span>
        </div>
        <QuestGrid state={state} openQuest={openQuest} creatorOnly />
        <CreatorSubmissions
          state={state}
          act={act}
          notify={notify}
          refresh={refresh}
        />
      </>
    )
  if (section === "leaderboard") return <Leaderboard state={state} />
  if (section === "rewards") return <Rewards state={state} act={act} />
  if (section === "squad")
    return <Squad state={state} act={act} notify={notify} />
  if (section === "wrapped")
    return (
      <>
        <Heading
          eyebrow="YOU HAD TO BE THERE"
          title="Your summer. On repeat."
          description="The music, the missions, the moments. A recap that’s entirely you."
        />
        <WrappedView state={state} notify={notify} />
      </>
    )
  return <Profile state={state} openQuest={openQuest} />
}

export function QuestDetail({
  quest,
  state,
  act,
  notify,
  refresh,
}: WorkspaceProps & { quest: Quest }) {
  const [busy, setBusy] = useState(false)
  const [token, setToken] = useState("")
  const [answer, setAnswer] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [rights, setRights] = useState(false)
  const [consent, setConsent] = useState(false)
  const [caption, setCaption] = useState("")
  const [cameraOn, setCameraOn] = useState(false)
  const cameraVideo = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const completed = state.profile.completedQuestIds.includes(quest.id)
  const accepted = state.profile.acceptedQuestIds.includes(quest.id)
  const submission = state.submissions.find(
    (s) => s.campaignId === quest.campaignId && s.userId === state.profile.id
  )
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      notify(e instanceof Error ? e.message : "Please try again.", "error")
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    if (!cameraOn) return
    let active = true
    let timer: ReturnType<typeof setInterval> | undefined
    type Detector = {
      detect: (input: HTMLVideoElement) => Promise<{ rawValue: string }[]>
    }
    const Constructor = (
      window as unknown as {
        BarcodeDetector?: new (options: { formats: string[] }) => Detector
      }
    ).BarcodeDetector
    if (!Constructor) {
      notify(
        "Camera QR scanning isn’t available in this browser. Paste a station token below.",
        "info"
      )
      return
    }
    const detector = new Constructor({ formats: ["qr_code"] })
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (cameraVideo.current) {
          cameraVideo.current.srcObject = stream
          void cameraVideo.current.play()
        }
        let detecting = false
        timer = setInterval(async () => {
          if (
            detecting ||
            !cameraVideo.current ||
            cameraVideo.current.readyState < 2
          )
            return
          detecting = true
          try {
            const result = await detector.detect(cameraVideo.current)
            if (result[0] && active) {
              setToken(result[0].rawValue)
              setCameraOn(false)
              notify("Station token scanned. Tap Verify check-in.")
            }
          } catch {
          } finally {
            detecting = false
          }
        }, 700)
      })
      .catch(() =>
        notify(
          "Camera unavailable. Allow camera access or paste your station token.",
          "error"
        )
      )
    return () => {
      active = false
      clearInterval(timer)
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [cameraOn, notify])
  const upload = async () => {
    if (!file || !quest.campaignId) return
    const form = new FormData()
    form.append("file", file)
    form.append("kind", "video")
    form.append("rightsConfirmed", "true")
    const response = await fetch("/api/upload", {
      method: "POST",
      headers: { "x-demo-role": "attendee" },
      body: form,
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || "Upload failed.")
    await act("submitContent", {
      campaignId: quest.campaignId,
      assetId: data.asset.id,
      caption: caption || "My festival, my point of view.",
      consent: true,
    })
    await refresh()
  }
  return (
    <>
      <div
        className="quest-detail-image"
        style={{ backgroundImage: `url(${quest.image})` }}
      >
        <span
          className={`quest-category category-${quest.category.toLowerCase()}`}
        >
          {quest.category.toUpperCase()}
        </span>
        <span className="quest-detail-xp">
          <Zap size={16} fill="currentColor" />
          {quest.xp} XP
        </span>
      </div>
      <DialogHeader>
        <div className="quest-card-meta">
          <span>{quest.difficulty} mission</span>
          <span>
            <MapPin size={12} />
            {quest.location}
          </span>
        </div>
        <DialogTitle>{quest.title}</DialogTitle>
        <DialogDescription>{quest.description}</DialogDescription>
      </DialogHeader>
      <div className="quest-requirements">
        <h4>Your mission</h4>
        {quest.requirements.map((r, i) => (
          <div key={r}>
            <span>{completed ? <Check size={11} /> : i + 1}</span>
            <p>{r}</p>
          </div>
        ))}
      </div>
      <div className="quest-detail-facts">
        <span>
          <Users size={13} />
          {fmt(quest.participants)} / {fmt(quest.limit)} participants
        </span>
        <span>
          <Clock3 size={13} />
          Festival sandbox · through 2030
        </span>
      </div>
      {completed ? (
        <div className="success-callout">
          <CheckCheck size={25} />
          <div>
            <strong>Memory made. XP earned.</strong>
            <p>+{quest.xp} lifetime XP. This mission can only award XP once.</p>
          </div>
        </div>
      ) : !accepted ? (
        <Button
          className="primary-action full-width"
          disabled={busy || quest.status !== "active"}
          onClick={() => run(() => act("acceptQuest", { questId: quest.id }))}
        >
          {busy ? (
            <LoaderCircle className="animate-spin" size={16} />
          ) : (
            <Zap size={16} />
          )}
          Accept quest <ArrowRight size={15} />
        </Button>
      ) : submission ? (
        <div className="submission-feedback">
          <span className={`status-pill status-${submission.status}`}>
            {submission.status === "pending" ? (
              <Clock3 size={13} />
            ) : (
              <Check size={13} />
            )}
            {submission.status}
          </span>
          <h4>
            {submission.status === "pending"
              ? "You made it. Now the artist takes a look."
              : submission.status === "approved"
                ? "Your moment got the green light."
                : "This take wasn’t selected."}
          </h4>
          <p>
            {submission.status === "pending"
              ? "Your footage is in the review queue. XP is awarded only after approval. Switch to the artist or sponsor workspace to continue the demo."
              : "Reviews are final in this demo. Try a different creator mission."}
          </p>
          {submission.assetId && (
            <video
              src={`/api/media/${submission.assetId}`}
              controls
              playsInline
              preload="metadata"
              className="submission-video"
            />
          )}
          <Button
            className="secondary-action"
            disabled={busy || !!submission.renderJobId}
            onClick={() =>
              run(() =>
                act("createRender", {
                  submissionId: submission.id,
                  duration: 10,
                  title: quest.title,
                })
              )
            }
          >
            <Clapperboard size={15} />
            {submission.renderJobId
              ? "Edit queued — view in Creator Hub"
              : "Generate a 10-second edit"}
          </Button>
        </div>
      ) : quest.verification === "qr" ? (
        <div className="verification-form">
          <label className="field-label" htmlFor="station-token">
            Signed station token
          </label>
          <textarea
            id="station-token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Scan the station QR or paste your token here…"
            rows={3}
          />
          <div className="button-row">
            <Button
              className="primary-action"
              disabled={busy || !token.trim()}
              onClick={() =>
                run(() =>
                  act("completeQuest", {
                    questId: quest.id,
                    token: token.trim(),
                  })
                )
              }
            >
              {busy ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <ShieldCheck size={15} />
              )}
              Verify check-in
            </Button>
            <Button
              className="secondary-action"
              onClick={() => setCameraOn(!cameraOn)}
            >
              <Camera size={15} />
              {cameraOn ? "Stop camera" : "Scan QR"}
            </Button>
          </div>
          {cameraOn && (
            <video
              ref={cameraVideo}
              className="camera-preview"
              muted
              playsInline
            />
          )}
          <div className="demo-station">
            <div>
              <Sparkles size={15} />
              <p>
                No festival station? Try the demo.
                <small>
                  Creates and verifies a real signed, single-use token. This is
                  not proof of a physical visit.
                </small>
              </p>
            </div>
            <Button
              variant="outline"
              className="secondary-action"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const result = await act("demoQr", { questId: quest.id })
                  if (result?.token)
                    await act("completeQuest", {
                      questId: quest.id,
                      token: result.token,
                    })
                })
              }
            >
              Use demo station <ArrowRight size={13} />
            </Button>
          </div>
          <p className="fine-print">
            Station tokens expire in 5 minutes. Camera use is optional; no
            location is collected.
          </p>
        </div>
      ) : quest.verification === "trivia" ? (
        <div className="verification-form">
          <label htmlFor="trivia-answer" className="field-label">
            Which sea borders Costinești?
          </label>
          <input
            id="trivia-answer"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Your answer…"
          />
          <Button
            className="primary-action"
            disabled={busy || !answer.trim()}
            onClick={() =>
              run(() => act("completeQuest", { questId: quest.id, answer }))
            }
          >
            Check answer <ArrowRight size={15} />
          </Button>
        </div>
      ) : (
        <div className="verification-form">
          <label className="upload-zone">
            <UploadCloud size={26} />
            <strong>{file ? file.name : "Drop your festival POV here"}</strong>
            <span>Choose a video · MP4 or WebM · up to 80 MB</span>
            <input
              type="file"
              accept="video/mp4,video/webm"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f && f.size > 80 * 1024 * 1024) {
                  notify("Video must be under 80 MB.", "error")
                  return
                }
                setFile(f || null)
              }}
            />
          </label>
          <label className="field-label" htmlFor="submission-caption">
            Give your moment a caption
          </label>
          <input
            id="submission-caption"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Some nights deserve a replay…"
            maxLength={1000}
          />
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={rights}
              onChange={(e) => setRights(e.target.checked)}
            />
            <span>
              I own this footage and have permission from everyone featured.
            </span>
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>
              I consent to review and a promotional demo edit for this campaign.
              This does not transfer copyright or grant a commercial license.
            </span>
          </label>
          <Button
            className="primary-action full-width"
            disabled={busy || !file || !rights || !consent}
            onClick={() => run(upload)}
          >
            {busy ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <UploadCloud size={16} />
            )}
            {busy ? "Uploading your moment…" : "Submit for review"}
          </Button>
          <p className="fine-print">
            Real uploads, stored locally. Shared demo identities can access demo
            media. Do not upload sensitive footage. XP requires artist/sponsor
            approval.
          </p>
        </div>
      )}
    </>
  )
}
export function ArtistDetail({
  artist,
  state,
  act,
  onQuest,
}: {
  artist: Artist
  state: FestivalState
  act: Act
  onQuest: (q: Quest) => void
}) {
  const [busy, setBusy] = useState(false)
  const favorite = state.profile.favoriteArtistIds.includes(artist.id)
  const quests = state.quests.filter((q) => q.artistId === artist.id)
  return (
    <>
      <div
        className="artist-detail-art"
        style={{
          backgroundImage: `linear-gradient(0deg, #161719, transparent), url(${artist.image})`,
        }}
      >
        <AudioLines size={40} />
        <span>{artist.name}</span>
      </div>
      <DialogHeader>
        <div className="section-topline">
          <DialogTitle>{artist.name}</DialogTitle>
          <Button
            className={`favorite-button ${favorite ? "is-favorite" : ""}`}
            variant="outline"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              await act("toggleFavorite", { artistId: artist.id })
              setBusy(false)
            }}
          >
            <Heart size={15} fill={favorite ? "currentColor" : "none"} />
            {favorite ? "Saved to your lineup" : "Add to my lineup"}
          </Button>
        </div>
        <DialogDescription>{artist.bio}</DialogDescription>
      </DialogHeader>
      <div className="artist-detail-meta">
        <span>
          <Music2 size={16} />
          {artist.genre}
        </span>
        <span>
          <MapPin size={16} />
          {artist.stage}
        </span>
        <span>
          <CalendarIcon />
          {artist.time}
        </span>
      </div>
      <div className="info-callout">
        <Sparkles size={18} />
        <p>
          {artist.emerging
            ? "An emerging-artist editorial pick, based on your saved Romanian trap artists. Recommendation is illustrative, not a measured taste model."
            : "Add this artist to your lineup to keep their set on your radar. Dates and lineup are illustrative demo data, not official announcements."}
        </p>
      </div>
      <h4 className="dialog-section-title">Get closer to the music</h4>
      <div className="search-results">
        {quests.length ? (
          quests.map((q) => (
            <button key={q.id} onClick={() => onQuest(q)}>
              <span className="result-icon">
                <Zap size={18} />
              </span>
              <span>
                <strong>{q.title}</strong>
                <small>
                  {q.xp} XP · {q.location}
                </small>
              </span>
              <ChevronRight size={16} />
            </button>
          ))
        ) : (
          <div className="empty-copy">
            No artist missions yet. Save this artist and explore the rest of the
            lineup.
          </div>
        )}
      </div>
    </>
  )
}
function CalendarIcon() {
  return <Clock3 size={16} />
}
function Leaderboard({ state }: { state: FestivalState }) {
  const [tab, setTab] = useState("Individuals")
  const entries = [...state.leaderboard].sort((a, b) => b.xp - a.xp)
  const rank = entries.findIndex((p) => p.id === state.profile.id) + 1
  return (
    <>
      <Heading
        eyebrow="MAKE YOUR MARK"
        title="Good energy climbs the ranks."
        description="Every verified mission counts. Every creator deserves credit."
      />
      <div className="leaderboard-summary">
        <div>
          <Trophy size={29} />
          <span>
            YOUR FESTIVAL RANK
            <strong>
              #{rank}
              <small>of {entries.length} demo attendees</small>
            </strong>
          </span>
        </div>
        <div>
          <Zap size={25} />
          <span>
            LIFETIME XP
            <strong>
              {fmt(state.profile.xp)}
              <small>earned, never bought</small>
            </strong>
          </span>
        </div>
        <div>
          <ShieldCheck size={27} />
          <span>
            FAIR PLAY, ALWAYS
            <strong>
              One mission.<small>One XP award. Server verified.</small>
            </strong>
          </span>
        </div>
      </div>
      <section className="panel leaderboard-panel">
        <div className="section-topline">
          <h2>The ones making waves</h2>
          <span className="small-pill">SHARED DEMO STANDINGS</span>
        </div>
        <div className="filter-tabs artist-filters">
          {["Individuals", "Squads"].map((t) => (
            <button
              key={t}
              className={tab === t ? "filter-active" : ""}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "Individuals" ? (
          <div className="leaderboard-table">
            <div className="leaderboard-row leaderboard-table-head">
              <span>RANK</span>
              <span>FESTIVAL EXPLORER</span>
              <span>LEVEL</span>
              <span>TOTAL XP</span>
            </div>
            {entries.map((p, i) => (
              <div
                key={p.id}
                className={`leaderboard-row ${p.id === state.profile.id ? "leaderboard-you" : ""}`}
              >
                <span className={`rank-number rank-${i}`}>
                  {i < 3 ? <Crown size={20} /> : String(i + 1).padStart(2, "0")}
                  <small>{i < 3 ? i + 1 : ""}</small>
                </span>
                <span className="leaderboard-person">
                  <Avatar name={p.name} color={p.color} />
                  <span>
                    <strong>
                      {p.name}
                      {p.id === state.profile.id && <i>YOU</i>}
                    </strong>
                    <small>{p.handle}</small>
                  </span>
                </span>
                <span className="level-cell">
                  Lvl {Math.floor(p.xp / 400) + 1}
                </span>
                <span className="leaderboard-xp">
                  {fmt(p.xp)} <small>XP</small>
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="squad-standing">
            <Users size={32} />
            <div>
              <h3>The Coastal Crew</h3>
              <p>
                Illustrative squad with three seeded members
                {state.profile.squadId ? " and you" : ""}.
              </p>
            </div>
            <strong>
              {fmt(
                entries
                  .filter(
                    (p) => p.id !== state.profile.id || !!state.profile.squadId
                  )
                  .reduce((s, p) => s + p.xp, 0)
              )}
              <small>combined XP</small>
            </strong>
            <Link href="/squad" className="text-link">
              Meet the crew <ArrowRight size={14} />
            </Link>
          </div>
        )}
        <p className="fine-print">
          Other attendees are seeded demo profiles. Your verified actions and
          approvals update these standings. Reward spending never reduces
          lifetime XP.
        </p>
      </section>
    </>
  )
}
function Rewards({ state, act }: { state: FestivalState; act: Act }) {
  const [rewardId, setRewardId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const balance = state.profile.xp - state.profile.spentXp
  const reward = state.rewards.find((r) => r.id === rewardId)
  const icons = { shirt: Shirt, ticket: Ticket, drink: Wine, star: Star }
  return (
    <>
      <Heading
        eyebrow="YOU’VE EARNED IT"
        title="Good memories come with perks."
        description="Turn your quest XP into a little extra festival magic."
      >
        <span className="balance-tag">
          <Zap size={18} />
          <span>
            {fmt(balance)}
            <small>spendable XP</small>
          </span>
        </span>
      </Heading>
      <div className="info-callout rewards-disclaimer">
        <Gift size={20} />
        <p>
          Demo rewards only. No physical merchandise, admission, drink, or
          real-world entitlement is issued. Redemptions use transactional stock
          checks and cannot be duplicated.
        </p>
      </div>
      <div className="reward-grid">
        {state.rewards.map((r, i) => {
          const Icon = icons[r.icon]
          const redeemed = state.profile.redeemedRewardIds.includes(r.id)
          return (
            <section className="reward-card panel" key={r.id}>
              <div className={`reward-art reward-art-${i}`}>
                <Icon size={74} strokeWidth={1.15} />
                <span className="reward-art-label">
                  BEACH, PLEASE!<small>THE GOOD STUFF.</small>
                </span>
                <span className="reward-stock">{r.stock} LEFT · DEMO</span>
              </div>
              <div className="reward-card-copy">
                <span className="eyebrow">
                  {
                    [
                      "REFUEL & RECHARGE",
                      "WEAR THE MEMORY",
                      "BEHIND THE SCENES",
                      "YOUR MOMENT TO SHINE",
                    ][i]
                  }
                </span>
                <h2>{r.title}</h2>
                <p>{r.description}</p>
                <div className="section-topline">
                  <strong className="reward-price">
                    <Zap size={14} />
                    {fmt(r.cost)} XP
                  </strong>
                  <Button
                    className={redeemed ? "secondary-action" : "primary-action"}
                    disabled={redeemed || balance < r.cost || r.stock < 1}
                    onClick={() => setRewardId(r.id)}
                  >
                    {redeemed ? (
                      <>
                        <Check size={13} />
                        Redeemed
                      </>
                    ) : balance < r.cost ? (
                      "Keep questing"
                    ) : (
                      <>
                        Unlock reward <ArrowRight size={13} />
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </section>
          )
        })}
      </div>
      <Dialog
        open={!!reward}
        onOpenChange={(open) => {
          if (!open) setRewardId(null)
        }}
      >
        <DialogContent className="festival-dialog">
          <DialogHeader>
            <DialogTitle>Make it yours: {reward?.title}</DialogTitle>
            <DialogDescription>
              Spend {reward ? fmt(reward.cost) : 0} XP from your reward balance?
              Your level and leaderboard position won’t change.
            </DialogDescription>
          </DialogHeader>
          <p className="fine-print">
            This is a virtual demo redemption, not a real voucher or order.
          </p>
          <Button
            className="primary-action full-width"
            disabled={busy}
            onClick={async () => {
              if (!reward) return
              setBusy(true)
              const result = await act("redeemReward", { rewardId: reward.id })
              setBusy(false)
              if (result) setRewardId(null)
            }}
          >
            {busy ? (
              <LoaderCircle className="animate-spin" size={15} />
            ) : (
              <Gift size={15} />
            )}
            Confirm demo redemption
          </Button>
        </DialogContent>
      </Dialog>
    </>
  )
}
function Squad({
  state,
  act,
  notify,
}: {
  state: FestivalState
  act: Act
  notify: Notify
}) {
  const [busy, setBusy] = useState(false)
  const joined = !!state.profile.squadId
  const members = state.leaderboard.filter(
    (p) => p.id !== state.profile.id || joined
  )
  return (
    <>
      <Heading
        eyebrow="FIND YOUR PEOPLE"
        title="Same wavelength. Better stories."
        description="Big moments are better when you don’t have to explain them later."
      />
      <section className="squad-hero">
        <div>
          <span className="hero-pill">
            <Users size={12} /> THE COASTAL CREW
          </span>
          <h2>
            Good music.
            <br />
            Even better company.
          </h2>
          <p>
            A demo squad for the ones who always say “one more set.”
            <br />
            Join the crew and see your shared energy add up.
          </p>
          <div className="button-row">
            <Button
              className="primary-action"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                await act(joined ? "leaveSquad" : "joinSquad")
                setBusy(false)
              }}
            >
              {joined ? "Leave demo squad" : "Join the Coastal Crew"}
              {busy ? (
                <LoaderCircle className="animate-spin" size={15} />
              ) : (
                <ArrowRight size={15} />
              )}
            </Button>
            {joined && (
              <Button
                className="secondary-action"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      `${window.location.origin}/squad`
                    )
                    notify(
                      "Demo squad page copied. This is not a private invite."
                    )
                  } catch {
                    notify(
                      "Clipboard unavailable. Share the /squad page manually.",
                      "info"
                    )
                  }
                }}
              >
                Share squad page
              </Button>
            )}
          </div>
        </div>
        <div className="squad-art">
          <Users size={95} strokeWidth={1} />
          <span>
            THE
            <br />
            <b>COASTAL</b>
            <br />
            CREW.
          </span>
          <Waves size={30} />
        </div>
      </section>
      <div className="squad-columns">
        <section className="panel">
          <div className="section-topline">
            <h2>The crew</h2>
            <span className="small-pill">{members.length} DEMO MEMBERS</span>
          </div>
          {members.map((m) => (
            <div className="squad-member" key={m.id}>
              <Avatar name={m.name} color={m.color} />
              <span>
                <strong>
                  {m.name}
                  {m.id === state.profile.id ? " (you)" : ""}
                </strong>
                <small>{m.handle}</small>
              </span>
              <span className="lime-text">{fmt(m.xp)} XP</span>
            </div>
          ))}
        </section>
        <section className="panel squad-challenge">
          <span className="stat-icon stat-purple">
            <Zap size={24} />
          </span>
          <h2>The next story starts together.</h2>
          <p>
            Your combined demo squad XP is{" "}
            <strong>{fmt(members.reduce((s, m) => s + m.xp, 0))}</strong>.
            Individual verified quests contribute automatically to this view.
          </p>
          <Link href="/quests" className="primary-action">
            Find a mission <ArrowRight size={14} />
          </Link>
          <p className="fine-print">
            Joining is persisted. Other members are illustrative; there are no
            real invites, messaging, or shared verification in this MVP.
          </p>
        </section>
      </div>
    </>
  )
}
function Profile({
  state,
  openQuest,
}: {
  state: FestivalState
  openQuest: (q: Quest) => void
}) {
  const level = Math.floor(state.profile.xp / 400) + 1
  const achievements = [
    {
      title: "First wave",
      text: "Complete your first quest",
      done: state.profile.completedQuestIds.length > 0,
      icon: Waves,
    },
    {
      title: "Making waves",
      text: "Earn 2,000 lifetime XP",
      done: state.profile.xp >= 2000,
      icon: Zap,
    },
    {
      title: "Creator energy",
      text: "Get a creator submission approved",
      done: state.submissions.some(
        (s) => s.userId === state.profile.id && s.status === "approved"
      ),
      icon: Camera,
    },
    {
      title: "Better together",
      text: "Join the Coastal Crew",
      done: !!state.profile.squadId,
      icon: Users,
    },
    {
      title: "Next wave hunter",
      text: "Complete the RAVA discovery quest",
      done: state.profile.completedQuestIds.includes("quest-rava"),
      icon: Mic2,
    },
    {
      title: "Good footprint",
      text: "Check in at the recycling station",
      done: state.profile.completedQuestIds.includes("quest-green"),
      icon: Leaf,
    },
  ]
  return (
    <>
      <Heading
        eyebrow="YOUR FESTIVAL ID"
        title="Hey, wave maker."
        description="A little proof you’re living your best festival life."
      />
      <section className="profile-overview panel">
        <span className="profile-large-initials">AM</span>
        <div>
          <span className="eyebrow">THE FESTIVAL EXPLORER</span>
          <h2>{state.profile.name}</h2>
          <p>
            {state.profile.handle} <i /> Coastline crew, class of ’26
          </p>
          <span className="level-pill">
            LEVEL {level} · {fmt(state.profile.xp)} LIFETIME XP
          </span>
        </div>
        <Link href="/wrapped" className="primary-action">
          <Sparkles size={15} />
          Your Festival Wrapped <ArrowRight size={14} />
        </Link>
      </section>
      <section>
        <div className="section-heading">
          <div>
            <h2>A collection of good moments</h2>
            <p>Badges unlock from your actual demo activity.</p>
          </div>
          <span className="small-pill">
            {achievements.filter((a) => a.done).length} / {achievements.length}{" "}
            UNLOCKED
          </span>
        </div>
        <div className="achievement-grid">
          {achievements.map((a) => (
            <div
              className={`achievement-card panel ${a.done ? "achievement-unlocked" : ""}`}
              key={a.title}
            >
              <span>
                <a.icon size={31} strokeWidth={1.4} />
              </span>
              <h3>{a.title}</h3>
              <p>{a.text}</p>
              <small>{a.done ? "UNLOCKED" : "KEEP EXPLORING"}</small>
            </div>
          ))}
        </div>
      </section>
      <section className="panel profile-active">
        <div className="section-topline">
          <h2>Your active adventures</h2>
          <Link href="/quests" className="text-link">
            Explore quests <ArrowRight size={13} />
          </Link>
        </div>
        <div className="search-results">
          {state.quests
            .filter(
              (q) =>
                state.profile.acceptedQuestIds.includes(q.id) &&
                !state.profile.completedQuestIds.includes(q.id)
            )
            .map((q) => (
              <button key={q.id} onClick={() => openQuest(q)}>
                <span className="result-icon">
                  <Zap size={16} />
                </span>
                <span>
                  <strong>{q.title}</strong>
                  <small>In progress · {q.xp} XP</small>
                </span>
                <ArrowRight size={15} />
              </button>
            ))}
        </div>
        {state.profile.acceptedQuestIds.length === 0 && (
          <p className="empty-copy">
            Your next great story is one quest away. Accept a mission to begin.
          </p>
        )}
      </section>
      <div className="info-callout">
        <ShieldCheck size={20} />
        <p>
          Shared demo profile, not a private account. Location is never tracked.
          Your starting 2,450 XP and 3-day streak are seed values; new
          completions and rewards are persisted on the server.
        </p>
      </div>
    </>
  )
}
function CreatorSubmissions({ state, act, notify, refresh }: WorkspaceProps) {
  const [busyId, setBusyId] = useState<string | null>(null)
  const mine = state.submissions.filter((s) => s.userId === state.profile.id)
  const myJobs = state.renderJobs.filter((j) =>
    mine.some((s) => s.id === j.submissionId)
  )
  const pending = myJobs.some((j) =>
    ["queued", "analyzing", "rendering"].includes(j.status)
  )
  useEffect(() => {
    if (!pending) return
    const timer = setInterval(() => {
      refresh().catch(() => {})
    }, 4000)
    return () => clearInterval(timer)
  }, [pending, refresh])
  return (
    <section className="panel creator-submissions">
      <div className="section-topline">
        <h2>Your creative footprint</h2>
        <span className="small-pill">{mine.length} SUBMISSIONS</span>
      </div>
      {!mine.length ? (
        <div className="empty-state">
          <Camera size={29} />
          <h3>Your first story is still unwritten.</h3>
          <p>Pick a mission above, upload your own clip, and make it count.</p>
        </div>
      ) : (
        mine.map((s) => {
          const campaign = state.campaigns.find((c) => c.id === s.campaignId)
          const job = state.renderJobs.find((j) => j.id === s.renderJobId)
          return (
            <div className="creator-submission-row" key={s.id}>
              <div className="submission-thumb">
                {s.assetId ? (
                  <video
                    src={`/api/media/${s.assetId}`}
                    controls
                    playsInline
                    preload="metadata"
                  />
                ) : (
                  <Clapperboard size={24} />
                )}
              </div>
              <div className="creator-submission-copy">
                <span className={`status-pill status-${s.status}`}>
                  {s.status}
                </span>
                <h3>{campaign?.title}</h3>
                <p>{s.caption}</p>
                <small>
                  {s.status === "approved"
                    ? `+${campaign?.xp || 0} XP awarded`
                    : "XP awarded only after campaign-owner approval"}
                </small>
                {job && (
                  <span className={`render-status render-${job.status}`}>
                    Edit: {job.status}
                    {job.error && ` — ${job.error}`}
                  </span>
                )}
              </div>
              {job?.status === "completed" ? (
                <div className="completed-render">
                  <video
                    src={`/api/media/${job.id}`}
                    controls
                    playsInline
                    preload="metadata"
                  />
                  <a
                    href={`/api/media/${job.id}`}
                    download={`${job.id}.mp4`}
                    className="secondary-action"
                  >
                    <ArrowDownToLine size={13} />
                    Download MP4
                  </a>
                </div>
              ) : (
                <Button
                  className="secondary-action"
                  disabled={
                    (!!job && job.status !== "failed") || busyId === s.id
                  }
                  onClick={async () => {
                    setBusyId(s.id)
                    await act("createRender", {
                      submissionId: s.id,
                      duration: 10,
                      title: campaign?.title || "My festival story",
                    })
                    setBusyId(null)
                  }}
                >
                  <Clapperboard size={14} />
                  {job && job.status !== "failed"
                    ? "Edit in progress"
                    : "Generate 10s edit"}
                </Button>
              )}
            </div>
          )
        })
      )}
      {pending && !state.workerAvailable && (
        <div className="info-callout">
          <Clapperboard size={18} />
          <p>
            Your edit is queued. Start the separate FFmpeg worker with{" "}
            <code>bun run worker</code>. Rendering is real, not simulated, and
            never runs inside an API request.
          </p>
        </div>
      )}
      <button
        className="text-link creator-refresh"
        onClick={() =>
          refresh()
            .then(() => notify("Your submissions are up to date."))
            .catch(() => notify("Couldn’t refresh submissions.", "error"))
        }
      >
        Refresh submissions <ArrowRight size={13} />
      </button>
    </section>
  )
}

export function WrappedView({
  state,
  notify,
}: {
  state: FestivalState
  notify: Notify
}) {
  const [slide, setSlide] = useState(0)
  const [exporting, setExporting] = useState(false)
  const completed = state.quests.filter((q) =>
    state.profile.completedQuestIds.includes(q.id)
  )
  const attended = state.artists.filter((a) =>
    completed.some((q) => q.artistId === a.id && q.verification === "qr")
  )
  const approved = state.submissions.filter(
    (s) => s.userId === state.profile.id && s.status === "approved"
  ).length
  const personality = approved
    ? "The Content Creator"
    : attended.length > 1
      ? "The Artist Hunter"
      : state.profile.squadId
        ? "The Social Butterfly"
        : "The Festival Explorer"
  const rank =
    [...state.leaderboard]
      .sort((a, b) => b.xp - a.xp)
      .findIndex((p) => p.id === state.profile.id) + 1
  const slides = [
    {
      eyebrow: "YOUR SUMMER, REPLAYED.",
      title: "You came for\nthe music.\nYou made it\na story.",
      stat: fmt(state.profile.xp),
      label: "LIFETIME XP · INCLUDING DEMO STARTING XP",
      bottom: `${completed.length} QUESTS. COUNTLESS POSSIBILITIES.`,
    },
    {
      eyebrow: "THAT’S YOUR KIND OF ENERGY.",
      title: personality
        .replace("The ", "THE\n")
        .toUpperCase()
        .replace("Festival ", "FESTIVAL\n"),
      stat: `#${rank}`,
      label: "ON THE DEMO LEADERBOARD",
      bottom: `${attended.length} ARTIST CHECK-INS · ${approved} APPROVED CREATIONS`,
    },
    {
      eyebrow: "THE BEST PART? YOU WERE THERE.",
      title: "Same coast.\nNew friends.\nYour kind\nof loud.",
      stat: String(completed.length).padStart(2, "0"),
      label: "VERIFIED QUESTS COMPLETED",
      bottom: `${state.profile.squadId ? "COASTAL CREW MEMBER" : "THE NEXT WAVE IS YOURS"} · SUMMER ’26`,
    },
  ]
  const active = slides[slide]
  async function exportPng() {
    setExporting(true)
    try {
      const escape = (s: string) =>
        s.replace(
          /[&<>"']/g,
          (c) =>
            ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&apos;",
            })[c]!
        )
      const lines = active.title
        .split("\n")
        .map((l, i) => `<tspan x="84" dy="${i ? 136 : 0}">${escape(l)}</tspan>`)
        .join("")
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><rect width="1080" height="1920" fill="#cffa58"/><circle cx="1000" cy="970" r="430" fill="none" stroke="#192414" stroke-width="2" opacity=".2"/><circle cx="1000" cy="970" r="360" fill="none" stroke="#192414" stroke-width="2" opacity=".2"/><text x="84" y="130" font-family="Arial" font-size="42" font-weight="900" fill="#182111">beach, please! / WRAPPED</text><text x="84" y="280" font-family="Arial" font-size="24" letter-spacing="4" fill="#26331a">${escape(active.eyebrow)}</text><text x="84" y="470" font-family="Arial" font-size="118" font-weight="900" letter-spacing="-6" fill="#182111">${lines}</text><line x1="84" x2="996" y1="1100" y2="1100" stroke="#182111" opacity=".3"/><text x="84" y="1360" font-family="Arial" font-size="200" font-weight="900" letter-spacing="-10" fill="#182111">${escape(active.stat)}</text><text x="84" y="1430" font-family="Arial" font-size="21" letter-spacing="2" fill="#26331a">${escape(active.label)}</text><text x="84" y="1620" font-family="Arial" font-size="31" font-weight="700" fill="#182111">ALEX MORGAN / @ALEXWAVES</text><text x="84" y="1690" font-family="Arial" font-size="22" fill="#26331a">${escape(active.bottom)}</text><text x="84" y="1820" font-family="Arial" font-size="19" fill="#26331a">INDEPENDENT FESTIVAL DEMO · ILLUSTRATIVE 2026 EDITION</text></svg>`
      const url = URL.createObjectURL(
        new Blob([svg], { type: "image/svg+xml" })
      )
      try {
        const img = new Image()
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve()
          img.onerror = reject
          img.src = url
        })
        const canvas = document.createElement("canvas")
        canvas.width = 1080
        canvas.height = 1920
        const context = canvas.getContext("2d")
        if (!context) throw new Error("Export unavailable")
        context.drawImage(img, 0, 0)
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error("Export failed"))),
            "image/png"
          )
        )
        const download = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = download
        a.download = `alex-festival-wrapped-${slide + 1}.png`
        a.click()
        setTimeout(() => URL.revokeObjectURL(download), 5000)
        notify("Your 1080 × 1920 story is ready. Take the memory with you.")
      } finally {
        URL.revokeObjectURL(url)
      }
    } catch {
      notify(
        "Couldn’t export this story. Please try a different browser.",
        "error"
      )
    } finally {
      setExporting(false)
    }
  }
  return (
    <div className="wrapped-layout">
      <div className={`wrapped-story wrapped-story-${slide}`}>
        <div className="story-progress">
          {slides.map((_, i) => (
            <button
              key={i}
              aria-label={`View story ${i + 1}`}
              onClick={() => setSlide(i)}
              className={i <= slide ? "story-progress-active" : ""}
            />
          ))}
        </div>
        <div className="wrapped-story-brand">
          <AudioLines size={19} />
          <b>beach, please!</b>
          <span>WRAPPED ’26</span>
        </div>
        <div className="wrapped-story-content">
          <span>{active.eyebrow}</span>
          <h2>{active.title}</h2>
          <div className="wrapped-big-stat">
            {active.stat}
            <small>{active.label}</small>
          </div>
        </div>
        <div className="wrapped-story-bottom">
          <span>ALEX MORGAN / @ALEXWAVES</span>
          <strong>{active.bottom}</strong>
          <small>INDEPENDENT FESTIVAL DEMO · ILLUSTRATIVE 2026 EDITION</small>
        </div>
        <div className="story-rings">
          <i />
          <i />
          <i />
        </div>
      </div>
      <section className="wrapped-controls">
        <span className="eyebrow">A SUMMER WORTH SAVING</span>
        <h2>
          More than a wristband.
          <br />A little piece of you.
        </h2>
        <p>
          Your recap updates as you complete quests, discover artists, and
          create content. No invented attendance or music history.
        </p>
        <div className="wrapped-metrics">
          <div>
            <Mic2 size={17} />
            <span>Verified artist check-ins</span>
            <strong>{attended.length}</strong>
          </div>
          <div>
            <Zap size={17} />
            <span>Completed quests</span>
            <strong>{completed.length}</strong>
          </div>
          <div>
            <Camera size={17} />
            <span>Approved creations</span>
            <strong>{approved}</strong>
          </div>
          <div>
            <Users size={17} />
            <span>Your squad</span>
            <strong>
              {state.profile.squadId ? "Coastal Crew" : "Going solo"}
            </strong>
          </div>
        </div>
        <div className="story-pagination">
          {slides.map((_, i) => (
            <button
              key={i}
              className={slide === i ? "pagination-active" : ""}
              onClick={() => setSlide(i)}
            >
              {String(i + 1).padStart(2, "0")}
            </button>
          ))}
          <span>YOUR STORY · {slide + 1} OF 3</span>
        </div>
        <Button
          className="primary-action"
          disabled={exporting}
          onClick={exportPng}
        >
          {exporting ? (
            <LoaderCircle size={15} className="animate-spin" />
          ) : (
            <ArrowDownToLine size={16} />
          )}
          Save this story as PNG
        </Button>
        <p className="fine-print">
          Real 9:16 image export. Lifetime XP includes the 2,450 XP demo
          starting balance. Your festival personality is a playful rule-based
          summary, not an AI psychological assessment.
        </p>
      </section>
    </div>
  )
}
