import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  Lock,
  MinusCircle,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  WandSparkles,
} from "lucide-react";
import {
  activeParamsForConfig,
  ATMOSPHERE_OPTIONS,
  CONTROLS_OPTIONS,
  DEFAULT_DESIGN_CONFIG,
  DESIGN_PRESETS,
  DesignConfig,
  FontChoice,
  MotionChoice,
  NAVBAR_OPTIONS,
  normalizeDesignConfig,
  SEED_SWATCHES,
  SURFACE_OPTIONS,
  THEME_PALETTES,
} from "../design/designSystem";
import { parseCampusConnectAttendanceFromHtml } from "../data/adityaAnalytics";
import { describeLivePayloadIssue, LiveSyncPayload } from "../data/liveSync";
import {
  DEFAULT_NAV_TABS,
  NAV_TABS_MAX,
  ScreenId,
  TAB_ELIGIBLE_FEATURES,
  useApp,
} from "../state/appStore";
import {
  AttendanceLine,
  ConnectedChoice,
  FeatureIcon,
  ListGroup,
  ModalSheet,
  ScallopedBadge,
  SectionCard,
  StatTile,
  StatusChip,
  Switch,
  TopBar,
} from "../components/DesignPrimitives";

/* ─────────────────────────── THEME STUDIO SCREEN ─────────────────────────── */

export function ThemeStudioScreen() {
  const { settings, updateSettings, showToast, triggerThemeEffect } = useApp();
  const cfg = settings.designConfig;
  const activeParams = activeParamsForConfig(cfg);

  const [saveOpen, setSaveOpen] = useState(false);
  const [mixName, setMixName] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [hexOpen, setHexOpen] = useState(false);
  const [hexVal, setHexVal] = useState(cfg.customSeedHex ?? "#4F46E5");

  // Interactive Design Lab state
  const [labChip, setLabChip] = useState("Theory");
  const [labSwitch, setLabSwitch] = useState(true);
  const [labSlider, setLabSlider] = useState(68);
  const [labSynced, setLabSynced] = useState(false);

  const patchCfg = (fn: (prev: DesignConfig) => DesignConfig) => {
    updateSettings((prev) => ({
      ...prev,
      designConfig: normalizeDesignConfig(fn(prev.designConfig)),
    }));
  };

  return (
    <>
      <TopBar
        title="Theme Studio"
        actions={
          <button
            className="icon-btn"
            onClick={() => {
              patchCfg((p) => ({ ...DEFAULT_DESIGN_CONFIG, savedPresets: p.savedPresets }));
              showToast("Theme reset", "Restored Material 3 Expressive defaults");
            }}
            title="Reset Theme Studio"
          >
            <RotateCcw size={18} />
          </button>
        }
      />

      <div className="screen-scroll">
        {/* Live Preview Card */}
        <SectionCard
          title="2501AI02 · Artificial Intelligence"
          subtitle="Ramanujan Bhavan RB-121 · Period 1–2"
          right={<StatusChip label="92.3%" tone="success" />}
        >
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
            <StatusChip label="Safe · +5 skip" tone="accent" />
            <StatusChip label={cfg.surfaceId.toUpperCase()} tone="neutral" />
          </div>
          <AttendanceLine percent={92.3} color="var(--success)" height={10} />
        </SectionCard>

        {/* Presets + Save/Copy/Import */}
        <SectionCard title="Presets" subtitle="Full mix-and-match style packs">
          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 8 }}>
            {DESIGN_PRESETS.map((p) => {
              const selected = cfg.presetId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    patchCfg((prev) => ({ ...p.config, savedPresets: prev.savedPresets }));
                    triggerThemeEffect();
                  }}
                  className={`test-pill-btn ${selected ? "active" : ""}`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {cfg.savedPresets.length > 0 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
              {cfg.savedPresets.map((sp) => (
                <div key={sp.id} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <button
                    className={`test-pill-btn ${cfg.presetId === sp.id ? "active" : ""}`}
                    onClick={() =>
                      patchCfg((prev) => ({ ...sp.config, presetId: sp.id, savedPresets: prev.savedPresets }))
                    }
                  >
                    <Sparkles size={12} /> {sp.name}
                  </button>
                  <button
                    className="icon-btn plain"
                    style={{ width: 26, height: 26 }}
                    onClick={() =>
                      patchCfg((prev) => ({
                        ...prev,
                        savedPresets: prev.savedPresets.filter((x) => x.id !== sp.id),
                      }))
                    }
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
            <button className="vm-btn tonal" style={{ flex: 1 }} onClick={() => setSaveOpen(true)}>
              <BookmarkPlus size={15} /> Save mix
            </button>
            <button
              className="vm-btn outline"
              onClick={() => {
                const shareable = { ...cfg, savedPresets: undefined };
                navigator.clipboard?.writeText(JSON.stringify(shareable));
                showToast("Theme JSON copied", "Share or import anytime");
              }}
            >
              <Copy size={15} /> Copy
            </button>
            <button className="vm-btn outline" onClick={() => setImportOpen(true)}>
              <Download size={15} /> Import
            </button>
          </div>
        </SectionCard>

        {/* Mix & Match Layers */}
        <SectionCard title="Mix & match layers" subtitle="Combine surface, controls, nav bar & atmosphere independently">
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <ChipAxis
              label="Surface"
              options={SURFACE_OPTIONS}
              value={cfg.surfaceId}
              onChange={(v) => patchCfg((p) => ({ ...p, surfaceId: v, presetId: "custom" }))}
            />
            <ChipAxis
              label="Controls"
              options={CONTROLS_OPTIONS}
              value={cfg.controlsId}
              onChange={(v) => patchCfg((p) => ({ ...p, controlsId: v, presetId: "custom" }))}
            />
            <ChipAxis
              label="Navigation bar"
              options={NAVBAR_OPTIONS}
              value={cfg.navBarId}
              onChange={(v) => patchCfg((p) => ({ ...p, navBarId: v, presetId: "custom" }))}
            />
            <ChipAxis
              label="Atmosphere"
              options={ATMOSPHERE_OPTIONS}
              value={cfg.atmosphereId}
              onChange={(v) => patchCfg((p) => ({ ...p, atmosphereId: v }))}
            />
            {cfg.atmosphereId !== "none" && (
              <SliderRow
                label="Atmosphere intensity"
                value={cfg.atmosphereIntensity}
                min={0}
                max={1}
                step={0.05}
                display={`${Math.round(cfg.atmosphereIntensity * 100)}%`}
                onChange={(v) => patchCfg((p) => ({ ...p, atmosphereIntensity: v }))}
              />
            )}
          </div>
        </SectionCard>

        {/* Active Pack Parameters */}
        {activeParams.length > 0 && (
          <SectionCard title="Active theme controls" subtitle="Parameters declared by your selected theme packs">
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {activeParams.map((param) => {
                const cur = cfg.params[param.key] ?? param.defaultVal;
                return (
                  <SliderRow
                    key={param.key}
                    label={param.label}
                    value={cur}
                    min={param.min}
                    max={param.max}
                    step={0.05}
                    display={`${Math.round(cur * 100)}%`}
                    onChange={(v) =>
                      patchCfg((p) => ({ ...p, params: { ...p.params, [param.key]: v } }))
                    }
                  />
                );
              })}
            </div>
          </SectionCard>
        )}

        {/* Geometry & Typography */}
        <SectionCard title="Geometry & typography">
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <SliderRow
              label="Corner roundness"
              value={cfg.cornerScale}
              min={0}
              max={1.5}
              step={0.05}
              display={cfg.cornerScale <= 0.05 ? "Sharp" : `${Math.round(cfg.cornerScale * 100)}%`}
              onChange={(v) => patchCfg((p) => ({ ...p, cornerScale: v }))}
            />
            <SliderRow
              label="Border weight"
              value={cfg.borderScale}
              min={0}
              max={2}
              step={0.1}
              display={`${Math.round(cfg.borderScale * 100)}%`}
              onChange={(v) => patchCfg((p) => ({ ...p, borderScale: v }))}
            />
            <SliderRow
              label="Shadow depth"
              value={cfg.shadowScale}
              min={0}
              max={2}
              step={0.1}
              display={`${Math.round(cfg.shadowScale * 100)}%`}
              onChange={(v) => patchCfg((p) => ({ ...p, shadowScale: v }))}
            />
            <SliderRow
              label="Spacing density"
              value={cfg.densityScale}
              min={0.85}
              max={1.15}
              step={0.02}
              display={cfg.densityScale < 0.94 ? "Compact" : cfg.densityScale > 1.06 ? "Cozy" : "Normal"}
              onChange={(v) => patchCfg((p) => ({ ...p, densityScale: v }))}
            />
            <ChipAxis
              label="Typography"
              options={[
                { id: "sans", label: "App Sans" },
                { id: "mono", label: "Monospace" },
                { id: "serif", label: "Serif" },
              ]}
              value={cfg.fontId}
              onChange={(v) => patchCfg((p) => ({ ...p, fontId: v as FontChoice }))}
            />
            <ChipAxis
              label="Motion feel"
              options={[
                { id: "expressive", label: "Expressive" },
                { id: "fluid", label: "Fluid" },
                { id: "snappy", label: "Snappy" },
                { id: "gentle", label: "Gentle" },
                { id: "reduced", label: "Reduced" },
              ]}
              value={cfg.motionId}
              onChange={(v) => patchCfg((p) => ({ ...p, motionId: v as MotionChoice }))}
            />
          </div>
        </SectionCard>

        {/* Theme Colour & Custom Seed */}
        <SectionCard title="Theme colour & custom seed">
          <ChipAxis
            label="Pack palette"
            options={[{ id: "", label: "Follow App" }, ...THEME_PALETTES.map((p) => ({ id: p.id, label: p.label }))]}
            value={cfg.customSeedHex ? "__seed__" : cfg.paletteId ?? ""}
            onChange={(v) => patchCfg((p) => ({ ...p, paletteId: v || null, customSeedHex: null }))}
          />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "14px 0 8px" }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>Custom accent seed</span>
            <button className="vm-btn ghost" onClick={() => setHexOpen(true)}>
              <WandSparkles size={14} /> {cfg.customSeedHex ?? "Hex…"}
            </button>
          </div>
          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
            {SEED_SWATCHES.map((s) => {
              const selected = cfg.customSeedHex?.toUpperCase() === s.hex.toUpperCase();
              return (
                <button
                  key={s.hex}
                  onClick={() =>
                    patchCfg((p) => ({
                      ...p,
                      customSeedHex: selected ? null : s.hex,
                      paletteId: null,
                    }))
                  }
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 999,
                    background: s.hex,
                    border: selected ? "3px solid var(--fg)" : "1px solid var(--border)",
                    color: "#fff",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                  title={s.label}
                >
                  {selected && <Check size={14} />}
                </button>
              );
            })}
          </div>
        </SectionCard>

        {/* Interactive Design Lab */}
        <SectionCard title="Interactive Design Lab" subtitle="Test every semantic control under your active style">
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="vm-btn primary" onClick={() => showToast("Primary pressed")}>Primary</button>
              <button className="vm-btn tonal" onClick={() => setLabSynced((v) => !v)}>
                <Sparkles size={14} /> {labSynced ? "Synced" : "Sync AUS"}
              </button>
              <button className="vm-btn outline">Outline</button>
              <button className="vm-btn danger">Danger</button>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <ConnectedChoice
                options={[
                  { id: "Theory", label: "Theory" },
                  { id: "Lab", label: "Lab" },
                  { id: "All", label: "All" },
                ]}
                value={labChip}
                onChange={setLabChip}
              />
              <Switch checked={labSwitch} onChange={setLabSwitch} />
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={labSlider}
              onChange={(e) => setLabSlider(Number(e.target.value))}
            />
            <AttendanceLine percent={labSlider} color="var(--accent)" height={10} />
            <div style={{ display: "flex", gap: 8 }}>
              <StatTile value="84.5%" label="Attendance" tone="success" />
              <StatTile value="7.52" label="CGPA" tone="accent" />
            </div>
          </div>
        </SectionCard>
      </div>

      {saveOpen && (
        <ModalSheet title="Save custom mix" onClose={() => setSaveOpen(false)}>
          <input
            value={mixName}
            onChange={(e) => setMixName(e.target.value.slice(0, 24))}
            placeholder="e.g. Winter Glass"
            style={{
              width: "100%",
              padding: "10px 12px",
              borderRadius: 12,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              color: "var(--fg)",
              marginBottom: 12,
            }}
          />
          <button
            className="vm-btn primary"
            style={{ width: "100%" }}
            disabled={!mixName.trim()}
            onClick={() => {
              const name = mixName.trim();
              const id = `custom_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
              patchCfg((p) => {
                const { savedPresets, ...rest } = p;
                return {
                  ...p,
                  presetId: id,
                  savedPresets: [...savedPresets.filter((x) => x.id !== id), { id, name, config: { ...rest, presetId: id } }],
                };
              });
              setMixName("");
              setSaveOpen(false);
              showToast(`Saved "${name}"`, "Available in Presets");
            }}
          >
            Save
          </button>
        </ModalSheet>
      )}

      {importOpen && (
        <ModalSheet title="Import theme JSON" onClose={() => setImportOpen(false)}>
          <textarea
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste exported JSON..."
            style={{
              width: "100%",
              padding: 10,
              borderRadius: 12,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              color: "var(--fg)",
              marginBottom: 12,
            }}
          />
          <button
            className="vm-btn primary"
            style={{ width: "100%" }}
            onClick={() => {
              try {
                const parsed = JSON.parse(importText) as Partial<DesignConfig>;
                patchCfg((p) => ({ ...normalizeDesignConfig(parsed), savedPresets: p.savedPresets }));
                setImportOpen(false);
                showToast("Theme applied", "Imported custom JSON configuration");
              } catch {
                showToast("Invalid JSON", "Check syntax and try again", { tone: "danger" });
              }
            }}
          >
            Apply JSON
          </button>
        </ModalSheet>
      )}

      {hexOpen && (
        <ModalSheet title="Custom accent hex" onClose={() => setHexOpen(false)}>
          <input
            value={hexVal}
            onChange={(e) => setHexVal(e.target.value)}
            placeholder="#4F46E5"
            style={{
              width: "100%",
              padding: "10px 12px",
              borderRadius: 12,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              color: "var(--fg)",
              marginBottom: 12,
            }}
          />
          <button
            className="vm-btn primary"
            style={{ width: "100%" }}
            onClick={() => {
              const norm = hexVal.startsWith("#") ? hexVal : `#${hexVal}`;
              if (/^#[0-9A-Fa-f]{6}$/.test(norm)) {
                patchCfg((p) => ({ ...p, customSeedHex: norm.toUpperCase(), paletteId: null }));
                setHexOpen(false);
              } else {
                showToast("Invalid hex", "Use #RRGGBB format");
              }
            }}
          >
            Use colour
          </button>
        </ModalSheet>
      )}
    </>
  );
}

function ChipAxis({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div>
      <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>{label}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {options.map((o) => (
          <button
            key={o.id}
            className={`test-pill-btn ${o.id === value ? "active" : ""}`}
            onClick={() => onChange(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
        <span style={{ fontWeight: 600 }}>{label}</span>
        <span className="nums" style={{ color: "var(--muted-fg)", fontWeight: 700 }}>{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ width: "100%" }}
      />
    </div>
  );
}

/* ─────────────────────────── TABS IN THE BAR SCREEN ─────────────────────────── */

export function TabsScreen() {
  const { settings, updateSettings, showToast } = useApp();
  const tabs = settings.navTabs;
  const full = tabs.length >= NAV_TABS_MAX;
  const available = TAB_ELIGIBLE_FEATURES.filter((f) => !tabs.includes(f.id));

  const saveTabs = (next: ScreenId[], undoTitle?: string) => {
    const before = tabs;
    updateSettings({ navTabs: next });
    if (undoTitle) {
      showToast(undoTitle, undefined, {
        actionLabel: "Undo",
        onAction: () => updateSettings({ navTabs: before }),
      });
    }
  };

  const move = (idx: number, delta: number) => {
    const to = idx + delta;
    if (to < 0 || to >= tabs.length) return;
    const copy = [...tabs];
    const [item] = copy.splice(idx, 1);
    copy.splice(to, 0, item);
    saveTabs(copy);
  };

  const remove = (id: ScreenId) => {
    if (id === "more") return;
    saveTabs(
      tabs.filter((x) => x !== id),
      `Removed ${TAB_ELIGIBLE_FEATURES.find((f) => f.id === id)?.label ?? id}`
    );
  };

  const add = (id: ScreenId) => {
    if (full || tabs.includes(id)) return;
    const moreIdx = tabs.indexOf("more");
    const next = [...tabs];
    if (moreIdx >= 0) next.splice(moreIdx, 0, id);
    else next.push(id);
    saveTabs(next);
  };

  return (
    <>
      <TopBar
        title="Tabs in the bar"
        actions={
          <button
            className="vm-btn ghost"
            onClick={() => saveTabs(DEFAULT_NAV_TABS, "Tabs reset")}
          >
            <RotateCcw size={14} /> Reset
          </button>
        }
      />

      <div className="screen-scroll">
        {/* Live Preview Bar */}
        <SectionCard title="Live bar preview" subtitle={`${tabs.length} of ${NAV_TABS_MAX} slots used · More always stays`}>
          <div
            style={{
              display: "flex",
              gap: 4,
              padding: 6,
              borderRadius: 24,
              background: "var(--surface)",
              border: "1px solid var(--border)",
            }}
          >
            {tabs.map((id, i) => (
              <div
                key={id}
                style={{
                  flex: 1,
                  padding: "6px 4px",
                  borderRadius: 18,
                  background: i === 0 ? "var(--primary-container)" : "transparent",
                  color: i === 0 ? "var(--on-primary-container)" : "var(--muted-fg)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  fontSize: 10.5,
                  fontWeight: 700,
                }}
              >
                <FeatureIcon id={id} size={17} />
                <span style={{ marginTop: 2 }}>{TAB_ELIGIBLE_FEATURES.find((f) => f.id === id)?.label ?? id}</span>
              </div>
            ))}
          </div>
        </SectionCard>

        <ListGroup title="In the bar" note={`${tabs.length} of ${NAV_TABS_MAX}`}>
          {tabs.map((id, idx) => {
            const f = TAB_ELIGIBLE_FEATURES.find((x) => x.id === id);
            const locked = id === "more";
            return (
              <div
                key={id}
                style={{
                  background: "var(--card)",
                  padding: "10px 14px",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <span className="theme-badge" style={{ background: "var(--secondary-container)" }}>
                  <FeatureIcon id={id} size={18} />
                </span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{f?.label ?? id}</div>
                  <div style={{ fontSize: 11.5, color: "var(--muted-fg)" }}>
                    {locked ? "Always stays in bar" : `Position #${idx + 1}`}
                  </div>
                </div>
                <button className="icon-btn" disabled={idx === 0} onClick={() => move(idx, -1)} title="Move left">
                  <ArrowLeft size={15} />
                </button>
                <button className="icon-btn" disabled={idx === tabs.length - 1} onClick={() => move(idx, 1)} title="Move right">
                  <ArrowRight size={15} />
                </button>
                {locked ? (
                  <span className="icon-btn plain" title="Locked">
                    <Lock size={15} />
                  </span>
                ) : (
                  <button className="icon-btn plain" style={{ color: "var(--danger)" }} onClick={() => remove(id)}>
                    <MinusCircle size={17} />
                  </button>
                )}
              </div>
            );
          })}
        </ListGroup>

        <div>
          <div className="list-group-header">
            <span>Add to the bar</span>
            <span style={{ fontSize: 11.5, color: "var(--muted-fg)" }}>
              {full ? "Bar full (remove one first)" : `${available.length} available`}
            </span>
          </div>
          <div className="feature-grid-3">
            {available.map((f) => (
              <button
                key={f.id}
                className="feature-tile"
                disabled={full}
                style={{ opacity: full ? 0.45 : 1 }}
                onClick={() => add(f.id)}
              >
                <span className="theme-badge" style={{ background: "var(--secondary-container)" }}>
                  <FeatureIcon id={f.id} size={19} />
                </span>
                <span style={{ fontSize: 12, fontWeight: 700 }}>{f.label}</span>
                <Plus size={13} color="var(--accent)" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

/* ─────────────────────────── INBOX, WRAPPED, INSPECTOR, DEV, SANDBOX, ABOUT ─────────────────────────── */

export function InboxScreen() {
  const { changes, markAllChangesSeen, clearChanges, simulateChange } = useApp();
  const [filter, setFilter] = useState<"all" | "attendance" | "marks">("all");

  const shown = changes.filter((c) => (filter === "all" ? true : c.kind === filter));

  return (
    <>
      <TopBar
        title="Changes Inbox"
        actions={
          <button className="vm-btn ghost" onClick={markAllChangesSeen}>
            Mark read
          </button>
        }
      />
      <div className="screen-scroll">
        <ConnectedChoice
          options={[
            { id: "all", label: "All", badge: changes.length },
            { id: "attendance", label: "Attendance" },
            { id: "marks", label: "Marks" },
          ]}
          value={filter}
          onChange={setFilter}
        />

        {shown.length === 0 ? (
          <SectionCard title="No changes right now" subtitle="Simulate a change below or refresh Campus Connect" />
        ) : (
          shown.map((c) => (
            <SectionCard
              key={c.id}
              title={c.title}
              subtitle={`${c.courseCode} · ${c.at}`}
              right={<StatusChip label={c.urgent ? "Needs look" : c.kind} tone={c.urgent ? "danger" : "accent"} />}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
                <StatusChip label={c.before} />
                <span>→</span>
                <StatusChip label={c.after} tone={c.urgent ? "warning" : "success"} />
              </div>
            </SectionCard>
          ))
        )}

        <div style={{ display: "flex", gap: 8 }}>
          <button className="vm-btn tonal" style={{ flex: 1 }} onClick={simulateChange}>
            Simulate change
          </button>
          {changes.length > 0 && (
            <button className="vm-btn danger" onClick={clearChanges}>
              Clear
            </button>
          )}
        </div>
      </div>
    </>
  );
}

export function WrappedScreen() {
  const { snapshot, settings, updateSettings } = useApp();
  const [slide, setSlide] = useState(0);

  const totalHeld = snapshot.attendance.reduce((s, c) => s + c.held, 0);
  const totalAttended = snapshot.attendance.reduce((s, c) => s + c.attended, 0);
  const overallPct = totalHeld > 0 ? Math.round((totalAttended / totalHeld) * 100) : 100;

  const dayCounts = (["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const).map((d) => ({
    day: d,
    count: snapshot.timetable.filter((t) => t.day === d).length,
  }));
  const busiest = [...dayCounts].sort((a, b) => b.count - a.count)[0] ?? { day: "Tue", count: 5 };
  const fullDays: Record<string, string> = {
    Mon: "Monday",
    Tue: "Tuesday",
    Wed: "Wednesday",
    Thu: "Thursday",
    Fri: "Friday",
    Sat: "Saturday",
  };

  const bestCourse =
    [...snapshot.attendance].sort((a, b) => b.percent - a.percent)[0] ?? snapshot.attendance[0];

  const slides = [
    {
      id: "attendance",
      bg: "#0F2A1F",
      fg: "#ECFDF5",
      muted: "#A7F3D0",
      badgeBg: "#6EE7B7",
      badgeFg: "#062317",
      kicker: `${snapshot.profile.semester} · AUS`,
      scallop: `${overallPct}%`,
      scallopShape: "burst" as const,
      headline: "You showed up.",
      sub: `${totalAttended} of ${totalHeld} classes attended, across ${snapshot.attendance.length} courses.`,
    },
    {
      id: "intro",
      bg: "#31279B",
      fg: "#FFFFFF",
      muted: "#C7D2FE",
      badgeBg: "#E0E7FF",
      badgeFg: "#1E1B4B",
      kicker: `${snapshot.courses.length} COURSES · ${snapshot.profile.branch}`,
      scallop: `IV26`,
      scallopShape: "cookie9" as const,
      headline: "Semester, wrapped",
      sub: settings.wrappedHideName
        ? "Let's check the receipts."
        : `${snapshot.profile.name}, let's check the receipts.`,
    },
    {
      id: "busiest",
      bg: "#D8DFFF",
      fg: "#272185",
      muted: "#4338CA",
      badgeBg: "#4F46E5",
      badgeFg: "#FFFFFF",
      kicker: "BUSIEST DAY",
      scallop: busiest.day,
      scallopShape: "sunny" as const,
      headline: fullDays[busiest.day] ?? busiest.day,
      sub: `${busiest.count} periods scheduled, back to back.`,
    },
    {
      id: "top",
      bg: "#FDE68A",
      fg: "#272185",
      muted: "#78350F",
      badgeBg: "#F59E0B",
      badgeFg: "#1F1600",
      kicker: settings.wrappedHideGrades ? "TOP COURSE" : `CGPA ${snapshot.profile.cgpa.toFixed(2)}`,
      scallop: bestCourse?.abbr ?? "TOP",
      scallopShape: "cookie9" as const,
      headline: bestCourse?.name ?? "Top Course",
      sub: settings.wrappedHideGrades
        ? `${bestCourse?.percent.toFixed(1) ?? "90.0"}% attendance · grades hidden`
        : `${bestCourse?.percent.toFixed(1) ?? "90.0"}% standing · ${snapshot.profile.creditsEarned} credits earned`,
    },
  ];

  const cur = slides[slide];

  return (
    <>
      <TopBar title="Semester Wrapped" />
      <div className="screen-scroll">
        <div
          className="vm-card"
          style={{
            background: cur.bg,
            color: cur.fg,
            borderColor: "transparent",
            padding: 20,
            minHeight: 330,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          {/* Story Progress Segments matching wrapped.webp */}
          <div>
            <div style={{ display: "flex", gap: 5, marginBottom: 16 }}>
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  onClick={() => setSlide(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  style={{
                    flex: 1,
                    height: 4,
                    borderRadius: 99,
                    border: "none",
                    background: idx === slide ? cur.fg : `${cur.fg}38`,
                    cursor: "pointer",
                  }}
                />
              ))}
            </div>
            <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: 1.1, color: cur.muted }}>
              {cur.kicker}
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "center", padding: "18px 0" }}>
            <ScallopedBadge shape={cur.scallopShape} size={132} fill={cur.badgeBg} color={cur.badgeFg}>
              <span className="nums" style={{ fontSize: 34, fontWeight: 900, letterSpacing: "-0.04em" }}>
                {cur.scallop}
              </span>
            </ScallopedBadge>
          </div>

          <div>
            <div style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.15, letterSpacing: "-0.02em" }}>
              {cur.headline}
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: cur.muted, marginTop: 6 }}>
              {cur.sub}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16, gap: 8 }}>
              <button
                className="vm-btn outline"
                style={{
                  flex: 1,
                  borderColor: `${cur.fg}44`,
                  color: cur.fg,
                  padding: "7px 10px",
                }}
                onClick={() => setSlide((s) => (s - 1 + slides.length) % slides.length)}
              >
                <ArrowLeft size={15} /> Previous
              </button>
              <button
                className="vm-btn outline"
                style={{
                  flex: 1,
                  borderColor: `${cur.fg}44`,
                  color: cur.fg,
                  padding: "7px 10px",
                }}
                onClick={() => setSlide((s) => (s + 1) % slides.length)}
              >
                Next <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>

        <ListGroup title="Privacy switches (before sharing)">
          <div style={{ background: "var(--card)", padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontWeight: 600 }}>Hide grades & CGPA</span>
            <Switch
              checked={settings.wrappedHideGrades}
              onChange={(v) => updateSettings({ wrappedHideGrades: v })}
            />
          </div>
          <div style={{ background: "var(--card)", padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontWeight: 600 }}>Hide student name</span>
            <Switch
              checked={settings.wrappedHideName}
              onChange={(v) => updateSettings({ wrappedHideName: v })}
            />
          </div>
        </ListGroup>
      </div>
    </>
  );
}

export function InspectorScreen() {
  const { flows, refreshAll } = useApp();
  return (
    <>
      <TopBar
        title="Inspector & Flow Log"
        actions={
          <button className="vm-btn tonal" onClick={refreshAll}>
            Run Sync
          </button>
        }
      />
      <div className="screen-scroll">
        <SectionCard title="Campus Connect Network Waterfall" subtitle="Mirrors vitap-mate's Flow Log & route/status pills" />
        {flows.map((f) => (
          <SectionCard
            key={f.id}
            title={f.endpoint}
            subtitle={`${f.at} · ${f.summary}`}
            right={
              <StatusChip
                label={`${f.statusCode} · ${f.durationMs}ms`}
                tone={f.statusCode >= 400 ? "danger" : "success"}
              />
            }
          >
            <StatusChip label={f.source} tone="accent" />
          </SectionCard>
        ))}
      </div>
    </>
  );
}

export function DeveloperScreen() {
  const {
    settings,
    livePayload,
    updateSettings,
    simulateChange,
    examSimulated401,
    setExamSimulated401,
    setOverrideAttendance,
    showToast,
  } = useApp();

  return (
    <>
      <TopBar title="Developer" />
      <div className="screen-scroll">
        <SectionCard title="Test Snapshot Profile" subtitle="Switch instantly between rich testing data & Day-1 Campus Connect mirror">
          <ConnectedChoice
            options={[
              { id: "midsem", label: "Mid-Sem Test" },
              { id: "day1", label: "Day-1 Mirror (Dec 8)" },
              ...(livePayload ? [{ id: "live" as const, label: "Live Sync" }] : []),
            ]}
            value={settings.snapshotId}
            onChange={(id) => {
              setOverrideAttendance(null);
              updateSettings({ snapshotId: id });
              showToast(
                id === "midsem"
                  ? "Loaded Mid-Semester Test"
                  : id === "day1"
                    ? "Loaded Day-1 Live Mirror"
                    : "Live sync stays active",
                id === "live" ? `${livePayload?.attendance.length ?? 0} live courses loaded` : undefined
              );
            }}
          />
        </SectionCard>

        <SectionCard title="Fault & Event Simulation">
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button className="vm-btn tonal" onClick={simulateChange}>
              Simulate Attendance Change (+1 class)
            </button>
            <button
              className="vm-btn outline"
              onClick={() => {
                setExamSimulated401(!examSimulated401);
                showToast(
                  !examSimulated401 ? "Simulated 401 on Exams" : "Restored Exams schedule",
                  "Open Exams tab to verify"
                );
              }}
            >
              {examSimulated401 ? "Disable simulated 401 on Exams" : "Simulate 401 on ShowStudentData"}
            </button>
          </div>
        </SectionCard>

        <SectionCard title="Refresh Times & Tunables">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <SliderRow
              label="Page max age (hours)"
              value={settings.tunables.pageMaxAgeH}
              min={1}
              max={48}
              step={1}
              display={`${settings.tunables.pageMaxAgeH} h`}
              onChange={(v) =>
                updateSettings((p) => ({ ...p, tunables: { ...p.tunables, pageMaxAgeH: v } }))
              }
            />
            <SliderRow
              label="Request timeout (seconds)"
              value={settings.tunables.requestTimeoutS}
              min={5}
              max={60}
              step={5}
              display={`${settings.tunables.requestTimeoutS} s`}
              onChange={(v) =>
                updateSettings((p) => ({ ...p, tunables: { ...p.tunables, requestTimeoutS: v } }))
              }
            />
          </div>
        </SectionCard>
      </div>
    </>
  );
}

export function SandboxScreen() {
  const {
    snapshot,
    settings,
    setOverrideAttendance,
    addFlowLog,
    showToast,
    pushScreen,
    livePayload,
    liveSource,
    liveSessionOnly,
    setLiveSessionOnly,
    applyLiveSyncPayload,
    importLiveSyncFile,
    clearLiveSyncPayload,
  } = useApp();
  const [rawInput, setRawInput] = useState("");

  const sampleHtml = `<table>
  <tr><td>1</td><td>DEMO101-Algorithms & Logic</td><td>1001-Prof. Sample Faculty A</td><td>30</td><td>27</td><td>90.00</td></tr>
  <tr><td>2</td><td>DEMO102-Database Management Systems</td><td>1002-Prof. Sample Faculty B</td><td>36</td><td>25</td><td>69.44</td></tr>
  <tr><td>3</td><td>DEMO103-Operating Systems</td><td>1003-Prof. Sample Faculty C</td><td>28</td><td>22</td><td>78.57</td></tr>
</table>`;

  const handleParse = () => {
    const trimmed = rawInput.trim();
    let payloadIssue: string | null = null;
    if (trimmed.startsWith("{")) {
      try {
        const parsedJson: unknown = JSON.parse(trimmed);
        payloadIssue = describeLivePayloadIssue(parsedJson);
        if (!payloadIssue) {
          applyLiveSyncPayload(parsedJson as LiveSyncPayload, "paste", { sessionOnly: liveSessionOnly });
          pushScreen("timetable");
          return;
        }
        // Not a full payload — fall through: it may be a raw portal dump ({"d":"<table>…"})
      } catch {
        // Not valid JSON; fall through to HTML / PageMethod parser
      }
    }

    const { parsedRows, sourceFormat } = parseCampusConnectAttendanceFromHtml(rawInput);
    if (parsedRows.length === 0) {
      showToast(
        payloadIssue ? "Invalid live sync JSON" : "No live JSON or attendance rows matched",
        payloadIssue ?? "Paste extension Live Sync JSON or 6-column HTML",
        { tone: "danger" }
      );
      return;
    }

    const updated = snapshot.attendance.map((orig) => {
      const match = parsedRows.find(
        (r) =>
          r.course.toLowerCase().includes(orig.code.toLowerCase()) ||
          r.course.toLowerCase().includes(orig.name.toLowerCase())
      );
      if (!match) return orig;
      return {
        ...orig,
        held: match.held,
        attended: match.attended,
        percent: match.percent,
      };
    });

    setOverrideAttendance(updated);
    addFlowLog({
      endpoint: `SANDBOX /parse (${sourceFormat})`,
      source: "TestingSandbox",
      statusCode: 200,
      durationMs: 14,
      summary: `Parsed ${parsedRows.length} attendance rows into live preview`,
    });
    showToast(`Parsed ${parsedRows.length} courses!`, "Attendance screen updated", { tone: "success" });
    pushScreen("attendance");
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (await importLiveSyncFile(file, { sessionOnly: liveSessionOnly })) {
      pushScreen("timetable");
    }
  };

  const handleDownloadLiveJson = () => {
    if (!livePayload) return;
    const blob = new Blob([JSON.stringify(livePayload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(livePayload.profile?.rollNo || "aditya-mate").toLowerCase()}.adityamate.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Downloaded sync snapshot", "Transfer to phone & tap Import .json File");
  };

  return (
    <>
      <TopBar title="Live Sync & Parser Sandbox" />
      <div className="screen-scroll">
        <SectionCard
          title={
            livePayload
              ? `Live Student Data (${livePayload.profile?.name || "Student"} · ${livePayload.profile?.rollNo || "AUS"})`
              : "Chrome Extension & Mobile Sync"
          }
          subtitle={
            livePayload
              ? `Source: ${liveSource === "extension" ? "Chrome Extension" : "Imported .json"} (${liveSessionOnly ? "This tab only" : "Saved in this browser"}) · Synced ${new Date(livePayload.syncedAt).toLocaleString()} · ${livePayload.attendance.length} courses, ${livePayload.timetable.length} slots`
              : "Use the Chrome/Edge extension on desktop (or Kiwi/Edge Canary Android), or import your own .json file right here on mobile."
          }
          right={
            <StatusChip
              label={settings.snapshotId === "live" && livePayload ? "Active" : livePayload ? "Saved" : "Waiting"}
              tone={settings.snapshotId === "live" && livePayload ? "success" : "accent"}
            />
          }
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              padding: "10px 12px",
              marginBottom: 12,
              borderRadius: 14,
              background: "var(--surface-high)",
              border: "1px solid var(--border)",
            }}
          >
            <div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>Shared device (this tab only)</div>
              <div style={{ fontSize: 11.5, color: "var(--muted-fg)", marginTop: 2 }}>
                Keep ON if testing multiple students on one browser — clears automatically when you close this tab.
              </div>
            </div>
            <Switch
              checked={liveSessionOnly}
              onChange={setLiveSessionOnly}
              label="Shared device (this tab only)"
            />
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <label className="vm-btn tonal" style={{ cursor: "pointer" }}>
              <Upload size={14} /> {livePayload ? "Switch / Import .json" : "Import .json File"}
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileImport}
                style={{ display: "none" }}
              />
            </label>
            {livePayload && (
              <>
                <button className="vm-btn outline" onClick={handleDownloadLiveJson}>
                  <Download size={14} /> Export .json
                </button>
                <button className="vm-btn outline" onClick={() => pushScreen("profile")}>
                  View Profile
                </button>
                <button className="vm-btn danger" onClick={clearLiveSyncPayload}>
                  Clear Live
                </button>
              </>
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Live Campus Connect Importer"
          subtitle="Paste full Live Sync JSON from the extension (or raw ShowStudentProfileNew HTML/JSON) to load immediately."
        >
          <textarea
            rows={7}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder="Paste Aditya Mate Extension JSON (schema: 1) or <table> HTML here..."
            style={{
              width: "100%",
              padding: 10,
              borderRadius: 12,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              color: "var(--fg)",
              fontSize: 12,
              fontFamily: "monospace",
            }}
          />
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button className="vm-btn outline" onClick={() => setRawInput(sampleHtml)}>
              Load Sample HTML
            </button>
            <button className="vm-btn primary" style={{ flex: 1 }} onClick={handleParse}>
              Import / Parse to App
            </button>
          </div>
        </SectionCard>

        <SectionCard
          title="On-Device Privacy & Multi-User Isolation"
          subtitle="Imported .json files live strictly inside your own browser — never sent to any server or other people's devices."
        >
          <div style={{ fontSize: 12.5, color: "var(--muted-fg)", lineHeight: 1.55 }}>
            <div><strong>1. Install as Phone App:</strong> In mobile Chrome/Safari, tap Share / Menu → <em>Add to Home screen</em>.</div>
            <div><strong>2. Sync Your Real Data:</strong> Run the extension in Chrome/Edge on PC (or Edge Canary/Kiwi on Android) → click <em>Download .json</em> → tap <em>Import .json File</em> above on your own phone.</div>
            <div><strong>3. Sharing a Laptop/Browser?</strong> Turn ON <em>Shared device (this tab only)</em> or tap <em>Clear Live</em> before handing over so the next student never sees your data.</div>
            <div><strong>4. Privacy First:</strong> Aadhaar, bank account, mobile numbers, fees & passwords are never exported.</div>
          </div>
        </SectionCard>
      </div>
    </>
  );
}

export function AboutScreen() {
  const { settings, updateSettings, showToast } = useApp();
  const [taps, setTaps] = useState(0);

  const handleVersionTap = () => {
    const next = taps + 1;
    if (next >= 7) {
      setTaps(0);
      updateSettings({ developerEnabled: true });
      showToast("Developer options unlocked", "Find them under Settings → Advanced");
    } else {
      setTaps(next);
      if (settings.developerEnabled && next === 1) {
        showToast("Developer options already enabled");
      }
    }
  };

  return (
    <>
      <TopBar title="About" />
      <div className="screen-scroll">
        <SectionCard
          title="Aditya Mate (Testing Preview)"
          subtitle="Material 3 Expressive companion built on vitap-mate's UI/UX & Aditya University AUS Campus Connect schemas"
        >
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <StatusChip label="Portal: info.aec.edu.in/aus" tone="accent" />
            <StatusChip label="No Fees / No Bloat" tone="success" />
          </div>
        </SectionCard>

        <ListGroup>
          <div
            onClick={handleVersionTap}
            style={{
              background: "var(--card)",
              padding: "14px 16px",
              cursor: "pointer",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <div style={{ fontWeight: 700 }}>Version 1.0.0-test</div>
              <div style={{ fontSize: 12, color: "var(--muted-fg)" }}>
                Tap 7 times to toggle Developer options ({taps}/7)
              </div>
            </div>
            <StatusChip label={settings.developerEnabled ? "Dev ON" : "Dev OFF"} />
          </div>
        </ListGroup>
      </div>
    </>
  );
}
