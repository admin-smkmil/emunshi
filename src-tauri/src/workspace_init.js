// Injected only into the dedicated remote workspace WebView. It grants no
// native authority: all it does is turn new-tab/blank-target requests into
// ordinary top-level navigations so the Rust navigation handler can classify
// them. Internal/Auth stays in the workspace; allowlisted ecosystem links open
// in the system browser; other HTTP(S) external applications open in their own
// isolated window; everything else is blocked by Rust.
(() => {
  "use strict";

  try {
    if (window.top !== window.self) {
      return;
    }
  } catch (_error) {
    return;
  }

  // The public e-Munshi landing page has a continuously running background
  // animation ("gh-drift"). On WebView2 it kept the shared GPU process at about
  // one full CPU core even while the workspace was idle, with high memory use.
  // The site already supports prefers-reduced-motion; enforce the same static
  // presentation in the desktop workspace without touching page functionality.
  const installDesktopReducedMotion = () => {
    if (document.getElementById("emunshi-desktop-reduced-motion")) {
      return;
    }
    const style = document.createElement("style");
    style.id = "emunshi-desktop-reduced-motion";
    style.textContent =
      "*, *::before, *::after { animation: none !important; scroll-behavior: auto !important; }";
    (document.head || document.documentElement).appendChild(style);
  };
  if (document.documentElement) {
    installDesktopReducedMotion();
  } else {
    document.addEventListener("DOMContentLoaded", installDesktopReducedMotion, { once: true });
  }

  const go = (raw) => {
    try {
      const url = new URL(String(raw), window.location.href);
      if (url.protocol === "https:" || url.protocol === "http:" || url.protocol === "mailto:") {
        window.location.assign(url.href);
      }
    } catch (_error) {
      // Malformed or non-navigable values are simply ignored.
    }
    return null;
  };

  try {
    window.open = (url) => go(url);
  } catch (_error) {
    // A frozen built-in is left untouched; Rust still denies popups.
  }

  document.addEventListener(
    "click",
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      const anchor = target.closest("a[href]");
      if (!anchor || anchor.hasAttribute("download")) {
        return;
      }
      let url;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch (_error) {
        return;
      }
      const isHttp = url.protocol === "https:" || url.protocol === "http:";
      const leavesOrigin = isHttp && url.origin !== window.location.origin;
      if (leavesOrigin || url.protocol === "mailto:" || anchor.target === "_blank") {
        event.preventDefault();
        event.stopImmediatePropagation();
        go(url.href);
      }
    },
    true,
  );
})();
