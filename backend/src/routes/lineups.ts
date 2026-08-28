import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { getPlayerPool, solveOptimalLineup } from "../services/lineupOptimizer";

const router = Router();

const generateSchema = z.object({
  season: z.number().int(),
  week: z.number().int(),
  lockedPlayerIds: z.array(z.number().int()).optional(),
  excludedPlayerIds: z.array(z.number().int()).optional(),
  salaryCap: z.number().int().optional(),
});

// POST /api/lineups/generate — solves for the optimal lineup, does not persist it.
router.post("/generate", async (req, res) => {
  const parsed = generateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { season, week, lockedPlayerIds, excludedPlayerIds, salaryCap } = parsed.data;

  try {
    const pool = await getPlayerPool(season, week);
    const lineup = solveOptimalLineup(pool, { lockedPlayerIds, excludedPlayerIds, salaryCap });
    res.json(lineup);
  } catch (err) {
    res.status(422).json({ error: err instanceof Error ? err.message : "optimization failed" });
  }
});

const saveSchema = z.object({
  name: z.string().min(1),
  season: z.number().int(),
  week: z.number().int(),
  slots: z.array(
    z.object({
      slot: z.string(),
      playerId: z.number().int(),
      salary: z.number().int(),
      projectedPoints: z.number(),
    }),
  ),
});

// POST /api/lineups — saves a lineup (typically one just returned by /generate).
router.post("/", async (req, res) => {
  const parsed = saveSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { name, season, week, slots } = parsed.data;
  const totalSalary = slots.reduce((s, x) => s + x.salary, 0);
  const totalProjected = Math.round(slots.reduce((s, x) => s + x.projectedPoints, 0) * 100) / 100;

  const lineup = await prisma.lineup.create({
    data: {
      name,
      season,
      week,
      totalSalary,
      totalProjected,
      slots: { create: slots },
    },
    include: { slots: { include: { player: true } } },
  });

  res.status(201).json(lineup);
});

// GET /api/lineups?season=2024&week=1 — list saved lineups.
router.get("/", async (req, res) => {
  const season = req.query.season ? Number(req.query.season) : undefined;
  const week = req.query.week ? Number(req.query.week) : undefined;

  const lineups = await prisma.lineup.findMany({
    where: { season, week },
    include: { slots: { include: { player: true } } },
    orderBy: { createdAt: "desc" },
  });
  res.json({ lineups });
});

// DELETE /api/lineups/:id
router.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);
  await prisma.lineup.delete({ where: { id } });
  res.status(204).end();
});

export default router;
