import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Check, Clock, Coffee, Columns2, MapPin, Printer, User } from "lucide-react";
import { attendanceGoalSplit, buildDayBlocks, MergedTimetableBlock } from "../data/adityaAnalytics";
import { DayCode } from "../data/adityaTypes";
import { useApp } from "../state/appStore";
import {
  KindChip,
  ModalSheet,
  ScallopedBadge,
  SectionCard,
  StatusChip,
  TopBar,
} from "../components/DesignPrimitives";

const DAYS: DayCode[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const FULL_DAY: Record<DayCode, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
};

function shortBuilding(building: string): string {
  if (!building) return "";
  if (/ramanujan/i.test(building)) return "RB";
  if (/bill gates/i.test(building)) return "BG";
  if (/visvesvaraya/i.test(building)) return "VB";
  if (/cotton/i.test(building)) return "CB";
  if (/abdul\s*kalam|apj/i.test(building)) return "AKB";
  if (/newton/i.test(building)) return "NB";
  if (/tesla/i.test(building)) return "TB";
  return building
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function formatRoomWithBlock(building: string, room: string): { badge: string; sub: string } {
  const b = (building || "").trim();
  const r = (room || "").trim();
  const block = shortBuilding(b);
  if (!r && !b) return { badge: "—", sub: "" };
  if (!r) return { badge: block || b, sub: b };
  if (!block) return { badge: r, sub: "" };
  const normR = r.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const normB = block.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (normR.startsWith(normB)) {
    return { badge: r, sub: b };
  }
  return { badge: `${block}-${r}`, sub: b };
}

function formatCountdown(targetSec: number, ends: boolean): { value: string; suffix: string } {
  const diff = Math.max(0, targetSec);
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  const value = h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
  return { value, suffix: ends ? "until it ends" : "until it starts" };
}

function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDurationShort(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${h}h${rem}m` : `${h}h`;
}

function MicroAttendanceInline({
  att,
  goal,
}: {
  att: { attended: number; held: number; percent: number; upcomingRemaining: number; unposted: number };
  goal: number;
}) {
  if (att.held <= 0) {
    return (
      <span className="nums" style={{ fontSize: 11.5, color: "var(--muted-fg)", fontWeight: 600 }}>
        Not posted
      </span>
    );
  }
  const safe = att.percent >= goal;
  const leftTotal = att.upcomingRemaining + att.unposted;
  let advice = "";
  let toneColor = safe ? "var(--success)" : "var(--danger)";
  if (leftTotal > 0) {
    const split = attendanceGoalSplit(goal, att.attended, att.held, leftTotal);
    if (split.mustAttend === null) {
      advice = `below ${goal}%`;
      toneColor = "var(--danger)";
    } else if (!safe) {
      advice = `attend ${split.mustAttend}`;
      toneColor = "var(--danger)";
    } else if (split.canMiss === 0) {
      advice = "don't skip";
      toneColor = "var(--warning)";
    } else {
      advice = `skip ${split.canMiss}`;
      toneColor = "var(--success)";
    }
  } else if (safe) {
    const canSkip = Math.max(0, Math.floor((att.attended * 100) / goal - att.held));
    advice = canSkip === 0 ? "don't skip" : `skip ${canSkip}`;
    toneColor = canSkip === 0 ? "var(--warning)" : "var(--success)";
  } else {
    const mustAttend = Math.max(1, Math.ceil((goal * att.held - 100 * att.attended) / Math.max(1, 100 - goal)));
    advice = `attend ${mustAttend}`;
    toneColor = "var(--danger)";
  }

  const r = 5.5;
  const c = 2 * Math.PI * r;
  const ratio = Math.min(1, Math.max(0, att.percent / 100));
  return (
    <span
      className="nums"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        fontSize: 12,
        fontWeight: 700,
      }}
    >
      <svg width={15} height={15} viewBox="0 0 15 15" style={{ transform: "rotate(-90deg)", flexShrink: 0 }}>
        <circle cx={7.5} cy={7.5} r={r} fill="none" stroke="var(--surface-high)" strokeWidth={2.2} />
        <circle
          cx={7.5}
          cy={7.5}
          r={r}
          fill="none"
          stroke={toneColor}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - ratio)}
        />
      </svg>
      <span style={{ color: toneColor }}>{Math.round(att.percent)}%</span>
      <span style={{ color: "var(--muted-fg)", fontWeight: 600 }}>{advice}</span>
    </span>
  );
}

export function TimetableScreen() {
  const { settings, updateSettings, snapshot, pushScreen } = useApp();
  const goal = settings.tunables.attendanceGoal || 75;
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const todayIso = toLocalIsoDate(nowTick);
  const [selectedIso, setSelectedIso] = useState<string>(() => {
    const d = new Date();
    // If Sunday, default to upcoming Monday
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    return toLocalIsoDate(d);
  });
  const [selectedBlock, setSelectedBlock] = useState<MergedTimetableBlock | null>(null);
  const dateStripRef = useRef<HTMLDivElement>(null);
  const didInitialScrollRef = useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTick(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const nowSec = nowTick.getHours() * 3600 + nowTick.getMinutes() * 60 + nowTick.getSeconds();

  // Continuous Mon–Sat date strip: 8 weeks back -> 60 weeks ahead (~14 months, spanning next year)
  const continuousDates = useMemo(() => {
    const baseCounts: Record<DayCode, number> = {
      Mon: buildDayBlocks("Mon", snapshot.timetable, snapshot.periodTimings).length,
      Tue: buildDayBlocks("Tue", snapshot.timetable, snapshot.periodTimings).length,
      Wed: buildDayBlocks("Wed", snapshot.timetable, snapshot.periodTimings).length,
      Thu: buildDayBlocks("Thu", snapshot.timetable, snapshot.periodTimings).length,
      Fri: buildDayBlocks("Fri", snapshot.timetable, snapshot.periodTimings).length,
      Sat: buildDayBlocks("Sat", snapshot.timetable, snapshot.periodTimings).length,
    };

    const [ty, tm, td] = todayIso.split("-").map(Number);
    const todayDate = new Date(ty, (tm || 1) - 1, td || 1);
    const jsDay = todayDate.getDay();
    const mondayOffset = jsDay === 0 ? 1 : 1 - jsDay;
    const startMonday = new Date(todayDate);
    startMonday.setDate(todayDate.getDate() + mondayOffset - 8 * 7);

    const items: Array<{
      day: DayCode;
      iso: string;
      dateNum: number;
      monthShort: string;
      year: number;
      isMonthStart: boolean;
      fullDate: string;
      isToday: boolean;
      holidayEvent: (typeof snapshot.calendarEvents)[number] | null;
      examEvent: (typeof snapshot.calendarEvents)[number] | null;
      count: number;
    }> = [];

    let prevMonthKey = "";
    const totalWeeks = 68; // 8 past + current + 59 future weeks
    for (let w = 0; w < totalWeeks; w++) {
      for (let dIdx = 0; dIdx < 6; dIdx++) {
        const dt = new Date(startMonday);
        dt.setDate(startMonday.getDate() + w * 7 + dIdx);
        const day = DAYS[dIdx];
        const iso = toLocalIsoDate(dt);
        const monthKey = `${dt.getFullYear()}-${dt.getMonth()}`;
        const isMonthStart = monthKey !== prevMonthKey;
        prevMonthKey = monthKey;
        const matchingEvents = snapshot.calendarEvents.filter((ev) => {
          if (!ev.date) return false;
          const end = ev.endDate || ev.date;
          return iso >= ev.date && iso <= end;
        });
        const holidayEvent = matchingEvents.find((ev) => ev.kind === "holiday") ?? null;
        const examEvent = matchingEvents.find((ev) => ev.kind === "exam" || ev.kind === "lab_exam") ?? null;
        items.push({
          day,
          iso,
          dateNum: dt.getDate(),
          monthShort: dt.toLocaleDateString("en-IN", { month: "short" }),
          year: dt.getFullYear(),
          isMonthStart,
          fullDate: dt.toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          }),
          isToday: iso === todayIso,
          holidayEvent,
          examEvent,
          count: holidayEvent ? 0 : baseCounts[day],
        });
      }
    }
    return items;
  }, [todayIso, snapshot.timetable, snapshot.periodTimings, snapshot.calendarEvents]);

  const activeIdx = Math.max(
    0,
    continuousDates.findIndex((m) => m.iso === selectedIso)
  );
  const activeDayMeta = continuousDates[activeIdx] ?? continuousDates[0];
  const selectedDay = activeDayMeta.day;

  useEffect(() => {
    const strip = dateStripRef.current;
    if (!strip) return;
    const btn = strip.querySelector<HTMLElement>(`[data-iso="${activeDayMeta.iso}"]`);
    if (btn && typeof btn.scrollIntoView === "function") {
      btn.scrollIntoView({
        behavior: didInitialScrollRef.current ? "smooth" : "auto",
        inline: "center",
        block: "nearest",
      });
      didInitialScrollRef.current = true;
    }
  }, [activeDayMeta.iso, settings.timetableView]);

  const dayBlocks = useMemo(
    () => (activeDayMeta.holidayEvent ? [] : buildDayBlocks(selectedDay, snapshot.timetable, snapshot.periodTimings)),
    [activeDayMeta.holidayEvent, selectedDay, snapshot.timetable, snapshot.periodTimings]
  );

  const jumpToToday = () => {
    const d = new Date();
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    setSelectedIso(toLocalIsoDate(d));
  };

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const shiftSelectedDay = (delta: 1 | -1) => {
    const nextIdx = Math.min(continuousDates.length - 1, Math.max(0, activeIdx + delta));
    const nextMeta = continuousDates[nextIdx];
    if (nextMeta && nextMeta.iso !== selectedIso) {
      setSelectedIso(nextMeta.iso);
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate(6);
        } catch {
          // Ignore blocked vibration
        }
      }
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (settings.timetableView !== "agenda" || e.touches.length !== 1) return;
    swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (settings.timetableView !== "agenda" || !swipeStartRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - swipeStartRef.current.x;
    const dy = e.changedTouches[0].clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.abs(dx) >= 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      shiftSelectedDay(dx < 0 ? 1 : -1);
    }
  };

  const attMap = useMemo(
    () => new Map(snapshot.attendance.map((a) => [a.code, a])),
    [snapshot.attendance]
  );

  const nowMin = Math.floor(nowSec / 60);
  const isToday = activeDayMeta.isToday;

  const liveBlock = isToday
    ? dayBlocks.find((b) => nowMin >= b.startMin && nowMin < b.endMin) ?? null
    : null;
  const nextBlock = isToday
    ? dayBlocks.find((b) => nowMin < b.startMin) ?? null
    : dayBlocks[0] ?? null;
  const focusBlock = liveBlock ?? nextBlock ?? dayBlocks[0] ?? null;

  const remainingCount = isToday
    ? dayBlocks.filter((b) => nowMin < b.endMin).length
    : dayBlocks.length;

  const daySpanStart = dayBlocks[0]?.startMin ?? 9 * 60 + 30;
  const daySpanEnd = dayBlocks[dayBlocks.length - 1]?.endMin ?? 16 * 60 + 30;
  const daySpanTotal = Math.max(1, daySpanEnd - daySpanStart);

  const topDateLabel = nowTick.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  return (
    <>
      <TopBar
        title={topDateLabel}
        showBack={false}
        actions={
          <>
            <button
              className="icon-btn"
              style={{ borderRadius: 999 }}
              onClick={() =>
                updateSettings({
                  timetableView: settings.timetableView === "agenda" ? "weekly" : "agenda",
                })
              }
              title={
                settings.timetableView === "agenda" ? "Switch to weekly grid" : "Switch to day agenda"
              }
            >
              {settings.timetableView === "agenda" ? <Columns2 size={17} /> : <CalendarDays size={17} />}
            </button>
            <button
              className="icon-btn hide-on-mobile"
              style={{ borderRadius: 999 }}
              onClick={() => window.print()}
              title="Print / Export Timetable PDF"
            >
              <Printer size={17} />
            </button>
          </>
        }
      />

      <div className="screen-scroll" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
        {settings.timetableView === "agenda" ? (
          <>
            {/* Continuous Scrollable Multi-Month / Multi-Year Date Strip */}
            <div
              ref={dateStripRef}
              className="no-scrollbar"
              onTouchStart={(e) => e.stopPropagation()}
              onTouchEnd={(e) => e.stopPropagation()}
              style={{
                display: "flex",
                gap: 4,
                overflowX: "auto",
                scrollSnapType: "x proximity",
                WebkitOverflowScrolling: "touch",
                padding: "2px 0 4px",
              }}
            >
              {continuousDates.map((m) => {
                const selected = m.iso === activeDayMeta.iso;
                const dots = Math.min(5, m.count);
                const monthTag =
                  m.year !== nowTick.getFullYear()
                    ? `${m.monthShort} '${String(m.year).slice(-2)}`
                    : m.monthShort;
                return (
                  <button
                    key={m.iso}
                    type="button"
                    data-iso={m.iso}
                    onClick={() => setSelectedIso(m.iso)}
                    style={{
                      flex: "0 0 calc((100% - 20px) / 6)",
                      minWidth: 52,
                      scrollSnapAlign: "center",
                      padding: "8px 4px",
                      borderRadius: "calc(20px * var(--corner-scale))",
                      border:
                        m.isToday && !selected
                          ? "1.5px solid var(--primary)"
                          : "1.5px solid transparent",
                      background: selected ? "var(--primary)" : "transparent",
                      color: selected
                        ? "var(--on-primary)"
                        : m.isToday
                          ? "var(--primary)"
                          : m.count === 0
                            ? "var(--muted-fg)"
                            : "var(--fg)",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 2,
                      cursor: "pointer",
                      transition: "background var(--motion-duration) ease, color var(--motion-duration) ease",
                    }}
                  >
                    <span
                      style={{
                        fontSize: m.isMonthStart ? 10 : 11,
                        fontWeight: m.isMonthStart ? 800 : 600,
                        opacity: selected ? 0.92 : m.isMonthStart ? 0.95 : 0.78,
                        color: m.isMonthStart && !selected ? "var(--accent)" : undefined,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {m.isMonthStart ? monthTag : m.day}
                    </span>
                    <span className="nums" style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.15 }}>
                      {m.dateNum}
                    </span>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 2.5,
                        height: 6,
                        marginTop: 2,
                      }}
                    >
                      {Array.from({ length: dots }).map((_, idx) => (
                        <span
                          key={idx}
                          style={{
                            width: 4,
                            height: 4,
                            borderRadius: 999,
                            background: selected ? "var(--on-primary)" : "var(--muted-fg)",
                            opacity: selected ? 0.85 : 0.7,
                          }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Day Heading + Multi-Segment DayBar */}
            <div style={{ padding: "4px 2px 2px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em" }}>
                  {activeDayMeta.isToday ? "Today" : FULL_DAY[selectedDay]}
                </span>
                {!activeDayMeta.isToday && (
                  <button
                    type="button"
                    onClick={jumpToToday}
                    style={{
                      border: "none",
                      borderRadius: 999,
                      padding: "4px 10px",
                      background: "var(--accent-subtle)",
                      color: "var(--on-accent-subtle)",
                      fontSize: 11.5,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    Back to Today
                  </button>
                )}
              </div>
              <div className="nums" style={{ fontSize: 12.5, color: "var(--muted-fg)", marginTop: 1 }}>
                {activeDayMeta.fullDate}
                {dayBlocks.length > 0
                  ? `  ·  ${dayBlocks[0].start} – ${dayBlocks[dayBlocks.length - 1].end}`
                  : ""}
              </div>

              {/* Integrated Living Campus Pulse */}
              {(() => {
                const pulse = (() => {
                  if (activeDayMeta.holidayEvent) {
                    return { live: false, tone: "var(--success)", text: `Holiday · ${activeDayMeta.holidayEvent.title}` };
                  }
                  if (liveBlock) {
                    const rm = formatRoomWithBlock(liveBlock.building || "", liveBlock.room || "").badge;
                    const leftMin = Math.max(1, liveBlock.endMin - nowMin);
                    return { live: true, tone: "var(--accent)", text: `Live in ${rm} · ${liveBlock.abbr} · ${leftMin}m left` };
                  }
                  if (isToday && nextBlock && nowMin < nextBlock.startMin) {
                    const waitMin = Math.max(1, nextBlock.startMin - nowMin);
                    const waitTxt = waitMin < 60 ? `${waitMin}m` : `${Math.floor(waitMin / 60)}h ${waitMin % 60}m`;
                    const rm = formatRoomWithBlock(nextBlock.building || "", nextBlock.room || "").badge;
                    const greeting = nowMin < 12 * 60 ? "Good morning" : nowMin < 16 * 60 ? "Free gap" : "Up next";
                    return { live: false, tone: "var(--accent)", text: `${greeting} · ${nextBlock.abbr} (${rm}) in ${waitTxt}` };
                  }
                  if (isToday && dayBlocks.length > 0 && remainingCount === 0) {
                    const tmrIdx = (DAYS.indexOf(selectedDay) + 1) % DAYS.length;
                    const tmrCount = buildDayBlocks(DAYS[tmrIdx], snapshot.timetable, snapshot.periodTimings).length;
                    return { live: false, tone: "var(--success)", text: `All done for today · ${tmrCount} ${tmrCount === 1 ? "class" : "classes"} on ${DAYS[tmrIdx]}` };
                  }
                  return null;
                })();
                if (!pulse) return null;
                return (
                  <div
                    className="nums"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 7,
                      marginTop: 6,
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: pulse.live ? "var(--accent)" : "var(--fg)",
                    }}
                  >
                    <span
                      className={pulse.live ? "pulse-beacon" : undefined}
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 999,
                        background: pulse.tone,
                        flexShrink: 0,
                      }}
                    />
                    <span>{pulse.text}</span>
                  </div>
                );
              })()}

              {dayBlocks.length > 0 && (
                <div
                  style={{
                    position: "relative",
                    height: 12,
                    marginTop: 10,
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <div
                    style={{
                      width: "100%",
                      height: 2,
                      background: "var(--surface-high)",
                      borderRadius: 999,
                    }}
                  />
                  {dayBlocks.map((b) => {
                    const leftPct = ((b.startMin - daySpanStart) / daySpanTotal) * 100;
                    const widthPct = Math.max(4, ((b.endMin - b.startMin) / daySpanTotal) * 100);
                    const doneRatio = !isToday
                      ? 1
                      : nowMin >= b.endMin
                        ? 1
                        : nowMin <= b.startMin
                          ? 0
                          : (nowMin - b.startMin) / (b.endMin - b.startMin);
                    const color = b.isLab ? "var(--lab)" : "var(--accent)";
                    const subtle = b.isLab ? "var(--lab-subtle)" : "var(--accent-subtle)";
                    return (
                      <div
                        key={`${b.courseCode}-${b.startPeriod}`}
                        style={{
                          position: "absolute",
                          left: `${leftPct}%`,
                          width: `calc(${widthPct}% - 2px)`,
                          height: 6,
                          borderRadius: 999,
                          background: subtle,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.round(doneRatio * 100)}%`,
                            height: "100%",
                            background: color,
                            borderRadius: 999,
                          }}
                        />
                      </div>
                    );
                  })}
                  {isToday && nowMin >= daySpanStart && nowMin <= daySpanEnd && (
                    <span
                      style={{
                        position: "absolute",
                        left: `${((nowMin - daySpanStart) / daySpanTotal) * 100}%`,
                        width: 3,
                        height: 12,
                        borderRadius: 999,
                        background: "var(--fg)",
                        transform: "translateX(-50%)",
                      }}
                    />
                  )}
                </div>
              )}
            </div>

            {/* Featured Next / Now Focus Card — switches to Tomorrow's First Class once today is done */}
            {isToday && dayBlocks.length > 0 && remainingCount === 0 ? (
              (() => {
                const nextScheduledMeta =
                  continuousDates.slice(activeIdx + 1, activeIdx + 7).find((m) => m.count > 0) ??
                  continuousDates[activeIdx + 1];
                const nextDayBlocks = nextScheduledMeta
                  ? buildDayBlocks(nextScheduledMeta.day, snapshot.timetable, snapshot.periodTimings)
                  : [];
                const nextFirst = nextDayBlocks[0] ?? null;
                const nextCourseFallback = nextFirst
                  ? snapshot.courses.find((c) => c.code === nextFirst.courseCode)?.room || ""
                  : "";
                const nextFallbackParts = nextCourseFallback.includes(",")
                  ? nextCourseFallback.split(",").map((s) => s.trim())
                  : ["", nextCourseFallback];
                const nextRoomInfo = nextFirst
                  ? formatRoomWithBlock(
                      nextFirst.building || nextFallbackParts[0] || "",
                      nextFirst.room || nextFallbackParts.slice(1).join(", ") || ""
                    )
                  : null;

                return (
                  <div
                    className="vm-card"
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (nextScheduledMeta) setSelectedIso(nextScheduledMeta.iso);
                    }}
                    onKeyDown={(e) => {
                      if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        if (nextScheduledMeta) setSelectedIso(nextScheduledMeta.iso);
                      }
                    }}
                    style={{
                      background: "var(--card)",
                      color: "var(--fg)",
                      borderColor: "var(--border)",
                      padding: 18,
                      cursor: nextScheduledMeta ? "pointer" : "default",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                      <div>
                        <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.15, letterSpacing: "-0.02em" }}>
                          Done
                          <br />
                          for today
                        </div>
                      </div>
                      <ScallopedBadge
                        shape="cookie9"
                        size={68}
                        fill="var(--surface-high)"
                        color="var(--fg)"
                      >
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", lineHeight: 1.1 }}>
                          <span className="nums" style={{ fontSize: 18, fontWeight: 800 }}>
                            {dayBlocks.length}
                          </span>
                          <span style={{ fontSize: 9.5, fontWeight: 700, opacity: 0.72, marginTop: 1 }}>
                            {dayBlocks.length === 1 ? "class" : "classes"}
                          </span>
                        </div>
                      </ScallopedBadge>
                    </div>

                    {/* Tactile Day Completion Pill Strip: ✓ if attendance posted, ··· if not posted yet */}
                    {(() => {
                      const statuses = dayBlocks.map((blk) => {
                        const att = attMap.get(blk.courseCode);
                        const posted = Boolean(att && att.held > 0 && att.unposted === 0);
                        return { blk, posted };
                      });
                      const postedCount = statuses.filter((s) => s.posted).length;
                      const pendingCount = statuses.length - postedCount;
                      return (
                        <>
                          <div style={{ display: "flex", gap: 5, marginTop: 14 }}>
                            {statuses.map(({ blk, posted }) => (
                              <div
                                key={`${blk.courseCode}-${blk.startPeriod}`}
                                title={`${blk.courseName} (${blk.start}–${blk.end}) · ${posted ? "Attendance posted" : "Not posted yet"}`}
                                style={{
                                  flex: 1,
                                  height: 30,
                                  borderRadius: "calc(10px * var(--corner-scale))",
                                  background: posted ? "var(--success-subtle)" : "var(--surface-high)",
                                  color: posted ? "var(--on-success-subtle)" : "var(--muted-fg)",
                                  border: posted ? "none" : "1px dashed var(--border)",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  fontWeight: 800,
                                  fontSize: 13,
                                  letterSpacing: "0.08em",
                                }}
                              >
                                {posted ? <Check size={14} strokeWidth={2.8} /> : "···"}
                              </div>
                            ))}
                          </div>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
                            {postedCount > 0 && (
                              <span
                                className="status-chip nums"
                                style={{
                                  background: "var(--success-subtle)",
                                  color: "var(--on-success-subtle)",
                                }}
                              >
                                {postedCount} posted
                              </span>
                            )}
                            {pendingCount > 0 && (
                              <span
                                className="status-chip nums"
                                style={{
                                  background: "var(--surface-high)",
                                  color: "var(--muted-fg)",
                                }}
                              >
                                {pendingCount} not posted yet
                              </span>
                            )}
                          </div>
                        </>
                      );
                    })()}

                    {nextFirst && nextScheduledMeta && (
                      <div
                        style={{
                          marginTop: 14,
                          paddingTop: 12,
                          borderTop: "1px dashed var(--border)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div className="nums" style={{ fontSize: 11, color: "var(--muted-fg)", fontWeight: 700 }}>
                            Up next · {nextScheduledMeta.day} {nextScheduledMeta.dateNum} · {nextFirst.start}
                          </div>
                          <div
                            style={{
                              fontSize: 13.5,
                              fontWeight: 700,
                              marginTop: 2,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {nextFirst.courseName}
                            {nextRoomInfo ? ` · ${nextRoomInfo.badge}` : ""}
                          </div>
                        </div>
                        <span
                          style={{
                            fontSize: 11.5,
                            fontWeight: 800,
                            color: "var(--accent)",
                            flexShrink: 0,
                          }}
                        >
                          View {nextScheduledMeta.day} →
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : focusBlock && (
              <div
                className="vm-card"
                role="button"
                tabIndex={0}
                onClick={() => setSelectedBlock(focusBlock)}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    setSelectedBlock(focusBlock);
                  }
                }}
                style={{
                  background: liveBlock
                    ? "var(--accent)"
                    : isToday
                      ? "var(--accent-subtle)"
                      : "var(--card)",
                  color: liveBlock
                    ? "var(--on-primary)"
                    : isToday
                      ? "var(--on-accent-subtle)"
                      : "var(--fg)",
                  borderColor: "transparent",
                  padding: 20,
                  cursor: "pointer",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                  <span
                    className="status-chip"
                    style={{
                      background: liveBlock ? "var(--bg)" : isToday ? "var(--accent)" : "var(--accent-subtle)",
                      color: liveBlock ? "var(--accent)" : isToday ? "var(--on-primary)" : "var(--on-accent-subtle)",
                      fontWeight: 800,
                    }}
                  >
                    {liveBlock
                      ? "Now"
                      : !isToday
                        ? `First class · ${selectedDay}`
                        : nowMin < focusBlock.startMin
                          ? "Next"
                          : "First class"}
                  </span>
                  {focusBlock.isLab && <KindChip isLab />}
                </div>

                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 14 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.2 }}>
                      {focusBlock.courseName}
                    </div>
                    <div className="nums" style={{ fontSize: 13, opacity: 0.84, marginTop: 5 }}>
                      {focusBlock.start} – {focusBlock.end} · {focusBlock.endMin - focusBlock.startMin} min
                    </div>
                    {focusBlock.faculty && (
                      <div style={{ fontSize: 12.5, opacity: 0.78, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {focusBlock.faculty}
                      </div>
                    )}

                    {attMap.get(focusBlock.courseCode) && (
                      <div style={{ marginTop: 10, display: "inline-flex" }}>
                        {(() => {
                          const att = attMap.get(focusBlock.courseCode)!;
                          const safe = att.held === 0 || att.percent >= goal;
                          return (
                            <span
                              className="status-chip nums"
                              style={{
                                background: "var(--bg)",
                                color: safe ? "var(--success)" : "var(--danger)",
                                border: "1px solid var(--border)",
                              }}
                            >
                              <span
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: 999,
                                  background: safe ? "var(--success)" : "var(--danger)",
                                }}
                              />
                              {Math.round(att.percent)}%
                            </span>
                          );
                        })()}
                      </div>
                    )}
                  </div>

                  {/* Right Scalloped Cookie9 RoomTile */}
                  {(() => {
                    const courseFallback = snapshot.courses.find((c) => c.code === focusBlock.courseCode)?.room || "";
                    const fallbackParts = courseFallback.includes(",")
                      ? courseFallback.split(",").map((s) => s.trim())
                      : ["", courseFallback];
                    const bld = focusBlock.building || fallbackParts[0] || "";
                    const rm = focusBlock.room || fallbackParts.slice(1).join(", ") || "";
                    const roomInfo = formatRoomWithBlock(bld, rm);
                    const fontSize = roomInfo.badge.length > 7 ? 13 : roomInfo.badge.length > 5 ? 15 : 17;
                    return (
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
                        <ScallopedBadge
                          shape="cookie9"
                          size={82}
                          fill={liveBlock ? "var(--bg)" : isToday ? "var(--bg)" : "var(--surface-high)"}
                          color={liveBlock ? "var(--accent)" : "var(--fg)"}
                        >
                          <span
                            className="nums"
                            style={{
                              fontSize,
                              fontWeight: 800,
                              letterSpacing: "-0.02em",
                              textAlign: "center",
                              lineHeight: 1.1,
                              padding: "0 6px",
                              wordBreak: "break-word",
                            }}
                          >
                            {roomInfo.badge}
                          </span>
                        </ScallopedBadge>
                      </div>
                    );
                  })()}
                </div>

                {isToday && (
                  <div style={{ marginTop: 14, display: "flex", alignItems: "baseline", gap: 8 }}>
                    {(() => {
                      const targetSec = liveBlock
                        ? liveBlock.endMin * 60 - nowSec
                        : nowSec < focusBlock.startMin * 60
                          ? focusBlock.startMin * 60 - nowSec
                          : null;
                      if (targetSec === null) {
                        return (
                          <span style={{ fontSize: 13, fontWeight: 700, opacity: 0.85 }}>
                            All scheduled classes finished for today
                          </span>
                        );
                      }
                      const cd = formatCountdown(targetSec, Boolean(liveBlock));
                      return (
                        <>
                          <span className="nums" style={{ fontSize: 32, fontWeight: 800, lineHeight: 1, letterSpacing: "-0.03em" }}>
                            {cd.value}
                          </span>
                          <span style={{ fontSize: 13.5, fontWeight: 600, opacity: 0.88 }}>
                            {cd.suffix}
                          </span>
                        </>
                      );
                    })()}
                  </div>
                )}

                {liveBlock && (() => {
                  const livePct = Math.min(
                    100,
                    Math.max(
                      4,
                      ((nowSec - liveBlock.startMin * 60) /
                        Math.max(60, (liveBlock.endMin - liveBlock.startMin) * 60)) *
                        100
                    )
                  );
                  const upNextRoom = nextBlock
                    ? formatRoomWithBlock(nextBlock.building || "", nextBlock.room || "").badge
                    : "";
                  return (
                    <>
                      {/* Material 3 Expressive Wavy Live Progress Bar */}
                      <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 4 }}>
                        <div style={{ position: "relative", flex: 1, height: 14, display: "flex", alignItems: "center" }}>
                          {/* Flat remaining track */}
                          <div
                            style={{
                              position: "absolute",
                              left: `${livePct}%`,
                              right: 0,
                              height: 3,
                              borderRadius: 999,
                              background: "color-mix(in srgb, var(--on-primary) 28%, transparent)",
                            }}
                          />
                          {/* Animated flowing wavy SVG clipped to livePct */}
                          <div
                            style={{
                              position: "absolute",
                              left: 0,
                              top: 0,
                              bottom: 0,
                              width: `${livePct}%`,
                              overflow: "hidden",
                            }}
                          >
                            <svg
                              width="408"
                              height="14"
                              viewBox="0 0 408 14"
                              preserveAspectRatio="none"
                              className="wavy-progress-svg"
                            >
                              <path
                                d="M0 7 Q 6 1.5, 12 7 T 24 7 T 36 7 T 48 7 T 60 7 T 72 7 T 84 7 T 96 7 T 108 7 T 120 7 T 132 7 T 144 7 T 156 7 T 168 7 T 180 7 T 192 7 T 204 7 T 216 7 T 228 7 T 240 7 T 252 7 T 264 7 T 276 7 T 288 7 T 300 7 T 312 7 T 324 7 T 336 7 T 348 7 T 360 7 T 372 7 T 384 7 T 396 7 T 408 7"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.8"
                                strokeLinecap="round"
                              />
                            </svg>
                          </div>
                          {/* Live playhead pill right where the wave advances */}
                          <span
                            aria-hidden="true"
                            style={{
                              position: "absolute",
                              left: `${livePct}%`,
                              width: 5,
                              height: 11,
                              borderRadius: 999,
                              background: "currentColor",
                              transform: "translateX(-50%)",
                              boxShadow: "0 0 8px color-mix(in srgb, currentColor 45%, transparent)",
                              transition: "left 800ms linear",
                            }}
                          />
                        </div>
                        <span
                          style={{
                            width: 4,
                            height: 4,
                            borderRadius: 999,
                            background: "currentColor",
                            opacity: 0.75,
                            flexShrink: 0,
                          }}
                        />
                      </div>

                      {/* Nested "Up next" Mini-Card inside Live Hero */}
                      {nextBlock && (
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedBlock(nextBlock);
                          }}
                          style={{
                            marginTop: 12,
                            padding: "10px 12px",
                            borderRadius: "calc(14px * var(--corner-scale))",
                            background: "color-mix(in srgb, var(--on-primary) 12%, transparent)",
                            display: "flex",
                            flexDirection: "column",
                            gap: 2,
                          }}
                        >
                          <span style={{ fontSize: 11, fontWeight: 700, opacity: 0.78 }}>Up next</span>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "baseline",
                              justifyContent: "space-between",
                              gap: 8,
                            }}
                          >
                            <span
                              style={{
                                fontSize: 13.5,
                                fontWeight: 800,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {nextBlock.courseName}
                            </span>
                            <span className="nums" style={{ fontSize: 12, fontWeight: 700, flexShrink: 0, opacity: 0.9 }}>
                              in {formatDurationShort(Math.max(1, nextBlock.startMin - nowMin))}
                            </span>
                          </div>
                          <span className="nums" style={{ fontSize: 11.5, opacity: 0.78 }}>
                            {nextBlock.start}
                            {upNextRoom ? ` · ${upNextRoom}` : ""}
                          </span>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            )}

            {/* Vertical Timeline Classes List (ClassItem.kt) */}
            {activeDayMeta.holidayEvent ? (
              <SectionCard
                title={`Holiday · ${activeDayMeta.holidayEvent.title}`}
                subtitle="Marked as a holiday in your Academic Calendar — enjoy your day off!"
              />
            ) : dayBlocks.length === 0 ? (
              snapshot.timetable.length === 0 ? (
                <SectionCard
                  title="Timetable not in this sync yet"
                  subtitle="Your attendance & profile are loaded, but Campus Connect returned 0 weekly slots. Re-sync with the v1.3.4 extension or view your enrolled subjects in Attendance."
                  right={
                    <button className="vm-btn tonal" onClick={() => pushScreen("attendance")}>
                      Attendance
                    </button>
                  }
                />
              ) : (
                <SectionCard
                  title="No classes scheduled"
                  subtitle="Free day / self-study in your Campus Connect timetable"
                />
              )
            ) : (
              <div>
                <div className="list-group-header" style={{ paddingLeft: 2, paddingRight: 2 }}>
                  <span style={{ color: "var(--fg)", fontSize: 14 }}>Classes</span>
                  <span className="nums" style={{ fontSize: 12, color: "var(--muted-fg)", fontWeight: 600 }}>
                    {remainingCount} of {dayBlocks.length} left
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column" }}>
                  {dayBlocks.map((b, idx) => {
                    const prev = idx > 0 ? dayBlocks[idx - 1] : null;
                    const next = idx < dayBlocks.length - 1 ? dayBlocks[idx + 1] : null;
                    const gapMin = prev ? b.startMin - prev.endMin : 0;
                    const nextGapMin = next ? next.startMin - b.endMin : 999;
                    const connectedTop = prev !== null && gapMin < 20;
                    const connectedBottom = next !== null && nextGapMin < 20;
                    const isLunchGap = prev !== null && gapMin >= 35 && prev.endMin >= 11 * 60 + 30 && b.startMin <= 14 * 60 + 30;
                    const att = attMap.get(b.courseCode);
                    const done = isToday && nowMin >= b.endMin;
                    const live = isToday && nowMin >= b.startMin && nowMin < b.endMin;
                    const first = idx === 0;
                    const last = idx === dayBlocks.length - 1;
                    const toneColor = b.isLab ? "var(--lab)" : "var(--accent)";
                    const toneSubtle = b.isLab ? "var(--lab-subtle)" : "var(--accent-subtle)";
                    const toneOnSubtle = b.isLab ? "var(--on-lab-subtle)" : "var(--on-accent-subtle)";
                    const outerR = "calc(20px * var(--corner-scale))";
                    const innerR = "calc(6px * var(--corner-scale))";
                    const cardRadius = `${connectedTop ? innerR : outerR} ${connectedTop ? innerR : outerR} ${connectedBottom ? innerR : outerR} ${connectedBottom ? innerR : outerR}`;

                    return (
                      <div key={`${b.courseCode}-${b.startPeriod}`}>
                        {gapMin >= 20 && (
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              padding: "6px 0 8px",
                            }}
                          >
                            <div style={{ width: 64, flexShrink: 0 }} />
                            <div
                              style={{
                                width: 18,
                                flexShrink: 0,
                                display: "flex",
                                justifyContent: "center",
                                color: "var(--muted-fg)",
                              }}
                            >
                              <Coffee size={13} />
                            </div>
                            <div
                              className="nums"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                color: "var(--muted-fg)",
                                fontSize: 12,
                                fontWeight: 600,
                              }}
                            >
                              <span style={{ color: "var(--fg)", fontWeight: 700 }}>
                                {isLunchGap ? `Lunch until ${b.start}` : `Free until ${b.start}`}
                              </span>
                              <span>·</span>
                              <span>{formatDurationShort(gapMin)}</span>
                            </div>
                          </div>
                        )}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "stretch",
                          gap: 8,
                          paddingBottom: last ? 0 : connectedBottom ? 3 : 8,
                        }}
                      >
                        {/* Left Time + Live Countdown / Duration Column */}
                        <div style={{ width: 64, flexShrink: 0, paddingTop: 14, textAlign: "left" }}>
                          <div className="nums" style={{ fontSize: 12.5, fontWeight: 700, color: done ? "var(--muted-fg)" : "var(--fg)" }}>
                            {b.start}
                          </div>
                          <div className="nums" style={{ fontSize: 11, color: "var(--muted-fg)", marginTop: 1 }}>
                            {b.end}
                          </div>
                          <div
                            className="nums"
                            style={{
                              fontSize: 10.5,
                              color: live ? "var(--fg)" : "var(--muted-fg)",
                              fontWeight: live ? 800 : 600,
                              opacity: live ? 0.95 : 0.75,
                              marginTop: 3,
                            }}
                          >
                            {live
                              ? `${Math.max(1, b.endMin - nowMin)}m left`
                              : isToday && nextBlock && b.courseCode === nextBlock.courseCode && b.startPeriod === nextBlock.startPeriod && nowMin < b.startMin
                                ? `in ${formatDurationShort(Math.max(1, b.startMin - nowMin))}`
                                : formatDurationShort(b.endMin - b.startMin)}
                          </div>
                        </div>

                        {/* Center Timeline Rail & Node */}
                        <div
                          style={{
                            width: 18,
                            flexShrink: 0,
                            position: "relative",
                            display: "flex",
                            justifyContent: "center",
                          }}
                        >
                          {!first && (
                            <div
                              style={{
                                position: "absolute",
                                top: 0,
                                height: 22,
                                width: 2,
                                background: done || live ? "var(--accent)" : "var(--border)",
                              }}
                            />
                          )}
                          {!last && (
                            <div
                              style={{
                                position: "absolute",
                                top: 22,
                                bottom: 0,
                                width: 2,
                                background: done ? "var(--accent)" : "var(--border)",
                              }}
                            />
                          )}
                          <div
                            style={{
                              position: "relative",
                              zIndex: 1,
                              marginTop: 15,
                              width: 16,
                              height: 16,
                              borderRadius: 999,
                              background: done
                                ? "var(--accent)"
                                : live
                                  ? "var(--accent)"
                                  : "var(--bg)",
                              border: `2px solid ${done || live ? "var(--accent)" : "var(--muted-fg)"}`,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: "var(--bg)",
                            }}
                          >
                            {done ? (
                              <Check size={10} strokeWidth={3} />
                            ) : live ? (
                              <span
                                style={{
                                  width: 6,
                                  height: 6,
                                  borderRadius: 999,
                                  background: "var(--bg)",
                                }}
                              />
                            ) : null}
                          </div>
                        </div>

                        {/* Right Segmented Class Card */}
                        <div
                          className="vm-card"
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedBlock(b)}
                          onKeyDown={(e) => {
                            if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                              e.preventDefault();
                              setSelectedBlock(b);
                            }
                          }}
                          style={{
                            flex: 1,
                            minWidth: 0,
                            padding: "12px 14px",
                            borderRadius: cardRadius,
                            background: "var(--card)",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 10,
                            position: "relative",
                            overflow: "hidden",
                          }}
                        >
                          {/* Full-Card Background Progress Fill Sweep while class is LIVE */}
                          {live && (
                            <div
                              aria-hidden="true"
                              style={{
                                position: "absolute",
                                left: 0,
                                top: 0,
                                bottom: 0,
                                width: `${Math.min(
                                  100,
                                  Math.max(
                                    4,
                                    ((nowSec - b.startMin * 60) /
                                      Math.max(60, (b.endMin - b.startMin) * 60)) *
                                      100
                                  )
                                )}%`,
                                background: "color-mix(in srgb, var(--accent) 18%, transparent)",
                                transition: "width 800ms ease",
                                pointerEvents: "none",
                              }}
                            />
                          )}
                          <div style={{ flex: 1, minWidth: 0, position: "relative", zIndex: 1 }}>
                            <div
                              style={{
                                fontWeight: 700,
                                fontSize: 14.5,
                                lineHeight: 1.25,
                                color: done ? "var(--muted-fg)" : "var(--fg)",
                              }}
                            >
                              {b.courseName}
                            </div>
                            <div className="nums" style={{ fontSize: 11.5, color: "var(--muted-fg)", marginTop: 2 }}>
                              {b.courseCode}
                              {b.isLab ? " · Lab" : ""}
                            </div>
                            {att && (
                              <div style={{ marginTop: 7 }}>
                                <MicroAttendanceInline att={att} goal={goal} />
                              </div>
                            )}
                          </div>

                          {/* Right RoomBadge */}
                          {(() => {
                            const courseFallback = snapshot.courses.find((c) => c.code === b.courseCode)?.room || "";
                            const fallbackParts = courseFallback.includes(",")
                              ? courseFallback.split(",").map((s) => s.trim())
                              : ["", courseFallback];
                            const bld = b.building || fallbackParts[0] || "";
                            const rm = b.room || fallbackParts.slice(1).join(", ") || "";
                            const roomInfo = formatRoomWithBlock(bld, rm);
                            const blockShort = shortBuilding(bld);
                            return (
                              <div
                                style={{
                                  width: 62,
                                  minHeight: 58,
                                  flexShrink: 0,
                                  borderRadius: "calc(16px * var(--corner-scale))",
                                  background: live
                                    ? toneColor
                                    : done
                                      ? "var(--surface-high)"
                                      : toneSubtle,
                                  color: live
                                    ? "var(--bg)"
                                    : done
                                      ? "var(--muted-fg)"
                                      : toneOnSubtle,
                                  display: "flex",
                                  flexDirection: "column",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  padding: "4px 4px",
                                  textAlign: "center",
                                }}
                              >
                                <span
                                  className="nums"
                                  style={{
                                    fontSize: roomInfo.badge.length > 7 ? 10.5 : 12,
                                    fontWeight: 800,
                                    lineHeight: 1.15,
                                    wordBreak: "break-word",
                                  }}
                                >
                                  {roomInfo.badge}
                                </span>
                                {blockShort && !roomInfo.badge.toUpperCase().startsWith(blockShort) && (
                                  <span style={{ fontSize: 10, fontWeight: 700, opacity: 0.85, marginTop: 1 }}>
                                    {blockShort}
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : (
          <SectionCard
            title="Weekly Grid (AUS Campus Connect)"
            subtitle="7 periods · 09:30 AM to 04:30 PM"
          >
            <div className="weekly-grid-wrap">
              <table className="weekly-grid">
                <thead>
                  <tr>
                    <th>Day</th>
                    {snapshot.periodTimings.map((p) => (
                      <th key={p.period}>
                        <div>P{p.period}</div>
                        <div style={{ fontSize: 10, fontWeight: 500, opacity: 0.75 }}>
                          {p.start.replace(" AM", "").replace(" PM", "")}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {DAYS.map((day) => (
                    <tr key={day}>
                      <th>{day}</th>
                      {snapshot.periodTimings.map((p) => {
                        const slot = snapshot.timetable.find(
                          (s) => s.day === day && s.period === p.period
                        );
                        return (
                          <td
                            key={p.period}
                            onClick={() => {
                              if (slot) {
                                setSelectedBlock({
                                  ...slot,
                                  startPeriod: p.period,
                                  endPeriod: p.period,
                                  start: p.start,
                                  end: p.end,
                                  startMin: p.startMin,
                                  endMin: p.endMin,
                                });
                              }
                            }}
                            style={{
                              background: slot
                                ? slot.isLab
                                  ? "var(--lab-subtle)"
                                  : "var(--accent-subtle)"
                                : "var(--surface)",
                              color: slot
                                ? slot.isLab
                                  ? "var(--on-lab-subtle)"
                                  : "var(--on-accent-subtle)"
                                : "var(--muted-fg)",
                              fontWeight: slot ? 700 : 400,
                              cursor: slot ? "pointer" : "default",
                            }}
                          >
                            {slot ? (
                              <>
                                <div>{slot.abbr}</div>
                                <div style={{ fontSize: 9.5, opacity: 0.8 }}>{slot.room}</div>
                              </>
                            ) : (
                              "–"
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        )}
      </div>

      {selectedBlock && (
        <ModalSheet title={selectedBlock.courseName} onClose={() => setSelectedBlock(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13.5 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <StatusChip label={selectedBlock.courseCode} tone="accent" />
              <StatusChip label={`Period ${selectedBlock.startPeriod}–${selectedBlock.endPeriod}`} />
              <KindChip isLab={selectedBlock.isLab} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Clock size={16} />
              <span>{selectedBlock.start} – {selectedBlock.end}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <MapPin size={16} />
              <span>
                {[selectedBlock.building, selectedBlock.room].filter(Boolean).join(", ") || "Campus Classroom"}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <User size={16} />
              <span>{selectedBlock.faculty}</span>
            </div>
            {(() => {
              const att = attMap.get(selectedBlock.courseCode);
              if (!att || att.held <= 0) return null;
              const safe = att.percent >= goal;
              const leftTotal = att.upcomingRemaining + att.unposted;
              const split = attendanceGoalSplit(goal, att.attended, att.held, leftTotal);
              const adviceLabel =
                split.mustAttend === null
                  ? `Below ${goal}% goal`
                  : split.mustAttend > 0
                    ? `Attend next ${split.mustAttend}`
                    : split.canMiss === 0
                      ? "Don't skip today"
                      : `Can skip ${split.canMiss} ${split.canMiss === 1 ? "class" : "classes"}`;
              const adviceTone =
                split.mustAttend === null
                  ? "danger"
                  : split.mustAttend > 0
                    ? "warning"
                    : split.canMiss === 0
                      ? "neutral"
                      : "success";
              return (
                <div
                  style={{
                    marginTop: 2,
                    padding: "10px 12px",
                    borderRadius: "calc(14px * var(--corner-scale))",
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div style={{ fontSize: 11.5, color: "var(--muted-fg)", fontWeight: 600 }}>
                      Attendance standing
                    </div>
                    <div className="nums" style={{ fontSize: 14, fontWeight: 800, marginTop: 1 }}>
                      <span style={{ color: safe ? "var(--success)" : "var(--danger)" }}>
                        {Math.round(att.percent)}%
                      </span>
                      <span style={{ color: "var(--muted-fg)", fontWeight: 600, fontSize: 12.5 }}>
                        {" "}· {att.attended}/{att.held} classes
                      </span>
                    </div>
                  </div>
                  <StatusChip label={adviceLabel} tone={adviceTone} />
                </div>
              );
            })()}
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button
                className="vm-btn tonal"
                style={{ flex: 1 }}
                onClick={() => {
                  setSelectedBlock(null);
                  pushScreen("attendance");
                }}
              >
                Check attendance
              </button>
              <button
                className="vm-btn outline"
                style={{ flex: 1 }}
                onClick={() => {
                  setSelectedBlock(null);
                  pushScreen("syllabus");
                }}
              >
                Syllabus & plan
              </button>
            </div>
          </div>
        </ModalSheet>
      )}
    </>
  );
}
