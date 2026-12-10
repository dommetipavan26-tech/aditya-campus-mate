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

  function parser() {
    return window.AdityaMateParser;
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

  async function collectLiveCampusConnectData(onProgress) {
    const P = parser();
    if (!P) throw new Error("AdityaMateParser not loaded");

    const syncLog = [];
    const step = (msg) => {
      if (typeof onProgress === "function") onProgress(msg);
    };

    // 1. Master Profile + Attendance + Past Grades + Backlogs (ShowStudentProfileNew)
    step("1/7 Reading Profile & Attendance...");
    const profileRes = await timedFetch(`${portalOrigin}${basePrefix}Academics/studentprofile.aspx/ShowStudentProfileNew`, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: "{}",
    });
    if (profileRes.statusCode >= 500) {
      throw new Error(
        `Campus Connect returned HTTP ${profileRes.statusCode} for ShowStudentProfileNew. Please try again in a few minutes.`
      );
    }
    if (profileRes.looksLoggedOut || profileRes.statusCode === 401) {
      throw new Error("Campus Connect session expired. Please sign in again on info.aec.edu.in/aus/default.aspx.");
    }
    const profileResult = P.parseProfileHtml(profileRes.text);
    syncLog.push({
      endpoint: "POST /Academics/studentprofile.aspx/ShowStudentProfileNew",
      statusCode: profileRes.statusCode,
      durationMs: profileRes.durationMs,
      summary: `Extracted ${profileResult.attendance.length} attendance rows & ${profileResult.gradeSemesters.length} grade semesters`,
    });

    // 2. Timetable Grid & Legend
    step("2/7 Reading Weekly Timetable...");
    const ttRes = await timedFetch(`${portalOrigin}${basePrefix}Academics/studenttimetableoption.aspx`);
    const timetableResult = ttRes.ok && !ttRes.looksLoggedOut
      ? P.parseTimetableHtml(ttRes.text, profileResult.attendance)
      : { slots: [], legendMap: {} };
    syncLog.push({
      endpoint: "GET /Academics/studenttimetableoption.aspx",
      statusCode: ttRes.statusCode,
      durationMs: ttRes.durationMs,
      summary: `Mapped ${timetableResult.slots.length} weekly slots`,
    });

    // 3. Detailed Marks Report
    step("3/7 Reading Internal & Past Marks...");
    const marksRes = await timedFetch(`${portalOrigin}${basePrefix}Academics/StudentMarksReport.aspx?scrid=15`);
    const marksResult = marksRes.ok && !marksRes.looksLoggedOut
      ? P.parseMarksReportHtml(marksRes.text)
      : { gradeSemesters: [], marksBySemester: {} };
    syncLog.push({
      endpoint: "GET /Academics/StudentMarksReport.aspx?scrid=15",
      statusCode: marksRes.statusCode,
      durationMs: marksRes.durationMs,
      summary: `Parsed ${Object.keys(marksResult.marksBySemester).length} marks semester groups`,
    });

    // 4. Course Registration + Syllabus PDF Links + Lesson Plan
    step("4/7 Reading Courses & Syllabus Links...");
    const regRes = await timedFetch(`${portalOrigin}${basePrefix}academics/studentcourseregistration.aspx?scrid=255`);
    const registeredCourses = regRes.ok && !regRes.looksLoggedOut ? P.parseCourseRegistrationHtml(regRes.text) : [];
    syncLog.push({
      endpoint: "GET /academics/studentcourseregistration.aspx?scrid=255",
      statusCode: regRes.statusCode,
      durationMs: regRes.durationMs,
      summary: `${registeredCourses.length} registered courses`,
    });

    const sylRes = await timedFetch(`${portalOrigin}${basePrefix}academics/syllabusdownload.aspx?scrid=36`);
    const syllabusLinks = sylRes.ok && !sylRes.looksLoggedOut ? P.parseSyllabusHtml(sylRes.text, `${portalOrigin}${basePrefix}academics/`) : [];
    syncLog.push({
      endpoint: "GET /academics/syllabusdownload.aspx?scrid=36",
      statusCode: sylRes.statusCode,
      durationMs: sylRes.durationMs,
      summary: `${syllabusLinks.length} syllabus links found`,
    });

    // 5. Academic Calendar
    step("5/7 Reading Academic Calendar...");
    const calRes = await timedFetch(`${portalOrigin}${basePrefix}Academics/AcademicCalenderReport.aspx?scrid=1`);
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
    step("6/7 Checking Hall Tickets...");
    const htRes = await timedFetch(`${portalOrigin}${basePrefix}examinations/studenthallticket.aspx?scrid=30`);
    const hallTickets = htRes.ok && !htRes.looksLoggedOut ? P.parseHallTicketHtml(htRes.text, profileResult.profile) : [];
    syncLog.push({
      endpoint: "GET /examinations/studenthallticket.aspx?scrid=30",
      statusCode: htRes.statusCode,
      durationMs: htRes.durationMs,
      summary: `${hallTickets.length} hall ticket semester options`,
    });

    // 7. Exam Timetable (may return 401 when unpublished — handled cleanly)
    step("7/7 Checking Exam Schedule...");
    const exRes = await timedFetch(`${portalOrigin}${basePrefix}Examinations/studentexamtimetable.aspx/ShowStudentData`, {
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
    });

    const hasAnyData =
      profileResult.attendance.length > 0 ||
      timetableResult.slots.length > 0 ||
      registeredCourses.length > 0 ||
      marksResult.gradeSemesters.length > 0;
    const failedStep = syncLog.find((l) => l.statusCode >= 500);
    if (!hasAnyData && failedStep) {
      throw new Error(
        `Sync produced no data (${failedStep.endpoint.split("/").pop()} → HTTP ${failedStep.statusCode}). Please retry later.`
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
