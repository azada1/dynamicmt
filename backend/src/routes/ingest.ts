import { Router } from "express";
import { z } from "zod";
import { ingestSeason } from "../services/nflverseIngest";

const router = Router();

const bodySchema = z.object({ season: z.number().int() });

// POST /api/ingest/season { season } — pulls public nflverse weekly stats for a season.
router.post("/season", async (req, res) => {
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  try {
    const result = await ingestSeason(parsed.data.season);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "ingest failed" });
  }
});

export default router;
