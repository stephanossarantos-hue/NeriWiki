(function () {
  const authScreen = document.getElementById("authScreen");
  const builderApp = document.getElementById("builderApp");
  const loginForm = document.getElementById("loginForm");
  const loginError = document.getElementById("loginError");
  const loginSubmitBtn = document.getElementById("loginSubmitBtn");

  const sidebar = document.getElementById("sidebar");
  const mobileMenuToggle = document.getElementById("mobileMenuToggle");
  const sidebarNav = document.getElementById("sidebarNav");
  const sidebarPanel = document.getElementById("sidebarPanel");
  const editorCanvas = document.getElementById("editorCanvas");
  const inspectorBody = document.getElementById("inspectorBody");
  const selectedTypeBadge = document.getElementById("selectedTypeBadge");
  const publishStatusBadge = document.getElementById("publishStatusBadge");
  const activeModeLabel = document.getElementById("activeModeLabel");
  const activeCornersLabel = document.getElementById("activeCornersLabel");
  const saveStateLabel = document.getElementById("saveStateLabel");
  const toastBar = document.getElementById("toastBar");
  const mediaFileInput = document.getElementById("mediaFileInput");

  let draftData = null;
  let lastPublishedAt = null;
  let mode = "desktop"; // "desktop" | "mobile"
  let activePanel = "elements"; // "elements" | "background" | "typography" | "layout" | "publish" | "settings"
  let selectedElementId = null;
  let selectedSectionId = null;
  let previewMode = false;
  let dirty = false;
  let uploadCallback = null;

  const FONTS = [
    "'Inter', sans-serif",
    "'Plus Jakarta Sans', 'Inter', sans-serif",
    "'Playfair Display', Georgia, serif",
    "'JetBrains Mono', monospace",
    "Arial, sans-serif"
  ];

  function showToast(msg, isError = false) {
    toastBar.textContent = msg;
    toastBar.style.borderColor = isError ? "var(--danger)" : "var(--border-color)";
    toastBar.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toastBar.classList.add("hidden");
    }, 3200);
  }

  function applyBuilderTheme(themeName) {
    const clean = themeName === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", clean);
    localStorage.setItem("studioforge_builder_theme", clean);
  }

  // Initialize builder theme from localStorage
  applyBuilderTheme(localStorage.getItem("studioforge_builder_theme") || "light");

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function markDirty() {
    dirty = true;
    saveStateLabel.textContent = "Unsaved changes";
  }

  function markSaved() {
    dirty = false;
    saveStateLabel.textContent = "Saved";
  }

  // --- AUTHENTICATION ---
  async function checkAuthAndBoot() {
    try {
      const res = await fetch("/api/auth/status", { cache: "no-store" });
      const data = await res.json();
      if (data.authenticated) {
        authScreen.classList.add("hidden");
        builderApp.classList.remove("hidden");
        await loadDraft();
      } else {
        authScreen.classList.remove("hidden");
        builderApp.classList.add("hidden");
      }
    } catch (_) {
      authScreen.classList.remove("hidden");
      builderApp.classList.add("hidden");
    }
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.textContent = "";
    loginSubmitBtn.disabled = true;
    loginSubmitBtn.textContent = "Signing in...";
    const password = document.getElementById("loginPassword").value;

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (!res.ok || !data.authenticated) {
        loginError.textContent = data.message || "Invalid credentials.";
      } else {
        authScreen.classList.add("hidden");
        builderApp.classList.remove("hidden");
        await loadDraft();
        showToast("Signed in as administrator");
      }
    } catch (_) {
      loginError.textContent = "Network error while signing in.";
    } finally {
      loginSubmitBtn.disabled = false;
      loginSubmitBtn.textContent = "Sign In to Editor";
    }
  });

  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    builderApp.classList.add("hidden");
    authScreen.classList.remove("hidden");
    document.getElementById("loginPassword").value = "";
  });

  // --- DRAFT LOADING, SAVING & PUBLISHING ---
  async function loadDraft() {
    const res = await fetch("/api/site/draft", { cache: "no-store" });
    if (res.status === 401) {
      builderApp.classList.add("hidden");
      authScreen.classList.remove("hidden");
      return;
    }
    const data = await res.json();
    draftData = data.draft;
    lastPublishedAt = data.lastPublishedAt;
    if (!selectedSectionId && draftData.sections.length) {
      selectedSectionId = draftData.sections[0].id;
    }
    markSaved();
    updatePublishBadge();
    renderAll();
  }

  async function saveChanges(publish = false) {
    if (!draftData) return;
    try {
      const res = await fetch("/api/site/draft", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ site: draftData, publish })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.message || "Failed to save changes", true);
        return;
      }
      draftData = data.draft;
      lastPublishedAt = data.lastPublishedAt || lastPublishedAt;
      markSaved();
      updatePublishBadge();
      renderSidebarPanel();
      showToast(publish ? "Saved & Published live for all visitors!" : "SAVE CHANGES complete — persisted on server!");
    } catch (_) {
      showToast("Error saving changes to server", true);
    }
  }

  async function publishWebsite() {
    await saveChanges(true);
  }

  async function unpublishWebsite() {
    try {
      const res = await fetch("/api/site/unpublish", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.message || "Failed to unpublish", true);
        return;
      }
      draftData = data.draft;
      updatePublishBadge();
      renderSidebarPanel();
      showToast("Website set to Unpublished (Draft)");
    } catch (_) {
      showToast("Error updating publish status", true);
    }
  }

  function updatePublishBadge() {
    const isPub = Boolean(draftData && draftData.settings && draftData.settings.published);
    publishStatusBadge.textContent = isPub ? "Published Live" : "Draft";
    publishStatusBadge.classList.toggle("live", isPub);
  }

  // --- MEDIA UPLOAD HELPER ---
  function triggerFileUpload(onUploaded) {
    uploadCallback = onUploaded;
    mediaFileInput.value = "";
    mediaFileInput.click();
  }

  mediaFileInput.addEventListener("change", async () => {
    const file = mediaFileInput.files && mediaFileInput.files[0];
    if (!file || !uploadCallback) return;

    const formData = new FormData();
    formData.append("file", file);

    showToast(`Uploading ${file.name}...`);
    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        showToast(data.message || "Upload failed", true);
      } else {
        showToast("Media uploaded to server");
        uploadCallback(data);
      }
    } catch (_) {
      showToast("Network error during upload", true);
    } finally {
      uploadCallback = null;
    }
  });

  // --- ELEMENT & SECTION CREATION ---
  function getTargetSectionId() {
    if (selectedElementId) {
      const el = draftData.elements.find((x) => x.id === selectedElementId);
      if (el) return el.sectionId;
    }
    if (selectedSectionId && draftData.sections.some((s) => s.id === selectedSectionId)) {
      return selectedSectionId;
    }
    return draftData.sections[0] ? draftData.sections[0].id : null;
  }

  function addSection() {
    const id = `sec-${Date.now().toString(36)}`;
    const idx = draftData.sections.length + 1;
    draftData.sections.push({
      id,
      name: `Section ${idx}`,
      backgroundColor: idx % 2 === 0 ? "#f8fafc" : "#eef2ff",
      backgroundImage: "",
      desktopHeight: 320,
      mobileHeight: 360,
      paddingTop: 16,
      paddingBottom: 24,
      order: draftData.sections.length
    });
    selectedSectionId = id;
    markDirty();
    renderAll();
    showToast(`Added ${id}`);
  }

  function addElement(type, overrides = {}) {
    const secId = getTargetSectionId();
    if (!secId) {
      addSection();
    }
    const resolvedSecId = getTargetSectionId();
    const id = `el-${Date.now().toString(36)}-${Math.floor(Math.random() * 90 + 10)}`;
    const base = {
      id,
      sectionId: resolvedSecId,
      type,
      text: type === "text" ? "New editable text block" : type === "button" ? "Click Here" : type === "card" ? "Feature Card Title\nAdd supporting details here." : "",
      tag: type === "text" ? "p" : "div",
      href: "#",
      src: type === "image" ? "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=900&q=80" : type === "video" ? "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4" : "",
      alt: "Uploaded media",
      videoType: "url",
      crop: { scale: 1, offsetX: 0, offsetY: 0 },
      style: {
        fontSize: type === "text" ? 18 : 15,
        fontFamily: draftData.settings.defaultFontFamily || "'Inter', sans-serif",
        color: type === "button" ? "#ffffff" : (draftData.settings.defaultTextColor || "#0f172a"),
        textAlign: type === "button" ? "center" : "left",
        fontWeight: type === "button" ? "600" : "400",
        fontStyle: "normal",
        backgroundColor: type === "button" ? (draftData.settings.primaryColor || "#2563eb") : type === "card" ? "#ffffff" : "transparent",
        padding: type === "card" ? 18 : 8,
        zIndex: 4
      },
      desktop: {
        x: 60,
        y: 50,
        width: type === "image" || type === "video" ? 360 : type === "button" ? 180 : 320,
        height: type === "image" || type === "video" ? 220 : type === "button" ? 46 : 110
      },
      mobile: {
        x: 16,
        y: 28,
        width: type === "button" ? 180 : 310,
        height: type === "image" || type === "video" ? 190 : type === "button" ? 46 : 100
      }
    };

    const newEl = {
      ...base,
      ...overrides,
      style: { ...base.style, ...(overrides.style || {}) },
      desktop: { ...base.desktop, ...(overrides.desktop || {}) },
      mobile: { ...base.mobile, ...(overrides.mobile || {}) }
    };

    draftData.elements.push(newEl);
    selectedElementId = newEl.id;
    markDirty();
    renderAll();
    return newEl;
  }

  function deleteSelectedElement() {
    if (!selectedElementId) return;
    draftData.elements = draftData.elements.filter((el) => el.id !== selectedElementId);
    selectedElementId = null;
    markDirty();
    renderAll();
    showToast("Element deleted");
  }

  function duplicateSelectedElement() {
    if (!selectedElementId) return;
    const orig = draftData.elements.find((el) => el.id === selectedElementId);
    if (!orig) return;
    const copy = JSON.parse(JSON.stringify(orig));
    copy.id = `el-${Date.now().toString(36)}-${Math.floor(Math.random() * 90 + 10)}`;
    copy.desktop.x += 24;
    copy.desktop.y += 24;
    copy.mobile.x = Math.min(40, copy.mobile.x + 12);
    copy.mobile.y += 24;
    copy.style.zIndex = (Number(orig.style.zIndex) || 2) + 1;
    draftData.elements.push(copy);
    selectedElementId = copy.id;
    markDirty();
    renderAll();
    showToast("Element duplicated");
  }

  // --- RENDERING ---
  function renderAll() {
    if (!draftData) return;
    const settings = draftData.settings;
    activeModeLabel.textContent = `Editing Mode: ${mode === "mobile" ? "Mobile" : "Desktop"}`;
    activeCornersLabel.textContent = `CORNERS: ${settings.corners}px`;
    document.getElementById("modeDesktopBtn").classList.toggle("active", mode === "desktop");
    document.getElementById("modeMobileBtn").classList.toggle("active", mode === "mobile");
    document.getElementById("previewToggleBtn").classList.toggle("active", previewMode);
    document.body.classList.toggle("preview-mode", previewMode);

    renderSidebarPanel();
    renderCanvas();
    renderInspector();
  }

  function renderSidebarPanel() {
    const s = draftData.settings;
    const currentTheme = document.documentElement.getAttribute("data-theme") || "light";

    const appearanceBlock = `
      <div class="slider-box">
        <div class="panel-section-title">Appearance & CORNERS</div>
        <div class="theme-toggle-row" style="margin-bottom:12px;">
          <button type="button" class="theme-choice-btn ${currentTheme === "light" ? "active" : ""}" id="setLightThemeBtn">☀ Light Mode</button>
          <button type="button" class="theme-choice-btn ${currentTheme === "dark" ? "active" : ""}" id="setDarkThemeBtn">🌙 Dark Mode</button>
        </div>
        <div class="slider-header">
          <span>CORNERS</span>
          <span id="cornersValueDisplay">${s.corners}px</span>
        </div>
        <input type="range" id="cornersSlider" min="0" max="48" step="1" value="${s.corners}" />
        <div class="corner-presets">
          <button type="button" class="preset-chip" data-corner="0">0px Square</button>
          <button type="button" class="preset-chip" data-corner="8">8px Slight</button>
          <button type="button" class="preset-chip" data-corner="18">18px Rounded</button>
          <button type="button" class="preset-chip" data-corner="30">30px Very</button>
          <button type="button" class="preset-chip" data-corner="48">48px Extra</button>
        </div>
      </div>
    `;

    let panelHtml = appearanceBlock;

    if (activePanel === "elements") {
      panelHtml += `
        <div>
          <p class="panel-section-title">Add Elements</p>
          <div class="grid-2">
            <button type="button" class="mini-btn" id="panelAddTextBtn">+ Text Block</button>
            <button type="button" class="mini-btn" id="panelAddImageBtn">+ Image</button>
            <button type="button" class="mini-btn" id="panelAddVideoBtn">+ Video</button>
            <button type="button" class="mini-btn" id="panelAddButtonBtn">+ Button</button>
            <button type="button" class="mini-btn" id="panelAddCardBtn">+ Card</button>
            <button type="button" class="mini-btn" id="panelAddSectionBtn">+ Section</button>
          </div>
        </div>
      `;
    } else if (activePanel === "background") {
      const sec = draftData.sections.find((x) => x.id === selectedSectionId) || draftData.sections[0];
      panelHtml += `
        <div>
          <p class="panel-section-title">Page & Section Backgrounds</p>
          <label class="field-label">
            <span>Page Background Color</span>
            <input type="color" id="pageBgColorInput" value="${escapeHtml(s.pageBackgroundColor || "#ffffff")}" />
          </label>
          ${sec ? `
            <label class="field-label" style="margin-top:10px;">
              <span>Active Section (${escapeHtml(sec.name)}) Color</span>
              <input type="color" id="secBgColorInput" value="${escapeHtml(sec.backgroundColor || "#ffffff")}" />
            </label>
            <label class="field-label" style="margin-top:10px;">
              <span>Section Background Image URL</span>
              <input type="text" id="secBgImgInput" value="${escapeHtml(sec.backgroundImage || "")}" placeholder="https://..." />
            </label>
            <button type="button" class="mini-btn" style="margin-top:8px;width:100%;" id="uploadSecBgBtn">Upload Section Background Image</button>
          ` : ""}
        </div>
      `;
    } else if (activePanel === "typography") {
      panelHtml += `
        <div>
          <p class="panel-section-title">Global Typography</p>
          <label class="field-label">
            <span>Default Font Family</span>
            <select id="globalFontSelect">
              ${FONTS.map((f) => `<option value="${escapeHtml(f)}" ${s.defaultFontFamily === f ? "selected" : ""}>${escapeHtml(f)}</option>`).join("")}
            </select>
          </label>
          <label class="field-label" style="margin-top:10px;">
            <span>Default Text Color</span>
            <input type="color" id="globalTextColorInput" value="${escapeHtml(s.defaultTextColor || "#0f172a")}" />
          </label>
          <label class="field-label" style="margin-top:10px;">
            <span>Primary Brand Color</span>
            <input type="color" id="primaryColorInput" value="${escapeHtml(s.primaryColor || "#2563eb")}" />
          </label>
        </div>
      `;
    } else if (activePanel === "layout") {
      const sec = draftData.sections.find((x) => x.id === selectedSectionId) || draftData.sections[0];
      panelHtml += `
        <div>
          <p class="panel-section-title">Desktop & Mobile Layout Dimensions</p>
          <div class="grid-2">
            <label class="field-label">
              <span>Desktop Width</span>
              <input type="number" id="desktopWidthInput" value="${s.desktopCanvasWidth || 960}" min="640" max="1400" />
            </label>
            <label class="field-label">
              <span>Mobile Width</span>
              <input type="number" id="mobileWidthInput" value="${s.mobileCanvasWidth || 360}" min="300" max="520" />
            </label>
          </div>
          <label class="field-label" style="margin-top:10px;">
            <span>Section Spacing (px)</span>
            <input type="number" id="sectionGapInput" value="${s.sectionGap ?? 20}" min="0" max="120" />
          </label>
          ${sec ? `
            <div class="grid-2" style="margin-top:10px;">
              <label class="field-label">
                <span>${escapeHtml(sec.name)} Desktop H</span>
                <input type="number" id="secDesktopHeightInput" value="${sec.desktopHeight || 340}" min="120" max="2000" />
              </label>
              <label class="field-label">
                <span>${escapeHtml(sec.name)} Mobile H</span>
                <input type="number" id="secMobileHeightInput" value="${sec.mobileHeight || 380}" min="140" max="2400" />
              </label>
            </div>
          ` : ""}
        </div>
      `;
    } else if (activePanel === "publish") {
      panelHtml += `
        <div>
          <p class="panel-section-title">Public Publishing Status</p>
          <p class="muted-hint">Status: <strong>${s.published ? "LIVE (Visible to all visitors)" : "DRAFT (Hidden from public)"}</strong></p>
          ${lastPublishedAt ? `<p class="muted-hint">Last published: ${escapeHtml(new Date(lastPublishedAt).toLocaleString())}</p>` : ""}
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px;">
            <button type="button" class="primary-btn" id="panelPublishNowBtn">🚀 Save & Publish Now</button>
            <button type="button" class="secondary-btn" id="panelSaveDraftOnlyBtn">💾 Save Draft Only</button>
            ${s.published ? `<button type="button" class="danger-ghost-btn" id="panelUnpublishBtn">Set to Draft (Unpublish)</button>` : ""}
          </div>
        </div>
      `;
    } else if (activePanel === "settings") {
      panelHtml += `
        <div>
          <p class="panel-section-title">Website Settings</p>
          <label class="field-label">
            <span>Website Title</span>
            <input type="text" id="siteTitleInput" value="${escapeHtml(s.siteTitle || "")}" />
          </label>
          <label class="field-label" style="margin-top:10px;">
            <span>Tagline</span>
            <input type="text" id="siteTaglineInput" value="${escapeHtml(s.siteTagline || "")}" />
          </label>
          <label class="field-label" style="margin-top:10px;">
            <span>Footer Text</span>
            <input type="text" id="footerTextInput" value="${escapeHtml(s.footerText || "")}" />
          </label>
        </div>
      `;
    }

    sidebarPanel.innerHTML = panelHtml;
    bindSidebarPanelEvents();
  }

  function bindSidebarPanelEvents() {
    const lightBtn = document.getElementById("setLightThemeBtn");
    const darkBtn = document.getElementById("setDarkThemeBtn");
    if (lightBtn) lightBtn.onclick = () => { applyBuilderTheme("light"); renderSidebarPanel(); };
    if (darkBtn) darkBtn.onclick = () => { applyBuilderTheme("dark"); renderSidebarPanel(); };

    const cornersSlider = document.getElementById("cornersSlider");
    const cornersDisplay = document.getElementById("cornersValueDisplay");
    if (cornersSlider) {
      cornersSlider.addEventListener("input", () => {
        const val = Number(cornersSlider.value);
        draftData.settings.corners = val;
        if (cornersDisplay) cornersDisplay.textContent = `${val}px`;
        activeCornersLabel.textContent = `CORNERS: ${val}px`;
        markDirty();
        renderCanvas();
      });
    }

    document.querySelectorAll(".preset-chip[data-corner]").forEach((chip) => {
      chip.addEventListener("click", () => {
        const val = Number(chip.getAttribute("data-corner"));
        draftData.settings.corners = val;
        markDirty();
        renderAll();
      });
    });

    if (document.getElementById("panelAddTextBtn")) {
      document.getElementById("panelAddTextBtn").onclick = () => addElement("text");
      document.getElementById("panelAddImageBtn").onclick = () =>
        triggerFileUpload((uploaded) => addElement("image", { src: uploaded.url, alt: uploaded.originalName || "Uploaded image" }));
      document.getElementById("panelAddVideoBtn").onclick = () =>
        triggerFileUpload((uploaded) => addElement("video", { src: uploaded.url, videoType: "upload" }));
      document.getElementById("panelAddButtonBtn").onclick = () => addElement("button");
      document.getElementById("panelAddCardBtn").onclick = () => addElement("card");
      document.getElementById("panelAddSectionBtn").onclick = () => addSection();
    }

    if (document.getElementById("pageBgColorInput")) {
      document.getElementById("pageBgColorInput").oninput = (e) => {
        draftData.settings.pageBackgroundColor = e.target.value;
        markDirty();
        renderCanvas();
      };
    }

    const sec = draftData.sections.find((x) => x.id === selectedSectionId) || draftData.sections[0];
    if (sec && document.getElementById("secBgColorInput")) {
      document.getElementById("secBgColorInput").oninput = (e) => {
        sec.backgroundColor = e.target.value;
        markDirty();
        renderCanvas();
      };
      document.getElementById("secBgImgInput").onchange = (e) => {
        sec.backgroundImage = e.target.value.trim();
        markDirty();
        renderCanvas();
      };
      document.getElementById("uploadSecBgBtn").onclick = () => {
        triggerFileUpload((uploaded) => {
          sec.backgroundImage = uploaded.url;
          markDirty();
          renderAll();
        });
      };
    }

    if (document.getElementById("globalFontSelect")) {
      document.getElementById("globalFontSelect").onchange = (e) => {
        draftData.settings.defaultFontFamily = e.target.value;
        markDirty();
        renderCanvas();
      };
      document.getElementById("globalTextColorInput").oninput = (e) => {
        draftData.settings.defaultTextColor = e.target.value;
        markDirty();
        renderCanvas();
      };
      document.getElementById("primaryColorInput").oninput = (e) => {
        draftData.settings.primaryColor = e.target.value;
        markDirty();
        renderCanvas();
      };
    }

    if (document.getElementById("desktopWidthInput")) {
      document.getElementById("desktopWidthInput").onchange = (e) => {
        draftData.settings.desktopCanvasWidth = Math.max(640, Math.min(1400, Number(e.target.value) || 960));
        markDirty();
        renderCanvas();
      };
      document.getElementById("mobileWidthInput").onchange = (e) => {
        draftData.settings.mobileCanvasWidth = Math.max(300, Math.min(520, Number(e.target.value) || 360));
        markDirty();
        renderCanvas();
      };
      document.getElementById("sectionGapInput").onchange = (e) => {
        draftData.settings.sectionGap = Math.max(0, Math.min(120, Number(e.target.value) || 0));
        markDirty();
        renderCanvas();
      };
    }

    if (sec && document.getElementById("secDesktopHeightInput")) {
      document.getElementById("secDesktopHeightInput").onchange = (e) => {
        sec.desktopHeight = Math.max(120, Math.min(2000, Number(e.target.value) || 340));
        markDirty();
        renderCanvas();
      };
      document.getElementById("secMobileHeightInput").onchange = (e) => {
        sec.mobileHeight = Math.max(140, Math.min(2400, Number(e.target.value) || 380));
        markDirty();
        renderCanvas();
      };
    }

    if (document.getElementById("panelPublishNowBtn")) {
      document.getElementById("panelPublishNowBtn").onclick = () => publishWebsite();
      document.getElementById("panelSaveDraftOnlyBtn").onclick = () => saveChanges(false);
    }
    if (document.getElementById("panelUnpublishBtn")) {
      document.getElementById("panelUnpublishBtn").onclick = () => unpublishWebsite();
    }

    if (document.getElementById("siteTitleInput")) {
      document.getElementById("siteTitleInput").oninput = (e) => {
        draftData.settings.siteTitle = e.target.value;
        markDirty();
      };
      document.getElementById("siteTaglineInput").oninput = (e) => {
        draftData.settings.siteTagline = e.target.value;
        markDirty();
      };
      document.getElementById("footerTextInput").oninput = (e) => {
        draftData.settings.footerText = e.target.value;
        markDirty();
      };
    }
  }

  function renderCanvas() {
    const s = draftData.settings;
    const corners = Number(s.corners ?? 18);
    const canvasWidth = mode === "mobile" ? (s.mobileCanvasWidth || 360) : (s.desktopCanvasWidth || 960);

    editorCanvas.style.width = `${canvasWidth}px`;
    editorCanvas.style.gap = `${s.sectionGap ?? 20}px`;
    editorCanvas.style.backgroundColor = s.pageBackgroundColor || "#ffffff";
    editorCanvas.style.borderRadius = `${corners}px`;
    editorCanvas.style.padding = "12px";

    editorCanvas.innerHTML = "";

    draftData.sections.forEach((sec, idx) => {
      const secBox = document.createElement("div");
      secBox.className = `builder-section ${selectedSectionId === sec.id ? "selected-section" : ""}`;
      secBox.style.height = `${mode === "mobile" ? (sec.mobileHeight || 360) : (sec.desktopHeight || 340)}px`;
      secBox.style.backgroundColor = sec.backgroundColor || "#ffffff";
      if (sec.backgroundImage) {
        secBox.style.backgroundImage = `url("${sec.backgroundImage.replace(/"/g, "%22")}")`;
      }
      secBox.style.borderRadius = `${corners}px`;

      secBox.addEventListener("mousedown", (e) => {
        if (e.target === secBox) {
          selectedSectionId = sec.id;
          selectedElementId = null;
          renderCanvas();
          renderInspector();
          renderSidebarPanel();
        }
      });

      const secBar = document.createElement("div");
      secBar.className = "section-bar";
      secBar.innerHTML = `
        <span>${escapeHtml(sec.name)}</span>
        <button type="button" data-sec-up="${sec.id}" ${idx === 0 ? "disabled" : ""}>↑</button>
        <button type="button" data-sec-down="${sec.id}" ${idx === draftData.sections.length - 1 ? "disabled" : ""}>↓</button>
        <button type="button" data-sec-del="${sec.id}">✕</button>
      `;
      secBar.querySelectorAll("button").forEach((b) => {
        b.addEventListener("mousedown", (ev) => ev.stopPropagation());
      });
      const upBtn = secBar.querySelector(`[data-sec-up="${sec.id}"]`);
      const downBtn = secBar.querySelector(`[data-sec-down="${sec.id}"]`);
      const delBtn = secBar.querySelector(`[data-sec-del="${sec.id}"]`);
      if (upBtn) upBtn.onclick = () => moveSection(idx, idx - 1);
      if (downBtn) downBtn.onclick = () => moveSection(idx, idx + 1);
      if (delBtn) delBtn.onclick = () => deleteSection(sec.id);

      secBox.appendChild(secBar);

      const secElements = draftData.elements.filter((el) => el.sectionId === sec.id);
      secElements.forEach((el) => {
        secBox.appendChild(createElementNode(el, corners));
      });

      editorCanvas.appendChild(secBox);
    });
  }

  function moveSection(fromIdx, toIdx) {
    if (toIdx < 0 || toIdx >= draftData.sections.length) return;
    const arr = draftData.sections;
    const [moved] = arr.splice(fromIdx, 1);
    arr.splice(toIdx, 0, moved);
    arr.forEach((s, i) => { s.order = i; });
    markDirty();
    renderAll();
  }

  function deleteSection(secId) {
    if (draftData.sections.length <= 1) {
      showToast("At least one section must remain", true);
      return;
    }
    draftData.sections = draftData.sections.filter((s) => s.id !== secId);
    const fallbackSec = draftData.sections[0].id;
    draftData.elements.forEach((el) => {
      if (el.sectionId === secId) el.sectionId = fallbackSec;
    });
    if (selectedSectionId === secId) selectedSectionId = fallbackSec;
    markDirty();
    renderAll();
  }

  function createElementNode(el, corners) {
    const geom = mode === "mobile" ? el.mobile : el.desktop;
    const st = el.style || {};

    const node = document.createElement("div");
    node.className = `builder-el ${selectedElementId === el.id ? "selected" : ""}`;
    node.style.left = `${geom.x}px`;
    node.style.top = `${geom.y}px`;
    node.style.width = `${geom.width}px`;
    node.style.height = `${geom.height}px`;
    node.style.borderRadius = `${corners}px`;
    node.style.zIndex = String(st.zIndex || 2);

    // Floating action chip
    const chip = document.createElement("div");
    chip.className = "el-actions-chip";
    chip.innerHTML = `
      <button type="button" data-act="dup">Copy</button>
      <button type="button" data-act="del">Delete</button>
    `;
    chip.addEventListener("mousedown", (e) => e.stopPropagation());
    chip.querySelector('[data-act="dup"]').onclick = () => {
      selectedElementId = el.id;
      duplicateSelectedElement();
    };
    chip.querySelector('[data-act="del"]').onclick = () => {
      selectedElementId = el.id;
      deleteSelectedElement();
    };
    node.appendChild(chip);

    // Inner content
    const inner = document.createElement("div");
    inner.className = "el-inner";
    inner.style.borderRadius = `${corners}px`;

    const textStyleStr = `font-size:${st.fontSize || 16}px;font-family:${escapeHtml(st.fontFamily || "inherit")};color:${escapeHtml(st.color || "#0f172a")};text-align:${escapeHtml(st.textAlign || "left")};font-weight:${escapeHtml(st.fontWeight || "400")};font-style:${escapeHtml(st.fontStyle || "normal")};background:${escapeHtml(st.backgroundColor || "transparent")};padding:${st.padding ?? 8}px;border-radius:${corners}px;`;

    if (el.type === "text") {
      inner.innerHTML = `<div class="el-inline-text" contenteditable="true" style="${textStyleStr}">${escapeHtml(el.text || "")}</div>`;
      const editable = inner.querySelector(".el-inline-text");
      editable.addEventListener("mousedown", (e) => {
        if (selectedElementId === el.id) {
          e.stopPropagation();
        }
      });
      editable.addEventListener("input", () => {
        el.text = editable.innerText;
        markDirty();
      });
    } else if (el.type === "button") {
      inner.innerHTML = `<div class="el-inline-text" contenteditable="true" style="display:flex;align-items:center;justify-content:center;${textStyleStr}">${escapeHtml(el.text || "Button")}</div>`;
      const editable = inner.querySelector(".el-inline-text");
      editable.addEventListener("input", () => {
        el.text = editable.innerText;
        markDirty();
      });
    } else if (el.type === "card") {
      inner.innerHTML = `<div class="el-inline-text" contenteditable="true" style="${textStyleStr}">${escapeHtml(el.text || "")}</div>`;
      const editable = inner.querySelector(".el-inline-text");
      editable.addEventListener("input", () => {
        el.text = editable.innerText;
        markDirty();
      });
    } else if (el.type === "image") {
      const crop = el.crop || { scale: 1, offsetX: 0, offsetY: 0 };
      inner.innerHTML = `<div class="el-media-box" style="background:${escapeHtml(st.backgroundColor || "#e2e8f0")};border-radius:${corners}px;">
        ${el.src ? `<img src="${escapeHtml(el.src)}" alt="${escapeHtml(el.alt || "Image")}" style="transform:scale(${crop.scale || 1}) translate(${crop.offsetX || 0}%, ${crop.offsetY || 0}%);border-radius:${corners}px;" draggable="false" />` : ""}
      </div>`;
    } else if (el.type === "video") {
      inner.innerHTML = `<div class="el-media-box" style="background:${escapeHtml(st.backgroundColor || "#0f172a")};border-radius:${corners}px;">
        ${el.src ? `<video src="${escapeHtml(el.src)}" controls playsinline preload="metadata" style="border-radius:${corners}px;"></video>` : ""}
      </div>`;
    }

    node.appendChild(inner);

    // Resize handle
    const handle = document.createElement("div");
    handle.className = "resize-handle";
    handle.addEventListener("mousedown", (e) => {
      e.stopPropagation();
      startResize(e, el, node);
    });
    node.appendChild(handle);

    // Drag move handler
    node.addEventListener("mousedown", (e) => {
      if (previewMode) return;
      if (e.target.closest(".el-actions-chip") || e.target.classList.contains("resize-handle")) return;
      const isEditingText = document.activeElement && document.activeElement.getAttribute("contenteditable") === "true" && node.contains(document.activeElement);
      selectedElementId = el.id;
      selectedSectionId = el.sectionId;
      document.querySelectorAll(".builder-el").forEach((n) => n.classList.remove("selected"));
      node.classList.add("selected");
      renderInspector();

      if (!isEditingText) {
        startDrag(e, el, node);
      }
    });

    return node;
  }

  function startDrag(startEvent, el, node) {
    startEvent.preventDefault();
    const box = mode === "mobile" ? el.mobile : el.desktop;
    const startX = startEvent.clientX;
    const startY = startEvent.clientY;
    const origX = box.x;
    const origY = box.y;

    function onMove(ev) {
      const dx = Math.round(ev.clientX - startX);
      const dy = Math.round(ev.clientY - startY);
      box.x = origX + dx;
      box.y = origY + dy;
      node.style.left = `${box.x}px`;
      node.style.top = `${box.y}px`;
      markDirty();
    }

    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      renderInspector();
    }

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  function startResize(startEvent, el, node) {
    startEvent.preventDefault();
    const box = mode === "mobile" ? el.mobile : el.desktop;
    const startX = startEvent.clientX;
    const startY = startEvent.clientY;
    const origW = box.width;
    const origH = box.height;

    function onMove(ev) {
      const dw = Math.round(ev.clientX - startX);
      const dh = Math.round(ev.clientY - startY);
      box.width = Math.max(40, origW + dw);
      box.height = Math.max(28, origH + dh);
      node.style.width = `${box.width}px`;
      node.style.height = `${box.height}px`;
      markDirty();
    }

    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      renderInspector();
    }

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  // --- RIGHT INSPECTOR ---
  function renderInspector() {
    const el = draftData.elements.find((x) => x.id === selectedElementId);
    if (!el) {
      selectedTypeBadge.textContent = "None";
      inspectorBody.innerHTML = `<p class="muted-hint">Select any element on the canvas to edit its text, font, colors, media, crop, or ${mode.toUpperCase()} position and size.</p>`;
      return;
    }

    selectedTypeBadge.textContent = el.type.toUpperCase();
    const box = mode === "mobile" ? el.mobile : el.desktop;
    const st = el.style || {};
    const crop = el.crop || { scale: 1, offsetX: 0, offsetY: 0 };

    let html = `
      <div class="grid-2">
        <label class="field-label">
          <span>${mode.toUpperCase()} X</span>
          <input type="number" id="inspX" value="${box.x}" />
        </label>
        <label class="field-label">
          <span>${mode.toUpperCase()} Y</span>
          <input type="number" id="inspY" value="${box.y}" />
        </label>
        <label class="field-label">
          <span>Width</span>
          <input type="number" id="inspW" value="${box.width}" min="40" />
        </label>
        <label class="field-label">
          <span>Height</span>
          <input type="number" id="inspH" value="${box.height}" min="28" />
        </label>
      </div>
    `;

    if (el.type === "text" || el.type === "button" || el.type === "card") {
      html += `
        <label class="field-label">
          <span>Content</span>
          <textarea id="inspText" rows="3">${escapeHtml(el.text || "")}</textarea>
        </label>
        <div class="grid-2">
          <label class="field-label">
            <span>Font Size (px)</span>
            <input type="number" id="inspFontSize" value="${st.fontSize || 16}" min="10" max="120" />
          </label>
          <label class="field-label">
            <span>Weight</span>
            <select id="inspWeight">
              ${["400", "500", "600", "700", "800"].map((w) => `<option value="${w}" ${String(st.fontWeight) === w ? "selected" : ""}>${w}</option>`).join("")}
            </select>
          </label>
        </div>
        <label class="field-label">
          <span>Font Family</span>
          <select id="inspFontFamily">
            ${FONTS.map((f) => `<option value="${escapeHtml(f)}" ${st.fontFamily === f ? "selected" : ""}>${escapeHtml(f)}</option>`).join("")}
          </select>
        </label>
        <div class="grid-2">
          <label class="field-label">
            <span>Text Color</span>
            <input type="color" id="inspColor" value="${escapeHtml(st.color || "#0f172a")}" />
          </label>
          <label class="field-label">
            <span>Alignment</span>
            <select id="inspAlign">
              <option value="left" ${st.textAlign === "left" ? "selected" : ""}>Left</option>
              <option value="center" ${st.textAlign === "center" ? "selected" : ""}>Center</option>
              <option value="right" ${st.textAlign === "right" ? "selected" : ""}>Right</option>
            </select>
          </label>
        </div>
        <div class="grid-2">
          <label class="field-label">
            <span>Style</span>
            <select id="inspFontStyle">
              <option value="normal" ${st.fontStyle !== "italic" ? "selected" : ""}>Normal</option>
              <option value="italic" ${st.fontStyle === "italic" ? "selected" : ""}>Italic</option>
            </select>
          </label>
          <label class="field-label">
            <span>Box Color</span>
            <input type="color" id="inspBgColor" value="${escapeHtml(st.backgroundColor && st.backgroundColor !== "transparent" ? st.backgroundColor : "#ffffff")}" />
          </label>
        </div>
      `;
    }

    if (el.type === "button") {
      html += `
        <label class="field-label">
          <span>Button Link URL</span>
          <input type="text" id="inspHref" value="${escapeHtml(el.href || "#")}" placeholder="https://... or #section" />
        </label>
      `;
    }

    if (el.type === "image") {
      html += `
        <label class="field-label">
          <span>Image URL</span>
          <input type="text" id="inspSrc" value="${escapeHtml(el.src || "")}" />
        </label>
        <button type="button" class="secondary-btn" id="inspUploadBtn">📁 Upload Image From Device</button>
        <div class="slider-box">
          <div class="slider-header"><span>Crop Zoom</span><span>${crop.scale || 1}x</span></div>
          <input type="range" id="inspCropScale" min="1" max="2.5" step="0.05" value="${crop.scale || 1}" />
          <div class="slider-header" style="margin-top:8px;"><span>Crop Pan X</span><span>${crop.offsetX || 0}%</span></div>
          <input type="range" id="inspCropX" min="-35" max="35" step="1" value="${crop.offsetX || 0}" />
          <div class="slider-header" style="margin-top:8px;"><span>Crop Pan Y</span><span>${crop.offsetY || 0}%</span></div>
          <input type="range" id="inspCropY" min="-35" max="35" step="1" value="${crop.offsetY || 0}" />
        </div>
      `;
    }

    if (el.type === "video") {
      html += `
        <label class="field-label">
          <span>Video URL (.mp4 / .webm)</span>
          <input type="text" id="inspSrc" value="${escapeHtml(el.src || "")}" placeholder="https://example.com/video.mp4" />
        </label>
        <button type="button" class="secondary-btn" id="inspUploadBtn">🎬 Upload Video From Device</button>
      `;
    }

    html += `
      <div class="grid-2" style="margin-top:8px;">
        <button type="button" class="mini-btn" id="inspDupBtn">Duplicate</button>
        <button type="button" class="danger-ghost-btn" id="inspDelBtn">Delete</button>
      </div>
    `;

    inspectorBody.innerHTML = html;
    bindInspectorEvents(el);
  }

  function bindInspectorEvents(el) {
    const box = mode === "mobile" ? el.mobile : el.desktop;
    const bindNum = (id, setter) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.oninput = () => {
        setter(Number(input.value));
        markDirty();
        renderCanvas();
      };
    };

    bindNum("inspX", (v) => { box.x = v; });
    bindNum("inspY", (v) => { box.y = v; });
    bindNum("inspW", (v) => { box.width = Math.max(40, v); });
    bindNum("inspH", (v) => { box.height = Math.max(28, v); });

    const textInput = document.getElementById("inspText");
    if (textInput) {
      textInput.oninput = () => {
        el.text = textInput.value;
        markDirty();
        renderCanvas();
      };
    }

    bindNum("inspFontSize", (v) => { el.style.fontSize = Math.max(10, Math.min(120, v)); });
    const weightSel = document.getElementById("inspWeight");
    if (weightSel) weightSel.onchange = () => { el.style.fontWeight = weightSel.value; markDirty(); renderCanvas(); };

    const fontSel = document.getElementById("inspFontFamily");
    if (fontSel) fontSel.onchange = () => { el.style.fontFamily = fontSel.value; markDirty(); renderCanvas(); };

    const colorInp = document.getElementById("inspColor");
    if (colorInp) colorInp.oninput = () => { el.style.color = colorInp.value; markDirty(); renderCanvas(); };

    const alignSel = document.getElementById("inspAlign");
    if (alignSel) alignSel.onchange = () => { el.style.textAlign = alignSel.value; markDirty(); renderCanvas(); };

    const styleSel = document.getElementById("inspFontStyle");
    if (styleSel) styleSel.onchange = () => { el.style.fontStyle = styleSel.value; markDirty(); renderCanvas(); };

    const bgColorInp = document.getElementById("inspBgColor");
    if (bgColorInp) bgColorInp.oninput = () => { el.style.backgroundColor = bgColorInp.value; markDirty(); renderCanvas(); };

    const hrefInp = document.getElementById("inspHref");
    if (hrefInp) hrefInp.oninput = () => { el.href = hrefInp.value; markDirty(); };

    const srcInp = document.getElementById("inspSrc");
    if (srcInp) {
      srcInp.onchange = () => {
        el.src = srcInp.value.trim();
        markDirty();
        renderCanvas();
      };
    }

    const uploadBtn = document.getElementById("inspUploadBtn");
    if (uploadBtn) {
      uploadBtn.onclick = () => {
        triggerFileUpload((uploaded) => {
          el.src = uploaded.url;
          markDirty();
          renderAll();
        });
      };
    }

    el.crop = el.crop || { scale: 1, offsetX: 0, offsetY: 0 };
    const cScale = document.getElementById("inspCropScale");
    const cX = document.getElementById("inspCropX");
    const cY = document.getElementById("inspCropY");
    if (cScale) cScale.oninput = () => { el.crop.scale = Number(cScale.value); markDirty(); renderCanvas(); renderInspector(); };
    if (cX) cX.oninput = () => { el.crop.offsetX = Number(cX.value); markDirty(); renderCanvas(); renderInspector(); };
    if (cY) cY.oninput = () => { el.crop.offsetY = Number(cY.value); markDirty(); renderCanvas(); renderInspector(); };

    document.getElementById("inspDupBtn").onclick = () => duplicateSelectedElement();
    document.getElementById("inspDelBtn").onclick = () => deleteSelectedElement();
  }

  // --- TOPBAR & SIDEBAR NAVIGATION ---
  document.getElementById("modeDesktopBtn").onclick = () => { mode = "desktop"; renderAll(); };
  document.getElementById("modeMobileBtn").onclick = () => { mode = "mobile"; renderAll(); };
  document.getElementById("previewToggleBtn").onclick = () => { previewMode = !previewMode; renderAll(); };
  document.getElementById("saveChangesTopBtn").onclick = () => saveChanges(false);
  document.getElementById("publishTopBtn").onclick = () => publishWebsite();

  document.getElementById("addSectionBtn").onclick = () => addSection();
  document.getElementById("addButtonBtn").onclick = () => addElement("button");
  document.getElementById("addCardBtn").onclick = () => addElement("card");

  mobileMenuToggle.addEventListener("click", () => {
    sidebar.classList.toggle("mobile-open");
  });

  sidebarNav.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;

    const panel = btn.getAttribute("data-panel");
    const action = btn.getAttribute("data-action");

    if (panel) {
      activePanel = panel;
      sidebarNav.querySelectorAll(".nav-item[data-panel]").forEach((b) => {
        b.classList.toggle("active", b.getAttribute("data-panel") === panel);
      });
      renderSidebarPanel();
    }

    if (action === "add-image") {
      triggerFileUpload((uploaded) => addElement("image", { src: uploaded.url, alt: uploaded.originalName || "Uploaded image" }));
    } else if (action === "add-video") {
      triggerFileUpload((uploaded) => addElement("video", { src: uploaded.url, videoType: "upload" }));
    } else if (action === "mode-desktop") {
      mode = "desktop";
      renderAll();
    } else if (action === "mode-mobile") {
      mode = "mobile";
      renderAll();
    } else if (action === "toggle-preview") {
      previewMode = !previewMode;
      renderAll();
    } else if (action === "save-changes") {
      saveChanges(false);
    }

    if (window.innerWidth <= 980) {
      sidebar.classList.remove("mobile-open");
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && previewMode) {
      previewMode = false;
      renderAll();
    }
  });

  checkAuthAndBoot();
})();
