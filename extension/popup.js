(function () {
  "use strict";

  const GITHUB_PAGES_URL = "https://dommetipavan26-tech.github.io/aditya-campus-mate/";
  const LOCAL_DEV_URL = "http://localhost:5173/";
  const DEFAULT_URL = GITHUB_PAGES_URL;
  const targetInput = document.getElementById("targetUrl");
  const presetGithubBtn = document.getElementById("presetGithubBtn");
  const presetLocalBtn = document.getElementById("presetLocalBtn");
  const portalBadge = document.getElementById("portalBadge");
  const syncOpenBtn = document.getElementById("syncOpenBtn");
  const copyJsonBtn = document.getElementById("copyJsonBtn");
  const downloadJsonBtn = document.getElementById("downloadJsonBtn");
  const clearBtn = document.getElementById("clearBtn");
  const statusMsg = document.getElementById("statusMsg");

  function setStatus(text, isError) {
    statusMsg.textContent = text;
    statusMsg.style.color = isError ? "var(--danger)" : "var(--muted)";
  }

  function renderStoredSummary(payload) {
    if (!payload) {
      copyJsonBtn.disabled = true;
      downloadJsonBtn.disabled = true;
      return;
    }
    copyJsonBtn.disabled = false;
    downloadJsonBtn.disabled = false;
    const roll = payload.profile?.rollNo || "Student";
    const attCount = Array.isArray(payload.attendance) ? payload.attendance.length : 0;
    const when = payload.syncedAt ? new Date(payload.syncedAt).toLocaleTimeString() : "";
    setStatus(`Saved: ${roll} · ${attCount} courses synced (${when})`);
  }

  function findPortalTab(callback) {
    chrome.tabs.query({ url: ["https://info.aec.edu.in/*"] }, (tabs) => {
      const authenticated = tabs.find((t) => {
        const u = (t.url || "").toLowerCase();
        return u.includes("/aus/") && !u.includes("default.aspx");
      });
      const loginTab = tabs.find((t) => (t.url || "").toLowerCase().includes("default.aspx"));
      callback({ authenticated, loginTab });
    });
  }

  chrome.storage.local.get(["adityaMateTargetUrl", "adityaMateLivePayload"], (res) => {
    targetInput.value = res?.adityaMateTargetUrl || DEFAULT_URL;
    renderStoredSummary(res?.adityaMateLivePayload || null);
  });

  targetInput.addEventListener("change", () => {
    const val = targetInput.value.trim() || DEFAULT_URL;
    chrome.storage.local.set({ adityaMateTargetUrl: val });
  });

  presetGithubBtn?.addEventListener("click", () => {
    targetInput.value = GITHUB_PAGES_URL;
    chrome.storage.local.set({ adityaMateTargetUrl: GITHUB_PAGES_URL });
    setStatus("Target set to GitHub Pages live URL.");
  });

  presetLocalBtn?.addEventListener("click", () => {
    targetInput.value = LOCAL_DEV_URL;
    chrome.storage.local.set({ adityaMateTargetUrl: LOCAL_DEV_URL });
    setStatus("Target set to localhost:5173 preview.");
  });

  findPortalTab(({ authenticated, loginTab }) => {
    if (authenticated) {
      portalBadge.textContent = "Logged-in Campus Connect tab ready";
      portalBadge.className = "pill pill-ok";
    } else if (loginTab) {
      portalBadge.textContent = "Sign in on Campus Connect login tab first";
      portalBadge.className = "pill pill-warn";
    } else {
      portalBadge.textContent = "Open info.aec.edu.in/aus and log in first";
      portalBadge.className = "pill pill-err";
    }
  });

  syncOpenBtn.addEventListener("click", () => {
    const targetUrl = targetInput.value.trim() || DEFAULT_URL;
    chrome.storage.local.set({ adityaMateTargetUrl: targetUrl });

    findPortalTab(({ authenticated }) => {
      if (!authenticated || authenticated.id == null) {
        setStatus("Open & sign into info.aec.edu.in/aus in a tab first.", true);
        return;
      }
      syncOpenBtn.disabled = true;
      setStatus("Extracting timetable, attendance, marks, grades & calendar...");

      chrome.tabs.sendMessage(
        authenticated.id,
        { type: "COLLECT_CAMPUS_DATA", openWebApp: true, targetUrl },
        (resp) => {
          syncOpenBtn.disabled = false;
          if (chrome.runtime.lastError) {
            setStatus("Refresh your Campus Connect tab once and try again.", true);
            return;
          }
          if (!resp?.ok) {
            setStatus(resp?.error || "Failed to extract portal data", true);
            return;
          }
          renderStoredSummary(resp.payload);
        }
      );
    });
  });

  copyJsonBtn.addEventListener("click", () => {
    chrome.storage.local.get(["adityaMateLivePayload"], async (res) => {
      const payload = res?.adityaMateLivePayload;
      if (!payload) {
        setStatus("Sync live data first before copying.", true);
        return;
      }
      try {
        await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
        setStatus("Copied live JSON! Paste in Aditya Mate → Sandbox.");
      } catch {
        setStatus("Clipboard denied — use Download .json instead.", true);
      }
    });
  });

  downloadJsonBtn.addEventListener("click", () => {
    chrome.storage.local.get(["adityaMateLivePayload"], (res) => {
      const payload = res?.adityaMateLivePayload;
      if (!payload) {
        setStatus("Sync live data first before downloading.", true);
        return;
      }
      const roll = (payload.profile?.rollNo || "aditya-mate").toLowerCase().replace(/[^a-z0-9_-]/g, "");
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${roll}.adityamate.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatus("Downloaded .json! Send to mobile & open Import .json File.");
    });
  });

  clearBtn.addEventListener("click", () => {
    chrome.storage.local.remove(["adityaMateLivePayload"], () => {
      renderStoredSummary(null);
      setStatus("Cleared saved sync payload from extension.");
    });
  });
})();
