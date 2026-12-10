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
  syncLog: { endpoint: string; statusCode: number; durationMs: number; summary: string }[];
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

export function buildSnapshotFromLivePayload(
  payload: LiveSyncPayload,
  _fallback?: AdityaPortalSnapshot
): AdityaPortalSnapshot {
  const mergedProfile: StudentProfileData = {
    ...EMPTY_LIVE_PROFILE,
    ...payload.profile,
  };

  const gradeSemList = Array.isArray(payload.gradeSemesters) ? payload.gradeSemesters : [];
  const marksMap = payload.marksBySemester && typeof payload.marksBySemester === "object"
    ? payload.marksBySemester
    : {};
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

  return {
    id: "midsem",
    label: `Live Synced · ${mergedProfile.rollNo || "AUS"}`,
    description: `Synced from info.aec.edu.in/aus at ${new Date(payload.syncedAt).toLocaleTimeString()}`,
    activeSemester: semesters[0]?.id ?? "sem_cur",
    semesters,
    profile: mergedProfile,
    periodTimings: ADITYA_PERIOD_TIMINGS,
    timetable: Array.isArray(payload.timetable) ? payload.timetable : [],
    attendance: Array.isArray(payload.attendance) ? payload.attendance : [],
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
        id: `live-${payload.syncedAt}`,
        kind: "attendance",
        title: `Live sync complete (${payload.attendance.length} courses)`,
        courseCode: mergedProfile.rollNo || "AUS",
        before: "Cached snapshot",
        after: `Synced ${new Date(payload.syncedAt).toLocaleTimeString()}`,
        at: "Just now",
        urgent: false,
        seen: false,
      },
    ],
    flows: payload.syncLog.map((l, i) => ({
      id: `live-f-${i}`,
      endpoint: l.endpoint,
      source: l.endpoint.includes(".aspx/") ? "PageMethod" : "WebForms",
      statusCode: l.statusCode,
      durationMs: l.durationMs,
      at: new Date(payload.syncedAt).toTimeString().slice(0, 8),
      summary: l.summary,
    })),
  };
}

export function isValidLivePayload(raw: unknown): raw is LiveSyncPayload {
  if (!raw || typeof raw !== "object") return false;
  const p = raw as Partial<LiveSyncPayload>;
  return p.schema === 1 && Array.isArray(p.attendance) && typeof p.syncedAt === "string";
}

export type { DayCode };
