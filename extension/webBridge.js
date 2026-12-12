/**
 * Runs on Aditya Mate web app origins (localhost, 127.0.0.1, netlify.app, vercel.app, github.io).
 * Bridges chrome.storage.local -> window.postMessage({ type: "ADITYA_MATE_LIVE_SYNC", payload }).
 */
(function () {
  "use strict";

  let appReadySeen = false;

  function looksLikeAdityaMate() {
    return appReadySeen || /Aditya Mate/i.test(document.title || "");
  }

  function pushStoredPayload(explicit) {
    if (!looksLikeAdityaMate()) return;
    chrome.storage.local.get(["adityaMateLivePayload"], (res) => {
      const payload = res?.adityaMateLivePayload;
      if (payload && payload.schema === 1 && Array.isArray(payload.attendance)) {
        window.postMessage(
          {
            type: "ADITYA_MATE_LIVE_SYNC",
            source: "extension",
            explicit: explicit === true,
            payload,
          },
          "*"
        );
      }
    });
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    if (event.data?.type === "ADITYA_MATE_READY") {
      appReadySeen = true;
      pushStoredPayload(false);
      // Ask the background to refresh the stored sync when it is older than
      // the site's pageMaxAgeH — this is what updates a 2-day-old payload
      // the moment the tester re-opens the web app.
      try {
        chrome.runtime?.sendMessage?.({
          type: "ADITYA_MATE_REFRESH_IF_STALE",
          maxAgeH: event.data?.maxAgeH,
        });
      } catch {
        // background without the refresh listener — ignore
      }
    } else if (event.data?.type === "ADITYA_MATE_CLEAR_EXTENSION_SYNC") {
      chrome.storage.local.remove(["adityaMateLivePayload"]);
    }
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && changes.adityaMateLivePayload?.newValue) {
      pushStoredPayload(true);
    }
  });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "ADITYA_MATE_PUSH_NOW") {
      pushStoredPayload(true);
      sendResponse({ ok: true });
    }
  });

  if (document.readyState === "complete" || document.readyState === "interactive") {
    pushStoredPayload();
  } else {
    document.addEventListener("DOMContentLoaded", pushStoredPayload);
  }
})();
