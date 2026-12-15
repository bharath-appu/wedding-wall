/* ============================================================
   MENU — generated from js/config.js, with floating previews
   ============================================================ */

(function () {
  const cfg = window.WEDDING;
  const menu = document.getElementById("menu");
  const toggle = document.querySelector(".menu-toggle");
  if (!cfg || !menu || !toggle) return;

  const esc = (value) =>
    String(value == null ? "" : value).replace(
      /[&<>"]/g,
      (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch],
    );

  const page = document.body.dataset.page || "home";

  /* The pill's date, city and names are marked up in the HTML so they
     survive a slow script load, then refreshed from the config. */
  for (const el of document.querySelectorAll("[data-bind]")) {
    const value = cfg[el.dataset.bind];
    if (value != null && value !== "") el.textContent = value;
  }

  const seriesCount = cfg.photos.length;
  const frameCount = cfg.photos.reduce(
    (total, photo) => total + photo.frames.length,
    0,
  );
  const albumHref = page === "album" ? "#top" : "album.html";
  const detailsHref = page === "album" ? "#details" : "album.html#details";
  const previewAt = (index) =>
    (cfg.photos[index] || cfg.photos[0]).frames[0].src;

  const detailRows = cfg.menuDetails
    .map(
      (row) =>
        `<div class="menu-detail"><dt>${esc(row.label)}</dt><dd>${esc(
          row.value,
        )}</dd></div>`,
    )
    .join("");

  menu.innerHTML = `
    <nav class="menu-links" aria-label="Site">
      <a href="${page === "home" ? "#top" : "index.html"}" ${
        page === "home" ? 'aria-current="page"' : ""
      } data-preview="${esc(previewAt(0))}">The Wall <sup>${seriesCount}</sup></a>
      <a href="${albumHref}" ${
        page === "album" ? 'aria-current="page"' : ""
      } data-preview="${esc(previewAt(4))}">The Day <sup>${frameCount}</sup></a>
      <a href="${detailsHref}" data-preview="${esc(
        previewAt(8),
      )}">Details</a>
    </nav>
    <aside class="menu-side">
      <div>
        <p class="menu-label">The wedding</p>
        <dl class="menu-details">${detailRows}</dl>
      </div>
      <div>
        <p class="menu-label">With love</p>
        <p class="menu-note">${esc(cfg.menuNote)}</p>
        <a class="pill" href="${albumHref}">${
          page === "album" ? "Back to the wall" : "Open the album"
        } <svg class="pill-arrow" viewBox="0 0 13 12" fill="none" aria-hidden="true"><path d="M12 6H1M5 2 1 6l4 4" stroke="currentColor" stroke-width="1.2"/></svg></a>
      </div>
    </aside>
    <p class="menu-foot">© ${esc(cfg.year)} ${esc(
      cfg.displayName,
    )} · ${esc(cfg.credit)}</p>
  `;

  /* Floating preview, desktop only */
  const preview = document.createElement("figure");
  preview.className = "menu-preview";
  preview.setAttribute("aria-hidden", "true");
  preview.innerHTML = "<img alt=''>";
  document.body.appendChild(preview);
  const previewImg = preview.querySelector("img");
  const links = [...menu.querySelectorAll(".menu-links a")];
  let previewSrc = "";

  function placePreview(event) {
    const rect = preview.getBoundingClientRect();
    const gap = 34;
    let x = event.clientX + gap;
    let y = event.clientY - rect.height * 0.52;
    if (x + rect.width > innerWidth - 20) x = event.clientX - rect.width - gap;
    x = Math.max(16, Math.min(x, innerWidth - rect.width - 16));
    y = Math.max(16, Math.min(y, innerHeight - rect.height - 16));
    preview.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(
      y,
    )}px, 0) scale(1)`;
  }

  function hidePreview() {
    preview.classList.remove("on");
  }

  const finePointer =
    window.matchMedia && window.matchMedia("(pointer: fine)").matches;

  links.forEach((link) => {
    const src = link.dataset.preview;
    if (!src) return;
    link.addEventListener("pointerenter", (event) => {
      if (!finePointer || innerWidth <= 809) return;
      if (previewSrc !== src) {
        previewImg.src = src;
        previewSrc = src;
      }
      preview.classList.add("on");
      placePreview(event);
    });
    link.addEventListener("pointermove", placePreview);
    link.addEventListener("pointerleave", hidePreview);
    link.addEventListener("click", hidePreview);
  });

  /* Open / close */
  let open = false;
  let lastFocus = null;

  function focusables() {
    return [toggle, ...menu.querySelectorAll("a[href]")];
  }

  function setMenu(next) {
    if (open === next) return;
    open = next;
    document.documentElement.classList.toggle("menu-open", open);
    document.body.classList.toggle("menu-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menu.setAttribute("aria-hidden", String(!open));
    hidePreview();

    const background = [
      ...document.querySelectorAll(".wall, .album-main, .album-end, .pill"),
    ];
    background.forEach((element) => {
      element.inert = open;
      if (open) element.setAttribute("aria-hidden", "true");
      else element.removeAttribute("aria-hidden");
    });

    if (open) {
      lastFocus = document.activeElement;
      window.setTimeout(() => {
        const first = menu.querySelector(".menu-links a");
        if (first) first.focus({ preventScroll: true });
      }, 90);
    } else if (lastFocus && typeof lastFocus.focus === "function") {
      lastFocus.focus({ preventScroll: true });
      lastFocus = null;
    }

    window.dispatchEvent(
      new CustomEvent("wedding:menu", { detail: { open } }),
    );
  }

  toggle.addEventListener("click", () => setMenu(!open));

  document.addEventListener("keydown", (event) => {
    if (!open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setMenu(false);
      return;
    }
    if (event.key !== "Tab") return;
    const items = focusables();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  menu.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenu(false);
  });

  window.WeddingMenu = {
    open: () => setMenu(true),
    close: () => setMenu(false),
    isOpen: () => open,
  };
})();
