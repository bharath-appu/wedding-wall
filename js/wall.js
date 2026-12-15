/* ============================================================
   THE DEPTH WALL
   A faithful recreation of the Catchlight depth wall:
   three eased layers, slow drift, edge steer, mouse look,
   hover scrub, depth blur, ambient glow, grain and minimap.
   ============================================================ */

(function () {
  const cfg = window.WEDDING;
  const wall = document.getElementById("wall");
  if (!cfg || !wall) return;

  const reduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canHover =
    !window.matchMedia ||
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const settings = Object.assign(
    {
      paper: "#9D9B95",
      look: 0.34,
      steer: 200,
      glow: 0.5,
      spread: 2.4,
      veil: 0.16,
      startX: -148,
      startY: -12,
      autoSpeed: 260,
    },
    cfg.wall || {},
  );

  const stage = wall.querySelector(".wall-stage");
  document.title = `${cfg.displayName} — ${cfg.date}`;

  const nameText = wall.querySelector(".wall-name-text");
  const nameGlass = wall.querySelector(".wall-name-glass");
  const hint = document.querySelector(".wall-hint");
  const nav = wall.querySelector(".wall-nav");
  const navCanvas = nav ? nav.querySelector("canvas") : null;
  const glowCanvas = wall.querySelector(".wall-glow");
  const glowCtx = glowCanvas ? glowCanvas.getContext("2d") : null;
  const autoBtn = document.querySelector(".wall-auto");

  wall.style.background = settings.paper;

  const esc = (value) =>
    String(value == null ? "" : value).replace(
      /[&<>"]/g,
      (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch],
    );

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const mod = (value, span) => ((value % span) + span) % span;
  const hash = (value) => {
    const x = Math.sin(value * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  /* Name */
  const nameParts =
    Array.isArray(settings.name) && settings.name.length
      ? settings.name.filter(Boolean)
      : (() => {
          const words = String(cfg.displayName || "The Wedding")
            .trim()
            .split(/\s+/);
          const first = words.shift() || "";
          return words.length ? [first, words.join(" ")] : [first];
        })();

  nameText.innerHTML = nameParts.map((part) => `<span>${esc(part)}</span>`).join("");
  nameGlass.innerHTML = nameText.innerHTML;
  nameText.setAttribute("aria-label", cfg.displayName || nameParts.join(" "));
  nameGlass.setAttribute("aria-hidden", "true");

  /* Layer plan */
  const jitter = [
    [-3, -5],
    [2, 4],
    [-1, 6],
    [3, -3],
    [-3, 2],
    [1, -6],
    [3, 5],
    [-2, -2],
  ];

  const total = cfg.photos.length;
  const all = cfg.photos.map((_, index) => index);
  // Repeat the full set so the wall feels endless and every photo appears.
  const repeat = (arr, n) => {
    const out = [];
    for (let i = 0; i < n; i += 1) out.push(arr[i % arr.length]);
    return out;
  };
  const shuffle = (arr, seed) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(hash(seed + i * 1.7) * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  const nearPicks = shuffle(repeat(all, Math.max(8, Math.ceil(total * 0.35))), 11);
  const midPicks = shuffle(repeat(all, Math.max(16, total)), 23);
  const farPicks = shuffle(repeat(all, Math.max(12, Math.ceil(total * 0.6))), 37);

  const layerPlan = [
    {
      key: "far",
      speed: 0.55,
      z: 1,
      blur: 2.6,
      rows: 2,
      cellW: 58,
      cellH: 58,
      v: [28, 32, 26, 30],
      w: [20, 22],
      seed: 3,
      picks: farPicks,
    },
    {
      key: "mid",
      speed: 1,
      z: 2,
      blur: 0,
      rows: 2,
      cellW: 60,
      cellH: 72,
      v: [44, 48, 42, 46],
      w: [28, 30],
      seed: 0,
      picks: midPicks,
    },
    {
      key: "near",
      speed: 1.6,
      z: 4,
      blur: 0,
      rows: 2,
      cellW: 96,
      cellH: 110,
      v: [60, 66, 58, 64],
      w: [40, 42],
      seed: 5,
      picks: nearPicks,
    },
  ].filter((layer) => layer.picks.length);

  const baseLayer = layerPlan.find((layer) => layer.key === "mid") || layerPlan[0];

  /* Build tiles */
  const tiles = [];
  const layers = layerPlan.map((layer) => {
    layer.tiles = [];
    layer.picks.forEach((photoIndex, order) => {
      const photo = cfg.photos[photoIndex];
      if (!photo || !photo.frames || !photo.frames.length) return;

      const el = document.createElement("a");
      el.className = "wall-tile";
      el.href = `album.html#${photo.id || `photo-${photoIndex + 1}`}`;
      el.setAttribute(
        "aria-label",
        [photo.title, photo.type, photo.place].filter(Boolean).join(", "),
      );
      el.style.zIndex = String(layer.z);
      if (layer.blur) el.style.setProperty("--b", `${layer.blur}px`);

      const frames = photo.frames;
      const images = frames
        .map(
          (frame, frameIndex) =>
            `<img ${
              frameIndex ? "data-src" : "src"
            }="${esc(frame.src)}" ${
              frameIndex ? "" : 'class="on"'
            } alt="" draggable="false" decoding="async">`,
        )
        .join("");
      const hud = frames.length
        ? `<div class="wall-hud">${
            frames.length > 1
              ? `<div class="wall-segs">${"<i></i>".repeat(
                  frames.length,
                )}</div><span class="wall-num">1/${frames.length}</span>`
              : ""
          }</div>`
        : "";

      el.innerHTML = `<div class="wall-frame">${images}${hud}</div><p class="wall-cap"><b>${esc(
        photo.title,
      )}</b><span>${esc(
        [photo.type, photo.place].filter(Boolean).join(" · "),
      )}</span></p>`;
      stage.appendChild(el);

      const tile = {
        el,
        photo,
        si: photoIndex,
        layer,
        order,
        k: 0,
        z: layer.z,
        imgs: [...el.querySelectorAll("img")],
        frame: el.querySelector(".wall-frame"),
        cap: el.querySelector(".wall-cap"),
        segs: [...el.querySelectorAll(".wall-segs i")],
        num: el.querySelector(".wall-num"),
        ease: 0.045 + 0.075 * hash(order + layer.seed * 17),
        ox: 0,
        oy: 0,
        px: 0,
        py: 0,
        sc: 1,
        x: 0,
        y: 0,
        w: 0,
        h: 0,
        bx: 0,
        by: 0,
        gx: null,
        gy: 0,
        ar: photo.wide ? 1.5 : 0.8,
      };

      if (tile.segs[0]) tile.segs[0].classList.add("on");

      tile.imgs[0].addEventListener("load", () => {
        const img = tile.imgs[0];
        if (!img.naturalWidth) return;
        const ratio = img.naturalWidth / img.naturalHeight;
        if (
          Math.abs(ratio - tile.ar) > 0.04 &&
          (photo.wide ? ratio < 1 : ratio > 1.1)
        ) {
          tile.photo = { ...photo, wide: ratio > 1.1 };
          tile.ar = ratio > 1.1 ? 1.5 : 0.8;
          layout();
        }
      });

      layer.tiles.push(tile);
      tiles.push(tile);
    });
    return layer;
  });

  /* Geometry */
  let W = 1440;
  let H = 1000;
  let k = 10;
  let origin = { left: 0, top: 0 };
  let travel = { x: settings.startX * 10, y: settings.startY * 10 };
  let looked = { x: 0, y: 0 };
  const mouse = { x: 0, y: 0, in: false, fine: true };
  let hovered = null;
  let dragging = null;
  let mapDragging = false;
  let suppressClick = 0;
  let ready = false;
  let running = true;
  let last = performance.now();
  let glowW = 1;
  let glowH = 1;
  let glowAlpha = 0;
  const thumbCache = new Map();
  let mapDpr = 1;

  const drift = { x: -12, y: -5 };
  const autoDir = { x: -0.93, y: -0.37 };
  let auto = !reduced;
  let autoBlend = 0;

  function steerCurve(value) {
    if (value < 0.14) return -(((0.14 - value) / 0.14) ** 2);
    if (value > 0.86) return ((value - 0.86) / 0.14) ** 2;
    return 0;
  }

  function lookFrom(x, y) {
    return {
      x: (0.5 - x / W) * settings.look * W,
      y: (0.5 - y / H) * settings.look * 0.8 * H,
    };
  }

  function fitName() {
    nameText.style.fontSize = "";
    nameGlass.style.fontSize = "";
    const size = parseFloat(getComputedStyle(nameText).fontSize);
    const width = nameText.getBoundingClientRect().width;
    const limit = W * (W < 760 ? 0.9 : 0.62);
    if (width > limit && width > 0) {
      const next = `${((size * limit) / width).toFixed(1)}px`;
      nameText.style.fontSize = next;
      nameGlass.style.fontSize = next;
    }
  }

  function makeMask() {
    const box = nameText.getBoundingClientRect();
    const style = getComputedStyle(nameText);
    const dpr = window.devicePixelRatio || 1;
    if (!box.width) return;

    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(box.width * dpr);
    canvas.height = Math.ceil(box.height * dpr);
    const context = canvas.getContext("2d");
    context.scale(dpr, dpr);
    context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    if ("letterSpacing" in context) context.letterSpacing = style.letterSpacing;
    context.textBaseline = "alphabetic";
    context.fillStyle = "#000";

    const children = nameText.children.length
      ? [...nameText.children]
      : [nameText];
    const lineHeight =
      parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 0.82;

    children.forEach((child) => {
      const rect = child.getBoundingClientRect();
      const text = (child.textContent || "").replace(/\s+/g, " ").trim();
      if (!text) return;
      const metrics = context.measureText(text);
      const ascent =
        metrics.fontBoundingBoxAscent || parseFloat(style.fontSize) * 0.8;
      const descent =
        metrics.fontBoundingBoxDescent || parseFloat(style.fontSize) * 0.2;
      const y =
        rect.top -
        box.top +
        (lineHeight - (ascent + descent)) / 2 +
        ascent;
      context.fillText(text, rect.left - box.left, y);
    });

    try {
      const url = `url(${canvas.toDataURL()})`;
      nameGlass.style.webkitMaskImage = url;
      nameGlass.style.maskImage = url;
      nameGlass.classList.add("ready");
    } catch {
      nameGlass.classList.remove("ready");
    }
  }

  function layout() {
    const rect = wall.getBoundingClientRect();
    W = wall.clientWidth || innerWidth;
    H = wall.clientHeight || innerHeight;
    k = Math.min(H, W * 1.25) / 100;
    origin = { left: rect.left, top: rect.top };

    for (const layer of layers) {
      const columns = Math.ceil(layer.tiles.length / layer.rows);
      let maxW = 0;
      let maxH = 0;

      layer.tiles.forEach((tile, index) => {
        tile.h =
          (tile.photo.wide
            ? layer.w[index % layer.w.length]
            : layer.v[index % layer.v.length]) * k;
        tile.w = tile.h * (tile.photo.wide ? 1.5 : 0.8);
        maxW = Math.max(maxW, tile.w);
        maxH = Math.max(maxH, tile.h);
        tile.el.style.width = `${tile.w}px`;
        tile.el.style.height = `${tile.h}px`;
      });

      layer.W = Math.max(columns * layer.cellW * k, W + maxW + 8 * k);
      layer.H = Math.max(layer.rows * layer.cellH * k, H + maxH + 8 * k);

      const cellW = layer.W / columns;
      const cellH = layer.H / layer.rows;

      layer.tiles.forEach((tile, index) => {
        const column = index % columns;
        const row = Math.floor(index / columns);
        const offset = jitter[(index + layer.seed) % jitter.length];
        tile.bx =
          (column + 0.5) * cellW + offset[0] * k - tile.w / 2;
        tile.by =
          (row + 0.5) * cellH +
          (column % 2 ? cellH / 2 : 0) +
          offset[1] * k -
          tile.h / 2;
      });
    }

    fitName();
    makeMask();
    sizeGlow();
    drawNav(0);
  }

  function sizeGlow() {
    if (!glowCanvas || !glowCtx) return;
    glowW = Math.ceil((W * 1.24) / 14);
    glowH = Math.ceil((H * 1.24) / 14);
    glowCanvas.width = glowW;
    glowCanvas.height = glowH;
  }

  function setHot(tile) {
    if (hovered === tile) return;
    if (hovered) {
      hovered.el.classList.remove("hot");
      scrub(hovered, 0);
    }
    hovered = tile;
    wall.classList.toggle("on-photo", !!tile);
    updateBlur();
    if (tile) {
      tile.el.classList.add("hot");
      tile.cap.classList.toggle("up", tile.y + tile.h + 44 > H);
      preloadFrames(tile);
    }
  }

  function updateBlur() {
    for (const tile of tiles) {
      let blur;
      if (hovered) {
        if (tile === hovered) blur = 0;
        else if (tile.layer.key === "far") blur = 4.5;
        else if (tile.layer.key === "near") blur = 4;
        else blur = 2.4;
      } else {
        blur = tile.layer.blur;
      }
      tile.el.style.setProperty("--b", `${blur}px`);
    }
  }

  function preloadFrames(tile) {
    tile.imgs.forEach((img) => {
      if (img.dataset.src) {
        img.src = img.dataset.src;
        delete img.dataset.src;
      }
    });
  }

  function scrub(tile, index) {
    const count = tile.imgs.length;
    const kIndex = clamp(index, 0, count - 1);
    tile.imgs.forEach((img, i) => {
      if (img.dataset.src && i === kIndex) {
        img.src = img.dataset.src;
        delete img.dataset.src;
      }
      img.classList.toggle("on", i === kIndex);
    });
    tile.segs.forEach((segment, i) => {
      segment.classList.toggle("on", i === kIndex);
    });
    if (tile.num) tile.num.textContent = `${kIndex + 1}/${count}`;
    tile.k = kIndex;
  }

  function scrubFromPointer() {
    if (!hovered || dragging || paused() || !mouse.fine || !canHover) return;
    const count = hovered.imgs.length;
    if (count < 2) return;
    const index = clamp(
      Math.floor(((mouse.x - hovered.x) / hovered.w) * count),
      0,
      count - 1,
    );
    if (index !== hovered.k) scrub(hovered, index);
  }

  function hitTest(x, y) {
    if (hovered) {
      if (
        x >= hovered.x - 14 &&
        x <= hovered.x + hovered.w + 14 &&
        y >= hovered.y - 14 &&
        y <= hovered.y + hovered.h + 14
      ) {
        return hovered;
      }
    }
    let best = null;
    for (const tile of tiles) {
      if (
        x >= tile.x &&
        x <= tile.x + tile.w &&
        y >= tile.y &&
        y <= tile.y + tile.h &&
        (!best || tile.z > best.z)
      ) {
        best = tile;
      }
    }
    return best;
  }

  function onScreen(tile) {
    return (
      tile.x + tile.w > 0 &&
      tile.x < W &&
      tile.y + tile.h > 0 &&
      tile.y < H
    );
  }

  function paused() {
    return !!(
      (window.WeddingMenu && window.WeddingMenu.isOpen()) ||
      (window.WeddingViewer && window.WeddingViewer.isOpen())
    );
  }

  /* Glow */
  function thumbFor(img) {
    if (!img || !img.complete || !img.naturalWidth || img.dataset.src) {
      return null;
    }
    const cached = thumbCache.get(img.src);
    if (cached) return cached;
    const canvas = document.createElement("canvas");
    canvas.height = 24;
    canvas.width = Math.max(
      8,
      Math.round((24 * img.naturalWidth) / img.naturalHeight),
    );
    try {
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    } catch {
      return null;
    }
    thumbCache.set(img.src, canvas);
    return canvas;
  }

  function drawGlow(dt) {
    if (!glowCtx) return;
    const isPre = wall.classList.contains("pre");
    glowAlpha +=
      (1 - glowAlpha) * (isPre ? 0 : 1 - Math.pow(0.25, Math.max(dt, 0.001)));
    glowCtx.globalAlpha = 1;
    glowCtx.fillStyle = settings.paper;
    glowCtx.fillRect(0, 0, glowW, glowH);
    glowCtx.globalAlpha = settings.glow * glowAlpha;

    const offsetX = W * 0.12;
    const offsetY = H * 0.12;
    const follow = 1 - Math.pow(0.18, Math.max(dt, 0.001));

    for (const tile of tiles) {
      const thumb = thumbFor(tile.imgs[0]);
      if (!thumb) continue;
      const cx = tile.x + tile.w / 2;
      const cy = tile.y + tile.h / 2;
      if (
        tile.gx === null ||
        Math.abs(cx - tile.gx) > W * 0.5 ||
        Math.abs(cy - tile.gy) > H * 0.5
      ) {
        tile.gx = cx;
        tile.gy = cy;
      } else {
        tile.gx += (cx - tile.gx) * follow;
        tile.gy += (cy - tile.gy) * follow;
      }
      const dw = (tile.w * settings.spread) / 14;
      const dh = (tile.h * settings.spread) / 14;
      glowCtx.drawImage(
        thumb,
        (tile.gx + offsetX) / 14 - dw / 2,
        (tile.gy + offsetY) / 14 - dh / 2,
        dw,
        dh,
      );
    }

    if (settings.veil) {
      glowCtx.globalAlpha = settings.veil;
      glowCtx.fillStyle = settings.paper;
      glowCtx.fillRect(0, 0, glowW, glowH);
    }
  }

  /* Minimap */
  function sizeNav() {
    if (!navCanvas) return;
    mapDpr = window.devicePixelRatio || 1;
    navCanvas.width = 62 * mapDpr;
    navCanvas.height = 36 * mapDpr;
    navCanvas.style.width = "62px";
    navCanvas.style.height = "36px";
  }

  function navPoint() {
    return {
      x: mod(W / 2 - (travel.x + looked.x), baseLayer.W),
      y: mod(H / 2 - (travel.y + looked.y), baseLayer.H),
    };
  }

  function drawNav() {
    if (!navCanvas) return;
    const context = navCanvas.getContext("2d");
    context.setTransform(mapDpr, 0, 0, mapDpr, 0, 0);
    context.clearRect(0, 0, 62, 36);
    const point = navPoint();
    const tx = point.x / baseLayer.W;
    const ty = point.y / baseLayer.H;
    context.strokeStyle = "#fff";
    context.fillStyle = "#fff";
    const currentX = Math.round(tx * 6);
    const currentY = Math.round(ty * 3);
    context.lineWidth = 1;
    for (let row = 0; row < 4; row += 1) {
      for (let column = 0; column < 7; column += 1) {
        const x = 4 + column * 9;
        const y = 4 + row * 9.333333333333334;
        if (column === currentX && row === currentY) {
          context.globalAlpha = 1;
          context.fillRect(x - 3, y - 3, 6, 6);
        } else {
          context.globalAlpha = 0.5;
          context.strokeRect(x - 2 + 0.5, y - 2 + 0.5, 4, 4);
        }
      }
    }
    context.globalAlpha = 1;
  }

  function seekNav(clientX, clientY) {
    if (!navCanvas) return;
    const rect = navCanvas.getBoundingClientRect();
    const targetX =
      clamp((clientX - rect.left) / rect.width, 0, 1) * baseLayer.W;
    const targetY =
      clamp((clientY - rect.top) / rect.height, 0, 1) * baseLayer.H;
    const current = navPoint();
    let dx = targetX - current.x;
    let dy = targetY - current.y;
    dx -= Math.round(dx / baseLayer.W) * baseLayer.W;
    dy -= Math.round(dy / baseLayer.H) * baseLayer.H;
    travel.x -= dx;
    travel.y -= dy;
  }

  /* Photographs open in the shared viewer */
  function tileTarget(tile) {
    return {
      el: tile.el,
      si: tile.si,
      context: "wall",
      getRect: () => {
        const rect = tile.el.getBoundingClientRect();
        return {
          x: rect.left,
          y: rect.top,
          w: rect.width,
          h: rect.height,
        };
      },
      restore: (k) => {
        preloadFrames(tile);
        if (typeof k === "number" && k !== tile.k) scrub(tile, k);
      },
    };
  }

  function openTile(tile) {
    if (!tile || !window.WeddingViewer || window.WeddingViewer.isOpen()) {
      return;
    }
    dismissHint();
    preloadFrames(tile);
    const rect = tile.el.getBoundingClientRect();
    const img = tile.imgs[tile.k];
    const ratio =
      img && img.naturalWidth
        ? img.naturalWidth / img.naturalHeight
        : tile.ar;
    window.WeddingViewer.open(tile.si, tile.k, {
      ...tileTarget(tile),
      rect: { x: rect.left, y: rect.top, w: rect.width, h: rect.height },
      ratio,
    });
  }

  /* When the viewer closes on a different photograph, fly back to the
     closest tile of that photograph that is still on screen. */
  function tileForPhoto(si, k) {
    let best = null;
    let bestDistance = Infinity;
    for (const tile of tiles) {
      if (tile.si !== si || !onScreen(tile)) continue;
      const dx = tile.x + tile.w / 2 - W / 2;
      const dy = tile.y + tile.h / 2 - H / 2;
      const distance = dx * dx + dy * dy;
      if (distance < bestDistance) {
        best = tile;
        bestDistance = distance;
      }
    }
    return best;
  }

  if (window.WeddingViewer && window.WeddingViewer.setReturnResolver) {
    window.WeddingViewer.setReturnResolver((si, k) => {
      const tile = tileForPhoto(si, k);
      return tile ? tileTarget(tile) : null;
    });
  }

  /* Mini-map: click or drag to cross the wall */
  if (nav) {
    const endMap = () => {
      mapDragging = false;
    };
    nav.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || paused()) return;
      event.preventDefault();
      event.stopPropagation();
      mapDragging = true;
      dismissHint();
      try {
        nav.setPointerCapture(event.pointerId);
      } catch {
        /* noop */
      }
      seekNav(event.clientX, event.clientY);
    });
    nav.addEventListener("pointermove", (event) => {
      if (!mapDragging) return;
      seekNav(event.clientX, event.clientY);
    });
    nav.addEventListener("pointerup", endMap);
    nav.addEventListener("pointercancel", endMap);
    nav.addEventListener("lostpointercapture", endMap);
  }

  /* Frame loop */
  function step(dt, still) {
    const isPaused = paused();

    if (!isPaused && !dragging && !mapDragging) {
      travel.x += drift.x * dt;
      travel.y += drift.y * dt;

      if (mouse.in && mouse.fine) {
        travel.x -= steerCurve(mouse.x / W) * settings.steer * dt;
        travel.y -= steerCurve(mouse.y / H) * settings.steer * 0.8 * dt;
        const nextLook = lookFrom(mouse.x, mouse.y);
        looked.x = nextLook.x;
        looked.y = nextLook.y;
      }
    }

    /* Auto drift: a faster glide while the Auto pill is on. */
    const autoOn = auto && !isPaused && !dragging && !mapDragging && !still;
    autoBlend +=
      ((autoOn ? 1 : 0) - autoBlend) *
      (1 - Math.pow(0.02, Math.max(dt, 0.001)));
    if (autoBlend > 0.001) {
      travel.x += autoDir.x * settings.autoSpeed * autoBlend * dt;
      travel.y += autoDir.y * settings.autoSpeed * autoBlend * dt;
    }

    for (const tile of tiles) {
      const layer = tile.layer;
      const targetX = (travel.x + looked.x) * layer.speed;
      const targetY = (travel.y + looked.y) * layer.speed;
      const ease = 1 - (1 - tile.ease) ** (Math.max(dt, 0.001) * 60);
      tile.ox += (targetX - tile.ox) * ease;
      tile.oy += (targetY - tile.oy) * ease;

      let x = mod(tile.bx + tile.ox, layer.W);
      let y = mod(tile.by + tile.oy, layer.H);
      if (x > layer.W - tile.w) x -= layer.W;
      if (y > layer.H - tile.h) y -= layer.H;
      tile.x = x;
      tile.y = y;

      if (!still) {
        const velocity = dt
          ? Math.hypot(tile.ox - tile.px, tile.oy - tile.py) / dt
          : 0;
        tile.px = tile.ox;
        tile.py = tile.oy;
        tile.sc +=
          (1 - Math.min(0.05, velocity / 6000) - tile.sc) *
          (1 - 0.004 ** Math.max(dt, 0.001));
      }

      tile.el.style.transform = `translate3d(${x.toFixed(
        1,
      )}px,${y.toFixed(1)}px,0) scale(${tile.sc.toFixed(4)})`;
    }

    if (mouse.in && mouse.fine && !isPaused && !dragging) {
      setHot(hitTest(mouse.x, mouse.y));
      scrubFromPointer();
    } else if (hovered) {
      setHot(null);
    }

    drawGlow(dt);
    drawNav();
  }

  function tick(now) {
    if (!running) return;
    const dt = Math.min(64, now - last) / 1000 || 1 / 60;
    last = now;
    step(dt, false);
    requestAnimationFrame(tick);
  }

  /* Pointer + drag */
  function pointerPosition(event) {
    mouse.x = event.clientX - origin.left;
    mouse.y = event.clientY - origin.top;
    const inside =
      event.clientX >= origin.left &&
      event.clientX <= origin.left + W &&
      event.clientY >= origin.top &&
      event.clientY <= origin.top + H;
    mouse.in =
      inside &&
      wall.contains(event.target) &&
      !(event.target.closest && event.target.closest(".wall-nav"));
    mouse.fine = event.pointerType === "mouse";
  }

  function dismissHint() {
    if (hint) hint.classList.add("dismissed");
  }

  function setAuto(next, options = {}) {
    auto = !!next && !reduced;
    if (!autoBtn) return;
    autoBtn.classList.toggle("is-on", auto);
    autoBtn.setAttribute("aria-pressed", auto ? "true" : "false");
    const label = auto
      ? "Stop the wall drifting"
      : "Let the wall drift by itself";
    autoBtn.setAttribute("aria-label", label);
    autoBtn.title = label;
    if (auto && !options.quiet) dismissHint();
  }

  if (autoBtn) {
    autoBtn.addEventListener("click", () => setAuto(!auto));
  }

  /* The wall drifts on its own from the first visit; the pill turns it off. */
  setAuto(auto, { quiet: true });

  wall.addEventListener(
    "pointermove",
    (event) => {
      pointerPosition(event);
      if (dragging) {
        const dx = event.clientX - dragging.x;
        const dy = event.clientY - dragging.y;
        dragging.moved = Math.max(dragging.moved, Math.hypot(dx, dy));
        if (dragging.moved > 5) wall.classList.add("is-dragging");
        travel.x = dragging.tx + dx;
        travel.y = dragging.ty + dy;
        return;
      }
      scrubFromPointer();
    },
    { passive: true },
  );

  document.documentElement.addEventListener("pointerleave", () => {
    mouse.in = false;
  });

  wall.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || paused() || reduced) return;
    event.preventDefault();
    pointerPosition(event);
    dismissHint();
    dragging = {
      x: event.clientX,
      y: event.clientY,
      tx: travel.x,
      ty: travel.y,
      moved: 0,
      tile: hitTest(mouse.x, mouse.y),
    };
    try {
      wall.setPointerCapture(event.pointerId);
    } catch {
      /* noop */
    }
  });

  function endDrag(event) {
    if (!dragging) return;
    const moved = dragging.moved;
    const wasMap = mapDragging;
    const clicked = dragging.tile;
    dragging = null;
    wall.classList.remove("is-dragging");

    const nextLook = lookFrom(mouse.x, mouse.y);
    travel.x += looked.x - nextLook.x;
    travel.y += looked.y - nextLook.y;
    looked = nextLook;

    if (!wasMap && moved <= 5 && event.type === "pointerup") {
      if (clicked) openTile(clicked);
      suppressClick = performance.now() + 350;
    }
  }

  wall.addEventListener("pointerup", endDrag);
  wall.addEventListener("pointercancel", endDrag);

  wall.addEventListener(
    "click",
    (event) => {
      const tileEl = event.target.closest && event.target.closest(".wall-tile");
      if (tileEl) event.preventDefault();
      if (
        tileEl &&
        (event.detail === 0 || reduced) &&
        performance.now() > suppressClick
      ) {
        const tile = tiles.find((candidate) => candidate.el === tileEl);
        if (tile) openTile(tile);
      }
    },
    { passive: false },
  );

  wall.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      if (paused()) return;
      dismissHint();
      const multiplier = event.deltaMode === 1 ? 32 : 1;
      travel.x -= event.deltaX * multiplier * 0.8;
      travel.y -= event.deltaY * multiplier * 0.8;
    },
    { passive: false },
  );

  window.addEventListener("resize", () => {
    layout();
  });

  /* Initial camera + reveal */
  layout();
  sizeNav();

  /* The mask must be drawn once the display face has actually loaded,
     otherwise the glass copy uses the fallback face and drifts. */
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      fitName();
      makeMask();
    });
  }

  /* Intro (Rowan-style pink camera aperture) */
  const intro = document.getElementById('intro');
  const introName = intro ? intro.querySelector('[data-intro-name]') : null;
  if (introName && cfg.displayName) {
    introName.textContent = cfg.displayName;
  }

  let introStarted = 0;
  let introStart = Promise.resolve();
  if (intro) {
    const sizeIntro = () => {
      const r = Math.ceil(Math.hypot(window.innerWidth, window.innerHeight) / 2 + 6);
      intro.style.setProperty('--r', r + 'px');
    };
    sizeIntro();
    window.addEventListener('resize', sizeIntro, { passive: true });

    introStart = new Promise((resolve) => {
      const begin = () => {
        if (introStarted) return;
        introStarted = performance.now();
        intro.classList.add('play');
        resolve();
      };
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(begin);
        window.setTimeout(begin, 700);
      } else {
        begin();
      }
    });
  }

  function playIntro() {
    if (!intro || reduced) {
      if (intro) intro.remove();
      return Promise.resolve();
    }
    return introStart
      .then(() => new Promise((resolve) => {
        const left = Math.max(0, 1900 - (performance.now() - introStarted));
        window.setTimeout(resolve, left);
      }))
      .then(() => {
        intro.classList.add('focus');
        window.setTimeout(() => intro.remove(), 1900);
      });
  }

  travel = { x: settings.startX * k, y: settings.startY * k };
  looked = { x: 0, y: 0 };
  mouse.x = W / 2;
  mouse.y = H / 2;
  tiles.forEach((tile) => {
    tile.ox = tile.px = travel.x * tile.layer.speed;
    tile.oy = tile.py = travel.y * tile.layer.speed;
  });

  let revealed = false;

  function revealWall(withStagger = true) {
    if (revealed) return;
    revealed = true;
    ready = true;
    fitName();
    makeMask();
    if (withStagger) {
      tiles.forEach((tile) => {
        const distance = Math.hypot(
          tile.x + tile.w / 2,
          H - (tile.y + tile.h / 2),
        );
        const delay = Math.round(distance * 0.4);
        tile.frame.style.transitionDelay = `${delay}ms, 0ms`;
        window.setTimeout(() => {
          tile.frame.style.transitionDelay = "";
        }, delay + 1400);
      });
    }
    wall.classList.remove("pre");
    document.body.classList.remove("is-loading");
    document.body.classList.add("wall-ready");
    document.documentElement.removeAttribute("style");
    window.setTimeout(dismissHint, 11000);
  }

  if (reduced) {
    step(1 / 60, true);
    revealWall(false);
    drawNav();
  } else {
    requestAnimationFrame((now) => {
      last = now;
      tick(now);
    });

    const firstImages = tiles.slice(0, 18).map((tile) => tile.imgs[0]);
    const fontReady = document.fonts ? document.fonts.ready : Promise.resolve();

    Promise.race([
      Promise.all([
        fontReady,
        ...firstImages.map((img) => {
          if (img.complete) return Promise.resolve();
          if (img.decode) return img.decode().catch(() => {});
          return new Promise((resolve) => {
            img.addEventListener("load", resolve, { once: true });
            img.addEventListener("error", resolve, { once: true });
          });
        }),
      ]),
      new Promise((resolve) => window.setTimeout(resolve, 2500)),
    ])
      .then(() => playIntro())
      .catch(() => {})
      .then(() => {
        // Reveal even if the tab lost focus while the intro was playing;
        // rAF is deferred until the page is visible again, so this is safe.
        requestAnimationFrame(() => revealWall());
      });

    // Hard failsafe: never leave the wall hidden behind a stalled intro.
    window.setTimeout(() => {
      if (revealed) return;
      const stuck = document.getElementById("intro");
      if (stuck) stuck.remove();
      revealWall(false);
    }, 8000);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      running = false;
    } else if (!reduced) {
      running = true;
      last = performance.now();
      requestAnimationFrame((now) => {
        last = now;
        tick(now);
      });
      // If the intro is already gone, make sure the wall is not left in
      // its hidden pre-reveal state (for example after a background tab).
      if (!document.getElementById("intro")) revealWall();
    }
  });

  window.__weddingWall = {
    wall,
    tiles,
    travel,
    get ready() {
      return ready;
    },
    get hovered() {
      return hovered;
    },
  };
})();

