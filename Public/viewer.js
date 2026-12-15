(function () {
  const mainEl = document.getElementById("pubMain");
  const titleEl = document.getElementById("pubSiteTitle");
  const dotEl = document.getElementById("pubBrandDot");
  const footerTextEl = document.getElementById("pubFooterText");

  let currentSite = null;

  function isMobileViewport() {
    return window.innerWidth <= 700;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderElement(el, mode, corners) {
    const box = mode === "mobile" ? el.mobile : el.desktop;
    const st = el.style || {};
    const div = document.createElement("div");
    div.className = "pub-element";
    div.style.left = `${box.x}px`;
    div.style.top = `${box.y}px`;
    div.style.width = `${box.width}px`;
    div.style.height = `${box.height}px`;
    div.style.borderRadius = `${corners}px`;
    div.style.zIndex = String(st.zIndex || 2);

    if (el.type === "text") {
      const tag = ["h1", "h2", "h3", "p", "div"].includes(el.tag) ? el.tag : "p";
      div.innerHTML = `<${tag} class="pub-text-content" style="font-size:${st.fontSize || 16}px;font-family:${escapeHtml(st.fontFamily || "inherit")};color:${escapeHtml(st.color || "#0f172a")};text-align:${escapeHtml(st.textAlign || "left")};font-weight:${escapeHtml(st.fontWeight || "400")};font-style:${escapeHtml(st.fontStyle || "normal")};background:${escapeHtml(st.backgroundColor || "transparent")};padding:${st.padding ?? 6}px;border-radius:${corners}px;">${escapeHtml(el.text || "")}</${tag}>`;
    } else if (el.type === "button") {
      const safeHref = el.href && (el.href.startsWith("#") || el.href.startsWith("/") || el.href.startsWith("http://") || el.href.startsWith("https://")) ? el.href : "#";
      div.innerHTML = `<a class="pub-button-link" href="${escapeHtml(safeHref)}" style="font-size:${st.fontSize || 15}px;font-family:${escapeHtml(st.fontFamily || "inherit")};color:${escapeHtml(st.color || "#ffffff")};font-weight:${escapeHtml(st.fontWeight || "600")};font-style:${escapeHtml(st.fontStyle || "normal")};background:${escapeHtml(st.backgroundColor || "#2563eb")};padding:${st.padding ?? 10}px;border-radius:${corners}px;">${escapeHtml(el.text || "Button")}</a>`;
    } else if (el.type === "card") {
      div.innerHTML = `<div class="pub-card-box" style="font-size:${st.fontSize || 15}px;font-family:${escapeHtml(st.fontFamily || "inherit")};color:${escapeHtml(st.color || "#0f172a")};text-align:${escapeHtml(st.textAlign || "left")};font-weight:${escapeHtml(st.fontWeight || "400")};font-style:${escapeHtml(st.fontStyle || "normal")};background:${escapeHtml(st.backgroundColor || "#ffffff")};padding:${st.padding ?? 18}px;border-radius:${corners}px;">${escapeHtml(el.text || "")}</div>`;
    } else if (el.type === "image") {
      const crop = el.crop || { scale: 1, offsetX: 0, offsetY: 0 };
      const transform = `scale(${crop.scale || 1}) translate(${crop.offsetX || 0}%, ${crop.offsetY || 0}%)`;
      const imgSrc = el.src || "";
      div.innerHTML = `<div class="pub-media-frame" style="background:${escapeHtml(st.backgroundColor || "#e2e8f0")};border-radius:${corners}px;">${
        imgSrc ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(el.alt || "Image")}" style="transform:${transform};border-radius:${corners}px;" />` : ""
      }</div>`;
    } else if (el.type === "video") {
      const vidSrc = el.src || "";
      div.innerHTML = `<div class="pub-media-frame" style="background:${escapeHtml(st.backgroundColor || "#0f172a")};border-radius:${corners}px;">${
        vidSrc ? `<video src="${escapeHtml(vidSrc)}" controls playsinline preload="metadata" style="border-radius:${corners}px;"></video>` : ""
      }</div>`;
    }

    return div;
  }

  function renderSite() {
    if (!currentSite) return;
    const settings = currentSite.settings || {};
    const sections = Array.isArray(currentSite.sections) ? currentSite.sections : [];
    const elements = Array.isArray(currentSite.elements) ? currentSite.elements : [];
    const mobile = isMobileViewport();
    const mode = mobile ? "mobile" : "desktop";
    const corners = Number.isFinite(Number(settings.corners)) ? Number(settings.corners) : 18;

    document.title = settings.siteTitle || "My Website";
    titleEl.textContent = settings.siteTitle || "My Website";
    if (settings.primaryColor) {
      dotEl.style.backgroundColor = settings.primaryColor;
    }
    document.body.style.backgroundColor = settings.pageBackgroundColor || "#ffffff";
    document.body.style.fontFamily = settings.defaultFontFamily || "'Inter', sans-serif";
    footerTextEl.textContent = settings.footerText || "";

    const canvasWidth = mobile
      ? Math.min(window.innerWidth - 16, settings.mobileCanvasWidth || 360)
      : Math.min(window.innerWidth - 32, settings.desktopCanvasWidth || 960);

    const scaleRatio = mobile
      ? canvasWidth / (settings.mobileCanvasWidth || 360)
      : canvasWidth / (settings.desktopCanvasWidth || 960);

    const wrap = document.createElement("div");
    wrap.className = "pub-canvas-wrap";
    wrap.style.width = `${canvasWidth}px`;
    wrap.style.gap = `${settings.sectionGap ?? 20}px`;

    sections.forEach((sec) => {
      const secEl = document.createElement("section");
      secEl.className = "pub-section";
      secEl.id = sec.id;
      secEl.style.backgroundColor = sec.backgroundColor || "#ffffff";
      if (sec.backgroundImage) {
        secEl.style.backgroundImage = `url("${sec.backgroundImage.replace(/"/g, "%22")}")`;
      }
      secEl.style.borderRadius = `${corners}px`;

      const baseHeight = mobile ? (sec.mobileHeight || 360) : (sec.desktopHeight || 340);
      secEl.style.height = `${Math.round(baseHeight * scaleRatio)}px`;

      const inner = document.createElement("div");
      inner.style.position = "relative";
      inner.style.width = `${mobile ? (settings.mobileCanvasWidth || 360) : (settings.desktopCanvasWidth || 960)}px`;
      inner.style.height = `${baseHeight}px`;
      inner.style.transform = `scale(${scaleRatio})`;
      inner.style.transformOrigin = "top left";

      const secElements = elements.filter((item) => item.sectionId === sec.id);
      secElements.forEach((item) => {
        inner.appendChild(renderElement(item, mode, corners));
      });

      secEl.appendChild(inner);
      wrap.appendChild(secEl);
    });

    mainEl.innerHTML = "";
    mainEl.appendChild(wrap);
  }

  async function loadPublicSite() {
    try {
      const res = await fetch("/api/site/public", { cache: "no-store" });
      const data = await res.json();
      if (!data.published || !data.site) {
        mainEl.innerHTML = `<div class="pub-status-box"><strong>Website is currently in draft mode.</strong><br/>Log in to the <a href="/builder">Administrator Builder</a> and publish to make the site visible to visitors.</div>`;
        return;
      }
      currentSite = data.site;
      renderSite();
    } catch (err) {
      mainEl.innerHTML = `<div class="pub-status-box">Unable to load the published website right now. Please refresh the page.</div>`;
    }
  }

  window.addEventListener("resize", () => {
    if (currentSite) {
      renderSite();
    }
  });

  loadPublicSite();
})();
