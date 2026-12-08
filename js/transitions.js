/* ==========================================================================
   THE SHRITI ISSUE — Cinematic Page Transitions
   ========================================================================== */

(function () {
  "use strict";

  const NAV_STATE_KEY = "shriti_nav_transition_v1";
  const prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let curtain = null;
  let kickerEl = null;
  let titleEl = null;
  let isTransitioning = false;

  function ensureCurtain() {
    if (curtain) return;
    curtain = document.createElement("div");
    curtain.className = "page-transition-curtain";
    curtain.setAttribute("aria-hidden", "true");
    curtain.innerHTML = `
      <div class="curtain-label">
        <span class="curtain-label-kicker" id="curtainKicker">ISSUE 01</span>
        <span class="curtain-label-title" id="curtainTitle">The Shriti Issue</span>
      </div>
    `;
    document.body.appendChild(curtain);
    kickerEl = document.getElementById("curtainKicker");
    titleEl = document.getElementById("curtainTitle");
  }

  function safeReadTransition() {
    try {
      const raw = sessionStorage.getItem(NAV_STATE_KEY);
      if (!raw) return null;
      sessionStorage.removeItem(NAV_STATE_KEY);
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  function safeWriteTransition(data) {
    try {
      sessionStorage.setItem(NAV_STATE_KEY, JSON.stringify(data));
    } catch (_) {
      /* Ignore */
    }
  }

  function activatePage() {
    requestAnimationFrame(() => {
      document.body.classList.add("is-page-active");
    });
  }

  function goTo(href, title, num) {
    if (!href || isTransitioning) return;

    if (prefersReduced) {
      window.location.href = href;
      return;
    }

    ensureCurtain();
    isTransitioning = true;

    const labelNum = num ? `CHAPTER ${num}` : "THE SHRITI ISSUE";
    const labelTitle = title || "Turning Page";
    if (kickerEl) kickerEl.textContent = labelNum;
    if (titleEl) titleEl.textContent = labelTitle;

    safeWriteTransition({ num: labelNum, title: labelTitle, ts: Date.now() });

    curtain.classList.remove("is-lifted", "is-arriving");
    void curtain.offsetWidth;
    curtain.classList.add("is-entering");

    window.setTimeout(() => {
      window.location.href = href;
    }, 520);
  }

  window.ShritiTransitions = { goTo };

  document.addEventListener("DOMContentLoaded", () => {
    ensureCurtain();

    const pending = safeReadTransition();
    if (pending && !prefersReduced && Date.now() - (pending.ts || 0) < 6000) {
      if (kickerEl) kickerEl.textContent = pending.num || "THE SHRITI ISSUE";
      if (titleEl) titleEl.textContent = pending.title || "";
      curtain.classList.add("is-arriving");

      window.setTimeout(() => {
        curtain.classList.add("is-lifted");
        curtain.classList.remove("is-arriving");
        activatePage();
      }, 110);
    } else {
      activatePage();
    }

    /* Intercept internal magazine page links */
    document.addEventListener("click", (e) => {
      const link = e.target.closest("a");
      if (!link) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }

      const href = link.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("http") || href.startsWith("mailto:")) {
        return;
      }
      if (!href.endsWith(".html")) return;

      e.preventDefault();
      const title = link.getAttribute("data-page-title") || link.textContent.trim();
      const num = link.getAttribute("data-page-num") || "";
      goTo(href, title, num);
    });
  });

  /* Reset curtain cleanly if navigating via browser back/forward cache */
  window.addEventListener("pageshow", (event) => {
    isTransitioning = false;
    if (event.persisted && curtain) {
      curtain.classList.remove("is-entering", "is-arriving", "is-lifted");
      curtain.style.transform = "translateY(100%)";
      activatePage();
    }
  });
})();
