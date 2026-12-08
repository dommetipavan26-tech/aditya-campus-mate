/**
 * Background MV3 service worker for Aditya Mate — Campus Connect Sync.
 */
const DEFAULT_TARGET_URL = "https://dommetipavan26-tech.github.io/aditya-campus-mate/";

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "ADITYA_MATE_SAVE_AND_OPEN") {
    const payload = msg.payload;
    if (!payload || payload.schema !== 1) {
      sendResponse({ ok: false, error: "Invalid payload" });
      return;
    }

    chrome.storage.local.get(["adityaMateTargetUrl"], (stored) => {
      const targetUrl = (msg.targetUrl || stored?.adityaMateTargetUrl || DEFAULT_TARGET_URL).trim() || DEFAULT_TARGET_URL;

      chrome.storage.local.set(
        {
          adityaMateLivePayload: payload,
          adityaMateTargetUrl: targetUrl,
        },
        () => {
          if (!msg.openTab) {
            sendResponse({ ok: true, targetUrl });
            return;
          }

          let targetOrigin = "";
          try {
            targetOrigin = new URL(targetUrl).origin;
          } catch {
            sendResponse({ ok: true, targetUrl });
            return;
          }

          chrome.tabs.query({}, (tabs) => {
            const match = tabs.find((t) => t.url && t.url.startsWith(targetOrigin));
            if (match && match.id != null) {
              chrome.tabs.update(match.id, { active: true });
              if (match.windowId != null) chrome.windows.update(match.windowId, { focused: true });
              chrome.tabs.sendMessage(match.id, { type: "ADITYA_MATE_PUSH_NOW" }).catch(() => {});
              sendResponse({ ok: true, tabId: match.id, reused: true });
            } else {
              chrome.tabs.create({ url: targetUrl }, (newTab) => {
                sendResponse({ ok: true, tabId: newTab?.id, created: true });
              });
            }
          });
        }
      );
    });
    return true;
  }
});
