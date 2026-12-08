/* ==========================================================================
   THE SHRITI ISSUE — Core Navigation, Drawer, Editable Copy & Image Guard
   ========================================================================== */

(function () {
  "use strict";

  const ISSUE_PAGES = [
    { num: "01", href: "index.html", title: "The Shriti Issue", sub: "Cover & Editorial Frontispiece" },
    { num: "02", href: "page2.html", title: "The Person Behind the Pages", sub: "About Her — Personality Map" },
    { num: "03", href: "page3.html", title: "A World of Her Own", sub: "Her World — Curated Moodboard" },
    { num: "04", href: "page4.html", title: "A Subject Worth Investigating", sub: "The Shriti Files — Case Dossier" },
    { num: "05", href: "page5.html", title: "The Photo Archives", sub: "Her Gallery — Photographic Feature" },
    { num: "06", href: "page6.html", title: "Three Tracks, One Soundtrack", sub: "The Soundtrack — Listening Room" },
    { num: "07", href: "page7.html", title: "The Final Note", sub: "Special Edition — Letter from Piyu" }
  ];

  const EDIT_STORAGE_KEY = "shriti_issue_edits_v1";

  window.ShritiMagazine = {
    pages: ISSUE_PAGES,
    getCurrentPageIndex() {
      const pageNum = parseInt(document.body.dataset.page || "1", 10);
      return Math.max(0, Math.min(ISSUE_PAGES.length - 1, pageNum - 1));
    }
  };

  function safeGetStorage(key) {
    try {
      return localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeSetStorage(key, val) {
    try {
      localStorage.setItem(key, val);
    } catch (_) {
      /* Ignore storage quota or file:// restrictions */
    }
  }

  function safeRemoveStorage(key) {
    try {
      localStorage.removeItem(key);
    } catch (_) {
      /* Ignore */
    }
  }

  /* ------------------------------------------------------------------------
     1. Index Drawer & Edit Mode Banner Injection
     ------------------------------------------------------------------------ */
  function buildDrawerAndEditBanner() {
    const currentIdx = window.ShritiMagazine.getCurrentPageIndex();

    const backdrop = document.createElement("div");
    backdrop.className = "mag-drawer-backdrop";
    backdrop.id = "magDrawerBackdrop";

    const drawer = document.createElement("aside");
    drawer.className = "mag-drawer";
    drawer.id = "magDrawer";
    drawer.setAttribute("aria-label", "Magazine Index");
    drawer.setAttribute("aria-hidden", "true");

    const tocItems = ISSUE_PAGES.map((p, idx) => {
      const isCurrent = idx === currentIdx ? " is-current" : "";
      return `
        <li class="drawer-toc-item${isCurrent}">
          <a href="${p.href}" class="mag-link" data-page-title="${p.title}" data-page-num="${p.num}">
            <span class="drawer-toc-num">${p.num}</span>
            <span>
              <span class="drawer-toc-title">${p.title}</span>
              <span class="drawer-toc-sub">${p.sub}</span>
            </span>
            <span class="drawer-toc-arrow">${idx === currentIdx ? "HERE" : "→"}</span>
          </a>
        </li>
      `;
    }).join("");

    drawer.innerHTML = `
      <div class="drawer-top">
        <div>
          <span class="eyebrow">ISSUE 01 — CONTENTS</span>
          <div class="font-serif" style="font-size:1.4rem;color:var(--burgundy-deep);">The Shriti Issue</div>
        </div>
        <button type="button" class="drawer-close" id="drawerCloseBtn" aria-label="Close contents">Close ×</button>
      </div>
      <ul class="drawer-toc">${tocItems}</ul>
      <div class="drawer-footer">
        <span class="eyebrow-muted">Piyu's Editorial Studio</span>
        <div class="drawer-utilities">
          <button type="button" class="btn-pill" id="drawerEditToggle">✎ Toggle Edit Copy</button>
          <button type="button" class="btn-pill" id="drawerResetEdits">Reset Placeholders</button>
        </div>
        <p style="font-size:0.78rem;color:var(--ink-muted);">
          Use Edit Copy to customize any placeholder text directly in the browser (saved locally). Arrow keys ← / → navigate pages.
        </p>
      </div>
    `;

    const banner = document.createElement("div");
    banner.className = "edit-mode-banner";
    banner.id = "editModeBanner";
    banner.innerHTML = `
      <span>Studio Edit Mode Active — Click highlighted copy to edit</span>
      <button type="button" class="edit-banner-btn" id="bannerResetBtn">Reset</button>
      <button type="button" class="edit-banner-btn" id="bannerDoneBtn">Done</button>
    `;

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);
    document.body.appendChild(banner);

    const openBtn = document.getElementById("magMenuBtn");
    const closeBtn = document.getElementById("drawerCloseBtn");

    function setDrawerOpen(open) {
      drawer.classList.toggle("is-open", open);
      backdrop.classList.toggle("is-open", open);
      drawer.setAttribute("aria-hidden", open ? "false" : "true");
      if (openBtn) openBtn.setAttribute("aria-expanded", open ? "true" : "false");
    }

    if (openBtn) openBtn.addEventListener("click", () => setDrawerOpen(true));
    if (closeBtn) closeBtn.addEventListener("click", () => setDrawerOpen(false));
    backdrop.addEventListener("click", () => setDrawerOpen(false));

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && drawer.classList.contains("is-open")) {
        setDrawerOpen(false);
      }
    });

    /* Header progress bar */
    const progressLine = document.getElementById("magProgressLine");
    if (progressLine) {
      const pct = ((currentIdx + 1) / ISSUE_PAGES.length) * 100;
      progressLine.style.width = `${pct.toFixed(2)}%`;
    }
  }

  /* ------------------------------------------------------------------------
     2. Editable Placeholder Persistence
     ------------------------------------------------------------------------ */
  function initEditableSystem() {
    const editableEls = Array.from(document.querySelectorAll("[data-editable]"));
    const defaults = new Map();

    editableEls.forEach((el) => {
      const key = el.getAttribute("data-editable");
      defaults.set(key, el.innerHTML);
    });

    let saved = {};
    try {
      const raw = safeGetStorage(EDIT_STORAGE_KEY);
      if (raw) saved = JSON.parse(raw) || {};
    } catch (_) {
      saved = {};
    }

    editableEls.forEach((el) => {
      const key = el.getAttribute("data-editable");
      if (saved[key] !== undefined && typeof saved[key] === "string") {
        el.innerHTML = saved[key];
      }
      el.addEventListener("input", () => {
        saved[key] = el.innerHTML;
        safeSetStorage(EDIT_STORAGE_KEY, JSON.stringify(saved));
      });
    });

    let editMode = false;
    const headerEditBtn = document.getElementById("headerEditBtn");
    const drawerEditToggle = document.getElementById("drawerEditToggle");
    const bannerDoneBtn = document.getElementById("bannerDoneBtn");
    const drawerResetBtn = document.getElementById("drawerResetEdits");
    const bannerResetBtn = document.getElementById("bannerResetBtn");

    function setEditMode(active) {
      editMode = active;
      document.body.classList.toggle("is-edit-mode", editMode);
      editableEls.forEach((el) => {
        el.setAttribute("contenteditable", editMode ? "true" : "false");
        el.setAttribute("spellcheck", editMode ? "true" : "false");
      });
      if (headerEditBtn) {
        headerEditBtn.textContent = editMode ? "✓ Done Editing" : "✎ Edit Copy";
      }
      if (drawerEditToggle) {
        drawerEditToggle.classList.toggle("is-active", editMode);
      }
    }

    function resetEdits() {
      editableEls.forEach((el) => {
        const key = el.getAttribute("data-editable");
        if (defaults.has(key)) {
          el.innerHTML = defaults.get(key);
          delete saved[key];
        }
      });
      safeSetStorage(EDIT_STORAGE_KEY, JSON.stringify(saved));
      if (Object.keys(saved).length === 0) {
        safeRemoveStorage(EDIT_STORAGE_KEY);
      }
    }

    [headerEditBtn, drawerEditToggle].forEach((btn) => {
      if (btn) btn.addEventListener("click", () => setEditMode(!editMode));
    });
    if (bannerDoneBtn) bannerDoneBtn.addEventListener("click", () => setEditMode(false));
    [drawerResetBtn, bannerResetBtn].forEach((btn) => {
      if (btn) btn.addEventListener("click", resetEdits);
    });
  }

  /* ------------------------------------------------------------------------
     3. Graceful Missing Image Placeholder Treatment
     ------------------------------------------------------------------------ */
  function initImageFallbacks() {
    const frames = document.querySelectorAll(".photo-frame");
    frames.forEach((frame) => {
      const img = frame.querySelector("img");
      if (!img) return;

      const applyFallback = () => {
        if (frame.classList.contains("is-missing")) return;
        frame.classList.add("is-missing");
        const fallback = document.createElement("div");
        fallback.className = "photo-missing-fallback";
        const tag = frame.getAttribute("data-photo-tag") || "PHOTOGRAPH SLOT";
        const title = frame.getAttribute("data-photo-title") || "Shriti";
        const src = img.getAttribute("src") || "";
        fallback.innerHTML = `
          <span class="fallback-tag">${tag}</span>
          <span class="fallback-title">${title}</span>
          <span class="fallback-path">Add image at: ${src}</span>
        `;
        frame.appendChild(fallback);
      };

      img.addEventListener("error", applyFallback);
      if (img.complete && img.naturalWidth === 0) {
        applyFallback();
      }
    });
  }

  /* ------------------------------------------------------------------------
     4. Scroll-Triggered Reveals (IntersectionObserver + Immediate Viewport)
     ------------------------------------------------------------------------ */
  function initScrollReveals() {
    const revealEls = Array.from(document.querySelectorAll("[data-reveal], .meter-fill"));
    if (revealEls.length === 0) return;

    const revealItem = (el) => {
      if (el.classList.contains("meter-fill")) {
        el.classList.add("is-visible");
      } else {
        el.classList.add("is-revealed");
      }
    };

    if (!("IntersectionObserver" in window)) {
      revealEls.forEach(revealItem);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            revealItem(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
    );

    revealEls.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96) {
        requestAnimationFrame(() => revealItem(el));
      } else {
        observer.observe(el);
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. Keyboard Page Navigation (Left/Right Arrows when not editing)
     ------------------------------------------------------------------------ */
  function initKeyboardNav() {
    const idx = window.ShritiMagazine.getCurrentPageIndex();
    document.addEventListener("keydown", (e) => {
      const active = document.activeElement;
      if (
        active &&
        (active.isContentEditable ||
          active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA")
      ) {
        return;
      }
      if (document.querySelector(".lightbox-modal.is-open")) return;
      if (document.querySelector(".finale-overlay.is-open")) return;

      if (e.key === "ArrowRight" && idx < ISSUE_PAGES.length - 1) {
        const nextHref = ISSUE_PAGES[idx + 1].href;
        if (window.ShritiTransitions) {
          window.ShritiTransitions.goTo(nextHref, ISSUE_PAGES[idx + 1].title, ISSUE_PAGES[idx + 1].num);
        } else {
          window.location.href = nextHref;
        }
      } else if (e.key === "ArrowLeft" && idx > 0) {
        const prevHref = ISSUE_PAGES[idx - 1].href;
        if (window.ShritiTransitions) {
          window.ShritiTransitions.goTo(prevHref, ISSUE_PAGES[idx - 1].title, ISSUE_PAGES[idx - 1].num);
        } else {
          window.location.href = prevHref;
        }
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const mainEl = document.querySelector(".page-main");
    if (mainEl) {
      const idx = window.ShritiMagazine.getCurrentPageIndex();
      mainEl.setAttribute("data-chapter-bg", ISSUE_PAGES[idx].num);
    }
    buildDrawerAndEditBanner();
    initEditableSystem();
    initImageFallbacks();
    initScrollReveals();
    initKeyboardNav();
  });
})();
