/**
 * Read-only Aditya University AUS Campus Connect (info.aec.edu.in/aus) HTML/JSON parser.
 * Runs inside Chrome Extension content script (window.AdityaMateParser) and Node tests (module.exports).
 *
 * Security / Privacy Policy:
 * - Strictly excludes Aadhaar, bank account, ration card, phone/mobile, parent/guardian details,
 *   fee receipts/payments, passwords, cookies, and ASP.NET __VIEWSTATE tokens.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.AdityaMateParser = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SENSITIVE_KEY_RE =
    /adhar|aadhaar|bank|a\/c|account|ration|mobile|phone|parent|father|mother|guardian|income|address|fee|receipt|password|caste|subcaste|religion|nationality/i;

  const BIO_ALLOWLIST = [
    [/^admission\.?\s*no$/i, "admissionNo"],
    [/^(?:roll\s*no|ht\.?\s*no|hall\s*ticket\s*no)$/i, "rollNo"],
    [/^(?:student\s*)?name$/i, "name"],
    [/^course$/i, "course"],
    [/^branch$/i, "branch"],
    [/^sem(?:ester)?$/i, "semester"],
    [/^regulation$/i, "regulation"],
    [/^batch$/i, "batch"],
    [/^(?:dob|date\s*of\s*birth)$/i, "dob"],
    [/^gender$/i, "gender"],
    [/^seat\s*type$/i, "seatType"],
    [/^entrance\s*type$/i, "entranceType"],
    [/^transport\s*halt$/i, "transportHalt"],
    [/^(?:apaar|abc)\s*id(?:\/abc\s*id)?$/i, "apaarId"],
    [/^(?:college\s*)?e-?mail$/i, "collegeEmail"],
    [/^(?:joining\s*date|doj)$/i, "joiningDate"],
  ];

  const STOP_WORDS = new Set(["of", "the", "and", "in", "for", "to", "with", "using", "on", "a", "an"]);

  const ROMAN_MAP = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 };

  function decodeEntities(str) {
    return String(str || "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&#x27;/gi, "'")
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
  }

  function stripTags(html) {
    return decodeEntities(
      String(html || "")
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/<[^>]+>/g, " ")
    )
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * Finds the balanced `<tagName ...>...</tagName>` block starting at `start`.
   */
  function findBalancedTagAt(html, lower, start, openToken, closeToken) {
    let depth = 0;
    let scan = start;
    while (scan < lower.length) {
      const nextOpen = lower.indexOf(openToken, scan);
      const nextClose = lower.indexOf(closeToken, scan);
      if (nextClose === -1) return -1;

      if (nextOpen !== -1 && nextOpen < nextClose) {
        const ch = lower[nextOpen + openToken.length] || "";
        if (/[\s>]/.test(ch)) depth++;
        scan = nextOpen + openToken.length;
      } else {
        depth--;
        const closeEnd = nextClose + closeToken.length;
        scan = closeEnd;
        if (depth <= 0) return closeEnd;
      }
    }
    return -1;
  }

  /**
   * Finds balanced `<tagName ...>...</tagName>` spans, INCLUDING nested inner
   * tags (critical for ASP.NET WebForms pages that wrap every data table inside
   * an outer `<table class="gvStyle">` layout shell).
   */
  function findTagBlocks(html, tagName) {
    const blocks = [];
    const lower = String(html || "").toLowerCase();
    const openToken = `<${tagName.toLowerCase()}`;
    const closeToken = `</${tagName.toLowerCase()}>`;
    let cursor = 0;

    while (cursor < lower.length) {
      const start = lower.indexOf(openToken, cursor);
      if (start === -1) break;
      const charAfterOpen = lower[start + openToken.length] || "";
      if (!/[\s>]/.test(charAfterOpen)) {
        cursor = start + openToken.length;
        continue;
      }

      const end = findBalancedTagAt(html, lower, start, openToken, closeToken);
      if (end === -1) {
        cursor = start + openToken.length;
        continue;
      }
      blocks.push({
        start,
        end,
        raw: html.slice(start, end),
      });
      // Advance past only the opening token so nested inner <table>s are also found!
      cursor = start + openToken.length;
    }
    return blocks;
  }

  /**
   * Returns direct-ish rows inside a <table> block, avoiding swallowing inner nested <table> rows twice.
   */
  function extractTableRows(tableHtml) {
    const inner = String(tableHtml || "")
      .replace(/^<table[^>]*>/i, "")
      .replace(/<\/table>$/i, "");

    const directRows = [];
    const lower = inner.toLowerCase();
    let tableDepth = 0;
    let i = 0;

    while (i < inner.length) {
      if (lower.startsWith("<table", i) && /[\s>]/.test(lower[i + 6] || "")) {
        tableDepth++;
        i += 6;
        continue;
      }
      if (lower.startsWith("</table>", i)) {
        tableDepth = Math.max(0, tableDepth - 1);
        i += 8;
        continue;
      }
      if (tableDepth === 0 && lower.startsWith("<tr", i) && /[\s>]/.test(lower[i + 3] || "")) {
        const rowEnd = findBalancedTagAt(inner, lower, i, "<tr", "</tr>");
        if (rowEnd !== -1) {
          const rowRaw = inner.slice(i, rowEnd);
          const cells = extractRowCells(rowRaw);
          if (cells.length > 0) directRows.push(cells);
          i = rowEnd;
          continue;
        }
      }
      i++;
    }
    return directRows;
  }

  function extractRowCells(trHtml) {
    const cells = [];
    const cellRe = /<(t[dh])\b[^>]*>([\s\S]*?)<\/\1>/gi;
    let m;
    while ((m = cellRe.exec(trHtml)) !== null) {
      cells.push({
        tag: m[1].toLowerCase(),
        raw: m[2],
        text: stripTags(m[2]),
      });
    }
    return cells;
  }

  function makeCourseAbbr(name) {
    const cleaned = String(name || "")
      .replace(/\([^)]*\)/g, " ")
      .replace(/[^A-Za-z0-9&\s]/g, " ")
      .trim();
    if (!cleaned) return "SUB";
    const words = cleaned.split(/\s+/).filter(Boolean);
    const significant = words.filter((w) => w === "&" || !STOP_WORDS.has(w.toLowerCase()));
    const picks = (significant.length > 0 ? significant : words).slice(0, 5);
    const abbr = picks
      .map((w) => (w === "&" ? "&" : w[0].toUpperCase()))
      .join("");
    return abbr || cleaned.slice(0, 4).toUpperCase();
  }

  function isLikelyLab(code, name) {
    return /\b(lab|laboratory|workshop|skill\s*oriented|practical)\b/i.test(name) || /^\d{4}[A-Z]{2,3}L?\d*L$/i.test(code);
  }

  function splitCodeAndName(raw) {
    const clean = String(raw || "").trim();
    const m = clean.match(/^([A-Z0-9]{5,14})\s*[-:]\s*(.+)$/i);
    if (m) return { code: m[1].trim(), name: m[2].trim() };
    return { code: clean.slice(0, 10).trim(), name: clean };
  }

  function splitFacultyIdAndName(raw) {
    const clean = String(raw || "").trim();
    const m = clean.match(/^([A-Za-z0-9]+)\s*-\s*(.+)$/);
    if (m) return { facultyId: m[1].trim(), faculty: m[2].trim() };
    return { facultyId: "", faculty: clean };
  }

  function unwrapPageMethodD(rawTextOrJson) {
    const text = String(rawTextOrJson || "").trim();
    if (!text) return "";
    if (text.startsWith("{")) {
      try {
        const obj = JSON.parse(text);
        if (typeof obj.d === "string") return obj.d;
      } catch {
        // treat as raw HTML below
      }
    }
    return text;
  }

  function normalizeDateToIso(dateStr) {
    const clean = String(dateStr || "").trim();
    const dmy = clean.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
    if (dmy) {
      const dd = dmy[1].padStart(2, "0");
      const mm = dmy[2].padStart(2, "0");
      const yyyy = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
      return `${yyyy}-${mm}-${dd}`;
    }
    const ymd = clean.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (ymd) {
      return `${ymd[1]}-${ymd[2].padStart(2, "0")}-${ymd[3].padStart(2, "0")}`;
    }
    return "";
  }

  function semesterNameToId(semText, fallbackIdx) {
    const m = String(semText || "").match(/\b(VIII|VII|VI|IV|V|III|II|I|\d+)\b/i);
    if (m) {
      const token = m[1].toUpperCase();
      const num = ROMAN_MAP[token] || Number(token);
      if (num > 0) return `sem_${num}`;
    }
    return `sem_${fallbackIdx}`;
  }

  function parseScoreCell(rawVal) {
    const txt = String(rawVal || "").trim().toUpperCase();
    if (!txt || txt === "-" || txt === "--" || txt === "NA" || txt === "N/A") {
      return { scored: null, status: "Pending" };
    }
    if (txt === "AB" || txt === "ABSENT") {
      return { scored: null, status: "Absent" };
    }
    const num = parseFloat(txt);
    if (Number.isFinite(num)) {
      return { scored: num, status: "Posted" };
    }
    return { scored: null, status: "Pending" };
  }

  function parseProfileHtml(rawInput) {
    const html = unwrapPageMethodD(rawInput);
    const tables = findTagBlocks(html, "table");

    const profile = {};
    const attendance = [];
    const gradeSemesters = [];
    const backlogs = [];
    const outings = [];
    const internalMarksParsed = {};
    let profilePhotoSrc = "";

    let semCounter = 1;

    for (const tbl of tables) {
      const rows = extractTableRows(tbl.raw);
      if (rows.length === 0) continue;

      // Some portal tables (e.g. PERFORMANCE Past grade cards) put a 1-cell
      // semester banner in rows[0] ("I Semester") and column headers in rows[1].
      let headerRowIdx = 0;
      if (rows.length > 1 && rows[0].length <= 2 && rows[1].length >= 3) {
        const r1Joined = rows[1].map((c) => c.text.toLowerCase()).join(" | ");
        if (
          r1Joined.includes("course code") ||
          r1Joined.includes("sub code") ||
          (r1Joined.includes("course") && r1Joined.includes("held") && r1Joined.includes("attend")) ||
          r1Joined.includes("exam/subject")
        ) {
          headerRowIdx = 1;
        }
      }
      const headerTexts = rows[headerRowIdx].map((c) => c.text.toLowerCase());
      const joinedHeader = headerTexts.join(" | ");

      // 1. Attendance table (Sl.No | Course | Faculty | Held | Attend | %)
      if (
        headerTexts.some((h) => h.includes("course")) &&
        headerTexts.some((h) => h.includes("held")) &&
        headerTexts.some((h) => h.includes("attend"))
      ) {
        const idxSl = headerTexts.findIndex((h) => h.includes("sl") || h.includes("s.no"));
        const idxCourse = headerTexts.findIndex((h) => h.includes("course") || h.includes("subject"));
        const idxFaculty = headerTexts.findIndex((h) => h.includes("faculty"));
        const idxHeld = headerTexts.findIndex((h) => h.includes("held"));
        const idxAttend = headerTexts.findIndex((h) => h.includes("attend"));
        const idxPct = headerTexts.findIndex((h) => h.includes("%") || h.includes("per"));

        for (let r = headerRowIdx + 1; r < rows.length; r++) {
          const cells = rows[r];
          const first = (cells[0]?.text || "").toLowerCase();
          if (first.includes("total") || cells.length < 5) continue;

          const courseRaw = cells[idxCourse >= 0 ? idxCourse : 1]?.text || "";
          if (!courseRaw || /^total$/i.test(courseRaw)) continue;

          const { code, name } = splitCodeAndName(courseRaw);
          const { facultyId, faculty } = splitFacultyIdAndName(cells[idxFaculty >= 0 ? idxFaculty : 2]?.text || "");
          const held = parseInt(cells[idxHeld >= 0 ? idxHeld : 3]?.text || "0", 10) || 0;
          const attended = parseInt(cells[idxAttend >= 0 ? idxAttend : 4]?.text || "0", 10) || 0;
          const pctRaw = parseFloat(cells[idxPct >= 0 ? idxPct : 5]?.text || "");
          const percent = Number.isFinite(pctRaw) ? pctRaw : held > 0 ? Number(((attended / held) * 100).toFixed(2)) : 0;
          const slNo = parseInt(cells[idxSl >= 0 ? idxSl : 0]?.text || "", 10) || attendance.length + 1;
          const dedupKey = `${code.toUpperCase()}|${name.toLowerCase()}`;
          if (attendance.some((a) => `${a.code.toUpperCase()}|${a.name.toLowerCase()}` === dedupKey)) {
            continue;
          }

          attendance.push({
            slNo,
            key: `${code}-${slNo}`.toLowerCase().replace(/[^a-z0-9_-]/g, "_"),
            code,
            abbr: makeCourseAbbr(name),
            name,
            faculty,
            facultyId,
            held,
            attended,
            percent,
            isLab: isLikelyLab(code, name),
            unposted: 0,
            upcomingRemaining: 0,
            history: [],
          });
        }
        continue;
      }

      // 2. Past Semester Grade Card Table
      if (
        (joinedHeader.includes("course code") || joinedHeader.includes("sub code")) &&
        joinedHeader.includes("grade") &&
        joinedHeader.includes("credit")
      ) {
        const bannerText = headerRowIdx > 0 ? rows[0].map((c) => c.text).join(" ") : "";
        const beforeChunk = stripTags(html.slice(Math.max(0, tbl.start - 500), tbl.start));
        const semSearchText = `${beforeChunk} ${bannerText}`;
        const semMatches = [...semSearchText.matchAll(/((?:VIII|VII|VI|IV|V|III|II|I|\d+(?:st|nd|rd|th)?)\s*Semester|Semester\s*[-:]?\s*(?:VIII|VII|VI|IV|V|III|II|I|\d+))/gi)];
        const semName = semMatches.length > 0 ? semMatches[semMatches.length - 1][1].replace(/\s+/g, " ").trim() : `Semester ${semCounter}`;
        const semId = semesterNameToId(semName, semCounter++);

        const idxCode = headerTexts.findIndex((h) => h.includes("code"));
        const idxName = headerTexts.findIndex((h) => h.includes("name") || h.includes("title"));
        const idxGrade = headerTexts.findIndex((h) => /^grade$/i.test(h) || (h.includes("grade") && !h.includes("point")));
        const idxGp = headerTexts.findIndex((h) => h.includes("point") || h === "gp");
        const idxCred = headerTexts.findIndex((h) => h.includes("credit"));
        const idxRes = headerTexts.findIndex((h) => h.includes("result") || h.includes("status"));
        const examMonthHeader = rows[headerRowIdx][3]?.text || "";

        const courses = [];
        let sgpa = 0;
        let creditsEarned = 0;
        let creditsRegistered = 0;
        let passed = 0;
        let failed = 0;

        for (let r = headerRowIdx + 1; r < rows.length; r++) {
          const cells = rows[r];
          const rowJoined = cells.map((c) => c.text).join(" ");
          const sgpaMatch = rowJoined.match(/SGPA\s*[:\-]?\s*(\d+(?:\.\d+)?)/i);
          if (sgpaMatch) {
            sgpa = parseFloat(sgpaMatch[1]) || sgpa;
            continue;
          }
          if (cells.length < 6) continue;

          const sNo = parseInt(cells[0]?.text || "", 10);
          if (!Number.isFinite(sNo)) continue;

          const code = cells[idxCode >= 0 ? idxCode : 1]?.text || "";
          const name = cells[idxName >= 0 ? idxName : 2]?.text || "";
          const rawGrade = (cells[idxGrade >= 0 ? idxGrade : 4]?.text || "P").trim().toUpperCase();
          const grade = ["S", "A", "B", "C", "D", "E", "F", "P"].includes(rawGrade) ? rawGrade : "P";
          const gradePoint = parseFloat(cells[idxGp >= 0 ? idxGp : 5]?.text || "0") || 0;
          const credText = cells[idxCred >= 0 ? idxCred : 6]?.text || "0";
          let actualCredits = 0;
          let obtainedCredits = 0;
          if (credText.includes("/")) {
            const [got, tot] = credText.split("/").map((n) => parseFloat(n) || 0);
            obtainedCredits = got;
            actualCredits = tot || got;
          } else {
            actualCredits = parseFloat(credText) || 0;
            obtainedCredits = grade === "F" ? 0 : actualCredits;
          }
          const resText = (cells[idxRes >= 0 ? idxRes : cells.length - 1]?.text || "Pass").trim();
          const status = /fail|\bf\b/i.test(resText) || grade === "F" ? "Fail" : "Pass";
          if (status === "Pass") passed++;
          else failed++;

          creditsRegistered += actualCredits;
          creditsEarned += obtainedCredits;

          courses.push({
            sNo,
            semesterName: semName,
            code,
            name,
            grade,
            gradePoint,
            actualCredits,
            obtainedCredits,
            status,
            examMonthYear: examMonthHeader && !/course|grade|result/i.test(examMonthHeader) ? examMonthHeader : cells[3]?.text || "",
          });
        }

        if (!sgpa) {
          const afterChunk = stripTags(html.slice(tbl.end, Math.min(html.length, tbl.end + 450)));
          const afterSgpa = afterChunk.match(/SGPA\s*[:\-]?\s*(\d+(?:\.\d+)?)/i);
          if (afterSgpa) sgpa = parseFloat(afterSgpa[1]) || 0;
        }

        if (courses.length > 0 && !gradeSemesters.some((g) => g.semesterId === semId)) {
          gradeSemesters.push({
            semesterId: semId,
            semesterName: semName,
            sgpa,
            creditsEarned,
            creditsRegistered,
            passed,
            failed,
            courses,
          });
        }
        continue;
      }

      // 3. Internal Marks Matrix inside ShowStudentProfileNew or MarksReport
      // Supports both orientations:
      //   (a) Columns = IE-I, IE-2, L.A, CIE; Rows = subjects
      //   (b) Transposed (real AUS portal): Row 0 = Exam/Subject | SUB1 | SUB2; Col 0 = IE-I, IE-2, CIE...
      const isClassicMarks =
        headerTexts.some((h) => h.includes("ie-i") || h === "ie1" || h.includes("cie")) &&
        headerTexts.some((h) => h.includes("exam") || h.includes("subject") || h.includes("course"));
      const isTransposedMarks =
        !isClassicMarks &&
        headerTexts.length >= 2 &&
        (headerTexts[0].includes("exam") || headerTexts[0].includes("subject")) &&
        rows
          .slice(headerRowIdx + 1)
          .some((r) => /^(?:ie[\-\s]*[12i]|l\.?a|d\.?d|l\.?t|cie|mid)/i.test((r[0]?.text || "").trim()));
      if (isClassicMarks || isTransposedMarks) {
        const beforeChunk = stripTags(html.slice(Math.max(0, tbl.start - 400), tbl.start));
        const semMatches = [...beforeChunk.matchAll(/((?:VIII|VII|VI|IV|V|III|II|I|\d+(?:st|nd|rd|th)?)\s*Semester)/gi)];
        const baseSemId =
          semMatches.length > 0
            ? semesterNameToId(semMatches[semMatches.length - 1][1], Object.keys(internalMarksParsed).length + 1)
            : `sem_${Object.keys(internalMarksParsed).length + 1}`;
        const semId = internalMarksParsed[baseSemId]
          ? `${baseSemId}_${Object.keys(internalMarksParsed).length + 1}`
          : baseSemId;
        const parsedMarks = parseInternalMarksMatrixRows(rows.slice(headerRowIdx), semId, isTransposedMarks);
        if (parsedMarks.length > 0) {
          internalMarksParsed[semId] = parsedMarks;
        }
        continue;
      }

      // 4. Overall Summary Table (CGPA / Credits)
      if (rows.some((r) => r.some((c) => /\bcgpa\b/i.test(c.text)))) {
        const flatText = rows.map((r) => r.map((c) => c.text).join(" ")).join(" | ");
        const cgpaM = flatText.match(/CGPA\s*[:\-]?\s*(\d+(?:\.\d+)?)/i);
        if (cgpaM) profile.cgpa = parseFloat(cgpaM[1]);
        const credM = flatText.match(/Credits\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(?:\/\s*(\d+(?:\.\d+)?))?/i);
        if (credM) {
          profile.creditsEarned = parseFloat(credM[1]);
          if (credM[2]) profile.totalCreditsRegistered = parseFloat(credM[2]);
        }
        continue;
      }

      // 5. BIO-DATA Key/Value extraction with strict allowlist & denylist
      // Bio photo lives in a rowspan <img> cell — capture its src so the sync
      // layer can embed it; logo/icon/spacer graphics are not the student.
      if (!profilePhotoSrc) {
        const imgMatch = tbl.raw.match(/<img\b[^>]*\ssrc\s*=\s*["']([^"']+)["']/i);
        if (imgMatch) {
          const src = decodeEntities(imgMatch[1]).trim();
          if (src && !/logo|icon|spacer|arrow|favicon|blank|transparent|loading/i.test(src)) {
            profilePhotoSrc = src;
          }
        }
      }
      // Scan dynamically so rowspan photo cells or spacer columns never misalign pairs
      for (const row of rows) {
        if (row.length === 1) {
          const single = row[0].text;
          const colonIdx = single.indexOf(":");
          if (colonIdx > 0) {
            const rawKey = single.slice(0, colonIdx).replace(/[:*]+$/g, "").trim();
            const rawVal = single.slice(colonIdx + 1).trim();
            if (rawKey && rawVal && !SENSITIVE_KEY_RE.test(rawKey)) {
              for (const [re, field] of BIO_ALLOWLIST) {
                if (re.test(rawKey) && !profile[field]) {
                  profile[field] = rawVal;
                  break;
                }
              }
            }
          }
          continue;
        }
        for (let c = 0; c < row.length; ) {
          const rawKey = row[c].text.replace(/[:*]+$/g, "").trim();
          if (!rawKey || /^[:\-–]+$/.test(rawKey)) {
            c += 1;
            continue;
          }
          // Skip a standalone separator cell like `<td style="width:1%">:</td>`
          let valIdx = c + 1;
          if (valIdx < row.length && /^[:\-–\s]*$/.test(row[valIdx].text) && valIdx + 1 < row.length) {
            valIdx += 1;
          }
          if (SENSITIVE_KEY_RE.test(rawKey)) {
            c = valIdx < row.length ? valIdx + 1 : c + 1;
            continue;
          }
          const matchedRule = BIO_ALLOWLIST.find(([re]) => re.test(rawKey));
          if (matchedRule && valIdx < row.length) {
            const rawVal = row[valIdx].text.replace(/^[:\-]\s*/, "").trim();
            if (rawVal && !profile[matchedRule[1]]) {
              profile[matchedRule[1]] = rawVal;
            }
            c = valIdx + 1;
          } else {
            c += 1;
          }
        }
      }

      // Backlogs are intentionally NOT extracted — not on the required-data
      // list (timetable, grades present, previous grades, marks, syllabus,
      // exams, calendar, bio data, outings). `backlogs` stays [] by design.
    }

    if (profile.cgpa == null && gradeSemesters.length > 0) {
      let wp = 0;
      let tc = 0;
      for (const gs of gradeSemesters) {
        wp += gs.sgpa * gs.creditsRegistered;
        tc += gs.creditsRegistered;
      }
      if (tc > 0) profile.cgpa = Number((wp / tc).toFixed(2));
      if (profile.creditsEarned == null) {
        profile.creditsEarned = gradeSemesters.reduce((acc, g) => acc + g.creditsEarned, 0);
      }
      if (profile.totalCreditsRegistered == null) {
        profile.totalCreditsRegistered = tc;
      }
    }

    return { profile, attendance, gradeSemesters, internalMarksParsed, backlogs, outings, profilePhotoSrc };
  }

  function parseInternalMarksMatrixRows(rows, semesterId, isTransposed) {
    if (!rows || rows.length < 2) return [];
    const headers = rows[0].map((c) => c.text.trim());
    const colStart = 1; // col 0 is Exam/Subject

    if (isTransposed) {
      const subjectHeaders = headers.slice(colStart);
      const courses = [];
      for (let s = 0; s < subjectHeaders.length; s++) {
        const subjRaw = subjectHeaders[s];
        if (!subjRaw || /^(total|sl\.?no)$/i.test(subjRaw)) continue;
        const { code, name } = splitCodeAndName(subjRaw);
        const isLab = isLikelyLab(code, name);
        const assessments = [];
        for (let r = 1; r < rows.length; r++) {
          const cells = rows[r];
          const title = (cells[0]?.text || "").trim();
          if (!title || /^(total|sl\.?no)$/i.test(title)) continue;
          const rawCell = cells[colStart + s]?.text;
          if (rawCell == null || rawCell.trim() === "") continue;
          const parsed = parseScoreCell(rawCell);
          const max = /cie/i.test(title) ? 40 : /ie/i.test(title) ? 30 : 10;
          const weightage = /cie/i.test(title) ? 40 : /ie/i.test(title) ? 15 : 5;
          assessments.push({
            title,
            scored: parsed.scored,
            max,
            weightage,
            weightedScored: parsed.scored != null ? Number(((parsed.scored / max) * weightage).toFixed(2)) : null,
            status: parsed.status,
          });
        }
        if (assessments.length > 0) {
          courses.push({
            semesterId,
            code,
            abbr: subjRaw.length <= 12 ? subjRaw : makeCourseAbbr(name),
            name,
            isLab,
            assessments,
          });
        }
      }
      return courses;
    }

    const examTitles = headers.slice(colStart);
    const courses = [];
    for (let r = 1; r < rows.length; r++) {
      const cells = rows[r];
      if (cells.length < 2) continue;
      const subjRaw = cells[0]?.text || "";
      if (!subjRaw || /^(total|sl\.?no)$/i.test(subjRaw)) continue;
      const { code, name } = splitCodeAndName(subjRaw);
      const isLab = isLikelyLab(code, name);

      const assessments = [];
      for (let c = colStart; c < cells.length && c - colStart < examTitles.length; c++) {
        const title = examTitles[c - colStart] || `Test ${c}`;
        const parsed = parseScoreCell(cells[c]?.text);
        const max = /cie/i.test(title) ? 40 : /ie/i.test(title) ? 30 : 10;
        const weightage = /cie/i.test(title) ? 40 : /ie/i.test(title) ? 15 : 5;
        assessments.push({
          title,
          scored: parsed.scored,
          max,
          weightage,
          weightedScored: parsed.scored != null ? Number(((parsed.scored / max) * weightage).toFixed(2)) : null,
          status: parsed.status,
        });
      }

      courses.push({
        semesterId,
        code,
        abbr: makeCourseAbbr(name),
        name,
        isLab,
        assessments,
      });
    }
    return courses;
  }

  function parseMarksReportHtml(html) {
    const cleanHtml = unwrapPageMethodD(html);
    const { gradeSemesters, internalMarksParsed } = parseProfileHtml(cleanHtml);
    return { gradeSemesters, marksBySemester: internalMarksParsed };
  }

  function parseTimetableHtml(rawInput, attendanceCourses) {
    const html = unwrapPageMethodD(rawInput);
    const tables = findTagBlocks(html, "table");

    let target = null;
    let targetRows = [];
    let headerRowIdx = 0;

    for (const t of tables) {
      const rows = extractTableRows(t.raw);
      if (rows.length < 2) continue;
      for (let h = 0; h < Math.min(3, rows.length); h++) {
        // Real timetable header rows have at least 3 columns (Day + periods),
        // never a 1-cell ASP.NET outer layout wrapper row.
        if (rows[h].length < 3) continue;
        const hdr = rows[h].map((c) => c.text.toLowerCase()).join("|");
        if (hdr.includes("day") && (hdr.includes("period") || hdr.includes("09:30") || /\b1\b/.test(hdr))) {
          if (!target || t.raw.length < target.raw.length) {
            target = t;
            targetRows = rows;
            headerRowIdx = h;
          }
          break;
        }
      }
    }

    if (!target) return { slots: [], legendMap: {} };

    const rows = targetRows;
    const headerCells = rows[headerRowIdx];
    // Map each column index to its real period number (1..7), skipping lunch/break columns
    const colToPeriod = new Map();
    const hasExplicitPeriodHeaders = headerCells.some((c, idx) => idx > 0 && /period\s*\d+/i.test(c.text));
    if (hasExplicitPeriodHeaders) {
      for (let c = 1; c < headerCells.length; c++) {
        const m = headerCells[c].text.match(/period\s*(\d+)/i);
        if (m) {
          const pNum = parseInt(m[1], 10);
          if (pNum >= 1 && pNum <= 7) colToPeriod.set(c, pNum);
        }
      }
    } else {
      for (let c = 1; c < headerCells.length && c <= 7; c++) {
        colToPeriod.set(c, c);
      }
    }

    // Extract Legend text from both non-day rows inside #tbldetails AND HTML below the table
    const afterTableHtml = html.slice(target.end, Math.min(html.length, target.end + 8000));
    const afterText = decodeEntities(
      afterTableHtml
        .replace(/<\/(?:p|div|li|tr|br)\s*>/gi, "\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, " ")
    );
    const legendCandidateLines = [
      ...rows.slice(headerRowIdx + 1).map((r) => r.map((c) => c.text).join(" ")),
      ...afterText.split(/\r?\n/),
    ];

    const legendMap = {};
    for (const rawLine of legendCandidateLines) {
      const line = rawLine.replace(/\s+/g, " ").trim();
      if (!line) continue;
      // Pattern 1: "Theory Of Computation(TOC), DR. FACULTY- | Building, Room"
      // Pattern 2: "Cyber Security Essentials(CSE), DR. FACULTY - Ramanujan Bhavan, RB-120"
      const m = line.match(/^(.+?)\(([A-Za-z0-9&\-\+\/\.]{2,14})\)\s*,\s*(.+)$/);
      if (m) {
        const courseName = m[1].trim();
        const abbr = m[2].trim();
        const rest = m[3].trim();
        let faculty = rest.replace(/-\s*$/, "").trim();
        let venueRaw = "";
        const pipeIdx = rest.indexOf("|");
        if (pipeIdx !== -1) {
          faculty = rest.slice(0, pipeIdx).replace(/-\s*$/, "").trim();
          venueRaw = rest.slice(pipeIdx + 1).trim();
        } else {
          const dashSplit = rest.match(/^(.+?)\s+-\s+(.+)$/);
          if (dashSplit) {
            faculty = dashSplit[1].trim();
            venueRaw = dashSplit[2].trim();
          }
        }
        let building = "";
        let room = "";
        if (venueRaw && venueRaw !== "-") {
          if (venueRaw.includes(",")) {
            const parts = venueRaw.split(",").map((s) => s.trim()).filter(Boolean);
            building = parts[0] || "";
            room = parts.slice(1).join(", ");
          } else {
            const trailingRoom = venueRaw.match(/^(.+?)\s+([A-Za-z]{1,4}[-.\s]?\d+[A-Za-z0-9-]*)$/);
            if (trailingRoom) {
              building = trailingRoom[1].trim();
              room = trailingRoom[2].trim();
            } else if (/^[A-Za-z]{0,4}[-.\s]?\d+[A-Za-z0-9-]*$/i.test(venueRaw) || /\b(?:lab|room)\b/i.test(venueRaw)) {
              room = venueRaw;
            } else {
              building = venueRaw;
            }
          }
        }
        legendMap[abbr.toUpperCase()] = { abbr, courseName, faculty, building, room };
      }
    }

    const attList = Array.isArray(attendanceCourses) ? attendanceCourses : [];
    const findAttendanceMatch = (abbr, courseName) => {
      const lowerName = (courseName || "").toLowerCase();
      const upperAbbr = (abbr || "").toUpperCase();
      return (
        attList.find((c) => c.abbr.toUpperCase() === upperAbbr) ||
        attList.find((c) => lowerName && c.name.toLowerCase() === lowerName) ||
        attList.find((c) => lowerName && (c.name.toLowerCase().includes(lowerName) || lowerName.includes(c.name.toLowerCase())))
      );
    };

    const DAY_ALIASES = {
      mon: "Mon",
      monday: "Mon",
      tue: "Tue",
      tuesday: "Tue",
      wed: "Wed",
      wednesday: "Wed",
      thu: "Thu",
      thursday: "Thu",
      fri: "Fri",
      friday: "Fri",
      sat: "Sat",
      saturday: "Sat",
    };

    const slots = [];
    for (let r = headerRowIdx + 1; r < rows.length; r++) {
      const cells = rows[r];
      if (cells.length < 2) continue;
      const dayKey = cells[0].text.toLowerCase().replace(/[^a-z]/g, "");
      const day = DAY_ALIASES[dayKey];
      if (!day) continue;

      for (let c = 1; c < cells.length; c++) {
        const p = colToPeriod.get(c);
        if (!p) continue;
        let cellText = cells[c].text
          .replace(/^\d{1,2}:\d{2}\s*(?:AM|PM)?\s*-\s*\d{1,2}:\d{2}\s*(?:AM|PM)?\s*/i, "")
          .replace(/^[\s|:\-–]+/, "")
          .trim();
        if (!cellText || cellText === "-" || /^free$/i.test(cellText)) continue;

        let inlineRoom = "";
        const parenRoom = cellText.match(/\(([A-Za-z]{1,4}[-.\s]?\d+[A-Za-z0-9-]*)\)/);
        if (parenRoom) {
          inlineRoom = parenRoom[1].trim();
          cellText = cellText.replace(parenRoom[0], "").trim();
        } else if (cellText.includes("|")) {
          const segs = cellText.split("|").map((s) => s.trim()).filter(Boolean);
          cellText = segs[0] || cellText;
          if (segs[1] && segs[1] !== "-") inlineRoom = segs[1];
        }

        const abbr = cellText.split(/\s+/)[0].trim();
        const legend = legendMap[abbr.toUpperCase()] || legendMap[abbr];
        const attMatch = findAttendanceMatch(abbr, legend?.courseName);
        const courseName = legend?.courseName || attMatch?.name || abbr;
        const courseCode = attMatch?.code || abbr;
        const faculty = legend?.faculty || attMatch?.faculty || "";
        const isLab = isLikelyLab(courseCode, courseName) || /\bLAB\b/i.test(cellText);

        slots.push({
          day,
          period: p,
          abbr,
          courseCode,
          courseName,
          faculty,
          building: legend?.building || "",
          room: legend?.room || inlineRoom || "",
          isLab,
        });
      }
    }

    return { slots, legendMap };
  }

  function parseCourseRegistrationHtml(html) {
    const tables = findTagBlocks(html, "table");
    const courses = [];
    for (const tbl of tables) {
      const rows = extractTableRows(tbl.raw);
      if (rows.length < 2) continue;
      const headers = rows[0].map((c) => c.text.toLowerCase());
      if (!headers.some((h) => h.includes("code")) || !headers.some((h) => h.includes("credit"))) continue;

      const idxCode = headers.findIndex((h) => h.includes("code"));
      let idxName = headers.findIndex((h, idx) => idx !== idxCode && (h.includes("name") || h.includes("title")));
      if (idxName === -1) idxName = headers.findIndex((h, idx) => idx !== idxCode && h.includes("course"));
      const idxCred = headers.findIndex((h) => h.includes("credit"));

      for (let r = 1; r < rows.length; r++) {
        const cells = rows[r];
        if (cells.length < 3) continue;
        const code = cells[idxCode >= 0 ? idxCode : 1]?.text.trim();
        const name = cells[idxName >= 0 ? idxName : 2]?.text.trim();
        const credits = parseFloat(cells[idxCred >= 0 ? idxCred : 3]?.text || "0") || 0;
        if (!code || !name || /^(total|s\.?no)$/i.test(code)) continue;
        courses.push({ code, name, credits });
      }
    }
    return courses;
  }

  function parseSyllabusHtml(html, baseOrigin) {
    const originBase = baseOrigin || "https://info.aec.edu.in/aus/";
    const links = [];
    const anchorRe = /<a\b[^>]*href=["']([^"']*download_files\.ashx[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = anchorRe.exec(html)) !== null) {
      let href = decodeEntities(m[1]).trim();
      try {
        href = new URL(href, originBase).toString();
      } catch {
        // keep relative fallback if invalid
      }
      const label = stripTags(m[2]);
      links.push({ url: href, label });
    }
    return links;
  }

  function parseLessonPlanHtml(html) {
    const subjects = [];
    const optRe = /<option\b[^>]*value=["']([^"']*)["'][^>]*>([\s\S]*?)<\/option>/gi;
    let m;
    while ((m = optRe.exec(html)) !== null) {
      const val = m[1].trim();
      const label = stripTags(m[2]);
      if (!val || /select/i.test(label)) continue;
      subjects.push({ id: val, label });
    }
    return { subjects };
  }

  function parseCalendarHtml(html) {
    const tables = findTagBlocks(html, "table");
    const events = [];

    for (const tbl of tables) {
      const rows = extractTableRows(tbl.raw);
      if (rows.length < 2) continue;
      const headers = rows[0].map((c) => c.text.toLowerCase());
      if (!headers.some((h) => h.includes("date"))) continue;

      const idxStart = headers.findIndex((h) => h.includes("start") || h.includes("from") || h.includes("date"));
      const idxEnd = headers.findIndex((h, idx) => idx !== idxStart && (h.includes("end") || h.includes("to")));
      const idxTitle = headers.findIndex((h) => h.includes("desc") || h.includes("particular") || h.includes("event") || h.includes("title"));

      for (let r = 1; r < rows.length; r++) {
        const cells = rows[r];
        if (cells.length < 2) continue;
        const startRaw = cells[idxStart >= 0 ? idxStart : 1]?.text || "";
        const endRaw = idxEnd >= 0 ? cells[idxEnd]?.text || "" : "";
        const date = normalizeDateToIso(startRaw);
        if (!date) continue;
        const endDate = normalizeDateToIso(endRaw);
        const title =
          idxTitle >= 0
            ? cells[idxTitle]?.text || "Academic Event"
            : endDate && endDate !== date
              ? "Semester Classwork"
              : "Academic Event";

        let kind = "event";
        if (/holiday|pongal|sankranti|republic|independence|dussehra|diwali|vacation|christmas/i.test(title)) {
          kind = "holiday";
        } else if (/lab.*exam|practical.*exam|external\s*lab/i.test(title)) {
          kind = "lab_exam";
        } else if (/mid|exam|spell|semester\s*end/i.test(title)) {
          kind = "exam";
        } else if (/commencement|reopen|begin|classwork/i.test(title)) {
          kind = "start";
        } else if (/last\s*instruction|closure/i.test(title)) {
          kind = "end";
        }

        events.push({
          date,
          ...(endDate && endDate !== date ? { endDate } : {}),
          kind,
          title,
        });
      }
    }

    const startDates = events.map((e) => e.date).filter(Boolean).sort();
    const endDates = events.map((e) => e.endDate || e.date).filter(Boolean).sort();
    const calendarRange = {
      start: startDates[0] || "",
      end: endDates[endDates.length - 1] || "",
    };
    return { calendarRange, calendarEvents: events };
  }

  function parseExamScheduleResponse(statusCode, bodyText) {
    if (statusCode === 401 || statusCode === 403) {
      return { examScheduleBlocked401: true, exams: [] };
    }
    const inner = unwrapPageMethodD(bodyText);
    if (!inner || /no\s+data|not\s+published/i.test(stripTags(inner))) {
      return { examScheduleBlocked401: false, exams: [] };
    }
    const tables = findTagBlocks(inner, "table");
    const exams = [];
    for (const tbl of tables) {
      const rows = extractTableRows(tbl.raw);
      if (rows.length < 2) continue;
      for (let r = 1; r < rows.length; r++) {
        const cells = rows[r];
        if (cells.length < 4) continue;
        const { code, name } = splitCodeAndName(cells[1]?.text || cells[0]?.text || "");
        const date = normalizeDateToIso(cells[2]?.text || "") || null;
        const timeText = cells[3]?.text || "";
        const session = /\b(AN|PM|afternoon|02:00)\b/i.test(timeText) ? "AN" : "FN";
        exams.push({
          key: `ex-${code}-${r}`,
          examType: /mid|ie/i.test(cells[0]?.text || "") ? "IE-I" : "Sem End",
          semesterName: "Current",
          code,
          name,
          date,
          session,
          time: timeText || "09:30 AM - 12:30 PM",
          reporting: "09:00 AM",
          venue: cells[4]?.text || "AUS Exam Block",
          seat: cells[5]?.text || "-",
        });
      }
    }
    return { examScheduleBlocked401: false, exams };
  }

  function parseHallTicketHtml(html, profile) {
    const hallTickets = [];
    const optRe = /<option\b[^>]*value=["']([^"']+)["'][^>]*>([\s\S]*?)<\/option>/gi;
    let m;
    while ((m = optRe.exec(html)) !== null) {
      const id = m[1].trim();
      const title = stripTags(m[2]);
      if (!id || id === "0" || /select/i.test(title)) continue;
      hallTickets.push({
        id: `ht-${id}`,
        programTitle: title,
        studentName: profile?.name || "Student",
        rollNo: profile?.rollNo || "",
        branch: profile?.branch || "",
        center: "Aditya University, Surampalem",
        available: true,
        papers: [],
      });
    }
    return hallTickets;
  }

  /**
   * Read the student home page (StudentMaster.aspx): the greeting name
   * ("Hi...NAME"), the header avatar photo, and the left-menu links the
   * portal itself provides — used as direct fallback sources for whatever
   * the profile AJAX endpoint failed to deliver. No URLs are guessed; they
   * come straight from the page's own menu.
   */
  function parseStudentMasterExtras(html) {
    const src = String(html || "");
    const out = { name: "", photoSrc: "", links: {} };
    if (!src) return out;

    // Greeting header: "Hi...SAMPLE STUDENT"
    const nameM = src.match(/Hi\s*(?:\.{2,}|…)\s*([^<]{3,80})/i);
    if (nameM) {
      const name = decodeEntities(nameM[1])
        .replace(/\s+/g, " ")
        .replace(/\s+(?:please|change\s+password|logout|online\s+transactions)\b.*$/i, "")
        .trim();
      if (name.length >= 3 && !/^(?:hi|hello)$/i.test(name)) out.name = name;
    }

    // Header avatar. Logos/accreditation badges are filtered out and only a
    // semantically named image (photo/student/profile/…) is trusted, so a
    // random content image can never be mistaken for the student photo.
    const imgRe = /<img\b[^>]*\ssrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
    let m;
    while ((m = imgRe.exec(src)) !== null) {
      const imgSrc = decodeEntities(m[1]).trim();
      if (!imgSrc) continue;
      if (/logo|nirf|naac|nba|badge|accredit|icon|flag|spacer|arrow|favicon|blank|transparent|loading|1x1/i.test(imgSrc)) {
        continue;
      }
      if (/photo|student|profile|user|avatar|pic|showimage|getimage|loadimage|imagehandler/i.test(imgSrc + " " + m[0])) {
        out.photoSrc = imgSrc;
        break;
      }
    }

    // Left-menu links → portal-provided URLs for direct page fallbacks.
    const aRe = /<a\b[^>]*\shref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    while ((m = aRe.exec(src)) !== null) {
      const href = decodeEntities(m[1]).trim();
      if (!href || /^(?:#|javascript:|mailto:)/i.test(href)) continue;
      const label = stripTags(m[2]).replace(/\s+/g, " ").trim().toLowerCase();
      if (!out.links.attendance && /^(?:attendance|student attendance)$/.test(label)) {
        out.links.attendance = href;
      } else if (!out.links.marks && /^(?:marks|student marks)$/.test(label)) {
        out.links.marks = href;
      } else if (!out.links.gradeCard && /grade\s*card/.test(label)) {
        out.links.gradeCard = href;
      } else if (!out.links.lessonPlan && /lesson\s*plan/.test(label)) {
        out.links.lessonPlan = href;
      }
    }
    return out;
  }

  /**
   * Salvage profile/attendance/grade tables from an alternate portal page
   * (profile page shell, marks report) when ShowStudentProfileNew failed or
   * returned nothing. Only ever fills gaps — existing values are never
   * overwritten — and reports how much was backfilled.
   */
  function salvageProfileFromPage(sourceHtml, primary) {
    const base = primary && typeof primary === "object" ? primary : {};
    const merged = {
      profile: { ...(base.profile && typeof base.profile === "object" ? base.profile : {}) },
      attendance: Array.isArray(base.attendance) ? [...base.attendance] : [],
      gradeSemesters: Array.isArray(base.gradeSemesters) ? [...base.gradeSemesters] : [],
      backlogs: Array.isArray(base.backlogs) ? [...base.backlogs] : [],
      outings: Array.isArray(base.outings) ? [...base.outings] : [],
      internalMarksParsed:
        base.internalMarksParsed && typeof base.internalMarksParsed === "object"
          ? { ...base.internalMarksParsed }
          : {},
      profilePhotoSrc: typeof base.profilePhotoSrc === "string" ? base.profilePhotoSrc : "",
    };
    const salvaged = { attendance: 0, gradeSemesters: 0, profileFields: 0, marks: 0, total: 0 };

    const html = String(sourceHtml || "");
    if (!html) return { result: merged, salvaged };

    const fb = parseProfileHtml(html);

    if (!merged.profilePhotoSrc && typeof fb.profilePhotoSrc === "string" && fb.profilePhotoSrc) {
      merged.profilePhotoSrc = fb.profilePhotoSrc;
    }

    if (merged.attendance.length === 0 && fb.attendance.length > 0) {
      merged.attendance = fb.attendance;
      salvaged.attendance = fb.attendance.length;
    }
    if (merged.gradeSemesters.length === 0 && fb.gradeSemesters.length > 0) {
      merged.gradeSemesters = fb.gradeSemesters;
      salvaged.gradeSemesters = fb.gradeSemesters.length;
    }
    if (merged.backlogs.length === 0 && fb.backlogs.length > 0) {
      merged.backlogs = fb.backlogs;
    }
    if (merged.outings.length === 0 && fb.outings.length > 0) {
      merged.outings = fb.outings;
    }

    for (const [key, val] of Object.entries(fb.profile || {})) {
      const cur = merged.profile[key];
      const missing =
        cur === undefined || cur === null || cur === "" || (typeof cur === "number" && cur === 0);
      const hasValue = val !== undefined && val !== null && val !== "" && val !== 0;
      if (missing && hasValue) {
        merged.profile[key] = val;
        salvaged.profileFields++;
      }
    }

    for (const [sem, rows] of Object.entries(fb.internalMarksParsed || {})) {
      const existing = merged.internalMarksParsed[sem];
      if (!Array.isArray(existing) || existing.length === 0) {
        merged.internalMarksParsed[sem] = rows;
        salvaged.marks++;
      }
    }

    salvaged.total =
      salvaged.attendance + salvaged.gradeSemesters + salvaged.profileFields + salvaged.marks;
    return { result: merged, salvaged };
  }

  function assembleLiveSyncPayload(parts) {
    const profilePart = parts.profileResult || {};
    const attendance = profilePart.attendance || [];
    const ttResult = parts.timetableResult || { slots: [], legendMap: {} };

    // Cross-enrich attendance abbreviations with official timetable legend abbreviations
    const enrichedAttendance = attendance.map((att) => {
      for (const legend of Object.values(ttResult.legendMap || {})) {
        if (legend.courseName.toLowerCase() === att.name.toLowerCase()) {
          return { ...att, abbr: legend.abbr };
        }
      }
      return att;
    });

    const regCourses = parts.registeredCourses || [];
    const syllabusLinks = parts.syllabusLinks || [];
    const regulation = profilePart.profile?.regulation || "R23";

    const courseMap = new Map();
    for (const reg of regCourses) {
      const attMatch = enrichedAttendance.find((a) => a.code.toLowerCase() === reg.code.toLowerCase());
      const legendMatch = Object.values(ttResult.legendMap || {}).find(
        (l) => l.courseName.toLowerCase() === reg.name.toLowerCase()
      );
      const linkMatch = syllabusLinks.find(
        (s) =>
          s.label.toLowerCase().includes(reg.code.toLowerCase()) ||
          s.label.toLowerCase().includes(reg.name.toLowerCase())
      );
      courseMap.set(reg.code, {
        code: reg.code,
        abbr: legendMatch?.abbr || attMatch?.abbr || makeCourseAbbr(reg.name),
        name: reg.name,
        credits: reg.credits,
        faculty: attMatch?.faculty || legendMatch?.faculty || "",
        room: legendMatch ? [legendMatch.building, legendMatch.room].filter(Boolean).join(", ") : "",
        regulation,
        downloadUrl: linkMatch?.url || syllabusLinks[0]?.url || "https://info.aec.edu.in/aus/academics/syllabusdownload.aspx?scrid=36",
        units: [],
        lessonPlan: [],
      });
    }

    // Ensure every attendance subject also exists in SyllabusCourse list
    for (const att of enrichedAttendance) {
      if (!courseMap.has(att.code)) {
        const legendMatch = Object.values(ttResult.legendMap || {}).find(
          (l) => l.abbr.toUpperCase() === att.abbr.toUpperCase()
        );
        courseMap.set(att.code, {
          code: att.code,
          abbr: att.abbr,
          name: att.name,
          credits: att.isLab ? 1.5 : 3,
          faculty: att.faculty || legendMatch?.faculty || "",
          room: legendMatch ? [legendMatch.building, legendMatch.room].filter(Boolean).join(", ") : "",
          regulation,
          downloadUrl: syllabusLinks[0]?.url || "https://info.aec.edu.in/aus/academics/syllabusdownload.aspx?scrid=36",
          units: [],
          lessonPlan: [],
        });
      }
    }

    const marksFromReport = parts.marksResult?.marksBySemester || {};
    const marksMerged = {
      ...(profilePart.internalMarksParsed || {}),
      ...marksFromReport,
    };

    const gradeSemesters =
      (profilePart.gradeSemesters || []).length >= (parts.marksResult?.gradeSemesters || []).length
        ? profilePart.gradeSemesters || []
        : parts.marksResult?.gradeSemesters || [];

    return {
      schema: 1,
      syncedAt: parts.syncedAt || new Date().toISOString(),
      portalUrl: parts.portalUrl || "https://info.aec.edu.in/aus/StudentMaster.aspx",
      profile: profilePart.profile || {},
      attendance: enrichedAttendance,
      timetable: ttResult.slots || [],
      courses: Array.from(courseMap.values()),
      gradeSemesters,
      marksBySemester: marksMerged,
      calendarRange: parts.calendarResult?.calendarRange || { start: "", end: "" },
      calendarEvents: parts.calendarResult?.calendarEvents || [],
      examScheduleBlocked401: Boolean(parts.examResult?.examScheduleBlocked401),
      exams: parts.examResult?.exams || [],
      hallTickets: parts.hallTickets || [],
      backlogs: profilePart.backlogs || [],
      outings: profilePart.outings || [],
      syncLog: parts.syncLog || [],
    };
  }

  return {
    stripTags,
    decodeEntities,
    findTagBlocks,
    extractTableRows,
    makeCourseAbbr,
    parseProfileHtml,
    parseMarksReportHtml,
    parseTimetableHtml,
    parseCourseRegistrationHtml,
    parseSyllabusHtml,
    parseLessonPlanHtml,
    parseCalendarHtml,
    parseExamScheduleResponse,
    parseHallTicketHtml,
    parseStudentMasterExtras,
    salvageProfileFromPage,
    assembleLiveSyncPayload,
  };
});
