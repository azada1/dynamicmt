-- CreateEnum
CREATE TYPE "Position" AS ENUM ('QB', 'RB', 'WR', 'TE', 'DEF', 'K');

-- CreateTable
CREATE TABLE "Team" (
    "id" SERIAL NOT NULL,
    "abbreviation" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Team_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Player" (
    "id" SERIAL NOT NULL,
    "gsisId" TEXT,
    "fullName" TEXT NOT NULL,
    "position" "Position" NOT NULL,
    "teamId" INTEGER,

    CONSTRAINT "Player_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerWeekStat" (
    "id" SERIAL NOT NULL,
    "playerId" INTEGER NOT NULL,
    "season" INTEGER NOT NULL,
    "week" INTEGER NOT NULL,
    "teamAbbr" TEXT NOT NULL,
    "opponentAbbr" TEXT,
    "passingYards" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "passingTds" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "interceptions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rushingYards" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rushingTds" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "receptions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "receivingYards" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "receivingTds" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "fumblesLost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "fantasyPointsPPR" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "PlayerWeekStat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Salary" (
    "id" SERIAL NOT NULL,
    "playerId" INTEGER,
    "rawName" TEXT NOT NULL,
    "rawTeam" TEXT,
    "season" INTEGER NOT NULL,
    "week" INTEGER NOT NULL,
    "site" TEXT NOT NULL DEFAULT 'fanduel',
    "salary" INTEGER NOT NULL,
    "gameInfo" TEXT,
    "opponentAbbr" TEXT,
    "injuryStatus" TEXT,
    "fdPlayerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Salary_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Projection" (
    "id" SERIAL NOT NULL,
    "playerId" INTEGER NOT NULL,
    "season" INTEGER NOT NULL,
    "week" INTEGER NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'rolling_avg_v1',
    "projectedPoints" DOUBLE PRECISION NOT NULL,
    "floor" DOUBLE PRECISION,
    "ceiling" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Projection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lineup" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "season" INTEGER NOT NULL,
    "week" INTEGER NOT NULL,
    "site" TEXT NOT NULL DEFAULT 'fanduel',
    "totalSalary" INTEGER NOT NULL,
    "totalProjected" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Lineup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LineupSlot" (
    "id" SERIAL NOT NULL,
    "lineupId" INTEGER NOT NULL,
    "slot" TEXT NOT NULL,
    "playerId" INTEGER NOT NULL,
    "salary" INTEGER NOT NULL,
    "projectedPoints" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "LineupSlot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Team_abbreviation_key" ON "Team"("abbreviation");

-- CreateIndex
CREATE UNIQUE INDEX "Player_gsisId_key" ON "Player"("gsisId");

-- CreateIndex
CREATE INDEX "Player_fullName_idx" ON "Player"("fullName");

-- CreateIndex
CREATE INDEX "Player_position_idx" ON "Player"("position");

-- CreateIndex
CREATE INDEX "PlayerWeekStat_season_week_idx" ON "PlayerWeekStat"("season", "week");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerWeekStat_playerId_season_week_key" ON "PlayerWeekStat"("playerId", "season", "week");

-- CreateIndex
CREATE INDEX "Salary_season_week_site_idx" ON "Salary"("season", "week", "site");

-- CreateIndex
CREATE UNIQUE INDEX "Salary_fdPlayerId_season_week_site_key" ON "Salary"("fdPlayerId", "season", "week", "site");

-- CreateIndex
CREATE INDEX "Projection_season_week_idx" ON "Projection"("season", "week");

-- CreateIndex
CREATE UNIQUE INDEX "Projection_playerId_season_week_source_key" ON "Projection"("playerId", "season", "week", "source");

-- CreateIndex
CREATE INDEX "LineupSlot_lineupId_idx" ON "LineupSlot"("lineupId");

-- AddForeignKey
ALTER TABLE "Player" ADD CONSTRAINT "Player_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerWeekStat" ADD CONSTRAINT "PlayerWeekStat_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Salary" ADD CONSTRAINT "Salary_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Projection" ADD CONSTRAINT "Projection_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineupSlot" ADD CONSTRAINT "LineupSlot_lineupId_fkey" FOREIGN KEY ("lineupId") REFERENCES "Lineup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineupSlot" ADD CONSTRAINT "LineupSlot_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
