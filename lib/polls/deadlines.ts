/**
 * ATHLOS War of Batches - Prediction Poll Deadlines & Timezone Authority
 * Timezone: Asia/Kolkata (IST = UTC+05:30)
 *
 * Rules:
 * - Poll opening: Exactly 36 hours before scheduled match.
 * - Morning matches: Prediction poll closes at 6:00 AM IST on the SAME match date.
 * - Evening matches: Prediction poll closes at 6:00 PM IST on the SAME match date.
 * - Afternoon matches: Closes at 12:00 PM IST on the SAME match date.
 * - Missing/Ambiguous sessions: Flagged for administrator review.
 */

export interface PollDeadlineResult {
  opensAt: string;          // ISO 8601 UTC timestamp (36 hours before match)
  openingDisplay: string;    // Human-readable formatted string in IST
  closesAt: string;          // ISO 8601 UTC timestamp
  closingDisplay: string;    // Human-readable formatted string in IST
  isAmbiguous: boolean;      // Flag if session was missing or unrecognized
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatISTDisplay(date: Date): string {
  try {
    const parts = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).formatToParts(date);

    const getPart = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const day = getPart('day');
    const month = getPart('month');
    const year = getPart('year');
    const hour = getPart('hour');
    const minute = getPart('minute');
    const dayPeriod = getPart('dayPeriod').toUpperCase();

    const minStr = minute === '00' ? ':00' : `:${minute}`;
    return `${day} ${month} ${year}, ${hour}${minStr} ${dayPeriod} IST`;
  } catch {
    return date.toISOString();
  }
}

export function calculatePollDeadline(matchDate?: string, timeSlot?: string): PollDeadlineResult {
  const normSlot = (timeSlot || '').trim().toLowerCase();
  const dateStr = (matchDate || '').trim();

  // Validate matchDate format: YYYY-MM-DD
  const parts = dateStr.split('-');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    const now = new Date();
    return {
      opensAt: new Date(now.getTime() - 36 * 60 * 60 * 1000).toISOString(),
      openingDisplay: 'Schedule Pending Confirmation',
      closesAt: now.toISOString(),
      closingDisplay: 'Schedule Pending Confirmation',
      isAmbiguous: true,
    };
  }

  const [year, month, day] = parts;
  const mIdx = parseInt(month, 10) - 1;
  const dayNum = parseInt(day, 10);
  const formattedDate = `${dayNum} ${MONTH_NAMES[mIdx] || month} ${year}`;

  if (normSlot.includes('morning')) {
    // 6:00 AM IST on match date -> 06:00:00+05:30 (UTC 00:30:00.000Z)
    const closeDate = new Date(`${year}-${month}-${day}T06:00:00+05:30`);
    const openDate = new Date(closeDate.getTime() - 36 * 60 * 60 * 1000);
    return {
      opensAt: openDate.toISOString(),
      openingDisplay: formatISTDisplay(openDate),
      closesAt: closeDate.toISOString(),
      closingDisplay: `${formattedDate}, 6:00 AM IST`,
      isAmbiguous: false,
    };
  }

  if (normSlot.includes('evening')) {
    // 6:00 PM IST on match date -> 18:00:00+05:30 (UTC 12:30:00.000Z)
    const closeDate = new Date(`${year}-${month}-${day}T18:00:00+05:30`);
    const openDate = new Date(closeDate.getTime() - 36 * 60 * 60 * 1000);
    return {
      opensAt: openDate.toISOString(),
      openingDisplay: formatISTDisplay(openDate),
      closesAt: closeDate.toISOString(),
      closingDisplay: `${formattedDate}, 6:00 PM IST`,
      isAmbiguous: false,
    };
  }

  if (normSlot.includes('afternoon')) {
    // 12:00 PM IST on match date -> 12:00:00+05:30 (UTC 06:30:00.000Z)
    const closeDate = new Date(`${year}-${month}-${day}T12:00:00+05:30`);
    const openDate = new Date(closeDate.getTime() - 36 * 60 * 60 * 1000);
    return {
      opensAt: openDate.toISOString(),
      openingDisplay: formatISTDisplay(openDate),
      closesAt: closeDate.toISOString(),
      closingDisplay: `${formattedDate}, 12:00 PM IST`,
      isAmbiguous: false,
    };
  }

  // Ambiguous session: fallback to morning 6:00 AM IST and flag record
  const fallbackCloseDate = new Date(`${year}-${month}-${day}T06:00:00+05:30`);
  const fallbackOpenDate = new Date(fallbackCloseDate.getTime() - 36 * 60 * 60 * 1000);
  return {
    opensAt: fallbackOpenDate.toISOString(),
    openingDisplay: `${formattedDate} (Session Ambiguous - Admin Review Needed)`,
    closesAt: fallbackCloseDate.toISOString(),
    closingDisplay: `${formattedDate} (Session Ambiguous - Admin Review Needed)`,
    isAmbiguous: true,
  };
}

export function isPollClosed(poll: {
  status?: string;
  closesAt?: string;
  match?: { status?: string };
}): boolean {
  if (poll.status === 'CLOSED') {
    return true;
  }
  if (poll.match && (poll.match.status === 'COMPLETED' || poll.match.status === 'CANCELLED')) {
    return true;
  }
  if (poll.closesAt) {
    const now = new Date();
    const deadline = new Date(poll.closesAt);
    if (now >= deadline) {
      return true;
    }
  }
  return false;
}

export function isPollOpen(poll: {
  status?: string;
  opensAt?: string;
  closesAt?: string;
  match?: { status?: string };
}): boolean {
  if (isPollClosed(poll)) return false;
  if (poll.opensAt) {
    const now = new Date();
    const openTime = new Date(poll.opensAt);
    if (now < openTime) {
      return false; // Not open yet (36h rule)
    }
  }
  return true;
}
