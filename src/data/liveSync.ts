import { ADITYA_PERIOD_TIMINGS } from "./adityaDemoData";
import {
  AdityaPortalSnapshot,
  AttendanceCourse,
  BacklogItem,
  CalendarEvent,
  DayCode,
  ExamPaper,
  HallTicketRecord,
  MarksCourse,
  OutingItem,
  SemesterGradeSummary,
  StudentProfileData,
  SyllabusCourse,
  TimetableSlot,
} from "./adityaTypes";

export interface LiveSyncPayload {
  schema: 1;
  syncedAt: string;
  portalUrl: string;
  profile: Partial<StudentProfileData>;
  attendance: AttendanceCourse[];
  timetable: TimetableSlot[];
  courses: SyllabusCourse[];
  gradeSemesters: SemesterGradeSummary[];
  marksBySemester: Record<string, MarksCourse[]>;
  calendarRange: { start: string; end: string };
  calendarEvents: CalendarEvent[];
  examScheduleBlocked401: boolean;
  exams: ExamPaper[];
  hallTickets: HallTicketRecord[];
  backlogs: BacklogItem[];
  outings: OutingItem[];
  syncLog: {
    endpoint: string;
    statusCode: number;
    durationMs: number;
    summary: string;
    /** Set when a non-2xx status is expected (e.g. unpublished exam schedule 401). */
    expected?: boolean;
  }[];
}

const EMPTY_LIVE_PROFILE: StudentProfileData = {
  name: "Student",
  rollNo: "AUS",
  admissionNo: "",
  course: "",
  branch: "",
  semester: "",
  regulation: "",
  batch: "",
  dob: "",
  gender: "",
  seatType: "",
  entranceType: "",
  transportHalt: "",
  apaarId: "",
  collegeEmail: "",
  joiningDate: "",
  cgpa: 0,
  creditsEarned: 0,
  totalCreditsRegistered: 0,
};

function asStr(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : v == null ? fallback : String(v);
}

function asNum(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function buildSnapshotFromLivePayload(
  payload: LiveSyncPayload,
  _fallback?: AdityaPortalSnapshot
): AdityaPortalSnapshot {
  const rawProf = (payload.profile && typeof payload.profile === "object" ? payload.profile : {}) as Record<
    string,
    unknown
  >;
  const mergedProfile: StudentProfileData = {
    name: asStr(rawProf.name).trim() || EMPTY_LIVE_PROFILE.name,
    rollNo: asStr(rawProf.rollNo).trim() || EMPTY_LIVE_PROFILE.rollNo,
    admissionNo: asStr(rawProf.admissionNo),
    course: asStr(rawProf.course),
    branch: asStr(rawProf.branch),
    semester: asStr(rawProf.semester),
    regulation: asStr(rawProf.regulation),
    batch: asStr(rawProf.batch),
    dob: asStr(rawProf.dob),
    gender: asStr(rawProf.gender),
    seatType: asStr(rawProf.seatType),
    entranceType: asStr(rawProf.entranceType),
    transportHalt: asStr(rawProf.transportHalt),
    apaarId: asStr(rawProf.apaarId),
    collegeEmail: asStr(rawProf.collegeEmail),
    joiningDate: asStr(rawProf.joiningDate),
    photoDataUrl: asStr(rawProf.photoDataUrl),
    cgpa: asNum(rawProf.cgpa, 0),
    creditsEarned: asNum(rawProf.creditsEarned, 0),
    totalCreditsRegistered: asNum(rawProf.totalCreditsRegistered, 0),
  };

  const gradeSemList: SemesterGradeSummary[] = Array.isArray(payload.gradeSemesters)
    ? payload.gradeSemesters
        .filter((g) => g && typeof g === "object")
        .map((g, idx) => ({
          semesterId: asStr(g.semesterId, `sem_${idx + 1}`),
          semesterName: asStr(g.semesterName, `Semester ${idx + 1}`),
          sgpa: asNum(g.sgpa, 0),
          creditsEarned: asNum(g.creditsEarned, 0),
          creditsRegistered: asNum(g.creditsRegistered, 0),
          passed: asNum(g.passed, 0),
          failed: asNum(g.failed, 0),
          courses: Array.isArray(g.courses) ? g.courses : [],
        }))
    : [];

  const marksMapRaw =
    payload.marksBySemester && typeof payload.marksBySemester === "object" ? payload.marksBySemester : {};
  const marksMap: Record<string, MarksCourse[]> = {};
  for (const [k, list] of Object.entries(marksMapRaw)) {
    if (!Array.isArray(list)) continue;
    marksMap[k] = list
      .filter((m) => m && typeof m === "object")
      .map((m) => ({
        semesterId: asStr(m.semesterId, k),
        code: asStr(m.code),
        abbr: asStr(m.abbr, asStr(m.code, "SUB")),
        name: asStr(m.name, asStr(m.code, "Course")),
        isLab: Boolean(m.isLab),
        assessments: Array.isArray(m.assessments) ? m.assessments : [],
      }));
  }
  const marksKeys = Object.keys(marksMap);

  const semesters: Array<{ id: string; label: string }> = [
    {
      id: marksKeys.find((k) => k === "sem4" || k === "sem_cur") ?? "sem_cur",
      label: mergedProfile.semester || "Current Semester",
    },
    ...gradeSemList.map((g) => ({ id: g.semesterId, label: g.semesterName })),
  ];
  for (const key of marksKeys) {
    if (!semesters.some((s) => s.id === key)) {
      semesters.push({ id: key, label: key.toUpperCase() });
    }
  }

  const rawAttendance: AttendanceCourse[] = Array.isArray(payload.attendance)
    ? payload.attendance
        .filter((a) => a && typeof a === "object")
        .map((a, idx) => ({
          slNo: asNum(a.slNo, idx + 1),
          key: asStr(a.key, `${asStr(a.code, "crs")}-${idx + 1}`),
          code: asStr(a.code),
          abbr: asStr(a.abbr, asStr(a.code, "CRS")),
          name: asStr(a.name, asStr(a.code, "Course")),
          faculty: asStr(a.faculty),
          facultyId: asStr(a.facultyId),
          held: asNum(a.held, 0),
          attended: asNum(a.attended, 0),
          percent: asNum(a.percent, 0),
          isLab: Boolean(a.isLab),
          unposted: asNum(a.unposted, 0),
          upcomingRemaining: asNum(a.upcomingRemaining, 0),
          history: Array.isArray(a.history) ? a.history : [],
        }))
    : [];

  const seenAtt = new Set<string>();
  const attendance: AttendanceCourse[] = [];
  for (const row of rawAttendance) {
    const id = `${row.code.toUpperCase()}|${row.name.toLowerCase()}`;
    if (seenAtt.has(id)) continue;
    seenAtt.add(id);
    attendance.push(row);
  }

  const splitVenueFromFaculty = (rawFac: string, rawBld: string, rawRm: string) => {
    let faculty = rawFac.trim();
    let building = rawBld.trim();
    let room = rawRm.trim();
    if (!room && faculty) {
      const m = faculty.match(/^(.+?)\s+-\s+(.+)$/);
      if (m) {
        const venuePart = m[2].trim();
        if (venuePart.includes(",")) {
          const parts = venuePart.split(",").map((s) => s.trim()).filter(Boolean);
          faculty = m[1].trim();
          building = building || parts[0] || "";
          room = parts.slice(1).join(", ");
        } else if (/^[A-Za-z]{1,4}[-.\s]?\d+[A-Za-z0-9-]*$/i.test(venuePart)) {
          faculty = m[1].trim();
          room = venuePart;
        }
      }
    }
    return { faculty, building, room };
  };

  const timetable: TimetableSlot[] = Array.isArray(payload.timetable)
    ? payload.timetable
        .filter((t) => t && typeof t === "object" && Boolean(t.day))
        .map((t) => {
          const parsedVenue = splitVenueFromFaculty(asStr(t.faculty), asStr(t.building), asStr(t.room));
          return {
            day: t.day,
            period: asNum(t.period, 1),
            abbr: asStr(t.abbr, asStr(t.courseCode, "CLS")),
            courseCode: asStr(t.courseCode),
            courseName: asStr(t.courseName, asStr(t.abbr, "Class")),
            faculty: parsedVenue.faculty,
            building: parsedVenue.building,
            room: parsedVenue.room,
            isLab: Boolean(t.isLab),
          };
        })
    : [];

  const syncedDate = payload.syncedAt ? new Date(payload.syncedAt) : new Date();
  const syncedLabel = Number.isNaN(syncedDate.getTime()) ? "just now" : syncedDate.toLocaleTimeString();

  return {
    id: "midsem",
    label: `Live Synced · ${mergedProfile.rollNo || "AUS"}`,
    description: `Synced from info.aec.edu.in/aus at ${syncedLabel}`,
    activeSemester: semesters[0]?.id ?? "sem_cur",
    semesters,
    profile: mergedProfile,
    periodTimings: ADITYA_PERIOD_TIMINGS,
    timetable,
    attendance,
    marksBySemester: marksMap,
    gradeSemesters: gradeSemList,
    examScheduleBlocked401: Boolean(payload.examScheduleBlocked401),
    exams: Array.isArray(payload.exams) ? payload.exams : [],
    hallTickets: Array.isArray(payload.hallTickets) ? payload.hallTickets : [],
    courses: Array.isArray(payload.courses) ? payload.courses : [],
    calendarRange: payload.calendarRange?.start ? payload.calendarRange : { start: "", end: "" },
    calendarEvents: Array.isArray(payload.calendarEvents) ? payload.calendarEvents : [],
    backlogs: Array.isArray(payload.backlogs) ? payload.backlogs : [],
    outings: Array.isArray(payload.outings) ? payload.outings : [],
    changes: [
      {
        id: `live-${asStr(payload.syncedAt, "now")}`,
        kind: "attendance",
        title: `Live sync complete (${attendance.length} courses)`,
        courseCode: mergedProfile.rollNo || "AUS",
        before: "Cached snapshot",
        after: `Synced ${syncedLabel}`,
        at: "Just now",
        urgent: false,
        seen: false,
      },
    ],
    flows: (Array.isArray(payload.syncLog) ? payload.syncLog : [])
      .filter((l) => l && typeof l === "object")
      .map((l, i) => ({
        id: `live-f-${i}`,
        endpoint: asStr(l.endpoint, "SYNC /aus"),
        source: asStr(l.endpoint).includes(".aspx/") ? "PageMethod" : "WebForms",
        statusCode: asNum(l.statusCode, 200),
        durationMs: asNum(l.durationMs, 0),
        at: Number.isNaN(syncedDate.getTime()) ? "00:00:00" : syncedDate.toTimeString().slice(0, 8),
        summary: asStr(l.summary),
      })),
  };
}

/**
 * Returns a human-readable reason the value is NOT a valid live payload, or null when valid.
 * Keeps the exact contract of isValidLivePayload: schema === 1, attendance[], syncedAt string.
 */
export function describeLivePayloadIssue(raw: unknown): string | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return "Top level must be a JSON object (not an array or primitive)";
  }
  const p = raw as Partial<LiveSyncPayload> & Record<string, unknown>;
  if (p.schema !== 1) {
    return p.schema === undefined
      ? 'Missing "schema": 1 — this does not look like an Aditya Mate sync export'
      : `Unsupported schema ${JSON.stringify(p.schema)} — expected 1`;
  }
  if (!Array.isArray(p.attendance)) {
    return 'Missing "attendance" array';
  }
  if (typeof p.syncedAt !== "string") {
    return 'Missing "syncedAt" ISO timestamp';
  }
  return null;
}

export function isValidLivePayload(raw: unknown): raw is LiveSyncPayload {
  return describeLivePayloadIssue(raw) === null;
}

/**
 * Decodes a File's bytes to text, honouring UTF-8 and UTF-16 byte-order marks
 * so .json files saved by Windows Notepad (UTF-16) still import.
 */
export async function decodeFileText(file: File): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (buf[0] === 0xff && buf[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(buf.subarray(2));
  }
  if (buf[0] === 0xfe && buf[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(buf.subarray(2));
  }
  if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return new TextDecoder("utf-8").decode(buf.subarray(3));
  }
  return new TextDecoder("utf-8").decode(buf);
}

export type { DayCode };
