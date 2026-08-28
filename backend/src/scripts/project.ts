import { projectWeek } from "../services/projectionEngine";

async function main() {
  const season = Number(process.argv[2]);
  const week = Number(process.argv[3]);
  if (!season || !week) {
    console.error("Usage: npm run project --workspace backend -- <season> <week>");
    process.exit(1);
  }
  const result = await projectWeek(season, week);
  console.log(`Projected season ${season} week ${week}:`, result);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => process.exit(0));
