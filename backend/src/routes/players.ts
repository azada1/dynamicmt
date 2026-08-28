import { Router } from "express";
import { prisma } from "../lib/prisma";
import { PROJECTION_SOURCE } from "../services/projectionEngine";

const router = Router();

// GET /api/players?season=2024&week=1 — player pool with salary + projection for a slate.
router.get("/", async (req, res) => {
  const season = Number(req.query.season);
  const week = Number(req.query.week);
  if (!season || !week) {
    return res.status(400).json({ error: "season and week query params are required" });
  }

  const [salaries, projections] = await Promise.all([
    prisma.salary.findMany({
      where: { season, week, site: "fanduel" },
      include: { player: true },
    }),
    prisma.projection.findMany({
      where: { season, week, source: PROJECTION_SOURCE },
    }),
  ]);

  const projectionByPlayerId = new Map(projections.map((p) => [p.playerId, p]));

  const players = salaries
    .filter((s) => s.player)
    .map((s) => {
      const proj = s.player ? projectionByPlayerId.get(s.player.id) : undefined;
      return {
        playerId: s.player!.id,
        fullName: s.player!.fullName,
        position: s.player!.position,
        team: s.rawTeam,
        opponent: s.opponentAbbr,
        salary: s.salary,
        injuryStatus: s.injuryStatus,
        projectedPoints: proj?.projectedPoints ?? null,
        floor: proj?.floor ?? null,
        ceiling: proj?.ceiling ?? null,
      };
    });

  res.json({ players });
});

export default router;
