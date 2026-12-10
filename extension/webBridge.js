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
    } else if (event.data?.type === "ADITYA_MATE_CLEAR_EXTENSION_SYNC") {
      chrome.storage.local.remove(["adityaMateLivePayload"]);
    }
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && changes.adityaMateLivePayload?.newValue) {
      pushStoredPayload();
    }
  });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "ADITYA_MATE_PUSH_NOW") {
      pushStoredPayload();
      sendResponse({ ok: true });
    }
  });

  if (document.readyState === "complete" || document.readyState === "interactive") {
    pushStoredPayload();
  } else {
    document.addEventListener("DOMContentLoaded", pushStoredPayload);
  }
})();
