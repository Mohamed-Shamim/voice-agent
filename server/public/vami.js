import VamiCore from "./VamiCore.js";
import VamiUI from "./VamiUI.js";

/**
 * vami AI Voice Platform
 * Main Bootstrapper
 */
(function (global) {
  const config = global.vamiConfig || {};

  if (!config.agentId || !config.apiKey) {
    console.error("[vami] apiKey and agentId are required in window.vamiConfig");
    return;
  }

  // 1. Zero-Latency Preconnect
  const preconnect = () => {
    // DNS + TLS Warmup
    const host = config.wsUrl ? new URL(config.wsUrl).origin : global.location.origin;
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = host;
    document.head.appendChild(link);

    // Token Prefetch & Soft Warmup logic handled inside Core
  };

  if (config.preload !== false) {
    preconnect();
  }

  // 2. Initialize Core Engine
  const core = new VamiCore(config);
  global.vami = core;

  // 3. Initialize UI Engine (unless autoRender is false)
  let ui = null;
  if (config.ui?.autoRender !== false) {
    ui = new VamiUI(core);
    ui.init();
  }

  // 4. DX: Auto-trigger Binding
  const bindTriggers = () => {
    const triggers = document.querySelectorAll("[data-vami-trigger]");
    triggers.forEach(el => {
      el.addEventListener("click", () => core.toggle());
      el.style.cursor = "pointer";
    });

    if (config.trigger) {
      const customTrigger = document.querySelector(config.trigger);
      if (customTrigger) {
        customTrigger.addEventListener("click", () => core.toggle());
        customTrigger.style.cursor = "pointer";
      }
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindTriggers);
  } else {
    bindTriggers();
  }

  // 5. Intelligent Prewarm
  core.prewarm({
    url: global.location.href,
    referrer: document.referrer,
  });

  console.log("[vami] Platform Ready.");
})(window);
