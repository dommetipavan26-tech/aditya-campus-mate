import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Download,
  FlaskConical,
  GraduationCap,
  History,
  Layers,
  Minus,
  Plus,
  Printer,
  SlidersHorizontal,
  Sparkles,
  Ticket,
  X,
} from "lucide-react";
import { requiredSgpaForTargetCgpa } from "../data/adityaAnalytics";
import { AdityaPortalSnapshot, MarksCourse } from "../data/adityaTypes";
import { useApp } from "../state/appStore";
import {
  ConnectedChoice,
  HeroWatermark,
  KindChip,
  ModalSheet,
  SectionCard,
  StatTile,
  StatusChip,
  TopBar,
} from "../components/DesignPrimitives";

const GRADE_POINTS: Record<string, number> = {
  S: 10,
  A: 9,
  B: 8,
  C: 7,
  D: 6,
  E: 5,
  F: 0,
};

const GRADE_OPTIONS = ["S", "A", "B", "C", "D", "E", "F"] as const;

function bandTone(pct: number): "success" | "accent" | "warning" | "danger" {
  if (pct >= 80) return "success";
  if (pct >= 60) return "accent";
  if (pct >= 40) return "warning";
  return "danger";
}

function toneCssVar(tone: "success" | "accent" | "warning" | "danger"): {
  base: string;
  subtle: string;
  onSubtle: string;
} {
  return {
    base: `var(--${tone})`,
    subtle: `var(--${tone}-subtle)`,
    onSubtle: `var(--on-${tone}-subtle)`,
  };
}

function letterFromGpa(gpa: number): string {
  if (gpa >= 9.2) return "S";
  if (gpa >= 8.2) return "A";
  if (gpa >= 7.2) return "B";
  if (gpa >= 6.2) return "C";
  if (gpa >= 5.2) return "D";
  return "F";
}

function WeightBar({ course }: { course: MarksCourse }) {
  const totalDefined = course.assessments.reduce((s, a) => s + a.weightage, 0);
  const scaleTotal = Math.max(100, totalDefined || 100);
  const assessedParts = course.assessments.filter((a) => a.scored !== null || a.status === "Absent");
  const assessedWidthPct = assessedParts.reduce((s, a) => s + (a.weightage / scaleTotal) * 100, 0);

  return (
    <div
      style={{
        width: "100%",
        height: 12,
        borderRadius: 999,
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        gap: 2,
        background: "transparent",
      }}
    >
      {assessedParts.map((a) => {
        const wPct = (a.weightage / scaleTotal) * 100;
        const fillRatio =
          a.weightedScored !== null && a.weightage > 0
            ? Math.min(1, Math.max(0, a.weightedScored / a.weightage))
            : a.scored !== null && a.max > 0
              ? Math.min(1, Math.max(0, a.scored / a.max))
              : 0;
        const pct = fillRatio * 100;
        const t = toneCssVar(a.status === "Absent" ? "danger" : bandTone(pct));

        return (
          <div
            key={a.title}
            title={`${a.title}: ${a.scored !== null ? `${a.scored}/${a.max}` : a.status}`}
            style={{
              width: `${wPct}%`,
              height: "100%",
              borderRadius: 3,
              background: `color-mix(in srgb, ${t.base} 24%, transparent)`,
              overflow: "hidden",
              position: "relative",
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: `${Math.round(fillRatio * 100)}%`,
                height: "100%",
                borderRadius: 3,
                background: t.base,
                transition: "width var(--motion-duration) ease",
              }}
            />
          </div>
        );
      })}
      {assessedWidthPct < 100 && (
        <div
          style={{
            flex: 1,
            height: "100%",
            borderRadius: 3,
            background: "var(--surface-high)",
          }}
        />
      )}
    </div>
  );
}

function ordinalSemesterLabel(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th Semester`;
  switch (n % 10) {
    case 1:
      return `${n}st Semester`;
    case 2:
      return `${n}nd Semester`;
    case 3:
      return `${n}rd Semester`;
    default:
      return `${n}th Semester`;
  }
}

const ROMAN_SEM_MAP: Record<string, number> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
};

function parseSemesterNumber(raw: string, defaultNum = 4): number | null {
  const s = raw.trim();
  if (!s) return null;
  if (/^sem_?cur$/i.test(s)) return defaultNum;
  const digitMatch = s.match(/(\d+)/);
  if (digitMatch) {
    const n = parseInt(digitMatch[1], 10);
    if (n >= 1 && n <= 12) return n;
  }
  const romanMatch = s.toUpperCase().match(/\b(VIII|VII|VI|IV|V|III|II|I)\b/);
  if (romanMatch && ROMAN_SEM_MAP[romanMatch[1]]) {
    return ROMAN_SEM_MAP[romanMatch[1]];
  }
  return null;
}

function buildSemesterOptions(snapshot: AdityaPortalSnapshot): Array<{ num: number; label: string }> {
  const nums = new Set<number>([1, 2, 3, 4]);
  for (const g of snapshot.gradeSemesters) {
    const n = parseSemesterNumber(g.semesterId) ?? parseSemesterNumber(g.semesterName);
    if (n) nums.add(n);
  }
  for (const key of Object.keys(snapshot.marksBySemester)) {
    const n = parseSemesterNumber(key);
    if (n) nums.add(n);
  }
  return Array.from(nums)
    .sort((a, b) => b - a)
    .map((num) => ({ num, label: ordinalSemesterLabel(num) }));
}

function ScreenSemesterDropdown({
  selectedNum,
  defaultNum = 4,
  options,
  onSelect,
}: {
  selectedNum: number;
  defaultNum?: number;
  options: Array<{ num: number; label: string }>;
  onSelect: (num: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const currentLabel = ordinalSemesterLabel(selectedNum);
  const defaultLabel = ordinalSemesterLabel(defaultNum);

  return (
    <>
      <div style={{ display: "flex", alignItems: "center" }}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "6px 10px 6px 4px",
            borderRadius: 10,
            border: "none",
            background: "transparent",
            color: "var(--fg)",
            fontSize: 15,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <span>{currentLabel}</span>
          <ChevronDown size={16} style={{ color: "var(--muted-fg)" }} />
        </button>
      </div>

      {open && (
        <ModalSheet title="Show semester" onClose={() => setOpen(false)}>
          <p style={{ margin: "-6px 0 14px", fontSize: 13, color: "var(--muted-fg)", lineHeight: 1.4 }}>
            Only changes this screen. Other screens stay on {defaultLabel}.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {options.map((opt) => {
              const active = opt.num === selectedNum;
              return (
                <button
                  key={opt.num}
                  type="button"
                  onClick={() => {
                    onSelect(opt.num);
                    setOpen(false);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    width: "100%",
                    padding: "12px 14px",
                    borderRadius: 14,
                    border: `1.5px solid ${active ? "var(--fg)" : "var(--border)"}`,
                    background: active ? "var(--surface-high)" : "var(--card)",
                    color: "var(--fg)",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span
                      className="nums"
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 999,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 13,
                        fontWeight: 800,
                        background: active ? "var(--fg)" : "var(--surface-high)",
                        color: active ? "var(--bg)" : "var(--muted-fg)",
                        flexShrink: 0,
                      }}
                    >
                      {opt.num}
                    </span>
                    <span style={{ fontSize: 15, fontWeight: 700 }}>{opt.label}</span>
                  </div>
                  {active && <Check size={18} style={{ color: "var(--fg)", flexShrink: 0 }} />}
                </button>
              );
            })}
          </div>
        </ModalSheet>
      )}
    </>
  );
}

function EmptySemesterState({ message }: { message: string }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "72px 24px",
        textAlign: "center",
        gap: 16,
      }}
    >
      <div
        style={{
          position: "relative",
          width: 68,
          height: 68,
          borderRadius: 999,
          border: "1.5px dashed var(--border)",
          background: "var(--surface-high)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--muted-fg)",
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 4,
            width: 6,
            height: 6,
            borderRadius: 999,
            background: "var(--danger, var(--accent))",
          }}
        />
        <ClipboardList size={26} />
      </div>
      <div style={{ fontSize: 16, fontWeight: 600, color: "var(--fg)" }}>{message}</div>
    </div>
  );
}

/* ─────────────────────────── MARKS SCREEN ─────────────────────────── */

export function MarksScreen() {
  const { settings, snapshot } = useApp();
  const [filter, setFilter] = useState<"all" | "theory" | "lab">("all");
  const [expanded, setExpanded] = useState<string[]>([]);
  const defaultSemNum = 4;
  const [selectedSemNum, setSelectedSemNum] = useState<number>(defaultSemNum);
  const semesterOptions = useMemo(() => buildSemesterOptions(snapshot), [snapshot]);

  const courses = useMemo(() => {
    for (const [key, list] of Object.entries(snapshot.marksBySemester)) {
      const n = parseSemesterNumber(key, defaultSemNum);
      if (n === selectedSemNum) return list;
    }
    return [];
  }, [snapshot.marksBySemester, selectedSemNum]);

  const labCount = courses.filter((c) => c.isLab).length;
  const filtered = useMemo(() => {
    if (filter === "theory") return courses.filter((c) => !c.isLab);
    if (filter === "lab") return courses.filter((c) => c.isLab);
    return courses;
  }, [courses, filter]);

  return (
    <>
      <TopBar title="Marks" showBack={false} />
      <div className="screen-scroll">
        <ScreenSemesterDropdown
          selectedNum={selectedSemNum}
          defaultNum={defaultSemNum}
          options={semesterOptions}
          onSelect={setSelectedSemNum}
        />

        {courses.length > 0 && (
          <ConnectedChoice
            options={[
              { id: "all", label: "All", icon: Layers, badge: courses.length },
              { id: "theory", label: "Theory", icon: BookOpen, badge: courses.length - labCount },
              { id: "lab", label: "Lab", icon: FlaskConical, badge: labCount },
            ]}
            value={filter}
            onChange={setFilter}
          />
        )}

        {filtered.length === 0 ? (
          <EmptySemesterState message="No marks yet" />
        ) : (
          filtered.map((c) => {
            const isOpen = expanded.includes(c.code);
            const totalWeight = c.assessments.reduce((s, a) => s + a.weightage, 0);
            const assessedWeight = c.assessments.reduce(
              (s, a) => (a.scored !== null || a.status === "Absent" ? s + a.weightage : s),
              0
            );
            const weightedSum = c.assessments.reduce(
              (s, a) => (a.weightedScored !== null ? s + a.weightedScored : s),
              0
            );
            const toCome = Math.max(0, totalWeight - assessedWeight);
            const pct = assessedWeight > 0 ? (weightedSum / assessedWeight) * 100 : 0;
            const latest = [...c.assessments].reverse().find((a) => a.scored !== null);

            return (
              <SectionCard
                key={c.code}
                onClick={() =>
                  setExpanded((prev) =>
                    prev.includes(c.code) ? prev.filter((x) => x !== c.code) : [...prev, c.code]
                  )
                }
              >
                {/* Top Header Row matching MarksCard.kt */}
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 16, lineHeight: 1.25 }}>{c.name}</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
                      <KindChip isLab={c.isLab} />
                      <span className="nums" style={{ fontSize: 12, color: "var(--muted-fg)", fontWeight: 600 }}>
                        {c.code}
                      </span>
                    </div>
                  </div>

                  {settings.calculatedInsights && assessedWeight > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", flexShrink: 0 }}>
                      <div className="nums" style={{ fontSize: 21, fontWeight: 800, lineHeight: 1.1 }}>
                        <span>{weightedSum.toFixed(1)}</span>
                        <span style={{ color: "var(--muted-fg)", fontWeight: 600 }}> / {assessedWeight}</span>
                      </div>
                      <div style={{ marginTop: 5 }}>
                        <StatusChip label={`${Math.round(pct)}%`} tone={bandTone(pct)} />
                      </div>
                    </div>
                  )}
                </div>

                {/* Multi-Segment WeightBar */}
                {settings.calculatedInsights && (
                  <div style={{ margin: "12px 0" }}>
                    <WeightBar course={c} />
                  </div>
                )}

                {/* Bottom Highlights & Collapse Line */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    fontSize: 12.5,
                    color: "var(--muted-fg)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                    {settings.calculatedInsights ? (
                      latest ? (
                        <>
                          <Sparkles size={14} color={`var(--${bandTone((latest.scored! / latest.max) * 100)})`} />
                          <span
                            className="nums"
                            style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                          >
                            {latest.title} · {latest.scored} / {latest.max}
                          </span>
                        </>
                      ) : (
                        <span>No marks yet</span>
                      )
                    ) : (
                      <span>{c.assessments.length} components</span>
                    )}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                    {settings.calculatedInsights && (
                      <span className="nums" style={{ fontSize: 12, fontWeight: 600 }}>
                        {toCome > 0 ? `${toCome} to come` : "All assessed"}
                      </span>
                    )}
                    <ChevronDown
                      size={16}
                      style={{
                        transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                        transition: "transform var(--motion-duration) ease",
                      }}
                    />
                  </div>
                </div>

                {/* Expanded Component Details */}
                {isOpen && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: 12,
                      borderRadius: "calc(16px * var(--corner-scale))",
                      background: "var(--surface-high)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      fontSize: 12.5,
                    }}
                  >
                    {c.assessments.map((a) => (
                      <div
                        key={a.title}
                        style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}
                      >
                        <span style={{ fontWeight: 700 }}>
                          {a.title}{" "}
                          <span style={{ color: "var(--muted-fg)", fontWeight: 500 }}>({a.weightage}% wt)</span>
                        </span>
                        <span className="nums" style={{ fontWeight: 700 }}>
                          {a.scored !== null ? (
                            <>
                              {a.scored}/{a.max}{" "}
                              <span style={{ color: "var(--accent)" }}>→ {a.weightedScored?.toFixed(2)} pts</span>
                            </>
                          ) : (
                            <span style={{ color: "var(--muted-fg)" }}>{a.status}</span>
                          )}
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

/* ─────────────────────────── GRADES & TARGET CGPA PLANNER ─────────────────────────── */

interface PlannerRow {
  id: string;
  code: string;
  name: string;
  credits: number;
  grade: (typeof GRADE_OPTIONS)[number];
}

export function GradesScreen() {
  const { settings, snapshot } = useApp();
  const [view, setView] = useState<"semester" | "history" | "planner">("semester");
  const defaultSemNum = 4;
  const [selectedSemNum, setSelectedSemNum] = useState<number>(defaultSemNum);
  const semesterOptions = useMemo(() => buildSemesterOptions(snapshot), [snapshot]);
  const [targetCgpa, setTargetCgpa] = useState<number>(8.75);
  const [baseCgpaInput, setBaseCgpaInput] = useState<string>(snapshot.profile.cgpa.toFixed(2));
  const [baseCreditsInput, setBaseCreditsInput] = useState<string>(String(snapshot.profile.creditsEarned || 62));
  const [editingBase, setEditingBase] = useState(false);

  const [plannerRows, setPlannerRows] = useState<PlannerRow[]>(() =>
    snapshot.courses.map((c, i) => ({
      id: `${c.code}-${i}`,
      code: c.code,
      name: c.name,
      credits: c.credits || 3,
      grade: i % 2 === 0 ? "S" : "A",
    }))
  );

  const loadSemesterIntoPlanner = () => {
    setPlannerRows(
      snapshot.courses.map((c, i) => ({
        id: `${c.code}-${i}-${Date.now()}`,
        code: c.code,
        name: c.name,
        credits: c.credits || 3,
        grade: i % 2 === 0 ? "S" : "A",
      }))
    );
  };

  const views: { id: "semester" | "history" | "planner"; label: string; icon: typeof GraduationCap }[] =
    settings.calculatedInsights
      ? [
          { id: "semester", label: "Semester", icon: GraduationCap },
          { id: "history", label: "History", icon: History },
          { id: "planner", label: "Planner", icon: SlidersHorizontal },
        ]
      : [
          { id: "semester", label: "Semester", icon: GraduationCap },
          { id: "history", label: "History", icon: History },
        ];

  const activeView = views.some((v) => v.id === view) ? view : "semester";
  const currentSem = useMemo(
    () =>
      snapshot.gradeSemesters.find(
        (g) =>
          (parseSemesterNumber(g.semesterId, defaultSemNum) ??
            parseSemesterNumber(g.semesterName, defaultSemNum)) === selectedSemNum
      ),
    [snapshot.gradeSemesters, selectedSemNum]
  );

  const semCredits = plannerRows.reduce((s, r) => s + r.credits, 0);
  const semPoints = plannerRows.reduce((s, r) => s + r.credits * (GRADE_POINTS[r.grade] ?? 0), 0);
  const semGpa = semCredits > 0 ? semPoints / semCredits : 0;

  const baseCgpaNum = parseFloat(baseCgpaInput);
  const baseCreditsNum = parseFloat(baseCreditsInput);
  const hasBase = Number.isFinite(baseCgpaNum) && Number.isFinite(baseCreditsNum) && baseCreditsNum > 0;
  const projectedCgpa =
    hasBase && semCredits > 0
      ? (baseCgpaNum * baseCreditsNum + semPoints) / (baseCreditsNum + semCredits)
      : hasBase
        ? baseCgpaNum
        : null;
  const cgpaDelta = projectedCgpa !== null && hasBase ? projectedCgpa - baseCgpaNum : 0;

  const plannerNeeded = useMemo(() => {
    if (!hasBase || semCredits <= 0) {
      return requiredSgpaForTargetCgpa(snapshot.gradeSemesters, targetCgpa, semCredits || 21);
    }
    const req = (targetCgpa * (baseCreditsNum + semCredits) - baseCgpaNum * baseCreditsNum) / semCredits;
    return {
      currentCgpa: baseCgpaNum,
      earnedCredits: baseCreditsNum,
      requiredSgpa: Math.round(req * 100) / 100,
      achievable: req <= 10,
    };
  }, [hasBase, semCredits, targetCgpa, baseCreditsNum, baseCgpaNum, snapshot.gradeSemesters]);

  const gradeBadgeTone = (g: string): "success" | "accent" | "warning" | "danger" => {
    if (g === "S" || g === "A") return "success";
    if (g === "B" || g === "C") return "accent";
    if (g === "D" || g === "E") return "warning";
    return "danger";
  };

  const ringStrokeTone = gradeBadgeTone(letterFromGpa(semGpa));
  const ringStrokeColor = `var(--${ringStrokeTone === "success" ? "lab" : ringStrokeTone})`;
  const ringCircumference = 2 * Math.PI * 42;
  const ringDashOffset = ringCircumference * (1 - Math.min(1, Math.max(0, semGpa / 10)));

  return (
    <>
      <TopBar
        title="Grades"
        showBack={false}
        actions={
          <button
            className="icon-btn hide-on-mobile"
            style={{ borderRadius: 999 }}
            onClick={() => window.print()}
            title="Print Grade Card"
          >
            <Printer size={17} />
          </button>
        }
      />
      <div className="screen-scroll">
        <ConnectedChoice options={views} value={activeView} onChange={setView} />

        {activeView === "semester" && (
          <>
            <ScreenSemesterDropdown
              selectedNum={selectedSemNum}
              defaultNum={defaultSemNum}
              options={semesterOptions}
              onSelect={setSelectedSemNum}
            />

            {!currentSem || currentSem.courses.length === 0 ? (
              <EmptySemesterState message="No grades yet" />
            ) : (
              <>
                <div style={{ display: "flex", gap: 8 }}>
                  <StatTile value={currentSem.sgpa.toFixed(2)} label={`${ordinalSemesterLabel(selectedSemNum)} SGPA`} tone="accent" />
                  <StatTile value={`${currentSem.creditsEarned}`} label="Credits earned" tone="success" />
                </div>

                {currentSem.courses.map((c) => (
                  <SectionCard
                    key={c.code}
                    title={c.name}
                    subtitle={`${c.code} · ${c.examMonthYear} · Credits ${c.obtainedCredits}/${c.actualCredits}`}
                    right={<StatusChip label={`${c.grade} (${c.gradePoint})`} tone={gradeBadgeTone(c.grade)} />}
                  />
                ))}
              </>
            )}
          </>
        )}

        {activeView === "history" && (
          <>
            <div style={{ display: "flex", gap: 8 }}>
              <StatTile value={snapshot.profile.cgpa.toFixed(2)} label="Overall CGPA" tone="accent" />
              <StatTile value={`${snapshot.profile.creditsEarned}`} label="Total credits" tone="success" />
            </div>

            <SectionCard title="SGPA Trend" subtitle="ShowStudentExamResult history">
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
            {/* Connected Accent Summary + Target Stack (PlannerView.kt) */}
            <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <SectionCard
                className="attached-top"
                style={{
                  background: "var(--accent-subtle)",
                  color: "var(--on-accent-subtle)",
                  borderColor: "transparent",
                  padding: 18,
                }}
              >
                <HeroWatermark />
                <div style={{ display: "flex", alignItems: "center", gap: 16, position: "relative", zIndex: 1 }}>
                  {/* Circular 104px Scalloped Gauge Ring */}
                  <div style={{ position: "relative", width: 102, height: 102, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <svg viewBox="0 0 100 100" style={{ width: "100%", height: "100%", transform: "rotate(-90deg)" }}>
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke={`color-mix(in srgb, ${ringStrokeColor} 28%, transparent)`}
                        strokeWidth="7"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke={ringStrokeColor}
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                        style={{ transition: "stroke-dashoffset var(--motion-duration) ease" }}
                      />
                    </svg>
                    <span className="nums" style={{ position: "absolute", fontSize: 22, fontWeight: 800, color: "var(--fg)" }}>
                      {semGpa.toFixed(2)}
                    </span>
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, opacity: 0.85 }}>Semester GPA</div>
                    <div className="nums" style={{ fontSize: 13.5, fontWeight: 700, marginTop: 2 }}>
                      {plannerRows.length} {plannerRows.length === 1 ? "course" : "courses"} · {semCredits} credits
                    </div>

                    <div style={{ fontSize: 12, fontWeight: 600, opacity: 0.85, marginTop: 12 }}>Projected CGPA</div>
                    {projectedCgpa === null ? (
                      <div style={{ fontSize: 18, fontWeight: 700 }}>—</div>
                    ) : (
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                        <span className="nums" style={{ fontSize: 15, opacity: 0.88 }}>
                          {baseCgpaNum.toFixed(2)} →
                        </span>
                        <span className="nums" style={{ fontSize: 20, fontWeight: 800, color: "var(--fg)" }}>
                          {projectedCgpa.toFixed(2)}
                        </span>
                        {Math.abs(cgpaDelta) >= 0.005 && (
                          <StatusChip
                            label={`${cgpaDelta > 0 ? "+" : "−"}${Math.abs(cgpaDelta).toFixed(2)}`}
                            tone={cgpaDelta > 0 ? "success" : "danger"}
                          />
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Base CGPA Edit Row */}
                <button
                  onClick={() => setEditingBase((v) => !v)}
                  style={{
                    width: "100%",
                    marginTop: 14,
                    padding: 0,
                    border: "none",
                    background: "transparent",
                    color: "inherit",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    cursor: "pointer",
                    fontSize: 12.5,
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, opacity: 0.88 }}>
                    <History size={14} />
                    CGPA {baseCgpaInput || "0"} over {baseCreditsInput || "0"} credits
                  </span>
                  <span style={{ fontWeight: 700, color: "var(--accent)" }}>{editingBase ? "Done" : "Edit"}</span>
                </button>

                {editingBase && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 10 }}>
                    <label style={{ fontSize: 11.5, fontWeight: 600 }}>
                      Current CGPA
                      <input
                        value={baseCgpaInput}
                        onChange={(e) => setBaseCgpaInput(e.target.value)}
                        style={{
                          width: "100%",
                          marginTop: 4,
                          padding: "8px 10px",
                          borderRadius: 12,
                          border: "1px solid var(--border)",
                          background: "var(--bg)",
                          color: "var(--fg)",
                        }}
                      />
                    </label>
                    <label style={{ fontSize: 11.5, fontWeight: 600 }}>
                      Completed credits
                      <input
                        value={baseCreditsInput}
                        onChange={(e) => setBaseCreditsInput(e.target.value)}
                        style={{
                          width: "100%",
                          marginTop: 4,
                          padding: "8px 10px",
                          borderRadius: 12,
                          border: "1px solid var(--border)",
                          background: "var(--bg)",
                          color: "var(--fg)",
                        }}
                      />
                    </label>
                  </div>
                )}
              </SectionCard>

              {/* Target CGPA Stepper Card (TargetCard in PlannerView.kt) */}
              <SectionCard className="attached-bottom">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "var(--muted-fg)" }}>Target CGPA</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <button
                      className="icon-btn"
                      onClick={() => setTargetCgpa((t) => Math.max(5, Number((t - 0.05).toFixed(2))))}
                      disabled={targetCgpa <= 5}
                      aria-label="Lower target CGPA"
                    >
                      <Minus size={15} />
                    </button>
                    <span className="nums" style={{ minWidth: 52, textAlign: "center", fontSize: 19, fontWeight: 800 }}>
                      {targetCgpa.toFixed(2)}
                    </span>
                    <button
                      className="icon-btn tonal"
                      onClick={() => setTargetCgpa((t) => Math.min(10, Number((t + 0.05).toFixed(2))))}
                      disabled={targetCgpa >= 10}
                      aria-label="Raise target CGPA"
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>
                <div className="nums" style={{ fontSize: 13, color: "var(--muted-fg)", marginTop: 6 }}>
                  {plannerNeeded.requiredSgpa !== null ? (
                    plannerNeeded.requiredSgpa <= semGpa ? (
                      <span style={{ color: "var(--success)", fontWeight: 700 }}>Your current plan gets you there</span>
                    ) : plannerNeeded.achievable ? (
                      <>
                        Needs a <strong style={{ color: "var(--fg)" }}>{plannerNeeded.requiredSgpa.toFixed(2)}</strong> semester GPA
                      </>
                    ) : (
                      <span style={{ color: "var(--danger)", fontWeight: 700 }}>
                        Out of reach this semester (needs {plannerNeeded.requiredSgpa.toFixed(2)})
                      </span>
                    )
                  ) : (
                    "Enter credits below to calculate"
                  )}
                </div>
              </SectionCard>
            </div>

            {/* Courses Header & Interactive Grade Rows */}
            <div className="list-group-header" style={{ paddingLeft: 2, paddingRight: 2 }}>
              <span style={{ color: "var(--fg)", fontSize: 14 }}>Courses</span>
              <button
                className="vm-btn ghost"
                style={{ padding: "4px 8px", fontSize: 12 }}
                onClick={loadSemesterIntoPlanner}
              >
                <CalendarDays size={14} /> Current semester
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {plannerRows.map((row, idx) => (
                <SectionCard
                  key={row.id}
                  className={
                    plannerRows.length === 1
                      ? undefined
                      : idx === 0
                        ? "attached-top"
                        : idx === plannerRows.length - 1
                          ? "attached-bottom"
                          : "attached-mid"
                  }
                >
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                    <div style={{ fontWeight: 700, fontSize: 14.5 }}>{row.name || `Course ${idx + 1}`}</div>
                    {plannerRows.length > 1 && (
                      <button
                        className="icon-btn plain"
                        style={{ width: 28, height: 28 }}
                        onClick={() => setPlannerRows((prev) => prev.filter((r) => r.id !== row.id))}
                        aria-label="Remove course"
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
                    <span className="nums" style={{ fontSize: 12, color: "var(--muted-fg)", fontWeight: 600 }}>
                      {row.code}
                    </span>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <button
                        className="icon-btn"
                        style={{ width: 30, height: 30 }}
                        disabled={row.credits <= 0.5}
                        onClick={() =>
                          setPlannerRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, credits: Math.max(0.5, r.credits - 0.5) } : r
                            )
                          )
                        }
                      >
                        <Minus size={14} />
                      </button>
                      <span className="nums" style={{ minWidth: 42, textAlign: "center", fontWeight: 700, fontSize: 13 }}>
                        {row.credits} cr
                      </span>
                      <button
                        className="icon-btn"
                        style={{ width: 30, height: 30 }}
                        onClick={() =>
                          setPlannerRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, credits: Math.min(30, r.credits + 0.5) } : r
                            )
                          )
                        }
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>

                  {/* 7-Button Connected Grade Strip (PlanCourseCard.kt) */}
                  <div style={{ display: "flex", gap: 3, marginTop: 10 }}>
                    {GRADE_OPTIONS.map((g, gIdx) => {
                      const active = row.grade === g;
                      const gTone = gradeBadgeTone(g);
                      const isFirst = gIdx === 0;
                      const isLast = gIdx === GRADE_OPTIONS.length - 1;
                      return (
                        <button
                          key={g}
                          onClick={() =>
                            setPlannerRows((prev) =>
                              prev.map((r) => (r.id === row.id ? { ...r, grade: g } : r))
                            )
                          }
                          style={{
                            flex: active ? 1.5 : 1,
                            height: 38,
                            border: "none",
                            background: active ? `var(--${gTone})` : "var(--surface-high)",
                            color: active ? "var(--bg)" : "var(--muted-fg)",
                            fontWeight: active ? 800 : 600,
                            fontSize: 13,
                            cursor: "pointer",
                            borderRadius: active
                              ? 18
                              : `${isFirst ? 18 : 7}px ${isLast ? 18 : 7}px ${isLast ? 18 : 7}px ${isFirst ? 18 : 7}px`,
                            transition: "all var(--motion-duration) ease",
                          }}
                        >
                          {g}
                        </button>
                      );
                    })}
                  </div>
                </SectionCard>
              ))}
            </div>

            <button
              className="vm-btn outline"
              style={{ width: "100%" }}
              onClick={() =>
                setPlannerRows((prev) => [
                  ...prev,
                  {
                    id: `custom-${Date.now()}`,
                    code: `SUB-${prev.length + 1}`,
                    name: `Course ${prev.length + 1}`,
                    credits: 3,
                    grade: "A",
                  },
                ])
              }
            >
              <Plus size={16} /> Add course
            </button>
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
          <button className="icon-btn" style={{ borderRadius: 999 }} onClick={() => window.print()} title="Print Hall Ticket / Schedule">
            <Printer size={17} />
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
                title="No upcoming exams scheduled"
                subtitle="Exam dates haven't been published on Campus Connect yet. They'll appear here automatically once announced."
                right={<StatusChip label="Not Published" tone="neutral" />}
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
                  {activeHt.papers.length === 0 && (
                    <div style={{ fontSize: 12.5, color: "var(--muted-fg)", padding: "8px 2px" }}>
                      No exam papers published for this session yet — they appear once the exam cell uploads the schedule.
                    </div>
                  )}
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
  const totalCredits = snapshot.courses.reduce((s, c) => s + (c.credits || 0), 0);

  return (
    <>
      <TopBar title="Syllabus & Courses" showBack={false} />
      <div className="screen-scroll">
        <ConnectedChoice
          options={[
            { id: "syllabus", label: "Syllabus" },
            { id: "lesson_plan", label: "Lesson Plan" },
            { id: "registered", label: "Registered", badge: `${totalCredits} cr` },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === "syllabus" && (
          <>
            <SectionCard
              title="Regulation Syllabus"
              subtitle="Mirrors syllabusdownload.aspx?scrid=36 with unit breakdown"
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
                  {c.units.length === 0 && (
                    <div style={{ padding: "8px 10px", borderRadius: 10, background: "var(--surface)", fontSize: 12.5, color: "var(--muted-fg)" }}>
                      Unit breakdown isn't part of live sync yet — grab the official syllabus PDF above.
                    </div>
                  )}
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
              title="Course Registration"
              subtitle={`Mirrors studentcourseregistration.aspx (Total Credits: ${totalCredits})`}
              right={<StatusChip label={`${totalCredits} Credits`} tone="success" />}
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
