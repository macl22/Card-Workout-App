import { useState, useEffect, useRef, useCallback } from "react";
import {
  createDeck,
  shuffleDeck,
  calculateResult,
  getRankDisplay,
  formatAmount,
  SUIT_SYMBOLS,
  SUIT_COLORS,
  EXERCISES,
  type Card,
  type DrawnCardResult,
  type GamePhase,
  type Rank,
} from "@/lib/gameEngine";
import { Button } from "@/components/ui/button";

const ALL_RANKS: Rank[] = ["A","K","Q","J","T","9","8","7","6","5","4","3","2"];
const SUIT_MULT: Record<string, number> = { hearts: 4, diamonds: 3, spades: 2, clubs: 1 };

// Player color scheme: A = green (primary), B = yellow (accent)
const PLAYER_STYLES = {
  A: {
    bg: "bg-primary",
    text: "text-primary-foreground",
    border: "border-primary",
    label: "text-primary",
    dim: "text-primary/40",
  },
  B: {
    bg: "bg-accent",
    text: "text-accent-foreground",
    border: "border-accent",
    label: "text-accent",
    dim: "text-accent/40",
  },
};

// ─── Countdown Timer Component ──────────────────────────────────────────────

function CountdownTimer({
  durationMinutes,
  onComplete,
}: {
  durationMinutes: number;
  onComplete: () => void;
}) {
  const totalSeconds = Math.round(durationMinutes * 60);
  const [remaining, setRemaining] = useState(totalSeconds);
  const [running, setRunning] = useState(false);
  const [justFinished, setJustFinished] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => () => { if (intervalRef.current) clearInterval(intervalRef.current); }, []);

  // Trigger onComplete after state settles
  useEffect(() => {
    if (justFinished) {
      setJustFinished(false);
      onCompleteRef.current();
    }
  }, [justFinished]);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setRemaining((prev) => {
          if (prev <= 1) {
            clearInterval(intervalRef.current!);
            setRunning(false);
            setJustFinished(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running]);

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const progress = totalSeconds > 0 ? ((totalSeconds - remaining) / totalSeconds) * 100 : 100;
  const isDone = remaining === 0;

  return (
    <div className="flex flex-col items-center gap-5 w-full">
      {/* Big timer display */}
      <div className="lcd-screen pixel-border w-full py-8 px-4 flex flex-col items-center gap-4" data-testid="countdown-timer">
        <div className="text-muted-foreground text-[13px] tracking-widest">TIMER</div>
        <div
          className={`text-5xl font-mono font-bold tracking-widest ${isDone ? "text-accent blink" : "text-primary"}`}
          data-testid="timer-display"
        >
          {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
        </div>
        {/* Pixel progress bar */}
        <div className="w-full h-4 bg-muted border border-border overflow-hidden">
          <div className="h-full bg-primary transition-all duration-1000" style={{ width: `${progress}%` }} />
        </div>
        {isDone && <div className="text-accent text-[12px] blink">TIME'S UP!</div>}
      </div>

      {/* Controls — always show all 3 */}
      <div className="grid grid-cols-3 gap-3 w-full">
        <Button
          variant={running ? "secondary" : "default"}
          onClick={() => setRunning((r) => !r)}
          disabled={isDone}
          data-testid="btn-timer-toggle"
          className="text-[13px] px-1"
        >
          {running ? "⏸ PAUSE" : "▶ START"}
        </Button>
        <Button
          variant="outline"
          onClick={() => { setRemaining(totalSeconds); setRunning(false); }}
          data-testid="btn-timer-reset"
          className="text-[13px] px-1"
        >
          ↺ RESET
        </Button>
        <Button
          variant="outline"
          onClick={onComplete}
          data-testid="btn-timer-skip"
          className="text-[13px] px-1"
        >
          SKIP ▶▶
        </Button>
      </div>

      {isDone && (
        <Button onClick={onComplete} data-testid="btn-timer-done" className="w-full text-[12px]">
          DONE — NEXT CARD ▶
        </Button>
      )}
    </div>
  );
}

// ─── Playing Card Visual ────────────────────────────────────────────────────

function PlayingCard({
  card,
  size = "md",
  isFlipping = false,
}: {
  card: Card | null;
  size?: "sm" | "md" | "lg";
  isFlipping?: boolean;
}) {
  const dims = { sm: "w-24 h-36", md: "w-32 h-44", lg: "w-40 h-56" };
  const rankSizes = { sm: "text-base", md: "text-lg", lg: "text-2xl" };
  const suitSizes = { sm: "text-sm", md: "text-sm", lg: "text-lg" };
  const centerSizes = { sm: "text-2xl", md: "text-3xl", lg: "text-5xl" };

  if (!card) {
    return (
      <div className={`lcd-screen pixel-border ${dims[size]} flex items-center justify-center`} data-testid="card-placeholder">
        <span className="text-muted-foreground text-2xl">?</span>
      </div>
    );
  }

  const suitColor = SUIT_COLORS[card.suit];
  const suitSymbol = SUIT_SYMBOLS[card.suit];
  const rankDisplay = getRankDisplay(card.rank);

  return (
    <div
      className={`bg-card pixel-border-primary ${dims[size]} flex flex-col justify-between p-2 select-none ${isFlipping ? "card-flip" : ""}`}
      data-testid="playing-card"
    >
      <div className={`${rankSizes[size]} font-bold leading-none ${suitColor}`}>
        <div>{rankDisplay}</div>
        <div className={suitSizes[size]}>{suitSymbol}</div>
      </div>
      <div className={`${centerSizes[size]} text-center ${suitColor}`}>{suitSymbol}</div>
      <div className={`${rankSizes[size]} font-bold leading-none self-end rotate-180 ${suitColor}`}>
        <div>{rankDisplay}</div>
        <div className={suitSizes[size]}>{suitSymbol}</div>
      </div>
    </div>
  );
}

// ─── Status Bar ──────────────────────────────────────────────────────────────

function StatusBar({ cardsRemaining, elapsed }: { cardsRemaining: number; elapsed: number }) {
  const m = Math.floor(elapsed / 60);
  const s = elapsed % 60;
  return (
    <div className="flex justify-between w-full text-[13px] text-muted-foreground px-1">
      <span data-testid="cards-remaining">🃏 {cardsRemaining} LEFT</span>
      <span data-testid="workout-elapsed">⏱ {String(m).padStart(2,"0")}:{String(s).padStart(2,"0")}</span>
    </div>
  );
}

// ─── Player Banner ────────────────────────────────────────────────────────────

function PlayerBanner({
  drawer,
  mode,
  isPartner,
  isRepeat,
}: {
  drawer: "A" | "B";
  mode: "partner" | "solo";
  isPartner: boolean;
  isRepeat: boolean;
}) {
  if (mode === "solo") {
    return (
      <div className="w-full py-3 px-4 bg-muted border border-border text-center">
        <div className="text-[14px] text-foreground">👤 SOLO</div>
      </div>
    );
  }

  if (isPartner || isRepeat) {
    return (
      <div className="w-full py-3 px-4 bg-accent border-2 border-accent text-center">
        <div className="text-[15px] text-accent-foreground font-bold tracking-widest">
          👥 BOTH PLAYERS
        </div>
      </div>
    );
  }

  const style = PLAYER_STYLES[drawer];
  return (
    <div className={`w-full py-3 px-4 ${style.bg} border-2 ${style.border} text-center`}>
      <div className={`text-[15px] ${style.text} font-bold tracking-widest`}>
        👤 PLAYER {drawer}
      </div>
    </div>
  );
}

// ─── Workout Summary ─────────────────────────────────────────────────────────

function WorkoutSummary({ elapsed, onRestart }: { elapsed: number; onRestart: () => void }) {
  const m = Math.floor(elapsed / 60);
  const s = elapsed % 60;
  return (
    <div className="flex flex-col items-center gap-6 py-8 w-full max-w-sm">
      <div className="text-primary text-[13px] tracking-widest text-center">WORKOUT<br/>COMPLETE!</div>
      <div className="lcd-screen pixel-border p-6 flex flex-col items-center gap-4 w-full">
        <div className="text-muted-foreground text-[13px] tracking-widest">TOTAL TIME</div>
        <div className="text-primary text-5xl font-bold tracking-widest">
          {String(m).padStart(2,"0")}:{String(s).padStart(2,"0")}
        </div>
        <div className="text-accent text-[12px]">ALL 52 CARDS DONE!</div>
      </div>
      <Button onClick={onRestart} data-testid="btn-restart" className="text-[12px] px-6 w-full">
        ▶ PLAY AGAIN
      </Button>
    </div>
  );
}

// ─── Main Workout Page ────────────────────────────────────────────────────────

export default function WorkoutPage() {
  const [phase, setPhase] = useState<GamePhase>("setup");
  // "waiting" = deck shown, ready to draw. "revealed" = card drawn, showing exercise
  const [drawState, setDrawState] = useState<"waiting" | "revealed">("waiting");
  const [deck, setDeck] = useState<Card[]>([]);
  const [currentResult, setCurrentResult] = useState<DrawnCardResult | null>(null);
  const [lastResult, setLastResult] = useState<DrawnCardResult | null>(null);
  const [currentDrawer, setCurrentDrawer] = useState<"A" | "B">("A");
  const [isFlipping, setIsFlipping] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [workoutRunning, setWorkoutRunning] = useState(false);
  const workoutTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [playerMode, setPlayerMode] = useState<"partner" | "solo">("partner");

  useEffect(() => {
    if (workoutRunning) {
      workoutTimerRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    } else {
      if (workoutTimerRef.current) clearInterval(workoutTimerRef.current);
    }
    return () => { if (workoutTimerRef.current) clearInterval(workoutTimerRef.current); };
  }, [workoutRunning]);

  const startGame = useCallback(() => {
    const newDeck = shuffleDeck(createDeck());
    setDeck(newDeck);
    setCurrentResult(null);
    setLastResult(null);
    setCurrentDrawer("A");
    setElapsed(0);
    setWorkoutRunning(true);
    setDrawState("waiting");
    setPhase("playing");
  }, []);

  const drawCard = useCallback(() => {
    if (deck.length === 0) return;

    setIsFlipping(true);
    setTimeout(() => setIsFlipping(false), 400);

    const [topCard, ...restDeck] = deck;
    setDeck(restDeck);

    const { exercise, amount, isDouble } = calculateResult(topCard, lastResult);
    const isPartner = exercise.type === "partner";
    const isRepeatCard = topCard.rank === "2";

    const drawerDrawsAgain =
      isPartner ||
      (isRepeatCard && lastResult !== null && lastResult.exercise.type === "partner");

    const result: DrawnCardResult = {
      card: topCard,
      exercise,
      amount,
      isPartner: isRepeatCard ? (lastResult?.isPartner ?? false) : isPartner,
      isDouble: isRepeatCard,
      drawerDrawsAgain,
      description: "",
    };

    setCurrentResult(result);
    setLastResult(result);
    setDrawState("revealed");

    if (exercise.isTimeBased) {
      setWorkoutRunning(false);
      setPhase("timer");
    }
  }, [deck, lastResult]);

  // "DONE" — advance after a non-timer card
  const handleExerciseDone = useCallback(() => {
    if (!currentResult?.drawerDrawsAgain) {
      setCurrentDrawer((d) => (d === "A" ? "B" : "A"));
    }
    if (deck.length === 0) {
      setWorkoutRunning(false);
      setPhase("done");
      return;
    }
    setDrawState("waiting");
  }, [currentResult, deck.length]);

  const handleTimerComplete = useCallback(() => {
    const drawerDrawsAgain = currentResult?.drawerDrawsAgain ?? false;
    if (!drawerDrawsAgain) setCurrentDrawer((d) => (d === "A" ? "B" : "A"));
    setWorkoutRunning(true);
    if (deck.length === 0) {
      setWorkoutRunning(false);
      setPhase("done");
    } else {
      setDrawState("waiting");
      setPhase("playing");
    }
  }, [currentResult, deck.length]);

  const cardsRemaining = deck.length;

  // ── Setup Screen ─────────────────────────────────────────────────────────
  if (phase === "setup") {
    // Example card: 8♠ = Curl-to-Press, 5 base × 2 (spade) = 10 reps
    const exampleCard: Card = { rank: "8", suit: "spades" };
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 gap-5 max-w-sm mx-auto">
        <div className="text-center flex flex-col gap-2">
          <div className="text-[13px] text-muted-foreground tracking-widest">MARCH FITNESS</div>
          <h1 className="text-primary text-2xl leading-tight tracking-wide">CARD<br/>WORKOUT</h1>
          <div className="text-[13px] text-muted-foreground">52 CARDS · NO JOKERS</div>
        </div>

        {/* Example card */}
        <div className="lcd-screen pixel-border p-3 w-full flex flex-col gap-3">
          <div className="text-[13px] text-muted-foreground tracking-widest text-center">EXAMPLE</div>
          <div className="flex items-center gap-3">
            <PlayingCard card={exampleCard} size="sm" />
            <div className="flex flex-col gap-1 flex-1">
              <div className="text-muted-foreground text-[12px]">PLAYER A DRAWS 8♠</div>
              <div className="text-primary text-[12px]">Curl-to-Press</div>
              <div className="text-accent text-base font-bold">10 REPS</div>
              <div className="text-muted-foreground text-[12px]">5 × 2 ♠ spade</div>
            </div>
          </div>
        </div>

        {/* Mode select */}
        <div className="lcd-screen pixel-border p-4 w-full flex flex-col gap-3">
          <div className="text-[13px] text-muted-foreground tracking-widest text-center">SELECT MODE</div>
          <div className="flex gap-2">
            <button
              onClick={() => setPlayerMode("partner")}
              className={`flex-1 py-3 text-[12px] border-2 transition-colors ${
                playerMode === "partner" ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"
              }`}
              data-testid="btn-mode-partner"
            >
              👥 PARTNER
            </button>
            <button
              onClick={() => setPlayerMode("solo")}
              className={`flex-1 py-3 text-[12px] border-2 transition-colors ${
                playerMode === "solo" ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"
              }`}
              data-testid="btn-mode-solo"
            >
              👤 SOLO
            </button>
          </div>
        </div>

        <Button onClick={startGame} data-testid="btn-start" className="text-[12px] px-8 py-5 w-full pixel-pulse">
          ▶ START GAME
        </Button>

        {/* Suit multiplier reference */}
        <div className="lcd-screen pixel-border p-4 w-full">
          <div className="text-primary text-[13px] mb-3 tracking-widest">SUIT MULTIPLIERS</div>
          <div className="flex flex-col gap-2 text-[12px]">
            <div><span className="text-red-400">♥ HEARTS</span> = 4×</div>
            <div><span className="text-red-400">♦ DIAMONDS</span> = 3×</div>
            <div>♠ SPADES = 2×</div>
            <div>♣ CLUBS = 1×</div>
          </div>
          <div className="mt-2 text-[12px] text-muted-foreground pt-2 border-t border-border">
            Sprint + Partner cards have no suit multiplier
          </div>
        </div>
      </div>
    );
  }

  // ── Done Screen ───────────────────────────────────────────────────────────
  if (phase === "done") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <WorkoutSummary elapsed={elapsed} onRestart={() => setPhase("setup")} />
      </div>
    );
  }

  // ── Timer Screen ──────────────────────────────────────────────────────────
  if (phase === "timer" && currentResult) {
    const { exercise, amount, card, isDouble } = currentResult;
    return (
      <div className="min-h-screen flex flex-col p-4 gap-4 max-w-sm mx-auto">
        <StatusBar cardsRemaining={cardsRemaining} elapsed={elapsed} />

        {/* Player banner */}
        <PlayerBanner
          drawer={currentDrawer}
          mode={playerMode}
          isPartner={currentResult.isPartner}
          isRepeat={isDouble}
        />

        {/* Card + exercise */}
        <div className="flex gap-4 items-start">
          <PlayingCard card={card} size="md" />
          <div className="flex flex-col gap-2 flex-1">
            {isDouble && <div className="text-accent text-[13px]">×2 DOUBLE!</div>}
            <div className="text-primary text-[12px] leading-relaxed">{exercise.name}</div>
            <div className="text-accent text-2xl font-bold">{amount} MIN</div>
            {exercise.notes && (
              <div className="text-muted-foreground text-[12px] leading-relaxed">{exercise.notes}</div>
            )}
          </div>
        </div>

        {/* Timer */}
        <CountdownTimer durationMinutes={amount} onComplete={handleTimerComplete} />
      </div>
    );
  }

  // ── Playing Screen — WAITING to draw ──────────────────────────────────────
  if (phase === "playing" && drawState === "waiting") {
    return (
      <div className="min-h-screen flex flex-col p-4 gap-4 max-w-sm mx-auto">
        <StatusBar cardsRemaining={cardsRemaining} elapsed={elapsed} />

        {/* Player turn banner */}
        {playerMode === "partner" ? (
          <div className="flex gap-2 w-full">
            {(["A","B"] as const).map((p) => {
              const style = PLAYER_STYLES[p];
              const isActive = currentDrawer === p;
              return (
                <div
                  key={p}
                  className={`flex-1 py-3 text-center border-2 transition-all ${
                    isActive
                      ? `${style.bg} ${style.border} ${style.text}`
                      : "border-border text-muted-foreground/40"
                  }`}
                  data-testid={`player-${p.toLowerCase()}-indicator`}
                >
                  <div className="text-[14px] font-bold">PLAYER {p}</div>
                  {isActive && <div className="text-[11px] mt-1 opacity-80">DRAWS NOW</div>}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="w-full py-3 text-center border border-border">
            <div className="text-[12px] text-foreground">👤 SOLO MODE</div>
          </div>
        )}

        {/* Deck — tap to draw — centered, takes most of the screen */}
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          <div
            className="relative flex items-center justify-center cursor-pointer"
            style={{ width: 160, height: 220 }}
            onClick={drawCard}
            data-testid="deck-draw-area"
          >
            {cardsRemaining > 3 && (
              <div className="absolute top-4 left-4 w-40 h-56 border-2 border-amber-900 opacity-50" style={{ background: "hsl(20 100% 20%)" }} />
            )}
            {cardsRemaining > 2 && (
              <div className="absolute top-2.5 left-2.5 w-40 h-56 border-2 border-amber-900 opacity-70" style={{ background: "hsl(20 100% 20%)" }} />
            )}
            {cardsRemaining > 1 && (
              <div className="absolute top-1 left-1 w-40 h-56 border-2 border-amber-900 opacity-85" style={{ background: "hsl(20 100% 20%)" }} />
            )}
            <div className="relative z-10 w-40 h-56 pixel-border-primary flex flex-col items-center justify-center gap-3 pixel-pulse" style={{ background: "hsl(20 100% 26%)" }}>
              <div className="text-white text-2xl">🃏</div>
              <div className="text-white text-[13px] font-bold text-center leading-relaxed px-2 tracking-widest">
                TAP TO<br />DRAW
              </div>
              <div className="text-white/70 text-[11px]">{cardsRemaining} cards left</div>
            </div>
          </div>

          {currentResult && (
            <div className="text-muted-foreground text-[12px] text-center">
              Last: {getRankDisplay(currentResult.card.rank)}{SUIT_SYMBOLS[currentResult.card.suit]} — {currentResult.exercise.name}
            </div>
          )}
        </div>

        {/* Exercise table */}
        <ExerciseTable />
      </div>
    );
  }

  // ── Playing Screen — CARD REVEALED ────────────────────────────────────────
  if (phase === "playing" && drawState === "revealed" && currentResult) {
    const { exercise, amount, card, isDouble, isPartner, drawerDrawsAgain } = currentResult;
    const showBothPlayers = isPartner || isDouble;

    return (
      <div className="min-h-screen flex flex-col p-4 gap-4 max-w-sm mx-auto">
        <StatusBar cardsRemaining={cardsRemaining} elapsed={elapsed} />

        {/* Big player banner */}
        <PlayerBanner
          drawer={currentDrawer}
          mode={playerMode}
          isPartner={isPartner}
          isRepeat={isDouble}
        />

        {/* Card */}
        <div className="flex justify-center">
          <PlayingCard card={card} size="lg" isFlipping={isFlipping} />
        </div>

        {/* Exercise info — the hero of this screen */}
        <div className="lcd-screen pixel-border p-4 flex flex-col gap-3">
          {isDouble && (
            <div className="text-accent text-[12px] tracking-widest">×2 DOUBLE LAST EXERCISE</div>
          )}
          <div className="text-primary text-[12px] leading-relaxed">{exercise.name}</div>
          <div className="flex flex-col gap-1">
            <div className="text-accent text-4xl font-bold leading-none">
              {formatAmount(amount, exercise.isTimeBased)}
            </div>
            {exercise.hasSuitMultiplier && !isDouble && (
              <div className={`text-[11px] ${SUIT_COLORS[card.suit]} opacity-80`}>
                {exercise.baseUnits} base × {SUIT_MULT[card.suit]} {SUIT_SYMBOLS[card.suit]}
              </div>
            )}
          </div>
          {exercise.notes && (
            <div className="text-muted-foreground text-[13px] leading-relaxed border-t border-border pt-2 mt-1">
              {exercise.notes}
            </div>
          )}
          {drawerDrawsAgain && playerMode === "partner" && (
            <div className={`text-[13px] mt-1 ${PLAYER_STYLES[currentDrawer].label}`}>
              ★ PLAYER {currentDrawer} DRAWS AGAIN
            </div>
          )}
        </div>

        {/* Done button */}
        <Button
          onClick={handleExerciseDone}
          data-testid="btn-exercise-done"
          className="w-full text-[12px] py-5"
        >
          {cardsRemaining === 0 ? "FINISH WORKOUT ▶" : "DONE — NEXT CARD ▶"}
        </Button>
      </div>
    );
  }

  return null;
}

// ─── Exercise Reference Table ─────────────────────────────────────────────────

function ExerciseTable() {
  return (
    <details className="w-full">
      <summary className="text-muted-foreground text-[13px] cursor-pointer select-none py-1 tracking-widest">
        ▼ EXERCISE TABLE
      </summary>
      <div className="lcd-screen pixel-border mt-2 p-2">
        <table className="w-full text-[11px]">
          <thead>
            <tr className="text-muted-foreground border-b border-border">
              <td className="py-1 pr-2">CARD</td>
              <td className="py-1 pr-2">EXERCISE</td>
              <td className="py-1 pr-2">BASE</td>
              <td className="py-1">MULT?</td>
            </tr>
          </thead>
          <tbody className="text-foreground">
            {ALL_RANKS.map((rank) => {
              const ex = EXERCISES[rank];
              return (
                <tr key={rank} className="border-b border-border/30">
                  <td className="py-0.5 pr-2 text-accent">{getRankDisplay(rank)}</td>
                  <td className="py-0.5 pr-2">{ex.name}</td>
                  <td className="py-0.5 pr-2">{ex.isTimeBased ? `${ex.baseUnits}m` : ex.baseUnits}</td>
                  <td className="py-0.5">{ex.hasSuitMultiplier ? "✓" : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}
