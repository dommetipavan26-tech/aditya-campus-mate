import { AttendanceCourse, DayCode, PeriodTiming, SemesterGradeSummary, TimetableSlot } from "./adityaTypes";

export const ATTENDANCE_THRESHOLD = 75;

export interface AttendanceProjection {
  attended: number;
  total: number;
  percent: number;
  label: string;
  deltaLabel: string | null;
  safe: boolean;
}

export function projectAttendance(
  course: Pick<AttendanceCourse, "attended" | "held" | "percent">,
  attendExtra: number,
  skipExtra: number,
  odPending: number,
  threshold: number = ATTENDANCE_THRESHOLD
): AttendanceProjection {
  const safeOd = Math.min(odPending, Math.max(0, course.held - course.attended));
  const attended = course.attended + attendExtra + safeOd;
  const total = course.held + attendExtra + skipExtra;
  const percent = total > 0 ? (attended / total) * 100 : 100;
  const diff = percent - course.percent;
  const changed = attendExtra > 0 || skipExtra > 0 || safeOd > 0;
  const deltaLabel = changed
    ? `${diff >= 0 ? "+" : ""}${diff.toFixed(1)}%`
    : null;
  return {
    attended,
    total,
    percent,
    label: total > 0 ? percent.toFixed(1) : "100.0",
    deltaLabel,
    safe: percent >= threshold,
  };
}

export interface GoalSplit {
  mustAttend: number | null;
  canMiss: number;
  bestPercent: number;
}

/**
 * Matches vitap-mate's `attendanceGoalSplit`: given current `attended`/`held` and `remaining` classes,
 * computes exact minimum classes to attend and maximum classes that can still be missed to hit `goalPct`.
 */
export function attendanceGoalSplit(
  goalPct: number,
  attended: number,
  held: number,
  remaining: number
): GoalSplit {
  const finalTotal = held + remaining;
  const bestPercent = finalTotal > 0 ? ((attended + remaining) / finalTotal) * 100 : 100;
  if (finalTotal === 0) {
    return { mustAttend: 0, canMiss: 0, bestPercent: 100 };
  }
  const neededTotal = Math.ceil((goalPct / 100) * finalTotal - 1e-9);
  const mustAttendRaw = Math.max(0, neededTotal - attended);
  if (mustAttendRaw > remaining) {
    return { mustAttend: null, canMiss: 0, bestPercent };
  }
  return {
    mustAttend: mustAttendRaw,
    canMiss: Math.max(0, remaining - mustAttendRaw),
    bestPercent,
  };
}

export function requiredSgpaForTargetCgpa(
  history: SemesterGradeSummary[],
  targetCgpa: number,
  plannedCredits: number
): { requiredSgpa: number | null; achievable: boolean; currentCgpa: number; earnedCredits: number } {
  let weighted = 0;
  let totalCreds = 0;
  for (const s of history) {
    weighted += s.sgpa * s.creditsRegistered;
    totalCreds += s.creditsRegistered;
  }
  const currentCgpa = totalCreds > 0 ? weighted / totalCreds : 0;
  if (plannedCredits <= 0) {
    return { requiredSgpa: null, achievable: currentCgpa >= targetCgpa, currentCgpa, earnedCredits: totalCreds };
  }
  const needed = (targetCgpa * (totalCreds + plannedCredits) - weighted) / plannedCredits;
  return {
    requiredSgpa: Math.max(0, needed),
    achievable: needed <= 10,
    currentCgpa,
    earnedCredits: totalCreds,
  };
}

export interface MergedTimetableBlock {
  courseCode: string;
  abbr: string;
  courseName: string;
  faculty: string;
  building: string;
  room: string;
  startPeriod: number;
  endPeriod: number;
  start: string;
  end: string;
  startMin: number;
  endMin: number;
  isLab: boolean;
}

/** Merges consecutive periods of the same subject into clean Agenda blocks, just like `vtop-analytics`. */
export function buildDayBlocks(
  day: DayCode,
  slots: TimetableSlot[],
  timings: PeriodTiming[]
): MergedTimetableBlock[] {
  const daySlots = slots
    .filter((s) => s.day === day)
    .sort((a, b) => a.period - b.period);

  const timingMap = new Map(timings.map((t) => [t.period, t]));
  const blocks: MergedTimetableBlock[] = [];

  for (const slot of daySlots) {
    const t = timingMap.get(slot.period);
    if (!t) continue;
    const prev = blocks[blocks.length - 1];
    if (
      prev &&
      prev.courseCode === slot.courseCode &&
      prev.endPeriod + 1 === slot.period &&
      prev.endMin === t.startMin
    ) {
      prev.endPeriod = slot.period;
      prev.end = t.end;
      prev.endMin = t.endMin;
    } else {
      blocks.push({
        courseCode: slot.courseCode,
        abbr: slot.abbr,
        courseName: slot.courseName,
        faculty: slot.faculty,
        building: slot.building,
        room: slot.room,
        startPeriod: slot.period,
        endPeriod: slot.period,
        start: t.start,
        end: t.end,
        startMin: t.startMin,
        endMin: t.endMin,
        isLab: slot.isLab || slot.abbr.includes("LAB"),
      });
    }
  }
  return blocks;
}

/**
 * Live Campus Connect parser helpers for the Testing Sandbox:
 * accepts raw HTML/JSON pasted from `ShowStudentProfileNew` or `studenttimetableoption.aspx`.
 */
export function parseCampusConnectAttendanceFromHtml(rawInput: string): {
  parsedRows: { course: string; faculty: string; held: number; attended: number; percent: number }[];
  sourceFormat: string;
} {
  let html = rawInput.trim();
  let sourceFormat = "HTML Fragment";
  if (html.startsWith("{")) {
    try {
      const parsed = JSON.parse(html) as { d?: string };
      if (typeof parsed.d === "string") {
        html = parsed.d;
        sourceFormat = "ShowStudentProfileNew JSON";
      }
    } catch {
      // fall through as plain HTML
    }
  }
  const doc = new DOMParser().parseFromString(html, "text/html");
  const rows = Array.from(doc.querySelectorAll("tr"));
  const out: { course: string; faculty: string; held: number; attended: number; percent: number }[] = [];
  for (const tr of rows) {
    const cells = Array.from(tr.querySelectorAll("td")).map((td) => td.textContent?.trim() ?? "");
    if (cells.length >= 6 && /^\d+$/.test(cells[0])) {
      const held = parseInt(cells[3], 10) || 0;
      const attended = parseInt(cells[4], 10) || 0;
      const pct = parseFloat(cells[5]) || (held > 0 ? (attended / held) * 100 : 0);
      out.push({ course: cells[1], faculty: cells[2], held, attended, percent: pct });
    }
  }
  return { parsedRows: out, sourceFormat };
}
