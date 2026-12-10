import { act, renderHook } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, test } from "vitest";
import { AppProvider, useApp } from "./appStore";
import { LiveSyncPayload } from "../data/liveSync";

/** A realistic schema-1 payload as exported by the Chrome extension popup. */
function makeExtensionExport(): LiveSyncPayload {
  return {
    schema: 1,
    syncedAt: "2026-12-10T10:30:00.000Z",
    portalUrl: "https://info.aec.edu.in/aus/StudentMaster.aspx",
    profile: { name: "TEST STUDENT", rollNo: "24A91A0401", cgpa: 8.4 },
    attendance: [
      {
        slNo: 1,
        key: "demo101",
        code: "DEMO101",
        abbr: "ALGO",
        name: "Algorithms & Logic",
        faculty: "Prof. A",
        facultyId: "1001",
        held: 30,
        attended: 27,
        percent: 90,
        isLab: false,
        unposted: 0,
        upcomingRemaining: 15,
        history: [],
      },
    ],
    timetable: [
      {
        day: "Mon",
        period: 1,
        abbr: "ALGO",
        courseCode: "DEMO101",
        courseName: "Algorithms & Logic",
        faculty: "Prof. A",
        building: "Academic Block A",
        room: "A-101",
        isLab: false,
      },
    ],
    courses: [],
    gradeSemesters: [],
    marksBySemester: {
      sem4: [
        {
          semesterId: "sem4",
          code: "DEMO101",
          abbr: "ALGO",
          name: "Algorithms & Logic",
          isLab: false,
          assessments: [
            { title: "IE-I", scored: 18, max: 20, weightage: 15, weightedScored: 13.5, status: "Posted" },
          ],
        },
      ],
    },
    calendarRange: { start: "2026-12-07", end: "2027-04-04" },
    calendarEvents: [],
    examScheduleBlocked401: false,
    exams: [],
    hallTickets: [],
    backlogs: [],
    outings: [],
    syncLog: [
      {
        endpoint: "POST /Academics/studentprofile.aspx/ShowStudentProfileNew",
        statusCode: 200,
        durationMs: 162,
        summary: "Extracted 1 attendance rows",
      },
    ],
  };
}

function utf16leWithBom(text: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(text.length * 2 + 2);
  bytes[0] = 0xff;
  bytes[1] = 0xfe;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    bytes[2 + i * 2] = code & 0xff;
    bytes[3 + i * 2] = code >> 8;
  }
  return bytes;
}

function makeJsonFile(data: unknown, name = "24a91a0401.adityamate.json"): File {
  return new File([JSON.stringify(data, null, 2)], name, { type: "application/json" });
}

function setup() {
  return renderHook(() => useApp(), {
    wrapper: ({ children }: { children: React.ReactNode }) => <AppProvider>{children}</AppProvider>,
  });
}

async function importFile(
  result: ReturnType<typeof setup>["result"],
  file: File
): Promise<boolean> {
  let ok = false;
  await act(async () => {
    ok = await result.current.importLiveSyncFile(file);
  });
  return ok;
}

describe("importLiveSyncFile (website .json reading)", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  test("reads a pretty-printed extension export and activates live snapshot", async () => {
    const { result } = setup();
    const ok = await importFile(result, makeJsonFile(makeExtensionExport()));
    expect(ok).toBe(true);
    expect(result.current.livePayload?.profile.rollNo).toBe("24A91A0401");
    expect(result.current.settings.snapshotId).toBe("live");
    expect(result.current.liveSource).toBe("file");
    // Screens read `snapshot` from context — verify imported data lands there:
    expect(result.current.snapshot.timetable).toHaveLength(1);
    expect(result.current.snapshot.timetable[0].room).toBe("A-101"); // TimetableScreen
    expect(result.current.snapshot.attendance[0].percent).toBe(90); // AttendanceScreen
    expect(result.current.snapshot.marksBySemester.sem4?.[0].assessments[0].scored).toBe(18); // MarksScreen
    expect(result.current.snapshot.flows[0].source).toBe("PageMethod"); // InspectorScreen
    expect(result.current.toasts.at(-1)?.title).toContain("Live Campus Connect data loaded");
  });

  test("reads a minified file with a UTF-8 BOM and surrounding whitespace", async () => {
    const { result } = setup();
    const minified = "\uFEFF  " + JSON.stringify(makeExtensionExport()) + "\r\n";
    const file = new File([minified], "min.json", { type: "application/json" });
    expect(await importFile(result, file)).toBe(true);
    expect(result.current.livePayload?.profile.rollNo).toBe("24A91A0401");
  });

  test("reads a UTF-16LE encoded .json (Windows Notepad export)", async () => {
    const { result } = setup();
    const file = new File([utf16leWithBom(JSON.stringify(makeExtensionExport()))], "u16.json", {
      type: "application/json",
    });
    expect(await importFile(result, file)).toBe(true);
    expect(result.current.livePayload?.profile.rollNo).toBe("24A91A0401");
  });

  test("rejects garbage with an explanatory toast instead of failing silently", async () => {
    const { result } = setup();
    const file = new File(["this is not json at all"], "junk.json");
    expect(await importFile(result, file)).toBe(false);
    expect(result.current.livePayload).toBeNull();
    expect(result.current.toasts.at(-1)?.detail).toBeTruthy();
  });

  test("rejects a JSON object that is not a live payload, naming the problem", async () => {
    const { result } = setup();
    expect(await importFile(result, makeJsonFile({ hello: "world" }))).toBe(false);
    const detail = result.current.toasts.at(-1)?.detail ?? "";
    expect(detail).toContain("schema");

    const { result: r2 } = setup();
    expect(await importFile(r2, makeJsonFile({ schema: 1, attendance: [] }))).toBe(false);
    expect(r2.current.toasts.at(-1)?.detail).toContain("syncedAt");
  });

  test("reads a raw Campus Connect {'d': table} dump as attendance rows", async () => {
    const { result } = setup();
    const raw = JSON.stringify({
      d: `<table>
        <tr><td>Sl.No</td><td>Course</td><td>Faculty</td><td>Held</td><td>Attend</td><td>%</td></tr>
        <tr><td>1</td><td>DEMO101-Algorithms &amp; Logic</td><td>1001-Prof. A</td><td>30</td><td>27</td><td>90.00</td></tr>
        <tr><td>2</td><td>DEMO102-Database Management Systems</td><td>1002-Prof. B</td><td>36</td><td>25</td><td>69.44</td></tr>
      </table>`,
    });
    const file = new File([raw], "ShowStudentProfileNew.json", { type: "application/json" });
    expect(await importFile(result, file)).toBe(true);
    const override = result.current.overrideAttendance;
    expect(override).not.toBeNull();
    const algo = override?.find((c) => c.code === "DEMO101");
    expect(algo?.attended).toBe(27);
    expect(algo?.percent).toBe(90);
    const dbms = override?.find((c) => c.code === "DEMO102");
    expect(dbms?.attended).toBe(25);
    expect(result.current.toasts.at(-1)?.title).toContain("Attendance file imported");
  });
});

describe("real-world failed-sync payload (portal HTTP 500)", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  test("imports successfully but must warn that it contains no student data", async () => {
    const { readFileSync } = await import("node:fs");
    const raw = JSON.parse(
      readFileSync("src/state/fixtures/portal-500-empty-sync.json", "utf8")
    );
    const { result } = setup();
    const file = new File([JSON.stringify(raw, null, 2)], "aditya-mate.adityamate (2).json", {
      type: "application/json",
    });

    // The file itself is valid schema-1 → import must succeed
    expect(await importFile(result, file)).toBe(true);
    expect(result.current.settings.snapshotId).toBe("live");
    expect(result.current.snapshot.attendance).toHaveLength(0);
    expect(result.current.snapshot.timetable).toHaveLength(0);

    // ...but the user must be TOLD the sync produced no data, with the failing endpoint
    const toast = result.current.toasts.at(-1);
    expect(toast?.tone).toBe("warning");
    expect(toast?.title).toContain("no student data");
    expect(toast?.detail).toContain("500");
    expect(toast?.detail).toContain("ShowStudentProfileNew");
  });
});

describe("partial sync (salvaged data + failed portal step)", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  test("loads the data that synced and warns about the failed profile step", async () => {
    const payload = makeExtensionExport();
    payload.syncLog = [
      {
        endpoint: "POST /Academics/studentprofile.aspx/ShowStudentProfileNew",
        statusCode: 500,
        durationMs: 1420,
        summary: "Extracted 0 attendance rows (after 3 attempts)",
      },
      {
        endpoint: "GET /Academics/StudentMarksReport.aspx?scrid=15 (profile salvage)",
        statusCode: 200,
        durationMs: 210,
        summary: "Backfilled 1 attendance rows & 4 profile fields",
      },
      {
        endpoint: "POST /Examinations/studentexamtimetable.aspx/ShowStudentData",
        statusCode: 401,
        durationMs: 40,
        summary: "Exam schedule unpublished (401 handled gracefully)",
        expected: true,
      },
    ];
    const { result } = setup();
    expect(await importFile(result, makeJsonFile(payload))).toBe(true);

    // Salvaged data must be fully readable by the screens:
    expect(result.current.snapshot.attendance).toHaveLength(1);
    expect(result.current.snapshot.attendance[0].percent).toBe(90);
    expect(result.current.snapshot.timetable).toHaveLength(1);
    expect(result.current.settings.snapshotId).toBe("live");

    const toast = result.current.toasts.at(-1);
    expect(toast?.tone).toBe("warning");
    expect(toast?.title).toContain("gaps");
    expect(toast?.detail).toContain("ShowStudentProfileNew");
    expect(toast?.detail).toContain("500");
    // The expected exam 401 must NOT be reported as a gap:
    expect(toast?.detail).not.toContain("ShowStudentData");
  });

  test("a healthy full sync whose only 4xx is the unpublished-exam 401 stays a success", async () => {
    const payload = makeExtensionExport();
    payload.syncLog = [
      {
        endpoint: "POST /Academics/studentprofile.aspx/ShowStudentProfileNew",
        statusCode: 200,
        durationMs: 162,
        summary: "Extracted 1 attendance rows & 0 grade semesters",
      },
      {
        endpoint: "POST /Examinations/studentexamtimetable.aspx/ShowStudentData",
        statusCode: 401,
        durationMs: 42,
        summary: "Exam schedule unpublished (401 handled gracefully)",
      },
    ];
    const { result } = setup();
    expect(await importFile(result, makeJsonFile(payload))).toBe(true);
    const toast = result.current.toasts.at(-1);
    expect(toast?.title).toContain("Live Campus Connect data loaded");
    expect(toast?.tone).toBe("success");
  });

  test("attendance missing while other data synced warns about attendance", async () => {
    const payload = makeExtensionExport();
    payload.attendance = [];
    const { result } = setup();
    expect(await importFile(result, makeJsonFile(payload))).toBe(true);
    expect(result.current.snapshot.timetable).toHaveLength(1); // other data still loads
    const toast = result.current.toasts.at(-1);
    expect(toast?.tone).toBe("warning");
    expect(toast?.title).toContain("gaps");
    expect(toast?.detail).toContain("attendance");
  });
});
