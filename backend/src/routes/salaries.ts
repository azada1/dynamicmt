import { Router } from "express";
import multer from "multer";
import { importFanDuelSalaryCsv } from "../services/salaryImport";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// POST /api/salaries/upload (multipart form: file, season, week) — imports a
// FanDuel "export to CSV" players list for a contest/slate.
router.post("/upload", upload.single("file"), async (req, res) => {
  const season = Number(req.body.season);
  const week = Number(req.body.week);
  if (!req.file || !season || !week) {
    return res.status(400).json({ error: "file, season, and week are required" });
  }

  try {
    const csvText = req.file.buffer.toString("utf-8");
    const result = await importFanDuelSalaryCsv(csvText, season, week);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "import failed" });
  }
});

export default router;
