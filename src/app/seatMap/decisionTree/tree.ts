import {
  BadgeDollarSign,
  BadgePercent,
  Eye,
  Flame,
  Receipt,
  Star,
  Ticket,
  Users,
} from 'lucide-react';
import { formatPrice } from '../behavior/utils';
import type { Listing } from '../model/types';
import type { DecisionQuestion, DecisionQuestionId, FollowUpChip } from './types';

/**
 * Placeholder content. The questions and the `Listing` fields each one keys off
 * are deliberately provisional — the interaction is what's being evaluated here,
 * not the copy or the thresholds. Expect both to be rewritten.
 *
 * Prices and fees are cents, matching `Listing`.
 */

const UNDER_75 = 7_500;
const UNDER_150 = 15_000;
const LOW_FEE = 1_200;

const perkCount = (listing: Listing) => listing.perks.length;

// Row 1 is the front of its section; absent row data sorts to the back.
const rowDepth = (listing: Listing) => listing.rowNumber ?? 99;

// --- Follow-ups shared across branches ---------------------------------------

const underSeventyFive: FollowUpChip = {
  id: 'under-75',
  label: 'Under $75',
  icon: BadgeDollarSign,
  filter: (l) => l.price < UNDER_75,
  description: 'Held to under $75 a ticket.',
  recommendedCount: 2,
};

const underOneFifty: FollowUpChip = {
  id: 'under-150',
  label: 'Under $150',
  icon: BadgeDollarSign,
  filter: (l) => l.price < UNDER_150,
  description: 'Held to under $150 a ticket.',
  recommendedCount: 4,
};

const frontOfSection: FollowUpChip = {
  id: 'front-of-section',
  label: 'Front of section',
  icon: Eye,
  filter: (l) => l.perks.includes('front_of_section') || rowDepth(l) <= 2,
  description: 'Only the front rows of each section.',
  recommendedCount: 3,
};

const lowFees: FollowUpChip = {
  id: 'low-fees',
  label: 'Low fees',
  icon: Receipt,
  filter: (l) => l.feePerTicket <= LOW_FEE,
  description: 'Fees under $12 a ticket.',
  recommendedCount: 3,
};

const sitsTogether: FollowUpChip = {
  id: 'four-together',
  label: '4+ seats together',
  icon: Users,
  filter: (l) => l.quantityAvailable >= 4,
  description: 'Four or more seats on one listing.',
  recommendedCount: 3,
};

const instantDelivery: FollowUpChip = {
  id: 'instant-delivery',
  label: 'Instant download',
  icon: Ticket,
  filter: (l) => l.delivery.method === 'instant_download',
  description: 'Delivered instantly.',
  recommendedCount: 3,
};

// --- Level-0 questions --------------------------------------------------------

export const DECISION_QUESTIONS: DecisionQuestion[] = [
  {
    id: 'best-deal',
    label: 'Which seats are the best deal?',
    icon: BadgePercent,
    description:
      'The best balance of price and position — where what you pay lines up with what you get.',
    rank: (l) => l.dealScore,
    recommendedCount: 4,
    reason: (l, rank) =>
      rank === 0
        ? `Best value on the map — ${l.dealScore.toFixed(1)} deal score at ${formatPrice(l.price)}.`
        : `Strong value: ${l.dealScore.toFixed(1)} deal score at ${formatPrice(l.price)}.`,
    followUps: [underSeventyFive, underOneFifty, lowFees, sitsTogether],
  },
  {
    id: 'best-view',
    label: 'Where is the view best?',
    icon: Eye,
    description: 'Closest to the stage first — front rows and front-of-section seats.',
    rank: (l) => -rowDepth(l),
    recommendedCount: 3,
    reason: (l, rank) => {
      const where = l.rowNumber ? `Row ${l.rowNumber}` : `Section ${l.sectionLabel}`;
      return rank === 0
        ? `Closest to the stage — ${where} in Section ${l.sectionLabel}.`
        : `${where}, well forward in Section ${l.sectionLabel}.`;
    },
    followUps: [frontOfSection, underOneFifty, sitsTogether],
  },
  {
    id: 'fewest-fees',
    label: 'Which has the fewest fees?',
    icon: Receipt,
    description: 'Ranked by what lands on top of the ticket price at checkout.',
    rank: (l) => -l.feePerTicket,
    recommendedCount: 3,
    reason: (l) =>
      `${formatPrice(l.feePerTicket)} in fees — ${formatPrice(l.price + l.feePerTicket)} all in.`,
    followUps: [lowFees, underOneFifty, instantDelivery],
  },
  {
    id: 'premium-perks',
    label: 'Which seats come with perks?',
    icon: Star,
    description: 'Listings carrying extras — aisle access, front row, food and drink.',
    filter: (l) => l.perks.length > 0,
    rank: (l) => perkCount(l) * 10 + l.dealScore,
    recommendedCount: 3,
    reason: (l) => {
      const count = perkCount(l);
      return count > 1
        ? `${count} perks included at ${formatPrice(l.price)}.`
        : `Comes with a perk at ${formatPrice(l.price)}.`;
    },
    followUps: [frontOfSection, underOneFifty, sitsTogether],
  },
  {
    id: 'selling-fast',
    label: 'What is about to go?',
    icon: Flame,
    description: 'The thinnest inventory left — few seats on the listing, so act fast.',
    rank: (l) => -l.quantityAvailable,
    recommendedCount: 2,
    reason: (l) =>
      `Only ${l.quantityAvailable} ${l.quantityAvailable === 1 ? 'seat' : 'seats'} left at ${formatPrice(l.price)}.`,
    followUps: [underOneFifty, frontOfSection, instantDelivery],
  },
];

export const DECISION_QUESTION_BY_ID: Record<DecisionQuestionId, DecisionQuestion> =
  Object.fromEntries(DECISION_QUESTIONS.map((q) => [q.id, q])) as Record<
    DecisionQuestionId,
    DecisionQuestion
  >;

export function getFollowUp(
  questionId: DecisionQuestionId | null,
  followUpId: string | null,
): FollowUpChip | null {
  if (!questionId || !followUpId) return null;
  return DECISION_QUESTION_BY_ID[questionId]?.followUps.find((f) => f.id === followUpId) ?? null;
}

// --- "Something else…" free text ------------------------------------------------

const KEYWORD_MAP: Array<{ keywords: string[]; questionId: DecisionQuestionId }> = [
  {
    keywords: ['deal', 'value', 'cheap', 'budget', 'affordable', 'worth', 'price', 'inexpensive'],
    questionId: 'best-deal',
  },
  {
    keywords: ['view', 'close', 'front', 'stage', 'see', 'sight', 'near'],
    questionId: 'best-view',
  },
  {
    keywords: ['fee', 'fees', 'all in', 'total', 'checkout', 'hidden', 'surcharge'],
    questionId: 'fewest-fees',
  },
  {
    keywords: ['perk', 'perks', 'vip', 'aisle', 'food', 'drink', 'premium', 'extras'],
    questionId: 'premium-perks',
  },
  {
    keywords: ['fast', 'soon', 'left', 'running out', 'sold out', 'hurry', 'last'],
    questionId: 'selling-fast',
  },
];

/** Keyword match, as the source prototype does it. Falls back to best value. */
export function matchTextToQuestion(text: string): DecisionQuestionId {
  const lower = text.toLowerCase();
  for (const entry of KEYWORD_MAP) {
    for (const keyword of entry.keywords) {
      if (lower.includes(keyword)) return entry.questionId;
    }
  }
  return 'best-deal';
}

export const STREAMING_RESPONSES: Record<DecisionQuestionId, string> = {
  'best-deal':
    "Good question. I weighed each listing's price against where it sits in the venue — here are the ones paying you back the most.",
  'best-view':
    "Sightlines it is. I'll bring the rows closest to the stage to the top so you can see what the view costs.",
  'fewest-fees':
    "Smart — the sticker price isn't the whole story. Let me rank these by what you'd actually pay at checkout.",
  'premium-perks':
    "Let's find the listings with something extra attached — aisle seats, front rows, food and drink included.",
  'selling-fast':
    "These are the thinnest listings left in the building. Let me pull them up before they're gone.",
};
