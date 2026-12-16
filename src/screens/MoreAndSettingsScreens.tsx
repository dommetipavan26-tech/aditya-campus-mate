import {
  Activity,
  Bell,
  BellRing,
  Bug,
  CalendarCheck,
  CalendarRange,
  Check,
  ChevronRight,
  CloudDownload,
  FlaskConical,
  Info,
  LogOut,
  Moon,
  Palette,
  PanelBottom,
  Pin,
  RefreshCw,
  RotateCcw,
  Sparkles,
  SunMoon,
  Trash2,
  TriangleAlert,
  Upload,
  Vibrate,
  WandSparkles,
  Wrench,
  ZoomIn,
} from "lucide-react";
import {
  APP_PALETTES,
  DESIGN_PRESETS,
  DisplaySize,
  PaletteId,
  ThemeMode,
} from "../design/designSystem";
import { FEATURES, ScreenId, useApp } from "../state/appStore";
import {
  ConnectedChoice,
  FeatureIcon,
  GroupItem,
  ListGroup,
  SectionCard,
  StatusChip,
  Switch,
  TopBar,
} from "../components/DesignPrimitives";

/* ─────────────────────────── MORE HUB ─────────────────────────── */

export function MoreScreen() {
  const {
    settings,
    snapshot,
    livePayload,
    importLiveSyncFile,
    clearLiveSyncPayload,
    updateSettings,
    showToast,
    pushScreen,
    navigateTab,
    refreshing,
    refreshStatus,
    refreshAll,
    unseenChangesCount,
  } = useApp();

  const curPresetId = settings.designConfig.presetId;
  const isLive = Boolean(livePayload && settings.snapshotId === "live");

  const handleUploadJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (await importLiveSyncFile(file)) {
      navigateTab("timetable");
    }
  };

  const groups: ("Classes" | "Exams & results" | "Campus" | "Tools")[] = [
    "Classes",
    "Exams & results",
    "Campus",
    "Tools",
  ];

  return (
    <>
      <TopBar title="More" showBack={false} />
      <div className="screen-scroll">
        {/* Instant Theme Vibe Bar */}
        <SectionCard style={{ padding: 14 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <Palette size={15} style={{ color: "var(--accent)" }} />
              <span style={{ fontWeight: 800, fontSize: 13.5 }}>App Vibe</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button
                type="button"
                onClick={() =>
                  updateSettings({ themeMode: settings.themeMode === "dark" ? "light" : "dark" })
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "4px 9px",
                  borderRadius: 999,
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                  color: "var(--fg)",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <SunMoon size={12} />
                {settings.themeMode === "dark" ? "Light" : "Dark"}
              </button>
              <button
                type="button"
                onClick={() => pushScreen("theme_studio")}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "var(--accent)",
                  fontSize: 11.5,
                  fontWeight: 800,
                  cursor: "pointer",
                  padding: "4px 2px",
                }}
              >
                Studio →
              </button>
            </div>
          </div>

          <div className="no-scrollbar" style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 2 }}>
            {DESIGN_PRESETS.map((preset) => {
              const active = curPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    updateSettings((prev) => ({
                      ...prev,
                      designConfig: {
                        ...preset.config,
                        savedPresets: prev.designConfig.savedPresets,
                      },
                    }));
                    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
                      try {
                        navigator.vibrate(8);
                      } catch {
                        // Ignore
                      }
                    }
                    showToast(`Vibe: ${preset.label}`, preset.tagline);
                  }}
                  style={{
                    flexShrink: 0,
                    width: 96,
                    padding: 8,
                    borderRadius: "calc(14px * var(--corner-scale))",
                    border: `1.5px solid ${active ? "var(--accent)" : "var(--border)"}`,
                    background: active ? "var(--accent-subtle)" : "var(--surface)",
                    color: active ? "var(--on-accent-subtle)" : "var(--fg)",
                    cursor: "pointer",
                    textAlign: "left",
                    display: "flex",
                    flexDirection: "column",
                    gap: 7,
                  }}
                >
                  <div
                    style={{
                      width: "100%",
                      height: 30,
                      borderRadius: 8,
                      background: preset.previewSurface,
                      border: "1px solid rgba(128,128,128,0.22)",
                      padding: 5,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      position: "relative",
                    }}
                  >
                    <span
                      style={{
                        width: 24,
                        height: 8,
                        borderRadius: 999,
                        background: preset.previewPrimary,
                      }}
                    />
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 999,
                        background: preset.previewAccent,
                      }}
                    />
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                    <span
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {preset.label}
                    </span>
                    {active && <Check size={12} style={{ color: "var(--accent)", flexShrink: 0 }} />}
                  </div>
                </button>
              );
            })}
          </div>
        </SectionCard>

        {/* Campus Connect Sync Card (1-tap .json upload & live status on mobile) */}
        <SectionCard style={{ padding: 14 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 13.5 }}>Campus Connect Data</div>
              <div className="nums" style={{ fontSize: 12, color: "var(--muted-fg)", marginTop: 2 }}>
                {isLive
                  ? `Live synced · ${livePayload?.profile?.rollNo || "AUS"}`
                  : "Sample preview · Upload .adityamate.json"}
              </div>
            </div>
            <StatusChip label={isLive ? "Live" : "Demo"} tone={isLive ? "success" : "neutral"} />
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <label
              className="vm-btn tonal"
              style={{ flex: 1, minHeight: 36, padding: "6px 12px", fontSize: 12.5, cursor: "pointer" }}
            >
              <Upload size={14} /> {isLive ? "Switch .json" : "Upload .json"}
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleUploadJson}
                style={{ display: "none" }}
              />
            </label>
            {isLive ? (
              <button
                type="button"
                className="vm-btn outline"
                onClick={clearLiveSyncPayload}
                style={{ minHeight: 36, padding: "6px 12px", fontSize: 12.5 }}
              >
                <Trash2 size={14} /> Clear
              </button>
            ) : (
              <button
                type="button"
                className="vm-btn outline"
                onClick={() => pushScreen("sandbox")}
                style={{ minHeight: 36, padding: "6px 12px", fontSize: 12.5 }}
              >
                Sync Guide
              </button>
            )}
          </div>
        </SectionCard>

        {/* Semester Wrapped Card */}
        <SectionCard
          onClick={() => pushScreen("wrapped")}
          title="Semester Wrapped"
          subtitle={`${snapshot.profile.semester} · Recap & CGPA story`}
          right={<StatusChip label="Open" tone="accent" />}
          style={{
            background: "linear-gradient(135deg, var(--primary-container), var(--accent-subtle))",
            color: "var(--on-primary-container)",
            borderColor: "transparent",
          }}
        />

        {/* Unseen Changes Card */}
        {unseenChangesCount > 0 && (
          <SectionCard
            onClick={() => pushScreen("inbox")}
            title={`${unseenChangesCount} new ${unseenChangesCount === 1 ? "change" : "changes"}`}
            subtitle="Since you last checked Campus Connect"
            right={<StatusChip label={String(unseenChangesCount)} tone="warning" />}
            style={{
              background: "var(--warning-subtle)",
              color: "var(--on-warning-subtle)",
              borderColor: "transparent",
            }}
          />
        )}

        {/* Grouped 3-Column Feature Grid */}
        {groups.map((grp) => {
          const items = FEATURES.filter((f) => f.group === grp);
          return (
            <div key={grp}>
              <div className="list-group-header">
                <span>{grp}</span>
              </div>
              <div className="feature-grid-3">
                {items.map((f) => {
                  const pinned = settings.navTabs.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      className="feature-tile"
                      onClick={() => (pinned ? navigateTab(f.id) : pushScreen(f.id))}
                    >
                      {pinned && (
                        <span
                          style={{
                            position: "absolute",
                            top: 8,
                            right: 8,
                            width: 20,
                            height: 20,
                            borderRadius: 999,
                            background: "var(--accent-subtle)",
                            color: "var(--on-accent-subtle)",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                          title="Pinned in navigation bar"
                        >
                          <Pin size={11} />
                        </span>
                      )}
                      <span
                        className="theme-badge"
                        style={{
                          width: 48,
                          height: 48,
                          background: pinned ? "var(--primary)" : "var(--secondary-container)",
                          color: pinned ? "var(--on-primary)" : "var(--on-secondary-container)",
                        }}
                      >
                        <FeatureIcon id={f.id} size={22} />
                      </span>
                      <span style={{ fontSize: 12.5, fontWeight: 700 }}>{f.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* App Tools List */}
        <ListGroup title="App">
          <GroupItem
            title="Changes inbox"
            detail={unseenChangesCount > 0 ? `${unseenChangesCount} unread updates` : "All caught up"}
            icon={Bell}
            tone={unseenChangesCount > 0 ? "warning" : undefined}
            trailing={<ChevronRight size={18} />}
            onClick={() => pushScreen("inbox")}
          />
          <GroupItem
            title="Refresh all"
            detail={refreshStatus ?? "Update all Campus Connect pages now"}
            icon={CloudDownload}
            active={refreshing}
            trailing={refreshing ? <RefreshCw size={18} /> : <ChevronRight size={18} />}
            onClick={refreshAll}
            below={
              refreshing ? (
                <div className="progress-track" style={{ marginTop: 8, height: 6 }}>
                  <div className="progress-fill" style={{ width: "75%", background: "var(--accent)" }} />
                </div>
              ) : null
            }
          />
          <GroupItem
            title="Portal Parser Sandbox"
            detail="Paste live Campus Connect HTML/JSON to test parsing"
            icon={FlaskConical}
            tone="accent"
            trailing={<ChevronRight size={18} />}
            onClick={() => pushScreen("sandbox")}
          />
          <GroupItem
            title="Settings"
            detail="Themes, Theme Studio, insights & bar tabs"
            icon={Palette}
            trailing={<ChevronRight size={18} />}
            onClick={() => pushScreen("settings")}
          />
          <GroupItem
            title="About"
            detail="Version 1.0.0-test · Aditya Campus Connect"
            icon={Info}
            trailing={<ChevronRight size={18} />}
            onClick={() => pushScreen("about")}
          />
        </ListGroup>
      </div>
    </>
  );
}

/* ─────────────────────────── SETTINGS HUB ─────────────────────────── */

export function SettingsScreen() {
  const { settings, updateSettings, snapshot, pushScreen, resetAllSettings, livePayload } = useApp();

  const needs: { title: string; detail: string; target: ScreenId }[] = [];
  if (!settings.calculatedInsights) {
    needs.push({
      title: "Calculated insights are off",
      detail: "Turn on in Numbers & insights for 75% skip calculators & CGPA planner",
      target: "settings_insights",
    });
  }

  return (
    <>
      <TopBar title="Settings" />
      <div className="screen-scroll">
        {/* Profile Header */}
        <SectionCard
          onClick={() => pushScreen("profile")}
          title={snapshot.profile.name}
          subtitle={`${snapshot.profile.rollNo} · ${snapshot.profile.course} ${snapshot.profile.branch}`}
          right={
            <StatusChip
              label={
                settings.snapshotId === "live" && livePayload
                  ? "Live Synced"
                  : snapshot.id === "day1"
                    ? "Day-1 Mirror"
                    : "Test Snapshot"
              }
              tone={settings.snapshotId === "live" && livePayload ? "success" : "accent"}
            />
          }
        />

        {/* Needs Attention Card */}
        {needs.length > 0 && (
          <div
            style={{
              borderRadius: "calc(20px * var(--corner-scale))",
              background: "var(--warning-subtle)",
              color: "var(--on-warning-subtle)",
              padding: "12px 14px",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 800 }}>Needs attention · {needs.length}</div>
            {needs.map((n) => (
              <button
                key={n.title}
                onClick={() => pushScreen(n.target)}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "inherit",
                  padding: 0,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <TriangleAlert size={18} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{n.title}</div>
                  <div style={{ fontSize: 12, opacity: 0.85 }}>{n.detail}</div>
                </div>
                <ChevronRight size={17} />
              </button>
            ))}
          </div>
        )}

        {/* Academic Context Group */}
        <ListGroup title="Academic context">
          <GroupItem
            title="Active semester"
            detail={snapshot.semesters.find((s) => s.id === settings.selectedSemester)?.label ?? "IV Semester"}
            icon={CalendarRange}
            trailing={<ChevronRight size={18} />}
            onClick={() => pushScreen("marks")}
          />
          <GroupItem
            title="Show another semester on pages"
            detail="Semester switcher bar on Marks & Grades"
            icon={CalendarCheck}
            trailing={
              <Switch
                checked={settings.semesterPicker}
                onChange={(v) => updateSettings({ semesterPicker: v })}
                label="Show another semester on pages"
              />
            }
            onClick={() => updateSettings({ semesterPicker: !settings.semesterPicker })}
          />
        </ListGroup>

        {/* Main Nested Settings Pages */}
        <ListGroup>
          <GroupItem
            title="Notifications & updates"
            detail={`${settings.backgroundSync ? `Every ${settings.syncHours} h` : "Off"}${settings.liveUpdates ? " · Live updates on" : ""}`}
            icon={BellRing}
            trailing={<ChevronRight size={18} />}
            onClick={() => pushScreen("settings_notifications")}
          />
          <GroupItem
            title="Appearance"
            detail={`${settings.themeMode.toUpperCase()} · ${
              DESIGN_PRESETS.find((p) => p.id === settings.designConfig.presetId)?.label ?? "Custom"
            }${settings.pureBlack ? " · Pure black" : ""}`}
            icon={Palette}
            trailing={<ChevronRight size={18} />}
            onClick={() => pushScreen("settings_appearance")}
          />
          <GroupItem
            title="Numbers & insights"
            detail={
              settings.calculatedInsights
                ? settings.showSkipAdvice
                  ? "On · Classes you can skip"
                  : "On"
                : "Off"
            }
            icon={Sparkles}
            trailing={<ChevronRight size={18} />}
            onClick={() => pushScreen("settings_insights")}
          />
        </ListGroup>

        <ListGroup>
          <GroupItem
            title="Advanced"
            detail={`Inspector · Sandbox${settings.developerEnabled ? " · Developer" : ""}`}
            icon={Wrench}
            trailing={<ChevronRight size={18} />}
            onClick={() => pushScreen("settings_advanced")}
          />
        </ListGroup>

        <button
          className="vm-btn danger"
          style={{ width: "100%", padding: "14px 16px" }}
          onClick={resetAllSettings}
        >
          <LogOut size={17} /> Reset Testing Session & Preferences
        </button>
      </div>
    </>
  );
}

/* ─────────────────────────── NOTIFICATIONS SETTINGS ─────────────────────────── */

export function SettingsNotificationsScreen() {
  const { settings, updateSettings } = useApp();

  const toggleKind = (k: string) => {
    updateSettings((prev) => ({
      ...prev,
      notifyKinds: { ...prev.notifyKinds, [k]: !prev.notifyKinds[k] },
    }));
  };

  return (
    <>
      <TopBar title="Notifications & updates" />
      <div className="screen-scroll">
        <ListGroup title="Sync & checks">
          <GroupItem
            title="Check for changes"
            detail="Background sync for attendance, marks & schedule updates"
            icon={RefreshCw}
            trailing={
              <Switch
                checked={settings.backgroundSync}
                onChange={(v) => updateSettings({ backgroundSync: v })}
              />
            }
            onClick={() => updateSettings({ backgroundSync: !settings.backgroundSync })}
          />
          <div style={{ background: "var(--card)", padding: "12px 16px" }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>Sync frequency</div>
            <ConnectedChoice
              options={[
                { id: "3", label: "3 h" },
                { id: "6", label: "6 h" },
                { id: "12", label: "12 h" },
                { id: "24", label: "Daily" },
              ]}
              value={String(settings.syncHours)}
              onChange={(v) => updateSettings({ syncHours: Number(v) as 3 | 6 | 12 | 24 })}
            />
          </div>
          <GroupItem
            title="Keep pages up to date"
            detail="Auto-refresh when opening a screen or returning to app"
            icon={CloudDownload}
            trailing={
              <Switch
                checked={settings.autoRefresh}
                onChange={(v) => updateSettings({ autoRefresh: v })}
              />
            }
            onClick={() => updateSettings({ autoRefresh: !settings.autoRefresh })}
          />
        </ListGroup>

        <ListGroup title="Live status & classroom mode">
          <GroupItem
            title="Live updates"
            detail="Show ongoing class & upcoming exam progress pill"
            icon={Activity}
            trailing={
              <Switch
                checked={settings.liveUpdates}
                onChange={(v) => updateSettings({ liveUpdates: v })}
              />
            }
            onClick={() => updateSettings({ liveUpdates: !settings.liveUpdates })}
          />
          <GroupItem
            title="In class mode (Auto-DND)"
            detail="Show DND status badge during scheduled class hours"
            icon={Moon}
            trailing={
              <Switch
                checked={settings.classMode}
                onChange={(v) => updateSettings({ classMode: v })}
              />
            }
            onClick={() => updateSettings({ classMode: !settings.classMode })}
          />
        </ListGroup>

        <ListGroup title="Notify me about">
          {Object.entries(settings.notifyKinds).map(([k, on]) => (
            <GroupItem
              key={k}
              title={k.charAt(0).toUpperCase() + k.slice(1)}
              trailing={<Switch checked={on} onChange={() => toggleKind(k)} />}
              onClick={() => toggleKind(k)}
            />
          ))}
        </ListGroup>
      </div>
    </>
  );
}

/* ─────────────────────────── APPEARANCE SETTINGS ─────────────────────────── */

export function SettingsAppearanceScreen() {
  const { settings, updateSettings, pushScreen, triggerThemeEffect, showToast } = useApp();
  const cfg = settings.designConfig;

  const activePresetLabel =
    DESIGN_PRESETS.find((p) => p.id === cfg.presetId)?.label ??
    cfg.savedPresets.find((s) => s.id === cfg.presetId)?.name ??
    "Custom";

  return (
    <>
      <TopBar title="Appearance" />
      <div className="screen-scroll">
        {/* Design Style Horizontal Carousel */}
        <SectionCard title="Design style" subtitle="One-tap theme packs from vitap-mate">
          <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 4 }}>
            {DESIGN_PRESETS.map((preset) => {
              const selected =
                cfg.presetId === preset.id &&
                cfg.surfaceId === preset.config.surfaceId &&
                cfg.controlsId === preset.config.controlsId;
              return (
                <button
                  key={preset.id}
                  onClick={() => {
                    updateSettings({
                      designConfig: { ...preset.config, savedPresets: cfg.savedPresets },
                    });
                    triggerThemeEffect();
                    showToast(`Applied ${preset.label}`, preset.tagline);
                  }}
                  style={{
                    minWidth: 112,
                    padding: 8,
                    borderRadius: "calc(16px * var(--corner-scale))",
                    border: `2px solid ${selected ? "var(--primary)" : "var(--border)"}`,
                    background: "var(--surface)",
                    color: "var(--fg)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 6,
                    cursor: "pointer",
                  }}
                >
                  <div
                    style={{
                      width: "100%",
                      height: 46,
                      borderRadius: 10,
                      background: preset.previewSurface,
                      padding: 6,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      border: "1px solid rgba(0,0,0,0.08)",
                    }}
                  >
                    <div style={{ width: "62%", height: 8, borderRadius: 99, background: preset.previewPrimary }} />
                    <div style={{ width: "90%", height: 8, borderRadius: 99, background: preset.previewAccent, opacity: 0.55 }} />
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700 }}>{preset.label}</div>
                  {preset.badge && (
                    <div style={{ fontSize: 10, color: "var(--accent)", fontWeight: 700 }}>{preset.badge}</div>
                  )}
                </button>
              );
            })}
          </div>
        </SectionCard>

        <ListGroup>
          <GroupItem
            title="Theme Studio"
            detail={`${activePresetLabel} · Mix surfaces, glass, pixel, atmospheres & sliders`}
            icon={WandSparkles}
            tone="accent"
            trailing={<ChevronRight size={18} />}
            onClick={() => pushScreen("theme_studio")}
          />
        </ListGroup>

        {/* Theme Mode + Pure Black */}
        <SectionCard title="Theme mode" right={<SunMoon size={18} />}>
          <ConnectedChoice
            options={[
              { id: "system", label: "System" },
              { id: "light", label: "Light" },
              { id: "dark", label: "Dark" },
            ]}
            value={settings.themeMode}
            onChange={(m) => updateSettings({ themeMode: m as ThemeMode })}
          />
        </SectionCard>

        <ListGroup>
          <GroupItem
            title="Pure black"
            detail="True #000000 OLED backgrounds in dark mode"
            icon={Moon}
            trailing={
              <Switch
                checked={settings.pureBlack}
                onChange={(v) => updateSettings({ pureBlack: v })}
              />
            }
            onClick={() => updateSettings({ pureBlack: !settings.pureBlack })}
          />
          <GroupItem
            title="Haptics & micro-feedback"
            detail="Tactile visual clicks & spring motion feedback"
            icon={Vibrate}
            trailing={
              <Switch
                checked={settings.haptics}
                onChange={(v) => updateSettings({ haptics: v })}
              />
            }
            onClick={() => updateSettings({ haptics: !settings.haptics })}
          />
        </ListGroup>

        {/* Display Size */}
        <SectionCard title="Display size" right={<ZoomIn size={18} />}>
          <ConnectedChoice
            options={[
              { id: "0", label: "System" },
              { id: "90", label: "Small" },
              { id: "100", label: "Medium" },
              { id: "110", label: "Large" },
            ]}
            value={String(settings.displaySize)}
            onChange={(v) => updateSettings({ displaySize: Number(v) as DisplaySize })}
          />
        </SectionCard>

        {/* Colour Swatches */}
        <SectionCard title="Colours" subtitle="App palette (overrides cleared when custom pack palette is active)">
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {APP_PALETTES.map((p) => {
              const selected = settings.colorChoice === p.id && !cfg.paletteId && !cfg.customSeedHex;
              return (
                <button
                  key={p.id}
                  onClick={() =>
                    updateSettings({
                      colorChoice: p.id as PaletteId,
                      designConfig: { ...cfg, paletteId: null, customSeedHex: null },
                    })
                  }
                  style={{
                    border: `2px solid ${selected ? "var(--primary)" : "var(--border)"}`,
                    borderRadius: 16,
                    padding: "8px 12px",
                    background: "var(--surface)",
                    color: "var(--fg)",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    cursor: "pointer",
                    fontSize: 12.5,
                    fontWeight: 700,
                  }}
                >
                  <span
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 999,
                      background: `linear-gradient(135deg, ${p.primary} 50%, ${p.accent} 50%)`,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#fff",
                    }}
                  >
                    {selected && <Check size={12} />}
                  </span>
                  {p.label}
                </button>
              );
            })}
          </div>
        </SectionCard>

        {/* Tabs in the bar */}
        <ListGroup>
          <GroupItem
            title="Tabs in the bar"
            detail={settings.navTabs.join(" · ")}
            icon={PanelBottom}
            trailing={<ChevronRight size={18} />}
            onClick={() => pushScreen("tabs")}
          />
        </ListGroup>
      </div>
    </>
  );
}

/* ─────────────────────────── INSIGHTS SETTINGS ─────────────────────────── */

export function SettingsInsightsScreen() {
  const { settings, updateSettings, requestToggleInsights } = useApp();

  return (
    <>
      <TopBar title="Numbers & insights" />
      <div className="screen-scroll">
        <ListGroup title="Insights">
          <GroupItem
            title="Calculated insights"
            detail="What-if calculators, 75% buffers, weighted marks & CGPA planner"
            icon={Sparkles}
            trailing={
              <Switch
                checked={settings.calculatedInsights}
                onChange={requestToggleInsights}
              />
            }
            onClick={() => requestToggleInsights(!settings.calculatedInsights)}
          />
          <GroupItem
            title="Classes you can skip"
            detail={
              settings.calculatedInsights
                ? "Show skip/attend pills directly on Attendance & Timetable"
                : "Turn on Calculated insights first"
            }
            icon={RotateCcw}
            disabled={!settings.calculatedInsights}
            trailing={
              <Switch
                checked={settings.calculatedInsights && settings.showSkipAdvice}
                disabled={!settings.calculatedInsights}
                onChange={(v) => updateSettings({ showSkipAdvice: v })}
              />
            }
            onClick={() =>
              settings.calculatedInsights &&
              updateSettings({ showSkipAdvice: !settings.showSkipAdvice })
            }
          />
        </ListGroup>

        <SectionCard title="Attendance target threshold" subtitle="Default goal in the What-if calculator">
          <ConnectedChoice
            options={[
              { id: "75", label: "75% (AUS Req)" },
              { id: "80", label: "80%" },
              { id: "85", label: "85%" },
            ]}
            value={String(settings.tunables.attendanceGoal)}
            onChange={(v) =>
              updateSettings((p) => ({
                ...p,
                tunables: { ...p.tunables, attendanceGoal: Number(v) },
              }))
            }
          />
        </SectionCard>
      </div>
    </>
  );
}

/* ─────────────────────────── ADVANCED SETTINGS ─────────────────────────── */

export function SettingsAdvancedScreen() {
  const { settings, pushScreen } = useApp();
  return (
    <>
      <TopBar title="Advanced" />
      <div className="screen-scroll">
        <ListGroup>
          <GroupItem
            title="Activity & Flow Inspector"
            detail="See PageMethod, WebForms & cache requests"
            icon={Activity}
            trailing={<ChevronRight size={18} />}
            onClick={() => pushScreen("inspector")}
          />
          <GroupItem
            title="Portal Parser Sandbox"
            detail="Test live ShowStudentProfileNew HTML/JSON parsing"
            icon={FlaskConical}
            trailing={<ChevronRight size={18} />}
            onClick={() => pushScreen("sandbox")}
          />
          {settings.developerEnabled && (
            <GroupItem
              title="Developer"
              detail="Test snapshots, simulated changes, 401 fallbacks & tunables"
              icon={Bug}
              tone="warning"
              trailing={<ChevronRight size={18} />}
              onClick={() => pushScreen("developer")}
            />
          )}
        </ListGroup>
      </div>
    </>
  );
}
