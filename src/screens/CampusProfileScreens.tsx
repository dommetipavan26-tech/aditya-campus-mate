import React, { useState } from "react";
import { Building2, CalendarDays, CheckCircle2, Mail, MapPin, ShieldCheck, User } from "lucide-react";
import { useApp } from "../state/appStore";
import {
  ConnectedChoice,
  SectionCard,
  StatTile,
  StatusChip,
  TopBar,
} from "../components/DesignPrimitives";

/* ─────────────────────────── ACADEMIC CALENDAR ─────────────────────────── */

export function CalendarScreen() {
  const { snapshot } = useApp();
  const [kindFilter, setKindFilter] = useState<"all" | "holiday" | "exam">("all");

  const events = snapshot.calendarEvents.filter((ev) => {
    if (kindFilter === "all") return true;
    if (kindFilter === "holiday") return ev.kind === "holiday";
    return ev.kind === "exam" || ev.kind === "lab_exam";
  });

  const toneFor = (k: string) => {
    if (k === "holiday") return "success";
    if (k === "exam" || k === "lab_exam") return "danger";
    if (k === "start" || k === "end") return "accent";
    return "neutral";
  };

  return (
    <>
      <TopBar title="Academic Calendar" showBack={false} />
      <div className="screen-scroll">
        <div style={{ display: "flex", gap: 8 }}>
          <StatTile value="07 Dec" label="Start date (2026)" tone="accent" />
          <StatTile value="04 Apr" label="End date (2027)" tone="success" />
        </div>

        <ConnectedChoice
          options={[
            { id: "all", label: "All events", badge: snapshot.calendarEvents.length },
            { id: "holiday", label: "Holidays" },
            { id: "exam", label: "Exams" },
          ]}
          value={kindFilter}
          onChange={setKindFilter}
        />

        {events.map((ev, i) => (
          <SectionCard
            key={i}
            title={ev.title}
            subtitle={ev.endDate ? `${ev.date} → ${ev.endDate}` : ev.date}
            right={<StatusChip label={ev.kind.replace("_", " ").toUpperCase()} tone={toneFor(ev.kind)} />}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--muted-fg)" }}>
              <CalendarDays size={14} />
              <span>Powers 75% semester-end attendance targets</span>
            </div>
          </SectionCard>
        ))}
      </div>
    </>
  );
}

/* ─────────────────────────── OUTINGS & BACKLOGS ─────────────────────────── */

export function OutingsScreen() {
  const { snapshot, showToast } = useApp();
  const [kind, setKind] = useState<"General" | "Weekend" | "Vacation">("Weekend");
  const [place, setPlace] = useState("");
  const [purpose, setPurpose] = useState("");
  const [localOutings, setLocalOutings] = useState(snapshot.outings);

  const submitDemo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!place.trim() || !purpose.trim()) return;
    setLocalOutings((prev) => [
      {
        id: `demo-${Date.now()}`,
        kind,
        place: place.trim(),
        purpose: purpose.trim(),
        outTime: "Sat · 09:30 AM",
        inTime: "Sun · 06:00 PM",
        status: "Pending",
      },
      ...prev,
    ]);
    setPlace("");
    setPurpose("");
    showToast("Outing added (Testing)", "In production, verified after Campus Connect confirms");
  };

  return (
    <>
      <TopBar title="Outings & Backlogs" showBack={false} />
      <div className="screen-scroll">
        <SectionCard
          title="Backlogs Status"
          subtitle="Mirrors studentbacklogs.aspx?scrid=4 & StudentProfile BACKLOGS"
          right={<StatusChip label={snapshot.backlogs.length === 0 ? "0 Backlogs" : `${snapshot.backlogs.length}`} tone="success" />}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <CheckCircle2 size={16} color="var(--success)" />
            <span>Student has no active backlogs.</span>
          </div>
        </SectionCard>

        <SectionCard title="Outings (Testing Sandbox)" subtitle="Mirrors StudentProfile OUTINGS panel">
          <form onSubmit={submitDemo} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <ConnectedChoice
              options={[
                { id: "General", label: "General" },
                { id: "Weekend", label: "Weekend" },
                { id: "Vacation", label: "Vacation" },
              ]}
              value={kind}
              onChange={setKind}
            />
            <input
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              placeholder="Visiting place (e.g. Kakinada)"
              style={{
                padding: "9px 12px",
                borderRadius: 12,
                border: "1px solid var(--border)",
                background: "var(--surface)",
                color: "var(--fg)",
              }}
            />
            <input
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Purpose"
              style={{
                padding: "9px 12px",
                borderRadius: 12,
                border: "1px solid var(--border)",
                background: "var(--surface)",
                color: "var(--fg)",
              }}
            />
            <button type="submit" className="vm-btn tonal">
              Simulate Outing Request
            </button>
          </form>
        </SectionCard>

        {localOutings.length === 0 ? (
          <SectionCard title="No outing requests" subtitle="No active outings recorded on StudentProfile" />
        ) : (
          localOutings.map((o) => (
            <SectionCard
              key={o.id}
              title={`${o.kind} · ${o.place}`}
              subtitle={`${o.purpose} · ${o.outTime} → ${o.inTime}`}
              right={
                <StatusChip
                  label={o.status}
                  tone={o.status === "Approved" ? "success" : o.status === "Rejected" ? "danger" : "warning"}
                />
              }
            />
          ))
        )}
      </div>
    </>
  );
}

/* ─────────────────────────── PROFILE & FACULTY ─────────────────────────── */

export function ProfileScreen() {
  const { snapshot } = useApp();
  const [tab, setTab] = useState<"profile" | "faculty">("profile");
  const p = snapshot.profile;

  return (
    <>
      <TopBar title="Profile" showBack={false} />
      <div className="screen-scroll">
        <ConnectedChoice
          options={[
            { id: "profile", label: "Bio-Data" },
            { id: "faculty", label: "Enrolled Faculty", badge: snapshot.courses.length },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === "profile" ? (
          <>
            <SectionCard
              title={p.name}
              subtitle={`${p.rollNo} · ${p.course} (${p.branch})`}
              right={<StatusChip label={p.regulation} tone="accent" />}
            >
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <StatusChip label={p.semester} tone="neutral" />
                <StatusChip label={`Batch ${p.batch}`} tone="neutral" />
                <StatusChip label={`CGPA ${p.cgpa.toFixed(2)}`} tone="success" />
              </div>
            </SectionCard>

            <SectionCard title="Academic & Identity Details" subtitle="Extracted from ShowStudentProfileNew (PII sanitized for testing)">
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 13 }}>
                <InfoCell label="Admission No" value={p.admissionNo} />
                <InfoCell label="Joining Date" value={p.joiningDate} />
                <InfoCell label="Seat / Entrance" value={`${p.seatType} · ${p.entranceType}`} />
                <InfoCell label="APAAR / ABC ID" value={p.apaarId} />
                <InfoCell label="Transport" value={p.transportHalt} icon={<MapPin size={13} />} />
                <InfoCell label="University Email" value={p.collegeEmail} icon={<Mail size={13} />} />
              </div>
            </SectionCard>

            <SectionCard title="Privacy Boundary" subtitle="Matches vitap-mate's on-device guarantee">
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--muted-fg)" }}>
                <ShieldCheck size={17} color="var(--success)" />
                <span>Sensitive Aadhaar, bank account, parent phone, and fee receipts are excluded by design.</span>
              </div>
            </SectionCard>
          </>
        ) : (
          snapshot.courses.map((c) => (
            <SectionCard
              key={c.code}
              title={c.faculty}
              subtitle={`${c.code} · ${c.name}`}
              right={<StatusChip label={c.abbr} tone="accent" />}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12.5, color: "var(--muted-fg)" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <Building2 size={14} /> {c.room}
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <User size={14} /> {c.credits} Credits
                </span>
              </div>
            </SectionCard>
          ))
        )}
      </div>
    </>
  );
}

function InfoCell({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div style={{ padding: "8px 10px", borderRadius: 12, background: "var(--surface)" }}>
      <div style={{ fontSize: 11, color: "var(--muted-fg)", fontWeight: 600 }}>{label}</div>
      <div style={{ fontWeight: 700, marginTop: 2, display: "flex", alignItems: "center", gap: 4, wordBreak: "break-word" }}>
        {icon}
        <span>{value}</span>
      </div>
    </div>
  );
}
