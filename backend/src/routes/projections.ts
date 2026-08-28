import { Router } from "express";
import { z } from "zod";
import { projectWeek } from "../services/projectionEngine";

const router = Router();

const bodySchema = z.object({
  season: z.number().int(),
  week: z.number().int().min(1).max(22),
});

// POST /api/projections/compute { season, week } — (re)computes projections for a slate.
router.post("/compute", async (req, res) => {
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { season, week } = parsed.data;
  const result = await projectWeek(season, week);
  res.json(result);
});

export default router;
