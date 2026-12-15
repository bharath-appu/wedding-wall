/* ============================================================
   VIEWER — the photograph lightbox, shared by wall + album
   ============================================================ */

(function () {
  const cfg = window.WEDDING;
  if (!cfg) return;

  const photos = cfg.photos;
  const reduce =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const esc = (value) =>
    String(value == null ? "" : value).replace(
      /[&<>"]/g,
      (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch],
    );

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  let root = null;
  let els = null;
  let built = false;
  let state = null;
  let lastFocus = null;
  let closing = false;
  let returnResolver = null;
  let wheelAt = 0;
  let wheelAmount = 0;
  let pointerStart = null;

  function ensure() {
    if (built) return;
    built = true;

    root = document.createElement("div");
    root.className = "viewer";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Photographs");
    root.setAttribute("aria-hidden", "true");
    root.tabIndex = -1;
    root.innerHTML = `
      <div class="viewer-bg"></div>
      <div class="viewer-frame"><img alt=""></div>
      <div class="viewer-frame"><img alt=""></div>
      <header class="viewer-head">
        <h2 class="viewer-title"></h2>
        <p class="viewer-meta"></p>
      </header>
      <button class="viewer-close" type="button" aria-label="Close photographs"><i></i><i></i></button>
      <div class="viewer-foot">
        <span class="viewer-count"></span>
        <div class="viewer-strip"></div>
        <p class="viewer-act"><a class="viewer-link" href="#">Open the album</a></p>
      </div>
      <div class="viewer-cursor" aria-hidden="true"><span></span></div>
      <p class="sr-only" aria-live="polite"></p>
    `;
    document.body.appendChild(root);

    const frames = [...root.querySelectorAll(".viewer-frame")].map((el) => ({
      el,
      img: el.querySelector("img"),
      ratio: 2 / 3,
      rect: null,
    }));

    els = {
      frames,
      bg: root.querySelector(".viewer-bg"),
      head: root.querySelector(".viewer-head"),
      title: root.querySelector(".viewer-title"),
      meta: root.querySelector(".viewer-meta"),
      close: root.querySelector(".viewer-close"),
      foot: root.querySelector(".viewer-foot"),
      count: root.querySelector(".viewer-count"),
      strip: root.querySelector(".viewer-strip"),
      link: root.querySelector(".viewer-link"),
      cursor: root.querySelector(".viewer-cursor"),
      live: root.querySelector('[aria-live="polite"]'),
    };

    frames.forEach((frame, index) => {
      frame.img.addEventListener("load", () => {
        if (!state) return;
        const actual = frame.img.naturalWidth / frame.img.naturalHeight;
        if (!actual || Math.abs(actual - frame.ratio) < 0.01) return;
        frame.ratio = actual;
        setRect(frame, fitRect(actual));
      });
      frame.el.style.zIndex = index === 0 ? "2" : "1";
    });

    els.close.addEventListener("click", close);

    root.addEventListener("click", (event) => {
      if (!state || closing) return;
      if (state.swiped) {
        state.swiped = false;
        return;
      }
      /* The tap or click that opened the viewer can land on the newly
         visible page. Ignore that first beat. */
      if (performance.now() - state.openedAt < 260) return;
      if (event.target.closest(".viewer-head,.viewer-foot,.viewer-close")) {
        return;
      }
      navigate(event.clientX < innerWidth / 2 ? -1 : 1);
    });

    root.addEventListener(
      "wheel",
      (event) => {
        if (!state) return;
        event.preventDefault();
        const now = performance.now();
        if (now - wheelAt < 520) return;
        wheelAmount +=
          Math.abs(event.deltaX) > Math.abs(event.deltaY)
            ? event.deltaX
            : event.deltaY;
        if (Math.abs(wheelAmount) > 40) {
          navigate(wheelAmount > 0 ? 1 : -1);
          wheelAmount = 0;
          wheelAt = now;
        }
      },
      { passive: false },
    );

    root.addEventListener("pointermove", (event) => {
      if (!state) return;
      if (event.pointerType !== "mouse") {
        els.cursor.dataset.mode = "";
        root.classList.add("ui");
        return;
      }
      els.cursor.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
      const ui = event.target.closest(
        ".viewer-head,.viewer-foot,.viewer-close",
      );
      if (ui) {
        els.cursor.dataset.mode = "";
        root.classList.add("ui");
      } else {
        els.cursor.dataset.mode =
          event.clientX < innerWidth / 2 ? "prev" : "next";
        root.classList.remove("ui");
      }
    });

    root.addEventListener("pointerleave", () => {
      if (els) els.cursor.dataset.mode = "";
    });

    root.addEventListener("pointerdown", (event) => {
      if (!state) return;
      pointerStart = { x: event.clientX, y: event.clientY };
    });

    root.addEventListener("pointerup", (event) => {
      if (!state || !pointerStart) return;
      const dx = event.clientX - pointerStart.x;
      const dy = event.clientY - pointerStart.y;
      pointerStart = null;
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) state.swiped = true;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
        state.swiped = true;
        navigate(dx < 0 ? 1 : -1);
      } else if (dy > 90) {
        state.swiped = true;
        close();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (!state) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        navigate(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        navigate(-1);
      }
    });

    window.addEventListener("resize", () => {
      if (!state) return;
      els.frames.forEach((frame) => {
        frame.el.getAnimations().forEach((animation) => animation.cancel());
        frame.el.style.transform = "none";
        frame.ratio = frame.img.naturalWidth
          ? frame.img.naturalWidth / frame.img.naturalHeight
          : frame.ratio;
        setRect(frame, fitRect(frame.ratio));
      });
    });
  }

  function fitRect(ratio) {
    const width = innerWidth;
    const height = innerHeight;
    const desktop = width > 809;
    const padX = desktop ? 120 : 20;
    const padTop = desktop ? 92 : 78;
    const padBottom = desktop ? 110 : 142;
    const maxW = width - padX * 2;
    const maxH = Math.max(180, height - padTop - padBottom);
    let w = maxW;
    let h = w / ratio;
    if (h > maxH) {
      h = maxH;
      w = h * ratio;
    }
    return {
      x: (width - w) / 2,
      y: padTop + (maxH - h) / 2,
      w,
      h,
    };
  }

  function setRect(frame, rect) {
    frame.rect = rect;
    Object.assign(frame.el.style, {
      left: `${rect.x}px`,
      top: `${rect.y}px`,
      width: `${rect.w}px`,
      height: `${rect.h}px`,
    });
  }

  function currentPhoto() {
    return photos[state.si];
  }

  function currentFrame() {
    return currentPhoto().frames[state.k];
  }

  function albumAnchor(si, k) {
    const photo = photos[si];
    if (photo.finale) return "album.html#end";
    return `album.html#${photo.id}${k > 0 ? `-${k + 1}` : ""}`;
  }

  function renderHead() {
    const photo = currentPhoto();
    const frame = currentFrame();
    els.title.textContent = photo.title;
    const lines = [];
    lines.push([photo.type, photo.place].filter(Boolean).join(" · "));
    if (photo.frames.length > 1 && frame.label && frame.label !== photo.title) {
      lines.push(frame.label);
    }
    els.meta.innerHTML = lines.map(esc).join("<br>");
  }

  function renderStrip() {
    const photo = currentPhoto();
    const multi = photo.frames.length > 1;
    els.strip.innerHTML = multi
      ? photo.frames
          .map(
            (frame, index) =>
              `<button class="viewer-th" type="button" data-k="${index}" aria-label="${esc(
                frame.label || `Frame ${index + 1}`,
              )}"><img src="${esc(frame.src)}" alt=""></button>`,
          )
          .join("")
      : "";
    [...els.strip.children].forEach((button, index) => {
      button.classList.toggle("on", index === state.k);
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        if (index !== state.k) show(state.si, index, index > state.k ? 1 : -1);
      });
    });
    els.count.textContent = `${state.k + 1} / ${photo.frames.length}`;
    els.live.textContent = `${photo.title}, photograph ${state.k + 1} of ${
      photo.frames.length
    }`;
  }

  function renderLink() {
    const isAlbum = state.context === "album";
    els.link.textContent = isAlbum ? "Back to the wall" : "Open the album";
    els.link.href = isAlbum ? "index.html" : albumAnchor(state.si, state.k);
  }

  function loadFrame(index, si, k, ratio) {
    const frame = els.frames[index];
    const photo = photos[si];
    const data = photo.frames[k];
    frame.ratio = ratio || (photo.wide ? 3 / 2 : 2 / 3);
    frame.img.alt = data.alt || data.label || photo.title;
    frame.img.src = data.src;
    setRect(frame, fitRect(frame.ratio));
    frame.el.style.transform = "none";
    frame.el.getAnimations().forEach((animation) => animation.cancel());
  }

  function show(si, k, direction) {
    if (!state) return;
    const previous = state.front;
    const next = 1 - previous;
    const oldFrame = els.frames[previous];
    const newFrame = els.frames[next];

    oldFrame.el.getAnimations().forEach((animation) => animation.cancel());
    newFrame.el.getAnimations().forEach((animation) => animation.cancel());
    oldFrame.el.style.transform = "none";
    newFrame.el.style.transform = "none";

    loadFrame(next, si, k);
    newFrame.el.style.zIndex = "2";
    newFrame.el.style.opacity = "1";
    oldFrame.el.style.zIndex = "1";

    if (!reduce) {
      newFrame.el.animate(
        [
          { opacity: 0, transform: `translateX(${direction * 4}%)` },
          { opacity: 1, transform: "none" },
        ],
        { duration: 560, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" },
      );
      oldFrame.el.animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: `translateX(${-direction * 4}%)` },
        ],
        { duration: 420, easing: "cubic-bezier(.4,0,.2,1)", fill: "both" },
      );
    } else {
      oldFrame.el.style.opacity = "0";
    }

    state.front = next;
    state.si = si;
    state.k = k;
    renderHead();
    renderStrip();
    renderLink();
  }

  function navigate(direction) {
    if (!state || closing) return;
    let si = state.si;
    let k = state.k + direction;
    if (k >= photos[si].frames.length) {
      si = (si + 1) % photos.length;
      k = 0;
    } else if (k < 0) {
      si = (si - 1 + photos.length) % photos.length;
      k = photos[si].frames.length - 1;
    }
    show(si, k, direction);
  }

  function open(si, k, from) {
    ensure();
    if (state) {
      show(si, k, 1);
      return;
    }

    const photo = photos[si];
    if (!photo) return;
    closing = false;
    lastFocus = document.activeElement;
    state = {
      si,
      k,
      front: 0,
      from: from || null,
      context: (from && from.context) || document.body.dataset.page || "wall",
      swiped: false,
      openedAt: performance.now(),
    };

    loadFrame(0, si, k, from && from.ratio);
    els.frames[1].el.style.opacity = "0";
    els.frames[1].el.style.zIndex = "1";
    els.frames[0].el.style.opacity = "1";
    els.frames[0].el.style.zIndex = "2";
    els.frames[0].el.style.transform = "none";

    renderHead();
    renderStrip();
    renderLink();

    root.classList.add("open");
    root.classList.remove("closing");
    root.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("viewer-open");
    document.body.classList.add("viewer-open");

    [...document.body.children].forEach((element) => {
      if (element !== root) element.inert = true;
    });

    if (from && from.el) from.el.style.visibility = "hidden";

    if (from && from.rect && !reduce) {
      const target = els.frames[0];
      const rect = target.rect;
      const dx = from.rect.x - rect.x;
      const dy = from.rect.y - rect.y;
      const sx = from.rect.w / rect.w;
      const sy = from.rect.h / rect.h;
      target.el.animate(
        [
          {
            transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
            opacity: 1,
          },
          { transform: "none", opacity: 1 },
        ],
        { duration: 760, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" },
      );
    }

    window.setTimeout(() => {
      root.focus({ preventScroll: true });
    }, 20);
  }

  function close() {
    if (!state || closing) return;
    closing = true;

    const viewed = state;
    const current = els.frames[state.front];
    current.el.getAnimations().forEach((animation) => animation.cancel());
    current.el.style.transform = "none";

    let target = null;
    if (returnResolver) {
      try {
        target = returnResolver(viewed.si, viewed.k);
      } catch {
        target = null;
      }
    }
    if (!target) target = viewed.from;
    if (target && target.el) target.el.style.visibility = "hidden";

    root.classList.add("closing");

    const finish = () => {
      els.frames.forEach((frame) => {
        frame.el.getAnimations().forEach((animation) => animation.cancel());
        frame.el.style.opacity = "0";
        frame.el.style.transform = "none";
      });
      root.classList.remove("open", "closing");
      root.setAttribute("aria-hidden", "true");
      document.documentElement.classList.remove("viewer-open");
      document.body.classList.remove("viewer-open");

      [...document.body.children].forEach((element) => {
        if (element !== root) element.inert = false;
      });

      if (viewed.from && viewed.from.el) viewed.from.el.style.visibility = "";
      if (target && target.el) target.el.style.visibility = "";
      if (target && target.restore) target.restore(viewed.k);

      if (lastFocus && typeof lastFocus.focus === "function") {
        const focusTarget = lastFocus;
        focusTarget.classList.add("focus-quiet");
        focusTarget.focus({ preventScroll: true });
        const clearQuiet = () => {
          focusTarget.classList.remove("focus-quiet");
          document.removeEventListener("keydown", clearQuiet);
          document.removeEventListener("pointerdown", clearQuiet);
        };
        document.addEventListener("keydown", clearQuiet, { once: true });
        document.addEventListener("pointerdown", clearQuiet, { once: true });
        window.setTimeout(clearQuiet, 1000);
      }
      lastFocus = null;
      state = null;
      closing = false;
    };

    let settled = false;
    const finishOnce = () => {
      if (settled) return;
      settled = true;
      finish();
    };
    const fallback = window.setTimeout(finishOnce, 780);

    const targetRect =
      target &&
      (typeof target.getRect === "function" ? target.getRect() : target.rect);

    if (targetRect && !reduce) {
      const rect = current.rect;
      const dx = targetRect.x - rect.x;
      const dy = targetRect.y - rect.y;
      const sx = targetRect.w / rect.w;
      const sy = targetRect.h / rect.h;
      current.el
        .animate(
          [
            { transform: "none", opacity: 1 },
            {
              transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
              opacity: 1,
            },
          ],
          {
            duration: 600,
            easing: "cubic-bezier(.2,.8,.2,1)",
            fill: "forwards",
          },
        )
        .finished.then(
          () => {
            window.clearTimeout(fallback);
            finishOnce();
          },
          () => {
            window.clearTimeout(fallback);
            finishOnce();
          },
        );
    } else {
      current.el
        .animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: reduce ? 0 : 320,
          fill: "forwards",
        })
        .finished.then(
          () => {
            window.clearTimeout(fallback);
            finishOnce();
          },
          () => {
            window.clearTimeout(fallback);
            finishOnce();
          },
        );
    }
  }

  window.WeddingViewer = {
    open,
    close,
    next: () => navigate(1),
    prev: () => navigate(-1),
    isOpen: () => !!state,
    setReturnResolver: (fn) => {
      returnResolver = typeof fn === "function" ? fn : null;
    },
  };
})();
