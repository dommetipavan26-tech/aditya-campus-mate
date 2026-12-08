import { useMemo, useState } from "react";
import { BookOpen, CalendarMinus, Minus, Plus, RotateCcw } from "lucide-react";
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
  ModalSheet,
  SectionCard,
  StatTile,
  StatusChip,
  TopBar,
} from "../components/DesignPrimitives";

export function AttendanceScreen() {
  const { settings, snapshot } = useApp();
  const [filter, setFilter] = useState<"all" | "theory" | "lab">("all");
  const [openCourse, setOpenCourse] = useState<AttendanceCourse | null>(null);
  const [skipSheetOpen, setSkipSheetOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const labsCount = useMemo(
    () => snapshot.attendance.filter((c) => c.isLab).length,
    [snapshot.attendance]
  );

  const filtered = useMemo(() => {
    if (filter === "theory") return snapshot.attendance.filter((c) => !c.isLab);
    if (filter === "lab") return snapshot.attendance.filter((c) => c.isLab);
    return snapshot.attendance;
  }, [filter, snapshot.attendance]);

  const totalHeld = snapshot.attendance.reduce((s, c) => s + c.held, 0);
  const totalAttended = snapshot.attendance.reduce((s, c) => s + c.attended, 0);
  const overallPct = totalHeld > 0 ? (totalAttended / totalHeld) * 100 : 100;

  return (
    <>
      <TopBar
        title="Attendance"
        showBack={false}
        actions={
          <>
            {settings.calculatedInsights && (
              <button
                className="icon-btn tonal"
                onClick={() => setSkipSheetOpen(true)}
                title="Plan skip days across all subjects"
              >
                <CalendarMinus size={18} />
              </button>
            )}
            <button
              className="icon-btn"
              onClick={() => setGuideOpen(true)}
              title="How the numbers work"
            >
              <BookOpen size={18} />
            </button>
          </>
        }
      />

      <div className="screen-scroll">
        {/* Summary Card matching StudentProfile.aspx TOTAL row */}
        <SectionCard
          title="Overall IV Semester Attendance"
          subtitle={`Source: ShowStudentProfileNew (${totalAttended} / ${totalHeld} classes)`}
          right={
            <StatusChip
              label={totalHeld > 0 ? `${overallPct.toFixed(1)}%` : "Day 1"}
              tone={totalHeld === 0 ? "neutral" : overallPct >= 75 ? "success" : "danger"}
            />
          }
        >
          <AttendanceLine
            percent={totalHeld > 0 ? overallPct : 0}
            color={overallPct >= 75 ? "var(--success)" : "var(--danger)"}
            height={12}
          />
          {snapshot.id === "day1" && (
            <div style={{ marginTop: 8, fontSize: 12, color: "var(--muted-fg)" }}>
              Note: Campus Connect's <code>StudentAttendance.aspx</code> currently redirects to an error page;
              Aditya Mate automatically reads from <code>StudentProfile.aspx/ShowStudentProfileNew</code>.
            </div>
          )}
        </SectionCard>

        {labsCount > 0 && (
          <ConnectedChoice
            options={[
              { id: "all", label: "All", badge: snapshot.attendance.length },
              { id: "theory", label: "Theory", badge: snapshot.attendance.length - labsCount },
              { id: "lab", label: "Lab", badge: labsCount },
            ]}
            value={filter}
            onChange={setFilter}
          />
        )}

        {filtered.map((c) => {
          const safe = c.held === 0 || c.percent >= ATTENDANCE_THRESHOLD;
          const goal = settings.tunables.attendanceGoal || ATTENDANCE_THRESHOLD;
          const split = attendanceGoalSplit(goal, c.attended, c.held, c.upcomingRemaining + c.unposted);

          return (
            <SectionCard
              key={c.key}
              onClick={() => setOpenCourse(c)}
              title={c.name}
              subtitle={`${c.code} (${c.abbr}) · ${c.faculty}`}
              right={
                <StatusChip
                  label={c.held > 0 ? `${c.percent.toFixed(1)}%` : "0 / " + c.held}
                  tone={c.held === 0 ? "neutral" : safe ? "success" : "danger"}
                />
              }
            >
              <AttendanceLine
                percent={c.held > 0 ? c.percent : 0}
                color={c.held === 0 ? "var(--muted-fg)" : safe ? "var(--success)" : "var(--danger)"}
              />
              <div
                style={{
                  marginTop: 10,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 6,
                  fontSize: 12,
                }}
              >
                <span className="nums" style={{ color: "var(--muted-fg)", fontWeight: 600 }}>
                  {c.attended} attended of {c.held} held
                  {c.unposted > 0 ? ` · ${c.unposted} unposted` : ""}
                </span>
                <div style={{ display: "flex", gap: 6 }}>
                  {c.isLab && <StatusChip label="Lab" tone="lab" />}
                  {settings.calculatedInsights && settings.showSkipAdvice && c.held > 0 && (
                    <StatusChip
                      label={
                        split.mustAttend === null
                          ? `Can't reach ${goal}%`
                          : split.mustAttend > 0
                          ? `Attend ${split.mustAttend}`
                          : `Can skip ${split.canMiss}`
                      }
                      tone={split.mustAttend === null ? "danger" : split.mustAttend > 0 ? "warning" : "success"}
                    />
                  )}
                </div>
              </div>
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
              <strong>75% Attendance Rule:</strong> Aditya University checks overall and subject-wise attendance
              against the <strong>75% threshold</strong> before End-Semester / Mid examinations.
            </p>
            <p style={{ margin: 0, color: "var(--muted-fg)" }}>
              <strong>What-If Calculator:</strong> Tap any course card to simulate attending, skipping, or
              pending On-Duty (OD) approvals and see the exact number of classes you can miss or must attend
              to finish at 75%, 80%, 85%, or 90%.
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

  const proj = projectAttendance(course, attend, skip, od);
  const left = course.upcomingRemaining + course.unposted;
  const split = attendanceGoalSplit(goal, course.attended, course.held, left);
  const resetActive = attend > 0 || skip > 0 || od > 0;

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
                borderRadius: "calc(20px * var(--corner-scale))",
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
                <span style={{ fontWeight: 700, fontSize: 14 }}>What if</span>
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
              <div style={{ fontSize: 12, opacity: 0.85 }}>
                Using {course.attended} of {course.held} classes
                {course.unposted > 0 ? ` · ${course.unposted} not posted` : ""}
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10, margin: "6px 0 10px" }}>
                <span className="nums" style={{ fontSize: 44, fontWeight: 800, lineHeight: 1 }}>
                  {proj.label}%
                </span>
                {proj.deltaLabel && (
                  <StatusChip label={proj.deltaLabel} tone={proj.safe ? "success" : "danger"} />
                )}
              </div>
              <AttendanceLine
                percent={proj.percent}
                color={proj.safe ? "var(--success)" : "var(--danger)"}
                height={12}
              />
            </div>

            <SectionCard>
              <StepperRow label="Attend classes" value={attend} onChange={setAttend} />
              <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: "10px 0" }} />
              <StepperRow label="Skip classes" value={skip} onChange={setSkip} />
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

            <SectionCard title={`To finish at ${goal}%`} subtitle={`${left} classes remaining · best possible ${Math.floor(split.bestPercent)}%`}>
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
                    setSkip(split.canMiss);
                    setOd(0);
                  }}
                >
                  Try it ({split.mustAttend} attend, {split.canMiss} skip)
                </button>
              )}
            </SectionCard>
          </>
        ) : (
          <SectionCard title="Recent Class History">
            {course.history.length === 0 ? (
              <div style={{ fontSize: 13, color: "var(--muted-fg)" }}>No class logs recorded yet.</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {course.history.map((h, i) => (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      fontSize: 13,
                    }}
                  >
                    <div>
                      <div className="nums" style={{ fontWeight: 600 }}>{h.date}</div>
                      {h.topic && <div style={{ fontSize: 11.5, color: "var(--muted-fg)" }}>{h.topic}</div>}
                    </div>
                    <StatusChip
                      label={h.status === "P" ? "Present" : h.status === "OD" ? "On Duty" : "Absent"}
                      tone={h.status === "P" ? "success" : h.status === "OD" ? "accent" : "danger"}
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
  max = 40,
  onChange,
}: {
  label: string;
  value: number;
  max?: number;
  onChange: (n: number) => void;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <span style={{ fontWeight: 600, fontSize: 14 }}>{label}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button
          className="icon-btn"
          onClick={() => onChange(Math.max(0, value - 1))}
          disabled={value <= 0}
        >
          <Minus size={16} />
        </button>
        <span className="nums" style={{ minWidth: 24, textAlign: "center", fontWeight: 700 }}>
          {value}
        </span>
        <button
          className="icon-btn tonal"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
        >
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
}

function SkipDaysPlannerModal({ onClose }: { onClose: () => void }) {
  const { snapshot } = useApp();
  const [daysOff, setDaysOff] = useState(1);

  return (
    <ModalSheet title="Plan days to skip" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <SectionCard title="Simulate missing full days" subtitle="Estimates impact using your weekly timetable periods">
          <StepperRow label="Days to skip" value={daysOff} max={10} onChange={setDaysOff} />
        </SectionCard>
        {snapshot.attendance.map((c) => {
          const perDay = Math.max(1, Math.round(snapshot.timetable.filter((t) => t.courseCode === c.code).length / 5));
          const extraMissed = perDay * daysOff;
          const proj = projectAttendance(c, 0, extraMissed, 0);
          return (
            <div
              key={c.key}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 12px",
                borderRadius: "calc(14px * var(--corner-scale))",
                background: "var(--card)",
                border: "1px solid var(--border)",
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{c.abbr} · {c.name}</div>
                <div style={{ fontSize: 11.5, color: "var(--muted-fg)" }}>
                  +{extraMissed} missed classes ({c.percent.toFixed(1)}% → {proj.label}%)
                </div>
              </div>
              <StatusChip label={`${proj.label}%`} tone={proj.safe ? "success" : "danger"} />
            </div>
          );
        })}
      </div>
    </ModalSheet>
  );
}
