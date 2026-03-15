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
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setRemaining((prev) => {
          if (prev <= 1) {
            clearInterval(intervalRef.current!);
            setRunning(false);
            onComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running, onComplete]);

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const progress = totalSeconds > 0 ? ((totalSeconds - remaining) / totalSeconds) * 100 : 100;
  const isDone = remaining === 0;

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="lcd-screen pixel-border w-full max-w-xs py-6 px-4 flex flex-col items-center gap-3"
        data-testid="countdown-timer"
      >
        <div className="text-muted-foreground text-[8px] tracking-widest">TIMER</div>
        <div
          className={`text-4xl font-mono font-bold ${isDone ? "text-accent blink" : "text-primary"}`}
          data-testid="timer-display"
        >
          {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
        </div>
        <div className="w-full h-3 bg-muted border border-border overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-1000"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="flex gap-3">
        {!isDone && (
          <Button
            variant={running ? "secondary" : "default"}
            onClick={() => setRunning((r) => !r)}
            data-testid="btn-timer-toggle"
            className="text-[9px] px-4"
          >
            {running ? "⏸ PAUSE" : "▶ START"}
          </Button>
        )}
        <Button
          variant="outline"
          onClick={() => {
            setRemaining(totalSeconds);
            setRunning(false);
          }}
          data-testid="btn-timer-reset"
          className="text-[9px] px-4"
        >
          ↺ RESET
        </Button>
        {isDone && (
          <Button
            onClick={onComplete}
            data-testid="btn-timer-done"
            className="text-[9px] px-4"
          >
            DONE ▶
          </Button>
        )}
      </div>

      {isDone && (
        <div className="text-accent text-[10px] blink">TIME'S UP!</div>
      )}
    </div>
  );
}

// ─── Playing Card Visual ────────────────────────────────────────────────────

function PlayingCard({
  card,
  isFlipping = false,
}: {
  card: Card | null;
  isFlipping?: boolean;
}) {
  if (!card) {
    return (
      <div
        className="lcd-screen pixel-border w-32 h-44 flex items-center justify-center"
        data-testid="card-placeholder"
      >
        <span className="text-muted-foreground text-[20px]">?</span>
      </div>
    );
  }

  const suitColor = SUIT_COLORS[card.suit];
  const suitSymbol = SUIT_SYMBOLS[card.suit];
  const rankDisplay = getRankDisplay(card.rank);

  return (
    <div
      className={`bg-card pixel-border-primary w-32 h-44 flex flex-col justify-between p-2 select-none ${isFlipping ? "card-flip" : ""}`}
      data-testid="playing-card"
    >
      <div className={`text-lg font-bold leading-none ${suitColor}`}>
        <div>{rankDisplay}</div>
        <div className="text-sm">{suitSymbol}</div>
      </div>
      <div className={`text-3xl text-center ${suitColor}`}>{suitSymbol}</div>
      <div className={`text-lg font-bold leading-none self-end rotate-180 ${suitColor}`}>
        <div>{rankDisplay}</div>
        <div className="text-sm">{suitSymbol}</div>
      </div>
    </div>
  );
}

// ─── Workout Summary ─────────────────────────────────────────────────────────

function WorkoutSummary({ elapsed, onRestart }: { elapsed: number; onRestart: () => void }) {
  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;

  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="text-primary text-[11px] tracking-widest">WORKOUT COMPLETE!</div>
      <div className="lcd-screen pixel-border p-6 flex flex-col items-center gap-4 w-full max-w-xs">
        <div className="text-muted-foreground text-[8px] tracking-widest">TOTAL TIME</div>
        <div className="text-primary text-4xl font-bold">
          {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
        </div>
        <div className="text-accent text-[9px]">ALL 52 CARDS DONE!</div>
      </div>
      <Button
        onClick={onRestart}
        data-testid="btn-restart"
        className="text-[9px] px-6"
      >
        ▶ PLAY AGAIN
      </Button>
    </div>
  );
}

// ─── Main Workout Page ────────────────────────────────────────────────────────

export default function WorkoutPage() {
  const [phase, setPhase] = useState<GamePhase>("setup");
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
      workoutTimerRef.current = setInterval(() => {
        setElapsed((e) => e + 1);
      }, 1000);
    } else {
      if (workoutTimerRef.current) clearInterval(workoutTimerRef.current);
    }
    return () => {
      if (workoutTimerRef.current) clearInterval(workoutTimerRef.current);
    };
  }, [workoutRunning]);

  const startGame = useCallback(() => {
    const newDeck = shuffleDeck(createDeck());
    setDeck(newDeck);
    setCurrentResult(null);
    setLastResult(null);
    setCurrentDrawer("A");
    setElapsed(0);
    setWorkoutRunning(true);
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

    if (exercise.isTimeBased) {
      setWorkoutRunning(false);
      setPhase("timer");
    } else if (!drawerDrawsAgain) {
      setCurrentDrawer((d) => (d === "A" ? "B" : "A"));
    }

    if (restDeck.length === 0 && !exercise.isTimeBased) {
      // Will show done after this draw is processed
    }
  }, [deck, lastResult]);

  const handleTimerComplete = useCallback(() => {
    const drawerDrawsAgain = currentResult?.drawerDrawsAgain ?? false;
    if (!drawerDrawsAgain) {
      setCurrentDrawer((d) => (d === "A" ? "B" : "A"));
    }
    setWorkoutRunning(true);
    if (deck.length === 0) {
      setWorkoutRunning(false);
      setPhase("done");
    } else {
      setPhase("playing");
    }
  }, [currentResult, deck.length]);

  // Check for done condition after drawing non-timer cards
  useEffect(() => {
    if (phase === "playing" && deck.length === 0 && currentResult !== null && !currentResult.exercise.isTimeBased) {
      const timer = setTimeout(() => {
        setWorkoutRunning(false);
        setPhase("done");
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [phase, deck.length, currentResult]);

  const elapsedMinutes = Math.floor(elapsed / 60);
  const elapsedSeconds = elapsed % 60;
  const cardsRemaining = deck.length;

  // ── Setup Screen ─────────────────────────────────────────────────────────
  if (phase === "setup") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 gap-6">
        <div className="text-center flex flex-col gap-2">
          <div className="text-[8px] text-muted-foreground tracking-widest">MARCH FITNESS</div>
          <h1 className="text-primary text-2xl leading-tight tracking-wide">
            CARD<br />WORKOUT
          </h1>
          <div className="text-[8px] text-muted-foreground">52 CARDS · NO JOKERS</div>
        </div>

        <div className="relative h-48 w-32 flex items-center justify-center">
          <div className="absolute top-3 left-3 w-32 h-44 bg-secondary border border-border opacity-40" />
          <div className="absolute top-1.5 left-1.5 w-32 h-44 bg-secondary border border-border opacity-70" />
          <PlayingCard card={null} />
        </div>

        <div className="lcd-screen pixel-border p-4 w-full max-w-xs flex flex-col gap-3">
          <div className="text-[8px] text-muted-foreground tracking-widest text-center">SELECT MODE</div>
          <div className="flex gap-2">
            <button
              onClick={() => setPlayerMode("partner")}
              className={`flex-1 py-2 text-[9px] border-2 transition-colors ${
                playerMode === "partner"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground"
              }`}
              data-testid="btn-mode-partner"
            >
              👥 PARTNER
            </button>
            <button
              onClick={() => setPlayerMode("solo")}
              className={`flex-1 py-2 text-[9px] border-2 transition-colors ${
                playerMode === "solo"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground"
              }`}
              data-testid="btn-mode-solo"
            >
              👤 SOLO
            </button>
          </div>
        </div>

        <Button
          onClick={startGame}
          data-testid="btn-start"
          className="text-[10px] px-8 py-5 pixel-pulse"
        >
          ▶ START GAME
        </Button>

        <div className="lcd-screen pixel-border p-4 w-full max-w-xs">
          <div className="text-primary text-[8px] mb-3 tracking-widest">SUIT MULTIPLIERS</div>
          <div className="text-[7px] space-y-1 leading-relaxed">
            <div><span className="text-red-400">♥ HEARTS</span> = 4×</div>
            <div><span className="text-red-400">♦ DIAMONDS</span> = 3×</div>
            <div>♠ SPADES = 2×</div>
            <div>♣ CLUBS = 1×</div>
            <div className="mt-2 text-[7px] text-muted-foreground pt-2 border-t border-border">
              Sprint, Partner + 2 cards have no suit multiplier
            </div>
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
      <div className="min-h-screen flex flex-col items-center justify-center p-4 gap-5">
        <div className="flex justify-between w-full max-w-xs text-[8px] text-muted-foreground">
          <span data-testid="cards-remaining">CARDS LEFT: {cardsRemaining}</span>
          <span data-testid="workout-elapsed">
            {String(elapsedMinutes).padStart(2, "0")}:{String(elapsedSeconds).padStart(2, "0")}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <PlayingCard card={card} />
          <div className="flex flex-col gap-2">
            {isDouble && <div className="text-accent text-[8px]">🔁 REPEAT!</div>}
            <div className={`text-[8px] ${currentResult.isPartner ? "text-accent" : "text-muted-foreground"}`}>
              {currentResult.isPartner ? "👥 BOTH PLAYERS" : playerMode === "solo" ? "👤 SOLO" : `👤 PLAYER ${currentDrawer}`}
            </div>
          </div>
        </div>

        <div className="lcd-screen pixel-border p-4 w-full max-w-xs text-center">
          <div className="text-primary text-[11px] leading-relaxed mb-1">{exercise.name}</div>
          <div className="text-accent text-2xl font-bold">{amount} MIN</div>
          {exercise.notes && (
            <div className="text-muted-foreground text-[7px] mt-2 leading-relaxed">{exercise.notes}</div>
          )}
        </div>

        <CountdownTimer
          durationMinutes={amount}
          onComplete={handleTimerComplete}
        />
      </div>
    );
  }

  // ── Playing Screen ─────────────────────────────────────────────────────────
  const showDonePrompt = deck.length === 0 && currentResult !== null;

  return (
    <div className="min-h-screen flex flex-col items-center p-4 gap-4 pt-6">
      {/* Status bar */}
      <div className="flex justify-between w-full max-w-xs text-[8px] text-muted-foreground">
        <span data-testid="cards-remaining">CARDS LEFT: {cardsRemaining}</span>
        <span data-testid="workout-elapsed">
          {String(elapsedMinutes).padStart(2, "0")}:{String(elapsedSeconds).padStart(2, "0")}
        </span>
      </div>

      {/* Current drawer */}
      {playerMode === "partner" && (
        <div className="lcd-screen pixel-border px-4 py-2 w-full max-w-xs flex justify-between items-center">
          <div
            className={`text-[9px] px-2 py-1 ${currentDrawer === "A" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            data-testid="player-a-indicator"
          >
            PLAYER A
          </div>
          <div className="text-muted-foreground text-[8px]">DRAWS</div>
          <div
            className={`text-[9px] px-2 py-1 ${currentDrawer === "B" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            data-testid="player-b-indicator"
          >
            PLAYER B
          </div>
        </div>
      )}

      {/* Card draw area */}
      <div className="flex flex-col items-center gap-4 flex-1 justify-center">
        <div className="relative flex items-center justify-center" style={{ width: 128, height: 176 }}>
          {cardsRemaining > 2 && (
            <div className="absolute top-3 left-3 w-32 h-44 bg-secondary border border-border opacity-60" />
          )}
          {cardsRemaining > 1 && (
            <div className="absolute top-1.5 left-1.5 w-32 h-44 bg-secondary border border-border opacity-80" />
          )}
          {cardsRemaining > 0 ? (
            <div
              className="w-32 h-44 bg-card pixel-border-primary flex items-center justify-center cursor-pointer hover-elevate"
              onClick={drawCard}
              data-testid="deck-draw-area"
            >
              <span className="text-primary text-[9px] text-center leading-relaxed px-2">
                TAP TO<br />DRAW
              </span>
            </div>
          ) : (
            <div className="w-32 h-44 bg-muted pixel-border flex items-center justify-center">
              <span className="text-muted-foreground text-[8px] text-center px-2">DECK<br />EMPTY</span>
            </div>
          )}
        </div>

        {cardsRemaining > 0 && (
          <Button
            onClick={drawCard}
            data-testid="btn-draw"
            className="text-[10px] px-8"
          >
            ▶ DRAW CARD
          </Button>
        )}

        {showDonePrompt && (
          <div className="text-accent text-[9px] blink">LAST CARD DONE!</div>
        )}
      </div>

      {/* Last drawn result */}
      {currentResult && (
        <div className="w-full max-w-xs flex flex-col gap-3 pb-4">
          <div className="text-muted-foreground text-[8px] tracking-widest text-center">LAST DRAWN</div>
          <div className="flex gap-3 items-start">
            <PlayingCard card={currentResult.card} isFlipping={isFlipping} />

            <div className="flex flex-col gap-2 flex-1 min-w-0">
              <div className={`text-[8px] ${currentResult.isPartner || currentResult.isDouble ? "text-accent" : "text-muted-foreground"}`}>
                {currentResult.isDouble
                  ? "🔁 BOTH PLAYERS"
                  : currentResult.isPartner
                  ? "👥 BOTH PLAYERS"
                  : playerMode === "solo"
                  ? "👤 SOLO"
                  : `👤 PLAYER ${currentDrawer}`}
              </div>

              <div className="text-primary text-[10px] leading-relaxed">
                {currentResult.exercise.name}
              </div>

              <div className="text-accent text-xl font-bold">
                {formatAmount(currentResult.amount, currentResult.exercise.isTimeBased)}
              </div>

              {currentResult.exercise.hasSuitMultiplier && (
                <div className={`text-[7px] ${SUIT_COLORS[currentResult.card.suit]}`}>
                  {SUIT_SYMBOLS[currentResult.card.suit]} × {SUIT_MULT[currentResult.card.suit]}
                </div>
              )}

              {currentResult.exercise.notes && (
                <div className="text-muted-foreground text-[7px] leading-relaxed">
                  {currentResult.exercise.notes}
                </div>
              )}

              {currentResult.drawerDrawsAgain && playerMode === "partner" && (
                <div className="text-accent text-[7px] mt-1">
                  ★ PLAYER {currentDrawer} DRAWS AGAIN
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Exercise reference table */}
      <details className="w-full max-w-xs">
        <summary className="text-muted-foreground text-[8px] cursor-pointer select-none py-1 tracking-widest">
          ▼ EXERCISE TABLE
        </summary>
        <div className="lcd-screen pixel-border mt-2 p-2">
          <table className="w-full text-[7px]">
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
                    <td className="py-0.5 pr-2">
                      {ex.isTimeBased ? `${ex.baseUnits}m` : ex.baseUnits}
                    </td>
                    <td className="py-0.5">{ex.hasSuitMultiplier ? "✓" : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
