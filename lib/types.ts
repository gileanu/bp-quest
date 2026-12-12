export type Role = "attendee" | "artist" | "sponsor" | "organizer"
export type QuestCategory =
  "Music" | "Creator" | "Explore" | "Sponsor" | "Sustainability"
export interface Quest {
  id: string
  title: string
  description: string
  category: QuestCategory
  difficulty: "Easy" | "Medium" | "Hard"
  xp: number
  location: string
  image: string
  artistId?: string
  sponsor?: string
  campaignId?: string
  verification: "qr" | "video" | "trivia"
  requirements: string[]
  startsAt: string
  expiresAt: string
  limit: number
  participants: number
  status: "active" | "draft" | "paused"
  reward?: string
}
export interface Artist {
  id: string
  name: string
  genre: string
  image: string
  stage: string
  time: string
  bio: string
  match: number
  emerging: boolean
}
export interface Campaign {
  id: string
  title: string
  artistId: string
  brief: string
  songId?: string
  xp: number
  maxParticipants: number
  deadline: string
  status: "draft" | "active" | "completed"
  conceptId?: string
  permissions: string
  sponsor?: string
  questId?: string
}
export interface CreativeConcept {
  id: string
  songId?: string
  title: string
  format: string
  hook: string
  start: number
  duration: number
  shots: string[]
  onScreenText: string
  editing: string
  caption: string
  hashtags: string[]
  audience: string
  platform: string
  rationale: string
  score: number
}
export interface Song {
  id: string
  title: string
  artistId: string
  filename: string
  assetId?: string
  duration: number
  bpm: number
  mood: string
  genre: string
  analysisMode: "demo" | "measured"
  segments: { start: number; end: number; label: string; reason: string }[]
}
export interface MediaAsset {
  id: string
  name: string
  mime: string
  size: number
  kind: "audio" | "video" | "image"
  ownerId: string
  rightsConfirmed: boolean
  createdAt: string
}
export interface Submission {
  id: string
  campaignId: string
  userId: string
  userName: string
  assetId?: string
  caption: string
  consent: boolean
  status: "pending" | "approved" | "rejected"
  createdAt: string
  renderJobId?: string
}
export interface RenderJob {
  id: string
  status: "queued" | "analyzing" | "rendering" | "completed" | "failed"
  songId?: string
  assetId?: string
  conceptId?: string
  submissionId?: string
  title: string
  start: number
  duration: number
  error?: string
  createdAt: string
  completedAt?: string
}
export interface Reward {
  id: string
  title: string
  description: string
  cost: number
  stock: number
  icon: "shirt" | "ticket" | "drink" | "star"
}
export interface Profile {
  id: string
  name: string
  handle: string
  xp: number
  spentXp: number
  streak: number
  favoriteArtistIds: string[]
  squadId: string | null
  completedQuestIds: string[]
  acceptedQuestIds: string[]
  redeemedRewardIds: string[]
}
export interface LeaderboardEntry {
  id: string
  name: string
  handle: string
  xp: number
  color: string
}
export interface Zone {
  id: string
  name: string
  occupancy: number
  capacity: number
  status: "open" | "restricted"
}
export interface QuestProposal {
  title: string
  description: string
  mechanics: string[]
  audience: string
  rewards: string
  xp: number
  verification: "qr" | "video" | "trivia"
  period: string
  strategy: string
  safety: string
}
export interface FestivalState {
  mode: "demo"
  aiConfigured: boolean
  workerAvailable: boolean
  profile: Profile
  quests: Quest[]
  artists: Artist[]
  campaigns: Campaign[]
  songs: Song[]
  concepts: CreativeConcept[]
  submissions: Submission[]
  renderJobs: RenderJob[]
  rewards: Reward[]
  leaderboard: LeaderboardEntry[]
  zones: Zone[]
  assets: MediaAsset[]
  activity: { id: string; text: string; at: string }[]
}
export interface ActionResult {
  state: FestivalState
  message: string
  token?: string
  proposal?: QuestProposal
  concepts?: CreativeConcept[]
}
export type Notify = (
  message: string,
  kind?: "success" | "error" | "info"
) => void
export type Act = (
  action: string,
  payload?: Record<string, unknown>
) => Promise<ActionResult | undefined>
export interface WorkspaceProps {
  state: FestivalState
  act: Act
  notify: Notify
  refresh: () => Promise<void>
}
