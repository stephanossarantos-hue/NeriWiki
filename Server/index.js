require("dotenv").config();
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const express = require("express");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");

const { PersistentStore } = require("./store");
const { createAuthService } = require("./auth");
const { createUploadMiddleware } = require("./upload");

const PORT = Number(process.env.PORT) || 3000;
const TRUST_PROXY = process.env.TRUST_PROXY === "true";
const DATA_FILE_PATH = process.env.DATA_FILE_PATH || path.join(__dirname, "..", "data", "site-data.json");
const UPLOAD_DIR_PATH = process.env.UPLOAD_DIR_PATH || path.join(__dirname, "..", "uploads");

const sessionSecret =
  (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16)
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString("hex");

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.trim().length < 16) {
  console.warn("[SECURITY WARNING] SESSION_SECRET is missing or short in .env. Using an ephemeral secret for this process.");
}

const app = express();
if (TRUST_PROXY) {
  app.set("trust proxy", 1);
}

const store = new PersistentStore(DATA_FILE_PATH);
const auth = createAuthService({
  adminUsername: process.env.ADMIN_USERNAME,
  adminPasswordHash: process.env.ADMIN_PASSWORD_HASH,
  adminPasswordPlain: process.env.ADMIN_PASSWORD_PLAIN,
  sessionSecret
});
const upload = createUploadMiddleware(UPLOAD_DIR_PATH);

// Security headers with CSP tuned for uploaded media, Google Fonts, and modern UI
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        mediaSrc: ["'self'", "data:", "blob:", "https:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"]
      }
    },
    crossOriginEmbedderPolicy: false
  })
);

app.use(cookieParser());
app.use(express.json({ limit: "4mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

// Rate limiter for login endpoint
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too Many Requests", message: "Too many login attempts. Please try again in 15 minutes." }
});

// Serve uploaded media files with path traversal protection
app.get("/uploads/:filename", (req, res) => {
  const safeName = path.basename(req.params.filename || "");
  if (!safeName || safeName !== req.params.filename) {
    return res.status(400).send("Invalid file path");
  }
  const fullPath = path.join(upload.resolvedDir, safeName);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).send("Media not found");
  }
  return res.sendFile(fullPath);
});

// Static assets under /public
app.use(express.static(path.join(__dirname, "..", "public"), { index: false }));

// --- AUTHENTICATION ROUTES ---
app.post("/api/auth/login", loginLimiter, async (req, res) => {
  try {
    const { password } = req.body || {};
    const ok = await auth.authenticatePassword(password);
    if (!ok) {
      return res.status(401).json({
        error: "Invalid Password",
        message: "Incorrect password."
      });
    }
    auth.issueSessionCookie(res, req);
    return res.json({
      authenticated: true,
      user: auth.adminUsername
    });
  } catch (err) {
    console.error("[Login Error]:", err.message);
    return res.status(500).json({ error: "Server Error", message: "Could not process login." });
  }
});

app.post("/api/auth/logout", (req, res) => {
  auth.clearSessionCookie(res);
  return res.json({ authenticated: false });
});

app.get("/api/auth/status", (req, res) => {
  const session = auth.getSession(req);
  if (!session) {
    return res.json({ authenticated: false, user: null });
  }
  return res.json({ authenticated: true, user: session.user });
});

// --- PUBLIC SITE DATA ROUTE (Unauthenticated visitors see ONLY the published website) ---
app.get("/api/site/public", (req, res) => {
  const state = store.getState();
  const isPublished = Boolean(state.published && state.published.settings && state.published.settings.published);
  return res.json({
    published: isPublished,
    lastPublishedAt: state.lastPublishedAt || null,
    site: isPublished ? state.published : null
  });
});

// --- PROTECTED ADMIN EDITOR & PUBLISHING ROUTES ---
app.get("/api/site/draft", auth.requireAdmin, (req, res) => {
  const state = store.getState();
  return res.json({
    draft: state.draft,
    published: state.published,
    lastPublishedAt: state.lastPublishedAt || null,
    revision: state.revision || 1
  });
});

app.put("/api/site/draft", auth.requireAdmin, (req, res) => {
  try {
    const payload = req.body && req.body.site ? req.body.site : req.body;
    const publishNow = Boolean(req.body && req.body.publish === true);
    const updated = store.saveDraft(payload, publishNow);
    return res.json({
      ok: true,
      published: publishNow,
      draft: updated.draft,
      publishedSite: updated.published,
      lastPublishedAt: updated.lastPublishedAt || null,
      revision: updated.revision
    });
  } catch (err) {
    console.error("[Save Draft Error]:", err.message);
    return res.status(400).json({ error: "Invalid Payload", message: "Could not save website changes." });
  }
});

app.post("/api/site/publish", auth.requireAdmin, (req, res) => {
  try {
    const hasPayload = req.body && (req.body.site || req.body.sections || req.body.settings);
    if (hasPayload) {
      const payload = req.body.site ? req.body.site : req.body;
      const updated = store.saveDraft(payload, true);
      return res.json({
        ok: true,
        published: true,
        draft: updated.draft,
        publishedSite: updated.published,
        lastPublishedAt: updated.lastPublishedAt
      });
    }
    const updated = store.setPublishStatus(true);
    return res.json({
      ok: true,
      published: true,
      draft: updated.draft,
      publishedSite: updated.published,
      lastPublishedAt: updated.lastPublishedAt
    });
  } catch (err) {
    console.error("[Publish Error]:", err.message);
    return res.status(500).json({ error: "Publish Error", message: "Failed to publish website." });
  }
});

app.post("/api/site/unpublish", auth.requireAdmin, (req, res) => {
  try {
    const updated = store.setPublishStatus(false);
    return res.json({
      ok: true,
      published: false,
      draft: updated.draft,
      publishedSite: updated.published
    });
  } catch (err) {
    console.error("[Unpublish Error]:", err.message);
    return res.status(500).json({ error: "Unpublish Error", message: "Failed to update publish status." });
  }
});

// --- PROTECTED MEDIA UPLOAD ROUTE ---
app.post("/api/upload", auth.requireAdmin, (req, res) => {
  upload.uploader.single("file")(req, res, (err) => {
    if (err) {
      const status = err.statusCode || (err.code === "LIMIT_FILE_SIZE" ? 413 : 400);
      return res.status(status).json({
        error: "Upload Rejected",
        message: err.message || "File upload failed."
      });
    }
    if (!req.file) {
      return res.status(400).json({
        error: "No File Provided",
        message: "Please select an image or video file to upload."
      });
    }

    const mediaType = upload.classifyMedia(req.file.filename, req.file.mimetype);
    const url = `/uploads/${req.file.filename}`;
    return res.status(201).json({
      ok: true,
      url,
      mediaType,
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size
    });
  });
});

// --- HTML PAGE ROUTES ---
app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "index.html"));
});

app.get("/builder", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "builder", "index.html"));
});

app.get("/builder/login", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "builder", "index.html"));
});

// Fallback for unknown routes
app.use((_req, res) => {
  res.status(404).sendFile(path.join(__dirname, "..", "public", "index.html"));
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error("[Unhandled Error]:", err.message);
  res.status(500).json({ error: "Internal Server Error", message: "An unexpected error occurred." });
});

app.listen(PORT, () => {
  console.log(`StudioForge Website Builder running on http://localhost:${PORT}`);
  console.log(`Public website: http://localhost:${PORT}/`);
  console.log(`Admin builder:  http://localhost:${PORT}/builder`);
});
