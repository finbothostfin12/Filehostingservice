import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import { db, filesTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

const uploadsDir = path.resolve(workspaceRoot, "artifacts/api-server/uploads");

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const storedName = `${uuidv4()}${ext}`;
    cb(null, storedName);
  },
});

const TEN_GB = 10 * 1024 * 1024 * 1024;

const upload = multer({
  storage,
  limits: { fileSize: TEN_GB },
});

function getBaseUrl(req: import("express").Request): string {
  const domains = process.env["REPLIT_DOMAINS"];
  if (domains) {
    const domain = domains.split(",")[0]?.trim();
    if (domain) return `https://${domain}`;
  }
  const proto = req.headers["x-forwarded-proto"] ?? req.protocol;
  const host = req.headers["x-forwarded-host"] ?? req.headers.host ?? "localhost";
  return `${proto}://${host}`;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

async function deleteExpiredFiles(): Promise<void> {
  try {
    const expired = await db
      .select()
      .from(filesTable)
      .where(sql`${filesTable.expiresAt} < NOW()`);

    for (const file of expired) {
      const filePath = path.join(uploadsDir, file.storedName);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      await db.delete(filesTable).where(eq(filesTable.id, file.id));
    }

    if (expired.length > 0) {
      logger.info({ count: expired.length }, "Deleted expired files");
    }
  } catch (err) {
    logger.error({ err }, "Error deleting expired files");
  }
}

// Run cleanup every hour
setInterval(() => { void deleteExpiredFiles(); }, 60 * 60 * 1000);
// Also run on startup
void deleteExpiredFiles();

// GET /api/files/stats  — must be BEFORE /files/:id to avoid param collision
router.get("/files/stats", async (_req, res) => {
  try {
    const result = await db
      .select({
        totalFiles: sql<number>`count(*)::int`,
        totalSizeBytes: sql<number>`coalesce(sum(${filesTable.size}), 0)::bigint`,
      })
      .from(filesTable)
      .where(sql`${filesTable.expiresAt} >= NOW()`)
      .then((rows) => rows[0]);

    const totalFiles = result?.totalFiles ?? 0;
    const totalSizeBytes = Number(result?.totalSizeBytes ?? 0);

    res.json({
      totalFiles,
      totalSizeBytes,
      totalSizeHuman: formatBytes(totalSizeBytes),
    });
  } catch (err) {
    logger.error({ err }, "Failed to get stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/files/upload
router.post("/files/upload", upload.single("file"), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "No file provided" });
    return;
  }

  const id = uuidv4();
  const expiresAt = new Date();
  expiresAt.setMonth(expiresAt.getMonth() + 3);

  try {
    await db.insert(filesTable).values({
      id,
      originalName: req.file.originalname,
      storedName: req.file.filename,
      mimeType: req.file.mimetype,
      size: req.file.size,
      expiresAt,
    });

    const base = getBaseUrl(req);
    const downloadUrl = `${base}/api/files/${id}`;

    const record = await db
      .select()
      .from(filesTable)
      .where(eq(filesTable.id, id))
      .then((rows) => rows[0]);

    res.status(201).json({
      id: record!.id,
      originalName: record!.originalName,
      mimeType: record!.mimeType,
      size: Number(record!.size),
      downloadUrl,
      createdAt: record!.createdAt.toISOString(),
      expiresAt: record!.expiresAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to save file record");
    // Clean up the uploaded file if DB insert failed
    fs.unlinkSync(path.join(uploadsDir, req.file.filename));
    res.status(500).json({ error: "Failed to save file" });
  }
});

// GET /api/files/:id/info
router.get("/files/:id/info", async (req, res) => {
  const { id } = req.params as { id: string };

  try {
    const record = await db
      .select()
      .from(filesTable)
      .where(eq(filesTable.id, id))
      .then((rows) => rows[0]);

    if (!record) {
      res.status(404).json({ error: "File not found" });
      return;
    }

    if (record.expiresAt < new Date()) {
      res.status(404).json({ error: "File has expired" });
      return;
    }

    const base = getBaseUrl(req);
    const downloadUrl = `${base}/api/files/${id}`;

    res.json({
      id: record.id,
      originalName: record.originalName,
      mimeType: record.mimeType,
      size: Number(record.size),
      downloadUrl,
      createdAt: record.createdAt.toISOString(),
      expiresAt: record.expiresAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get file info");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/files/:id  — download the file
router.get("/files/:id", async (req, res) => {
  const { id } = req.params as { id: string };

  try {
    const record = await db
      .select()
      .from(filesTable)
      .where(eq(filesTable.id, id))
      .then((rows) => rows[0]);

    if (!record) {
      res.status(404).json({ error: "File not found" });
      return;
    }

    if (record.expiresAt < new Date()) {
      res.status(404).json({ error: "File has expired" });
      return;
    }

    const filePath = path.join(uploadsDir, record.storedName);

    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: "File not found on disk" });
      return;
    }

    res.setHeader("Content-Type", record.mimeType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${encodeURIComponent(record.originalName)}"`,
    );
    res.setHeader("Content-Length", String(record.size));

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  } catch (err) {
    req.log.error({ err }, "Failed to serve file");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
