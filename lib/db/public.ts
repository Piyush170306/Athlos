import { db } from '@/lib/db';
import { calculatePollDeadline } from '@/lib/polls/deadlines';
import { Season, Batch, Sport, Match, OfficialBatchScore, Highlight, Announcement, Poll } from '@/lib/types';

export function getActiveSeason(): Season {
  const active = db.query('seasons', (s) => s.status === 'active')[0];
  if (active) return active;
  // Fallback to latest
  return db.getTable('seasons')[0];
}

export function getBatchesForSeason(seasonId: string): Batch[] {
  return db.query('batches', (b) => b.seasonId === seasonId && b.enabled);
}

export interface LeaderboardEntry {
  batch: Batch;
  totalPoints: number;
  wins: number;
  rank: number;
  tieBroken: boolean;
  breakdownBySport: Record<string, number>;
  sourceRow: number;
}

export function getOfficialLeaderboard(seasonId: string): LeaderboardEntry[] {
  const batches = getBatchesForSeason(seasonId);
  const officialScores = db.query('official_batch_scores', (obs) => obs.seasonId === seasonId);

  const entries: LeaderboardEntry[] = batches.map((batch) => {
    const scoreRecord = officialScores.find((s) => s.batchId === batch.id || s.batchCode === batch.code);
    return {
      batch,
      totalPoints: scoreRecord ? scoreRecord.totalPoints : 0,
      wins: scoreRecord ? scoreRecord.wins : 0,
      rank: scoreRecord ? scoreRecord.rank : 1,
      tieBroken: scoreRecord ? scoreRecord.tieBroken : false,
      breakdownBySport: scoreRecord ? scoreRecord.breakdownBySport : {},
      sourceRow: scoreRecord ? scoreRecord.sourceRow : 79,
    };
  });

  // Sort by official total points descending
  entries.sort((a, b) => b.totalPoints - a.totalPoints);

  // Apply tie rankings if tied
  let currentRank = 1;
  for (let i = 0; i < entries.length; i++) {
    if (i > 0 && entries[i].totalPoints === entries[i - 1].totalPoints) {
      entries[i].rank = entries[i - 1].rank;
    } else {
      entries[i].rank = currentRank;
    }
    currentRank++;
  }

  return entries;
}

export function getPublicMatches(seasonId: string, options?: { sportId?: string; status?: string; batchId?: string }) {
  const allMatches = db.query('matches', (m) => m.seasonId === seasonId && !m.isFlagged);
  const sports = db.getTable('sports');
  const batches = db.getTable('batches');
  const categories = db.getTable('categories');

  let filtered = allMatches;
  if (options?.sportId) {
    filtered = filtered.filter((m) => m.sportId === options.sportId);
  }
  if (options?.status) {
    filtered = filtered.filter((m) => m.status === options.status);
  }
  if (options?.batchId) {
    filtered = filtered.filter((m) => m.batchAId === options.batchId || m.batchBId === options.batchId);
  }

  return filtered.map((match) => {
    let cat = categories.find((c) => c.id === match.categoryId);
    if (!cat) {
      cat = {
        id: 'cat-boys',
        seasonId,
        sportId: match.sportId,
        name: 'Boys',
        sortOrder: 1,
        enabled: true,
      };
    }
    return {
      ...match,
      sport: sports.find((s) => s.id === match.sportId),
      category: cat,
      batchA: batches.find((b) => b.id === match.batchAId),
      batchB: batches.find((b) => b.id === match.batchBId),
      winnerBatch: match.winnerBatchId ? batches.find((b) => b.id === match.winnerBatchId) : null,
    };
  });
}

export function getPublicHighlights(seasonId: string, limit?: number) {
  const list = db.query('highlights', (h) => h.seasonId === seasonId);
  list.sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });
  return limit ? list.slice(0, limit) : list;
}

export function getPublicAnnouncements(seasonId: string) {
  return db.query('announcements', (a) => a.seasonId === seasonId);
}

export function getPublicPolls(seasonId: string, options?: { todayOnly?: boolean }) {
  const polls = db.query('polls', (p) => p.seasonId === seasonId);
  const votes = db.getTable('poll_votes');
  const batches = db.getTable('batches');
  const matches = db.getTable('matches');
  const sports = db.getTable('sports');
  const now = new Date();

  let results = polls.map((poll) => {
    const pollVotes = votes.filter((v) => v.pollId === poll.id);
    const totalVotes = pollVotes.length;

    const match = matches.find((m) => m.id === poll.matchId);
    const sport = match ? sports.find((s) => s.id === match.sportId) : null;
    const isAthletics = sport?.slug === 'athletics' || (sport?.name || '').toLowerCase().includes('athletics');

    const deadline = calculatePollDeadline(match?.scheduledDate || poll.matchDate, match?.timeSlot || poll.session);
    const effectiveOpensAt = poll.opensAt || deadline.opensAt;
    const effectiveOpeningDisplay = poll.openingDisplay || deadline.openingDisplay;
    const effectiveClosesAt = poll.closesAt || deadline.closesAt;
    const effectiveClosingDisplay = poll.closingDisplay || deadline.closingDisplay;

    // Check deadline closure and upcoming status
    let isClosed = poll.status === 'CLOSED';
    if (!isClosed && match && (match.status === 'COMPLETED' || match.status === 'CANCELLED')) {
      isClosed = true;
    }
    if (!isClosed && effectiveClosesAt) {
      if (now >= new Date(effectiveClosesAt)) {
        isClosed = true;
      }
    }

    const isUpcoming = !isClosed && effectiveOpensAt && now < new Date(effectiveOpensAt);
    const computedStatus: 'OPEN' | 'UPCOMING' | 'CLOSED' = isClosed ? 'CLOSED' : (isUpcoming ? 'UPCOMING' : 'OPEN');

    // Single Source of Truth: derive contenders directly from authoritative match
    let authoritativeBatches: string[] = [];
    let authoritativeTitle = poll.title;

    if (isAthletics) {
      const b06 = batches.find((b) => b.code === 'IPM06');
      const b07 = batches.find((b) => b.code === 'IPM07');
      const b08 = batches.find((b) => b.code === 'IPM08');
      authoritativeBatches = [b06?.id, b07?.id, b08?.id].filter(Boolean) as string[];
      const eventName = match?.structuredResult?.eventName || match?.rawScore || '';
      authoritativeTitle = `Athletics: ${eventName || 'Track & Field'}`;
    } else {
      const bA = match && match.batchAId ? batches.find((b) => b.id === match.batchAId) : null;
      const bB = match && match.batchBId ? batches.find((b) => b.id === match.batchBId) : null;
      authoritativeBatches = bA && bB ? [bA.id, bB.id] : (poll.eligibleBatches || []);
      authoritativeTitle = sport && bA && bB ? `${sport.name} Prediction: ${bA.code} vs ${bB.code}` : poll.title;
    }

    const batchOptions = authoritativeBatches.map((batchId) => {
      const batch = batches.find((b) => b.id === batchId);
      const voteCount = pollVotes.filter((v) => v.batchId === batchId).length;
      const percentage = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
      return {
        batchId,
        batch,
        voteCount,
        percentage,
      };
    });

    return {
      ...poll,
      title: authoritativeTitle,
      eligibleBatches: authoritativeBatches,
      opensAt: effectiveOpensAt,
      openingDisplay: effectiveOpeningDisplay,
      closesAt: effectiveClosesAt,
      closingDisplay: effectiveClosingDisplay,
      status: computedStatus,
      match,
      sport,
      totalVotes,
      options: batchOptions,
    };
  });

  // Sort: OPEN polls first, then UPCOMING, then CLOSED; secondary sort by scheduledDate ASC, then timeSlot
  const statusWeight = (s: string) => (s === 'OPEN' ? 0 : s === 'UPCOMING' ? 1 : 2);
  results.sort((a, b) => {
    const wA = statusWeight(a.status);
    const wB = statusWeight(b.status);
    if (wA !== wB) return wA - wB;

    const dateA = a.match?.scheduledDate || a.matchDate || '9999-99-99';
    const dateB = b.match?.scheduledDate || b.matchDate || '9999-99-99';
    if (dateA !== dateB) return dateA.localeCompare(dateB);

    const slotA = (a.match?.timeSlot || a.session || '').toLowerCase().includes('morning') ? 0 : 1;
    const slotB = (b.match?.timeSlot || b.session || '').toLowerCase().includes('morning') ? 0 : 1;
    return slotA - slotB;
  });

  if (options?.todayOnly) {
    const today = new Date().toISOString().split('T')[0];
    const todayMatches = results.filter((p) => p.status === 'OPEN' && p.match && p.match.status === 'UPCOMING' && p.match.scheduledDate === today);
    if (todayMatches.length > 0) {
      results = todayMatches;
    } else {
      results = results.filter((p) => p.status === 'OPEN' && (!p.match || p.match.status === 'UPCOMING'));
    }
  }

  return results;
}

export function getArchivedSeasonsSummary() {
  const archived = db.query('seasons', (s) => s.status === 'archived');
  const allScores = db.getTable('official_batch_scores');
  const allBatches = db.getTable('batches');

  return archived.map((season) => {
    const seasonScores = allScores.filter((s) => s.seasonId === season.id);
    const leaderboard = seasonScores
      .map((score) => ({
        ...score,
        batch: allBatches.find((b) => b.id === score.batchId || b.code === score.batchCode),
      }))
      .sort((a, b) => b.totalPoints - a.totalPoints);

    const winner = leaderboard[0];

    return {
      season,
      leaderboard,
      winner,
    };
  });
}
