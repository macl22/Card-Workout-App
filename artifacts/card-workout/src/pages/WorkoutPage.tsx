import { useState, useEffect, useRef, useCallback, Fragment } from "react";
import {
  createDeck,
  shuffleDeck,
  calculateResult,
  getRankDisplay,
  formatAmount,
  SUIT_SYMBOLS,
  SUIT_COLORS,
  DEFAULT_EXERCISES,
  ALL_RANKS,
  exerciseMapToArray,
  arrayToExerciseMap,
  parseWorkoutText,
  type Card,
  type DrawnCardResult,
  type GamePhase,
  type Rank,
  type ExerciseMap,
  type Exercise,
} from "@/lib/gameEngine";
import { Button } from "@/components/ui/button";

const SUIT_MULT: Record<string, number> = { hearts: 4, diamonds: 3, spades: 2, clubs: 1 };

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

type AppScreen = 'choose' | 'browse' | 'paste' | 'edit' | 'setup' | 'playing' | 'timer' | 'done';

interface SavedWorkout {
  id: number;
  name: string;
  createdAt: string;
}

interface SavedWorkoutFull {
  id: number;
  name: string;
  exercises: Array<{ rank: string; name: string; baseUnits: number | string; hasSuitMultiplier: boolean; type: 'solo' | 'partner'; notes?: string; isTimeBased: boolean }>;
  createdAt: string;
}

const API_BASE = '/api';

async function fetchWorkouts(): Promise<SavedWorkout[]> {
  const res = await fetch(`${API_BASE}/workouts`);
  if (!res.ok) return [];
  return res.json();
}

async function fetchWorkout(id: number): Promise<SavedWorkoutFull | null> {
  const res = await fetch(`${API_BASE}/workouts/${id}`);
  if (!res.ok) return null;
  return res.json();
}

async function saveWorkout(name: string, exercises: ExerciseMap): Promise<SavedWorkoutFull | null> {
  const arr = exerciseMapToArray(exercises);
  const res = await fetch(`${API_BASE}/workouts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, exercises: arr }),
  });
  if (!res.ok) return null;
  return res.json();
}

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
      <div className="lcd-screen pixel-border w-full py-8 px-4 flex flex-col items-center gap-4" data-testid="countdown-timer">
        <div className="text-muted-foreground text-[13px] tracking-widest">TIMER</div>
        <div
          className={`text-5xl font-mono font-bold tracking-widest ${isDone ? "text-accent blink" : "text-primary"}`}
          data-testid="timer-display"
        >
          {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
        </div>
        <div className="w-full h-4 bg-muted border border-border overflow-hidden">
          <div className="h-full bg-primary transition-all duration-1000" style={{ width: `${progress}%` }} />
        </div>
        {isDone && <div className="text-accent text-[12px] blink">TIME'S UP!</div>}
      </div>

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

  if (isPartner) {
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

// ─── Exercise Table (read-only reference) ─────────────────────────────────────

function ExerciseTable({ exercises }: { exercises: ExerciseMap }) {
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
              const ex = exercises[rank];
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

// ─── Choose Your Workout Screen ──────────────────────────────────────────────

function ChooseWorkoutScreen({
  onQuickStart,
  onBrowse,
}: {
  onQuickStart: () => void;
  onBrowse: () => void;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 gap-6 max-w-sm mx-auto">
      <div className="text-center flex flex-col gap-2">
        <div className="text-[13px] text-muted-foreground tracking-widest">MARCH FITNESS</div>
        <h1 className="text-primary text-2xl leading-tight tracking-wide">CARD<br/>WORKOUT</h1>
        <div className="text-[13px] text-muted-foreground">52 CARDS · NO JOKERS</div>
      </div>

      <div className="flex flex-col gap-3 w-full">
        <button
          onClick={onQuickStart}
          className="lcd-screen pixel-border p-5 w-full text-left flex flex-col gap-1 hover:border-primary transition-colors cursor-pointer"
          data-testid="btn-quick-start"
        >
          <div className="text-primary text-[14px] font-bold tracking-widest">MARCH FITNESS STANDARD</div>
          <div className="text-muted-foreground text-[12px]">Quick start with the default workout plan</div>
        </button>

        <button
          onClick={onBrowse}
          className="lcd-screen pixel-border p-5 w-full text-left flex flex-col gap-1 hover:border-primary transition-colors cursor-pointer"
          data-testid="btn-browse-create"
        >
          <div className="text-primary text-[14px] font-bold tracking-widest">BROWSE / CREATE</div>
          <div className="text-muted-foreground text-[12px]">Pick a saved workout, paste a new one, or customize</div>
        </button>
      </div>
    </div>
  );
}

// ─── Browse / Create Screen ──────────────────────────────────────────────────

function BrowseScreen({
  onBack,
  onSelectWorkout,
  onPasteNew,
  onEditDefault,
}: {
  onBack: () => void;
  onSelectWorkout: (id: number) => void;
  onPasteNew: () => void;
  onEditDefault: () => void;
}) {
  const [workouts, setWorkouts] = useState<SavedWorkout[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWorkouts().then((w) => {
      setWorkouts(w);
      setLoading(false);
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col p-4 gap-4 max-w-sm mx-auto">
      <button onClick={onBack} className="text-muted-foreground text-[12px] self-start cursor-pointer" data-testid="btn-back-browse">
        ← BACK
      </button>

      <div className="text-primary text-[14px] tracking-widest font-bold">WORKOUT LIBRARY</div>

      <button
        onClick={onPasteNew}
        className="lcd-screen pixel-border p-4 w-full text-left flex flex-col gap-1 hover:border-primary transition-colors cursor-pointer"
        data-testid="btn-paste-new"
      >
        <div className="text-accent text-[13px] font-bold tracking-widest">📋 PASTE NEW WORKOUT</div>
        <div className="text-muted-foreground text-[11px]">Paste a block of text and parse it into a plan</div>
      </button>

      <button
        onClick={onEditDefault}
        className="lcd-screen pixel-border p-4 w-full text-left flex flex-col gap-1 hover:border-primary transition-colors cursor-pointer"
        data-testid="btn-edit-default"
      >
        <div className="text-accent text-[13px] font-bold tracking-widest">✏️ START FROM MARCH FITNESS STANDARD</div>
        <div className="text-muted-foreground text-[11px]">Load the default plan into the editor for tweaking</div>
      </button>

      <div className="text-muted-foreground text-[12px] tracking-widest mt-2">SAVED WORKOUTS</div>

      {loading ? (
        <div className="text-muted-foreground text-[12px] text-center py-4">Loading...</div>
      ) : workouts.length === 0 ? (
        <div className="lcd-screen pixel-border p-4 text-center">
          <div className="text-muted-foreground text-[12px]">No saved workouts yet</div>
          <div className="text-muted-foreground text-[11px] mt-1">Create one above!</div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {workouts.map((w) => (
            <button
              key={w.id}
              onClick={() => onSelectWorkout(w.id)}
              className="lcd-screen pixel-border p-3 w-full text-left hover:border-primary transition-colors cursor-pointer"
              data-testid={`saved-workout-${w.id}`}
            >
              <div className="text-foreground text-[13px] font-bold">{w.name}</div>
              <div className="text-muted-foreground text-[11px]">
                {new Date(w.createdAt).toLocaleDateString()}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Paste & Parse Screen ────────────────────────────────────────────────────

function PasteScreen({
  onBack,
  onConfirm,
}: {
  onBack: () => void;
  onConfirm: (exercises: ExerciseMap) => void;
}) {
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<Array<Exercise & { rank: Rank }> | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [planName, setPlanName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [editingRank, setEditingRank] = useState<Rank | null>(null);

  const handleParse = () => {
    const result = parseWorkoutText(text);
    setParsed(result.exercises);
    setErrors(result.errors);
    setEditingRank(null);
  };

  const updateParsed = (rank: Rank, updates: Partial<Exercise>) => {
    setParsed(prev => prev ? prev.map(e => e.rank === rank ? { ...e, ...updates } : e) : prev);
    setSaved(false);
  };

  const getExerciseMap = (): ExerciseMap => {
    if (!parsed) return DEFAULT_EXERCISES;
    return arrayToExerciseMap(parsed);
  };

  const handleSave = async () => {
    if (!planName.trim()) return;
    setSaving(true);
    await saveWorkout(planName.trim(), getExerciseMap());
    setSaving(false);
    setSaved(true);
  };

  return (
    <div className="min-h-screen flex flex-col p-4 gap-4 max-w-sm mx-auto">
      <button onClick={onBack} className="text-muted-foreground text-[12px] self-start cursor-pointer" data-testid="btn-back-paste">
        ← BACK
      </button>

      <div className="text-primary text-[14px] tracking-widest font-bold">PASTE WORKOUT</div>

      <div className="lcd-screen pixel-border p-3">
        <div className="text-muted-foreground text-[11px] mb-2">
          Format: rank followed by exercise, e.g.<br/>
          <span className="text-foreground">A - Burpees x5</span><br/>
          <span className="text-foreground">K - Sprint! 1 min (doesn't multiply)</span><br/>
          <span className="text-foreground">5 - Wall Sit 1 min (both people do)</span>
        </div>
      </div>

      <textarea
        value={text}
        onChange={(e) => { setText(e.target.value); setParsed(null); setErrors([]); setSaved(false); }}
        placeholder="Paste your workout plan here..."
        className="w-full h-48 p-3 bg-background border-2 border-border text-foreground text-[13px] resize-none focus:border-primary outline-none"
        data-testid="paste-textarea"
      />

      <Button onClick={handleParse} disabled={!text.trim()} className="w-full text-[12px]" data-testid="btn-parse">
        PARSE WORKOUT
      </Button>

      {parsed && (
        <>
          <div className="lcd-screen pixel-border p-2">
            <div className="text-primary text-[12px] tracking-widest mb-2">PARSED EXERCISES ({parsed.length}/13)</div>
            <div className="text-muted-foreground text-[10px] mb-2">TAP ROW TO EDIT</div>
            <table className="w-full text-[11px]">
              <thead>
                <tr className="text-muted-foreground border-b border-border">
                  <td className="py-1 pr-2">CARD</td>
                  <td className="py-1 pr-2">EXERCISE</td>
                  <td className="py-1 pr-2">BASE</td>
                  <td className="py-1">TYPE</td>
                </tr>
              </thead>
              <tbody>
                {parsed.map((ex) => (
                  <Fragment key={ex.rank}>
                    <tr
                      className={`border-b border-border/30 cursor-pointer ${editingRank === ex.rank ? 'bg-primary/10' : ''}`}
                      onClick={() => setEditingRank(editingRank === ex.rank ? null : ex.rank)}
                    >
                      <td className="py-1 pr-2 text-accent">{getRankDisplay(ex.rank)}</td>
                      <td className="py-1 pr-2 text-foreground truncate max-w-[90px]">{ex.name}</td>
                      <td className="py-1 pr-2 text-foreground">{ex.isTimeBased ? `${ex.baseUnits}m` : ex.baseUnits}</td>
                      <td className="py-1 text-foreground">{ex.type === 'partner' ? '👥' : '👤'}</td>
                    </tr>
                    {editingRank === ex.rank && (
                      <tr className="border-b border-primary/30 bg-primary/5">
                        <td colSpan={4} className="py-2 px-1">
                          <div className="flex flex-col gap-2">
                            <input
                              type="text"
                              value={ex.name}
                              onChange={(e) => updateParsed(ex.rank, { name: e.target.value })}
                              onClick={(e) => e.stopPropagation()}
                              className="w-full p-1.5 bg-background border border-primary text-foreground text-[11px] outline-none"
                              placeholder="Exercise name"
                            />
                            <div className="flex gap-2 items-center">
                              <input
                                type="number"
                                value={Number(ex.baseUnits)}
                                min={0}
                                onChange={(e) => updateParsed(ex.rank, { baseUnits: parseFloat(e.target.value) || 0 })}
                                onClick={(e) => e.stopPropagation()}
                                className="w-16 p-1.5 bg-background border border-primary text-foreground text-[11px] outline-none"
                              />
                              <button
                                onClick={(e) => { e.stopPropagation(); updateParsed(ex.rank, { isTimeBased: !ex.isTimeBased }); }}
                                className="px-2 py-1 border border-border text-[10px] text-muted-foreground"
                              >
                                {ex.isTimeBased ? 'MIN' : 'REPS'}
                              </button>
                              <button
                                onClick={(e) => { e.stopPropagation(); updateParsed(ex.rank, { type: ex.type === 'partner' ? 'solo' : 'partner' }); }}
                                className="px-2 py-1 border border-border text-[10px] text-muted-foreground"
                              >
                                {ex.type === 'partner' ? '👥 BOTH' : '👤 SOLO'}
                              </button>
                              <button
                                onClick={(e) => { e.stopPropagation(); updateParsed(ex.rank, { hasSuitMultiplier: !ex.hasSuitMultiplier }); }}
                                className={`px-2 py-1 border text-[10px] ${ex.hasSuitMultiplier ? 'border-primary text-primary' : 'border-border text-muted-foreground'}`}
                              >
                                ×SUIT
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>

          {errors.length > 0 && (
            <div className="lcd-screen pixel-border p-2 border-red-400">
              <div className="text-red-400 text-[12px] tracking-widest mb-1">WARNINGS</div>
              {errors.map((err, i) => (
                <div key={i} className="text-red-400 text-[11px]">{err}</div>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <input
              type="text"
              value={planName}
              onChange={(e) => { setPlanName(e.target.value); setSaved(false); }}
              placeholder="Name this workout (optional)"
              className="w-full p-3 bg-background border-2 border-border text-foreground text-[13px] focus:border-primary outline-none"
              data-testid="plan-name-input"
            />
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleSave}
                disabled={!planName.trim() || saving || saved}
                className="flex-1 text-[12px]"
                data-testid="btn-save-plan"
              >
                {saved ? '✓ SAVED' : saving ? 'SAVING...' : 'SAVE TO LIBRARY'}
              </Button>
              <Button
                onClick={() => onConfirm(getExerciseMap())}
                className="flex-1 text-[12px]"
                data-testid="btn-confirm-paste"
              >
                CONFIRM ▶
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ─── Edit Exercise Screen ────────────────────────────────────────────────────

function EditScreen({
  initialExercises,
  initialName,
  onBack,
  onConfirm,
}: {
  initialExercises: ExerciseMap;
  initialName: string;
  onBack: () => void;
  onConfirm: (exercises: ExerciseMap) => void;
}) {
  const [exercises, setExercises] = useState<ExerciseMap>({ ...initialExercises });
  const [planName, setPlanName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const updateExercise = (rank: Rank, field: string, value: string | number | boolean) => {
    setExercises((prev) => ({
      ...prev,
      [rank]: { ...prev[rank], [field]: value },
    }));
    setSaved(false);
  };

  const handleSave = async () => {
    if (!planName.trim()) return;
    setSaving(true);
    await saveWorkout(planName.trim(), exercises);
    setSaving(false);
    setSaved(true);
  };

  return (
    <div className="min-h-screen flex flex-col p-4 gap-4 max-w-sm mx-auto">
      <button onClick={onBack} className="text-muted-foreground text-[12px] self-start cursor-pointer" data-testid="btn-back-edit">
        ← BACK
      </button>

      <div className="text-primary text-[14px] tracking-widest font-bold">EDIT WORKOUT</div>

      <input
        type="text"
        value={planName}
        onChange={(e) => { setPlanName(e.target.value); setSaved(false); }}
        placeholder="Workout name"
        className="w-full p-3 bg-background border-2 border-border text-foreground text-[13px] focus:border-primary outline-none"
        data-testid="edit-plan-name"
      />

      <div className="lcd-screen pixel-border p-2 flex flex-col gap-1">
        {ALL_RANKS.map((rank) => {
          const ex = exercises[rank];
          const isRepeat = rank === '2';
          return (
            <div key={rank} className="flex items-center gap-2 border-b border-border/30 py-1.5">
              <div className="text-accent text-[13px] font-bold w-8 shrink-0">{getRankDisplay(rank)}</div>
              {isRepeat ? (
                <div className="text-muted-foreground text-[12px] flex-1">Repeat! (fixed)</div>
              ) : (
                <>
                  <input
                    type="text"
                    value={ex.name}
                    onChange={(e) => updateExercise(rank, 'name', e.target.value)}
                    className="flex-1 bg-transparent border-b border-border/50 text-foreground text-[12px] py-0.5 px-1 focus:border-primary outline-none min-w-0"
                    data-testid={`edit-name-${rank}`}
                  />
                  <input
                    type="number"
                    value={typeof ex.baseUnits === 'number' ? ex.baseUnits : parseFloat(String(ex.baseUnits)) || 0}
                    onChange={(e) => updateExercise(rank, 'baseUnits', parseFloat(e.target.value) || 0)}
                    className="w-12 bg-transparent border-b border-border/50 text-foreground text-[12px] py-0.5 px-1 focus:border-primary outline-none text-center"
                    data-testid={`edit-base-${rank}`}
                  />
                  <button
                    onClick={() => updateExercise(rank, 'isTimeBased', !ex.isTimeBased)}
                    className={`text-[10px] px-1.5 py-0.5 border cursor-pointer ${ex.isTimeBased ? 'border-primary text-primary' : 'border-border text-muted-foreground'}`}
                    data-testid={`edit-time-${rank}`}
                  >
                    {ex.isTimeBased ? 'MIN' : 'REP'}
                  </button>
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex gap-2">
        <Button
          variant="outline"
          onClick={handleSave}
          disabled={!planName.trim() || saving || saved}
          className="flex-1 text-[12px]"
          data-testid="btn-save-edit"
        >
          {saved ? '✓ SAVED' : saving ? 'SAVING...' : 'SAVE'}
        </Button>
        <Button
          onClick={() => onConfirm(exercises)}
          className="flex-1 text-[12px]"
          data-testid="btn-confirm-edit"
        >
          CONFIRM ▶
        </Button>
      </div>
    </div>
  );
}

// ─── Main Workout Page ────────────────────────────────────────────────────────

export default function WorkoutPage() {
  const [screen, setScreen] = useState<AppScreen>('choose');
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
  const [activeExercises, setActiveExercises] = useState<ExerciseMap>(DEFAULT_EXERCISES);
  const [editExercises, setEditExercises] = useState<ExerciseMap>(DEFAULT_EXERCISES);
  const [editName, setEditName] = useState('');

  useEffect(() => {
    if (workoutRunning) {
      workoutTimerRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    } else {
      if (workoutTimerRef.current) clearInterval(workoutTimerRef.current);
    }
    return () => { if (workoutTimerRef.current) clearInterval(workoutTimerRef.current); };
  }, [workoutRunning]);

  const startGame = useCallback((exercises: ExerciseMap) => {
    setActiveExercises(exercises);
    const newDeck = shuffleDeck(createDeck());
    setDeck(newDeck);
    setCurrentResult(null);
    setLastResult(null);
    setCurrentDrawer("A");
    setElapsed(0);
    setWorkoutRunning(true);
    setDrawState("waiting");
    setScreen("playing");
  }, []);

  const drawCard = useCallback(() => {
    if (deck.length === 0) return;

    setIsFlipping(true);
    setTimeout(() => setIsFlipping(false), 400);

    const [topCard, ...restDeck] = deck;
    setDeck(restDeck);

    const { exercise, amount, isDouble } = calculateResult(topCard, lastResult, activeExercises);
    const isPartner = exercise.type === "partner";
    const isRepeatCard = topCard.rank === "2";

    const drawerDrawsAgain = isPartner; // "2" card never draws again; only partner cards do

    const result: DrawnCardResult = {
      card: topCard,
      exercise,
      amount,
      isPartner: isRepeatCard ? false : isPartner, // "2" card is always solo drawer
      isDouble: isRepeatCard,
      drawerDrawsAgain,
      description: "",
    };

    setCurrentResult(result);
    setLastResult(result);
    setDrawState("revealed");

    if (exercise.isTimeBased) {
      setWorkoutRunning(false);
      setScreen("timer");
    }
  }, [deck, lastResult, activeExercises]);

  const handleExerciseDone = useCallback(() => {
    if (!currentResult?.drawerDrawsAgain) {
      setCurrentDrawer((d) => (d === "A" ? "B" : "A"));
    }
    if (deck.length === 0) {
      setWorkoutRunning(false);
      setScreen("done");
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
      setScreen("done");
    } else {
      setDrawState("waiting");
      setScreen("playing");
    }
  }, [currentResult, deck.length]);

  const handleQuickStart = () => {
    setActiveExercises(DEFAULT_EXERCISES);
    setScreen("setup");
  };

  const handleBrowse = () => {
    setScreen("browse");
  };

  const handleSelectWorkout = async (id: number) => {
    const plan = await fetchWorkout(id);
    if (plan) {
      const map = arrayToExerciseMap(plan.exercises);
      setEditExercises(map);
      setEditName(plan.name);
      setScreen("edit");
    }
  };

  const handlePasteNew = () => {
    setScreen("paste");
  };

  const handleEditDefault = () => {
    setEditExercises({ ...DEFAULT_EXERCISES });
    setEditName('March Fitness Standard');
    setScreen("edit");
  };

  const handlePasteConfirm = (exercises: ExerciseMap) => {
    setActiveExercises(exercises);
    setScreen("setup");
  };

  const handleEditConfirm = (exercises: ExerciseMap) => {
    setActiveExercises(exercises);
    setScreen("setup");
  };

  const cardsRemaining = deck.length;

  // ── Choose Your Workout ─────────────────────────────────────────────────
  if (screen === 'choose') {
    return (
      <ChooseWorkoutScreen
        onQuickStart={handleQuickStart}
        onBrowse={handleBrowse}
      />
    );
  }

  // ── Browse / Create ─────────────────────────────────────────────────────
  if (screen === 'browse') {
    return (
      <BrowseScreen
        onBack={() => setScreen('choose')}
        onSelectWorkout={handleSelectWorkout}
        onPasteNew={handlePasteNew}
        onEditDefault={handleEditDefault}
      />
    );
  }

  // ── Paste & Parse ───────────────────────────────────────────────────────
  if (screen === 'paste') {
    return (
      <PasteScreen
        onBack={() => setScreen('browse')}
        onConfirm={handlePasteConfirm}
      />
    );
  }

  // ── Edit ────────────────────────────────────────────────────────────────
  if (screen === 'edit') {
    return (
      <EditScreen
        initialExercises={editExercises}
        initialName={editName}
        onBack={() => setScreen('browse')}
        onConfirm={handleEditConfirm}
      />
    );
  }

  // ── Setup Screen ─────────────────────────────────────────────────────────
  if (screen === "setup") {
    const exampleCard: Card = { rank: "8", suit: "spades" };
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 gap-5 max-w-sm mx-auto">
        <div className="text-center flex flex-col gap-2">
          <div className="text-[13px] text-muted-foreground tracking-widest">MARCH FITNESS</div>
          <h1 className="text-primary text-2xl leading-tight tracking-wide">CARD<br/>WORKOUT</h1>
          <div className="text-[13px] text-muted-foreground">52 CARDS · NO JOKERS</div>
        </div>

        <div className="lcd-screen pixel-border p-3 w-full flex flex-col gap-3">
          <div className="text-[13px] text-muted-foreground tracking-widest text-center">EXAMPLE</div>
          <div className="flex items-center gap-3">
            <PlayingCard card={exampleCard} size="sm" />
            <div className="flex flex-col gap-1 flex-1">
              <div className="text-muted-foreground text-[12px]">PLAYER A DRAWS 8♠</div>
              <div className="text-primary text-[12px]">{activeExercises['8'].name}</div>
              <div className="text-accent text-base font-bold">
                {(activeExercises['8'].baseUnits as number) * 2} {activeExercises['8'].isTimeBased ? 'MIN' : 'REPS'}
              </div>
              <div className="text-muted-foreground text-[12px]">{activeExercises['8'].baseUnits} × 2 ♠ spade</div>
            </div>
          </div>
        </div>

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

        <Button onClick={() => startGame(activeExercises)} data-testid="btn-start" className="text-[12px] px-8 py-5 w-full pixel-pulse">
          ▶ START GAME
        </Button>

        <button
          onClick={() => setScreen('choose')}
          className="text-muted-foreground text-[12px] cursor-pointer"
          data-testid="btn-change-workout"
        >
          ← CHANGE WORKOUT
        </button>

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
  if (screen === "done") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <WorkoutSummary elapsed={elapsed} onRestart={() => setScreen("choose")} />
      </div>
    );
  }

  // ── Timer Screen ──────────────────────────────────────────────────────────
  if (screen === "timer" && currentResult) {
    const { exercise, amount, card, isDouble } = currentResult;
    return (
      <div className="min-h-screen flex flex-col p-4 gap-4 max-w-sm mx-auto">
        <StatusBar cardsRemaining={cardsRemaining} elapsed={elapsed} />

        <PlayerBanner
          drawer={currentDrawer}
          mode={playerMode}
          isPartner={currentResult.isPartner}
          isRepeat={isDouble}
        />

        <div className="flex gap-4 items-start">
          <PlayingCard card={card} size="md" />
          <div className="flex flex-col gap-2 flex-1">
            {isDouble && <div className="text-accent text-[13px]">×2 DOUBLE!</div>}
            <div className="text-primary text-[15px] leading-relaxed">{exercise.name}</div>
            <div className="text-accent text-2xl font-bold">{amount} MIN</div>
            {exercise.notes && (
              <div className="text-muted-foreground text-[12px] leading-relaxed">{exercise.notes}</div>
            )}
          </div>
        </div>

        <CountdownTimer durationMinutes={amount} onComplete={handleTimerComplete} />
      </div>
    );
  }

  // ── Playing Screen — WAITING to draw ──────────────────────────────────────
  if (screen === "playing" && drawState === "waiting") {
    return (
      <div className="min-h-screen flex flex-col p-4 gap-4 max-w-sm mx-auto">
        <StatusBar cardsRemaining={cardsRemaining} elapsed={elapsed} />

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

        <ExerciseTable exercises={activeExercises} />
      </div>
    );
  }

  // ── Playing Screen — CARD REVEALED ────────────────────────────────────────
  if (screen === "playing" && drawState === "revealed" && currentResult) {
    const { exercise, amount, card, isDouble, isPartner, drawerDrawsAgain } = currentResult;

    return (
      <div className="min-h-screen flex flex-col p-4 gap-4 max-w-sm mx-auto">
        <StatusBar cardsRemaining={cardsRemaining} elapsed={elapsed} />

        <PlayerBanner
          drawer={currentDrawer}
          mode={playerMode}
          isPartner={isPartner}
          isRepeat={isDouble}
        />

        <div className="flex justify-center">
          <PlayingCard card={card} size="lg" isFlipping={isFlipping} />
        </div>

        <div className="lcd-screen pixel-border p-4 flex flex-col gap-3">
          {isDouble && (
            <div className="text-accent text-[12px] tracking-widest">×2 DOUBLE LAST EXERCISE</div>
          )}
          <div className="text-primary text-[15px] leading-relaxed">{exercise.name}</div>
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
