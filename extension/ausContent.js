/**
 * Runs inside authenticated Aditya University Campus Connect pages (info.aec.edu.in/aus/*).
 * Never runs on default.aspx (login / Cloudflare Turnstile page) and never touches passwords or cookies.
 */
(function () {
  "use strict";

  if (window !== window.top) return;
  const pathLower = window.location.pathname.toLowerCase();
  if (pathLower.includes("default.aspx") || pathLower.includes("login")) return;

  const baseMatch = window.location.pathname.match(/^\/([^/]+)\//);
  const basePrefix = baseMatch ? `/${baseMatch[1]}/` : "/aus/";
  const portalOrigin = window.location.origin;

  const PROFILE_URL = `${portalOrigin}${basePrefix}Academics/studentprofile.aspx/ShowStudentProfileNew`;
  const PROFILE_PAGE_URL = `${portalOrigin}${basePrefix}Academics/StudentProfile.aspx?scrid=17`;
  const TIMETABLE_URL = `${portalOrigin}${basePrefix}Academics/studenttimetableoption.aspx`;
  const TIMETABLE_REPORT_URL = `${portalOrigin}${basePrefix}Academics/TimeTableReport.aspx?scrid=18`;
  const TIMETABLE_REPORT_AJAX_URL = `${portalOrigin}${basePrefix}Academics/TimeTableReport.aspx/getTimeTableReport`;
  const MARKS_URL = `${portalOrigin}${basePrefix}Academics/StudentMarksReport.aspx?scrid=15`;
  const MARKS_AJAX_URL = `${portalOrigin}${basePrefix}Academics/StudentMarksReport.aspx/ShowMarks`;
  const REG_URL = `${portalOrigin}${basePrefix}academics/studentcourseregistration.aspx?scrid=255`;
  const SYLLABUS_URL = `${portalOrigin}${basePrefix}academics/syllabusdownload.aspx?scrid=36`;
  const CALENDAR_URL = `${portalOrigin}${basePrefix}Academics/AcademicCalenderReport.aspx?scrid=1`;
  const HALLTICKET_URL = `${portalOrigin}${basePrefix}examinations/studenthallticket.aspx?scrid=30`;
  const EXAM_URL = `${portalOrigin}${basePrefix}Examinations/studentexamtimetable.aspx/ShowStudentData`;

  function parser() {
    return window.AdityaMateParser;
  }

  function sessionExpiredError() {
    return new Error(
      "Campus Connect session expired. Please sign in again on info.aec.edu.in/aus/default.aspx."
    );
  }

  async function timedFetch(url, options) {
    const t0 = performance.now();
    const res = await fetch(url, { credentials: "include", ...options });
    const durationMs = Math.round(performance.now() - t0);
    const text = await res.text();
    const looksLoggedOut =
      (res.redirected && res.url.toLowerCase().includes("default.aspx")) ||
      /turnstile|Student Login|txtUserId|btnLogin/i.test(text);
    return { statusCode: res.status, ok: res.ok, durationMs, text, looksLoggedOut };
  }

  /**
   * The profile AJAX endpoint occasionally returns transient 500s (app-pool
   * recycles, session races). Retry up to 3 attempts with backoff before
   * giving up so a hiccup does not cost the whole sync its student data.
   * statusCode 0 means every attempt failed at the network layer.
   */
  async function fetchProfileWithRetry(onProgress) {
    const backoffMs = [500, 1200];
    let last = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      if (attempt > 1 && typeof onProgress === "function") {
        onProgress(`1/7 Retrying profile (${attempt}/3)...`);
      }
      try {
        last = await timedFetch(PROFILE_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: "{}",
        });
      } catch {
        last = { statusCode: 0, ok: false, durationMs: 0, text: "", looksLoggedOut: false };
      }
      // 2xx/3xx/4xx are final answers — only 5xx and network errors are retried.
      if (last.statusCode > 0 && last.statusCode < 500) return { res: last, attempts: attempt };
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, backoffMs[attempt - 1]));
    }
    return { res: last, attempts: 3 };
  }

  /**
   * Fetch the bio-data photo with the authenticated session and embed it as a
   * data URL, so the web app can show the portal picture without ever calling
   * the portal again (the site must work fully offline from the .json alone).
   */
  async function fetchPhotoDataUrl(src) {
    try {
      const abs = new URL(src, `${portalOrigin}${basePrefix}`).toString();
      if (!abs.startsWith(portalOrigin)) return null; // never leave the portal origin
      const t0 = performance.now();
      const res = await fetch(abs, { credentials: "include" });
      const durationMs = Math.round(performance.now() - t0);
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob.type.startsWith("image/") || blob.size === 0 || blob.size > 1_500_000) return null;
      let dataUrl = null;
      if (blob.size > 60_000 && typeof createImageBitmap === "function") {
        try {
          const bmp = await createImageBitmap(blob);
          const maxDim = 256;
          const scale = Math.min(1, maxDim / Math.max(bmp.width || 1, bmp.height || 1));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(bmp.width * scale));
          canvas.height = Math.max(1, Math.round(bmp.height * scale));
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
            dataUrl = canvas.toDataURL("image/jpeg", 0.82);
          }
          bmp.close();
        } catch {
          dataUrl = null;
        }
      }
      if (!dataUrl) {
        dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
      }
      if (typeof dataUrl !== "string" || dataUrl.length < 32) return null;
      return { dataUrl, durationMs, path: new URL(abs).pathname };
    } catch {
      return null;
    }
  }

  // Required-data accordion sections on the home page ONLY:
  // bio data, grades present (attendance), previous grades, outings.
  // Deliberately excluded: BACKLOGS, FEE, COUNSELING, DISCIPLINARY —
  // not on the required list, so those columns are never opened.
  const HOME_SECTIONS = ["BIO-DATA", "PERFORMANCE (Present)", "PERFORMANCE (Past)", "OUTINGS"];

  /**
   * Expand the required academic accordion sections inside a document (either
   * the active #capIframeId StudentProfile iframe or a hidden StudentProfile
   * iframe) so the portal's own jQuery/ASP.NET click handlers populate each
   * panel with the exact server parameters required by ShowStudentProfileNew.
   *
   * Important:
   * - On StudentProfile.aspx, `<h1>` headers are siblings of each other or paired
   *   with `[role="tabpanel"]` / `.ui-accordion-content` divs, so we must NEVER
   *   treat the next `<h1>` as a populated panel!
   * - Capture each panel's HTML immediately after it loads so clicking the next
   *   section can never lose previously loaded tables.
   * - For day scholars, OUTINGS is empty — wait briefly and skip cleanly if empty.
   */
  async function expandHomeSectionsInDoc(doc) {
    const capturedChunks = [];
    if (!doc) return capturedChunks;
    try {
      let tabs = Array.from(
        doc.querySelectorAll('[role="tab"], h1.ui-accordion-header, #tblReport h1, #divProfile h1')
      );
      if (tabs.length === 0) {
        tabs = Array.from(doc.querySelectorAll("h1, h2, h3, h4, a, button, legend, div, span"));
      }
      const panels = Array.from(doc.querySelectorAll('[role="tabpanel"], .ui-accordion-content'));

      const normalize = (s) =>
        String(s || "")
          .replace(/\s+/g, " ")
          .replace(/^[\s▶▸►•\-–>]+/, "")
          .trim()
          .toLowerCase();

      const findPanelForTab = (tabEl, tabIdx) => {
        const ctrlId = tabEl.getAttribute?.("aria-controls");
        if (ctrlId) {
          const byId = doc.getElementById(ctrlId);
          if (byId) return byId;
        }
        const sib = tabEl.nextElementSibling;
        if (sib && sib.tagName === "DIV") return sib;
        if (tabIdx >= 0 && panels[tabIdx]) return panels[tabIdx];
        return null;
      };

      const totalTablesNow = () => doc.querySelectorAll("table").length;

      for (const sectionName of HOME_SECTIONS) {
        const want = sectionName.toLowerCase();
        let matchIdx = -1;
        let matchEl = null;
        for (let i = 0; i < tabs.length; i++) {
          if (normalize(tabs[i].textContent) === want) {
            matchIdx = i;
            matchEl = tabs[i]; // last match wins = innermost
          }
        }
        if (!matchEl || typeof matchEl.click !== "function") continue;

        const panel = findPanelForTab(matchEl, matchIdx);
        const alreadyLen = panel ? panel.innerHTML.trim().length : 0;
        if (alreadyLen > 40) {
          capturedChunks.push(panel.innerHTML);
          continue;
        }

        const tablesBefore = totalTablesNow();
        matchEl.click();

        // Day scholars have no outings — short wait and skip cleanly if empty.
        const maxWaitMs = want === "outings" ? 600 : 4500;
        const started = performance.now();
        while (performance.now() - started < maxWaitMs) {
          await new Promise((resolve) => setTimeout(resolve, 150));
          const livePanel = findPanelForTab(matchEl, matchIdx);
          if (livePanel && livePanel.innerHTML.trim().length > 40) {
            capturedChunks.push(livePanel.innerHTML);
            break;
          }
          if (!livePanel && totalTablesNow() > tablesBefore) {
            break;
          }
        }
      }

      // Also collect any visible/populated tabpanels not already captured
      const seenSet = new Set(capturedChunks.map((c) => c.trim()));
      for (const p of doc.querySelectorAll('[role="tabpanel"], .ui-accordion-content')) {
        const html = p.innerHTML.trim();
        if (html.length > 40 && !seenSet.has(html)) {
          seenSet.add(html);
          capturedChunks.push(html);
        }
      }
    } catch {
      // Never let UI expansion break the sync.
    }
    return capturedChunks;
  }

  async function readUrlViaHiddenIframe(url, readyCheck, maxWaitMs) {
    const t0 = performance.now();
    let hidden = null;
    try {
      hidden = document.createElement("iframe");
      hidden.style.cssText = "position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;";
      hidden.setAttribute("aria-hidden", "true");
      const loaded = new Promise((resolve) => {
        const timer = window.setTimeout(() => resolve(false), 6000);
        hidden.onload = () => {
          window.clearTimeout(timer);
          resolve(true);
        };
        hidden.onerror = () => {
          window.clearTimeout(timer);
          resolve(false);
        };
      });
      hidden.src = url;
      document.body?.appendChild(hidden);
      const ok = await loaded;
      if (!ok || !hidden.contentDocument) {
        return { html: "", durationMs: Math.round(performance.now() - t0) };
      }
      const started = performance.now();
      const waitBudget = maxWaitMs || 3500;
      while (performance.now() - started < waitBudget) {
        const htmlNow = hidden.contentDocument.documentElement?.outerHTML || "";
        if (typeof readyCheck === "function" && readyCheck(htmlNow, hidden.contentDocument)) {
          return { html: htmlNow, durationMs: Math.round(performance.now() - t0) };
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      return {
        html: hidden.contentDocument.documentElement?.outerHTML || "",
        durationMs: Math.round(performance.now() - t0),
      };
    } catch {
      return { html: "", durationMs: Math.round(performance.now() - t0) };
    } finally {
      try {
        hidden?.remove();
      } catch {
        // ignore cleanup error
      }
    }
  }

  /**
   * Read the live StudentProfile.aspx accordion HTML — first from an already
   * loaded #capIframeId iframe on StudentMaster.aspx, otherwise by briefly
   * loading StudentProfile.aspx?scrid=17 in a hidden same-origin iframe.
   */
  async function readProfileFromIframe() {
    const t0 = performance.now();
    try {
      const existing = document.querySelector(
        "iframe#capIframeId, iframe[name='capIframe'], iframe[src*='StudentProfile' i]"
      );
      if (existing && existing.contentDocument) {
        const framePath = (existing.contentWindow?.location?.pathname || "").toLowerCase();
        if (framePath.includes("studentprofile.aspx")) {
          const chunks = await expandHomeSectionsInDoc(existing.contentDocument);
          const docHtml = existing.contentDocument.documentElement?.outerHTML || "";
          const combined = [...chunks, docHtml].filter(Boolean).join("\n");
          if (combined.length > 500) {
            return { html: combined, durationMs: Math.round(performance.now() - t0), source: "capIframe" };
          }
        }
      }
    } catch {
      // fall through to hidden iframe
    }

    // Load StudentProfile.aspx?scrid=17 inside a temporary hidden same-origin iframe
    let hidden = null;
    try {
      hidden = document.createElement("iframe");
      hidden.style.cssText = "position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;";
      hidden.setAttribute("aria-hidden", "true");
      const loaded = new Promise((resolve) => {
        const timer = window.setTimeout(() => resolve(false), 6000);
        hidden.onload = () => {
          window.clearTimeout(timer);
          resolve(true);
        };
        hidden.onerror = () => {
          window.clearTimeout(timer);
          resolve(false);
        };
      });
      hidden.src = PROFILE_PAGE_URL;
      document.body?.appendChild(hidden);
      const ok = await loaded;
      if (!ok || !hidden.contentDocument) return { html: "", durationMs: Math.round(performance.now() - t0), source: "hiddenIframe" };
      // Give jQuery UI accordion init a brief tick to attach handlers
      await new Promise((resolve) => setTimeout(resolve, 450));
      const chunks = await expandHomeSectionsInDoc(hidden.contentDocument);
      const docHtml = hidden.contentDocument.documentElement?.outerHTML || "";
      const combined = [...chunks, docHtml].filter(Boolean).join("\n");
      return { html: combined, durationMs: Math.round(performance.now() - t0), source: "hiddenIframe" };
    } catch {
      return { html: "", durationMs: Math.round(performance.now() - t0), source: "hiddenIframe" };
    } finally {
      try {
        hidden?.remove();
      } catch {
        // ignore cleanup error
      }
    }
  }

  async function collectLiveCampusConnectData(onProgress) {
    const P = parser();
    if (!P) throw new Error("AdityaMateParser not loaded");

    const syncLog = [];
    // Every data source actually attempted — appended to the failure message
    // so a screenshot of the popup error proves which build ran and what it tried.
    const sourcesTried = [];
    const step = (msg) => {
      if (typeof onProgress === "function") onProgress(msg);
    };

    // 1. Session probe (timetable page — reused in step 3) + Master Profile.
    //    Probing first fails fast with a clear "sign in again" message instead
    //    of letting a logged-out session masquerade as an empty export.
    step("1/7 Checking session & profile...");
    const probeRes = await timedFetch(TIMETABLE_URL);
    if (probeRes.looksLoggedOut || probeRes.statusCode === 401) throw sessionExpiredError();

    const { res: profileRes, attempts } = await fetchProfileWithRetry(step);
    if (profileRes.looksLoggedOut || profileRes.statusCode === 401) throw sessionExpiredError();
    if (!profileRes.statusCode) {
      throw new Error("Network error while reading your profile. Check your connection and retry.");
    }
    let profileResult = P.parseProfileHtml(profileRes.text);
    syncLog.push({
      endpoint: "POST /Academics/studentprofile.aspx/ShowStudentProfileNew",
      statusCode: profileRes.statusCode,
      durationMs: profileRes.durationMs,
      summary:
        `Extracted ${profileResult.attendance.length} attendance rows & ` +
        `${profileResult.gradeSemesters.length} grade semesters` +
        (attempts > 1 ? ` (after ${attempts} attempts)` : ""),
    });
    sourcesTried.push(attempts > 1 ? `profile ×${attempts}` : "profile");

    // Fallback A: the direct AJAX POST 500'd or came back empty → read the
    // portal's own StudentProfile.aspx accordion inside #capIframeId (or a
    // temporary hidden same-origin iframe), so Campus Connect's own scripts
    // call ShowStudentProfileNew with the exact parameters it expects.
    if (
      profileRes.statusCode >= 500 ||
      profileResult.attendance.length === 0 ||
      Object.keys(profileResult.profile).length === 0
    ) {
      step("1/7 Reading StudentProfile accordion...");
      sourcesTried.push("profile iframe");
      const iframeRes = await readProfileFromIframe();
      if (iframeRes.html) {
        const salvage = P.salvageProfileFromPage(iframeRes.html, profileResult);
        if (salvage.salvaged.total > 0 || (!profileResult.profilePhotoSrc && salvage.result.profilePhotoSrc)) {
          profileResult = salvage.result;
          syncLog.push({
            endpoint: `IFRAME /Academics/StudentProfile.aspx (${iframeRes.source})`,
            statusCode: 200,
            durationMs: iframeRes.durationMs,
            summary:
              `Extracted ${salvage.salvaged.attendance} attendance rows, ` +
              `${salvage.salvaged.gradeSemesters} grade semesters, ` +
              `${salvage.salvaged.profileFields} bio fields`,
          });
        }
      }
    }

    // 1.5 Home page (StudentMaster.aspx) — carries the greeting name, header
    //     photo (#imgstudent) and left-menu links.
    step("1/7 Reading home header & links...");
    let homeHtml = "";
    let homeMs = 0;
    try {
      if (/studentmaster\.aspx/i.test(window.location.pathname)) {
        const t0 = performance.now();
        homeHtml = document.documentElement.outerHTML;
        homeMs = Math.round(performance.now() - t0);
      } else {
        const homeRes = await timedFetch(`${portalOrigin}${basePrefix}StudentMaster.aspx`);
        if (homeRes.ok && !homeRes.looksLoggedOut) {
          homeHtml = homeRes.text;
          homeMs = homeRes.durationMs;
        }
      }
    } catch {
      // Best-effort — the profile sources above still apply.
    }

    let homeExtras = { name: "", photoSrc: "", links: {} };
    if (homeHtml) {
      sourcesTried.push("home page");
      homeExtras = P.parseStudentMasterExtras(homeHtml);
      const homeSalvage = P.salvageProfileFromPage(homeHtml, profileResult);
      profileResult = homeSalvage.result;
      let nameAdded = false;
      if (!profileResult.profile.name && homeExtras.name) {
        profileResult = {
          ...profileResult,
          profile: { ...profileResult.profile, name: homeExtras.name },
        };
        nameAdded = true;
      }
      let photoAdded = false;
      if (!profileResult.profilePhotoSrc && homeExtras.photoSrc) {
        profileResult = { ...profileResult, profilePhotoSrc: homeExtras.photoSrc };
        photoAdded = true;
      }
      const homeAdded = homeSalvage.salvaged.total > 0 || nameAdded || photoAdded;
      if (homeAdded) {
        syncLog.push({
          endpoint: `GET ${basePrefix}StudentMaster.aspx (home sections)`,
          statusCode: 200,
          durationMs: homeMs,
          summary:
            `Home salvage: ${homeSalvage.salvaged.attendance} attendance, ` +
            `${homeSalvage.salvaged.gradeSemesters} grades, ` +
            `${homeSalvage.salvaged.profileFields} bio fields` +
            (nameAdded ? ", greeting name" : "") +
            (photoAdded ? ", header photo" : ""),
        });
      }
    }

    // 2. Detailed Marks Report — try AJAX ShowMarks first (the page itself is
    //    an empty shell), then GET fallback.
    step("2/7 Reading marks & grades...");
    let marksResult = { gradeSemesters: [], marksBySemester: {} };
    let marksRes = { statusCode: 0, ok: false, durationMs: 0, text: "", looksLoggedOut: false };
    try {
      const ajaxMarks = await timedFetch(MARKS_AJAX_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: "{}",
      });
      sourcesTried.push("marks AJAX");
      if (ajaxMarks.ok && !ajaxMarks.looksLoggedOut) {
        marksResult = P.parseMarksReportHtml(ajaxMarks.text);
        marksRes = ajaxMarks;
        syncLog.push({
          endpoint: "POST /Academics/StudentMarksReport.aspx/ShowMarks",
          statusCode: ajaxMarks.statusCode,
          durationMs: ajaxMarks.durationMs,
          summary: `Parsed ${Object.keys(marksResult.marksBySemester).length} marks semester groups`,
        });
      }
    } catch {
      // fall through to GET
    }
    if (Object.keys(marksResult.marksBySemester).length === 0) {
      marksRes = await timedFetch(MARKS_URL);
      sourcesTried.push("marks report");
      if (marksRes.ok && !marksRes.looksLoggedOut) {
        marksResult = P.parseMarksReportHtml(marksRes.text);
      }
      syncLog.push({
        endpoint: "GET /Academics/StudentMarksReport.aspx?scrid=15",
        statusCode: marksRes.statusCode,
        durationMs: marksRes.durationMs,
        summary: `Parsed ${Object.keys(marksResult.marksBySemester).length} marks semester groups`,
      });
    }

    if (
      (profileResult.attendance.length === 0 || Object.keys(profileResult.profile).length === 0) &&
      marksRes.ok &&
      !marksRes.looksLoggedOut
    ) {
      const salvage = P.salvageProfileFromPage(marksRes.text, profileResult);
      if (salvage.salvaged.total > 0) {
        profileResult = salvage.result;
        syncLog.push({
          endpoint: "GET /Academics/StudentMarksReport.aspx (profile salvage)",
          statusCode: marksRes.statusCode,
          durationMs: marksRes.durationMs,
          summary:
            `Backfilled ${salvage.salvaged.attendance} attendance rows & ` +
            `${salvage.salvaged.profileFields} profile fields`,
        });
      }
    }

    // 2.5 Menu fallbacks: the portal's own pages for whatever is still empty.
    //     These render server-side and keep working even when
    //     ShowStudentProfileNew is returning HTTP 500.
    const menuJobs = [
      {
        label: "attendance",
        href: homeExtras.links.attendance,
        kind: "profile",
        when: () => profileResult.attendance.length === 0,
      },
      {
        label: "grade card",
        href: homeExtras.links.gradeCard,
        kind: "profile",
        when: () => profileResult.gradeSemesters.length === 0,
      },
      {
        label: "marks",
        href: homeExtras.links.marks,
        kind: "marks",
        when: () => Object.keys(marksResult.marksBySemester || {}).length === 0,
      },
    ];
    for (const job of menuJobs) {
      if (!job.href || !job.when()) continue;
      try {
        const abs = new URL(job.href, `${portalOrigin}${basePrefix}`).toString();
        if (!abs.startsWith(portalOrigin)) continue;
        step(`2/7 Reading ${job.label} page...`);
        const res = await timedFetch(abs);
        sourcesTried.push(`${job.label} page`);
        if (!res.ok || res.looksLoggedOut) continue;
        const logMenuEntry = (summary) => {
          syncLog.push({
            endpoint: `GET ${new URL(abs).pathname} (menu fallback)`,
            statusCode: res.statusCode,
            durationMs: res.durationMs,
            summary,
          });
        };
        if (job.kind === "profile") {
          const s = P.salvageProfileFromPage(res.text, profileResult);
          if (s.salvaged.total > 0) {
            profileResult = s.result;
            logMenuEntry(
              `${job.label}: backfilled ${s.salvaged.attendance} attendance, ` +
                `${s.salvaged.gradeSemesters} grades, ${s.salvaged.profileFields} bio fields`
            );
          }
        } else {
          const r = P.parseMarksReportHtml(res.text);
          let added = false;
          if (Object.keys(r.marksBySemester || {}).length > 0) {
            marksResult = { ...marksResult, marksBySemester: r.marksBySemester };
            added = true;
          }
          if (profileResult.gradeSemesters.length === 0 && (r.gradeSemesters || []).length > 0) {
            profileResult = { ...profileResult, gradeSemesters: r.gradeSemesters };
            added = true;
          }
          if (added) {
            logMenuEntry(
              `${job.label}: ${Object.keys(r.marksBySemester || {}).length} marks groups, ` +
                `${(r.gradeSemesters || []).length} grade semesters`
            );
          }
        }
      } catch {
        // Best-effort — the final guard decides if the sync is empty.
      }
    }

    // 2b. Bio photo → embed as a data URL (reg-no, name and photo all live in
    //     the payload so the .json alone reproduces the portal's bio-data).
    if (profileResult.profilePhotoSrc) {
      step("2/7 Embedding profile photo...");
      const photo = await fetchPhotoDataUrl(profileResult.profilePhotoSrc);
      if (photo) {
        profileResult = {
          ...profileResult,
          profile: { ...profileResult.profile, photoDataUrl: photo.dataUrl },
        };
        syncLog.push({
          endpoint: `GET ${photo.path} (bio photo)`,
          statusCode: 200,
          durationMs: photo.durationMs,
          summary: `Embedded profile photo as data URL (${Math.max(1, Math.round((photo.dataUrl.length * 3) / 4 / 1024))} KB)`,
        });
      }
    }

    // 3. Timetable Grid & Legend — parsed with the final (possibly salvaged)
    //    attendance list so slots pick up course codes and faculty names.
    //    Falls back to TimeTableReport.aspx/getTimeTableReport if Choose Timetable has 0 slots.
    step("3/7 Reading weekly timetable...");
    let timetableResult = probeRes.ok && !probeRes.looksLoggedOut
      ? P.parseTimetableHtml(probeRes.text, profileResult.attendance)
      : { slots: [], legendMap: {} };
    syncLog.push({
      endpoint: "GET /Academics/studenttimetableoption.aspx",
      statusCode: probeRes.statusCode,
      durationMs: probeRes.durationMs,
      summary: `Mapped ${timetableResult.slots.length} weekly slots`,
    });

    if (timetableResult.slots.length === 0) {
      try {
        const ttAjax = await timedFetch(TIMETABLE_REPORT_AJAX_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: "{}",
        });
        sourcesTried.push("timetable report AJAX");
        if (ttAjax.ok && !ttAjax.looksLoggedOut) {
          const parsedReport = P.parseTimetableHtml(ttAjax.text, profileResult.attendance);
          if (parsedReport.slots.length > 0) timetableResult = parsedReport;
          syncLog.push({
            endpoint: "POST /Academics/TimeTableReport.aspx/getTimeTableReport",
            statusCode: ttAjax.statusCode,
            durationMs: ttAjax.durationMs,
            summary: `Mapped ${parsedReport.slots.length} weekly slots`,
          });
        }
      } catch {
        // fall through to GET fallback
      }
    }

    if (timetableResult.slots.length === 0) {
      try {
        const ttPage = await timedFetch(TIMETABLE_REPORT_URL);
        sourcesTried.push("timetable report page");
        if (ttPage.ok && !ttPage.looksLoggedOut) {
          const parsedPage = P.parseTimetableHtml(ttPage.text, profileResult.attendance);
          if (parsedPage.slots.length > 0) timetableResult = parsedPage;
          syncLog.push({
            endpoint: "GET /Academics/TimeTableReport.aspx?scrid=18",
            statusCode: ttPage.statusCode,
            durationMs: ttPage.durationMs,
            summary: `Mapped ${parsedPage.slots.length} weekly slots`,
          });
        }
      } catch {
        // best-effort fallback
      }
    }

    if (timetableResult.slots.length === 0) {
      for (const [label, url] of [
        ["choose timetable iframe", TIMETABLE_URL],
        ["timetable report iframe", TIMETABLE_REPORT_URL],
      ]) {
        try {
          step("3/7 Reading timetable iframe...");
          sourcesTried.push(label);
          const ttFrame = await readUrlViaHiddenIframe(
            url,
            (htmlNow) => P.parseTimetableHtml(htmlNow, profileResult.attendance).slots.length > 0,
            4000
          );
          if (ttFrame.html) {
            const parsedFrame = P.parseTimetableHtml(ttFrame.html, profileResult.attendance);
            if (parsedFrame.slots.length > 0) {
              timetableResult = parsedFrame;
              syncLog.push({
                endpoint: `IFRAME ${new URL(url).pathname} (${label})`,
                statusCode: 200,
                durationMs: ttFrame.durationMs,
                summary: `Mapped ${parsedFrame.slots.length} weekly slots`,
              });
              break;
            }
          }
        } catch {
          // best-effort fallback
        }
      }
    }

    // 4. Course Registration + Syllabus PDF Links
    step("4/7 Reading courses & syllabus links...");
    const regRes = await timedFetch(REG_URL);
    const registeredCourses = regRes.ok && !regRes.looksLoggedOut ? P.parseCourseRegistrationHtml(regRes.text) : [];
    syncLog.push({
      endpoint: "GET /academics/studentcourseregistration.aspx?scrid=255",
      statusCode: regRes.statusCode,
      durationMs: regRes.durationMs,
      summary: `${registeredCourses.length} registered courses`,
    });

    const sylRes = await timedFetch(SYLLABUS_URL);
    const syllabusLinks = sylRes.ok && !sylRes.looksLoggedOut
      ? P.parseSyllabusHtml(sylRes.text, `${portalOrigin}${basePrefix}academics/`)
      : [];
    syncLog.push({
      endpoint: "GET /academics/syllabusdownload.aspx?scrid=36",
      statusCode: sylRes.statusCode,
      durationMs: sylRes.durationMs,
      summary: `${syllabusLinks.length} syllabus links found`,
    });

    // 5. Academic Calendar
    step("5/7 Reading academic calendar...");
    const calRes = await timedFetch(CALENDAR_URL);
    const calendarResult = calRes.ok && !calRes.looksLoggedOut
      ? P.parseCalendarHtml(calRes.text)
      : { calendarRange: { start: "", end: "" }, calendarEvents: [] };
    syncLog.push({
      endpoint: "GET /Academics/AcademicCalenderReport.aspx?scrid=1",
      statusCode: calRes.statusCode,
      durationMs: calRes.durationMs,
      summary: `${calendarResult.calendarEvents.length} calendar events`,
    });

    // 6. Hall Tickets
    step("6/7 Checking hall tickets...");
    const htRes = await timedFetch(HALLTICKET_URL);
    const hallTickets = htRes.ok && !htRes.looksLoggedOut
      ? P.parseHallTicketHtml(htRes.text, profileResult.profile)
      : [];
    syncLog.push({
      endpoint: "GET /examinations/studenthallticket.aspx?scrid=30",
      statusCode: htRes.statusCode,
      durationMs: htRes.durationMs,
      summary: `${hallTickets.length} hall ticket semester options`,
    });

    // 7. Exam Timetable (may return 401 when unpublished — handled cleanly)
    step("7/7 Checking exam schedule...");
    const exRes = await timedFetch(EXAM_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: "{}",
    });
    const examResult = P.parseExamScheduleResponse(exRes.statusCode, exRes.text);
    syncLog.push({
      endpoint: "POST /Examinations/studentexamtimetable.aspx/ShowStudentData",
      statusCode: exRes.statusCode,
      durationMs: exRes.durationMs,
      summary: examResult.examScheduleBlocked401
        ? "Exam schedule unpublished (401 handled gracefully)"
        : `${examResult.exams.length} exam papers`,
      // A 401 here means "not published yet", not a broken sync — the web app
      // uses this flag to keep a full sync from being reported as partial.
      ...(examResult.examScheduleBlocked401 ? { expected: true } : {}),
    });

    const hasAnyData =
      profileResult.attendance.length > 0 ||
      timetableResult.slots.length > 0 ||
      registeredCourses.length > 0 ||
      marksResult.gradeSemesters.length > 0 ||
      Object.keys(marksResult.marksBySemester).length > 0;

    // Never export a payload with zero student data — fail loudly instead of
    // writing an empty .adityamate.json that the web app can only warn about.
    if (!hasAnyData) {
      const failedStep = syncLog.find((l) => l.statusCode >= 500);
      const tried = sourcesTried.length > 0 ? ` Tried: ${sourcesTried.join(", ")}.` : "";
      let errDetail = "";
      try {
        const parsed500 = JSON.parse(profileRes.text || "{}");
        if (parsed500?.Message) errDetail = ` Server: ${String(parsed500.Message).slice(0, 120)}.`;
      } catch {
        // non-JSON 500 body
      }
      const diag = ` [tt=${probeRes.statusCode}/${(probeRes.text || "").length}b, reg=${regRes.statusCode}/${(regRes.text || "").length}b, prof500=${profileRes.statusCode}]`;
      throw new Error(
        failedStep
          ? `Sync produced no data (${failedStep.endpoint.split("/").pop()} → HTTP ${failedStep.statusCode}).${errDetail}${tried}${diag}`
          : `Campus Connect returned no student data.${tried}${diag} Please sign in again on info.aec.edu.in/aus/default.aspx and re-sync.`
      );
    }

    return P.assembleLiveSyncPayload({
      syncedAt: new Date().toISOString(),
      portalUrl: window.location.href,
      profileResult,
      timetableResult,
      marksResult,
      registeredCourses,
      syllabusLinks,
      calendarResult,
      hallTickets,
      examResult,
      syncLog,
    });
  }

  function injectFloatingSyncButton() {
    if (document.getElementById("aditya-mate-sync-pill")) return;
    const btn = document.createElement("button");
    btn.id = "aditya-mate-sync-pill";
    btn.type = "button";
    btn.textContent = "Sync to Aditya Mate";
    Object.assign(btn.style, {
      position: "fixed",
      right: "18px",
      bottom: "18px",
      zIndex: "2147483647",
      padding: "10px 16px",
      borderRadius: "999px",
      border: "1px solid rgba(255,255,255,0.28)",
      background: "linear-gradient(135deg, #4f46e5, #6d28d9)",
      color: "#ffffff",
      fontFamily: "system-ui, -apple-system, sans-serif",
      fontSize: "13px",
      fontWeight: "700",
      boxShadow: "0 10px 26px rgba(79, 70, 229, 0.35)",
      cursor: "pointer",
    });

    btn.addEventListener("click", async () => {
      if (btn.disabled) return;
      btn.disabled = true;
      const origText = "Sync to Aditya Mate";
      try {
        const payload = await collectLiveCampusConnectData((msg) => {
          btn.textContent = msg;
        });
        chrome.runtime.sendMessage(
          { type: "ADITYA_MATE_SAVE_AND_OPEN", payload, openTab: true },
          (resp) => {
            if (chrome.runtime.lastError || !resp?.ok) {
              btn.textContent = "Sync failed — see extension";
            } else {
              btn.textContent = `Synced ${payload.attendance.length} courses!`;
            }
            window.setTimeout(() => {
              btn.textContent = origText;
              btn.disabled = false;
            }, 2500);
          }
        );
      } catch (err) {
        btn.textContent = err instanceof Error ? err.message.slice(0, 42) : "Sync error";
        window.setTimeout(() => {
          btn.textContent = origText;
          btn.disabled = false;
        }, 3200);
      }
    });

    document.body?.appendChild(btn);
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type !== "COLLECT_CAMPUS_DATA") return;
    collectLiveCampusConnectData()
      .then((payload) => {
        chrome.runtime.sendMessage(
          {
            type: "ADITYA_MATE_SAVE_AND_OPEN",
            payload,
            openTab: Boolean(msg.openWebApp),
            targetUrl: msg.targetUrl,
          },
          (resp) => {
            sendResponse({ ok: true, payload, bgResp: resp });
          }
        );
      })
      .catch((err) => {
        sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) });
      });
    return true;
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectFloatingSyncButton);
  } else {
    injectFloatingSyncButton();
  }
})();
