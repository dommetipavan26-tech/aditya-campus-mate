/**
 * Background MV3 service worker for Aditya Mate — Campus Connect Sync.
 */
const DEFAULT_TARGET_URL = "https://dommetipavan26-tech.github.io/aditya-campus-mate/";

/**
 * Auto re-sync: when the web app opens and the stored payload is older than
 * maxAgeH, refresh it silently — an authenticated portal tab is reused, or a
 * background tab is opened briefly using the tester's own session cookies.
 * The refreshed payload lands in chrome.storage.local and webBridge pushes it
 * to the open site tab, so a 2-day-old visit shows fresh data automatically.
 */
const AUTO_SYNC_MAX_AGE_H_DEFAULT = 6;
const PORTAL_HOME_URL = "https://info.aec.edu.in/aus/StudentMaster.aspx";
let autoSyncInFlight = false;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function findAuthenticatedPortalTab() {
  const tabs = await chrome.tabs.query({ url: ["https://info.aec.edu.in/*"] });
  return (
    tabs.find((t) => {
      const u = (t.url || "").toLowerCase();
      return u.includes("/aus/") && !u.includes("default.aspx");
    }) || null
  );
}

async function sendCollect(tabId) {
  // The content script may still be injecting right after page load — retry briefly.
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await chrome.tabs.sendMessage(tabId, {
        type: "COLLECT_CAMPUS_DATA",
        openWebApp: false,
      });
    } catch (err) {
      lastErr = err;
      await sleep(600);
    }
  }
  throw lastErr || new Error("Campus Connect tab is not ready for sync");
}

function waitForTabComplete(tabId, timeoutMs) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      chrome.tabs.onUpdated.removeListener(onUpdated);
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs);
    function onUpdated(id, info) {
      if (id === tabId && info.status === "complete") {
        clearTimeout(timer);
        finish();
      }
    }
    chrome.tabs.onUpdated.addListener(onUpdated);
  });
}

async function autoSyncIfStale(maxAgeH) {
  if (autoSyncInFlight) return { ok: false, reason: "already-syncing" };
  autoSyncInFlight = true;
  let createdTabId = null;
  try {
    const stored = await chrome.storage.local.get(["adityaMateLivePayload"]);
    const payload = stored?.adityaMateLivePayload;
    if (!payload || payload.schema !== 1) return { ok: false, reason: "no-stored-sync" };
    const syncedAt = Date.parse(payload.syncedAt || "");
    if (!Number.isFinite(syncedAt)) return { ok: false, reason: "bad-syncedAt" };
    const maxH =
      Number.isFinite(Number(maxAgeH)) && Number(maxAgeH) > 0
        ? Number(maxAgeH)
        : AUTO_SYNC_MAX_AGE_H_DEFAULT;
    if (Date.now() - syncedAt < maxH * 3600_000) return { ok: true, reason: "fresh" };

    let tab = await findAuthenticatedPortalTab();
    if (!tab || tab.id == null) {
      const created = await chrome.tabs.create({ url: PORTAL_HOME_URL, active: false });
      createdTabId = created?.id ?? null;
      if (createdTabId == null) return { ok: false, reason: "tab-create-failed" };
      await waitForTabComplete(createdTabId, 6000);
      await sleep(350); // let document_idle content scripts finish attaching
      tab = { id: createdTabId };
    }
    const resp = await sendCollect(tab.id);
    if (resp?.ok) return { ok: true, reason: "refreshed" };
    return { ok: false, reason: resp?.error || "sync-failed" };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  } finally {
    if (createdTabId != null) {
      try {
        await chrome.tabs.remove(createdTabId);
      } catch {
        // tab already closed
      }
    }
    autoSyncInFlight = false;
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "ADITYA_MATE_REFRESH_IF_STALE") {
    autoSyncIfStale(msg.maxAgeH).then((result) => sendResponse(result));
    return true; // async response
  }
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
