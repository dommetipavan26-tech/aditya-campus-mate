import test from "node:test";
import assert from "node:assert/strict";
import "./parser.js";

const P = globalThis.AdityaMateParser;

const SAMPLE_PROFILE_JSON = JSON.stringify({
  d: `<div id="tblReport">
    <div class="acc-section">
      <h3>BIO-DATA</h3>
      <table>
        <tr><td>Admission.No</td><td>24A91A1200</td><td>RollNo</td><td>24B11IT000</td></tr>
        <tr><td>Name</td><td>TEST STUDENT</td><td>Course</td><td>B.Tech</td></tr>
        <tr><td>Branch</td><td>IT</td><td>Semester</td><td>IV Semester</td></tr>
        <tr><td>Adhar.No</td><td>999988887777</td><td>Bank A/C.No</td><td>123456789012</td></tr>
        <tr><td>Mobile.No</td><td>9876543210</td><td>Father Phone</td><td>9123456780</td></tr>
        <tr><td>APAAR Id/ABC Id</td><td>112233445566</td><td>Email</td><td>test@adityauniversity.in</td></tr>
      </table>
    </div>
    <div>
      <h3>PERFORMANCE (Present)</h3>
      <table>
        <tr><td>Sl.No.</td><td>Course</td><td>Faculty</td><td>Held</td><td>Attend</td><td>%</td></tr>
        <tr><td>1</td><td>2501CS11-Theory Of Computation</td><td>4017-DR. PHANI SRIDHAR ADDEPALLI</td><td>30</td><td>27</td><td>90.00</td></tr>
        <tr><td>2</td><td>2501IT06-Java Programming Lab</td><td>6380-DR. NAGARAJU KATTA</td><td>20</td><td>14</td><td>70.00</td></tr>
        <tr><td>TOTAL</td><td></td><td></td><td>50</td><td>41</td><td>82.00</td></tr>
      </table>
    </div>
    <div>
      <h3>I Semester</h3>
      <table>
        <tr><th>S.No</th><th>Course Code</th><th>Course Name</th><th>APRIL-2025</th><th>Grade</th><th>GradePoints</th><th>Credits</th><th>Result</th></tr>
        <tr><td>1</td><td>2401CS01</td><td>Programming for Problem Solving</td><td>APRIL-2025</td><td>S</td><td>10</td><td>3/3</td><td>Pass</td></tr>
        <tr><td>2</td><td>2401MA01</td><td>Matrices &amp; Calculus</td><td>APRIL-2025</td><td>A</td><td>9</td><td>3/3</td><td>Pass</td></tr>
        <tr><td colspan="8">I Semester SGPA: 9.50</td></tr>
      </table>
      <div>Over all summary: Passed 2, Failed 0, CGPA: 9.50, Credits: 6/6</div>
    </div>
    <div>
      <h3>BACKLOGS</h3>
      <table><tr><td>Student have no backlogs</td></tr></table>
    </div>
  </div>`,
});

const SAMPLE_TIMETABLE_HTML = `
  <table id="tbldetails">
    <tr><th>Day</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th><th>7</th></tr>
    <tr><td>Monday</td><td>09:30 AM-10:20 AM TOC</td><td>-</td><td>11:20 AM-12:10 PM JP</td><td>-</td><td>-</td><td>-</td><td>-</td></tr>
    <tr><td>Tuesday</td><td>-</td><td>10:20 AM-11:10 AM TOC</td><td>-</td><td>-</td><td>-</td><td>-</td><td>-</td></tr>
  </table>
  <div>
    Theory Of Computation(TOC), DR. PHANI SRIDHAR ADDEPALLI- | Bill Gates, BG-204<br/>
    Java Programming Lab(JP), DR. NAGARAJU KATTA- | -
  </div>
`;

const SAMPLE_MARKS_HTML = `
  <h3>IV Semester</h3>
  <table class="gvStyle">
    <tr><th>Exam/Subject</th><th>IE-I</th><th>IE-2</th><th>L.A</th><th>D.D</th><th>L.T</th><th>CIE</th></tr>
    <tr><td>2501CS11-Theory Of Computation</td><td>26</td><td>-</td><td>8</td><td>AB</td><td>9</td><td>-</td></tr>
  </table>
`;

const SAMPLE_CALENDAR_HTML = `
  <table id="ctl00_CapPlaceHolder_calenderGrid">
    <tr><th>Sl.No</th><th>Start Date</th><th>End Date</th><th>Description</th></tr>
    <tr><td>1</td><td>08/12/2026</td><td>08/12/2026</td><td>Commencement of IV Semester Classwork</td></tr>
    <tr><td>2</td><td>14/01/2027</td><td>16/01/2027</td><td>Pongal Holidays</td></tr>
  </table>
`;

test("parseProfileHtml extracts academic fields and strips sensitive PII", () => {
  const res = P.parseProfileHtml(SAMPLE_PROFILE_JSON);
  const serialized = JSON.stringify(res);

  assert.equal(res.profile.rollNo, "24B11IT000");
  assert.equal(res.profile.name, "TEST STUDENT");
  assert.equal(res.profile.cgpa, 9.5);
  assert.equal(res.attendance.length, 2);
  assert.equal(res.attendance[0].code, "2501CS11");
  assert.equal(res.attendance[1].isLab, true);
  assert.equal(res.gradeSemesters.length, 1);
  assert.equal(res.gradeSemesters[0].sgpa, 9.5);
  assert.equal(res.gradeSemesters[0].courses[0].obtainedCredits, 3);
  assert.equal(res.backlogs.length, 0);

  // Critical privacy assertions
  assert.equal(serialized.includes("999988887777"), false);
  assert.equal(serialized.includes("123456789012"), false);
  assert.equal(serialized.includes("9876543210"), false);
  assert.equal(serialized.includes("9123456780"), false);
});

test("parseTimetableHtml maps Mon-Sat cells and legend venue details", () => {
  const prof = P.parseProfileHtml(SAMPLE_PROFILE_JSON);
  const tt = P.parseTimetableHtml(SAMPLE_TIMETABLE_HTML, prof.attendance);
  assert.equal(tt.slots.length, 3);
  assert.deepEqual(tt.slots[0], {
    day: "Mon",
    period: 1,
    abbr: "TOC",
    courseCode: "2501CS11",
    courseName: "Theory Of Computation",
    faculty: "DR. PHANI SRIDHAR ADDEPALLI",
    building: "Bill Gates",
    room: "BG-204",
    isLab: false,
  });
  assert.equal(tt.slots[1].abbr, "JP");
  assert.equal(tt.slots[1].isLab, true);
  assert.equal(tt.slots[1].building, "");
});

test("parseMarksReportHtml handles numeric, hyphen pending, and AB absent cells", () => {
  const marks = P.parseMarksReportHtml(SAMPLE_MARKS_HTML);
  const sem4 = marks.marksBySemester.sem_4;
  assert.ok(sem4 && sem4.length === 1);
  assert.equal(sem4[0].assessments[0].scored, 26);
  assert.equal(sem4[0].assessments[0].status, "Posted");
  assert.equal(sem4[0].assessments[1].status, "Pending");
  assert.equal(sem4[0].assessments[3].status, "Absent");
});

test("parseCalendarHtml normalizes DD/MM/YYYY and maps kinds", () => {
  const cal = P.parseCalendarHtml(SAMPLE_CALENDAR_HTML);
  assert.equal(cal.calendarEvents.length, 2);
  assert.equal(cal.calendarEvents[0].date, "2026-12-08");
  assert.equal(cal.calendarEvents[0].kind, "start");
  assert.equal(cal.calendarEvents[1].kind, "holiday");
  assert.equal(cal.calendarEvents[1].endDate, "2027-01-16");
});

test("parseExamScheduleResponse handles 401 unpublished gracefully", () => {
  const blocked = P.parseExamScheduleResponse(401, "");
  assert.equal(blocked.examScheduleBlocked401, true);
  assert.equal(blocked.exams.length, 0);
});

test("assembleLiveSyncPayload produces valid schema 1 payload", () => {
  const profileResult = P.parseProfileHtml(SAMPLE_PROFILE_JSON);
  const timetableResult = P.parseTimetableHtml(SAMPLE_TIMETABLE_HTML, profileResult.attendance);
  const marksResult = P.parseMarksReportHtml(SAMPLE_MARKS_HTML);
  const calendarResult = P.parseCalendarHtml(SAMPLE_CALENDAR_HTML);
  const examResult = P.parseExamScheduleResponse(401, "");
  const syllabusLinks = P.parseSyllabusHtml(
    `<a href="../download_files.ashx?id=101">2501CS11 Syllabus</a>`,
    "https://info.aec.edu.in/aus/academics/"
  );
  const registeredCourses = P.parseCourseRegistrationHtml(`
    <table>
      <tr><th>S.No</th><th>Course Code</th><th>Course Name</th><th>Credits</th></tr>
      <tr><td>1</td><td>2501CS11</td><td>Theory Of Computation</td><td>3</td></tr>
    </table>
  `);

  const payload = P.assembleLiveSyncPayload({
    syncedAt: "2026-12-08T17:30:00.000Z",
    portalUrl: "https://info.aec.edu.in/aus/StudentMaster.aspx",
    profileResult,
    timetableResult,
    marksResult,
    registeredCourses,
    syllabusLinks,
    calendarResult,
    hallTickets: [],
    examResult,
    syncLog: [],
  });

  assert.equal(payload.schema, 1);
  assert.equal(payload.courses[0].downloadUrl, "https://info.aec.edu.in/aus/download_files.ashx?id=101");
  assert.equal(payload.courses[0].room, "Bill Gates, BG-204");
  assert.equal(payload.examScheduleBlocked401, true);
});

test("webBridge tags auto-pushes as non-explicit and clears chrome.storage.local on clear signal", async () => {
  const { readFileSync } = await import("node:fs");
  const vm = await import("node:vm");
  const bridgeSrc = readFileSync(new URL("./webBridge.js", import.meta.url), "utf8");

  const stored = {
    adityaMateLivePayload: {
      schema: 1,
      syncedAt: "2026-12-10T10:00:00.000Z",
      profile: { rollNo: "24A91A0401", name: "PERSON ALPHA" },
      attendance: [{ code: "2501EC11", held: 20, attended: 18, percent: 90 }],
    },
  };
  const posted = [];
  const runtimeSent = [];
  const listeners = new Map();

  const mockWindow = {
    location: { href: "https://dommetipavan26-tech.github.io/aditya-campus-mate/", origin: "https://dommetipavan26-tech.github.io" },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    postMessage(data) {
      posted.push(data);
    },
  };
  mockWindow.window = mockWindow;

  const mockDoc = {
    title: "Aditya Mate · Campus Connect",
    readyState: "complete",
    addEventListener() {},
    querySelector() {
      return {};
    },
  };

  const ctx = vm.createContext({
    window: mockWindow,
    document: mockDoc,
    chrome: {
      storage: {
        local: {
          get(keys, cb) {
            const out = {};
            for (const k of keys) out[k] = stored[k];
            cb(out);
          },
          remove(keys) {
            for (const k of keys) delete stored[k];
          },
        },
        onChanged: { addListener() {} },
      },
      runtime: {
        onMessage: { addListener() {} },
        sendMessage(m) {
          runtimeSent.push(m);
        },
      },
    },
  });

  vm.runInContext(bridgeSrc, ctx);
  assert.equal(posted.length, 1);
  assert.equal(posted[0].type, "ADITYA_MATE_LIVE_SYNC");
  assert.equal(posted[0].source, "extension");
  assert.equal(posted[0].explicit, false);

  for (const fn of listeners.get("message") || []) {
    fn({ source: mockWindow, data: { type: "ADITYA_MATE_CLEAR_EXTENSION_SYNC" } });
  }
  assert.equal(stored.adityaMateLivePayload, undefined);

  posted.length = 0;
  for (const fn of listeners.get("message") || []) {
    fn({ source: mockWindow, data: { type: "ADITYA_MATE_READY", maxAgeH: 6 } });
  }
  assert.equal(posted.length, 0);
  // READY forwards the staleness threshold to the background for auto re-sync
  // (this is what refreshes a 2-day-old payload when the site re-opens):
  assert.ok(
    runtimeSent.some((m) => m.type === "ADITYA_MATE_REFRESH_IF_STALE" && m.maxAgeH === 6)
  );
});

test("buildSnapshotFromLivePayload never leaks fallback student details into partial live payloads", async () => {
  const esbuild = await import("esbuild");
  const out = await esbuild.build({
    entryPoints: [new URL("../src/data/liveSync.ts", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")],
    bundle: true,
    platform: "node",
    format: "cjs",
    write: false,
  });
  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", out.outputFiles[0].text);
  fn(mod.exports, () => { throw new Error("unexpected require"); }, mod);

  const partialBeta = {
    schema: 1,
    syncedAt: "2026-12-10T09:00:00.000Z",
    portalUrl: "https://info.aec.edu.in/aus",
    profile: { name: "PERSON BETA", rollNo: "24A91A0599" },
    timetable: [],
    attendance: [
      { slNo: 1, key: "2501AI99", code: "2501AI99", abbr: "MLF", name: "Machine Learning Foundations", faculty: "PROF BETA", facultyId: "7099", held: 10, attended: 8, percent: 80, isLab: false, unposted: 0, upcomingRemaining: 20, history: [] },
    ],
    marksBySemester: {},
    gradeSemesters: [],
    examScheduleBlocked401: false,
    exams: [],
    hallTickets: [],
    courses: [],
    calendarRange: { start: "", end: "" },
    calendarEvents: [],
    backlogs: [],
    outings: [],
    syncLog: [],
  };

  const fakeFallback = {
    profile: { name: "FIRST PERSON", rollNo: "25A91A0500", collegeEmail: "25a91a0500@adityauniversity.in", cgpa: 9.1 },
    semesters: [{ id: "sem4", label: "Fallback IV Sem" }],
    timetable: [{ day: "Mon", period: 1, abbr: "TOC", courseCode: "2501CS11", courseName: "Theory Of Computation", faculty: "FALLBACK", building: "RB", room: "RB-121", isLab: false }],
    attendance: [],
    marksBySemester: { sem4: [{ semesterId: "sem4", code: "2501CS11", abbr: "TOC", name: "Theory Of Computation", isLab: false, assessments: [] }] },
    gradeSemesters: [{ semesterId: "sem1", semesterName: "Fallback I Sem", sgpa: 9, creditsEarned: 20, creditsRegistered: 20, passed: 5, failed: 0, courses: [] }],
    hallTickets: [{ id: "ht1", programTitle: "Fallback", studentName: "FIRST PERSON", rollNo: "25A91A0500", branch: "IT", center: "AUS", available: true, papers: [] }],
    courses: [{ code: "2501CS11", abbr: "TOC", name: "Theory Of Computation", credits: 3, faculty: "FALLBACK", room: "RB-121", regulation: "AUS25", units: [], lessonPlan: [] }],
    calendarRange: { start: "2026-01-01", end: "2026-05-01" },
    calendarEvents: [{ date: "2026-01-01", kind: "start", title: "Fallback Start" }],
  };

  const snap = mod.exports.buildSnapshotFromLivePayload(partialBeta, fakeFallback);
  const json = JSON.stringify(snap);
  assert.equal(snap.profile.rollNo, "24A91A0599");
  assert.equal(snap.profile.collegeEmail, "");
  assert.equal(snap.profile.cgpa, 0);
  assert.equal(snap.timetable.length, 0);
  assert.equal(snap.courses.length, 0);
  assert.equal(snap.gradeSemesters.length, 0);
  assert.equal(snap.hallTickets.length, 0);
  assert.equal(snap.calendarEvents.length, 0);
  assert.equal(json.includes("FIRST PERSON"), false);
  assert.equal(json.includes("25A91A0500"), false);
  assert.equal(json.includes("Theory Of Computation"), false);
});

test("parseProfileHtml handles rowspan photo cell in BIO-DATA without shifting keys", () => {
  const html = JSON.stringify({
    d: `<div>
      <h3>BIO-DATA</h3>
      <table>
        <tr><td rowspan="3"><img src="photo.jpg" /></td><td>RollNo</td><td>24A91A0599</td><td>Name</td><td>PERSON BETA</td></tr>
        <tr><td>Course</td><td>B.Tech</td><td>Branch</td><td>CSE</td></tr>
        <tr><td>Adhar.No</td><td>999988887777</td><td>Email</td><td>beta@adityauniversity.in</td></tr>
      </table>
    </div>`,
  });
  const res = P.parseProfileHtml(html);
  assert.equal(res.profile.rollNo, "24A91A0599");
  assert.equal(res.profile.name, "PERSON BETA");
  assert.equal(res.profile.course, "B.Tech");
  assert.equal(res.profile.branch, "CSE");
  assert.equal(res.profile.collegeEmail, "beta@adityauniversity.in");
  assert.equal(JSON.stringify(res).includes("999988887777"), false);
  // The photo cell is captured for the sync layer to embed:
  assert.equal(res.profilePhotoSrc, "photo.jpg");
});

test("parseProfileHtml ignores logo/icon images when looking for the bio photo", () => {
  const html = JSON.stringify({
    d: `<div><h3>BIO-DATA</h3><table>
      <tr><td><img src="/aus/images/college-logo.png" /></td><td>RollNo</td><td>24A91A0600</td><td>Name</td><td>PERSON GAMMA</td></tr>
    </table></div>`,
  });
  const res = P.parseProfileHtml(html);
  assert.equal(res.profile.rollNo, "24A91A0600");
  assert.equal(res.profilePhotoSrc, "");
});

test("buildSnapshotFromLivePayload safely coerces null fields so screens never crash blank", async () => {
  const esbuild = await import("esbuild");
  const out = await esbuild.build({
    entryPoints: [new URL("../src/data/liveSync.ts", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")],
    bundle: true,
    platform: "node",
    format: "cjs",
    write: false,
  });
  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", out.outputFiles[0].text);
  fn(mod.exports, () => { throw new Error("unexpected require"); }, mod);

  const nullishPayload = {
    schema: 1,
    syncedAt: "2026-12-10T10:00:00.000Z",
    portalUrl: "",
    profile: { name: null, rollNo: null, cgpa: null, creditsEarned: null },
    attendance: [{ slNo: 1, key: null, code: "CS101", abbr: null, name: null, faculty: null, held: null, attended: null, percent: null, history: null }],
    timetable: [null, { day: "Mon", period: null, abbr: null, courseCode: "CS101", courseName: null, faculty: null, building: null, room: null, isLab: false }],
    marksBySemester: { sem4: [{ semesterId: null, code: "CS101", abbr: null, name: null, isLab: false, assessments: null }] },
    gradeSemesters: [{ semesterId: null, semesterName: null, sgpa: null, creditsEarned: null, creditsRegistered: null, courses: null }],
  };

  const snap = mod.exports.buildSnapshotFromLivePayload(nullishPayload);
  assert.equal(snap.profile.name, "Student");
  assert.equal(snap.profile.rollNo, "AUS");
  assert.equal(snap.profile.cgpa, 0);
  assert.equal(snap.profile.cgpa.toFixed(2), "0.00");
  assert.equal(snap.attendance[0].percent.toFixed(1), "0.0");
  assert.equal(snap.gradeSemesters[0].sgpa.toFixed(2), "0.00");
  assert.equal(snap.timetable.length, 1);
});

test("salvageProfileFromPage backfills attendance/profile/grades from an alternate portal page", () => {
  const emptyPrimary = {
    profile: {},
    attendance: [],
    gradeSemesters: [],
    backlogs: [],
    outings: [],
    internalMarksParsed: {},
  };

  // Marks-report style page: raw HTML without a PageMethod {"d": ...} wrapper
  const alternatePageHtml = `
    <h3>I Semester</h3>
    <table>
      <tr><td>Sl.No.</td><td>Course</td><td>Faculty</td><td>Held</td><td>Attend</td><td>%</td></tr>
      <tr><td>1</td><td>2501CS11-Theory Of Computation</td><td>4017-DR. PHANI SRIDHAR ADDEPALLI</td><td>30</td><td>27</td><td>90.00</td></tr>
    </table>`;

  const { result, salvaged } = P.salvageProfileFromPage(alternatePageHtml, emptyPrimary);
  assert.equal(result.attendance.length, 1);
  assert.equal(result.attendance[0].code, "2501CS11");
  assert.equal(result.attendance[0].percent, 90);
  assert.ok(salvaged.attendance >= 1);
  assert.ok(salvaged.total >= 1);

  // A full PageMethod payload as the alternate source fills grades + profile too
  const fromFull = P.salvageProfileFromPage(SAMPLE_PROFILE_JSON, emptyPrimary);
  assert.equal(fromFull.result.gradeSemesters.length, 1);
  assert.equal(fromFull.result.profile.rollNo, "24B11IT000");

  // Existing good data is never overwritten by the alternate source
  const primary = P.parseProfileHtml(SAMPLE_PROFILE_JSON);
  const r2 = P.salvageProfileFromPage(alternatePageHtml, primary);
  assert.equal(r2.result.attendance.length, primary.attendance.length);
  assert.equal(r2.result.profile.rollNo, "24B11IT000");
  assert.equal(r2.salvaged.attendance, 0);

  // The bio photo src survives a salvage merge from either side
  const photoPage = JSON.stringify({
    d: `<table><tr><td rowspan="2"><img src="photo2.jpg" /></td><td>RollNo</td><td>X1</td><td>Name</td><td>NN</td></tr></table>`,
  });
  assert.equal(P.salvageProfileFromPage(photoPage, emptyPrimary).result.profilePhotoSrc, "photo2.jpg");
  assert.equal(P.salvageProfileFromPage(alternatePageHtml, primary).result.profilePhotoSrc, "");
  assert.equal(
    r2.salvaged.total,
    r2.salvaged.attendance + r2.salvaged.gradeSemesters + r2.salvaged.profileFields + r2.salvaged.marks
  );
});

test("parseStudentMasterExtras reads the greeting name, header photo, and menu links", () => {
  const html = `
    <html><body>
      <div class="header">
        <img src="/aus/images/aditya-logo.png" />
        <img src="/aus/images/nirf-badge.png" />
        <img src="/aus/images/gallery1.png" />
        <img src="/aus/images/StudentPhoto.ashx?rid=77" alt="photo" />
      </div>
      <div class="greet">Hi...PERI SRILAKSHMI VAISHNAVI</div>
      <a href="#">Please check the payment status</a>
      <ul class="menu">
        <li><a href="/aus/default.aspx">HOME</a></li>
        <li><a href="/aus/attendance.aspx?scrid=5">ATTENDANCE</a></li>
        <li><a href="/aus/marks.aspx?scrid=9">MARKS</a></li>
        <li><a href="/aus/grade.aspx?scrid=11">GRADE CARD</a></li>
        <li><a href="/aus/lessonplan.aspx?scrid=20">LESSON PLAN</a></li>
        <li><a href="/aus/logout.aspx">Logout</a></li>
      </ul>
    </body></html>`;
  const ex = P.parseStudentMasterExtras(html);
  assert.equal(ex.name, "PERI SRILAKSHMI VAISHNAVI");
  // logo/nirf filtered; gallery image has no semantic name → not trusted;
  // the semantically named student photo wins:
  assert.equal(ex.photoSrc, "/aus/images/StudentPhoto.ashx?rid=77");
  assert.equal(ex.links.attendance, "/aus/attendance.aspx?scrid=5");
  assert.equal(ex.links.marks, "/aus/marks.aspx?scrid=9");
  assert.equal(ex.links.gradeCard, "/aus/grade.aspx?scrid=11");
  assert.equal(ex.links.lessonPlan, "/aus/lessonplan.aspx?scrid=20");
  assert.equal(ex.links.home, undefined);
});

test("parseStudentMasterExtras trims trailing header noise from the greeting name", () => {
  const ex = P.parseStudentMasterExtras(
    `<td>Hi...JOHN DOE Please check the payment status at Online Transactions link</td>`
  );
  assert.equal(ex.name, "JOHN DOE");
});

test("salvageProfileFromPage reads collapsed accordion sections from the home page", () => {
  const homeHtml = `
    <div class="panel" style="display: none;">
      <table>
        <tr><td>Sl.No.</td><td>Course</td><td>Faculty</td><td>Held</td><td>Attend</td><td>%</td></tr>
        <tr><td>1</td><td>2501CS11-Theory Of Computation</td><td>4017-DR. PHANI</td><td>30</td><td>27</td><td>90.00</td></tr>
      </table>
    </div>
    <div class="panel" style="display: none;">
      <table>
        <tr><td>RollNo</td><td>24A91A0401</td><td>Name</td><td>HOME STUDENT</td></tr>
      </table>
    </div>`;
  const emptyPrimary = {
    profile: {},
    attendance: [],
    gradeSemesters: [],
    backlogs: [],
    outings: [],
    internalMarksParsed: {},
  };
  const { result, salvaged } = P.salvageProfileFromPage(homeHtml, emptyPrimary);
  assert.equal(result.attendance.length, 1);
  assert.equal(result.attendance[0].percent, 90);
  assert.equal(result.profile.rollNo, "24A91A0401");
  assert.equal(result.profile.name, "HOME STUDENT");
  assert.ok(salvaged.total >= 2);
});

test("backlogs are never extracted — not on the required-data list", async () => {
  const html = JSON.stringify({
    d: `<div>
      <table>
        <tr><th>Semester</th><th>Subject</th><th>Status</th></tr>
        <tr><td>III</td><td>2401CS05-Data Structures</td><td>Pending</td></tr>
      </table>
      <table><tr><td>Student have no backlogs</td></tr></table>
    </div>`,
  });
  const res = P.parseProfileHtml(html);
  assert.equal(res.backlogs.length, 0);
  assert.equal(JSON.stringify(res).includes("Data Structures"), false);
});

test("sync opens only required home-page sections (no BACKLOGS/FEE/COUNSELING)", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("./ausContent.js", import.meta.url), "utf8");
  const m = src.match(/const HOME_SECTIONS = \[([^\]]*)\]/);
  assert.ok(m, "HOME_SECTIONS array not found in ausContent.js");
  assert.ok(!m[1].includes("BACKLOGS"), "BACKLOGS must not be auto-expanded");
  assert.ok(!m[1].includes("FEE"), "FEE must not be auto-expanded");
  assert.ok(m[1].includes("BIO-DATA"));
  assert.ok(m[1].includes("PERFORMANCE (Present)"));
  assert.ok(m[1].includes("PERFORMANCE (Past)"));
  assert.ok(m[1].includes("OUTINGS"));
});

test("parseProfileHtml reads BIO-DATA with standalone colon separator cells and rowspan photo", () => {
  const html = JSON.stringify({
    d: `<div id='divProfile_BioData'>
      <table>
        <tr><td align='right'>Admission.No</td><td>:</td><td colspan='3'>AUS-2025-9999</td><td rowspan='4'><img src='https://info.aec.edu.in/aus/student_photos/sample_student.jpg'/></td></tr>
        <tr><td align='right'>RollNo</td><td style='width:1%'>:</td><td colspan='3'>25DEMO9999</td></tr>
        <tr><td align='right'>Name</td><td>:</td><td colspan='3'>SAMPLE PORTAL STUDENT</td></tr>
        <tr><td align='right'>Course</td><td>:</td><td>B.Tech</td><td>Branch</td><td>:</td><td>CSE</td></tr>
      </table>
    </div>`,
  });
  const res = P.parseProfileHtml(html);
  assert.equal(res.profile.admissionNo, "AUS-2025-9999");
  assert.equal(res.profile.rollNo, "25DEMO9999");
  assert.equal(res.profile.name, "SAMPLE PORTAL STUDENT");
  assert.equal(res.profile.course, "B.Tech");
  assert.equal(res.profile.branch, "CSE");
  assert.equal(res.profilePhotoSrc, "https://info.aec.edu.in/aus/student_photos/sample_student.jpg");
});

test("parseProfileHtml reads PERFORMANCE (Past) grade tables with 1-cell semester banner row", () => {
  const html = `<div>
    <table>
      <tr><td colspan="8">I Semester</td></tr>
      <tr><th>S.No</th><th>Course Code</th><th>Course Name</th><th>Dec-25</th><th>Grade</th><th>GradePoints</th><th>Credits</th><th>Result</th></tr>
      <tr><td>1</td><td>2501CS01</td><td>Problem Solving</td><td>Dec-25</td><td>A</td><td>9</td><td>4</td><td>Pass</td></tr>
      <tr><td colspan="8">I Semester Summary Passed: 1 , Failed: 0 Result: Pass SGPA: 9.00</td></tr>
    </table>
  </div>`;
  const res = P.parseProfileHtml(html);
  assert.equal(res.gradeSemesters.length, 1);
  assert.equal(res.gradeSemesters[0].semesterName, "I Semester");
  assert.equal(res.gradeSemesters[0].sgpa, 9.0);
  assert.equal(res.gradeSemesters[0].courses[0].code, "2501CS01");
});

test("parseProfileHtml reads transposed AUS internal marks matrix (Exam/Subject | SUB1 | SUB2)", () => {
  const html = `<div>
    <h3>I Semester</h3>
    <table>
      <tr><th>Exam/Subject</th><th>LAC</th><th>DLD</th></tr>
      <tr><td>IE-I</td><td>24</td><td>22</td></tr>
      <tr><td>IE-2</td><td>-</td><td>20</td></tr>
      <tr><td>CIE</td><td>34</td><td>36</td></tr>
    </table>
  </div>`;
  const res = P.parseProfileHtml(html);
  const sem = res.internalMarksParsed.sem_1;
  assert.ok(sem && sem.length === 2);
  assert.equal(sem[0].abbr, "LAC");
  assert.equal(sem[0].assessments[0].title, "IE-I");
  assert.equal(sem[0].assessments[0].scored, 24);
  assert.equal(sem[0].assessments[1].status, "Pending");
  assert.equal(sem[1].abbr, "DLD");
  assert.equal(sem[1].assessments[2].scored, 36);
});

test("parseTimetableHtml handles pipe separator cells and legend rows inside #tbldetails", () => {
  const html = `
    <table id="tbldetails">
      <tr><td>Day</td><td>1</td><td>2</td><td>3</td></tr>
      <tr><td>Mon</td><td>09:30 AM-10:20 AM | AI</td><td>10:20 AM-11:10 AM | AI</td><td>-</td></tr>
      <tr><td colspan="4">Artificial Intelligence(AI), PROF. SAMPLE- | Block A, A-101</td></tr>
    </table>
  `;
  const res = P.parseTimetableHtml(html, []);
  assert.equal(res.slots.length, 2);
  assert.equal(res.slots[0].abbr, "AI");
  assert.equal(res.slots[0].courseName, "Artificial Intelligence");
  assert.equal(res.slots[0].faculty, "PROF. SAMPLE");
  assert.equal(res.slots[0].building, "Block A");
  assert.equal(res.slots[0].room, "A-101");
});

test("parseCalendarHtml handles 3-column Sl.No | Start Date | End Date table without Description", () => {
  const html = `
    <table id="ctl00_CapPlaceHolder_calenderGrid">
      <tr><th>Sl.No</th><th>Start Date</th><th>End Date</th></tr>
      <tr><td>1</td><td>07/12/2026</td><td>04/04/2027</td></tr>
    </table>
  `;
  const res = P.parseCalendarHtml(html);
  assert.equal(res.calendarRange.start, "2026-12-07");
  assert.equal(res.calendarRange.end, "2027-04-04");
  assert.equal(res.calendarEvents.length, 1);
  assert.equal(res.calendarEvents[0].title, "Semester Classwork");
  assert.equal(res.calendarEvents[0].kind, "start");
});

test("findTagBlocks discovers nested inner tables wrapped inside ASP.NET outer layout tables", () => {
  const aspNetWrapped = `
    <table class="gvStyle">
      <tr><td>Header</td></tr>
      <tr><td>
        <table id="tbldetails">
          <tr><td>Day</td><td>1</td><td>2</td></tr>
          <tr><td>Mon</td><td>09:30 AM-10:20 AM | OS</td><td>-</td></tr>
          <tr><td colspan="3">Operating Systems(OS), PROF. SAMPLE- | Block B, B-201</td></tr>
        </table>
      </td></tr>
    </table>
  `;
  const tt = P.parseTimetableHtml(aspNetWrapped, []);
  assert.equal(tt.slots.length, 1);
  assert.equal(tt.slots[0].abbr, "OS");
  assert.equal(tt.slots[0].courseName, "Operating Systems");
  assert.equal(tt.slots[0].room, "B-201");
});

test("parseTimetableHtml supports TimeTableReport Period headers and skips lunch break column", () => {
  const reportJson = JSON.stringify({
    d: `<table>
      <tr><th>Day of week</th><th>Period 1 09:30 AM</th><th>12:00 PM - 01:00 PM</th><th>Period 4 01:00 PM</th></tr>
      <tr><td>Thursday</td><td>TOC</td><td>LUNCH</td><td>JP</td></tr>
    </table>`,
  });
  const tt = P.parseTimetableHtml(reportJson, []);
  assert.equal(tt.slots.length, 2);
  assert.equal(tt.slots[0].day, "Thu");
  assert.equal(tt.slots[0].period, 1);
  assert.equal(tt.slots[0].abbr, "TOC");
  assert.equal(tt.slots[1].day, "Thu");
  assert.equal(tt.slots[1].period, 4);
  assert.equal(tt.slots[1].abbr, "JP");
});

test("parseProfileHtml deduplicates repeated attendance tables in combined HTML", () => {
  const attTbl = `
    <table>
      <tr><td>Sl.No.</td><td>Course</td><td>Faculty</td><td>Held</td><td>Attend</td><td>%</td></tr>
      <tr><td>1</td><td>2501CS11-Theory Of Computation</td><td>4017-DR. SAMPLE</td><td>30</td><td>27</td><td>90.00</td></tr>
    </table>
  `;
  const res = P.parseProfileHtml(attTbl + attTbl + attTbl);
  assert.equal(res.attendance.length, 1);
  assert.equal(res.attendance[0].code, "2501CS11");
});

test("parseTimetableHtml extracts room when legend omits comma or puts room inline", () => {
  const html = `
    <table id="tbldetails">
      <tr><td>Day</td><td>1</td><td>2</td></tr>
      <tr><td>Mon</td><td>09:30 AM-10:20 AM | TOC</td><td>10:20 AM-11:10 AM | JP (BG-204)</td></tr>
      <tr><td colspan="3">Theory Of Computation(TOC), DR. SAMPLE- | Ramanujan Bhavan RB-121</td></tr>
    </table>
  `;
  const res = P.parseTimetableHtml(html, []);
  assert.equal(res.slots.length, 2);
  assert.equal(res.slots[0].building, "Ramanujan Bhavan");
  assert.equal(res.slots[0].room, "RB-121");
  assert.equal(res.slots[1].room, "BG-204");
});

test("parseTimetableHtml splits hyphen-separated faculty and Building, Room without pipe", () => {
  const html = `
    <table id="tbldetails">
      <tr><td>Day</td><td>1</td><td>2</td></tr>
      <tr><td>Wed</td><td>02:00 PM-02:50 PM | CSE</td><td>-</td></tr>
      <tr><td colspan="3">Cyber Security Essentials(CSE), KAGITHAPU RAJENDRA - Ramanujan Bhavan, RB-120</td></tr>
    </table>
  `;
  const res = P.parseTimetableHtml(html, []);
  assert.equal(res.slots.length, 1);
  assert.equal(res.slots[0].faculty, "KAGITHAPU RAJENDRA");
  assert.equal(res.slots[0].building, "Ramanujan Bhavan");
  assert.equal(res.slots[0].room, "RB-120");
});
