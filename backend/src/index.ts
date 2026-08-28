import express from "express";
import cors from "cors";
import playersRouter from "./routes/players";
import projectionsRouter from "./routes/projections";
import salariesRouter from "./routes/salaries";
import lineupsRouter from "./routes/lineups";
import ingestRouter from "./routes/ingest";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/players", playersRouter);
app.use("/api/projections", projectionsRouter);
app.use("/api/salaries", salariesRouter);
app.use("/api/lineups", lineupsRouter);
app.use("/api/ingest", ingestRouter);

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
