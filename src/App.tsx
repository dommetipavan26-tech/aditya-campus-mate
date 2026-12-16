import React, { useEffect } from "react";
import { Monitor, Moon, Palette, RefreshCw, Smartphone, Sun, Upload } from "lucide-react";
import { DESIGN_PRESETS } from "./design/designSystem";
import { AppProvider, useApp } from "./state/appStore";
import {
  AtmosphereLayer,
  FloatingNavBar,
  InsightsDisclaimerDialog,
  LiveUpdatesBanner,
  ToastStack,
} from "./components/DesignPrimitives";
import { TimetableScreen } from "./screens/TimetableScreen";
import { AttendanceScreen } from "./screens/AttendanceScreen";
import { ExamsScreen, GradesScreen, MarksScreen, SyllabusScreen } from "./screens/AcademicScreens";
import { CalendarScreen, OutingsScreen, ProfileScreen } from "./screens/CampusProfileScreens";
import {
  MoreScreen,
  SettingsAdvancedScreen,
  SettingsAppearanceScreen,
  SettingsInsightsScreen,
  SettingsNotificationsScreen,
  SettingsScreen,
} from "./screens/MoreAndSettingsScreens";
import {
  AboutScreen,
  DeveloperScreen,
  InboxScreen,
  InspectorScreen,
  SandboxScreen,
  TabsScreen,
  ThemeStudioScreen,
  WrappedScreen,
} from "./screens/CustomizationAndToolsScreens";

function TestingWorkbenchRibbon() {
  const {
    settings,
    updateSettings,
    pushScreen,
    refreshAll,
    refreshing,
    livePayload,
    importLiveSyncFile,
    clearLiveSyncPayload,
  } = useApp();
  const curPreset = settings.designConfig.presetId;

  const handleQuickJsonSwitch = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (await importLiveSyncFile(file)) {
      pushScreen("timetable");
    }
  };

  // How old the loaded sync is — makes a stale payload visible at a glance
  // (the extension auto-refreshes it past pageMaxAgeH, so this resets too).
  const syncAgeLabel = (() => {
    const t = Date.parse(livePayload?.syncedAt || "");
    if (!livePayload || !Number.isFinite(t)) return "";
    const hours = (Date.now() - t) / 3_600_000;
    if (hours < 1) return "";
    if (hours < 48) return ` · ${Math.floor(hours)}h`;
    return ` · ${Math.floor(hours / 24)}d`;
  })();

  const isLiveMode = Boolean(livePayload && settings.snapshotId === "live");
  const mobileDemoClass = isLiveMode ? "hide-on-mobile" : "";

  return (
    <div className="test-ribbon no-print">
      <div className="test-ribbon-group">
        <span className="hide-on-mobile" style={{ fontWeight: 800, fontSize: 13 }}>
          Aditya Mate · Testing Preview ·{" "}
          {isLiveMode
            ? `Live data · ${livePayload?.profile?.rollNo || "AUS"}`
            : "Demo data (static)"}
        </span>
        <button
          className={`test-pill-btn ${mobileDemoClass} ${settings.snapshotId === "midsem" ? "active" : ""}`}
          onClick={() => updateSettings({ snapshotId: "midsem" })}
          title="Rich test data with posted IE-I marks, attendance buffers, and exams"
        >
          Mid-Sem Snapshot
        </button>
        <button
          className={`test-pill-btn ${mobileDemoClass} ${settings.snapshotId === "day1" ? "active" : ""}`}
          onClick={() => updateSettings({ snapshotId: "day1" })}
          title="Day-1 Dec 8, 2026 state observed on info.aec.edu.in/aus"
        >
          Day-1 Mirror
        </button>
        {livePayload ? (
          <>
            <button
              className={`test-pill-btn ${settings.snapshotId === "live" ? "active" : ""}`}
              onClick={() => updateSettings({ snapshotId: "live" })}
              title={`Synced ${new Date(livePayload.syncedAt).toLocaleString()}`}
            >
              Live · {livePayload.profile?.rollNo || "AUS"}{syncAgeLabel}
            </button>
            <label
              className="test-pill-btn"
              style={{ cursor: "pointer" }}
              title="Load a different student's .json file"
            >
              <Upload size={12} /> Switch .json
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleQuickJsonSwitch}
                style={{ display: "none" }}
              />
            </label>
            <button
              className="test-pill-btn"
              onClick={clearLiveSyncPayload}
              title="Clear stored live sync payload"
            >
              Clear Live
            </button>
          </>
        ) : (
          <button
            className="test-pill-btn"
            onClick={() => pushScreen("sandbox")}
            title="Sync real student data via the Chrome extension or paste JSON"
          >
            Connect Live Sync
          </button>
        )}
      </div>

      <div className="test-ribbon-group">
        <select
          aria-label="Quick theme style"
          className={mobileDemoClass}
          value={DESIGN_PRESETS.some((p) => p.id === curPreset) ? curPreset : "custom"}
          onChange={(e) => {
            const preset = DESIGN_PRESETS.find((p) => p.id === e.target.value);
            if (preset) {
              updateSettings((prev) => ({
                ...prev,
                designConfig: { ...preset.config, savedPresets: prev.designConfig.savedPresets },
              }));
            }
          }}
          style={{
            padding: "5px 10px",
            borderRadius: 999,
            border: "1px solid var(--border)",
            background: "var(--card)",
            color: "var(--fg)",
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          {DESIGN_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              Theme: {p.label}
            </option>
          ))}
          {!DESIGN_PRESETS.some((p) => p.id === curPreset) && <option value="custom">Theme: Custom</option>}
        </select>

        <button
          className="test-pill-btn"
          onClick={() =>
            updateSettings({ themeMode: settings.themeMode === "dark" ? "light" : "dark" })
          }
          title="Toggle Dark / Light"
        >
          {settings.themeMode === "dark" ? <Sun size={13} /> : <Moon size={13} />}
          {settings.themeMode === "dark" ? "Light" : "Dark"}
        </button>

        <button
          className={`test-pill-btn ${mobileDemoClass}`}
          onClick={() => pushScreen("theme_studio")}
        >
          <Palette size={13} /> Theme Studio
        </button>

        <button
          className="test-pill-btn hide-on-mobile"
          onClick={() =>
            updateSettings({ previewShell: settings.previewShell === "phone" ? "desktop" : "phone" })
          }
          title="Switch between Android Phone Frame and Desktop Wide View"
        >
          {settings.previewShell === "phone" ? <Monitor size={13} /> : <Smartphone size={13} />}
          {settings.previewShell === "phone" ? "Wide" : "Phone"}
        </button>

        <button className="test-pill-btn" onClick={refreshAll} disabled={refreshing}>
          <RefreshCw size={13} /> Sync
        </button>
      </div>
    </div>
  );
}

function ActiveScreen() {
  const { currentScreen } = useApp();
  switch (currentScreen) {
    case "timetable":
      return <TimetableScreen />;
    case "attendance":
      return <AttendanceScreen />;
    case "syllabus":
      return <SyllabusScreen />;
    case "exams":
      return <ExamsScreen />;
    case "marks":
      return <MarksScreen />;
    case "grades":
      return <GradesScreen />;
    case "calendar":
      return <CalendarScreen />;
    case "outings":
      return <OutingsScreen />;
    case "profile":
      return <ProfileScreen />;
    case "more":
      return <MoreScreen />;
    case "settings":
      return <SettingsScreen />;
    case "settings_notifications":
      return <SettingsNotificationsScreen />;
    case "settings_appearance":
      return <SettingsAppearanceScreen />;
    case "settings_insights":
      return <SettingsInsightsScreen />;
    case "settings_advanced":
      return <SettingsAdvancedScreen />;
    case "theme_studio":
      return <ThemeStudioScreen />;
    case "tabs":
      return <TabsScreen />;
    case "inbox":
      return <InboxScreen />;
    case "wrapped":
      return <WrappedScreen />;
    case "inspector":
      return <InspectorScreen />;
    case "developer":
      return <DeveloperScreen />;
    case "about":
      return <AboutScreen />;
    case "sandbox":
      return <SandboxScreen />;
    default:
      return <TimetableScreen />;
  }
}

class ScreenErrorBoundary extends React.Component<
  { resetKey: string; onClearLive: () => void; children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { resetKey: string; onClearLive: () => void; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || "Unexpected render error" };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: "" });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="screen-scroll" style={{ padding: 24 }}>
          <div className="vm-card" style={{ padding: 18 }}>
            <div style={{ fontWeight: 800, fontSize: 16 }}>Could not display this .json snapshot</div>
            <div style={{ fontSize: 13, color: "var(--muted-fg)", marginTop: 6 }}>
              {this.state.message}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <button className="vm-btn danger" onClick={this.props.onClearLive}>
                Clear Live
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ShellLayout() {
  const { settings, snapshot, livePayload, clearLiveSyncPayload } = useApp();
  const screenKey = `${settings.snapshotId}:${snapshot.profile.rollNo}:${livePayload?.syncedAt ?? "demo"}`;

  // Sync mobile browser status-bar color with the active theme background
  useEffect(() => {
    const syncThemeColor = () => {
      const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
      if (!bg) return;
      let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (!meta) {
        meta = document.createElement("meta");
        meta.name = "theme-color";
        document.head.appendChild(meta);
      }
      meta.content = bg;
    };
    const raf = window.requestAnimationFrame(syncThemeColor);
    return () => window.cancelAnimationFrame(raf);
  }, [settings.themeMode, settings.designConfig]);

  return (
    <>
      <TestingWorkbenchRibbon />
      <main className="app-stage">
        <div className={`app-shell ${settings.previewShell === "desktop" ? "desktop" : ""}`}>
          <AtmosphereLayer />
          <ScreenErrorBoundary resetKey={screenKey} onClearLive={clearLiveSyncPayload}>
            <ActiveScreen key={screenKey} />
          </ScreenErrorBoundary>
          <LiveUpdatesBanner />
          <FloatingNavBar />
          <ToastStack />
          <InsightsDisclaimerDialog />
        </div>
      </main>
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <ShellLayout />
    </AppProvider>
  );
}
