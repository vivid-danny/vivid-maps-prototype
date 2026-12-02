import {
  Armchair,
  BadgeDollarSign,
  BadgePercent,
  Binoculars,
  Crown,
  Eye,
  Flame,
  Layers,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  Trophy,
  Utensils,
} from 'lucide-react';
import { formatPrice } from '../behavior/utils';
import { getZone } from '../model/zones';
import type { Listing, Perk } from '../model/types';
import type { DecisionQuestion, DecisionQuestionId, FollowUpChip } from './types';

/**
 * Placeholder content. The questions and the `Listing` fields each one keys off
 * are deliberately provisional — the interaction is what's being evaluated here,
 * not the copy or the thresholds. Expect both to be rewritten.
 *
 * Every follow-up here is answerable from one `Listing`, which is the whole
 * constraint on this file: `FollowUpChip.filter` is a pure per-listing
 * predicate, so anything about the section around a listing — scarcity, most
 * obviously — has to arrive as a field on the listing itself. That is what
 * `sectionInventory` is for.
 *
 * Prices are cents, matching `Listing`.
 */

const UNDER_75 = 7_500;
const UNDER_150 = 15_000;

/**
 * Deal-score floors, above the 6.0/7.0 the filter row's own Price menu offers.
 * A decision-tree answer should reach past what the buyer could already click,
 * so these start where that menu stops. 10.0 is deliberately absent: three
 * listings in the venue reach it, and the quantity filter empties that.
 */
const GREAT_DEAL = 8;
const EXCEPTIONAL_DEAL = 8.5;
const TOP_RATED_DEAL = 9;

/** The view-score floor that reads as "a genuinely good seat" — top ~14%. */
const TOP_VIEW = 9;

/**
 * Perks that say something about where you sit. Super Seller is a seller trait
 * and Accessible is a need rather than an upgrade; both are on a fifth of the
 * venue between them, and counting either would let the premium-perks ranking be
 * led by something that has nothing to do with the seat. Both stay fully
 * filterable from the filter row, which is where a buyer who wants them looks.
 */
const LOCATION_PERKS: Perk[] = ['front_of_section', 'aisle', 'vip', 'food_and_drink'];

const perkCount = (listing: Listing) =>
  listing.perks.filter((perk) => LOCATION_PERKS.includes(perk)).length;

// Row 1 is the front of its section; absent row data sorts to the back.
const rowDepth = (listing: Listing) => listing.rowNumber ?? 99;

const isLowerBox = (listing: Listing) => getZone(listing.sectionId)?.id === 'lower-box';

const isLowInventory = (listing: Listing) => listing.sectionInventory === 'low';

// --- Price follow-ups ---------------------------------------------------------

const underSeventyFive: FollowUpChip = {
  id: 'under-75',
  label: 'Under $75',
  icon: BadgeDollarSign,
  filter: (l) => l.price < UNDER_75,
  recommendedCount: 2,
};

const underOneFifty: FollowUpChip = {
  id: 'under-150',
  label: 'Under $150',
  icon: BadgeDollarSign,
  filter: (l) => l.price < UNDER_150,
  recommendedCount: 4,
};

// --- Deal-score follow-ups ----------------------------------------------------

const greatDeals: FollowUpChip = {
  id: 'deal-score-8',
  label: 'Great deals · 8.0+',
  icon: BadgePercent,
  filter: (l) => l.dealScore >= GREAT_DEAL,
  recommendedCount: 4,
};

const exceptionalDeals: FollowUpChip = {
  id: 'deal-score-85',
  label: 'Exceptional · 8.5+',
  icon: Sparkles,
  filter: (l) => l.dealScore >= EXCEPTIONAL_DEAL,
  recommendedCount: 3,
};

const topRatedDeals: FollowUpChip = {
  id: 'deal-score-9',
  label: 'Top rated · 9.0+',
  icon: Trophy,
  filter: (l) => l.dealScore >= TOP_RATED_DEAL,
  recommendedCount: 2,
};

/**
 * Two combinations, because a buyer's real question is rarely one-dimensional:
 * a deal is only a deal if it also clears their ceiling.
 */
const cheapAndGreatDeal: FollowUpChip = {
  id: 'under-75-deal-score-8',
  label: 'Under $75 · 8.0+',
  icon: BadgeDollarSign,
  filter: (l) => l.price < UNDER_75 && l.dealScore >= GREAT_DEAL,
  recommendedCount: 2,
};

const midAndExceptionalDeal: FollowUpChip = {
  id: 'under-150-deal-score-85',
  label: 'Under $150 · 8.5+',
  icon: BadgeDollarSign,
  filter: (l) => l.price < UNDER_150 && l.dealScore >= EXCEPTIONAL_DEAL,
  recommendedCount: 3,
};

// --- View follow-ups ----------------------------------------------------------

const frontOfSection: FollowUpChip = {
  id: 'front-of-section',
  label: 'Front of section',
  icon: Eye,
  filter: (l) => l.perks.includes('front_of_section') || rowDepth(l) <= 2,
  recommendedCount: 3,
};

const lowerBoxZone: FollowUpChip = {
  id: 'lower-box',
  label: 'Lower Box',
  icon: Layers,
  filter: isLowerBox,
  recommendedCount: 4,
};

const lowerBoxFrontRows: FollowUpChip = {
  id: 'lower-box-front',
  label: 'Lower Box front rows',
  icon: Crown,
  filter: (l) => isLowerBox(l) && (l.perks.includes('front_of_section') || rowDepth(l) <= 2),
  recommendedCount: 2,
};

const noObstruction: FollowUpChip = {
  id: 'no-obstruction',
  label: 'No obstructed view',
  icon: ShieldCheck,
  filter: (l) => !l.isObstructed,
  recommendedCount: 3,
};

const topViews: FollowUpChip = {
  id: 'view-score-9',
  label: 'Great views · 9.0+',
  icon: Binoculars,
  filter: (l) => l.viewScore >= TOP_VIEW,
  recommendedCount: 3,
};

// --- Perk follow-ups ----------------------------------------------------------

const aisleSeats: FollowUpChip = {
  id: 'aisle',
  label: 'Aisle seats',
  icon: Armchair,
  filter: (l) => l.perks.includes('aisle'),
  recommendedCount: 3,
};

const foodAndDrink: FollowUpChip = {
  id: 'food-and-drink',
  label: 'Food and drink',
  icon: Utensils,
  filter: (l) => l.perks.includes('food_and_drink'),
  recommendedCount: 3,
};

const vipAccess: FollowUpChip = {
  id: 'vip',
  label: 'VIP',
  icon: Crown,
  filter: (l) => l.perks.includes('vip'),
  recommendedCount: 3,
};

const instantDelivery: FollowUpChip = {
  id: 'instant-delivery',
  label: 'Instant download',
  icon: Ticket,
  filter: (l) => l.delivery.method === 'instant_download',
  recommendedCount: 3,
};

// --- Scarcity follow-ups ------------------------------------------------------

/**
 * Scarcity crossed with what the buyer actually wants. Section inventory alone
 * answers "what's thin", which is the question, not the answer — these two say
 * which thin thing is worth hurrying for.
 */
const cheapSeatsGoingFast: FollowUpChip = {
  id: 'cheap-going-fast',
  label: 'Cheap seats',
  icon: BadgeDollarSign,
  filter: (l) => l.price < UNDER_75 && isLowInventory(l),
  recommendedCount: 2,
};

const goodViewsGoingFast: FollowUpChip = {
  id: 'views-going-fast',
  label: 'Great views',
  icon: Binoculars,
  filter: (l) => isLowerBox(l) && isLowInventory(l),
  recommendedCount: 3,
};

const lastFewSeats: FollowUpChip = {
  id: 'last-few-seats',
  label: 'Last few seats',
  icon: Flame,
  filter: (l) => l.quantityAvailable <= 2,
  recommendedCount: 2,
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
    followUps: [
      underSeventyFive,
      underOneFifty,
      greatDeals,
      exceptionalDeals,
      topRatedDeals,
      cheapAndGreatDeal,
      midAndExceptionalDeal,
    ],
  },
  {
    id: 'best-view',
    label: 'Where is the view best?',
    icon: Eye,
    description: 'Closest to the action first — lower levels, front rows, nothing in the way.',
    rank: (l) => l.viewScore,
    recommendedCount: 3,
    reason: (l, rank) => {
      const where = l.rowNumber ? `Row ${l.rowNumber}` : `Section ${l.sectionLabel}`;
      return rank === 0
        ? `Best view on the map — ${where} in Section ${l.sectionLabel}, ${l.viewScore.toFixed(1)} view score.`
        : `${where} in Section ${l.sectionLabel} — ${l.viewScore.toFixed(1)} view score.`;
    },
    followUps: [frontOfSection, lowerBoxZone, lowerBoxFrontRows, noObstruction, topViews],
  },
  {
    id: 'premium-perks',
    label: 'Which seats come with perks?',
    icon: Star,
    description: 'Listings carrying extras — aisle access, front row, food and drink.',
    filter: (l) => perkCount(l) > 0,
    rank: (l) => perkCount(l) * 10 + l.dealScore,
    recommendedCount: 3,
    reason: (l) => {
      const count = perkCount(l);
      return count > 1
        ? `${count} perks included at ${formatPrice(l.price)}.`
        : `Comes with a perk at ${formatPrice(l.price)}.`;
    },
    followUps: [aisleSeats, foodAndDrink, vipAccess, frontOfSection, instantDelivery],
  },
  {
    id: 'selling-fast',
    label: "What's going to sell out?",
    icon: Flame,
    description: 'The thinnest inventory left — few seats on the listing, so act fast.',
    rank: (l) => -l.quantityAvailable,
    recommendedCount: 2,
    reason: (l) =>
      `Only ${l.quantityAvailable} ${l.quantityAvailable === 1 ? 'seat' : 'seats'} left at ${formatPrice(l.price)}.`,
    followUps: [cheapSeatsGoingFast, goodViewsGoingFast, lastFewSeats, lowerBoxZone],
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
