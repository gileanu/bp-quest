import { createHash, randomUUID } from "node:crypto"
import type {
  ActionResult,
  Campaign,
  Quest,
  QuestProposal,
  Song,
} from "../types"
import {
  DEMO_ARTIST_ID,
  DEMO_ATTENDEE_ID,
  DEMO_END,
  DEMO_SPONSOR,
  DEMO_START,
} from "../seed"
import { generateConcepts, generateProposal } from "./ai"
import { check } from "./errors"
import {
  issueQuestToken,
  requireRole,
  verifyQuestToken,
  type Actor,
} from "./security"
import {
  addActivity,
  consumeRate,
  publicState,
  transaction,
  type Store,
} from "./store"
import { actionSchema } from "./validation"

function find<T extends { id: string }>(
  items: T[],
  id: string,
  name: string
): T {
  const item = items.find((entry) => entry.id === id)
  check(item, 404, `${name} not found.`)
  return item
}
function live(quest: Quest) {
  const now = Date.now()
  check(
    quest.status === "active" &&
      Date.parse(quest.startsAt) <= now &&
      Date.parse(quest.expiresAt) > now,
    409,
    "Quest is not active on the demo festival clock."
  )
}
function ownSong(store: Store, songId: string): Song {
  const song = find(store.state.songs, songId, "Song")
  check(
    song.artistId === DEMO_ARTIST_ID,
    403,
    "The fixed demo artist manager only owns IAN songs."
  )
  return song
}
export function ownsCampaign(actor: Actor, campaign: Campaign) {
  return actor.role === "artist"
    ? campaign.artistId === DEMO_ARTIST_ID && !campaign.sponsor
    : actor.role === "sponsor" && campaign.sponsor === DEMO_SPONSOR
}
export function ownerId(actor: Actor) {
  return actor.role === "artist" ? DEMO_ARTIST_ID : actor.userId
}
function accept(store: Store, quest: Quest) {
  live(quest)
  const profile = store.state.profile
  if (
    profile.acceptedQuestIds.includes(quest.id) ||
    profile.completedQuestIds.includes(quest.id)
  )
    return
  check(
    quest.participants < quest.limit,
    409,
    "Quest capacity has been reached."
  )
  profile.acceptedQuestIds.push(quest.id)
  quest.participants += 1
}
function award(store: Store, userId: string, quest: Quest) {
  const key = `${userId}:${quest.id}`
  if (Object.hasOwn(store.awards, key)) return false
  store.awards[key] = quest.xp
  if (userId === store.state.profile.id) {
    if (store.state.profile.completedQuestIds.includes(quest.id)) return false
    store.state.profile.xp += quest.xp
    store.state.profile.completedQuestIds.push(quest.id)
  }
  const entry = store.state.leaderboard.find((person) => person.id === userId)
  if (entry) entry.xp += quest.xp
  store.state.leaderboard.sort((a, b) => b.xp - a.xp)
  return true
}
function proposalKey(proposal: QuestProposal) {
  return createHash("sha256").update(JSON.stringify(proposal)).digest("hex")
}
function activeCampaign(campaign: Campaign) {
  check(
    campaign.status === "active" && Date.parse(campaign.deadline) > Date.now(),
    409,
    "Campaign is not active on the demo festival clock."
  )
}

export async function executeAction(
  actor: Actor,
  raw: unknown
): Promise<ActionResult> {
  const input = actionSchema.parse(raw)
  // Network calls and signing happen outside the store lock. Rate reservations persist even if AI fails.
  if (input.action === "generateConcepts") {
    requireRole(actor, "artist")
    const song = await transaction((store) => {
      const song = structuredClone(ownSong(store, input.payload.songId))
      check(
        song.duration >= 3,
        400,
        "Song must be at least three seconds long."
      )
      consumeRate(store, "ai:artist")
      return song
    })
    const generated = await generateConcepts(song, input.payload.tone)
    return transaction((store) => {
      ownSong(store, song.id)
      store.state.concepts.unshift(...generated.concepts)
      for (const concept of generated.concepts)
        store.conceptSongs[concept.id] = song.id
      addActivity(store, generated.message)
      return { state: publicState(store), ...generated }
    })
  }
  if (input.action === "generateQuest") {
    requireRole(actor, "organizer", "sponsor")
    await transaction((store) => consumeRate(store, `ai:${actor.role}`))
    const generated = await generateProposal(input.payload.objective)
    return transaction((store) => {
      const key = proposalKey(generated.proposal)
      if (!store.proposals[key])
        store.proposals[key] = { proposal: generated.proposal }
      return { state: publicState(store), ...generated }
    })
  }
  let qr: Awaited<ReturnType<typeof verifyQuestToken>> | undefined
  if (input.action === "completeQuest" && input.payload.token)
    qr = await verifyQuestToken(input.payload.token)
  let token: string | undefined
  if (input.action === "issueQr" || input.action === "demoQr") {
    requireRole(actor, input.action === "issueQr" ? "organizer" : "attendee")
    token = await issueQuestToken(
      input.payload.questId,
      input.action === "demoQr"
    )
  }
  return transaction((store): ActionResult => {
    const state = store.state
    let message = "Demo updated."
    switch (input.action) {
      case "acceptQuest": {
        requireRole(actor, "attendee")
        accept(store, find(state.quests, input.payload.questId, "Quest"))
        message =
          "Quest accepted. Complete the required verification to earn XP."
        break
      }
      case "completeQuest": {
        requireRole(actor, "attendee")
        const quest = find(state.quests, input.payload.questId, "Quest")
        live(quest)
        check(
          quest.verification !== "video",
          403,
          "Video XP requires a consented submission and artist/sponsor approval."
        )
        check(
          state.profile.acceptedQuestIds.includes(quest.id),
          409,
          "Accept this quest before completing it."
        )
        if (quest.verification === "qr") {
          check(
            qr && qr.questId === quest.id && qr.userId === actor.userId,
            400,
            "A valid QR token for this quest and attendee is required."
          )
          check(qr.exp > Date.now(), 400, "QR token expired.")
          check(
            !Object.hasOwn(store.usedNonces, qr.nonce),
            409,
            "This QR token has already been used."
          )
          store.usedNonces[qr.nonce] = qr.exp
          for (const [nonce, expires] of Object.entries(store.usedNonces))
            if (expires < Date.now()) delete store.usedNonces[nonce]
        } else {
          const answer = input.payload.answer
            ?.normalize("NFKC")
            .trim()
            .toLowerCase()
            .replace(/[.!?]+$/g, "")
          check(
            answer === "black sea" ||
              answer === "the black sea" ||
              answer === "marea neagră" ||
              answer === "marea neagra",
            400,
            "Not quite. Hint: Costinești is on the Black Sea coast."
          )
        }
        const granted = award(store, actor.userId, quest)
        message = granted
          ? `Quest verified. +${quest.xp} XP.`
          : "Quest already completed; XP was not awarded again."
        break
      }
      case "issueQr":
      case "demoQr": {
        const quest = find(state.quests, input.payload.questId, "Quest")
        live(quest)
        check(
          quest.verification === "qr",
          400,
          "This quest does not use QR verification."
        )
        consumeRate(store, `qr:${actor.role}`, 20)
        message =
          input.action === "demoQr"
            ? "DEMO station token, valid for five minutes. This bypass simulates a station visit; it is not real location proof."
            : "Demo organizer station QR issued for the fixed attendee; expires in five minutes."
        break
      }
      case "submitContent": {
        requireRole(actor, "attendee")
        const campaign = find(
          state.campaigns,
          input.payload.campaignId,
          "Campaign"
        )
        activeCampaign(campaign)
        const asset = find(state.assets, input.payload.assetId, "Asset")
        check(
          asset.ownerId === actor.userId && asset.rightsConfirmed,
          403,
          "Submit only your own rights-confirmed media."
        )
        check(
          asset.kind === "video",
          400,
          "Campaign submissions require a video asset."
        )
        check(campaign.questId, 409, "Campaign has no associated quest.")
        const quest = find(state.quests, campaign.questId, "Quest")
        check(
          quest.verification === "video",
          409,
          "Campaign quest does not use video approval."
        )
        check(
          !state.profile.completedQuestIds.includes(quest.id),
          409,
          "You already earned XP for this campaign quest."
        )
        check(
          !state.submissions.some(
            (submission) =>
              submission.userId === actor.userId &&
              submission.campaignId === campaign.id &&
              submission.status !== "rejected"
          ),
          409,
          "You already have a pending or approved submission for this campaign."
        )
        check(
          state.submissions.filter(
            (submission) =>
              submission.campaignId === campaign.id &&
              submission.status !== "rejected"
          ).length < campaign.maxParticipants,
          409,
          "Campaign submission limit reached."
        )
        accept(store, quest)
        state.submissions.unshift({
          id: `submission-${randomUUID()}`,
          campaignId: campaign.id,
          userId: actor.userId,
          userName: state.profile.name,
          assetId: asset.id,
          caption: input.payload.caption,
          consent: true,
          status: "pending",
          createdAt: new Date().toISOString(),
        })
        message =
          "Submitted with consent. XP is pending artist/sponsor review, not upload completion."
        break
      }
      case "approveSubmission":
      case "rejectSubmission": {
        requireRole(actor, "artist", "sponsor")
        const submission = find(
          state.submissions,
          input.payload.submissionId,
          "Submission"
        )
        const campaign = find(
          state.campaigns,
          submission.campaignId,
          "Campaign"
        )
        check(
          ownsCampaign(actor, campaign),
          403,
          "You cannot review another artist or sponsor's campaign."
        )
        const target =
          input.action === "approveSubmission" ? "approved" : "rejected"
        if (submission.status === target) {
          message = `Submission already ${target}; no additional XP awarded.`
          break
        }
        check(
          submission.status === "pending",
          409,
          "Submission review is final in this demo."
        )
        check(submission.consent, 409, "Explicit creator consent is required.")
        if (target === "approved") {
          check(campaign.questId, 409, "Campaign has no XP quest.")
          const quest = find(state.quests, campaign.questId, "Quest")
          check(
            quest.verification === "video",
            409,
            "Approval can only award the campaign's video quest XP."
          )
          award(store, submission.userId, quest)
        }
        submission.status = target
        message =
          target === "approved"
            ? "Submission approved. Quest XP awarded once to its creator."
            : "Submission rejected. No XP awarded."
        break
      }
      case "redeemReward": {
        requireRole(actor, "attendee")
        const reward = find(state.rewards, input.payload.rewardId, "Reward")
        check(
          !state.profile.redeemedRewardIds.includes(reward.id),
          409,
          "Reward already redeemed in this demo."
        )
        check(reward.stock > 0, 409, "Reward out of stock.")
        check(
          state.profile.xp - state.profile.spentXp >= reward.cost,
          409,
          "Not enough available XP."
        )
        state.profile.spentXp += reward.cost
        state.profile.redeemedRewardIds.push(reward.id)
        reward.stock -= 1
        message =
          "Demo reward redeemed. No real voucher, order or festival access was issued."
        break
      }
      case "toggleFavorite": {
        requireRole(actor, "attendee")
        const artist = find(state.artists, input.payload.artistId, "Artist")
        const favorites = state.profile.favoriteArtistIds
        state.profile.favoriteArtistIds = favorites.includes(artist.id)
          ? favorites.filter((id) => id !== artist.id)
          : [...favorites, artist.id]
        message = "Artist favorites updated."
        break
      }
      case "joinSquad":
      case "leaveSquad": {
        requireRole(actor, "attendee")
        state.profile.squadId =
          input.action === "joinSquad" ? "squad-coastal-crew" : null
        message =
          input.action === "joinSquad"
            ? "Joined Coastal Crew (fixed demo squad)."
            : "Left the demo squad."
        break
      }
      case "launchCampaign": {
        requireRole(actor, "artist")
        const song = ownSong(store, input.payload.songId)
        const concept = find(state.concepts, input.payload.conceptId, "Concept")
        check(
          store.conceptSongs[concept.id] === song.id,
          403,
          "Concept does not belong to this artist's song."
        )
        check(
          !state.campaigns.some(
            (campaign) =>
              campaign.conceptId === concept.id &&
              campaign.songId === song.id &&
              campaign.status === "active"
          ),
          409,
          "This concept already has an active campaign."
        )
        consumeRate(store, "campaign:artist", 10)
        const campaignId = `campaign-${randomUUID()}`
        const questId = `quest-${randomUUID()}`
        const title = input.payload.title || concept.title
        state.campaigns.unshift({
          id: campaignId,
          title,
          artistId: song.artistId,
          songId: song.id,
          conceptId: concept.id,
          brief: `${concept.hook} ${concept.editing}`,
          xp: 350,
          maxParticipants: 250,
          deadline: DEMO_END,
          status: "active",
          permissions:
            "Original media, creator consent and manual manager approval required. Demo campaign only.",
          questId,
        })
        state.quests.unshift({
          id: questId,
          title,
          description: concept.hook,
          category: "Creator",
          difficulty: "Medium",
          xp: 350,
          location: "Creator studio",
          image: "/images/quest-creator.jpg",
          artistId: song.artistId,
          campaignId,
          verification: "video",
          requirements: [
            "Upload original footage with rights confirmed.",
            "Submit with consent for manager approval.",
          ],
          startsAt: DEMO_START,
          expiresAt: DEMO_END,
          limit: 250,
          participants: 0,
          status: "active",
        })
        message =
          "Artist campaign launched with an active, manually approved video quest."
        break
      }
      case "createRender": {
        requireRole(actor, "artist", "attendee")
        consumeRate(store, `render:${actor.role}`, 10)
        const p = input.payload
        let assetId = p.assetId
        let songId = p.songId
        if (p.submissionId) {
          const submission = find(
            state.submissions,
            p.submissionId,
            "Submission"
          )
          const campaign = find(
            state.campaigns,
            submission.campaignId,
            "Campaign"
          )
          check(
            actor.role === "attendee"
              ? submission.userId === actor.userId
              : ownsCampaign(actor, campaign),
            403,
            "You do not own this submission or manage its campaign."
          )
          check(submission.consent, 403, "Submission has no creator consent.")
          check(
            !assetId || assetId === submission.assetId,
            400,
            "Asset does not match the selected submission."
          )
          assetId = submission.assetId
          check(
            !songId || !campaign.songId || songId === campaign.songId,
            400,
            "Song does not match this submission's campaign."
          )
          songId ||= campaign.songId
        }
        const concept = p.conceptId
          ? find(state.concepts, p.conceptId, "Concept")
          : undefined
        if (concept) {
          const conceptSong = store.conceptSongs[concept.id]
          check(
            conceptSong && (!songId || songId === conceptSong),
            400,
            "Concept does not match this song."
          )
          songId = conceptSong
        }
        if (!songId && !assetId) songId = "song-neon"
        const song = songId ? find(state.songs, songId, "Song") : undefined
        if (song) {
          if (actor.role === "artist") ownSong(store, song.id)
          else
            check(
              state.campaigns.some(
                (campaign) =>
                  campaign.songId === song.id && campaign.status === "active"
              ),
              403,
              "Attendees may only render songs shared through an active campaign."
            )
        }
        if (assetId) {
          const asset = find(state.assets, assetId, "Asset")
          const reviewing =
            actor.role === "artist" &&
            p.submissionId &&
            state.submissions.some(
              (submission) =>
                submission.id === p.submissionId &&
                submission.assetId === asset.id
            )
          check(
            asset.rightsConfirmed &&
              (asset.ownerId === ownerId(actor) || reviewing),
            403,
            "Use only your own media or a consented submission to your campaign."
          )
        }
        const start = p.start ?? concept?.start ?? 0
        const duration =
          p.duration ??
          concept?.duration ??
          Math.min(15, Math.max(1, (song?.duration || 15) - start))
        if (song)
          check(
            start + duration <= song.duration + 0.01,
            400,
            "Trim exceeds the song duration."
          )
        const jobId = `render-${randomUUID()}`
        state.renderJobs.unshift({
          id: jobId,
          status: "queued",
          songId,
          assetId,
          conceptId: p.conceptId,
          submissionId: p.submissionId,
          title: p.title || concept?.title || "Beach, Please! · DEMO",
          start,
          duration,
          createdAt: new Date().toISOString(),
        })
        store.renders[jobId] = { ownerId: ownerId(actor) }
        if (p.submissionId)
          find(state.submissions, p.submissionId, "Submission").renderJobId =
            jobId
        message =
          "Render queued for the external FFmpeg worker. Rendering never awards XP."
        break
      }
      case "approveQuest": {
        requireRole(actor, "organizer")
        const proposal = input.payload.proposal
        const draft = store.proposals[proposalKey(proposal)]
        check(
          draft,
          400,
          "Generate this exact draft first. Edited or invented proposals must be generated again."
        )
        check(!draft.approvedQuestId, 409, "This draft was already approved.")
        const id = `quest-${randomUUID()}`
        const campaignId =
          proposal.verification === "video"
            ? `campaign-${randomUUID()}`
            : undefined
        state.quests.unshift({
          id,
          title: proposal.title,
          description: proposal.description,
          category: "Explore",
          difficulty: "Easy",
          xp: proposal.xp,
          location: "Staffed festival discovery station",
          image: "/images/quest-stage.jpg",
          verification: proposal.verification,
          requirements: proposal.mechanics,
          startsAt: DEMO_START,
          expiresAt: DEMO_END,
          limit: 1000,
          participants: 0,
          status: "active",
          campaignId,
          ...(campaignId ? { sponsor: DEMO_SPONSOR } : {}),
        })
        if (campaignId)
          state.campaigns.unshift({
            id: campaignId,
            title: proposal.title,
            artistId: "festival",
            sponsor: DEMO_SPONSOR,
            brief: proposal.description,
            xp: proposal.xp,
            maxParticipants: 1000,
            deadline: DEMO_END,
            status: "active",
            permissions:
              "Demo community activation; original video, explicit consent and Orange sponsor review required.",
            questId: id,
          })
        draft.approvedQuestId = id
        message =
          "Organizer approved the generated draft. Quest is now active on the demo clock."
        break
      }
      case "toggleZone": {
        requireRole(actor, "organizer")
        const zone = find(state.zones, input.payload.zoneId, "Zone")
        zone.status = zone.status === "open" ? "restricted" : "open"
        message = `${zone.name} is ${zone.status}. Demo display only; no real crowd-control integration.`
        break
      }
    }
    addActivity(store, message)
    return { state: publicState(store), message, ...(token ? { token } : {}) }
  })
}

export { DEMO_ATTENDEE_ID }
