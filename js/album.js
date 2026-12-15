/* ============================================================
   THE ALBUM — render the day, reveal it as you scroll
   ============================================================ */

(function () {
  const cfg = window.WEDDING;
  const main = document.getElementById("albumMain");
  if (!cfg || !main) return;

  const esc = (value) =>
    String(value == null ? "" : value).replace(
      /[&<>"]/g,
      (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch],
    );

  const photos = cfg.photos;
  const frameCount = photos.reduce(
    (total, photo) => total + photo.frames.length,
    0,
  );
  const finalPhoto =
    photos.find((photo) => photo.finale) || photos[photos.length - 1];
  const chapterWord =
    cfg.chapters.length === 3
      ? "three movements"
      : `${cfg.chapters.length} movements`;

  document.title = `${cfg.displayName} — ${cfg.albumTitle}`;

  const facts = [
    ["Type", "A wedding"],
    ["Date", cfg.date],
    ["Place", `${cfg.venue}, ${cfg.city}`],
    ["Photographs", cfg.credit.replace(/^Photographs by\s*/i, "")],
  ]
    .map(
      ([label, value]) =>
        `<div class="hero-fact"><dt>${esc(label)}</dt><dd>${esc(
          value,
        )}</dd></div>`,
    )
    .join("");

  function frameId(photo, frameIndex) {
    return `${photo.id}${frameIndex ? `-${frameIndex + 1}` : ""}`;
  }

  function renderFrame(photo, frame, frameIndex) {
    const seriesIndex = photos.indexOf(photo);
    const id = frameId(photo, frameIndex);
    const anchorIndex = seriesIndex;
    return `
      <figure class="album-frame ${photo.wide ? "w" : "v"} reveal" id="${esc(
        id,
      )}" data-si="${seriesIndex}" data-k="${frameIndex}">
        <button class="frame-media" type="button" data-si="${anchorIndex}" data-k="${frameIndex}" aria-label="Open ${esc(
          frame.label || photo.title,
        )}">
          <img src="${esc(frame.src)}" alt="${esc(
            frame.alt,
          )}" loading="${seriesIndex < 2 ? "eager" : "lazy"}" decoding="async" draggable="false">
        </button>
        <figcaption>
          <span class="fig-title">${esc(frame.label || photo.title)}</span>
          <span class="fig-place">${esc(photo.place)}</span>
          <p class="fig-caption">${esc(frame.caption)}</p>
        </figcaption>
      </figure>`;
  }

  function renderChapter(chapter, chapterIndex) {
    const chapterPhotos = photos.filter(
      (photo) => photo.chapter === chapter.id && !photo.finale,
    );
    if (!chapterPhotos.length) return "";

    const frames = chapterPhotos
      .map((photo) =>
        photo.frames
          .map((frame, frameIndex) => renderFrame(photo, frame, frameIndex))
          .join(""),
      )
      .join("");

    const section = `
      <section class="chapter" id="${esc(chapter.id)}">
        <header class="chapter-head reveal">
          <p class="chapter-index">${esc(chapter.index)}</p>
          <h2 class="chapter-title">${esc(chapter.title)}</h2>
          <p class="chapter-note">${esc(chapter.note)}</p>
        </header>
        <div class="chapter-frames">${frames}</div>
      </section>`;

    if (chapterIndex === 1) {
      return `${section}
        <section class="album-interlude" aria-label="A note">
          <div class="interlude-inner reveal">
            <blockquote class="interlude-quote">“${esc(
              cfg.quote,
            )}”</blockquote>
            <p class="interlude-cite">${esc(cfg.quoteBy)}</p>
          </div>
        </section>`;
    }
    return section;
  }

  const endImage = finalPhoto
    ? `<div class="end-bg"><img src="${esc(
        finalPhoto.frames[0].src,
      )}" alt="${esc(
        finalPhoto.frames[0].alt,
      )}" loading="lazy" decoding="async"></div>`
    : "";

  main.innerHTML = `
    <header class="album-hero" id="top">
      <div class="hero-copy">
        <p class="hero-kicker">${esc(cfg.albumKicker)}</p>
        <h1 class="hero-title"><span class="line">${esc(
          cfg.albumTitle,
        )}</span></h1>
      </div>
      <aside class="hero-meta" aria-label="The wedding">
        <dl class="hero-facts">${facts}</dl>
        <p class="hero-intro">${esc(cfg.intro)}</p>
      </aside>
      <div class="hero-bottom">
        <p class="hero-count">${frameCount} photographs · ${chapterWord}</p>
        <span class="scroll-cue">Scroll <span class="cue-line"></span></span>
      </div>
    </header>

    <div class="album-chapters">
      ${cfg.chapters.map(renderChapter).join("")}
    </div>

    <section class="album-end" id="end">
      ${endImage}
      <div class="end-inner" id="details">
        <p class="end-kicker">${esc(cfg.date)} · ${esc(
          cfg.venue,
        )}, ${esc(cfg.city)}</p>
        <h2 class="end-name">${esc(cfg.displayName)}</h2>
        <p class="end-date">${esc(cfg.date)} · ${esc(
          cfg.venue,
        )}, ${esc(cfg.city)}</p>
        <p class="end-line">${esc(cfg.closing)}</p>
        <div class="end-actions">
          <a class="btn btn-light" href="index.html">Wander the wall</a>
          <a class="btn btn-ghost" href="#top">Back to the top <span aria-hidden="true">↑</span></a>
        </div>
      </div>
      <div class="end-bottom">
        <p>${esc(cfg.credit)}</p>
        <p>© ${esc(cfg.year)} ${esc(cfg.displayName)}</p>
      </div>
    </section>
  `;

  /* Open a photograph in the shared viewer */
  if (window.WeddingViewer) {
    main.querySelectorAll(".frame-media").forEach((button) => {
      button.addEventListener("click", () => {
        const si = Number(button.dataset.si);
        const k = Number(button.dataset.k);
        const figure = button.closest(".album-frame");
        const img = button.querySelector("img");
        const rect = button.getBoundingClientRect();
        const ratio =
          img && img.naturalWidth
            ? img.naturalWidth / img.naturalHeight
            : photos[si].wide
              ? 1.5
              : 2 / 3;

        window.WeddingViewer.open(si, k, {
          rect: { x: rect.left, y: rect.top, w: rect.width, h: rect.height },
          ratio,
          el: figure,
          si,
          context: "album",
          getRect: () => {
            const current = button.getBoundingClientRect();
            return {
              x: current.left,
              y: current.top,
              w: current.width,
              h: current.height,
            };
          },
          restore: () => {},
        });
      });
    });

    window.WeddingViewer.setReturnResolver((si, k) => {
      const photo = photos[si];
      const id = frameId(photo, k);
      const figure = document.getElementById(id);
      if (!figure) return null;
      const media = figure.querySelector(".frame-media");
      const rect = media.getBoundingClientRect();
      if (
        rect.bottom < 0 ||
        rect.top > innerHeight ||
        rect.right < 0 ||
        rect.left > innerWidth
      ) {
        return null;
      }
      return {
        el: figure,
        si,
        getRect: () => {
          const current = media.getBoundingClientRect();
          return {
            x: current.left,
            y: current.top,
            w: current.width,
            h: current.height,
          };
        },
        restore: () => {},
      };
    });
  }

  /* Deep links — the album is rendered on the client, so wait for the
     chapter or frame named in the URL to exist, then go to it. */
  function seekHash() {
    const raw = window.location.hash;
    if (!raw || raw === "#") return;
    let id = raw.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      /* a malformed hash should never stop the album from rendering */
    }
    const target = document.getElementById(id);
    if (!target) return;
    target.classList.add("in");

    if (target.classList.contains("reveal")) {
      /* Skip the entrance transform so scrollIntoView measures the
         frame where it will actually settle. */
      const transition = target.style.transition;
      target.style.transition = "none";
      void target.offsetHeight;
      target.scrollIntoView({ block: "start" });
      requestAnimationFrame(() => {
        target.style.transition = transition;
      });
    } else {
      target.scrollIntoView({ block: "start" });
    }
  }

  window.addEventListener("hashchange", () => {
    requestAnimationFrame(() => requestAnimationFrame(seekHash));
  });
  requestAnimationFrame(() => requestAnimationFrame(seekHash));

  /* Reveal on scroll */
  const revealEls = [...document.querySelectorAll(".reveal")];
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -7% 0px" },
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("in"));
  }

  /* Parallax, progress and the dark finale */
  const reduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const figureEls = [...main.querySelectorAll(".album-frame")];
  const endSection = document.getElementById("end");
  const endBg = main.querySelector(".end-bg img");
  const progress = document.querySelector(".scroll-progress");
  let ticking = false;
  let dark = false;

  function updateScroll() {
    ticking = false;
    const viewport = innerHeight;

    if (!reduced) {
      figureEls.forEach((figure) => {
        const img = figure.querySelector("img");
        if (!img) return;
        const rect = figure.getBoundingClientRect();
        if (rect.bottom < -80 || rect.top > viewport + 80) return;
        const centered =
          (rect.top + rect.height / 2 - viewport / 2) / viewport;
        const shift = Math.max(-20, Math.min(20, centered * 24));
        img.style.setProperty("--py", `${shift.toFixed(1)}px`);
      });

      if (endBg && endSection) {
        const rect = endSection.getBoundingClientRect();
        const centered =
          (rect.top + rect.height / 2 - viewport / 2) / viewport;
        const shift = Math.max(-36, Math.min(36, centered * 36));
        endBg.style.setProperty("--end-y", `${shift.toFixed(1)}px`);
      }
    }

    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - viewport,
    );
    if (progress) {
      progress.style.transform = `scaleX(${Math.min(
        1,
        Math.max(0, window.scrollY / maxScroll),
      )})`;
    }

    if (endSection) {
      const rect = endSection.getBoundingClientRect();
      const nextDark =
        rect.top < viewport * 0.42 && rect.bottom > viewport * 0.52;
      if (nextDark !== dark) {
        dark = nextDark;
        document.body.classList.toggle("on-dark", dark);
      }
    }
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(updateScroll);
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  updateScroll();
})();
