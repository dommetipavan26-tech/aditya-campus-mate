import { describe, expect, test } from "vitest";
import { AdityaPortalSnapshot, AttendanceCourse } from "./adityaTypes";
import {
  buildSnapshotFromLivePayload,
  isValidLivePayload,
  LiveSyncPayload,
} from "./liveSync";

function makePayload(overrides: Partial<LiveSyncPayload> = {}): LiveSyncPayload {
  return {
    schema: 1,
    syncedAt: "2026-12-10T10:00:00.000Z",
    portalUrl: "https://info.aec.edu.in/aus",
    profile: {},
    attendance: [],
    timetable: [],
    courses: [],
    gradeSemesters: [],
    marksBySemester: {},
    calendarRange: { start: "", end: "" },
    calendarEvents: [],
    examScheduleBlocked401: false,
    exams: [],
    hallTickets: [],
    backlogs: [],
    outings: [],
    syncLog: [],
    ...overrides,
  };
}

describe("isValidLivePayload", () => {
  test("accepts a minimal schema-1 payload without a profile block", () => {
    expect(
      isValidLivePayload({ schema: 1, syncedAt: "2026-12-10T10:00:00.000Z", attendance: [] })
    ).toBe(true);
  });

  test("rejects null, wrong schema, missing attendance and missing syncedAt", () => {
    expect(isValidLivePayload(null)).toBe(false);
    expect(isValidLivePayload({ schema: 2, syncedAt: "x", attendance: [] })).toBe(false);
    expect(isValidLivePayload({ schema: 1, syncedAt: "x" })).toBe(false);
    expect(isValidLivePayload({ schema: 1, attendance: [] })).toBe(false);
    expect(isValidLivePayload("schema 1")).toBe(false);
  });
});

describe("buildSnapshotFromLivePayload", () => {
  test("never crashes on a payload without profile and falls back to safe defaults", () => {
    const bare = { schema: 1, syncedAt: "2026-12-10T10:00:00.000Z", attendance: [] } as unknown as LiveSyncPayload;
    const snap = buildSnapshotFromLivePayload(bare);
    expect(snap.profile.name).toBe("Student");
    expect(snap.profile.rollNo).toBe("AUS");
    expect(snap.profile.cgpa).toBe(0);
    expect(snap.attendance).toEqual([]);
    expect(snap.periodTimings.length).toBe(7);
  });

  test("coerces null fields so screens never render null", () => {
    const payload = makePayload({
      profile: {
        name: null as unknown as string,
        rollNo: null as unknown as string,
        cgpa: null as unknown as number,
      },
      attendance: [
        {
          slNo: null,
          key: null,
          code: "CS101",
          abbr: null,
          name: null,
          faculty: null,
          held: null,
          attended: null,
          percent: null,
          history: null,
        } as unknown as AttendanceCourse,
      ],
      timetable: [
        null,
        {
          day: "Mon",
          period: null,
          abbr: null,
          courseCode: "CS101",
          courseName: null,
          faculty: null,
          building: null,
          room: null,
          isLab: false,
        },
      ] as unknown as LiveSyncPayload["timetable"],
    });

    const snap = buildSnapshotFromLivePayload(payload);
    expect(snap.profile.name).toBe("Student");
    expect(snap.profile.rollNo).toBe("AUS");
    expect(snap.profile.cgpa).toBe(0);
    expect(snap.profile.cgpa.toFixed(2)).toBe("0.00");
    expect(snap.attendance[0].percent.toFixed(1)).toBe("0.0");
    expect(snap.timetable).toHaveLength(1); // null slot dropped, valid slot kept
    expect(snap.timetable[0].courseName).toBe("Class");
  });

  test("never bleeds the demo fallback snapshot into a partial live payload", () => {
    const fallback = {
      profile: { name: "FALLBACK PERSON", rollNo: "FB-0001" },
      courses: [{ code: "FB1", name: "FALLBACK COURSE" }],
      attendance: [{ code: "FB1", name: "FALLBACK COURSE" }],
      gradeSemesters: [{ semesterId: "fb", semesterName: "Fallback Sem" }],
      hallTickets: [{ id: "fb-ht", programTitle: "Fallback Ticket" }],
      calendarEvents: [{ date: "2026-01-01", kind: "start", title: "Fallback Event" }],
      timetable: [{ day: "Mon", courseName: "FALLBACK CLASS" }],
    } as unknown as AdityaPortalSnapshot;

    const partial = makePayload({
      profile: { name: "REAL STUDENT", rollNo: "24A91A0599" },
      attendance: [
        {
          slNo: 1,
          key: "2501ai99",
          code: "2501AI99",
          abbr: "MLF",
          name: "Machine Learning Foundations",
          faculty: "PROF X",
          facultyId: "7099",
          held: 10,
          attended: 8,
          percent: 80,
          isLab: false,
          unposted: 0,
          upcomingRemaining: 20,
          history: [],
        },
      ],
    });

    const snap = buildSnapshotFromLivePayload(partial, fallback);
    const json = JSON.stringify(snap);
    expect(snap.profile.rollNo).toBe("24A91A0599");
    expect(snap.courses).toHaveLength(0);
    expect(snap.gradeSemesters).toHaveLength(0);
    expect(snap.hallTickets).toHaveLength(0);
    expect(snap.calendarEvents).toHaveLength(0);
    expect(json).not.toContain("FALLBACK PERSON");
    expect(json).not.toContain("FB-0001");
    expect(json).not.toContain("FALLBACK COURSE");
    expect(json).not.toContain("FALLBACK CLASS");
  });

  test("maps syncLog entries into inspector flow rows", () => {
    const snap = buildSnapshotFromLivePayload(
      makePayload({
        syncLog: [
          {
            endpoint: "POST /Academics/studentprofile.aspx/ShowStudentProfileNew",
            statusCode: 200,
            durationMs: 162,
            summary: "Extracted 8 attendance rows",
          },
        ],
      })
    );
    expect(snap.flows).toHaveLength(1);
    expect(snap.flows[0].source).toBe("PageMethod");
    expect(snap.flows[0].durationMs).toBe(162);
    expect(snap.changes).toHaveLength(1);
    expect(snap.changes[0].kind).toBe("attendance");
  });
});
