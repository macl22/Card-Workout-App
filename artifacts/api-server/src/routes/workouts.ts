import { Router, type IRouter } from "express";
import { db, workoutPlansTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const VALID_RANKS = new Set(['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']);
const VALID_TYPES = new Set(['solo', 'partner']);

function validateExercises(exercises: unknown): string | null {
  if (!Array.isArray(exercises)) return "exercises must be an array";
  if (exercises.length === 0) return "exercises must not be empty";
  if (exercises.length > 13) return "exercises must have at most 13 entries";

  for (let i = 0; i < exercises.length; i++) {
    const ex = exercises[i];
    if (!ex || typeof ex !== 'object') return `exercises[${i}] must be an object`;
    if (typeof ex.rank !== 'string' || !VALID_RANKS.has(ex.rank)) return `exercises[${i}].rank is invalid`;
    if (typeof ex.name !== 'string' || ex.name.trim() === '') return `exercises[${i}].name is required`;
    if (typeof ex.baseUnits !== 'number' && typeof ex.baseUnits !== 'string') return `exercises[${i}].baseUnits must be a number or string`;
    if (typeof ex.hasSuitMultiplier !== 'boolean') return `exercises[${i}].hasSuitMultiplier must be a boolean`;
    if (typeof ex.type !== 'string' || !VALID_TYPES.has(ex.type)) return `exercises[${i}].type must be 'solo' or 'partner'`;
    if (typeof ex.isTimeBased !== 'boolean') return `exercises[${i}].isTimeBased must be a boolean`;
  }
  return null;
}

const router: IRouter = Router();

router.get("/workouts", async (_req, res) => {
  try {
    const plans = await db
      .select({
        id: workoutPlansTable.id,
        name: workoutPlansTable.name,
        createdAt: workoutPlansTable.createdAt,
      })
      .from(workoutPlansTable)
      .orderBy(desc(workoutPlansTable.createdAt));
    res.json(plans);
  } catch (err) {
    console.error("Error listing workouts:", err);
    res.status(500).json({ error: "Failed to list workouts" });
  }
});

router.get("/workouts/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid ID" });
      return;
    }
    const [plan] = await db
      .select()
      .from(workoutPlansTable)
      .where(eq(workoutPlansTable.id, id));
    if (!plan) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(plan);
  } catch (err) {
    console.error("Error fetching workout:", err);
    res.status(500).json({ error: "Failed to fetch workout" });
  }
});

router.post("/workouts", async (req, res) => {
  try {
    const { name, exercises } = req.body;
    if (!name || typeof name !== 'string' || name.trim() === '') {
      res.status(400).json({ error: "name is required and must be a non-empty string" });
      return;
    }
    const validationError = validateExercises(exercises);
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }
    const [plan] = await db
      .insert(workoutPlansTable)
      .values({ name: name.trim(), exercises })
      .returning();
    res.status(201).json(plan);
  } catch (err) {
    console.error("Error saving workout:", err);
    res.status(500).json({ error: "Failed to save workout" });
  }
});

export default router;
