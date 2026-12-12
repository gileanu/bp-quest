"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  AudioLines,
  Bell,
  Camera,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clapperboard,
  Compass,
  Crown,
  Flame,
  Gift,
  House,
  LayoutDashboard,
  MapPin,
  Menu,
  Mic2,
  Music2,
  QrCode,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  WandSparkles,
  Waves,
  X,
  Zap,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type {
  ActionResult,
  Artist,
  FestivalState,
  Notify,
  Quest,
  Role,
} from "@/lib/types"
import {
  AttendeeViews,
  ArtistDetail,
  QuestDetail,
  WrappedView,
} from "@/components/attendee-views"
import { Workspaces } from "@/components/workspaces"

const attendeeNav: {
  label: string
  path: string
  icon: LucideIcon
  tag?: string
}[] = [
  { label: "Home", path: "/", icon: House },
  { label: "Explore", path: "/explore", icon: Compass },
  { label: "Quests", path: "/quests", icon: Zap, tag: "6" },
  { label: "Artists", path: "/artists", icon: Mic2 },
  {
    label: "Creator Hub",
    path: "/creator-hub",
    icon: Clapperboard,
    tag: "NEW",
  },
  { label: "Leaderboard", path: "/leaderboard", icon: Trophy },
  { label: "Rewards", path: "/rewards", icon: Gift },
  { label: "My Squad", path: "/squad", icon: Users },
]
const roleNav: Record<
  Exclude<Role, "attendee">,
  { label: string; path: string; icon: LucideIcon }[]
> = {
  artist: [
    { label: "Overview", path: "/artist", icon: LayoutDashboard },
    { label: "AI Content Studio", path: "/artist/studio", icon: WandSparkles },
    { label: "Campaigns", path: "/artist/campaigns", icon: Zap },
    { label: "Fan Submissions", path: "/artist/submissions", icon: Camera },
    { label: "CrowdCam Lab", path: "/artist/crowdcam", icon: Clapperboard },
    {
      label: "Analytics",
      path: "/artist/analytics",
      icon: ChartNoAxesCombined,
    },
  ],
  sponsor: [
    { label: "Overview", path: "/sponsor", icon: LayoutDashboard },
    { label: "Campaigns", path: "/sponsor/campaigns", icon: Zap },
    { label: "AI Quest Builder", path: "/sponsor/quests", icon: WandSparkles },
    { label: "Submissions", path: "/sponsor/submissions", icon: Camera },
    {
      label: "Analytics",
      path: "/sponsor/analytics",
      icon: ChartNoAxesCombined,
    },
  ],
  organizer: [
    { label: "Overview", path: "/organizer", icon: LayoutDashboard },
    { label: "Quest Engine", path: "/organizer/quests", icon: WandSparkles },
    { label: "Live Control Center", path: "/organizer/live", icon: Activity },
    {
      label: "Analytics",
      path: "/organizer/analytics",
      icon: ChartNoAxesCombined,
    },
  ],
}
export const fmt = (n: number) => n.toLocaleString("en-US")
export function Avatar({
  name = "Alex Morgan",
  size = "",
  color = "lime",
}: {
  name?: string
  size?: string
  color?: string
}) {
  return (
    <span className={`user-avatar ${size} avatar-${color}`} aria-label={name}>
      {name
        .split(" ")
        .map((s) => s[0])
        .slice(0, 2)
        .join("")}
    </span>
  )
}
export function FestivalApp({ initialState }: { initialState: FestivalState }) {
  const [state, setState] = useState(initialState)
  const [connected, setConnected] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [toast, setToast] = useState<{ message: string; kind: string } | null>(
    null
  )
  const [selectedQuest, setSelectedQuest] = useState<string | null>(null)
  const [selectedArtist, setSelectedArtist] = useState<string | null>(null)
  const [modal, setModal] = useState<
    "search" | "notifications" | "scan" | "help" | "wrapped" | null
  >(null)
  const [search, setSearch] = useState("")
  const path = usePathname()
  const router = useRouter()
  const role: Role =
    path.startsWith("/artist/") || path === "/artist"
      ? "artist"
      : path.startsWith("/sponsor")
        ? "sponsor"
        : path.startsWith("/organizer")
          ? "organizer"
          : "attendee"
  const nav: typeof attendeeNav =
    role === "attendee" ? attendeeNav : roleNav[role]
  const activeTitle =
    nav.find((n) => n.path === path)?.label ||
    (path === "/wrapped" ? "Festival Wrapped" : "My profile")
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const notify: Notify = useCallback((message, kind = "success") => {
    setToast({ message, kind })
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 5500)
  }, [])
  const refresh = useCallback(async () => {
    const response = await fetch("/api/festival", { cache: "no-store" })
    if (!response.ok)
      throw new Error("Could not connect to your festival. Please try again.")
    const data: FestivalState = await response.json()
    setState(data)
    setConnected(true)
  }, [])
  useEffect(() => {
    let active = true
    fetch("/api/festival", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Connection unavailable")
        const data: FestivalState = await response.json()
        if (active) {
          setState(data)
          setConnected(true)
        }
      })
      .catch(() => {
        if (active)
          notify(
            "Showing a preview. Your festival could not connect; refresh to retry.",
            "error"
          )
      })
    return () => {
      active = false
    }
  }, [notify])
  useEffect(() => {
    const listener = () => {
      refresh().catch(() => {})
    }
    window.addEventListener("focus", listener)
    return () => window.removeEventListener("focus", listener)
  }, [refresh])
  const act = useCallback(
    async (
      action: string,
      payload: Record<string, unknown> = {}
    ): Promise<ActionResult | undefined> => {
      if (!connected) {
        notify(
          "Connecting to your festival. Please try again in a moment.",
          "info"
        )
        return
      }
      try {
        const response = await fetch("/api/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-demo-role": role },
          body: JSON.stringify({ action, payload }),
        })
        const data = await response.json()
        if (!response.ok)
          throw new Error(
            data.error || "That didn’t go through. Please try again."
          )
        setState(data.state)
        notify(data.message)
        return data as ActionResult
      } catch (error) {
        notify(
          error instanceof Error ? error.message : "Something went wrong.",
          "error"
        )
      }
    },
    [connected, notify, role]
  )
  const openQuest = (quest: Quest) => setSelectedQuest(quest.id)
  const openArtist = (artist: Artist) => setSelectedArtist(artist.id)
  const quest = state.quests.find((q) => q.id === selectedQuest)
  const artist = state.artists.find((a) => a.id === selectedArtist)
  const level = Math.floor(state.profile.xp / 400) + 1
  const nextLevel = level * 400
  const rank =
    [...state.leaderboard]
      .sort((a, b) => b.xp - a.xp)
      .findIndex((p) => p.id === state.profile.id) + 1
  const favorites = state.artists.filter((a) =>
    state.profile.favoriteArtistIds.includes(a.id)
  )
  return (
    <div
      className={`festival-app ${role !== "attendee" ? "management-app" : ""}`}
    >
      {mobileOpen && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <Link
          href="/"
          className="brand"
          aria-label="Beach Please Quest home"
          onClick={() => setMobileOpen(false)}
        >
          <span className="brand-symbol">
            <AudioLines size={26} strokeWidth={2.7} />
          </span>
          <span>
            beach, please!<small>MAKE IT A QUEST.</small>
          </span>
        </Link>
        <button className="festival-switch" onClick={() => setModal("help")}>
          <span className="festival-mini">
            <Waves size={20} />
          </span>
          <span>
            Beach, Please! 2026<small>Costinești, Romania</small>
          </span>
          <ChevronDown size={13} />
        </button>
        <div className="nav-eyebrow">
          {role === "attendee"
            ? "YOUR FESTIVAL"
            : `${role.toUpperCase()} WORKSPACE`}
        </div>
        <nav aria-label="Main navigation">
          {nav.map((item) => (
            <Link
              key={item.path}
              href={item.path}
              className={`nav-link ${path === item.path ? "nav-active" : ""}`}
              onClick={() => setMobileOpen(false)}
            >
              <item.icon size={19} strokeWidth={1.65} />
              <span>{item.label}</span>
              {item.tag && (
                <span
                  className={`nav-tag ${item.tag === "NEW" ? "tag-new" : ""}`}
                >
                  {item.path === "/quests"
                    ? state.quests.filter((q) => q.status === "active").length
                    : item.tag}
                </span>
              )}
            </Link>
          ))}
        </nav>
        {role === "attendee" && (
          <>
            <div className="nav-divider" />
            <Link
              href="/wrapped"
              className={`nav-link wrapped-nav ${path === "/wrapped" ? "nav-active" : ""}`}
              onClick={() => setMobileOpen(false)}
            >
              <Sparkles size={18} />
              <span>My Festival Wrapped</span>
              <ArrowDownLeft size={14} />
            </Link>
          </>
        )}
        <div className="sidebar-bottom">
          <div className="sidebar-promo">
            <span className="promo-spark">
              <Sparkles size={20} />
            </span>
            <div>
              More than a ticket.
              <br />
              <strong>A whole new experience.</strong>
            </div>
            <Link href={role === "attendee" ? "/explore" : "/"}>
              {role === "attendee"
                ? "Explore what’s possible"
                : "Open attendee experience"}
              <ArrowRight size={13} />
            </Link>
          </div>
          <button className="nav-link" onClick={() => setModal("help")}>
            <CircleHelp size={18} />
            <span>Help & demo guide</span>
            <span className="shortcut">?</span>
          </button>
          <Link
            href="/profile"
            className="sidebar-profile"
            onClick={() => setMobileOpen(false)}
          >
            <Avatar />
            <span>
              Alex Morgan<small>Festival explorer · Lvl {level}</small>
            </span>
            <Settings2 size={16} />
          </Link>
        </div>
      </aside>
      <div className="app-body">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={21} />
            </button>
            <span className="breadcrumb-festival">Festival experience</span>
            <ChevronRight size={13} />
            <span>{activeTitle}</span>
          </div>
          <div className="topbar-right">
            <span className="demo-tag">
              <i />
              DEMO EXPERIENCE
            </span>
            <label className="role-switch">
              <span className="sr-only">Switch demo role</span>
              <select
                aria-label="Switch demo role"
                value={role}
                onChange={(e) =>
                  router.push(
                    e.target.value === "attendee" ? "/" : `/${e.target.value}`
                  )
                }
              >
                <option value="attendee">Attendee view</option>
                <option value="artist">Artist workspace</option>
                <option value="sponsor">Sponsor workspace</option>
                <option value="organizer">Organizer workspace</option>
              </select>
              <ChevronDown size={12} />
            </label>
            <div className="topbar-divider" />
            <button
              className="icon-button search-toggle"
              aria-label="Search festival"
              onClick={() => setModal("search")}
            >
              <Search size={19} />
            </button>
            <button
              className="icon-button notification-toggle"
              aria-label="Open notifications"
              onClick={() => setModal("notifications")}
            >
              <Bell size={18} />
              <i />
            </button>
            <Link href="/profile" aria-label="Open your profile">
              <Avatar size="avatar-small" />
            </Link>
          </div>
        </header>
        <main
          className={`main-content ${role !== "attendee" ? "management-main" : ""}`}
        >
          {!connected && (
            <div className="connection-strip" role="status">
              Connecting to your festival…{" "}
              <button
                onClick={() =>
                  refresh().catch(() =>
                    notify("Still unable to connect.", "error")
                  )
                }
              >
                Retry
              </button>
            </div>
          )}
          {role === "attendee" ? (
            <>
              {path === "/" && (
                <>
                  <div className="page-heading">
                    <div>
                      <div className="eyebrow">
                        <span className="tiny-dot" /> JULY 9–13, 2026{" "}
                        <span className="eyebrow-separator">/</span> COSTINEȘTI,
                        ROMANIA
                      </div>
                      <h1>
                        Good vibes only, Alex{" "}
                        <span className="greeting-wave">✌️</span>
                      </h1>
                      <p>
                        Your people. Your music. Your next unforgettable moment.
                      </p>
                    </div>
                    <Button
                      className="scan-button"
                      variant="outline"
                      onClick={() => setModal("scan")}
                    >
                      <QrCode size={16} /> Scan & earn
                    </Button>
                  </div>
                  <div className="home-layout">
                    <div className="home-main">
                      <section className="festival-hero">
                        <div className="hero-photo" />
                        <div className="hero-grain" />
                        <div className="hero-content">
                          <span className="hero-pill">
                            <Zap size={11} fill="currentColor" /> NOT JUST A
                            FESTIVAL. YOUR PLAYGROUND.
                          </span>
                          <h2>
                            LIVE THE MUSIC.
                            <br />
                            <span>
                              LEVEL UP THE
                              <br className="hero-break" /> MOMENT.
                            </span>
                          </h2>
                          <p>
                            Chase the music. Take on quests. Get rewarded.
                            <br />
                            This summer, you’re part of the headline.
                          </p>
                          <div className="hero-actions">
                            <Link href="/quests" className="primary-action">
                              Find your next quest <ArrowRight size={16} />
                            </Link>
                            <Link href="/artists" className="hero-secondary">
                              <Music2 size={15} /> Explore the lineup
                            </Link>
                          </div>
                          <div className="hero-bottom">
                            <span>
                              <MapPin size={12} /> THE BLACK SEA IS CALLING
                            </span>
                            <span>
                              09 — 13 JUL <ArrowRight size={13} />
                            </span>
                          </div>
                        </div>
                        <div className="hero-sticker">
                          <Waves size={22} />
                          <span>
                            5 DAYS.
                            <br />
                            NO LIMITS.
                          </span>
                        </div>
                      </section>
                      <div className="quick-stats">
                        <div>
                          <span className="stat-icon stat-lime">
                            <Zap size={19} />
                          </span>
                          <div>
                            <span>Total XP</span>
                            <strong>
                              {fmt(state.profile.xp)}
                              <small>XP</small>
                            </strong>
                          </div>
                          <span className="stat-detail">Keep it going ↗</span>
                        </div>
                        <div>
                          <span className="stat-icon stat-purple">
                            <Check size={19} />
                          </span>
                          <div>
                            <span>Quests completed</span>
                            <strong>
                              {String(
                                state.profile.completedQuestIds.length
                              ).padStart(2, "0")}
                              <small>/ {state.quests.length}</small>
                            </strong>
                          </div>
                        </div>
                        <div>
                          <span className="stat-icon stat-orange">
                            <Flame size={19} />
                          </span>
                          <div>
                            <span>Daily streak</span>
                            <strong>
                              {state.profile.streak}
                              <small>days</small>
                            </strong>
                          </div>
                        </div>
                        <div>
                          <span className="stat-icon stat-yellow">
                            <Trophy size={18} />
                          </span>
                          <div>
                            <span>Your rank</span>
                            <strong>
                              #{rank}
                              <small>in the mix</small>
                            </strong>
                          </div>
                        </div>
                      </div>
                      <AttendeeViews
                        state={state}
                        act={act}
                        notify={notify}
                        refresh={refresh}
                        section="home"
                        openQuest={openQuest}
                        openArtist={openArtist}
                      />
                    </div>
                    <aside className="right-rail">
                      <section className="profile-panel panel">
                        <div className="panel-topline">
                          <span>YOUR FESTIVAL ID</span>
                          <Crown size={15} />
                        </div>
                        <div className="profile-identity">
                          <div className="profile-avatar-ring">
                            <Avatar size="avatar-large" />
                            <span>{level}</span>
                          </div>
                          <h3>
                            Alex Morgan <ShieldCheck size={15} />
                          </h3>
                          <p>The Festival Explorer</p>
                          <span className="level-pill">
                            LEVEL {level} <i /> MAKING WAVES
                          </span>
                        </div>
                        <div className="xp-label">
                          <span>Next level, new possibilities</span>
                          <strong>
                            {fmt(state.profile.xp)}{" "}
                            <small>/ {fmt(nextLevel)} XP</small>
                          </strong>
                        </div>
                        <div className="progress-track">
                          <span
                            style={{
                              width: `${(state.profile.xp % 400) / 4}%`,
                            }}
                          />
                        </div>
                        <p className="xp-remaining">
                          <Zap size={12} /> {nextLevel - state.profile.xp} XP to
                          level {level + 1}. You’ve got this.
                        </p>
                        <div className="streak-box">
                          <Flame size={25} />
                          <div>
                            <strong>You’re on fire!</strong>
                            <span>
                              {state.profile.streak}-day demo streak. Keep
                              showing up.
                            </span>
                          </div>
                          <span className="streak-days">
                            {["M", "T", "W", "T", "F"].map((d, i) => (
                              <i key={i} className={i < 3 ? "day-done" : ""}>
                                {i < 3 ? <Check size={9} /> : d}
                              </i>
                            ))}
                          </span>
                        </div>
                        <Link href="/profile" className="profile-link">
                          View your profile <ArrowRight size={13} />
                        </Link>
                      </section>
                      <section className="live-panel panel">
                        <div className="section-topline">
                          <h3>On your radar</h3>
                          <span className="live-tag">
                            <i />
                            DEMO
                          </span>
                        </div>
                        <p className="panel-subtitle">
                          Big moments. Don’t miss yours.
                        </p>
                        {favorites.slice(0, 2).map((a, i) => (
                          <button
                            className="live-artist"
                            key={a.id}
                            onClick={() => openArtist(a)}
                          >
                            <span
                              className="live-artist-art"
                              style={{ backgroundImage: `url(${a.image})` }}
                            >
                              {a.id === "ian" && <AudioLines size={21} />}
                            </span>
                            <span>
                              <strong>{a.name}</strong>
                              <small>{a.stage}</small>
                            </span>
                            <span
                              className={
                                i === 0 ? "set-time lime-text" : "set-time"
                              }
                            >
                              {a.time.split(" · ")[1]}
                              <small>{a.time.split(" · ")[0]}</small>
                            </span>
                          </button>
                        ))}
                        <Link href="/artists" className="text-link">
                          Explore full lineup <ArrowRight size={13} />
                        </Link>
                      </section>
                      <section className="squad-preview panel">
                        <div className="section-topline">
                          <h3>Better with your people</h3>
                          <Users size={17} />
                        </div>
                        <div className="stacked-avatars">
                          <Avatar name="Mara Ionescu" color="orange" />
                          <Avatar name="David Pop" color="purple" />
                          <Avatar name="Sofia Coast" color="cyan" />
                          <span className="squad-add">+</span>
                        </div>
                        <h4>
                          {state.profile.squadId
                            ? "The Coastal Crew"
                            : "Find your festival crew."}
                        </h4>
                        <p>
                          Shared quests. Bigger moments.
                          <br />
                          One unforgettable summer.
                        </p>
                        <Link href="/squad" className="secondary-action">
                          {state.profile.squadId
                            ? "Open your squad"
                            : "Meet your squad"}
                          <ArrowRight size={13} />
                        </Link>
                      </section>
                      <Link href="/wrapped" className="wrapped-promo">
                        <Sparkles size={20} />
                        <div>
                          Your summer. Replayed.
                          <span>Meet your Festival Wrapped</span>
                        </div>
                        <ArrowRight size={15} />
                      </Link>
                    </aside>
                  </div>
                </>
              )}
              {path !== "/" && (
                <AttendeeViews
                  state={state}
                  act={act}
                  notify={notify}
                  refresh={refresh}
                  section={path.slice(1)}
                  openQuest={openQuest}
                  openArtist={openArtist}
                />
              )}
            </>
          ) : (
            <Workspaces
              key={`${role}-${path}`}
              role={role}
              section={path.split("/")[2] || "overview"}
              state={state}
              act={act}
              notify={notify}
              refresh={refresh}
            />
          )}
          <footer className="app-footer">
            <span>
              <Waves size={13} /> A little more music. A lot more memories.
            </span>
            <span>
              Independent hackathon demo <i /> Not an official festival app{" "}
              <i />{" "}
              <a href="/CREDITS.md" target="_blank" rel="noreferrer">
                Media credits ↗
              </a>
            </span>
          </footer>
        </main>
      </div>
      <Dialog
        open={!!quest}
        onOpenChange={(open) => {
          if (!open) setSelectedQuest(null)
        }}
      >
        <DialogContent className="festival-dialog quest-dialog">
          {quest && (
            <QuestDetail
              key={quest.id}
              quest={quest}
              state={state}
              act={act}
              notify={notify}
              refresh={refresh}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!artist}
        onOpenChange={(open) => {
          if (!open) setSelectedArtist(null)
        }}
      >
        <DialogContent className="festival-dialog artist-dialog">
          {artist && (
            <ArtistDetail
              artist={artist}
              state={state}
              act={act}
              onQuest={(q) => {
                setSelectedArtist(null)
                openQuest(q)
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!modal}
        onOpenChange={(open) => {
          if (!open) setModal(null)
        }}
      >
        <DialogContent
          className={`festival-dialog ${modal === "wrapped" ? "wrapped-dialog" : ""}`}
        >
          <DialogHeader>
            <DialogTitle>
              {modal === "search"
                ? "Find your next moment"
                : modal === "notifications"
                  ? "Your festival feed"
                  : modal === "scan"
                    ? "Check in. Level up."
                    : modal === "wrapped"
                      ? "Your Festival Wrapped"
                      : "Your backstage pass to the demo"}
            </DialogTitle>
            <DialogDescription>
              {modal === "search"
                ? "Search artists, quests, and experiences."
                : modal === "notifications"
                  ? "Activity from this shared, locally persisted demo."
                  : modal === "scan"
                    ? "Select a QR mission to check in with a signed station token."
                    : modal === "wrapped"
                      ? "A recap built from your actual demo activity."
                      : "One connected platform. Four perspectives."}
            </DialogDescription>
          </DialogHeader>
          {modal === "search" && (
            <>
              <label className="modal-search">
                <Search size={18} />
                <input
                  autoFocus
                  placeholder="Try ‘IAN’ or ‘sunset’…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <div className="search-results">
                {state.quests
                  .filter((q) =>
                    `${q.title} ${q.category}`
                      .toLowerCase()
                      .includes(search.toLowerCase())
                  )
                  .slice(0, 4)
                  .map((q) => (
                    <button
                      key={q.id}
                      onClick={() => {
                        setModal(null)
                        openQuest(q)
                      }}
                    >
                      <span className="result-icon">
                        <Zap size={18} />
                      </span>
                      <span>
                        <strong>{q.title}</strong>
                        <small>Quest · {q.xp} XP</small>
                      </span>
                      <ChevronRight size={15} />
                    </button>
                  ))}
                {state.artists
                  .filter((a) =>
                    a.name.toLowerCase().includes(search.toLowerCase())
                  )
                  .slice(0, 3)
                  .map((a) => (
                    <button
                      key={a.id}
                      onClick={() => {
                        setModal(null)
                        openArtist(a)
                      }}
                    >
                      <span className="result-icon purple-text">
                        <Mic2 size={18} />
                      </span>
                      <span>
                        <strong>{a.name}</strong>
                        <small>Artist · {a.genre}</small>
                      </span>
                      <ChevronRight size={15} />
                    </button>
                  ))}
                {!state.quests.some((q) =>
                  q.title.toLowerCase().includes(search.toLowerCase())
                ) &&
                  !state.artists.some((a) =>
                    a.name.toLowerCase().includes(search.toLowerCase())
                  ) && (
                    <p className="empty-copy">
                      No results yet. Try a different artist or quest.
                    </p>
                  )}
              </div>
            </>
          )}
          {modal === "notifications" && (
            <div className="activity-list">
              {state.activity.slice(0, 8).map((a) => (
                <div key={a.id}>
                  <span className="result-icon">
                    <Activity size={16} />
                  </span>
                  <p>
                    {a.text}
                    <small>
                      {new Date(a.at).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                      })}
                    </small>
                  </p>
                </div>
              ))}
            </div>
          )}
          {modal === "scan" && (
            <>
              <div className="scan-illustration">
                <QrCode size={70} strokeWidth={1} />
                <span>SCAN. EXPERIENCE. EARN.</span>
              </div>
              <div className="search-results">
                {state.quests
                  .filter(
                    (q) => q.verification === "qr" && q.status === "active"
                  )
                  .map((q) => (
                    <button
                      key={q.id}
                      onClick={() => {
                        setModal(null)
                        openQuest(q)
                      }}
                    >
                      <span className="result-icon">
                        <QrCode size={18} />
                      </span>
                      <span>
                        <strong>{q.title}</strong>
                        <small>
                          {q.location} · +{q.xp} XP
                        </small>
                      </span>
                      <ChevronRight size={15} />
                    </button>
                  ))}
              </div>
              <p className="fine-print">
                Paste a signed organizer station token in the mission, or use
                the clearly labeled demo check-in. Tokens expire after 5 minutes
                and cannot be replayed.
              </p>
            </>
          )}
          {modal === "help" && (
            <div className="demo-guide">
              <div className="info-callout">
                <ShieldCheck size={20} />
                <p>
                  This is an independent hackathon sandbox, not an official
                  festival service. The lineup, crowd data, sponsor association,
                  and rewards are illustrative. Role switching uses shared demo
                  identities, not real authentication.
                </p>
              </div>
              {[
                {
                  n: "01",
                  title: "Make something worth sharing",
                  text: "Open Artist → AI Content Studio. Upload a track, generate concepts, and launch a creator campaign.",
                  link: "/artist/studio",
                },
                {
                  n: "02",
                  title: "Turn a moment into a mission",
                  text: "Return as an attendee. Accept the campaign, upload original footage, and submit with consent.",
                  link: "/creator-hub",
                },
                {
                  n: "03",
                  title: "Give creativity its credit",
                  text: "Review the submission as the artist. Approval awards XP once and updates the leaderboard.",
                  link: "/artist/submissions",
                },
              ].map((s) => (
                <Link key={s.n} href={s.link} onClick={() => setModal(null)}>
                  <b>{s.n}</b>
                  <span>
                    <strong>{s.title}</strong>
                    <small>{s.text}</small>
                  </span>
                  <ArrowRight size={17} />
                </Link>
              ))}
              <p className="fine-print">
                Actual MP4 exports require the separate local worker:{" "}
                <code>bun run worker</code>. Without an OpenAI key, concepts use
                labeled demo templates. Media stays in private local storage,
                but is shared between demo identities. Don’t upload sensitive
                footage.
              </p>
            </div>
          )}
          {modal === "wrapped" && <WrappedView state={state} notify={notify} />}
        </DialogContent>
      </Dialog>
      {toast && (
        <div
          className={`festival-toast toast-${toast.kind}`}
          role={toast.kind === "error" ? "alert" : "status"}
        >
          <span>
            {toast.kind === "error" ? (
              <X size={17} />
            ) : toast.kind === "success" ? (
              <Check size={17} />
            ) : (
              <Sparkles size={17} />
            )}
          </span>
          <p>{toast.message}</p>
          <button
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  )
}
