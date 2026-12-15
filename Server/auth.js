const crypto = require("crypto");
const bcrypt = require("bcryptjs");

const COOKIE_NAME = "sf_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function createAuthService(config) {
  const adminUsername = (config.adminUsername || "admin").trim();
  const sessionSecret = config.sessionSecret;

  let passwordHash = (config.adminPasswordHash || "").trim();
  if (!passwordHash && config.adminPasswordPlain) {
    passwordHash = bcrypt.hashSync(String(config.adminPasswordPlain), 12);
  }
  if (!passwordHash) {
    const generated = crypto.randomBytes(12).toString("hex");
    passwordHash = bcrypt.hashSync(generated, 12);
    console.warn("[AUTH WARNING] No ADMIN_PASSWORD_HASH or ADMIN_PASSWORD_PLAIN set in .env.");
  }

  function signToken(payloadObj) {
    const payloadB64 = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
    const sig = crypto.createHmac("sha256", sessionSecret).update(payloadB64).digest("base64url");
    return `${payloadB64}.${sig}`;
  }

  function verifyToken(token) {
    if (!token || typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payloadB64, sig] = parts;
    const expectedSig = crypto.createHmac("sha256", sessionSecret).update(payloadB64).digest("base64url");
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    try {
      const decoded = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
      if (!decoded || typeof decoded !== "object") return null;
      if (typeof decoded.exp !== "number" || Date.now() > decoded.exp) return null;
      if (decoded.user !== adminUsername || decoded.role !== "admin") return null;
      return decoded;
    } catch (_) {
      return null;
    }
  }

  async function authenticatePassword(password) {
    if (typeof password !== "string" || !password) return false;
    return bcrypt.compare(password, passwordHash);
  }

  function issueSessionCookie(res, req) {
    const exp = Date.now() + SESSION_TTL_MS;
    const token = signToken({
      user: adminUsername,
      role: "admin",
      iat: Date.now(),
      exp,
      nonce: crypto.randomBytes(8).toString("hex")
    });

    const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https" || process.env.NODE_ENV === "production";
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: Boolean(isHttps),
      maxAge: SESSION_TTL_MS,
      path: "/"
    });
  }

  function clearSessionCookie(res) {
    res.clearCookie(COOKIE_NAME, {
      httpOnly: true,
      sameSite: "lax",
      path: "/"
    });
  }

  function getSession(req) {
    const cookies = req.cookies || {};
    const token = cookies[COOKIE_NAME];
    return verifyToken(token);
  }

  function requireAdmin(req, res, next) {
    const session = getSession(req);
    if (!session) {
      return res.status(401).json({
        error: "Unauthorized",
        message: "Administrator authentication required."
      });
    }
    req.adminUser = session.user;
    return next();
  }

  return {
    adminUsername,
    authenticatePassword,
    issueSessionCookie,
    clearSessionCookie,
    getSession,
    requireAdmin
  };
}

module.exports = { createAuthService, COOKIE_NAME };
