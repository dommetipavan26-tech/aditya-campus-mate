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
