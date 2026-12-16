import { useMemo, useState } from "react";
import { BookOpen, CalendarMinus, Clock, FlaskConical, Layers, Minus, Plus, RotateCcw } from "lucide-react";
import {
  ATTENDANCE_THRESHOLD,
  attendanceGoalSplit,
  projectAttendance,
} from "../data/adityaAnalytics";
import { AttendanceCourse } from "../data/adityaTypes";
import { useApp } from "../state/appStore";
import {
  AttendanceLine,
  ConnectedChoice,
  KindChip,
  ModalSheet,
  ScallopedBadge,
  SectionCard,
  StatTile,
  StatusChip,
  TopBar,
} from "../components/DesignPrimitives";

export function AttendanceScreen() {
  const { settings, snapshot, livePayload, pushScreen } = useApp();
  const [filter, setFilter] = useState<"all" | "theory" | "lab">("all");
  const [standingFilter, setStandingFilter] = useState<"all" | "safe" | "atRisk">("all");
  const [openCourse, setOpenCourse] = useState<AttendanceCourse | null>(null);
  const [skipSheetOpen, setSkipSheetOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const staleSyncDays = useMemo(() => {
    if (settings.snapshotId !== "live" || !livePayload?.syncedAt) return null;
    const t = Date.parse(livePayload.syncedAt);
    if (!Number.isFinite(t)) return null;
    const hours = (Date.now() - t) / 3_600_000;
    return hours >= 48 ? Math.floor(hours / 24) : null;
  }, [settings.snapshotId, livePayload?.syncedAt]);

  const labsCount = useMemo(
    () => snapshot.attendance.filter((c) => c.isLab).length,
    [snapshot.attendance]
  );

  const totalHeld = snapshot.attendance.reduce((s, c) => s + c.held, 0);
  const totalAttended = snapshot.attendance.reduce((s, c) => s + c.attended, 0);
  const overallPct = totalHeld > 0 ? (totalAttended / totalHeld) * 100 : 100;
  const goal = settings.tunables.attendanceGoal || ATTENDANCE_THRESHOLD;

  const atRiskCount = useMemo(
    () => snapshot.attendance.filter((c) => c.held > 0 && c.percent < goal).length,
    [snapshot.attendance, goal]
  );
  const safeCount = Math.max(0, snapshot.attendance.length - atRiskCount);

  const filtered = useMemo(() => {
    let list = snapshot.attendance;
    if (filter === "theory") list = list.filter((c) => !c.isLab);
    else if (filter === "lab") list = list.filter((c) => c.isLab);
    if (standingFilter === "atRisk") list = list.filter((c) => c.held > 0 && c.percent < goal);
    else if (standingFilter === "safe") list = list.filter((c) => c.held === 0 || c.percent >= goal);
    return list;
  }, [filter, standingFilter, goal, snapshot.attendance]);

  const ringRadius = 34;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringRatio = totalHeld > 0 ? Math.min(1, Math.max(0, overallPct / 100)) : 0;
  const ringOffset = ringCircumference * (1 - ringRatio);
  const ringColor = totalHeld === 0 ? "var(--muted-fg)" : overallPct >= goal ? "var(--success)" : "var(--danger)";

  return (
    <>
      <TopBar
        title="Attendance"
        showBack={false}
        actions={
          <>
            {settings.calculatedInsights && (
              <button
                className="icon-btn"
                style={{ borderRadius: 999 }}
                onClick={() => setSkipSheetOpen(true)}
                title="Plan skip days across all subjects"
              >
                <CalendarMinus size={17} />
              </button>
            )}
            <button
              className="icon-btn"
              style={{ borderRadius: 999 }}
              onClick={() => setGuideOpen(true)}
              title="How the numbers work"
            >
              <BookOpen size={17} />
            </button>
          </>
        }
      />

      <div className="screen-scroll">
        {labsCount > 0 && (
          <ConnectedChoice
            options={[
              { id: "all", label: "All", icon: Layers, badge: snapshot.attendance.length },
              { id: "theory", label: "Theory", icon: BookOpen, badge: snapshot.attendance.length - labsCount },
              { id: "lab", label: "Lab", icon: FlaskConical, badge: labsCount },
            ]}
            value={filter}
            onChange={setFilter}
          />
        )}

        {/* Signature Overall Attendance Ring & Safe/At-Risk Spotlight */}
        <SectionCard>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ position: "relative", width: 82, height: 82, flexShrink: 0 }}>
              <svg width={82} height={82} viewBox="0 0 82 82" style={{ transform: "rotate(-90deg)" }}>
                <circle
                  cx={41}
                  cy={41}
                  r={ringRadius}
                  fill="none"
                  stroke="var(--surface-high)"
                  strokeWidth={7}
                />
                <circle
                  cx={41}
                  cy={41}
                  r={ringRadius - 7}
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth={1}
                  strokeDasharray="2 4"
                />
                <circle
                  cx={41}
                  cy={41}
                  r={ringRadius}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth={7}
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  style={{ transition: "stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)" }}
                />
              </svg>
              <div
                className="nums"
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <span style={{ fontSize: 18, fontWeight: 800, lineHeight: 1, color: "var(--fg)" }}>
                  {totalHeld > 0 ? `${Math.round(overallPct)}%` : "0%"}
                </span>
                <span style={{ fontSize: 9.5, fontWeight: 700, color: "var(--muted-fg)", marginTop: 2 }}>
                  GOAL {goal}%
                </span>
              </div>
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 16 }}>Overall Standing</div>
              <div className="nums" style={{ fontSize: 12.5, color: "var(--muted-fg)", marginTop: 2 }}>
                {totalAttended} / {totalHeld} classes attended
              </div>

              <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => setStandingFilter((f) => (f === "safe" ? "all" : "safe"))}
                  style={{
                    flex: 1,
                    minWidth: 84,
                    padding: "6px 10px",
                    borderRadius: "calc(12px * var(--corner-scale))",
                    border: `1.5px solid ${standingFilter === "safe" ? "var(--success)" : "var(--border)"}`,
                    background: "var(--success-subtle)",
                    color: "var(--on-success-subtle)",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <div style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.85 }}>Safe</div>
                  <div className="nums" style={{ fontSize: 14, fontWeight: 800 }}>{safeCount}</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (atRiskCount > 0) setStandingFilter((f) => (f === "atRisk" ? "all" : "atRisk"));
                  }}
                  style={{
                    flex: 1,
                    minWidth: 84,
                    padding: "6px 10px",
                    borderRadius: "calc(12px * var(--corner-scale))",
                    border: `1.5px solid ${standingFilter === "atRisk" ? "var(--danger)" : "var(--border)"}`,
                    background: atRiskCount > 0 ? "var(--danger-subtle)" : "var(--surface)",
                    color: atRiskCount > 0 ? "var(--on-danger-subtle)" : "var(--muted-fg)",
                    cursor: atRiskCount > 0 ? "pointer" : "default",
                    textAlign: "left",
                  }}
                >
                  <div style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.85 }}>At-Risk</div>
                  <div className="nums" style={{ fontSize: 14, fontWeight: 800 }}>{atRiskCount}</div>
                </button>
              </div>
            </div>
          </div>
          {standingFilter !== "all" && (
            <div
              style={{
                marginTop: 10,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: 12,
                color: standingFilter === "atRisk" ? "var(--danger)" : "var(--success)",
                fontWeight: 700,
              }}
            >
              <span>
                {standingFilter === "atRisk"
                  ? `Showing subjects below ${goal}% only`
                  : `Showing safe subjects (${goal}%+) only`}
              </span>
              <button
                type="button"
                onClick={() => setStandingFilter("all")}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "var(--accent)",
                  fontWeight: 800,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Show all
              </button>
            </div>
          )}
          {snapshot.id === "day1" && (
            <div style={{ marginTop: 10, fontSize: 11.5, color: "var(--muted-fg)" }}>
              Extracted directly from <code>ShowStudentProfileNew</code> (Day-1 mode).
            </div>
          )}
          {staleSyncDays !== null && (
            <div
              style={{
                marginTop: 12,
                padding: "8px 10px",
                borderRadius: "calc(12px * var(--corner-scale))",
                background: "var(--warning-subtle)",
                color: "var(--on-warning-subtle)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Clock size={13} />
                Synced {staleSyncDays}d ago — re-upload for latest counts
              </span>
              <button
                type="button"
                onClick={() => pushScreen("sandbox")}
                style={{
                  border: "none",
                  borderRadius: 999,
                  padding: "4px 10px",
                  background: "var(--bg)",
                  color: "var(--fg)",
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                Update
              </button>
            </div>
          )}
        </SectionCard>

        {/* Course Cards matching CourseCard.kt & Outlook.kt */}
        {filtered.map((c) => {
          const safe = c.held === 0 || c.percent >= goal;
          const borderLine = c.held > 0 && c.percent >= goal && c.percent < goal + 3;
          const leftTotal = c.upcomingRemaining + c.unposted;
          const split = attendanceGoalSplit(goal, c.attended, c.held, leftTotal);
          const canSkipLive =
            c.held > 0 && c.percent >= goal
              ? Math.max(0, Math.floor((c.attended * 100) / goal - c.held))
              : 0;
          const mustAttendLive =
            c.held > 0 && c.percent < goal
              ? Math.max(1, Math.ceil((goal * c.held - 100 * c.attended) / Math.max(1, 100 - goal)))
              : 0;
          const nextMissPct = c.held > 0 ? (c.attended / (c.held + 1)) * 100 : 0;
          const nextAttendPct = c.held > 0 ? ((c.attended + 1) / (c.held + 1)) * 100 : 100;
          const chipLabel =
            leftTotal > 0
              ? split.mustAttend === null
                ? `Short of ${goal}%`
                : split.mustAttend > 0
                  ? `Attend ${split.mustAttend}`
                  : split.canMiss === 0
                    ? "Don't skip"
                    : `Can skip ${split.canMiss}`
              : mustAttendLive > 0
                ? `Attend ${mustAttendLive}`
                : canSkipLive === 0
                  ? "Don't skip"
                  : `Can skip ${canSkipLive}`;
          const chipTone =
            leftTotal > 0
              ? split.mustAttend === null
                ? "danger"
                : split.mustAttend > 0
                  ? "warning"
                  : split.canMiss === 0
                    ? "neutral"
                    : "success"
              : mustAttendLive > 0
                ? "warning"
                : canSkipLive === 0
                  ? "neutral"
                  : "success";
          const badgeShape =
            c.held === 0 ? "circle" : !safe ? "burst" : borderLine ? "sunny" : "cookie9";
          const toneFill =
            c.held === 0
              ? "var(--surface-high)"
              : !safe
                ? "var(--danger-subtle)"
                : borderLine
                  ? "var(--warning-subtle)"
                  : "var(--success-subtle)";
          const toneInk =
            c.held === 0
              ? "var(--muted-fg)"
              : !safe
                ? "var(--on-danger-subtle)"
                : borderLine
                  ? "var(--on-warning-subtle)"
                  : "var(--on-success-subtle)";
          const barColor =
            c.held === 0
              ? "var(--muted-fg)"
              : !safe
                ? "var(--danger)"
                : borderLine
                  ? "var(--warning)"
                  : "var(--success)";

          return (
            <SectionCard key={c.key} onClick={() => setOpenCourse(c)}>
              {/* Top Row: Left Scalloped Badge + Title / KindChip / Code */}
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <ScallopedBadge shape={badgeShape} size={62} fill={toneFill} color={toneInk}>
                  <span className="nums" style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-0.02em" }}>
                    {c.held > 0 ? `${Math.round(c.percent)}%` : "0%"}
                  </span>
                </ScallopedBadge>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 16, lineHeight: 1.25 }}>{c.name}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 5, flexWrap: "wrap" }}>
                    <KindChip isLab={c.isLab} />
                    <span className="nums" style={{ fontSize: 12, color: "var(--muted-fg)", fontWeight: 600 }}>
                      {c.code}
                    </span>
                  </div>
                </div>
              </div>

              {/* Middle Progress Line with Vertical 75% Marker Tick */}
              <div style={{ marginTop: 12, marginBottom: 8 }}>
                <AttendanceLine percent={c.held > 0 ? c.percent : 0} color={barColor} threshold={goal} />
              </div>

              {/* Attended / Held Row + Advice Pill */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <span className="nums" style={{ fontSize: 13.5 }}>
                  <strong>{c.attended}</strong>
                  <span style={{ color: "var(--muted-fg)" }}>/{c.held}</span>
                  {c.unposted > 0 && (
                    <span style={{ color: "var(--muted-fg)", fontSize: 12 }}> · {c.unposted} unposted</span>
                  )}
                </span>
                {settings.calculatedInsights && settings.showSkipAdvice && c.held > 0 && (
                  <StatusChip label={chipLabel} tone={chipTone} />
                )}
              </div>

              {/* Connected Split Outlook Row (Outlook.kt) */}
              {settings.calculatedInsights && (
                <div
                  style={{
                    marginTop: 12,
                    display: "flex",
                    gap: 3,
                  }}
                >
                  {leftTotal === 0 ? (
                    c.held === 0 ? (
                      <div
                        style={{
                          flex: 1,
                          borderRadius: "calc(16px * var(--corner-scale))",
                          background: "var(--surface)",
                          padding: "9px 12px",
                          fontSize: 12.5,
                          color: "var(--muted-fg)",
                          textAlign: "center",
                          fontWeight: 600,
                        }}
                      >
                        Attendance not posted yet
                      </div>
                    ) : (
                      <>
                        <div
                          style={{
                            flex: 1.2,
                            background:
                              mustAttendLive > 0
                                ? "var(--warning-subtle)"
                                : canSkipLive > 0
                                  ? "var(--success-subtle)"
                                  : "var(--surface)",
                            color:
                              mustAttendLive > 0
                                ? "var(--on-warning-subtle)"
                                : canSkipLive > 0
                                  ? "var(--on-success-subtle)"
                                  : "var(--fg)",
                            padding: "9px 12px",
                            borderRadius:
                              "calc(16px * var(--corner-scale)) calc(6px * var(--corner-scale)) calc(6px * var(--corner-scale)) calc(16px * var(--corner-scale))",
                          }}
                        >
                          <div className="nums" style={{ fontSize: 14, fontWeight: 800 }}>
                            {mustAttendLive > 0
                              ? `Attend ${mustAttendLive}`
                              : canSkipLive > 0
                                ? `Skip ${canSkipLive}`
                                : "0 buffer"}
                          </div>
                          <div style={{ fontSize: 11, opacity: 0.82, fontWeight: 600 }}>
                            {mustAttendLive > 0
                              ? `to reach ${goal}%`
                              : canSkipLive > 0
                                ? `stay ≥ ${goal}%`
                                : `right on ${goal}%`}
                          </div>
                        </div>
                        <div
                          style={{
                            flex: 1,
                            background: "var(--surface)",
                            padding: "9px 12px",
                            borderRadius:
                              "calc(6px * var(--corner-scale)) calc(16px * var(--corner-scale)) calc(16px * var(--corner-scale)) calc(6px * var(--corner-scale))",
                          }}
                        >
                          <div className="nums" style={{ fontSize: 14, fontWeight: 800 }}>
                            {c.percent >= goal
                              ? `${nextMissPct.toFixed(1)}%`
                              : `${nextAttendPct.toFixed(1)}%`}
                          </div>
                          <div style={{ fontSize: 11, color: "var(--muted-fg)", fontWeight: 600 }}>
                            {c.percent >= goal ? "if you miss next" : "if you attend next"}
                          </div>
                        </div>
                      </>
                    )
                  ) : (
                    <>
                      <div
                        style={{
                          flex: 1.25,
                          background: "var(--surface)",
                          padding: "9px 12px",
                          borderRadius:
                            "calc(16px * var(--corner-scale)) calc(6px * var(--corner-scale)) calc(6px * var(--corner-scale)) calc(16px * var(--corner-scale))",
                        }}
                      >
                        <div className="nums" style={{ fontSize: 14.5, fontWeight: 800 }}>
                          {c.upcomingRemaining}
                          {c.unposted > 0 ? `+${c.unposted}` : ""}
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--muted-fg)", fontWeight: 600 }}>left</div>
                      </div>

                      {settings.showSkipAdvice && (
                        <div
                          style={{
                            flex: 1,
                            background: split.mustAttend === null ? "var(--danger-subtle)" : "var(--surface)",
                            color: split.mustAttend === null ? "var(--on-danger-subtle)" : "var(--fg)",
                            padding: "9px 10px",
                            borderRadius: "calc(6px * var(--corner-scale))",
                          }}
                        >
                          <div className="nums" style={{ fontSize: 14.5, fontWeight: 800 }}>
                            {split.mustAttend === null
                              ? "–"
                              : safe
                                ? split.canMiss
                                : split.mustAttend}
                          </div>
                          <div style={{ fontSize: 11.5, opacity: 0.78, fontWeight: 600 }}>
                            {split.mustAttend === null ? `short` : safe ? "to spare" : "needed"}
                          </div>
                        </div>
                      )}

                      <div
                        style={{
                          flex: 1,
                          background: "var(--surface)",
                          padding: "9px 12px",
                          borderRadius:
                            "calc(6px * var(--corner-scale)) calc(16px * var(--corner-scale)) calc(16px * var(--corner-scale)) calc(6px * var(--corner-scale))",
                        }}
                      >
                        <div className="nums" style={{ fontSize: 14.5, fontWeight: 800 }}>
                          {Math.floor(split.bestPercent)}%
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--muted-fg)", fontWeight: 600 }}>max</div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </SectionCard>
          );
        })}
      </div>

      {openCourse && (
        <CourseCalculatorModal
          course={openCourse}
          onClose={() => setOpenCourse(null)}
        />
      )}

      {skipSheetOpen && (
        <SkipDaysPlannerModal onClose={() => setSkipSheetOpen(false)} />
      )}

      {guideOpen && (
        <ModalSheet title="How the numbers work" onClose={() => setGuideOpen(false)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13.5 }}>
            <p style={{ margin: 0 }}>
              <strong>75% Attendance Rule:</strong> Aditya University checks subject-wise and overall
              attendance against the <strong>75% threshold</strong> before End-Semester / Mid examinations.
            </p>
            <p style={{ margin: 0, color: "var(--muted-fg)" }}>
              <strong>Know Before You Skip:</strong> Tap any course card to simulate attending, skipping, or
              On-Duty approvals and preview the exact final percentage range.
            </p>
          </div>
        </ModalSheet>
      )}
    </>
  );
}

function CourseCalculatorModal({
  course,
  onClose,
}: {
  course: AttendanceCourse;
  onClose: () => void;
}) {
  const { settings } = useApp();
  const [tab, setTab] = useState<"calc" | "history">(settings.calculatedInsights ? "calc" : "history");
  const [attend, setAttend] = useState(0);
  const [skip, setSkip] = useState(0);
  const [od, setOd] = useState(0);
  const [goal, setGoal] = useState(settings.tunables.attendanceGoal || 75);

  const proj = projectAttendance(course, attend, skip, od, goal);
  const left = course.upcomingRemaining + course.unposted;
  const split = attendanceGoalSplit(goal, course.attended, course.held, left);
  const resetActive = attend > 0 || skip > 0 || od > 0;
  const canMissNow = Math.max(0, Math.floor(proj.attended / (goal / 100) - proj.total));
  const mustAttendNow = Math.max(
    0,
    Math.ceil(((goal / 100) * proj.total - proj.attended) / (1 - goal / 100))
  );

  return (
    <ModalSheet title={`${course.abbr} · ${course.name}`} onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {settings.calculatedInsights && (
          <ConnectedChoice
            options={[
              { id: "calc", label: "What-if calculator" },
              { id: "history", label: "Class history" },
            ]}
            value={tab}
            onChange={setTab}
          />
        )}

        {tab === "calc" && settings.calculatedInsights ? (
          <>
            <div
              style={{
                borderRadius: "calc(22px * var(--corner-scale))",
                background: resetActive
                  ? proj.safe
                    ? "var(--success-subtle)"
                    : "var(--danger-subtle)"
                  : "var(--surface)",
                color: resetActive
                  ? proj.safe
                    ? "var(--on-success-subtle)"
                    : "var(--on-danger-subtle)"
                  : "var(--fg)",
                padding: 16,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: 700, fontSize: 14 }}>Know before you skip</span>
                <button
                  className="vm-btn ghost"
                  disabled={!resetActive}
                  onClick={() => {
                    setAttend(0);
                    setSkip(0);
                    setOd(0);
                  }}
                >
                  <RotateCcw size={14} /> Reset
                </button>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 8 }}>
                <ScallopedBadge
                  shape={proj.safe ? "cookie9" : "burst"}
                  size={82}
                  fill={proj.safe ? "var(--success)" : "var(--danger)"}
                  color="var(--bg)"
                >
                  <span className="nums" style={{ fontSize: 20, fontWeight: 800 }}>
                    {proj.label}%
                  </span>
                </ScallopedBadge>
                <div style={{ flex: 1 }}>
                  <div className="nums" style={{ fontSize: 13.5, fontWeight: 700 }}>
                    {proj.attended} of {proj.total} classes attended
                  </div>
                  <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 3 }}>
                    {proj.safe
                      ? `You can miss ${canMissNow} more classes and stay at ${goal}%.`
                      : `Attend the next ${mustAttendNow} classes to reach ${goal}%.`}
                  </div>
                  {proj.deltaLabel && (
                    <div style={{ marginTop: 6 }}>
                      <StatusChip label={proj.deltaLabel} tone={proj.safe ? "success" : "danger"} />
                    </div>
                  )}
                </div>
              </div>
              <div style={{ marginTop: 12 }}>
                <AttendanceLine
                  percent={proj.percent}
                  color={proj.safe ? "var(--success)" : "var(--danger)"}
                  threshold={goal}
                  haloColor={
                    resetActive
                      ? proj.safe
                        ? "var(--success-subtle)"
                        : "var(--danger-subtle)"
                      : "var(--surface)"
                  }
                />
              </div>
            </div>

            <SectionCard>
              <StepperRow label="Attend a class" value={attend} onChange={setAttend} />
              <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: "10px 0" }} />
              <StepperRow label="Skip a class" value={skip} onChange={setSkip} />
              {course.held - course.attended > 0 && (
                <>
                  <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: "10px 0" }} />
                  <StepperRow
                    label="OD pending"
                    value={od}
                    max={course.held - course.attended}
                    onChange={setOd}
                  />
                </>
              )}
            </SectionCard>

            <SectionCard
              title={`To finish at ${goal}%`}
              subtitle={`${left} classes remaining · best possible ${Math.floor(split.bestPercent)}%`}
            >
              <ConnectedChoice
                options={[
                  { id: "75", label: "75%" },
                  { id: "80", label: "80%" },
                  { id: "85", label: "85%" },
                  { id: "90", label: "90%" },
                ]}
                value={String(goal)}
                onChange={(v) => setGoal(Number(v))}
              />
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <StatTile
                  value={split.mustAttend === null ? "–" : String(split.mustAttend)}
                  label={split.mustAttend === null ? `Can't reach ${goal}%` : "Must attend"}
                  tone={split.mustAttend === null ? "danger" : "neutral"}
                />
                <StatTile
                  value={String(split.canMiss)}
                  label="Can miss"
                  tone={split.canMiss === 0 ? "warning" : "success"}
                />
              </div>
              {split.mustAttend !== null && left > 0 && (
                <button
                  className="vm-btn tonal"
                  style={{ width: "100%", marginTop: 10 }}
                  onClick={() => {
                    setAttend(split.mustAttend ?? 0);
                    setSkip(Math.max(0, left - (split.mustAttend ?? 0)));
                  }}
                >
                  Apply finish plan to What-If
                </button>
              )}
            </SectionCard>
          </>
        ) : (
          <SectionCard title="Recent class postings" subtitle={`${course.faculty} · ${course.code}`}>
            {course.history.length === 0 ? (
              <div style={{ fontSize: 13, color: "var(--muted-fg)" }}>
                No per-session log rows published yet (counts come from Campus Connect summary).
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {course.history.map((h, i) => (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "8px 10px",
                      borderRadius: 12,
                      background: "var(--surface)",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{h.topic ?? "Session"}</div>
                      <div style={{ fontSize: 11.5, color: "var(--muted-fg)" }}>{h.date}</div>
                    </div>
                    <StatusChip
                      label={h.status}
                      tone={h.status === "P" || h.status === "OD" ? "success" : "danger"}
                    />
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        )}
      </div>
    </ModalSheet>
  );
}

function StepperRow({
  label,
  value,
  max = 30,
  onChange,
}: {
  label: string;
  value: number;
  max?: number;
  onChange: (next: number) => void;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <span style={{ fontWeight: 600, fontSize: 14 }}>{label}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button
          className="icon-btn"
          onClick={() => onChange(Math.max(0, value - 1))}
          disabled={value <= 0}
          aria-label={`Decrease ${label}`}
        >
          <Minus size={16} />
        </button>
        <span className="nums" style={{ minWidth: 26, textAlign: "center", fontWeight: 800, fontSize: 16 }}>
          {value}
        </span>
        <button
          className="icon-btn tonal"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          aria-label={`Increase ${label}`}
        >
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
}

function SkipDaysPlannerModal({ onClose }: { onClose: () => void }) {
  const { snapshot, settings } = useApp();
  const goal = settings.tunables.attendanceGoal || ATTENDANCE_THRESHOLD;
  const [skipDays, setSkipDays] = useState(1);

  return (
    <ModalSheet title="Plan skip days across timetable" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <SectionCard title="Simulate missing full days">
          <StepperRow label="Days to skip" value={skipDays} max={10} onChange={setSkipDays} />
        </SectionCard>
        {snapshot.attendance.map((c) => {
          const classesPerDay = c.isLab ? 2 : 1;
          const proj = projectAttendance(c, 0, skipDays * classesPerDay, 0, goal);
          return (
            <div
              key={c.key}
              className="vm-card"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "12px 14px",
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{c.abbr} · {c.name}</div>
                <div className="nums" style={{ fontSize: 12, color: "var(--muted-fg)" }}>
                  {c.attended}/{c.held} → {proj.attended}/{proj.total}
                </div>
              </div>
              <StatusChip
                label={`${proj.label}%`}
                tone={proj.safe ? "success" : "danger"}
              />
            </div>
          );
        })}
      </div>
    </ModalSheet>
  );
}
