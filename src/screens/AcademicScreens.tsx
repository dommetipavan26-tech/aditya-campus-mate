import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Printer, Ticket } from "lucide-react";
import { requiredSgpaForTargetCgpa } from "../data/adityaAnalytics";
import { useApp } from "../state/appStore";
import {
  AttendanceLine,
  ConnectedChoice,
  SectionCard,
  SemesterPickerBar,
  StatTile,
  StatusChip,
  TopBar,
} from "../components/DesignPrimitives";

/* ─────────────────────────── MARKS SCREEN ─────────────────────────── */

export function MarksScreen() {
  const { settings, snapshot, updateSettings } = useApp();
  const [filter, setFilter] = useState<"all" | "theory" | "lab">("all");
  const [expanded, setExpanded] = useState<string[]>([]);

  const semKey = settings.selectedSemester in snapshot.marksBySemester ? settings.selectedSemester : "sem4";
  const courses = snapshot.marksBySemester[semKey] ?? [];
  const filtered = useMemo(() => {
    if (filter === "theory") return courses.filter((c) => !c.isLab);
    if (filter === "lab") return courses.filter((c) => c.isLab);
    return courses;
  }, [courses, filter]);

  return (
    <>
      <TopBar title="Marks" showBack={false} />
      <div className="screen-scroll">
        <SemesterPickerBar
          value={semKey}
          onChange={(id) => updateSettings({ selectedSemester: id })}
        />

        <ConnectedChoice
          options={[
            { id: "all", label: "All", badge: courses.length },
            { id: "theory", label: "Theory", badge: courses.filter((c) => !c.isLab).length },
            { id: "lab", label: "Lab", badge: courses.filter((c) => c.isLab).length },
          ]}
          value={filter}
          onChange={setFilter}
        />

        {filtered.length === 0 ? (
          <SectionCard
            title="No internal marks posted yet"
            subtitle="StudentMarksReport.aspx shows IE-I, IE-2, L.A, D.D, L.T, and CIE once faculty upload scores."
          />
        ) : (
          filtered.map((c) => {
            const isOpen = expanded.includes(c.code);
            const assessedWeight = c.assessments.reduce(
              (s, a) => (a.scored !== null ? s + a.weightage : s),
              0
            );
            const weightedSum = c.assessments.reduce(
              (s, a) => (a.weightedScored !== null ? s + a.weightedScored : s),
              0
            );
            const pct = assessedWeight > 0 ? (weightedSum / assessedWeight) * 100 : 0;

            return (
              <SectionCard
                key={c.code}
                onClick={() =>
                  setExpanded((prev) =>
                    prev.includes(c.code) ? prev.filter((x) => x !== c.code) : [...prev, c.code]
                  )
                }
                title={`${c.abbr} · ${c.name}`}
                subtitle={`${c.code} · ${c.assessments.length} components`}
                right={
                  settings.calculatedInsights && assessedWeight > 0 ? (
                    <StatusChip
                      label={`${weightedSum.toFixed(1)} / ${assessedWeight}`}
                      tone={pct >= 75 ? "success" : pct >= 55 ? "accent" : "warning"}
                    />
                  ) : (
                    <StatusChip label={c.isLab ? "Lab" : "Theory"} tone={c.isLab ? "lab" : "neutral"} />
                  )
                }
              >
                {settings.calculatedInsights && assessedWeight > 0 && (
                  <div style={{ marginBottom: 10 }}>
                    <AttendanceLine
                      percent={pct}
                      color={pct >= 75 ? "var(--success)" : "var(--accent)"}
                      height={8}
                    />
                  </div>
                )}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {c.assessments.map((a) => (
                    <StatusChip
                      key={a.title}
                      label={`${a.title}: ${a.scored !== null ? `${a.scored}/${a.max}` : "Pending"}`}
                      tone={a.scored !== null ? "accent" : "neutral"}
                    />
                  ))}
                </div>
                {isOpen && (
                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 10,
                      borderTop: "1px solid var(--border)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                      fontSize: 12.5,
                    }}
                  >
                    {c.assessments.map((a) => (
                      <div
                        key={a.title}
                        style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
                      >
                        <span style={{ fontWeight: 600 }}>
                          {a.title} (weight {a.weightage}%)
                        </span>
                        <span className="nums" style={{ fontWeight: 700 }}>
                          {a.scored !== null
                            ? `${a.scored}/${a.max} → ${a.weightedScored?.toFixed(2)} pts`
                            : "Pending"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>
            );
          })
        )}
      </div>
    </>
  );
}

/* ─────────────────────────── GRADES SCREEN ─────────────────────────── */

export function GradesScreen() {
  const { settings, snapshot } = useApp();
  const [view, setView] = useState<"semester" | "history" | "planner">("semester");
  const [selectedSemId, setSelectedSemId] = useState<string>(
    snapshot.gradeSemesters[0]?.semesterId ?? "sem3"
  );
  const [targetCgpa, setTargetCgpa] = useState<number>(8.2);
  const [plannedCredits, setPlannedCredits] = useState<number>(21);

  const views: { id: "semester" | "history" | "planner"; label: string }[] = settings.calculatedInsights
    ? [
        { id: "semester", label: "Semester" },
        { id: "history", label: "History" },
        { id: "planner", label: "Planner" },
      ]
    : [
        { id: "semester", label: "Semester" },
        { id: "history", label: "History" },
      ];

  const activeView = views.some((v) => v.id === view) ? view : "semester";
  const currentSem =
    snapshot.gradeSemesters.find((g) => g.semesterId === selectedSemId) ??
    snapshot.gradeSemesters[0];

  const plannerResult = useMemo(
    () => requiredSgpaForTargetCgpa(snapshot.gradeSemesters, targetCgpa, plannedCredits),
    [snapshot.gradeSemesters, targetCgpa, plannedCredits]
  );

  const gradeTone = (g: string) => {
    if (g === "S" || g === "A") return "success";
    if (g === "B" || g === "C") return "accent";
    if (g === "D" || g === "E") return "warning";
    return "danger";
  };

  return (
    <>
      <TopBar
        title="Grade Card"
        showBack={false}
        actions={
          <button className="icon-btn tonal" onClick={() => window.print()} title="Print Grade Card">
            <Printer size={18} />
          </button>
        }
      />
      <div className="screen-scroll">
        <ConnectedChoice options={views} value={activeView} onChange={setView} />

        {activeView === "semester" && currentSem && (
          <>
            <div style={{ display: "flex", gap: 6, overflowX: "auto" }}>
              {snapshot.gradeSemesters.map((g) => (
                <button
                  key={g.semesterId}
                  onClick={() => setSelectedSemId(g.semesterId)}
                  className={`test-pill-btn ${g.semesterId === currentSem.semesterId ? "active" : ""}`}
                >
                  {g.semesterName}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <StatTile value={currentSem.sgpa.toFixed(2)} label={`${currentSem.semesterName} SGPA`} tone="accent" />
              <StatTile value={`${currentSem.creditsEarned}`} label="Credits earned" tone="success" />
            </div>

            {currentSem.courses.map((c) => (
              <SectionCard
                key={c.code}
                title={c.name}
                subtitle={`${c.code} · ${c.examMonthYear} · Credits ${c.obtainedCredits}/${c.actualCredits}`}
                right={<StatusChip label={`${c.grade} (${c.gradePoint})`} tone={gradeTone(c.grade)} />}
              />
            ))}
          </>
        )}

        {activeView === "history" && (
          <>
            <div style={{ display: "flex", gap: 8 }}>
              <StatTile value={snapshot.profile.cgpa.toFixed(2)} label="Overall CGPA" tone="accent" />
              <StatTile value={`${snapshot.profile.creditsEarned}`} label="Total credits" tone="success" />
            </div>

            <SectionCard title="SGPA Trend" subtitle="I Sem → III Sem (from ShowStudentExamResult)">
              <CgpaTrendSvg semesters={[...snapshot.gradeSemesters].reverse()} />
            </SectionCard>

            {snapshot.gradeSemesters.map((s) => (
              <SectionCard
                key={s.semesterId}
                title={s.semesterName}
                subtitle={`${s.passed} passed · ${s.failed} failed · ${s.creditsEarned} credits`}
                right={<StatusChip label={`SGPA ${s.sgpa.toFixed(2)}`} tone="accent" />}
              />
            ))}
          </>
        )}

        {activeView === "planner" && settings.calculatedInsights && (
          <>
            <SectionCard title="Target CGPA Planner" subtitle="Calculate the IV-Semester SGPA required for your goal">
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600 }}>
                    <span>Target CGPA</span>
                    <span className="nums">{targetCgpa.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={9.8}
                    step={0.05}
                    value={targetCgpa}
                    onChange={(e) => setTargetCgpa(parseFloat(e.target.value))}
                    style={{ width: "100%" }}
                  />
                </div>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600 }}>
                    <span>IV Semester Credits</span>
                    <span className="nums">{plannedCredits}</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={26}
                    step={1}
                    value={plannedCredits}
                    onChange={(e) => setPlannedCredits(parseInt(e.target.value, 10))}
                    style={{ width: "100%" }}
                  />
                </div>
              </div>
            </SectionCard>

            <div style={{ display: "flex", gap: 8 }}>
              <StatTile
                value={plannerResult.requiredSgpa !== null ? plannerResult.requiredSgpa.toFixed(2) : "–"}
                label="Required SGPA"
                tone={plannerResult.achievable ? "success" : "danger"}
              />
              <StatTile
                value={plannerResult.currentCgpa.toFixed(2)}
                label={`Current (${plannerResult.earnedCredits} cr)`}
                tone="neutral"
              />
            </div>
          </>
        )}
      </div>
    </>
  );
}

function CgpaTrendSvg({
  semesters,
}: {
  semesters: { semesterName: string; sgpa: number }[];
}) {
  if (semesters.length === 0) return null;
  const width = 320;
  const height = 110;
  const padX = 28;
  const padY = 18;
  const minVal = 6;
  const maxVal = 10;

  const points = semesters.map((s, idx) => {
    const x =
      semesters.length === 1
        ? width / 2
        : padX + (idx / (semesters.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((Math.min(maxVal, Math.max(minVal, s.sgpa)) - minVal) / (maxVal - minVal)) * (height - padY * 2);
    return { x, y, ...s };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height + 16}`} style={{ width: "100%", height: 130 }}>
      <polyline
        fill="none"
        stroke="var(--accent)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polyline}
      />
      {points.map((p) => (
        <g key={p.semesterName}>
          <circle cx={p.x} cy={p.y} r="5.5" fill="var(--card)" stroke="var(--accent)" strokeWidth="3" />
          <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--fg)">
            {p.sgpa.toFixed(2)}
          </text>
          <text x={p.x} y={height + 10} textAnchor="middle" fontSize="10.5" fill="var(--muted-fg)">
            {p.semesterName.replace(" Semester", " Sem")}
          </text>
        </g>
      ))}
    </svg>
  );
}

/* ─────────────────────────── EXAMS & HALL TICKET ─────────────────────────── */

export function ExamsScreen() {
  const { snapshot, examSimulated401, setExamSimulated401, showToast } = useApp();
  const [tab, setTab] = useState<"schedule" | "hallticket">("schedule");
  const [examFilter, setExamFilter] = useState<"all" | "IE-I" | "Sem End">("all");
  const [selectedHtId, setSelectedHtId] = useState<string>(snapshot.hallTickets[0]?.id ?? "");

  const papers = useMemo(() => {
    if (examFilter === "all") return snapshot.exams;
    return snapshot.exams.filter((p) => p.examType === examFilter);
  }, [examFilter, snapshot.exams]);

  const activeHt =
    snapshot.hallTickets.find((h) => h.id === selectedHtId) ?? snapshot.hallTickets[0];

  return (
    <>
      <TopBar
        title="Exams & Hall Ticket"
        showBack={false}
        actions={
          <button className="icon-btn tonal" onClick={() => window.print()} title="Print Hall Ticket / Schedule">
            <Printer size={18} />
          </button>
        }
      />
      <div className="screen-scroll">
        <ConnectedChoice
          options={[
            { id: "schedule", label: "Exam Details" },
            { id: "hallticket", label: "Hall Ticket" },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === "schedule" ? (
          <>
            {snapshot.examScheduleBlocked401 ? (
              <SectionCard
                title="Exam timetable not published (HTTP 401)"
                subtitle="Campus Connect's studentexamtimetable.aspx/ShowStudentData returned 401 for this semester/window."
                right={<StatusChip label="401 Fallback" tone="warning" />}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 10 }}>
                  <AlertTriangle size={16} color="var(--warning)" />
                  <span>Graceful fallback active so the app never crashes when exam schedules aren't live yet.</span>
                </div>
                {examSimulated401 && (
                  <button className="vm-btn tonal" onClick={() => setExamSimulated401(false)}>
                    Restore sample schedule
                  </button>
                )}
              </SectionCard>
            ) : (
              <>
                <ConnectedChoice
                  options={[
                    { id: "all", label: "All papers", badge: snapshot.exams.length },
                    { id: "IE-I", label: "IE-I" },
                    { id: "Sem End", label: "Sem End" },
                  ]}
                  value={examFilter}
                  onChange={setExamFilter}
                />

                {papers.map((p) => (
                  <SectionCard
                    key={p.key}
                    title={p.name}
                    subtitle={`${p.code} · ${p.examType} · ${p.session}`}
                    right={<StatusChip label={p.date ?? "Undated"} tone="accent" />}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      <StatusChip label={p.time} />
                      <StatusChip label={`Report ${p.reporting}`} />
                      <StatusChip label={p.venue} tone="lab" />
                      <StatusChip label={`Seat ${p.seat}`} tone="success" />
                    </div>
                  </SectionCard>
                ))}
              </>
            )}
          </>
        ) : (
          <>
            <SectionCard
              title="Select Program / Exam Session"
              subtitle="Mirrors studenthallticket.aspx (#ddlsemester)"
            >
              <select
                value={activeHt?.id ?? ""}
                onChange={(e) => setSelectedHtId(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "calc(12px * var(--corner-scale))",
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                  color: "var(--fg)",
                  fontSize: 13.5,
                  fontWeight: 600,
                }}
              >
                {snapshot.hallTickets.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.programTitle}
                  </option>
                ))}
              </select>
            </SectionCard>

            {activeHt && !activeHt.available ? (
              <SectionCard
                title="Hall ticket not generated yet"
                subtitle={activeHt.programTitle}
                right={<StatusChip label="Not released" tone="warning" />}
              />
            ) : (
              activeHt && (
                <SectionCard
                  title="ADITYA UNIVERSITY · HALL TICKET"
                  subtitle={activeHt.programTitle}
                  right={<Ticket size={20} color="var(--accent)" />}
                >
                  <div style={{ fontSize: 12.5, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 12 }}>
                    <div><strong>Name:</strong> {activeHt.studentName}</div>
                    <div><strong>Roll No:</strong> {activeHt.rollNo}</div>
                    <div><strong>Branch:</strong> {activeHt.branch}</div>
                    <div><strong>Center:</strong> {activeHt.center}</div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {activeHt.papers.map((p) => (
                      <div
                        key={p.sNo}
                        style={{
                          padding: "8px 10px",
                          borderRadius: 10,
                          background: "var(--surface)",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                          fontSize: 12.5,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700 }}>{p.code} · {p.name}</div>
                          <div style={{ color: "var(--muted-fg)", fontSize: 11.5 }}>{p.date} · {p.time}</div>
                        </div>
                        <StatusChip label={p.signatureSlot} tone="accent" />
                      </div>
                    ))}
                  </div>
                  <button
                    className="vm-btn primary"
                    style={{ width: "100%", marginTop: 12 }}
                    onClick={() => {
                      window.print();
                      showToast("Hall ticket print dialog", "Save as PDF from browser print");
                    }}
                  >
                    <Download size={16} /> Download / Print Hall Ticket
                  </button>
                </SectionCard>
              )
            )}
          </>
        )}
      </div>
    </>
  );
}

/* ─────────────────────────── SYLLABUS, LESSON PLAN & COURSES ─────────────────────────── */

export function SyllabusScreen() {
  const { snapshot, showToast } = useApp();
  const [tab, setTab] = useState<"syllabus" | "lesson_plan" | "registered">("syllabus");
  const [selectedCode, setSelectedCode] = useState<string>(snapshot.courses[0]?.code ?? "");

  const selectedCourse =
    snapshot.courses.find((c) => c.code === selectedCode) ?? snapshot.courses[0];

  return (
    <>
      <TopBar title="Syllabus & Courses" showBack={false} />
      <div className="screen-scroll">
        <ConnectedChoice
          options={[
            { id: "syllabus", label: "Syllabus" },
            { id: "lesson_plan", label: "Lesson Plan" },
            { id: "registered", label: "Registered", badge: "21 cr" },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === "syllabus" && (
          <>
            <SectionCard
              title="Regulation AUS25 Syllabus"
              subtitle="Mirrors syllabusdownload.aspx?scrid=36 with per-unit offline summary"
              right={
                <a
                  href={selectedCourse?.downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="vm-btn tonal"
                  style={{ textDecoration: "none", padding: "7px 12px" }}
                  onClick={() => showToast("Opening Campus Connect download", "Requires active AUS login session")}
                >
                  <Download size={15} /> Official PDF
                </a>
              }
            />
            {snapshot.courses.map((c) => (
              <SectionCard
                key={c.code}
                title={`${c.abbr} · ${c.name}`}
                subtitle={`${c.code} · ${c.credits} Credits · ${c.faculty}`}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {c.units.map((u) => (
                    <div
                      key={u.title}
                      style={{
                        padding: "8px 10px",
                        borderRadius: 10,
                        background: "var(--surface)",
                        fontSize: 12.5,
                      }}
                    >
                      <div style={{ fontWeight: 700 }}>{u.title}</div>
                      <div style={{ color: "var(--muted-fg)", fontSize: 12 }}>{u.summary}</div>
                    </div>
                  ))}
                </div>
              </SectionCard>
            ))}
          </>
        )}

        {tab === "lesson_plan" && (
          <>
            <SectionCard title="Subject Lesson Plan" subtitle="Mirrors lpreport.aspx (#ddlSubject)">
              <select
                value={selectedCode}
                onChange={(e) => setSelectedCode(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "calc(12px * var(--corner-scale))",
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                  color: "var(--fg)",
                  fontSize: 13.5,
                  fontWeight: 600,
                }}
              >
                {snapshot.courses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} - {c.name}
                  </option>
                ))}
              </select>
            </SectionCard>

            {selectedCourse?.lessonPlan.map((topic) => (
              <SectionCard
                key={topic.slNo}
                title={`${topic.unit} · ${topic.topic}`}
                subtitle={`Planned: ${topic.plannedDate}${topic.completedDate ? ` · Done: ${topic.completedDate}` : ""}`}
                right={
                  <StatusChip
                    label={topic.status}
                    tone={
                      topic.status === "Completed"
                        ? "success"
                        : topic.status === "Ongoing"
                        ? "accent"
                        : "neutral"
                    }
                  />
                }
              />
            ))}
          </>
        )}

        {tab === "registered" && (
          <>
            <SectionCard
              title="IV Semester Course Registration"
              subtitle="Mirrors studentcourseregistration.aspx (Total Credits: 21)"
              right={<StatusChip label="21 Credits" tone="success" />}
            />
            {snapshot.courses.map((c, idx) => (
              <SectionCard
                key={c.code}
                title={`${idx + 1}. ${c.name}`}
                subtitle={`${c.code} · ${c.faculty} · ${c.room}`}
                right={<StatusChip label={`${c.credits} cr`} tone="accent" />}
              />
            ))}
            <SectionCard
              title="Additional Registered Courses"
              subtitle="From Campus Connect Course Registration list"
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>CRT-APT · Campus Recruitment Training (Aptitude)</span>
                  <CheckCircle2 size={16} color="var(--success)" />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>2501AC03 · Audit / Mandatory Course</span>
                  <CheckCircle2 size={16} color="var(--success)" />
                </div>
              </div>
            </SectionCard>
          </>
        )}
      </div>
    </>
  );
}
