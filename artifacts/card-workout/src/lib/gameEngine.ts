export type Suit = 'hearts' | 'diamonds' | 'spades' | 'clubs';
export type Rank = 'A' | 'K' | 'Q' | 'J' | 'T' | '9' | '8' | '7' | '6' | '5' | '4' | '3' | '2';

export interface Card {
  rank: Rank;
  suit: Suit;
}

export interface Exercise {
  name: string;
  baseUnits: number | string;
  hasSuitMultiplier: boolean;
  type: 'solo' | 'partner';
  notes?: string;
  isTimeBased: boolean;
}

export type GamePhase = 'setup' | 'playing' | 'timer' | 'done';

export interface DrawnCardResult {
  card: Card;
  exercise: Exercise;
  amount: number;
  isPartner: boolean;
  isDouble: boolean;
  drawerDrawsAgain: boolean;
  description: string;
}

export const EXERCISES: Record<Rank, Exercise> = {
  A: {
    name: 'Burpees',
    baseUnits: 5,
    hasSuitMultiplier: true,
    type: 'solo',
    notes: 'Thighs and chest must touch the ground',
    isTimeBased: false,
  },
  K: {
    name: 'Sprint!',
    baseUnits: 1,
    hasSuitMultiplier: false,
    type: 'solo',
    notes: 'Outdoor or treadmill. Give 30 sec for treadmill to get up to speed.',
    isTimeBased: true,
  },
  Q: {
    name: 'Lateral Jump Squats',
    baseUnits: 5,
    hasSuitMultiplier: true,
    type: 'solo',
    notes: 'Jump side to side over a low barrier',
    isTimeBased: false,
  },
  J: {
    name: 'Jumping Lunges',
    baseUnits: 5,
    hasSuitMultiplier: true,
    type: 'solo',
    notes: 'Units are per side',
    isTimeBased: false,
  },
  T: {
    name: 'Hand Release Push-ups',
    baseUnits: 5,
    hasSuitMultiplier: true,
    type: 'solo',
    notes: 'Touch chest to floor and raise hands at bottom',
    isTimeBased: false,
  },
  '9': {
    name: 'One-Arm Clean & Press',
    baseUnits: 5,
    hasSuitMultiplier: true,
    type: 'solo',
    notes: 'Dumbbell, units are per side',
    isTimeBased: false,
  },
  '8': {
    name: 'Curl-to-Press',
    baseUnits: 5,
    hasSuitMultiplier: true,
    type: 'solo',
    notes: 'Dumbbell curl to overhead press',
    isTimeBased: false,
  },
  '7': {
    name: 'Pull-ups',
    baseUnits: 5,
    hasSuitMultiplier: true,
    type: 'solo',
    isTimeBased: false,
  },
  '6': {
    name: 'Mountain Climbers',
    baseUnits: 10,
    hasSuitMultiplier: true,
    type: 'solo',
    notes: 'Units are per side',
    isTimeBased: false,
  },
  '5': {
    name: 'Partner Wall Sit',
    baseUnits: 1,
    hasSuitMultiplier: false,
    type: 'partner',
    notes: 'After workout, same person draws again',
    isTimeBased: true,
  },
  '4': {
    name: 'Partner Abs',
    baseUnits: 1,
    hasSuitMultiplier: false,
    type: 'partner',
    notes: 'Drawer picks ab workout',
    isTimeBased: true,
  },
  '3': {
    name: 'Partner Plank',
    baseUnits: 1,
    hasSuitMultiplier: false,
    type: 'partner',
    notes: 'After workout, same person draws again',
    isTimeBased: true,
  },
  '2': {
    name: 'Repeat!',
    baseUnits: 0,
    hasSuitMultiplier: false,
    type: 'solo',
    notes: 'Both players each do the last exercise (one after the other)',
    isTimeBased: false,
  },
};

export const SUIT_MULTIPLIERS: Record<Suit, number> = {
  hearts: 4,
  diamonds: 3,
  spades: 2,
  clubs: 1,
};

export const SUIT_SYMBOLS: Record<Suit, string> = {
  hearts: '♥',
  diamonds: '♦',
  spades: '♠',
  clubs: '♣',
};

export const SUIT_COLORS: Record<Suit, string> = {
  hearts: 'text-red-400',
  diamonds: 'text-red-400',
  spades: 'text-foreground',
  clubs: 'text-foreground',
};

export function createDeck(): Card[] {
  const suits: Suit[] = ['hearts', 'diamonds', 'spades', 'clubs'];
  const ranks: Rank[] = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];
  const deck: Card[] = [];
  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({ rank, suit });
    }
  }
  return deck;
}

export function shuffleDeck(deck: Card[]): Card[] {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function calculateResult(
  card: Card,
  lastResult: DrawnCardResult | null,
): { exercise: Exercise; amount: number; isDouble: boolean } {
  const exercise = EXERCISES[card.rank];

  if (card.rank === '2') {
    // Double the last card's exercise amount for both players
    if (!lastResult) {
      return { exercise: EXERCISES['2'], amount: 0, isDouble: false };
    }
    return {
      exercise: lastResult.exercise,
      amount: lastResult.amount * 2,
      isDouble: true,
    };
  }

  if (!exercise.hasSuitMultiplier) {
    return { exercise, amount: exercise.baseUnits as number, isDouble: false };
  }

  const multiplier = SUIT_MULTIPLIERS[card.suit];
  const amount = (exercise.baseUnits as number) * multiplier;
  return { exercise, amount, isDouble: false };
}

export function getRankDisplay(rank: Rank): string {
  const map: Record<Rank, string> = {
    A: 'A', K: 'K', Q: 'Q', J: 'J', T: '10',
    '9': '9', '8': '8', '7': '7', '6': '6',
    '5': '5', '4': '4', '3': '3', '2': '2',
  };
  return map[rank];
}

export function formatAmount(amount: number, isTimeBased: boolean): string {
  if (isTimeBased) {
    return `${amount} MIN`;
  }
  return `${amount} REPS`;
}
