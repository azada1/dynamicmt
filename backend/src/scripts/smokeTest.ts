import { prisma } from "../lib/prisma";
import { projectWeek } from "../services/projectionEngine";
import { importFanDuelSalaryCsv } from "../services/salaryImport";
import { getPlayerPool, solveOptimalLineup } from "../services/lineupOptimizer";

const SEASON = 2099;
const WEEK = 1;

async function seed() {
  const teams = ["BUF", "MIA", "NYJ", "NE"];
  for (const abbr of teams) {
    await prisma.team.upsert({ where: { abbreviation: abbr }, update: {}, create: { abbreviation: abbr, name: abbr } });
  }

  const players = [
    { name: "Test QB One", pos: "QB" as const, team: "BUF", base: 22 },
    { name: "Test QB Two", pos: "QB" as const, team: "MIA", base: 18 },
    { name: "Test RB One", pos: "RB" as const, team: "BUF", base: 16 },
    { name: "Test RB Two", pos: "RB" as const, team: "NYJ", base: 14 },
    { name: "Test RB Three", pos: "RB" as const, team: "NE", base: 10 },
    { name: "Test WR One", pos: "WR" as const, team: "MIA", base: 15 },
    { name: "Test WR Two", pos: "WR" as const, team: "BUF", base: 13 },
    { name: "Test WR Three", pos: "WR" as const, team: "NYJ", base: 11 },
    { name: "Test WR Four", pos: "WR" as const, team: "NE", base: 9 },
    { name: "Test TE One", pos: "TE" as const, team: "BUF", base: 10 },
    { name: "Test TE Two", pos: "TE" as const, team: "MIA", base: 7 },
  ];

  for (const p of players) {
    const team = await prisma.team.findUniqueOrThrow({ where: { abbreviation: p.team } });
    const player = await prisma.player.upsert({
      where: { gsisId: `smoke-${p.name}` },
      update: {},
      create: { gsisId: `smoke-${p.name}`, fullName: p.name, position: p.pos, teamId: team.id },
    });
    // 5 weeks of history before the target week, with some variance.
    for (let w = 1; w <= 5; w++) {
      await prisma.playerWeekStat.upsert({
        where: { playerId_season_week: { playerId: player.id, season: SEASON - 1, week: w } },
        update: {},
        create: {
          playerId: player.id,
          season: SEASON - 1,
          week: w,
          teamAbbr: p.team,
          fantasyPointsPPR: p.base + (w % 3) - 1,
        },
      });
    }
  }

  const csv = [
    "Id,Position,First Name,Last Name,Salary,Team,Opponent,Game",
    ...players.map((p, i) => {
      const salary = 3500 + Math.round(p.base * 220);
      return `smoke-${i},${p.pos},Test,${p.name.split(" ").slice(1).join(" ")},${salary},${p.team},OPP,${p.team}@OPP`;
    }),
    "def1,D,Buffalo,Bills,4200,BUF,OPP,BUF@OPP",
    "def2,D,Miami,Dolphins,3800,MIA,OPP,MIA@OPP",
  ].join("\n");

  const importResult = await importFanDuelSalaryCsv(csv, SEASON, WEEK);
  console.log("salary import:", importResult);
}

async function main() {
  await seed();
  const projResult = await projectWeek(SEASON, WEEK);
  console.log("projections:", projResult);

  const pool = await getPlayerPool(SEASON, WEEK);
  console.log("pool size:", pool.length);

  const lineup = solveOptimalLineup(pool);
  console.log("lineup:", JSON.stringify(lineup, null, 2));

  if (lineup.slots.length !== 9) throw new Error(`expected 9 slots, got ${lineup.slots.length}`);
  if (lineup.totalSalary > 60000) throw new Error("salary cap exceeded");

  console.log("SMOKE TEST PASSED");
}

main()
  .catch((err) => {
    console.error("SMOKE TEST FAILED", err);
    process.exit(1);
  })
  .finally(() => process.exit(0));
