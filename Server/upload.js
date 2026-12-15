const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");

const IMAGE_MIMES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"]
]);

const VIDEO_MIMES = new Map([
  ["video/mp4", ".mp4"],
  ["video/webm", ".webm"],
  ["video/quicktime", ".mov"]
]);

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".mp4", ".webm", ".mov"]);
const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB

function createUploadMiddleware(uploadDir) {
  const resolvedDir = path.resolve(uploadDir);
  fs.mkdirSync(resolvedDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, resolvedDir);
    },
    filename: (_req, file, cb) => {
      const extFromMime = IMAGE_MIMES.get(file.mimetype) || VIDEO_MIMES.get(file.mimetype);
      const rawExt = path.extname(file.originalname || "").toLowerCase();
      const safeExt = extFromMime || (ALLOWED_EXTENSIONS.has(rawExt) ? rawExt : ".bin");
      const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${safeExt}`;
      cb(null, uniqueName);
    }
  });

  const fileFilter = (_req, file, cb) => {
    const mime = (file.mimetype || "").toLowerCase();
    const ext = path.extname(file.originalname || "").toLowerCase();
    const isAllowedMime = IMAGE_MIMES.has(mime) || VIDEO_MIMES.has(mime);
    const isAllowedExt = ALLOWED_EXTENSIONS.has(ext);

    if (!isAllowedMime || !isAllowedExt) {
      const err = new Error("Unsupported file type. Allowed formats: JPG, PNG, WEBP, GIF, MP4, WEBM, MOV.");
      err.statusCode = 400;
      return cb(err, false);
    }
    return cb(null, true);
  };

  const uploader = multer({
    storage,
    fileFilter,
    limits: {
      fileSize: MAX_UPLOAD_BYTES,
      files: 1
    }
  });

  function classifyMedia(filename, mimeType) {
    if (VIDEO_MIMES.has((mimeType || "").toLowerCase())) return "video";
    const ext = path.extname(filename || "").toLowerCase();
    if ([".mp4", ".webm", ".mov"].includes(ext)) return "video";
    return "image";
  }

  return {
    uploader,
    resolvedDir,
    classifyMedia,
    maxUploadBytes: MAX_UPLOAD_BYTES
  };
}

module.exports = { createUploadMiddleware };
