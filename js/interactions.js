/* ==========================================================================
   THE SHRITI ISSUE — Page-Specific Interactive Modules
   ========================================================================== */

(function () {
  "use strict";

  const prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------------
     PAGE 1: Cover Subtle Pointer Parallax (2D translate3d only)
     ------------------------------------------------------------------------ */
  function initCoverInteractions() {
    const coverPortrait = document.getElementById("coverPortraitFrame");
    if (!coverPortrait || prefersReduced) return;

    const img = coverPortrait.querySelector("img");
    if (!img) return;

    coverPortrait.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const rect = coverPortrait.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      img.style.transform = `translate3d(${(-nx * 10).toFixed(1)}px, ${(-ny * 10).toFixed(1)}px, 0) scale(1.035)`;
    });

    coverPortrait.addEventListener("pointerleave", () => {
      img.style.transform = "";
    });
  }

  /* ------------------------------------------------------------------------
     PAGE 2: Interactive Personality Map & SVG Constellation Connectors
     ------------------------------------------------------------------------ */
  function initPersonalityMap() {
    const shell = document.getElementById("personalityMap");
    const svg = document.getElementById("personalitySvg");
    const portrait = document.getElementById("mapCenterPortrait");
    if (!shell || !svg || !portrait) return;

    const nodes = Array.from(shell.querySelectorAll(".trait-node"));
    const dossierName = document.getElementById("dossierTraitName");
    const dossierTag = document.getElementById("dossierTraitTag");
    const dossierNotes = Array.from(document.querySelectorAll("[data-trait-panel]"));

    const lines = [];

    function drawConnections() {
      svg.innerHTML = "";
      lines.length = 0;

      if (window.innerWidth <= 860) return;

      const shellRect = shell.getBoundingClientRect();
      const portRect = portrait.getBoundingClientRect();
      if (shellRect.width === 0) return;

      svg.setAttribute("viewBox", `0 0 ${shellRect.width} ${shellRect.height}`);

      const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
      const marker = document.createElementNS("http://www.w3.org/2000/svg", "marker");
      marker.setAttribute("id", "editorialArrow");
      marker.setAttribute("viewBox", "0 0 8 8");
      marker.setAttribute("refX", "7");
      marker.setAttribute("refY", "4");
      marker.setAttribute("markerWidth", "5");
      marker.setAttribute("markerHeight", "5");
      marker.setAttribute("orient", "auto");
      const arrowPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
      arrowPath.setAttribute("d", "M 0 1 L 7 4 L 0 7 z");
      arrowPath.setAttribute("fill", "#9F666D");
      marker.appendChild(arrowPath);
      defs.appendChild(marker);
      svg.appendChild(defs);

      const cx = portRect.left - shellRect.left + portRect.width / 2;
      const cy = portRect.top - shellRect.top + portRect.height / 2;

      nodes.forEach((node, idx) => {
        const nr = node.getBoundingClientRect();
        const nxCenter = nr.left - shellRect.left + nr.width / 2;
        const nyCenter = nr.top - shellRect.top + nr.height / 2;

        const isLeft = nxCenter < cx;
        const startX = isLeft ? cx - portRect.width * 0.44 : cx + portRect.width * 0.44;
        const startY = cy + (nyCenter - cy) * 0.35;

        const endX = isLeft ? nr.right - shellRect.left + 4 : nr.left - shellRect.left - 4;
        const endY = nyCenter;

        const ctrlX = (startX + endX) / 2;
        const ctrlY = startY + (endY - startY) * 0.15;

        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", `M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`);
        path.setAttribute("class", "map-line");
        path.setAttribute("marker-end", "url(#editorialArrow)");
        path.style.setProperty("--line-delay", `${200 + idx * 75}ms`);
        path.dataset.trait = node.dataset.trait;

        svg.appendChild(path);
        lines.push(path);
      });
    }

    function selectTrait(traitKey) {
      nodes.forEach((n) => {
        const match = n.dataset.trait === traitKey;
        n.classList.toggle("is-active", match);
        n.classList.toggle("is-dimmed", !match);
      });
      lines.forEach((l) => {
        const match = l.dataset.trait === traitKey;
        l.classList.toggle("is-highlighted", match);
        l.classList.toggle("is-dimmed", !match);
      });

      const activeNode = nodes.find((n) => n.dataset.trait === traitKey);
      if (activeNode) {
        if (dossierName) {
          dossierName.textContent = activeNode.querySelector(".trait-node-title").textContent;
        }
        if (dossierTag) {
          dossierTag.textContent = activeNode.querySelector(".trait-node-num").textContent;
        }
      }

      dossierNotes.forEach((panel) => {
        panel.hidden = panel.getAttribute("data-trait-panel") !== traitKey;
      });
    }

    function clearHoverDim() {
      const currentActive = nodes.find((n) => n.classList.contains("is-active"));
      if (currentActive) {
        selectTrait(currentActive.dataset.trait);
      }
    }

    nodes.forEach((node) => {
      node.addEventListener("click", () => selectTrait(node.dataset.trait));
      node.addEventListener("mouseenter", () => {
        lines.forEach((l) => {
          const match = l.dataset.trait === node.dataset.trait;
          l.classList.toggle("is-highlighted", match);
          l.classList.toggle("is-dimmed", !match);
        });
      });
      node.addEventListener("mouseleave", clearHoverDim);
    });

    drawConnections();
    selectTrait("funny");

    let resizeRaf = null;
    window.addEventListener("resize", () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(drawConnections);
    });
  }

  /* ------------------------------------------------------------------------
     PAGE 3: Moodboard Category Filter & Clipping Note Toggles
     ------------------------------------------------------------------------ */
  function initMoodboard() {
    const canvas = document.getElementById("moodboardCanvas");
    if (!canvas) return;

    const filterBtns = Array.from(document.querySelectorAll("[data-mb-filter]"));
    const clippings = Array.from(canvas.querySelectorAll(".clipping"));

    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const filter = btn.getAttribute("data-mb-filter");
        filterBtns.forEach((b) => b.classList.toggle("is-active", b === btn));

        clippings.forEach((clip) => {
          const cat = clip.getAttribute("data-category") || "all";
          const match = filter === "all" || cat === filter;
          clip.classList.toggle("is-muted-out", !match);
        });
      });
    });

    canvas.querySelectorAll(".clipping-toggle").forEach((toggle) => {
      toggle.addEventListener("click", () => {
        const extra = toggle.previousElementSibling;
        if (!extra || !extra.classList.contains("clipping-extra")) return;
        const willShow = extra.hidden;
        extra.hidden = !willShow;
        toggle.textContent = willShow ? "Hide Margin Note −" : "Open Margin Note +";
      });
    });
  }

  /* ------------------------------------------------------------------------
     PAGE 4: The Shriti Files — Evidence Tabs & Decision Flowchart Switcher
     ------------------------------------------------------------------------ */
  function initShritiFiles() {
    const evidenceTabs = Array.from(document.querySelectorAll("[data-evidence-tab]"));
    const evidencePanels = Array.from(document.querySelectorAll("[data-evidence-panel]"));

    if (evidenceTabs.length > 0) {
      evidenceTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
          const target = tab.getAttribute("data-evidence-tab");
          evidenceTabs.forEach((t) => t.classList.toggle("is-active", t === tab));
          evidencePanels.forEach((p) => {
            p.hidden = p.getAttribute("data-evidence-panel") !== target;
          });
        });
      });
    }

    const flowBtns = Array.from(document.querySelectorAll("[data-flow-case]"));
    const flowPanels = Array.from(document.querySelectorAll("[data-flow-panel]"));
    if (flowBtns.length > 0) {
      flowBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const target = btn.getAttribute("data-flow-case");
          flowBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
          flowPanels.forEach((p) => {
            p.hidden = p.getAttribute("data-flow-panel") !== target;
          });
        });
      });
    }
  }

  /* ------------------------------------------------------------------------
     PAGE 5: Photo Archives — Expand Feature, BTS Strip & Editorial Lightbox
     ------------------------------------------------------------------------ */
  function initGallery() {
    const galleryRoot = document.getElementById("galleryRoot");
    if (!galleryRoot) return;

    /* Expandable composition toggle */
    const expandBtn = document.getElementById("expandFeatureBtn");
    const featureSplit = document.getElementById("galleryFeatureSplit");
    if (expandBtn && featureSplit) {
      expandBtn.addEventListener("click", () => {
        const expanded = featureSplit.classList.toggle("is-expanded");
        expandBtn.textContent = expanded ? "Restore Split Layout" : "Expand Composition";
      });
    }

    /* BTS Horizontal Strip Controls */
    const btsStrip = document.getElementById("btsStrip");
    const btsPrev = document.getElementById("btsPrevBtn");
    const btsNext = document.getElementById("btsNextBtn");
    if (btsStrip && btsPrev && btsNext) {
      btsPrev.addEventListener("click", () => {
        btsStrip.scrollBy({ left: -320, behavior: "smooth" });
      });
      btsNext.addEventListener("click", () => {
        btsStrip.scrollBy({ left: 320, behavior: "smooth" });
      });
    }

    /* Editorial Lightbox Viewer */
    const triggers = Array.from(galleryRoot.querySelectorAll("[data-lightbox-index]"));
    const modal = document.getElementById("lightboxModal");
    if (!modal || triggers.length === 0) return;

    const lbImg = document.getElementById("lightboxImage");
    const lbFallback = document.getElementById("lightboxFallback");
    const lbCounter = document.getElementById("lightboxCounter");
    const lbTitle = document.getElementById("lightboxTitle");
    const lbNote = document.getElementById("lightboxNote");
    const lbClose = document.getElementById("lightboxCloseBtn");
    const lbPrev = document.getElementById("lightboxPrevBtn");
    const lbNext = document.getElementById("lightboxNextBtn");
    const lbPrevMob = document.getElementById("lightboxPrevMob");
    const lbNextMob = document.getElementById("lightboxNextMob");

    let currentIndex = 0;

    function renderSlide(idx) {
      currentIndex = ((idx % triggers.length) + triggers.length) % triggers.length;
      const item = triggers[currentIndex];
      const img = item.querySelector("img");
      const src = img ? img.getAttribute("src") : "";
      const alt = img ? img.getAttribute("alt") : "Archive frame";
      const title = item.getAttribute("data-lb-title") || "Archive Frame";
      const note = item.getAttribute("data-lb-note") || "";

      lbCounter.textContent = `${String(currentIndex + 1).padStart(2, "0")} / ${String(triggers.length).padStart(2, "0")}`;
      lbTitle.textContent = title;
      lbNote.textContent = note;

      lbFallback.hidden = true;
      lbImg.hidden = false;
      lbImg.src = src;
      lbImg.alt = alt;

      lbImg.onerror = () => {
        lbImg.hidden = true;
        lbFallback.hidden = false;
        lbFallback.querySelector(".fallback-title").textContent = title;
        lbFallback.querySelector(".fallback-path").textContent = `Add image at: ${src}`;
      };
    }

    function openLightbox(idx) {
      renderSlide(idx);
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
    }

    function closeLightbox() {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
    }

    triggers.forEach((el) => {
      el.setAttribute("tabindex", "0");
      el.setAttribute("role", "button");
      const idx = parseInt(el.getAttribute("data-lightbox-index"), 10);
      el.addEventListener("click", () => openLightbox(idx));
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openLightbox(idx);
        }
      });
    });

    if (lbClose) lbClose.addEventListener("click", closeLightbox);
    [lbPrev, lbPrevMob].forEach((b) => {
      if (b) b.addEventListener("click", () => renderSlide(currentIndex - 1));
    });
    [lbNext, lbNextMob].forEach((b) => {
      if (b) b.addEventListener("click", () => renderSlide(currentIndex + 1));
    });

    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeLightbox();
    });

    document.addEventListener("keydown", (e) => {
      if (!modal.classList.contains("is-open")) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") renderSlide(currentIndex - 1);
      if (e.key === "ArrowRight") renderSlide(currentIndex + 1);
    });

    /* Mobile Touch Swipe */
    let touchStartX = 0;
    modal.addEventListener(
      "touchstart",
      (e) => {
        if (e.changedTouches && e.changedTouches[0]) {
          touchStartX = e.changedTouches[0].clientX;
        }
      },
      { passive: true }
    );
    modal.addEventListener(
      "touchend",
      (e) => {
        if (!e.changedTouches || !e.changedTouches[0]) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 48) {
          renderSlide(dx > 0 ? currentIndex - 1 : currentIndex + 1);
        }
      },
      { passive: true }
    );
  }

  /* ------------------------------------------------------------------------
     PAGE 7: Special Edition — Letter Unfold & End of Issue Finale
     ------------------------------------------------------------------------ */
  function initFinalNote() {
    const root = document.getElementById("finalNoteRoot");
    if (!root) return;

    const folio = document.getElementById("letterFolio");
    const unfoldBtn = document.getElementById("unfoldLetterBtn");
    const foldBtn = document.getElementById("foldLetterBtn");
    const endIssueBtn = document.getElementById("endIssueBtn");
    const finaleOverlay = document.getElementById("finaleOverlay");
    const stayBtn = document.getElementById("stayOnPageBtn");

    if (unfoldBtn && folio) {
      unfoldBtn.addEventListener("click", () => {
        folio.classList.add("is-opened");
      });
    }

    if (foldBtn && folio) {
      foldBtn.addEventListener("click", () => {
        folio.classList.remove("is-opened");
      });
    }

    if (endIssueBtn && finaleOverlay) {
      endIssueBtn.addEventListener("click", () => {
        finaleOverlay.classList.add("is-open");
        finaleOverlay.setAttribute("aria-hidden", "false");
      });
    }

    if (stayBtn && finaleOverlay) {
      stayBtn.addEventListener("click", () => {
        finaleOverlay.classList.remove("is-open");
        finaleOverlay.setAttribute("aria-hidden", "true");
      });
    }
  }

  /* ------------------------------------------------------------------------
     LIVING EDITORIAL DETAILS: Cursor Aura, Magnetic CTAs & Scroll Parallax
     ------------------------------------------------------------------------ */
  function initLivingDetails() {
    if (prefersReduced) return;

    /* 1. Subtle Editorial Cursor Aura (Mouse devices only) */
    if (window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
      const cursor = document.createElement("div");
      cursor.className = "editorial-cursor";
      cursor.setAttribute("aria-hidden", "true");
      document.body.appendChild(cursor);

      let targetX = -100, targetY = -100;
      let curX = -100, curY = -100;
      let visible = false;

      document.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        targetX = e.clientX;
        targetY = e.clientY;
        if (!visible) {
          visible = true;
          cursor.classList.add("is-visible");
        }
        const overInteractive = e.target.closest("a, button, .photo-frame, [role='button']");
        cursor.classList.toggle("is-hovering", Boolean(overInteractive));
      });

      document.addEventListener("pointerleave", () => {
        visible = false;
        cursor.classList.remove("is-visible");
      });

      const tickCursor = () => {
        curX += (targetX - curX) * 0.18;
        curY += (targetY - curY) * 0.18;
        const offset = cursor.classList.contains("is-hovering") ? 24 : 14;
        cursor.style.transform = `translate3d(${(curX - offset).toFixed(1)}px, ${(curY - offset).toFixed(1)}px, 0)`;
        requestAnimationFrame(tickCursor);
      };
      requestAnimationFrame(tickCursor);
    }

    /* 2. Magnetic Micro-Pull on Primary Editorial Buttons */
    document.querySelectorAll(".btn-editorial").forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.14;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.18;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      btn.addEventListener("pointerleave", () => {
        btn.style.transform = "";
      });
    });

    /* 3. Lightweight 2D Scroll Parallax on Featured Elements */
    const parallaxTargets = Array.from(
      document.querySelectorAll(".collage-inset, .gallery-hero-overlay, .final-portrait-frame, .files-center-reticle")
    );
    if (parallaxTargets.length > 0) {
      let ticking = false;
      const updateParallax = () => {
        ticking = false;
        const vh = window.innerHeight || 800;
        parallaxTargets.forEach((el) => {
          const rect = el.getBoundingClientRect();
          const centerOffset = (rect.top + rect.height / 2 - vh / 2) / vh;
          const shift = Math.max(-18, Math.min(18, centerOffset * -16));
          el.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
        });
      };
      window.addEventListener(
        "scroll",
        () => {
          if (!ticking) {
            ticking = true;
            requestAnimationFrame(updateParallax);
          }
        },
        { passive: true }
      );
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    initCoverInteractions();
    initPersonalityMap();
    initMoodboard();
    initShritiFiles();
    initGallery();
    initFinalNote();
    initLivingDetails();
  });
})();
