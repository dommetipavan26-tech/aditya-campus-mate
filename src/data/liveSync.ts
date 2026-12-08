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

export function buildSnapshotFromLivePayload(
  payload: LiveSyncPayload,
  fallback: AdityaPortalSnapshot
): AdityaPortalSnapshot {
  const mergedProfile: StudentProfileData = {
    ...fallback.profile,
    ...payload.profile,
  };

  const semesters =
    payload.gradeSemesters.length > 0
      ? [
          { id: "sem_cur", label: mergedProfile.semester || "Current Semester" },
          ...payload.gradeSemesters.map((g) => ({ id: g.semesterId, label: g.semesterName })),
        ]
      : fallback.semesters;

  return {
    id: "midsem",
    label: `Live Synced · ${mergedProfile.rollNo || "AUS"}`,
    description: `Synced from info.aec.edu.in/aus at ${new Date(payload.syncedAt).toLocaleTimeString()}`,
    activeSemester: semesters[0]?.id ?? "sem_cur",
    semesters,
    profile: mergedProfile,
    periodTimings: ADITYA_PERIOD_TIMINGS,
    timetable: payload.timetable.length > 0 ? payload.timetable : fallback.timetable,
    attendance: payload.attendance.length > 0 ? payload.attendance : fallback.attendance,
    marksBySemester:
      Object.keys(payload.marksBySemester).length > 0
        ? payload.marksBySemester
        : fallback.marksBySemester,
    gradeSemesters:
      payload.gradeSemesters.length > 0 ? payload.gradeSemesters : fallback.gradeSemesters,
    examScheduleBlocked401: payload.examScheduleBlocked401,
    exams: payload.exams,
    hallTickets: payload.hallTickets.length > 0 ? payload.hallTickets : fallback.hallTickets,
    courses: payload.courses.length > 0 ? payload.courses : fallback.courses,
    calendarRange: payload.calendarRange?.start ? payload.calendarRange : fallback.calendarRange,
    calendarEvents:
      payload.calendarEvents.length > 0 ? payload.calendarEvents : fallback.calendarEvents,
    backlogs: payload.backlogs,
    outings: payload.outings,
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
