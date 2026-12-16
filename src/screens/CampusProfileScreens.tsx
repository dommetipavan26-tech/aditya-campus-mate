import React, { useState } from "react";
import { Building2, CalendarDays, Check, Clock, Copy, Mail, MapPin, Plus, RotateCw, ShieldCheck, User, X } from "lucide-react";
import { useApp } from "../state/appStore";
import {
  ConnectedChoice,
  HeroWatermark,
  ModalSheet,
  ScallopedBadge,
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
          <StatTile value={snapshot.calendarRange.start || "07 Dec"} label="Semester start" tone="accent" />
          <StatTile value={snapshot.calendarRange.end || "04 Apr"} label="Semester end" tone="success" />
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
  const [tab, setTab] = useState<"General" | "Weekend">("General");
  const [modalOpen, setModalOpen] = useState(false);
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
        outTime: "Sat, 09:30 AM",
        inTime: "Sun, 06:00 PM",
        status: "Approved",
      },
      ...prev,
    ]);
    setPlace("");
    setPurpose("");
    setModalOpen(false);
    showToast("Outing added (Testing)", "Previewed on Outings timeline");
  };

  return (
    <>
      <TopBar title="Outing" showBack={false} />
      <div className="screen-scroll">
        <ConnectedChoice
          options={[
            { id: "General", label: "General", badge: localOutings.length },
            { id: "Weekend", label: "Weekend" },
          ]}
          value={tab}
          onChange={setTab}
        />

        {/* Dark Slate-Lavender Rules Header Panel matching RulesPanel.kt + outing.webp */}
        <SectionCard
          style={{
            background: "var(--accent-subtle)",
            color: "var(--on-accent-subtle)",
            borderColor: "transparent",
            padding: 16,
          }}
        >
          <HeroWatermark />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 4, position: "relative", zIndex: 1 }}>
            <div style={{ padding: "10px 12px", borderRadius: 12, background: "var(--card)", color: "var(--fg)" }}>
              <div style={{ fontSize: 11, color: "var(--muted-fg)", fontWeight: 600 }}>Apply</div>
              <div className="nums" style={{ fontSize: 13.5, fontWeight: 700, marginTop: 2 }}>24 h – 30 days ahead</div>
            </div>
            <div style={{ padding: "10px 12px", borderRadius: 12, background: "var(--card)", color: "var(--fg)" }}>
              <div style={{ fontSize: 11, color: "var(--muted-fg)", fontWeight: 600 }}>Leave</div>
              <div className="nums" style={{ fontSize: 13.5, fontWeight: 700, marginTop: 2 }}>6 AM – 10 PM</div>
            </div>
            <div style={{ padding: "10px 12px", borderRadius: 12, background: "var(--card)", color: "var(--fg)" }}>
              <div style={{ fontSize: 11, color: "var(--muted-fg)", fontWeight: 600 }}>Back by</div>
              <div className="nums" style={{ fontSize: 13.5, fontWeight: 700, marginTop: 2 }}>8 PM</div>
            </div>
          </div>

          <button
            className="vm-btn primary"
            style={{ width: "100%", marginTop: 14, position: "relative", zIndex: 1 }}
            onClick={() => setModalOpen(true)}
          >
            <Plus size={16} /> New request
          </button>
        </SectionCard>

        <div className="list-group-header" style={{ paddingLeft: 2, paddingRight: 2 }}>
          <span style={{ color: "var(--fg)", fontSize: 14 }}>Your requests</span>
          <span className="nums" style={{ fontSize: 12, color: "var(--muted-fg)", fontWeight: 600 }}>
            {localOutings.length} total
          </span>
        </div>

        {localOutings.length === 0 ? (
          <SectionCard title="No outing requests" subtitle="Tap + New request above to preview the pass layout" />
        ) : (
          localOutings.map((o) => {
            const toneKey =
              o.status === "Approved" ? "success" : o.status === "Rejected" ? "danger" : "warning";
            const IconCmp =
              o.status === "Approved" ? Check : o.status === "Rejected" ? X : Clock;
            return (
              <SectionCard key={o.id}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <ScallopedBadge
                    shape="cookie9"
                    size={42}
                    fill={`var(--${toneKey}-subtle)`}
                    color={`var(--${toneKey})`}
                  >
                    <IconCmp size={18} />
                  </ScallopedBadge>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 15.5 }}>{o.place}</div>
                    <div style={{ fontSize: 12.5, color: "var(--muted-fg)", marginTop: 1 }}>{o.purpose}</div>
                  </div>
                </div>

                {/* Out -> Duration Pill -> Back timeline row (RequestCard.kt) */}
                <div
                  style={{
                    marginTop: 14,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 10.5, color: "var(--muted-fg)", fontWeight: 700 }}>OUT</div>
                    <div className="nums" style={{ fontSize: 12.5, fontWeight: 700, marginTop: 1 }}>
                      {o.outTime}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ width: 12, height: 2, borderRadius: 99, background: `var(--${toneKey})`, opacity: 0.6 }} />
                    <StatusChip label={o.kind} tone={toneKey} />
                    <span style={{ width: 12, height: 2, borderRadius: 99, background: `var(--${toneKey})`, opacity: 0.6 }} />
                  </div>

                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 10.5, color: "var(--muted-fg)", fontWeight: 700 }}>BACK</div>
                    <div className="nums" style={{ fontSize: 12.5, fontWeight: 700, marginTop: 1 }}>
                      {o.inTime}
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: 12, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <StatusChip label={o.status.toUpperCase()} tone={toneKey} />
                  <span style={{ fontSize: 11.5, color: "var(--muted-fg)", fontWeight: 600 }}>
                    Sandbox request
                  </span>
                </div>
              </SectionCard>
            );
          })
        )}
      </div>

      {modalOpen && (
        <ModalSheet title="New outing request" onClose={() => setModalOpen(false)}>
          <form onSubmit={submitDemo} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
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
              placeholder="Visiting place (e.g. Home · Kakinada)"
              style={{
                padding: "10px 12px",
                borderRadius: 12,
                border: "1px solid var(--border)",
                background: "var(--surface)",
                color: "var(--fg)",
              }}
            />
            <input
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Purpose (e.g. Weekend visit)"
              style={{
                padding: "10px 12px",
                borderRadius: 12,
                border: "1px solid var(--border)",
                background: "var(--surface)",
                color: "var(--fg)",
              }}
            />
            <button type="submit" className="vm-btn primary">
              Add Request Preview
            </button>
          </form>
        </ModalSheet>
      )}
    </>
  );
}

/* ─────────────────────────── PROFILE & FACULTY ─────────────────────────── */

export function ProfileScreen() {
  const { snapshot, showToast } = useApp();
  const [tab, setTab] = useState<"profile" | "faculty">("profile");
  const [copiedRoll, setCopiedRoll] = useState(false);
  const [passFlipped, setPassFlipped] = useState(false);
  const p = snapshot.profile;
  const initials = p.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleCopyRoll = async () => {
    if (!p.rollNo) return;
    try {
      await navigator.clipboard.writeText(p.rollNo);
      setCopiedRoll(true);
      showToast("Roll No copied", `${p.rollNo} is ready to paste`);
      window.setTimeout(() => setCopiedRoll(false), 1800);
    } catch {
      showToast("Copy failed", p.rollNo);
    }
  };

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
            {/* Interactive 3D Flip Digital Campus Pass */}
            <div
              className="campus-pass-scene"
              role="button"
              tabIndex={0}
              aria-label="Flip Digital Campus Pass"
              onClick={() => {
                setPassFlipped((f) => !f);
                if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
                  try {
                    navigator.vibrate(8);
                  } catch {
                    // Ignore
                  }
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setPassFlipped((f) => !f);
                }
              }}
            >
              <div className={`campus-pass-inner${passFlipped ? " is-flipped" : ""}`}>
                {/* Front Face */}
                <div
                  className="campus-pass-face"
                  style={{
                    background: "linear-gradient(145deg, var(--accent-subtle), var(--primary-container, var(--card)))",
                    color: "var(--on-accent-subtle)",
                    border: "1px solid color-mix(in srgb, var(--accent) 32%, transparent)",
                    padding: 18,
                    boxShadow: "0 10px 26px rgba(0, 0, 0, 0.14)",
                  }}
                >
                  <div className="campus-pass-sheen" aria-hidden="true" />
                  <HeroWatermark />

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: 14,
                      position: "relative",
                      zIndex: 1,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        letterSpacing: "0.1em",
                        textTransform: "uppercase",
                        opacity: 0.8,
                      }}
                    >
                      Aditya University · Digital Pass
                    </span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        fontSize: 10.5,
                        fontWeight: 700,
                        padding: "3px 8px",
                        borderRadius: 999,
                        background: "color-mix(in srgb, var(--bg) 72%, transparent)",
                        color: "var(--fg)",
                      }}
                    >
                      <RotateCw size={10} /> Flip
                    </span>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 14, position: "relative", zIndex: 1 }}>
                    <ScallopedBadge shape="cookie9" size={64} fill="var(--accent)" color="var(--bg)">
                      {p.photoDataUrl ? (
                        <img
                          src={p.photoDataUrl}
                          alt={`${p.name || "Student"} — portal photo`}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                            borderRadius: "50%",
                          }}
                        />
                      ) : (
                        <span style={{ fontSize: 20, fontWeight: 800 }}>{initials || "AU"}</span>
                      )}
                    </ScallopedBadge>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: 17, color: "var(--fg)", lineHeight: 1.2 }}>{p.name}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 5 }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleCopyRoll();
                          }}
                          title="Tap to copy Roll No"
                          className="nums"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            padding: "2px 8px",
                            borderRadius: 999,
                            border: "1px solid var(--border)",
                            background: "var(--bg)",
                            color: "var(--fg)",
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          <span>{p.rollNo}</span>
                          {copiedRoll ? (
                            <Check size={12} style={{ color: "var(--success)" }} />
                          ) : (
                            <Copy size={12} style={{ color: "var(--muted-fg)" }} />
                          )}
                        </button>
                        <span style={{ fontSize: 12.5, opacity: 0.88 }}>
                          {p.course} ({p.branch})
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14, position: "relative", zIndex: 1 }}>
                    <StatusChip label={p.regulation} tone="accent" />
                    <StatusChip label={p.semester} tone="neutral" />
                    <StatusChip label={`Batch ${p.batch}`} tone="neutral" />
                    <StatusChip label={`CGPA ${p.cgpa.toFixed(2)}`} tone="success" />
                  </div>

                  {/* Decorative Student Pass Barcode Accent */}
                  <div
                    aria-hidden="true"
                    style={{
                      marginTop: 14,
                      paddingTop: 10,
                      borderTop: "1px dashed color-mix(in srgb, var(--fg) 18%, transparent)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      position: "relative",
                      zIndex: 1,
                    }}
                  >
                    <div style={{ display: "flex", gap: 2, height: 14, alignItems: "stretch", opacity: 0.5 }}>
                      {[2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2, 1, 3, 2].map((w, i) => (
                        <span
                          key={i}
                          style={{
                            width: w,
                            background: "var(--fg)",
                            borderRadius: 1,
                          }}
                        />
                      ))}
                    </div>
                    <span className="nums" style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.7 }}>
                      ID · {p.admissionNo || p.rollNo}
                    </span>
                  </div>
                </div>

                {/* Back Face */}
                <div
                  className="campus-pass-face campus-pass-back"
                  style={{
                    background: "var(--card)",
                    color: "var(--fg)",
                    border: "1.5px solid var(--border)",
                    padding: 18,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    boxShadow: "0 10px 26px rgba(0, 0, 0, 0.14)",
                  }}
                >
                  <div className="campus-pass-sheen" aria-hidden="true" />
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        letterSpacing: "0.1em",
                        textTransform: "uppercase",
                        color: "var(--muted-fg)",
                      }}
                    >
                      Academic Credentials
                    </span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        fontSize: 10.5,
                        fontWeight: 700,
                        padding: "3px 8px",
                        borderRadius: 999,
                        background: "var(--surface-high)",
                        color: "var(--fg)",
                      }}
                    >
                      <RotateCw size={10} /> Front
                    </span>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 12.5, margin: "12px 0" }}>
                    <InfoCell label="Admission No" value={p.admissionNo || "—"} />
                    <InfoCell label="Joining Date" value={p.joiningDate || "—"} />
                    <InfoCell label="APAAR / ABC ID" value={p.apaarId || "—"} />
                    <InfoCell label="Seat / Entrance" value={`${p.seatType || "—"} · ${p.entranceType || "—"}`} />
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingTop: 8,
                      borderTop: "1px dashed var(--border)",
                      fontSize: 11,
                      color: "var(--muted-fg)",
                      fontWeight: 600,
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "var(--success)" }}>
                      <ShieldCheck size={13} /> Campus Connect · Local Only
                    </span>
                    <span className="nums">{p.batch}</span>
                  </div>
                </div>
              </div>
            </div>

            <SectionCard title="Academic & Identity Details" subtitle="Extracted from ShowStudentProfileNew (PII sanitized)">
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 13 }}>
                <InfoCell label="Admission No" value={p.admissionNo} />
                <InfoCell label="Joining Date" value={p.joiningDate} />
                <InfoCell label="Seat / Entrance" value={`${p.seatType} · ${p.entranceType}`} />
                <InfoCell label="APAAR / ABC ID" value={p.apaarId} />
                <InfoCell label="Transport" value={p.transportHalt} icon={<MapPin size={13} />} fullWidth />
                <InfoCell label="University Email" value={p.collegeEmail} icon={<Mail size={13} />} fullWidth />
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

function InfoCell({
  label,
  value,
  icon,
  fullWidth,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
  fullWidth?: boolean;
}) {
  return (
    <div
      style={{
        padding: "8px 10px",
        borderRadius: 12,
        background: "var(--surface)",
        gridColumn: fullWidth ? "1 / -1" : undefined,
      }}
    >
      <div style={{ fontSize: 11, color: "var(--muted-fg)", fontWeight: 600 }}>{label}</div>
      <div style={{ fontWeight: 700, marginTop: 2, display: "flex", alignItems: "center", gap: 6, wordBreak: "break-word" }}>
        {icon}
        <span>{value}</span>
      </div>
    </div>
  );
}
