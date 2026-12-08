import { useMemo, useState } from "react";
import { Clock, MapPin, Printer, User } from "lucide-react";
import { buildDayBlocks, MergedTimetableBlock } from "../data/adityaAnalytics";
import { DayCode } from "../data/adityaTypes";
import { useApp } from "../state/appStore";
import {
  ConnectedChoice,
  ModalSheet,
  SectionCard,
  StatusChip,
  TopBar,
} from "../components/DesignPrimitives";

const DAYS: DayCode[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function TimetableScreen() {
  const { settings, updateSettings, snapshot, pushScreen } = useApp();
  const [selectedDay, setSelectedDay] = useState<DayCode>(() => {
    const idx = new Date().getDay(); // 0=Sun, 1=Mon...
    return idx >= 1 && idx <= 6 ? DAYS[idx - 1] : "Mon";
  });
  const [selectedBlock, setSelectedBlock] = useState<MergedTimetableBlock | null>(null);

  const dayBlocks = useMemo(
    () => buildDayBlocks(selectedDay, snapshot.timetable, snapshot.periodTimings),
    [selectedDay, snapshot.timetable, snapshot.periodTimings]
  );

  const attMap = useMemo(
    () => new Map(snapshot.attendance.map((a) => [a.code, a])),
    [snapshot.attendance]
  );

  // Simulated "now" focus class for the testing UI
  const focusBlock = dayBlocks[0] ?? null;

  return (
    <>
      <TopBar
        title="Timetable"
        showBack={false}
        actions={
          <button
            className="icon-btn tonal"
            onClick={() => window.print()}
            title="Print / Export Timetable PDF"
          >
            <Printer size={18} />
          </button>
        }
      />
      <div className="screen-scroll">
        <ConnectedChoice
          options={[
            { id: "agenda", label: "Agenda" },
            { id: "weekly", label: "Weekly grid" },
          ]}
          value={settings.timetableView}
          onChange={(v) => updateSettings({ timetableView: v })}
        />

        {settings.timetableView === "agenda" ? (
          <>
            {/* Week Strip */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6 }}>
              {DAYS.map((d) => {
                const active = d === selectedDay;
                const count = buildDayBlocks(d, snapshot.timetable, snapshot.periodTimings).length;
                return (
                  <button
                    key={d}
                    onClick={() => setSelectedDay(d)}
                    style={{
                      padding: "10px 4px",
                      borderRadius: "calc(16px * var(--corner-scale))",
                      border: `1.5px solid ${active ? "var(--primary)" : "var(--border)"}`,
                      background: active ? "var(--primary)" : "var(--card)",
                      color: active ? "var(--on-primary)" : "var(--fg)",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 2,
                      cursor: "pointer",
                    }}
                  >
                    <span style={{ fontSize: 12, fontWeight: 700 }}>{d}</span>
                    <span className="nums" style={{ fontSize: 11, opacity: active ? 0.9 : 0.65 }}>
                      {count} {count === 1 ? "blk" : "blks"}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Focus / Next Class Hero */}
            {focusBlock && (
              <SectionCard
                title={`Next · ${focusBlock.courseName}`}
                subtitle={`${focusBlock.courseCode} · ${focusBlock.building}, ${focusBlock.room}`}
                right={<StatusChip label={`Period ${focusBlock.startPeriod}${focusBlock.endPeriod > focusBlock.startPeriod ? `–${focusBlock.endPeriod}` : ""}`} tone="accent" />}
                style={{
                  background: "var(--accent-subtle)",
                  color: "var(--on-accent-subtle)",
                  borderColor: "transparent",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700 }}>
                    <Clock size={15} />
                    <span>{focusBlock.start} – {focusBlock.end}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    {focusBlock.isLab && <StatusChip label="Lab" tone="lab" />}
                    {attMap.get(focusBlock.courseCode) && (
                      <StatusChip
                        label={`${attMap.get(focusBlock.courseCode)!.percent.toFixed(1)}%`}
                        tone={attMap.get(focusBlock.courseCode)!.percent >= 75 ? "success" : "danger"}
                      />
                    )}
                  </div>
                </div>
              </SectionCard>
            )}

            {/* Day Agenda Blocks */}
            {dayBlocks.length === 0 ? (
              <SectionCard title="No classes on Saturday" subtitle="Weekend / self-study day in your Campus Connect grid" />
            ) : (
              dayBlocks.map((b) => {
                const att = attMap.get(b.courseCode);
                const safe = (att?.percent ?? 100) >= 75;
                const canSkip =
                  settings.calculatedInsights && settings.showSkipAdvice && att && att.held > 0
                    ? att.percent >= 75
                      ? `Safe · ${Math.max(0, Math.floor(att.attended / 0.75 - att.held))} skip`
                      : `Attend ${Math.max(1, Math.ceil((0.75 * att.held - att.attended) / 0.25))}`
                    : null;

                return (
                  <SectionCard
                    key={`${b.courseCode}-${b.startPeriod}`}
                    onClick={() => setSelectedBlock(b)}
                    title={b.courseName}
                    subtitle={`${b.courseCode} (${b.abbr}) · ${b.faculty}`}
                    right={
                      att ? (
                        <StatusChip
                          label={att.held > 0 ? `${att.percent.toFixed(1)}%` : "New"}
                          tone={att.held === 0 ? "neutral" : safe ? "success" : "danger"}
                        />
                      ) : null
                    }
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, fontSize: 12.5 }}>
                      <StatusChip label={`${b.start} – ${b.end}`} tone="neutral" />
                      <StatusChip label={b.room} tone="neutral" />
                      {b.isLab && <StatusChip label="Lab" tone="lab" />}
                      {canSkip && <StatusChip label={canSkip} tone={safe ? "accent" : "warning"} />}
                    </div>
                  </SectionCard>
                );
              })
            )}
          </>
        ) : (
          /* 2D Weekly Grid (matching studenttimetableoption.aspx periods 1-7) */
          <SectionCard
            title="Weekly Grid (AUS Campus Connect)"
            subtitle="7 periods · 09:30 AM to 04:30 PM · Ramanujan Bhavan"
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
                                  : "var(--primary-container)"
                                : "var(--surface)",
                              color: slot
                                ? slot.isLab
                                  ? "var(--on-lab-subtle)"
                                  : "var(--on-primary-container)"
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
              {selectedBlock.isLab && <StatusChip label="Lab" tone="lab" />}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Clock size={16} />
              <span>{selectedBlock.start} – {selectedBlock.end}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <MapPin size={16} />
              <span>{selectedBlock.building}, {selectedBlock.room}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <User size={16} />
              <span>{selectedBlock.faculty}</span>
            </div>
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
