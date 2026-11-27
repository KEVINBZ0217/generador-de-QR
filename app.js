/* Qrea: genera códigos QR estáticos en el navegador. Sin servidor ni base de datos. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  // ---------- Almacenamiento local (opcional: si falla, la app sigue funcionando) ----------
  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw == null ? fallback : JSON.parse(raw);
      } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* sin almacenamiento */ }
    },
  };

  // ---------- Datos ----------
  const PALETTES = [
    { name: "Tinta",     dot: "#1B1F4B", bg: "#FFFFFF" },
    { name: "Cobalto",   dot: "#3A3EF0", bg: "#FFFFFF" },
    { name: "Chicle",    dot: "#C2186B", bg: "#FFF0F6" },
    { name: "Bosque",    dot: "#0F6B4F", bg: "#ECFBF4" },
    { name: "Atardecer", dot: "#B23A16", bg: "#FFF6E0" },
    { name: "Uva",       dot: "#5B21B6", bg: "#F3EEFF" },
    { name: "Neón",      dot: "#3A3EF0", dot2: "#FF4F9A", bg: "#FFFFFF", gradient: true },
    { name: "Fuego",     dot: "#C2186B", dot2: "#E07A00", bg: "#FFFBEF", gradient: true },
  ];

  const DOT_STYLES = [
    { id: "square",         label: "Cuadrados" },
    { id: "rounded",        label: "Redondeados" },
    { id: "dots",           label: "Puntos" },
    { id: "classy-rounded", label: "Elegante" },
    { id: "extra-rounded",  label: "Suaves" },
  ];

  const CORNER_STYLES = [
    { id: "square",  label: "Cuadradas",   square: "square",        dot: "square" },
    { id: "rounded", label: "Redondeadas", square: "extra-rounded", dot: "square" },
    { id: "circle",  label: "Círculos",    square: "dot",           dot: "dot" },
  ];

  // Colores pensados para leerse bien sobre fondo blanco
  const PLATFORMS = [
    { name: "YouTube",     short: "YT",  color: "#E00000", test: (h) => /(^|\.)(youtube\.com|youtu\.be)$/.test(h) },
    { name: "Instagram",   short: "IG",  color: "#C13584", test: (h) => /(^|\.)(instagram\.com|instagr\.am)$/.test(h) },
    { name: "TikTok",      short: "TT",  color: "#161823", test: (h) => /(^|\.)tiktok\.com$/.test(h) },
    { name: "WhatsApp",    short: "WA",  color: "#128C7E", test: (h) => /(^|\.)(whatsapp\.com|wa\.me)$/.test(h) },
    { name: "Facebook",    short: "FB",  color: "#1877F2", test: (h) => /(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(h) },
    { name: "X",           short: "X",   color: "#14171A", test: (h) => /(^|\.)(x\.com|twitter\.com)$/.test(h) },
    { name: "LinkedIn",    short: "in",  color: "#0A66C2", test: (h) => /(^|\.)(linkedin\.com|lnkd\.in)$/.test(h) },
    { name: "Spotify",     short: "SP",  color: "#138A3E", test: (h) => /(^|\.)(spotify\.com|spotify\.link)$/.test(h) },
    { name: "GitHub",      short: "GH",  color: "#24292F", test: (h) => /(^|\.)github\.com$/.test(h) },
    { name: "Google Maps", short: "MAP", color: "#1A73E8", test: (h, p) => /^maps\.app\.goo\.gl$|^goo\.gl$/.test(h) || (/(^|\.)google\.[a-z.]+$/.test(h) && p.startsWith("/maps")) || /^maps\.google\./.test(h) },
    { name: "Twitch",      short: "TW",  color: "#9146FF", test: (h) => /(^|\.)twitch\.tv$/.test(h) },
    { name: "Telegram",    short: "TG",  color: "#1C7DB0", test: (h) => /(^|\.)(t\.me|telegram\.org|telegram\.me)$/.test(h) },
    { name: "Pinterest",   short: "P",   color: "#E60023", test: (h) => /(^|\.)(pinterest\.[a-z.]+|pin\.it)$/.test(h) },
    { name: "Discord",     short: "DC",  color: "#5865F2", test: (h) => /(^|\.)(discord\.gg|discord\.com)$/.test(h) },
    { name: "Linktree",    short: "LT",  color: "#2B7A4B", test: (h) => /(^|\.)linktr\.ee$/.test(h) },
    { name: "Google Drive",short: "GD",  color: "#1A73E8", test: (h) => /^(drive|docs)\.google\.com$/.test(h) },
  ];

  const PLACEHOLDER_DATA = "https://qrea.netlify.app";
  const PREVIEW_SIZE = 600;
  const MAX_HISTORY = 8;

  // ---------- Estado ----------
  const defaults = {
    dot: "#1B1F4B", dot2: "#FF4F9A", bg: "#FFFFFF", gradient: false,
    dotStyle: "rounded", corner: "rounded", size: 1024,
  };
  const state = Object.assign({}, defaults, store.get("qrea:style", {}), {
    logo: null,       // dataURL de la imagen subida
    link: null,       // resultado de normalizar el link
    platform: null,
  });

  // ---------- Elementos ----------
  const el = {
    input: $("urlInput"), field: $("urlField"), hint: $("urlHint"), clear: $("clearInput"),
    badge: $("platformBadge"), qr: $("qr"), card: $("card"), stage: $("stage"), caption: $("caption"),
    palettes: $("palettes"), dotColor: $("dotColor"), dotColor2: $("dotColor2"), dotColor2Wrap: $("dotColor2Wrap"),
    bgColor: $("bgColor"), gradient: $("gradientToggle"), platformColor: $("usePlatformColor"), warn: $("contrastWarn"),
    dotStyles: $("dotStyles"), cornerStyles: $("cornerStyles"),
    logoInput: $("logoInput"), logoDrop: $("logoDrop"), logoThumb: $("logoThumb"), logoLabel: $("logoLabel"), removeLogo: $("removeLogo"),
    size: $("sizeSelect"), png: $("downloadPng"), svg: $("downloadSvg"), copy: $("copyImg"), open: $("openLink"),
    history: $("history"), historyList: $("historyList"), clearHistory: $("clearHistory"),
    toast: $("toast"), theme: $("themeToggle"),
  };
  const badgeDefault = el.badge.innerHTML;

  // ---------- Utilidades ----------
  function normalizeLink(raw) {
    let value = raw.trim();
    if (!value) return { state: "empty" };
    if (/\s/.test(value)) {
      return { state: "invalid", message: "El link no puede tener espacios. Revisa que lo hayas copiado completo." };
    }
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) value = "https://" + value.replace(/^\/+/, "");

    let url;
    try { url = new URL(value); } catch {
      return { state: "invalid", message: "Eso no parece un link. Prueba con algo como instagram.com/tu_cuenta." };
    }
    if (!/^https?:$/.test(url.protocol)) {
      return { state: "invalid", message: "Usa un link que empiece con http:// o https://." };
    }
    const host = url.hostname.toLowerCase();
    const looksReal = host === "localhost" || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || /\.[a-z]{2,}$/i.test(host) || /\.xn--[a-z0-9-]+$/i.test(host);
    if (!looksReal) {
      return { state: "invalid", message: "Falta la terminación del sitio, como .com, .co o .net." };
    }
    const cleanHost = host.replace(/^www\./, "");
    const rest = (url.pathname === "/" ? "" : url.pathname) + url.search + url.hash;
    return { state: "valid", href: url.href, host: cleanHost, display: cleanHost + rest, path: url.pathname };
  }

  function detectPlatform(link) {
    if (!link || link.state !== "valid") return null;
    return PLATFORMS.find((p) => p.test(link.host, link.path)) || null;
  }

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function luminance(hex) {
    const [r, g, b] = hexToRgb(hex).map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function contrast(a, b) {
    const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (l1 + 0.05) / (l2 + 0.05);
  }

  function slug(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "codigo";
  }

  let toastTimer;
  function toast(message, isError = false) {
    el.toast.textContent = message;
    el.toast.classList.toggle("is-error", isError);
    el.toast.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("is-show"), 2600);
  }

  function restartAnimation(node, cls) {
    node.classList.remove(cls);
    void node.offsetWidth; // fuerza reinicio de la animación
    node.classList.add(cls);
  }

  // ---------- QR ----------
  function qrOptions(size, data, type) {
    const fill = state.gradient
      ? { gradient: { type: "linear", rotation: Math.PI / 4, colorStops: [{ offset: 0, color: state.dot }, { offset: 1, color: state.dot2 }] } }
      : { color: state.dot };
    const corner = CORNER_STYLES.find((c) => c.id === state.corner) || CORNER_STYLES[0];

    const options = {
      width: size,
      height: size,
      type,
      data,
      margin: type === "preview" ? 0 : Math.round(size * 0.06),
      qrOptions: { errorCorrectionLevel: state.logo ? "H" : "Q" },
      dotsOptions: Object.assign({ type: state.dotStyle }, fill),
      cornersSquareOptions: Object.assign({ type: corner.square }, fill),
      cornersDotOptions: Object.assign({ type: corner.dot }, fill),
      backgroundOptions: { color: state.bg },
    };
    if (options.type === "preview") options.type = "svg";
    if (state.logo) {
      options.image = state.logo;
      options.imageOptions = { crossOrigin: "anonymous", margin: Math.round(size * 0.012), imageSize: 0.34, hideBackgroundDots: true };
    }
    return options;
  }

  let lastData = null;
  function render({ animate = "auto" } = {}) {
    const valid = state.link && state.link.state === "valid";
    const data = valid ? state.link.href : PLACEHOLDER_DATA;

    const instance = new QRCodeStyling(qrOptions(PREVIEW_SIZE, data, "preview"));
    el.qr.replaceChildren();
    instance.append(el.qr);

    el.card.style.setProperty("--qr-bg", state.bg);
    el.card.classList.toggle("is-empty", !valid);

    if (valid && animate !== "none") {
      if (data !== lastData) restartAnimation(el.card, "is-scanning");
      else if (animate === "stamp") restartAnimation(el.card, "is-stamp");
    }
    lastData = valid ? data : null;
  }

  let renderQueued = false;
  let pendingAnimate = "auto";
  function scheduleRender(animate = "auto") {
    if (animate === "stamp") pendingAnimate = "stamp";
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      render({ animate: pendingAnimate });
      pendingAnimate = "auto";
    });
  }

  // ---------- Link ----------
  let typingTimer;
  function onLinkInput() {
    el.clear.hidden = !el.input.value;
    clearTimeout(typingTimer);
    typingTimer = setTimeout(applyLink, 140);
  }

  function applyLink() {
    const link = normalizeLink(el.input.value);
    state.link = link;
    const previousPlatform = state.platform;
    state.platform = detectPlatform(link);

    el.field.classList.toggle("is-valid", link.state === "valid");
    el.field.classList.toggle("is-invalid", link.state === "invalid");
    el.input.setAttribute("aria-invalid", link.state === "invalid" ? "true" : "false");
    el.hint.classList.toggle("is-error", link.state === "invalid");
    el.hint.classList.toggle("is-ok", link.state === "valid");

    if (link.state === "empty") {
      el.hint.textContent = "Funciona con cualquier página: Instagram, YouTube, WhatsApp, tu tienda…";
    } else if (link.state === "invalid") {
      el.hint.textContent = link.message;
    } else {
      el.hint.textContent = state.platform
        ? `Link de ${state.platform.name} listo. Al escanearlo se abrirá ${link.host}.`
        : `Listo. Al escanearlo se abrirá ${link.host}.`;
    }

    updateBadge(previousPlatform);
    updatePlatformColorButton();
    updateActions();
    scheduleRender();
  }

  function updateBadge(previous) {
    const p = state.platform;
    if (p) {
      el.badge.textContent = p.short;
      el.badge.style.setProperty("--badge", p.color);
      el.badge.style.setProperty("--badge-ink", "#FFFFFF");
    } else {
      el.badge.innerHTML = badgeDefault;
      el.badge.style.removeProperty("--badge");
      el.badge.style.removeProperty("--badge-ink");
    }
    if (p !== previous) restartAnimation(el.badge, "is-pop");
  }

  function updatePlatformColorButton() {
    const p = state.platform;
    const alreadyUsing = p && !state.gradient && state.dot.toLowerCase() === p.color.toLowerCase();
    el.platformColor.hidden = !p || alreadyUsing;
    if (p) {
      el.platformColor.innerHTML = "";
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.setProperty("--c", p.color);
      el.platformColor.append(dot, `Usar el color de ${p.name}`);
    }
  }

  function updateActions() {
    const valid = state.link && state.link.state === "valid";
    el.png.disabled = el.svg.disabled = el.copy.disabled = !valid;
    el.open.setAttribute("aria-disabled", valid ? "false" : "true");
    el.open.href = valid ? state.link.href : "#";
    el.caption.textContent = valid ? `Abre ${state.link.display}` : "Esperando un link";
    el.caption.title = valid ? state.link.href : "";
  }

  // ---------- Estilo ----------
  function saveStyle() {
    const { dot, dot2, bg, gradient, dotStyle, corner, size } = state;
    store.set("qrea:style", { dot, dot2, bg, gradient, dotStyle, corner, size });
  }

  function syncStyleControls() {
    el.dotColor.value = state.dot;
    el.dotColor2.value = state.dot2;
    el.bgColor.value = state.bg;
    el.gradient.checked = state.gradient;
    el.dotColor2Wrap.hidden = !state.gradient;
    el.size.value = String(state.size);

    el.palettes.querySelectorAll(".swatch").forEach((btn, i) => {
      const p = PALETTES[i];
      const match = p.dot.toLowerCase() === state.dot.toLowerCase() && p.bg.toLowerCase() === state.bg.toLowerCase() &&
        !!p.gradient === state.gradient && (!p.gradient || p.dot2.toLowerCase() === state.dot2.toLowerCase());
      btn.setAttribute("aria-checked", match ? "true" : "false");
      btn.tabIndex = match ? 0 : -1;
    });
    if (!el.palettes.querySelector('[aria-checked="true"]')) el.palettes.querySelector(".swatch").tabIndex = 0;

    markRadio(el.dotStyles, state.dotStyle);
    markRadio(el.cornerStyles, state.corner);
    checkContrast();
    updatePlatformColorButton();
  }

  function markRadio(group, value) {
    group.querySelectorAll("[role=radio]").forEach((btn) => {
      const on = btn.dataset.value === value;
      btn.setAttribute("aria-checked", on ? "true" : "false");
      btn.tabIndex = on ? 0 : -1;
    });
  }

  function checkContrast() {
    const colors = state.gradient ? [state.dot, state.dot2] : [state.dot];
    const worst = Math.min(...colors.map((c) => contrast(c, state.bg)));
    const inverted = colors.some((c) => luminance(c) > luminance(state.bg));
    if (worst < 3) {
      el.warn.textContent = "Poco contraste entre el código y el fondo: algunos celulares no podrán leerlo. Usa un color más oscuro para el código o un fondo más claro.";
      el.warn.hidden = false;
    } else if (inverted) {
      el.warn.textContent = "El código es más claro que el fondo. Muchos lectores solo reconocen códigos oscuros sobre fondo claro.";
      el.warn.hidden = false;
    } else {
      el.warn.hidden = true;
    }
  }

  function setStyle(patch, animate = "stamp") {
    Object.assign(state, patch);
    saveStyle();
    syncStyleControls();
    scheduleRender(animate);
  }

  // Dibujitos para los botones de forma
  const SAMPLE = [1, 1, 0, 1, 0, 1, 0, 1, 1];
  function dotIcon(style) {
    const cells = SAMPLE.map((on, i) => {
      if (!on) return "";
      const x = (i % 3) * 11 + 1, y = Math.floor(i / 3) * 11 + 1, s = 10;
      if (style === "dots") return `<circle cx="${x + 5}" cy="${y + 5}" r="4.6"/>`;
      if (style === "rounded") return `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="3"/>`;
      if (style === "extra-rounded") return `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="5"/>`;
      if (style === "classy-rounded") return `<path d="M${x + 5} ${y}h5v5a5 5 0 0 1-5 5h-5v-5a5 5 0 0 1 5-5z"/>`;
      return `<rect x="${x}" y="${y}" width="${s}" height="${s}"/>`;
    }).join("");
    return `<svg viewBox="0 0 34 34" aria-hidden="true">${cells}</svg>`;
  }
  function cornerIcon(style) {
    if (style.id === "circle") {
      return `<svg viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="14" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="17" cy="17" r="6.5"/></svg>`;
    }
    const rx = style.id === "rounded" ? 9 : 0;
    const irx = style.id === "rounded" ? 2 : 0;
    return `<svg viewBox="0 0 34 34" aria-hidden="true"><rect x="3.5" y="3.5" width="27" height="27" rx="${rx}" fill="none" stroke="currentColor" stroke-width="5"/><rect x="11" y="11" width="12" height="12" rx="${irx}"/></svg>`;
  }

  function buildControls() {
    PALETTES.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "swatch";
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-label", p.name);
      btn.title = p.name;
      if (p.gradient) {
        btn.style.background = `linear-gradient(135deg, ${p.dot}, ${p.dot2})`;
      } else {
        btn.style.setProperty("--a", p.dot);
        btn.style.setProperty("--b", p.bg);
      }
      btn.addEventListener("click", () => setStyle({ dot: p.dot, bg: p.bg, gradient: !!p.gradient, dot2: p.dot2 || state.dot2 }));
      el.palettes.append(btn);
    });

    DOT_STYLES.forEach((s) => el.dotStyles.append(radioButton(s.id, s.label, dotIcon(s.id), () => setStyle({ dotStyle: s.id }))));
    CORNER_STYLES.forEach((s) => el.cornerStyles.append(radioButton(s.id, s.label, cornerIcon(s), () => setStyle({ corner: s.id }))));

    [el.palettes, el.dotStyles, el.cornerStyles].forEach(enableArrowKeys);
  }

  function radioButton(value, label, icon, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "seg";
    btn.dataset.value = value;
    btn.setAttribute("role", "radio");
    btn.innerHTML = `${icon}<span>${label}</span>`;
    btn.addEventListener("click", onClick);
    return btn;
  }

  function enableArrowKeys(group) {
    group.addEventListener("keydown", (e) => {
      const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      if (!(e.key in keys)) return;
      const items = [...group.querySelectorAll("[role=radio]")];
      const index = items.indexOf(document.activeElement);
      if (index < 0) return;
      e.preventDefault();
      const next = items[(index + keys[e.key] + items.length) % items.length];
      next.focus();
      next.click();
    });
  }

  // ---------- Logo ----------
  function loadLogo(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast("Ese archivo no es una imagen. Usa PNG, JPG o SVG.", true); return; }
    if (file.size > 3 * 1024 * 1024) { toast("La imagen pesa más de 3 MB. Usa una más liviana.", true); return; }
    const reader = new FileReader();
    reader.onload = () => {
      state.logo = reader.result;
      el.logoThumb.innerHTML = "";
      const img = document.createElement("img");
      img.src = state.logo;
      img.alt = "";
      el.logoThumb.append(img);
      el.logoLabel.textContent = file.name.length > 28 ? file.name.slice(0, 25) + "…" : file.name;
      el.removeLogo.hidden = false;
      scheduleRender("stamp");
      toast("Logo agregado");
    };
    reader.onerror = () => toast("No se pudo leer la imagen. Prueba con otra.", true);
    reader.readAsDataURL(file);
  }

  const uploadIcon = el.logoThumb.innerHTML;
  function removeLogo() {
    state.logo = null;
    el.logoInput.value = "";
    el.logoThumb.innerHTML = uploadIcon;
    el.logoLabel.textContent = "Subir imagen";
    el.removeLogo.hidden = true;
    scheduleRender("stamp");
    toast("Logo quitado");
  }

  // ---------- Exportar ----------
  function fileName() {
    return "qr-" + slug(state.link.display);
  }

  async function download(ext) {
    if (!state.link || state.link.state !== "valid") return;
    try {
      const size = Number(state.size) || 1024;
      const instance = new QRCodeStyling(qrOptions(size, state.link.href, ext === "svg" ? "svg" : "canvas"));
      await instance.download({ name: fileName(), extension: ext });
      toast(ext === "svg" ? "SVG descargado" : "PNG descargado");
      addToHistory();
    } catch (err) {
      console.error(err);
      toast("No se pudo descargar el QR. Inténtalo de nuevo.", true);
    }
  }

  async function copyImage() {
    if (!state.link || state.link.state !== "valid") return;
    if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
      toast("Tu navegador no permite copiar imágenes. Usa Descargar PNG.", true);
      return;
    }
    try {
      const instance = new QRCodeStyling(qrOptions(Number(state.size) || 1024, state.link.href, "canvas"));
      const blob = instance.getRawData("png").then((b) => (b instanceof Blob ? b : new Blob([b], { type: "image/png" })));
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      toast("Imagen copiada. Pégala donde quieras.");
      addToHistory();
    } catch (err) {
      console.error(err);
      toast("No se pudo copiar la imagen. Usa Descargar PNG.", true);
    }
  }

  // ---------- Historial ----------
  let history = store.get("qrea:history", []);
  if (!Array.isArray(history)) history = [];

  async function addToHistory() {
    const link = state.link;
    let thumb = "";
    try {
      const instance = new QRCodeStyling(Object.assign(qrOptions(120, link.href, "canvas"), { margin: 6 }));
      const blob = await instance.getRawData("png");
      thumb = await new Promise((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => resolve("");
        r.readAsDataURL(blob);
      });
    } catch { /* sin miniatura */ }

    const { dot, dot2, bg, gradient, dotStyle, corner } = state;
    const entry = {
      href: link.href, display: link.display, platform: state.platform ? state.platform.name : null,
      color: state.platform ? state.platform.color : dot,
      style: { dot, dot2, bg, gradient, dotStyle, corner }, thumb, at: Date.now(),
    };
    history = [entry, ...history.filter((h) => h.href !== entry.href)].slice(0, MAX_HISTORY);
    store.set("qrea:history", history);
    renderHistory();
  }

  function renderHistory() {
    el.history.hidden = history.length === 0;
    el.historyList.replaceChildren(...history.map((h) => {
      const li = document.createElement("li");
      li.className = "history__item";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "history__btn";
      btn.style.setProperty("--c", h.color || "#3A3EF0");
      btn.title = `Volver a usar ${h.href}`;

      const thumb = document.createElement("span");
      thumb.className = "history__thumb";
      if (h.thumb) {
        const img = document.createElement("img");
        img.src = h.thumb;
        img.alt = "";
        thumb.append(img);
      }
      const meta = document.createElement("span");
      meta.className = "history__meta";
      const strong = document.createElement("strong");
      strong.textContent = h.platform || h.display.split("/")[0];
      const small = document.createElement("small");
      small.textContent = h.display;
      meta.append(strong, small);
      btn.append(thumb, meta);

      btn.addEventListener("click", () => {
        Object.assign(state, h.style);
        saveStyle();
        syncStyleControls();
        el.input.value = h.href;
        el.clear.hidden = false;
        applyLink();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      li.append(btn);
      return li;
    }));
  }

  // ---------- Tema ----------
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    el.theme.setAttribute("aria-label", theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
    document.querySelector('meta[name="theme-color"]').setAttribute("content", theme === "dark" ? "#10133A" : "#3A3EF0");
  }

  // ---------- Inclinación 3D de la tarjeta con el mouse ----------
  function enableTilt() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    el.stage.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || reduce.matches) return;
      const r = el.card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.card.classList.add("is-tracking");
      el.card.style.setProperty("--ry", `${(x * 14).toFixed(2)}deg`);
      el.card.style.setProperty("--rx", `${(-y * 14).toFixed(2)}deg`);
    });
    el.stage.addEventListener("pointerleave", () => {
      el.card.classList.remove("is-tracking");
      el.card.style.setProperty("--rx", "0deg");
      el.card.style.setProperty("--ry", "0deg");
    });
  }

  // ---------- Eventos ----------
  function bindEvents() {
    el.input.addEventListener("input", onLinkInput);
    el.input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { clearTimeout(typingTimer); applyLink(); }
    });
    el.input.addEventListener("blur", () => {
      // Muestra el link completo (con https://) cuando el usuario termina de escribir
      if (state.link && state.link.state === "valid" && el.input.value.trim() !== state.link.href) {
        el.input.value = state.link.href.replace(/\/$/, "");
      }
    });
    el.clear.addEventListener("click", () => {
      el.input.value = "";
      el.clear.hidden = true;
      applyLink();
      el.input.focus();
    });

    el.dotColor.addEventListener("input", () => setStyle({ dot: el.dotColor.value }, "none"));
    el.dotColor2.addEventListener("input", () => setStyle({ dot2: el.dotColor2.value }, "none"));
    el.bgColor.addEventListener("input", () => setStyle({ bg: el.bgColor.value }, "none"));
    el.gradient.addEventListener("change", () => setStyle({ gradient: el.gradient.checked }));
    el.platformColor.addEventListener("click", () => {
      if (state.platform) setStyle({ dot: state.platform.color, bg: "#FFFFFF", gradient: false });
    });

    el.logoInput.addEventListener("change", () => loadLogo(el.logoInput.files[0]));
    el.removeLogo.addEventListener("click", removeLogo);
    ["dragenter", "dragover"].forEach((type) => el.logoDrop.addEventListener(type, (e) => {
      e.preventDefault();
      el.logoDrop.classList.add("is-drag");
    }));
    ["dragleave", "drop"].forEach((type) => el.logoDrop.addEventListener(type, (e) => {
      e.preventDefault();
      el.logoDrop.classList.remove("is-drag");
    }));
    el.logoDrop.addEventListener("drop", (e) => loadLogo(e.dataTransfer.files[0]));

    el.size.addEventListener("change", () => { state.size = Number(el.size.value); saveStyle(); });
    el.png.addEventListener("click", () => download("png"));
    el.svg.addEventListener("click", () => download("svg"));
    el.copy.addEventListener("click", copyImage);
    el.open.addEventListener("click", (e) => {
      if (el.open.getAttribute("aria-disabled") === "true") e.preventDefault();
    });

    el.clearHistory.addEventListener("click", () => {
      history = [];
      store.set("qrea:history", history);
      renderHistory();
      toast("Historial borrado");
    });

    el.theme.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      applyTheme(next);
      store.set("qrea:theme", next);
    });
  }

  // ---------- Inicio ----------
  function init() {
    if (typeof QRCodeStyling === "undefined") {
      el.hint.textContent = "No se pudo cargar el generador. Recarga la página.";
      el.hint.classList.add("is-error");
      return;
    }
    applyTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    buildControls();
    syncStyleControls();
    bindEvents();
    enableTilt();
    renderHistory();
    updateActions();
    render({ animate: "none" });

    // Permite abrir la página con un link ya cargado: ?link=instagram.com/usuario
    const preset = new URLSearchParams(location.search).get("link");
    if (preset) {
      el.input.value = preset;
      el.clear.hidden = false;
      applyLink();
    }
  }

  init();
})();
