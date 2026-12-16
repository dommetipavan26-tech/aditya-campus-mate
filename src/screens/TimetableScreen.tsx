import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Coffee, Columns2, MapPin, Printer, User } from "lucide-react";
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

export function TimetableScreen() {
  const { settings, updateSettings, snapshot, pushScreen } = useApp();
  const goal = settings.tunables.attendanceGoal || 75;
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [selectedDay, setSelectedDay] = useState<DayCode>(() => {
    const idx = new Date().getDay();
    return idx >= 1 && idx <= 6 ? DAYS[idx - 1] : "Mon";
  });
  const [selectedBlock, setSelectedBlock] = useState<MergedTimetableBlock | null>(null);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTick(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const todayIso = toLocalIsoDate(nowTick);
  const nowSec = nowTick.getHours() * 3600 + nowTick.getMinutes() * 60 + nowTick.getSeconds();

  const weekMeta = useMemo(() => {
    const now = new Date(nowTick.getFullYear(), nowTick.getMonth(), nowTick.getDate());
    const jsDay = now.getDay();
    const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
    const monday = new Date(now);
    monday.setDate(now.getDate() + mondayOffset + weekOffset * 7);
    return DAYS.map((day, i) => {
      const dt = new Date(monday);
      dt.setDate(monday.getDate() + i);
      const iso = toLocalIsoDate(dt);
      const matchingEvents = snapshot.calendarEvents.filter((ev) => {
        if (!ev.date) return false;
        const end = ev.endDate || ev.date;
        return iso >= ev.date && iso <= end;
      });
      const holidayEvent = matchingEvents.find((ev) => ev.kind === "holiday") ?? null;
      const examEvent = matchingEvents.find((ev) => ev.kind === "exam" || ev.kind === "lab_exam") ?? null;
      return {
        day,
        iso,
        dateNum: dt.getDate(),
        monthShort: dt.toLocaleDateString("en-IN", { month: "short" }),
        fullDate: dt.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
        isToday: iso === todayIso,
        holidayEvent,
        examEvent,
        count: holidayEvent ? 0 : buildDayBlocks(day, snapshot.timetable, snapshot.periodTimings).length,
      };
    });
  }, [todayIso, weekOffset, snapshot.timetable, snapshot.periodTimings, snapshot.calendarEvents]);

  const activeDayMeta = weekMeta.find((m) => m.day === selectedDay) ?? weekMeta[0];
  const dayBlocks = useMemo(
    () => (activeDayMeta.holidayEvent ? [] : buildDayBlocks(selectedDay, snapshot.timetable, snapshot.periodTimings)),
    [activeDayMeta.holidayEvent, selectedDay, snapshot.timetable, snapshot.periodTimings]
  );

  const weekRangeLabel = useMemo(() => {
    const first = weekMeta[0];
    const last = weekMeta[weekMeta.length - 1];
    if (!first || !last) return "";
    if (first.monthShort === last.monthShort) {
      return `${first.dateNum}–${last.dateNum} ${first.monthShort}`;
    }
    return `${first.dateNum} ${first.monthShort} – ${last.dateNum} ${last.monthShort}`;
  }, [weekMeta]);

  const jumpToToday = () => {
    setWeekOffset(0);
    const idx = new Date().getDay();
    setSelectedDay(idx >= 1 && idx <= 6 ? DAYS[idx - 1] : "Mon");
  };

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const shiftSelectedDay = (delta: 1 | -1) => {
    const idx = DAYS.indexOf(selectedDay);
    const nextIdx = idx + delta;
    if (nextIdx >= DAYS.length) {
      setWeekOffset((w) => w + 1);
      setSelectedDay(DAYS[0]);
    } else if (nextIdx < 0) {
      setWeekOffset((w) => w - 1);
      setSelectedDay(DAYS[DAYS.length - 1]);
    } else {
      setSelectedDay(DAYS[nextIdx]);
    }
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(6);
      } catch {
        // Ignore blocked vibration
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

  return (
    <>
      <TopBar
        title="Timetable"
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
              className="icon-btn"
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
            {/* Living Campus Pulse Status Strip */}
            {(() => {
              const pulse = (() => {
                if (activeDayMeta.holidayEvent) {
                  return {
                    live: false,
                    tone: "var(--success)",
                    text: `Holiday · ${activeDayMeta.holidayEvent.title}`,
                    actionToday: !isToday,
                  };
                }
                if (liveBlock) {
                  const rm = formatRoomWithBlock(liveBlock.building || "", liveBlock.room || "").badge;
                  const leftMin = Math.max(1, liveBlock.endMin - nowMin);
                  return {
                    live: true,
                    tone: "var(--accent)",
                    text: `Live in ${rm} · ${liveBlock.abbr} · ${leftMin}m left`,
                    actionToday: false,
                  };
                }
                if (isToday && nextBlock && nowMin < nextBlock.startMin) {
                  const waitMin = Math.max(1, nextBlock.startMin - nowMin);
                  const waitTxt = waitMin < 60 ? `${waitMin}m` : `${Math.floor(waitMin / 60)}h ${waitMin % 60}m`;
                  const rm = formatRoomWithBlock(nextBlock.building || "", nextBlock.room || "").badge;
                  const greeting = nowMin < 12 * 60 ? "Good morning" : nowMin < 16 * 60 ? "Free gap" : "Up next";
                  return {
                    live: false,
                    tone: "var(--accent)",
                    text: `${greeting} · ${nextBlock.abbr} (${rm}) in ${waitTxt}`,
                    actionToday: false,
                  };
                }
                if (isToday && dayBlocks.length > 0 && remainingCount === 0) {
                  const tmrIdx = (DAYS.indexOf(selectedDay) + 1) % DAYS.length;
                  const tmrCount = buildDayBlocks(DAYS[tmrIdx], snapshot.timetable, snapshot.periodTimings).length;
                  return {
                    live: false,
                    tone: "var(--success)",
                    text: `All done for today · ${tmrCount} ${tmrCount === 1 ? "class" : "classes"} on ${DAYS[tmrIdx]}`,
                    actionToday: false,
                  };
                }
                return {
                  live: false,
                  tone: "var(--muted-fg)",
                  text: `${FULL_DAY[selectedDay]} · ${dayBlocks.length} ${dayBlocks.length === 1 ? "class" : "classes"} scheduled`,
                  actionToday: !isToday,
                };
              })();

              return (
                <div
                  className="nums"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "9px 12px",
                    borderRadius: "calc(16px * var(--corner-scale))",
                    background: pulse.live ? "var(--accent-subtle)" : "var(--surface)",
                    border: `1px solid ${pulse.live ? "color-mix(in srgb, var(--accent) 32%, transparent)" : "var(--border)"}`,
                    color: pulse.live ? "var(--on-accent-subtle)" : "var(--fg)",
                    fontSize: 12.5,
                    fontWeight: 700,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    <span
                      className={pulse.live ? "pulse-beacon" : undefined}
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 999,
                        background: pulse.tone,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {pulse.text}
                    </span>
                  </div>
                  {pulse.actionToday && (
                    <button
                      type="button"
                      onClick={jumpToToday}
                      style={{
                        border: "none",
                        borderRadius: 999,
                        padding: "3px 9px",
                        background: "var(--accent-subtle)",
                        color: "var(--on-accent-subtle)",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                    >
                      Today
                    </button>
                  )}
                </div>
              );
            })()}

            {/* Continuous Week Navigation Bar */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                padding: "0 2px 4px",
              }}
            >
              <button
                className="icon-btn plain"
                onClick={() => setWeekOffset((w) => w - 1)}
                aria-label="Previous week"
                title="Previous week"
                style={{ width: 32, height: 32, borderRadius: 999 }}
              >
                <ChevronLeft size={18} />
              </button>

              <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                <span className="nums" style={{ fontSize: 13, fontWeight: 700, color: "var(--fg)" }}>
                  {weekRangeLabel}
                </span>
                {weekOffset !== 0 && (
                  <button
                    className="status-chip"
                    onClick={jumpToToday}
                    style={{
                      background: "var(--accent-subtle)",
                      color: "var(--on-accent-subtle)",
                      border: "none",
                      cursor: "pointer",
                      fontWeight: 700,
                    }}
                  >
                    Today
                  </button>
                )}
              </div>

              <button
                className="icon-btn plain"
                onClick={() => setWeekOffset((w) => w + 1)}
                aria-label="Next week"
                title="Next week"
                style={{ width: 32, height: 32, borderRadius: 999 }}
              >
                <ChevronRight size={18} />
              </button>
            </div>

            {/* Week Strip (matching vitap-mate WeekStrip.kt) */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 4 }}>
              {weekMeta.map((m) => {
                const selected = m.day === selectedDay;
                const dots = Math.min(5, m.count);
                return (
                  <button
                    key={m.day}
                    onClick={() => setSelectedDay(m.day)}
                    style={{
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
                      transition: "all var(--motion-duration) ease",
                    }}
                  >
                    <span style={{ fontSize: 11, fontWeight: 600, opacity: selected ? 0.9 : 0.78 }}>
                      {m.day}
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
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
                <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em" }}>
                  {activeDayMeta.isToday ? "Today" : FULL_DAY[selectedDay]}
                </span>
              </div>
              <div className="nums" style={{ fontSize: 12.5, color: "var(--muted-fg)", marginTop: 1 }}>
                {activeDayMeta.fullDate}
                {dayBlocks.length > 0
                  ? `  ·  ${dayBlocks[0].start} – ${dayBlocks[dayBlocks.length - 1].end}`
                  : ""}
              </div>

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

            {/* Featured Next / Now Focus Card (FocusCard.kt) */}
            {focusBlock && (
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

                {liveBlock && (
                  <div style={{ marginTop: 12 }}>
                    <div
                      style={{
                        width: "100%",
                        height: 5,
                        borderRadius: 999,
                        background: "rgba(255, 255, 255, 0.22)",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              4,
                              ((nowSec - liveBlock.startMin * 60) /
                                Math.max(60, (liveBlock.endMin - liveBlock.startMin) * 60)) *
                                100
                            )
                          )}%`,
                          height: "100%",
                          borderRadius: 999,
                          background: "var(--bg)",
                          transition: "width 800ms ease",
                        }}
                      />
                    </div>
                  </div>
                )}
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
                    const gapMin = prev ? b.startMin - prev.endMin : 0;
                    const isLunchGap = prev !== null && gapMin >= 35 && prev.endMin >= 11 * 60 + 30 && b.startMin <= 14 * 60 + 30;
                    const att = attMap.get(b.courseCode);
                    const safe = (att?.percent ?? 100) >= goal;
                    const done = isToday && nowMin >= b.endMin;
                    const live = isToday && nowMin >= b.startMin && nowMin < b.endMin;
                    const first = idx === 0;
                    const last = idx === dayBlocks.length - 1;
                    const toneColor = b.isLab ? "var(--lab)" : "var(--accent)";
                    const toneSubtle = b.isLab ? "var(--lab-subtle)" : "var(--accent-subtle)";
                    const toneOnSubtle = b.isLab ? "var(--on-lab-subtle)" : "var(--on-accent-subtle)";

                    return (
                      <div key={`${b.courseCode}-${b.startPeriod}`}>
                        {gapMin >= 20 && (
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              padding: "2px 0 10px",
                            }}
                          >
                            <div style={{ width: 64, flexShrink: 0 }} />
                            <div
                              style={{
                                width: 18,
                                flexShrink: 0,
                                display: "flex",
                                justifyContent: "center",
                              }}
                            >
                              <div
                                style={{
                                  width: 2,
                                  height: 22,
                                  borderLeft: "2px dashed var(--border)",
                                }}
                              />
                            </div>
                            <div
                              className="nums"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                padding: "4px 10px",
                                borderRadius: 999,
                                background: "var(--surface)",
                                border: "1px dashed var(--border)",
                                color: "var(--muted-fg)",
                                fontSize: 11.5,
                                fontWeight: 600,
                              }}
                            >
                              <Coffee size={12} />
                              <span>
                                {isLunchGap ? "Lunch break" : "Free gap"} · {gapMin} min
                              </span>
                            </div>
                          </div>
                        )}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "stretch",
                          gap: 8,
                          paddingBottom: last ? 0 : 8,
                        }}
                      >
                        {/* Left Time Column */}
                        <div style={{ width: 64, flexShrink: 0, paddingTop: 14, textAlign: "left" }}>
                          <div className="nums" style={{ fontSize: 12.5, fontWeight: 700, color: done ? "var(--muted-fg)" : "var(--fg)" }}>
                            {b.start}
                          </div>
                          <div className="nums" style={{ fontSize: 11, color: "var(--muted-fg)", marginTop: 1 }}>
                            {b.end}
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
                            {done && <Check size={10} strokeWidth={3} />}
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
                            borderRadius: "calc(20px * var(--corner-scale))",
                            background: live ? "var(--accent-subtle)" : "var(--card)",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 10,
                          }}
                        >
                          <div style={{ flex: 1, minWidth: 0 }}>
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
                            <div style={{ fontSize: 12, color: "var(--muted-fg)", marginTop: 2 }}>
                              {b.courseCode} · {b.faculty}
                            </div>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                              <KindChip isLab={b.isLab} />
                              {att && (
                                <StatusChip
                                  label={att.held > 0 ? `${Math.round(att.percent)}%` : "New"}
                                  tone={att.held === 0 ? "neutral" : safe ? "success" : "danger"}
                                />
                              )}
                            </div>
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
