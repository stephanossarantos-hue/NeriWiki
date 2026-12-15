const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function createDefaultSiteModel() {
  const now = new Date().toISOString();
  const initialElements = [
    {
      id: "el-hero-title",
      sectionId: "sec-hero",
      type: "text",
      text: "Craft a Website That Feels Effortless",
      tag: "h1",
      style: {
        fontSize: 44,
        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
        color: "#ffffff",
        textAlign: "left",
        fontWeight: "700",
        fontStyle: "normal",
        backgroundColor: "transparent",
        padding: 8,
        zIndex: 3
      },
      desktop: { x: 48, y: 56, width: 640, height: 112 },
      mobile: { x: 16, y: 36, width: 328, height: 96 }
    },
    {
      id: "el-hero-sub",
      sectionId: "sec-hero",
      type: "text",
      text: "Design desktop and mobile layouts independently, tune element CORNERS from 0px to 48px, upload images and videos, and publish live to everyone with one click.",
      tag: "p",
      style: {
        fontSize: 18,
        fontFamily: "'Inter', sans-serif",
        color: "rgba(255,255,255,0.92)",
        textAlign: "left",
        fontWeight: "400",
        fontStyle: "normal",
        backgroundColor: "transparent",
        padding: 8,
        zIndex: 3
      },
      desktop: { x: 48, y: 180, width: 580, height: 84 },
      mobile: { x: 16, y: 144, width: 328, height: 104 }
    },
    {
      id: "el-hero-badge",
      sectionId: "sec-hero",
      type: "button",
      text: "Explore Live Features",
      href: "#sec-features",
      style: {
        fontSize: 15,
        fontFamily: "'Inter', sans-serif",
        color: "#0f172a",
        textAlign: "center",
        fontWeight: "600",
        fontStyle: "normal",
        backgroundColor: "#ffffff",
        padding: 12,
        zIndex: 4
      },
      desktop: { x: 48, y: 282, width: 210, height: 48 },
      mobile: { x: 16, y: 264, width: 210, height: 48 }
    },
    {
      id: "el-feat-heading",
      sectionId: "sec-features",
      type: "text",
      text: "Built for Real Publishing",
      tag: "h2",
      style: {
        fontSize: 32,
        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
        color: "#0f172a",
        textAlign: "left",
        fontWeight: "700",
        fontStyle: "normal",
        backgroundColor: "transparent",
        padding: 6,
        zIndex: 2
      },
      desktop: { x: 48, y: 32, width: 520, height: 52 },
      mobile: { x: 16, y: 24, width: 328, height: 48 }
    },
    {
      id: "el-feat-card1",
      sectionId: "sec-features",
      type: "card",
      text: "Desktop & Mobile Modes\nEdit desktop and mobile canvases independently so desktop changes never break your mobile view.",
      style: {
        fontSize: 15,
        fontFamily: "'Inter', sans-serif",
        color: "#1e293b",
        textAlign: "left",
        fontWeight: "500",
        fontStyle: "normal",
        backgroundColor: "#ffffff",
        padding: 20,
        zIndex: 2
      },
      desktop: { x: 48, y: 104, width: 380, height: 170 },
      mobile: { x: 16, y: 88, width: 328, height: 154 }
    },
    {
      id: "el-feat-card2",
      sectionId: "sec-features",
      type: "card",
      text: "Global CORNERS Slider\nAdjust corner radius from 0px square to 48px extra rounded across images, videos, cards, and sections.",
      style: {
        fontSize: 15,
        fontFamily: "'Inter', sans-serif",
        color: "#1e293b",
        textAlign: "left",
        fontWeight: "500",
        fontStyle: "normal",
        backgroundColor: "#ffffff",
        padding: 20,
        zIndex: 2
      },
      desktop: { x: 452, y: 104, width: 380, height: 170 },
      mobile: { x: 16, y: 258, width: 328, height: 154 }
    },
    {
      id: "el-media-title",
      sectionId: "sec-media",
      type: "text",
      text: "Rich Media & Video Showcase",
      tag: "h2",
      style: {
        fontSize: 30,
        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
        color: "#0f172a",
        textAlign: "left",
        fontWeight: "700",
        fontStyle: "normal",
        backgroundColor: "transparent",
        padding: 6,
        zIndex: 2
      },
      desktop: { x: 48, y: 28, width: 540, height: 48 },
      mobile: { x: 16, y: 20, width: 328, height: 44 }
    },
    {
      id: "el-media-image",
      sectionId: "sec-media",
      type: "image",
      src: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1000&q=80",
      alt: "Workspace with laptop and design tools",
      crop: { scale: 1, offsetX: 0, offsetY: 0 },
      style: {
        backgroundColor: "#e2e8f0",
        zIndex: 2
      },
      desktop: { x: 48, y: 92, width: 410, height: 260 },
      mobile: { x: 16, y: 78, width: 328, height: 210 }
    },
    {
      id: "el-media-video",
      sectionId: "sec-media",
      type: "video",
      videoType: "url",
      src: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
      poster: "",
      style: {
        backgroundColor: "#0f172a",
        zIndex: 2
      },
      desktop: { x: 482, y: 92, width: 410, height: 260 },
      mobile: { x: 16, y: 304, width: 328, height: 200 }
    }
  ];

  const initialSections = [
    {
      id: "sec-hero",
      name: "Hero Banner",
      backgroundColor: "#1e3a8a",
      backgroundImage: "",
      desktopHeight: 380,
      mobileHeight: 350,
      paddingTop: 16,
      paddingBottom: 24,
      order: 0
    },
    {
      id: "sec-features",
      name: "Core Capabilities",
      backgroundColor: "#f8fafc",
      backgroundImage: "",
      desktopHeight: 320,
      mobileHeight: 450,
      paddingTop: 16,
      paddingBottom: 24,
      order: 1
    },
    {
      id: "sec-media",
      name: "Media & Video",
      backgroundColor: "#eef2ff",
      backgroundImage: "",
      desktopHeight: 390,
      mobileHeight: 540,
      paddingTop: 16,
      paddingBottom: 24,
      order: 2
    }
  ];

  const basePayload = {
    settings: {
      siteTitle: "StudioForge — My Public Website",
      siteTagline: "Designed visually, published for everyone.",
      published: true,
      corners: 18,
      pageBackgroundColor: "#ffffff",
      primaryColor: "#2563eb",
      accentColor: "#0ea5e9",
      defaultFontFamily: "'Inter', sans-serif",
      defaultTextColor: "#0f172a",
      desktopCanvasWidth: 960,
      mobileCanvasWidth: 360,
      sectionGap: 20,
      footerText: "© 2026 My Website. All rights reserved."
    },
    sections: initialSections,
    elements: initialElements,
    updatedAt: now
  };

  return {
    draft: JSON.parse(JSON.stringify(basePayload)),
    published: JSON.parse(JSON.stringify(basePayload)),
    lastPublishedAt: now,
    revision: 1
  };
}

class PersistentStore {
  constructor(filePath) {
    this.filePath = path.resolve(filePath);
    this.dirPath = path.dirname(this.filePath);
    fs.mkdirSync(this.dirPath, { recursive: true });
    this.state = this.loadOrInit();
  }

  loadOrInit() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, "utf8");
        const parsed = JSON.parse(raw);
        if (parsed && parsed.draft && parsed.published && parsed.settings) {
          return parsed;
        }
      }
    } catch (err) {
      console.error("[Store] Failed to parse existing site-data.json, initializing fresh state:", err.message);
    }
    const fresh = createDefaultSiteModel();
    this.writeSync(fresh);
    return fresh;
  }

  writeSync(nextState) {
    const tmpFile = `${this.filePath}.${process.pid}.${crypto.randomBytes(6).toString("hex")}.tmp`;
    const serialized = JSON.stringify(nextState, null, 2);
    fs.writeFileSync(tmpFile, serialized, "utf8");
    fs.renameSync(tmpFile, this.filePath);
  }

  getState() {
    return this.state;
  }

  saveDraft(draftInput, publishNow = false) {
    const cleanDraft = this.sanitizePayload(draftInput, this.state.draft);
    cleanDraft.updatedAt = new Date().toISOString();
    this.state.draft = cleanDraft;
    this.state.revision = (this.state.revision || 0) + 1;

    if (publishNow) {
      cleanDraft.settings.published = true;
      this.state.published = JSON.parse(JSON.stringify(cleanDraft));
      this.state.lastPublishedAt = new Date().toISOString();
    }

    this.writeSync(this.state);
    return this.state;
  }

  setPublishStatus(publishedFlag) {
    const isPub = Boolean(publishedFlag);
    this.state.draft.settings.published = isPub;
    if (isPub) {
      this.state.published = JSON.parse(JSON.stringify(this.state.draft));
      this.state.lastPublishedAt = new Date().toISOString();
    } else {
      this.state.published.settings = {
        ...this.state.published.settings,
        published: false
      };
    }
    this.state.revision = (this.state.revision || 0) + 1;
    this.writeSync(this.state);
    return this.state;
  }

  sanitizePayload(input, fallback) {
    if (!input || typeof input !== "object") {
      return JSON.parse(JSON.stringify(fallback));
    }

    const prevSettings = fallback.settings || {};
    const rawSettings = input.settings && typeof input.settings === "object" ? input.settings : {};
    const cornersNum = Number(rawSettings.corners);
    const clampedCorners = Number.isFinite(cornersNum)
      ? Math.max(0, Math.min(48, Math.round(cornersNum)))
      : (prevSettings.corners ?? 18);

    const settings = {
      siteTitle: String(rawSettings.siteTitle ?? prevSettings.siteTitle ?? "My Website").slice(0, 140),
      siteTagline: String(rawSettings.siteTagline ?? prevSettings.siteTagline ?? "").slice(0, 240),
      published: rawSettings.published !== undefined ? Boolean(rawSettings.published) : Boolean(prevSettings.published),
      corners: clampedCorners,
      pageBackgroundColor: this.sanitizeColor(rawSettings.pageBackgroundColor, prevSettings.pageBackgroundColor || "#ffffff"),
      primaryColor: this.sanitizeColor(rawSettings.primaryColor, prevSettings.primaryColor || "#2563eb"),
      accentColor: this.sanitizeColor(rawSettings.accentColor, prevSettings.accentColor || "#0ea5e9"),
      defaultFontFamily: String(rawSettings.defaultFontFamily ?? prevSettings.defaultFontFamily ?? "'Inter', sans-serif").slice(0, 120),
      defaultTextColor: this.sanitizeColor(rawSettings.defaultTextColor, prevSettings.defaultTextColor || "#0f172a"),
      desktopCanvasWidth: this.clampNum(rawSettings.desktopCanvasWidth, 640, 1400, prevSettings.desktopCanvasWidth || 960),
      mobileCanvasWidth: this.clampNum(rawSettings.mobileCanvasWidth, 300, 520, prevSettings.mobileCanvasWidth || 360),
      sectionGap: this.clampNum(rawSettings.sectionGap, 0, 120, prevSettings.sectionGap ?? 20),
      footerText: String(rawSettings.footerText ?? prevSettings.footerText ?? "").slice(0, 200)
    };

    const rawSections = Array.isArray(input.sections) ? input.sections : fallback.sections;
    const sections = rawSections
      .filter((s) => s && typeof s === "object")
      .slice(0, 50)
      .map((sec, idx) => ({
        id: this.sanitizeId(sec.id, `sec-${idx + 1}`),
        name: String(sec.name || `Section ${idx + 1}`).slice(0, 80),
        backgroundColor: this.sanitizeColor(sec.backgroundColor, "#ffffff"),
        backgroundImage: this.sanitizeMediaUrl(sec.backgroundImage || ""),
        desktopHeight: this.clampNum(sec.desktopHeight, 120, 2000, 340),
        mobileHeight: this.clampNum(sec.mobileHeight, 140, 2400, 380),
        paddingTop: this.clampNum(sec.paddingTop, 0, 160, 16),
        paddingBottom: this.clampNum(sec.paddingBottom, 0, 160, 24),
        order: Number.isFinite(Number(sec.order)) ? Number(sec.order) : idx
      }))
      .sort((a, b) => a.order - b.order)
      .map((sec, idx) => ({ ...sec, order: idx }));

    const validSectionIds = new Set(sections.map((s) => s.id));
    const defaultSectionId = sections[0] ? sections[0].id : "sec-hero";

    const rawElements = Array.isArray(input.elements) ? input.elements : fallback.elements;
    const allowedTypes = new Set(["text", "image", "video", "button", "card"]);

    const elements = rawElements
      .filter((el) => el && typeof el === "object" && allowedTypes.has(el.type))
      .slice(0, 250)
      .map((el, idx) => {
        const d = el.desktop && typeof el.desktop === "object" ? el.desktop : {};
        const m = el.mobile && typeof el.mobile === "object" ? el.mobile : {};
        const st = el.style && typeof el.style === "object" ? el.style : {};
        const cr = el.crop && typeof el.crop === "object" ? el.crop : {};

        return {
          id: this.sanitizeId(el.id, `el-${idx + 1}`),
          sectionId: validSectionIds.has(el.sectionId) ? el.sectionId : defaultSectionId,
          type: el.type,
          text: String(el.text ?? "").slice(0, 4000),
          tag: ["h1", "h2", "h3", "p", "div"].includes(el.tag) ? el.tag : "p",
          href: this.sanitizeHref(el.href || "#"),
          src: this.sanitizeMediaUrl(el.src || ""),
          alt: String(el.alt ?? "Website media").slice(0, 200),
          videoType: el.videoType === "upload" ? "upload" : "url",
          crop: {
            scale: this.clampFloat(cr.scale, 1, 3, 1),
            offsetX: this.clampFloat(cr.offsetX, -100, 100, 0),
            offsetY: this.clampFloat(cr.offsetY, -100, 100, 0)
          },
          style: {
            fontSize: this.clampNum(st.fontSize, 10, 120, 16),
            fontFamily: String(st.fontFamily || settings.defaultFontFamily).slice(0, 120),
            color: this.sanitizeColor(st.color, settings.defaultTextColor),
            textAlign: ["left", "center", "right"].includes(st.textAlign) ? st.textAlign : "left",
            fontWeight: ["400", "500", "600", "700", "800"].includes(String(st.fontWeight)) ? String(st.fontWeight) : "400",
            fontStyle: st.fontStyle === "italic" ? "italic" : "normal",
            backgroundColor: st.backgroundColor === "transparent" ? "transparent" : this.sanitizeColor(st.backgroundColor, "transparent"),
            padding: this.clampNum(st.padding, 0, 80, 8),
            zIndex: this.clampNum(st.zIndex, 1, 100, 2)
          },
          desktop: {
            x: this.clampNum(d.x, -400, 2000, 32),
            y: this.clampNum(d.y, -200, 3000, 32),
            width: this.clampNum(d.width, 40, 1400, 240),
            height: this.clampNum(d.height, 28, 1600, 100)
          },
          mobile: {
            x: this.clampNum(m.x, -200, 800, 16),
            y: this.clampNum(m.y, -200, 4000, 16),
            width: this.clampNum(m.width, 40, 520, 280),
            height: this.clampNum(m.height, 28, 1600, 100)
          }
        };
      });

    return {
      settings,
      sections,
      elements
    };
  }

  sanitizeId(val, fallback) {
    const str = String(val || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    return str || fallback;
  }

  sanitizeColor(val, fallback) {
    if (typeof val !== "string") return fallback;
    const trimmed = val.trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
    if (/^rgba?\(\s*[\d.\s,%]+\)$/i.test(trimmed)) return trimmed;
    if (/^hsla?\(\s*[\d.\s,%]+\)$/i.test(trimmed)) return trimmed;
    return fallback;
  }

  sanitizeMediaUrl(val) {
    if (typeof val !== "string") return "";
    const trimmed = val.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("/uploads/")) {
      const cleanName = path.basename(trimmed);
      return `/uploads/${cleanName}`;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.toString();
      }
    } catch (_) {
      return "";
    }
    return "";
  }

  sanitizeHref(val) {
    if (typeof val !== "string") return "#";
    const trimmed = val.trim();
    if (!trimmed || trimmed === "#") return "#";
    if (trimmed.startsWith("#") || trimmed.startsWith("/")) return trimmed.slice(0, 300);
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:") {
        return parsed.toString().slice(0, 300);
      }
    } catch (_) {
      return "#";
    }
    return "#";
  }

  clampNum(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  }

  clampFloat(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Number(n.toFixed(2))));
  }
}

module.exports = { PersistentStore, createDefaultSiteModel };
