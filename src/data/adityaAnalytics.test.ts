import { describe, expect, test } from "vitest";
import {
  attendanceGoalSplit,
  buildDayBlocks,
  projectAttendance,
  requiredSgpaForTargetCgpa,
} from "./adityaAnalytics";
import { ADITYA_PERIOD_TIMINGS } from "./adityaDemoData";
import { SemesterGradeSummary, TimetableSlot } from "./adityaTypes";

describe("attendanceGoalSplit", () => {
  test("computes exact must-attend and can-miss for a reachable goal", () => {
    const split = attendanceGoalSplit(75, 30, 40, 20);
    expect(split.mustAttend).toBe(15);
    expect(split.canMiss).toBe(5);
    expect(split.bestPercent).toBeCloseTo(83.33, 1);
  });

  test("returns null mustAttend when the goal is unreachable", () => {
    const split = attendanceGoalSplit(75, 10, 40, 0);
    expect(split.mustAttend).toBeNull();
    expect(split.canMiss).toBe(0);
    expect(split.bestPercent).toBeCloseTo(25, 5);
  });

  test("handles exact-boundary case with zero remaining classes", () => {
    const split = attendanceGoalSplit(75, 15, 20, 0);
    expect(split.mustAttend).toBe(0);
    expect(split.canMiss).toBe(0);
    expect(split.bestPercent).toBe(75);
  });

  test("handles a brand-new student with no classes yet", () => {
    const split = attendanceGoalSplit(75, 0, 0, 0);
    expect(split).toEqual({ mustAttend: 0, canMiss: 0, bestPercent: 100 });
  });
});

describe("projectAttendance", () => {
  const base = { attended: 74, held: 100, percent: 74 };

  test("uses the 75% default threshold", () => {
    const proj = projectAttendance(base, 0, 0, 0);
    expect(proj.percent).toBe(74);
    expect(proj.safe).toBe(false);
    expect(proj.deltaLabel).toBeNull();
  });

  test("respects a custom goal threshold", () => {
    expect(projectAttendance(base, 0, 0, 0, 70).safe).toBe(true);
    expect(projectAttendance(base, 0, 0, 0, 75).safe).toBe(false);
  });

  test("clamps OD pending to classes actually missed", () => {
    const proj = projectAttendance({ attended: 80, held: 100, percent: 80 }, 0, 0, 30);
    expect(proj.attended).toBe(100);
    expect(proj.total).toBe(100);
    expect(proj.percent).toBe(100);
    expect(proj.safe).toBe(true);
  });

  test("projects attend/skip mix with a signed delta label", () => {
    const proj = projectAttendance({ attended: 80, held: 100, percent: 80 }, 5, 10, 0);
    expect(proj.attended).toBe(85);
    expect(proj.total).toBe(115);
    expect(proj.percent).toBeCloseTo(73.91, 1);
    expect(proj.safe).toBe(false);
    expect(proj.deltaLabel).toBe("-6.1%");
  });
});

describe("buildDayBlocks", () => {
  const slot = (period: number, courseCode: string): TimetableSlot => ({
    day: "Mon",
    period,
    abbr: courseCode,
    courseCode,
    courseName: `Course ${courseCode}`,
    faculty: "F",
    building: "B",
    room: "R",
    isLab: false,
  });

  test("merges consecutive periods of the same course across the short break", () => {
    const blocks = buildDayBlocks("Mon", [slot(1, "C1"), slot(2, "C1"), slot(3, "C2")], ADITYA_PERIOD_TIMINGS);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toMatchObject({ courseCode: "C1", startPeriod: 1, endPeriod: 2 });
    expect(blocks[0].start).toBe("09:30 AM");
    expect(blocks[0].end).toBe("11:10 AM");
    expect(blocks[1]).toMatchObject({ courseCode: "C2", startPeriod: 3, endPeriod: 3 });
  });

  test("does not merge across the lunch gap or different courses", () => {
    const blocks = buildDayBlocks("Mon", [slot(2, "C1"), slot(3, "C1"), slot(4, "C1")], ADITYA_PERIOD_TIMINGS);
    // period 2 ends 11:10, period 3 starts 11:20 (gap) → separate blocks
    expect(blocks).toHaveLength(3);
    expect(blocks.map((b) => b.startPeriod)).toEqual([2, 3, 4]);
  });

  test("returns empty for a day with no slots", () => {
    expect(buildDayBlocks("Tue", [slot(1, "C1")], ADITYA_PERIOD_TIMINGS)).toEqual([]);
  });
});

describe("requiredSgpaForTargetCgpa", () => {
  const sem = (sgpa: number, creditsRegistered: number): SemesterGradeSummary => ({
    semesterId: `s${sgpa}`,
    semesterName: "Sem",
    sgpa,
    creditsEarned: creditsRegistered,
    creditsRegistered,
    passed: 5,
    failed: 0,
    courses: [],
  });

  test("computes required SGPA from weighted history", () => {
    const history = [sem(8, 20), sem(9, 20)]; // weighted 340 / 40 → 8.5
    const res = requiredSgpaForTargetCgpa(history, 9, 20);
    expect(res.currentCgpa).toBeCloseTo(8.5, 5);
    expect(res.requiredSgpa).toBe(10);
    expect(res.achievable).toBe(true);
  });

  test("flags targets that need more than a 10.0 SGPA", () => {
    const res = requiredSgpaForTargetCgpa([sem(8, 20), sem(9, 20)], 9.5, 20);
    expect(res.requiredSgpa).toBeCloseTo(11.5, 5);
    expect(res.achievable).toBe(false);
  });

  test("with no planned credits, reports current standing only", () => {
    const res = requiredSgpaForTargetCgpa([sem(8, 20)], 9, 0);
    expect(res.requiredSgpa).toBeNull();
    expect(res.achievable).toBe(false);
    expect(res.currentCgpa).toBe(8);
  });
});
