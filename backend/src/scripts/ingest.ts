import { ingestSeason } from "../services/nflverseIngest";

async function main() {
  const season = Number(process.argv[2]);
  if (!season) {
    console.error("Usage: npm run ingest --workspace backend -- <season>");
    process.exit(1);
  }
  const result = await ingestSeason(season);
  console.log(`Ingested season ${season}:`, result);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => process.exit(0));
