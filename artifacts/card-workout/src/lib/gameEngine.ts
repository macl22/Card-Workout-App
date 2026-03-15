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

export type ExerciseMap = Record<Rank, Exercise>;

export interface WorkoutPlanData {
  name: string;
  exercises: ExerciseMap;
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

export const DEFAULT_EXERCISES: ExerciseMap = {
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

export const EXERCISES: ExerciseMap = DEFAULT_EXERCISES;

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
  exerciseMap: ExerciseMap = DEFAULT_EXERCISES,
): { exercise: Exercise; amount: number; isDouble: boolean } {
  const exercise = exerciseMap[card.rank];

  if (card.rank === '2') {
    // Double the last card's exercise amount for both players
    if (!lastResult) {
      return { exercise: exerciseMap['2'], amount: 0, isDouble: false };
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

export const ALL_RANKS: Rank[] = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];

export function exerciseMapToArray(exerciseMap: ExerciseMap): Array<Exercise & { rank: Rank }> {
  return ALL_RANKS.map((rank) => ({ rank, ...exerciseMap[rank] }));
}

export function arrayToExerciseMap(arr: Array<{ rank: string; name: string; baseUnits: number | string; hasSuitMultiplier: boolean; type: 'solo' | 'partner'; notes?: string; isTimeBased: boolean }>): ExerciseMap {
  const map = { ...DEFAULT_EXERCISES };
  for (const item of arr) {
    const rank = item.rank as Rank;
    if (ALL_RANKS.includes(rank)) {
      map[rank] = {
        name: item.name,
        baseUnits: item.baseUnits,
        hasSuitMultiplier: item.hasSuitMultiplier,
        type: item.type,
        notes: item.notes,
        isTimeBased: item.isTimeBased,
      };
    }
  }
  return map;
}

export function parseWorkoutText(text: string): { exercises: Array<Exercise & { rank: Rank }>, errors: string[] } {
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  const exercises: Array<Exercise & { rank: Rank }> = [];
  const errors: string[] = [];

  const rankAliases: Record<string, Rank> = {
    'A': 'A', 'ACE': 'A',
    'K': 'K', 'KING': 'K',
    'Q': 'Q', 'QUEEN': 'Q',
    'J': 'J', 'JACK': 'J',
    '10': 'T',
    '9': '9', '8': '8', '7': '7', '6': '6',
    '5': '5', '4': '4', '3': '3', '2': '2',
  };

  for (const line of lines) {
    if (/^[♥♦♠♣❤️💎⬆⬇]|^hearts|^diamonds|^spades|^clubs/i.test(line)) continue;
    if (/^suit\s+multiplier/i.test(line)) continue;
    if (/^[x×]\s*\d/i.test(line)) continue;

    // Accept separator chars OR a plain space between rank and exercise name
    const match = line.match(/^(A|ACE|K|KING|Q|QUEEN|J|JACK|10|[2-9])(?:\s*[-:—–.\)]\s*|\s+)(.+)$/i);
    if (!match) {
      if (!/^\s*$/.test(line)) {
        errors.push(`Could not parse: "${line}"`);
      }
      continue;
    }

    const rankKey = match[1].toUpperCase();
    const rank = rankAliases[rankKey];
    if (!rank) {
      errors.push(`Unknown rank: "${match[1]}"`);
      continue;
    }

    const rest = match[2].trim();

    let name = rest;
    let baseUnits: number | string = 5;
    let hasSuitMultiplier = true;
    let type: 'solo' | 'partner' = 'solo';
    let isTimeBased = false;
    let notes: string | undefined;

    if (/\(doesn't multiply\)/i.test(rest) || /always\s+\d+\s*(seconds?|sec|min|minutes?)/i.test(rest)) {
      hasSuitMultiplier = false;
    }

    if (/\(both people do\)/i.test(rest) || /\(partner\)/i.test(rest) || /\(both players?\)/i.test(rest)) {
      type = 'partner';
    }

    const timeMatch = rest.match(/(\d+)\s*(min|minutes?)\b/i);
    const secMatch = rest.match(/(\d+)\s*(seconds?|sec)\b/i);
    const repMatch = rest.match(/[x×]\s*(\d+)/i);
    // "10 jump lunges" — leading number without x prefix
    const leadingNumMatch = rest.match(/^(\d+)\s+[a-zA-Z]/);
    // "50m versa machine" or "100m Erg" — distance
    const distMatch = rest.match(/^(\d+)\s*m\b/i);

    if (timeMatch) {
      baseUnits = parseInt(timeMatch[1], 10);
      isTimeBased = true;
    } else if (secMatch) {
      baseUnits = parseFloat((parseInt(secMatch[1], 10) / 60).toFixed(2));
      isTimeBased = true;
      hasSuitMultiplier = false;
    } else if (repMatch) {
      baseUnits = parseInt(repMatch[1], 10);
    } else if (distMatch) {
      baseUnits = parseInt(distMatch[1], 10);
      hasSuitMultiplier = false; // distances don't scale with suit
    } else if (leadingNumMatch) {
      baseUnits = parseInt(leadingNumMatch[1], 10);
    }

    if (rank === '2' && /repeat|double|last card/i.test(rest)) {
      name = 'Double Last Card';
      baseUnits = 0;
      hasSuitMultiplier = false;
      isTimeBased = false;
      notes = 'Drawer does 2× the last exercise';
    } else {
      name = rest
        .replace(/[x×]\s*\d+/gi, '')
        .replace(/\d+\s*(min|minutes?|seconds?|sec)\b/gi, '')
        .replace(/^\d+\s*m?\s*/i, '')   // strip leading number (reps or distance)
        .replace(/\(doesn't multiply\)/gi, '')
        .replace(/\(both people do\)/gi, '')
        .replace(/\(partner\)/gi, '')
        .replace(/\(both players?\)/gi, '')
        .replace(/\(always.*?\)/gi, '')
        .replace(/always\s+\d+\s*(seconds?|sec|min|minutes?)/gi, '')
        .replace(/[-–—]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (!name) name = rest.trim();
    }

    exercises.push({ rank, name, baseUnits, hasSuitMultiplier, type, notes, isTimeBased });
  }

  return { exercises, errors };
}
