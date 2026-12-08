import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  ATMOSPHERE_NONE,
  DEFAULT_DESIGN_CONFIG,
  DesignConfig,
  DisplaySize,
  EXPRESSIVE_ID,
  normalizeDesignConfig,
  PaletteId,
  ResolvedPaletteVars,
  resolvePaletteVars,
  ThemeMode,
} from "../design/designSystem";
import { DAY1_LIVE_MIRROR_SNAPSHOT, MIDSEM_TEST_SNAPSHOT } from "../data/adityaDemoData";
import { AdityaPortalSnapshot, AttendanceCourse, ChangeEntry, FlowLogEntry } from "../data/adityaTypes";
import {
  buildSnapshotFromLivePayload,
  isValidLivePayload,
  LiveSyncPayload,
} from "../data/liveSync";

export type ScreenId =
  | "timetable"
  | "attendance"
  | "syllabus"
  | "exams"
  | "marks"
  | "grades"
  | "calendar"
  | "outings"
  | "profile"
  | "more"
  | "settings"
  | "settings_notifications"
  | "settings_appearance"
  | "settings_insights"
  | "settings_advanced"
  | "theme_studio"
  | "tabs"
  | "inbox"
  | "wrapped"
  | "inspector"
  | "developer"
  | "about"
  | "sandbox";

export interface FeatureDef {
  id: ScreenId;
  label: string;
  group?: "Classes" | "Exams & results" | "Campus" | "Tools";
  subtitle?: string;
}

export const FEATURES: FeatureDef[] = [
  { id: "timetable", label: "Timetable", group: "Classes", subtitle: "Weekly grid & today's classes" },
  { id: "attendance", label: "Attendance", group: "Classes", subtitle: "75% calculator & class plan" },
  { id: "syllabus", label: "Syllabus", group: "Classes", subtitle: "Syllabus, lesson plan & courses" },
  { id: "exams", label: "Exams", group: "Exams & results", subtitle: "Exam schedule & hall ticket" },
  { id: "marks", label: "Marks", group: "Exams & results", subtitle: "Internal & CIE breakdown" },
  { id: "grades", label: "Grades", group: "Exams & results", subtitle: "Grade card & CGPA planner" },
  { id: "calendar", label: "Calendar", group: "Campus", subtitle: "Academic calendar & holidays" },
  { id: "outings", label: "Outings", group: "Campus", subtitle: "Outing status & backlogs" },
  { id: "profile", label: "Profile", group: "Tools", subtitle: "Bio-data & enrolled faculty" },
];

export const TAB_ELIGIBLE_FEATURES: FeatureDef[] = [
  ...FEATURES,
  { id: "settings", label: "Settings" },
  { id: "more", label: "More" },
];

export const DEFAULT_NAV_TABS: ScreenId[] = ["timetable", "attendance", "marks", "grades", "more"];
export const NAV_TABS_MAX = 5;

export interface AppSettings {
  themeMode: ThemeMode;
  pureBlack: boolean;
  colorChoice: PaletteId;
  displaySize: DisplaySize;
  designConfig: DesignConfig;
  navTabs: ScreenId[];
  calculatedInsights: boolean;
  showSkipAdvice: boolean;
  semesterPicker: boolean;
  timetableView: "agenda" | "weekly";
  autoRefresh: boolean;
  backgroundSync: boolean;
  syncHours: 3 | 6 | 12 | 24;
  liveUpdates: boolean;
  classMode: boolean;
  haptics: boolean;
  notifyKinds: Record<string, boolean>;
  developerEnabled: boolean;
  showBackgroundErrors: boolean;
  snapshotId: "midsem" | "day1" | "live";
  selectedSemester: string;
  previewShell: "phone" | "desktop";
  wrappedHideGrades: boolean;
  wrappedHideName: boolean;
  tunables: {
    pageMaxAgeH: number;
    calendarMaxAgeH: number;
    requestTimeoutS: number;
    attendanceGoal: number;
  };
}

export const DEFAULT_SETTINGS: AppSettings = {
  themeMode: "system",
  pureBlack: false,
  colorChoice: "Graphite",
  displaySize: 100,
  designConfig: DEFAULT_DESIGN_CONFIG,
  navTabs: DEFAULT_NAV_TABS,
  calculatedInsights: true,
  showSkipAdvice: true,
  semesterPicker: true,
  timetableView: "agenda",
  autoRefresh: true,
  backgroundSync: true,
  syncHours: 3,
  liveUpdates: true,
  classMode: false,
  haptics: true,
  notifyKinds: {
    attendance: true,
    marks: true,
    timetable: true,
    exams: true,
    grades: true,
    calendar: true,
    syllabus: true,
  },
  developerEnabled: true,
  showBackgroundErrors: true,
  snapshotId: "midsem",
  selectedSemester: "sem4",
  previewShell: "phone",
  wrappedHideGrades: false,
  wrappedHideName: false,
  tunables: {
    pageMaxAgeH: 6,
    calendarMaxAgeH: 24,
    requestTimeoutS: 30,
    attendanceGoal: 75,
  },
};

export interface ToastItem {
  id: string;
  title: string;
  detail?: string;
  tone?: "default" | "success" | "warning" | "danger";
  actionLabel?: string;
  onAction?: () => void;
}

const STORAGE_KEY = "aditya_mate_settings_v1";
const LIVE_PAYLOAD_KEY = "aditya_mate_live_payload_v1";

function loadStoredLivePayload(): LiveSyncPayload | null {
  try {
    const raw = localStorage.getItem(LIVE_PAYLOAD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidLivePayload(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function loadStoredSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      designConfig: normalizeDesignConfig(parsed.designConfig),
      navTabs:
        Array.isArray(parsed.navTabs) && parsed.navTabs.length >= 2 && parsed.navTabs.includes("more")
          ? (parsed.navTabs.slice(0, NAV_TABS_MAX) as ScreenId[])
          : DEFAULT_NAV_TABS,
      notifyKinds: { ...DEFAULT_SETTINGS.notifyKinds, ...(parsed.notifyKinds ?? {}) },
      tunables: { ...DEFAULT_SETTINGS.tunables, ...(parsed.tunables ?? {}) },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface AppContextValue {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings> | ((prev: AppSettings) => AppSettings)) => void;
  resetAllSettings: () => void;
  paletteVars: ResolvedPaletteVars;
  snapshot: AdityaPortalSnapshot;
  routeStack: ScreenId[];
  currentScreen: ScreenId;
  activeTab: ScreenId;
  navigateTab: (tab: ScreenId) => void;
  pushScreen: (screen: ScreenId) => void;
  popScreen: () => void;
  refreshing: boolean;
  refreshStatus: string | null;
  refreshAll: () => void;
  toasts: ToastItem[];
  showToast: (title: string, detail?: string, options?: Omit<ToastItem, "id" | "title" | "detail">) => void;
  dismissToast: (id: string) => void;
  changes: ChangeEntry[];
  unseenChangesCount: number;
  markAllChangesSeen: () => void;
  clearChanges: () => void;
  simulateChange: () => void;
  flows: FlowLogEntry[];
  addFlowLog: (entry: Omit<FlowLogEntry, "id" | "at">) => void;
  overrideAttendance: AttendanceCourse[] | null;
  setOverrideAttendance: (rows: AttendanceCourse[] | null) => void;
  effectTriggerCount: number;
  triggerThemeEffect: () => void;
  examSimulated401: boolean;
  setExamSimulated401: (v: boolean) => void;
  pendingInsightsPrompt: boolean;
  requestToggleInsights: (next: boolean) => void;
  confirmInsightsPrompt: () => void;
  cancelInsightsPrompt: () => void;
  livePayload: LiveSyncPayload | null;
  applyLiveSyncPayload: (payload: LiveSyncPayload) => void;
  clearLiveSyncPayload: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(loadStoredSettings);
  const [livePayload, setLivePayload] = useState<LiveSyncPayload | null>(loadStoredLivePayload);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)").matches : false
  );
  const [routeStack, setRouteStack] = useState<ScreenId[]>(["timetable"]);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshStatus, setRefreshStatus] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [customChanges, setCustomChanges] = useState<ChangeEntry[] | null>(null);
  const [extraFlows, setExtraFlows] = useState<FlowLogEntry[]>([]);
  const [overrideAttendance, setOverrideAttendance] = useState<AttendanceCourse[] | null>(null);
  const [effectTriggerCount, setEffectTriggerCount] = useState(0);
  const [examSimulated401, setExamSimulated401] = useState(false);
  const [pendingInsightsPrompt, setPendingInsightsPrompt] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  const baseSnapshot = useMemo(() => {
    if (settings.snapshotId === "live" && livePayload) {
      return buildSnapshotFromLivePayload(livePayload, DAY1_LIVE_MIRROR_SNAPSHOT);
    }
    return settings.snapshotId === "day1" ? DAY1_LIVE_MIRROR_SNAPSHOT : MIDSEM_TEST_SNAPSHOT;
  }, [settings.snapshotId, livePayload]);

  const snapshot = useMemo<AdityaPortalSnapshot>(() => {
    return {
      ...baseSnapshot,
      attendance: overrideAttendance ?? baseSnapshot.attendance,
      examScheduleBlocked401: examSimulated401 || baseSnapshot.examScheduleBlocked401,
    };
  }, [baseSnapshot, overrideAttendance, examSimulated401]);

  const changes = customChanges ?? snapshot.changes;
  const flows = useMemo(() => [...extraFlows, ...snapshot.flows], [extraFlows, snapshot.flows]);
  const unseenChangesCount = useMemo(() => changes.filter((c) => !c.seen).length, [changes]);

  const paletteVars = useMemo(
    () =>
      resolvePaletteVars(
        settings.themeMode,
        systemDark,
        settings.pureBlack,
        settings.colorChoice,
        settings.designConfig
      ),
    [settings.themeMode, systemDark, settings.pureBlack, settings.colorChoice, settings.designConfig]
  );

  // Sync CSS variables cleanly to document root
  useEffect(() => {
    const root = document.documentElement;
    const d = settings.designConfig;
    const scale = settings.displaySize === 0 ? 1 : settings.displaySize / 100;

    root.style.setProperty("--bg", paletteVars.bg);
    root.style.setProperty("--surface", paletteVars.surface);
    root.style.setProperty("--surface-high", paletteVars.surfaceHigh);
    root.style.setProperty("--card", paletteVars.card);
    root.style.setProperty("--fg", paletteVars.fg);
    root.style.setProperty("--muted-fg", paletteVars.mutedFg);
    root.style.setProperty("--border", paletteVars.border);
    root.style.setProperty("--primary", paletteVars.primary);
    root.style.setProperty("--on-primary", paletteVars.onPrimary);
    root.style.setProperty("--primary-container", paletteVars.primaryContainer);
    root.style.setProperty("--on-primary-container", paletteVars.onPrimaryContainer);
    root.style.setProperty("--secondary-container", paletteVars.secondaryContainer);
    root.style.setProperty("--on-secondary-container", paletteVars.onSecondaryContainer);
    root.style.setProperty("--accent", paletteVars.accent);
    root.style.setProperty("--accent-subtle", paletteVars.accentSubtle);
    root.style.setProperty("--on-accent-subtle", paletteVars.onAccentSubtle);
    root.style.setProperty("--success", paletteVars.success);
    root.style.setProperty("--success-subtle", paletteVars.successSubtle);
    root.style.setProperty("--on-success-subtle", paletteVars.onSuccessSubtle);
    root.style.setProperty("--warning", paletteVars.warning);
    root.style.setProperty("--warning-subtle", paletteVars.warningSubtle);
    root.style.setProperty("--on-warning-subtle", paletteVars.onWarningSubtle);
    root.style.setProperty("--danger", paletteVars.danger);
    root.style.setProperty("--danger-subtle", paletteVars.dangerSubtle);
    root.style.setProperty("--on-danger-subtle", paletteVars.onDangerSubtle);
    root.style.setProperty("--lab", paletteVars.lab);
    root.style.setProperty("--lab-subtle", paletteVars.labSubtle);
    root.style.setProperty("--on-lab-subtle", paletteVars.onLabSubtle);

    root.style.setProperty("--corner-scale", String(d.cornerScale));
    root.style.setProperty("--border-scale", String(d.borderScale));
    root.style.setProperty("--shadow-scale", String(d.shadowScale));
    root.style.setProperty("--density-scale", String(d.densityScale));
    root.style.setProperty("--atmo-intensity", String(d.atmosphereIntensity));
    root.style.setProperty("--display-scale", String(scale));

    const fontMap = {
      sans: "'Inter', system-ui, -apple-system, sans-serif",
      mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
      serif: "'Newsreader', Georgia, serif",
    };
    root.style.setProperty("--font-family", fontMap[d.fontId]);

    const motionMs = {
      expressive: "260ms",
      fluid: "340ms",
      snappy: "150ms",
      gentle: "420ms",
      reduced: "0ms",
    }[d.motionId];
    root.style.setProperty("--motion-duration", motionMs);

    root.setAttribute("data-surface", d.surfaceId);
    root.setAttribute("data-controls", d.controlsId);
    root.setAttribute("data-navbar", d.navBarId);
    root.setAttribute("data-atmosphere", d.atmosphereId);
    root.setAttribute("data-dark", paletteVars.isDark ? "true" : "false");

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", paletteVars.bg);
  }, [paletteVars, settings.designConfig, settings.displaySize]);

  const updateSettings = useCallback((patch: Partial<AppSettings> | ((prev: AppSettings) => AppSettings)) => {
    setSettings((prev) => {
      const next = typeof patch === "function" ? patch(prev) : { ...prev, ...patch };
      return {
        ...next,
        designConfig: normalizeDesignConfig(next.designConfig),
      };
    });
  }, []);

  const showToast = useCallback((
    title: string,
    detail?: string,
    options?: Omit<ToastItem, "id" | "title" | "detail">
  ) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, title, detail, ...options }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id));

  const addFlowLog = useCallback((entry: Omit<FlowLogEntry, "id" | "at">) => {
    const now = new Date();
    const at = now.toTimeString().slice(0, 8);
    setExtraFlows((prev) => [
      { ...entry, id: `f-${Date.now().toString().slice(-4)}`, at },
      ...prev.slice(0, 29),
    ]);
  }, []);

  const applyLiveSyncPayload = useCallback(
    (payload: LiveSyncPayload) => {
      try {
        localStorage.setItem(LIVE_PAYLOAD_KEY, JSON.stringify(payload));
      } catch {
        // ignore storage quota errors
      }
      setLivePayload(payload);
      setOverrideAttendance(null);
      setCustomChanges(null);
      setExamSimulated401(false);
      updateSettings({ snapshotId: "live" });
      addFlowLog({
        endpoint: `LIVE_SYNC ${payload.portalUrl || "info.aec.edu.in/aus"}`,
        source: "ChromeExtension",
        statusCode: 200,
        durationMs: 0,
        summary: `Applied live data for ${payload.profile.rollNo || "student"} (${payload.attendance.length} courses)`,
      });
      showToast(
        "Live Campus Connect data loaded",
        `${payload.profile.rollNo || "AUS"} · ${payload.attendance.length} attendance rows synced`,
        { tone: "success" }
      );
    },
    [addFlowLog, showToast, updateSettings]
  );

  const clearLiveSyncPayload = useCallback(() => {
    try {
      localStorage.removeItem(LIVE_PAYLOAD_KEY);
    } catch {
      // ignore storage errors
    }
    setLivePayload(null);
    updateSettings((prev) => ({
      ...prev,
      snapshotId: prev.snapshotId === "live" ? "midsem" : prev.snapshotId,
    }));
    showToast("Live sync data cleared", "Switched back to snapshot preview");
  }, [showToast, updateSettings]);

  useEffect(() => {
    const hash = window.location.hash;
    if (hash.startsWith("#sync=")) {
      try {
        const rawB64 = hash.slice(6).replace(/-/g, "+").replace(/_/g, "/");
        const b64 = rawB64.padEnd(Math.ceil(rawB64.length / 4) * 4, "=");
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const decoded = new TextDecoder().decode(bytes);
        const parsed: unknown = JSON.parse(decoded);
        if (isValidLivePayload(parsed)) {
          applyLiveSyncPayload(parsed);
        }
      } catch {
        // ignore malformed hash sync payload
      } finally {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    }

    const onWindowMessage = (event: MessageEvent) => {
      if (event.source !== window && event.origin !== window.location.origin) return;
      const msg = event.data as { type?: string; payload?: unknown } | null;
      if (msg?.type === "ADITYA_MATE_LIVE_SYNC" && isValidLivePayload(msg.payload)) {
        applyLiveSyncPayload(msg.payload);
      }
    };
    window.addEventListener("message", onWindowMessage);
    window.postMessage({ type: "ADITYA_MATE_READY" }, "*");
    return () => window.removeEventListener("message", onWindowMessage);
  }, [applyLiveSyncPayload]);

  const resetAllSettings = () => {
    setSettings(DEFAULT_SETTINGS);
    setOverrideAttendance(null);
    setCustomChanges(null);
    showToast("Settings reset", "Restored Material 3 Expressive defaults");
  };

  const currentScreen = routeStack[routeStack.length - 1] ?? "timetable";

  const activeTab = useMemo(() => {
    const firstTab = settings.navTabs[0] ?? "timetable";
    if (settings.navTabs.includes(currentScreen)) return currentScreen;
    return settings.navTabs.includes("more") ? "more" : firstTab;
  }, [currentScreen, settings.navTabs]);

  const navigateTab = (tab: ScreenId) => {
    setRouteStack([tab]);
  };

  const pushScreen = (screen: ScreenId) => {
    setRouteStack((prev) => (prev[prev.length - 1] === screen ? prev : [...prev, screen]));
  };

  const popScreen = () => {
    setRouteStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  };

  const refreshAll = () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshStatus("Refreshing ShowStudentProfileNew...");
    window.setTimeout(() => {
      setRefreshStatus("Refreshing studenttimetableoption.aspx...");
      addFlowLog({
        endpoint: "POST /Academics/studentprofile.aspx/ShowStudentProfileNew",
        source: "PageMethod",
        statusCode: 200,
        durationMs: 162,
        summary: "Synced 8 IV-Sem attendance rows",
      });
    }, 450);
    window.setTimeout(() => {
      setRefreshStatus("Refreshing ShowStudentExamResult...");
      addFlowLog({
        endpoint: "GET /Academics/studenttimetableoption.aspx",
        source: "WebForms",
        statusCode: 200,
        durationMs: 128,
        summary: "Verified 31 weekly periods & room mappings",
      });
    }, 950);
    window.setTimeout(() => {
      setRefreshing(false);
      setRefreshStatus(null);
      addFlowLog({
        endpoint: "POST /examinations/rptstudentexamresult.aspx/ShowStudentExamResult",
        source: "PageMethod",
        statusCode: 200,
        durationMs: 194,
        summary: "Updated grade card & SGPA/CGPA",
      });
      showToast("All pages refreshed", "Synced from Campus Connect snapshot", { tone: "success" });
    }, 1450);
  };

  const markAllChangesSeen = () => {
    setCustomChanges(changes.map((c) => ({ ...c, seen: true })));
  };

  const clearChanges = () => {
    const before = changes;
    setCustomChanges([]);
    showToast("Changes cleared", "Inbox emptied", {
      actionLabel: "Undo",
      onAction: () => setCustomChanges(before),
    });
  };

  const simulateChange = () => {
    const nextItem: ChangeEntry = {
      id: `sim-${Date.now()}`,
      kind: "attendance",
      title: "Java Programming attendance updated",
      courseCode: "2501IT06",
      before: "71.9% (23/32)",
      after: "72.7% (24/33)",
      at: "Just now",
      urgent: true,
      seen: false,
    };
    setCustomChanges([nextItem, ...changes]);
    addFlowLog({
      endpoint: "SYNC /background-check (simulated)",
      source: "TestingSandbox",
      statusCode: 200,
      durationMs: 85,
      summary: "Detected +1 attended class in 2501IT06",
    });
    showToast("Change detected!", "2501IT06 · 71.9% → 72.7%", { tone: "warning" });
  };

  const triggerThemeEffect = () => setEffectTriggerCount((c) => c + 1);

  const requestToggleInsights = (next: boolean) => {
    if (!next) {
      updateSettings({ calculatedInsights: false, showSkipAdvice: false });
    } else {
      setPendingInsightsPrompt(true);
    }
  };

  const confirmInsightsPrompt = () => {
    setPendingInsightsPrompt(false);
    updateSettings({ calculatedInsights: true });
    showToast("Calculated insights enabled", "Attendance calculators & CGPA planner unlocked", { tone: "success" });
  };

  const cancelInsightsPrompt = () => setPendingInsightsPrompt(false);

  return (
    <AppContext.Provider
      value={{
        settings,
        updateSettings,
        resetAllSettings,
        paletteVars,
        snapshot,
        routeStack,
        currentScreen,
        activeTab,
        navigateTab,
        pushScreen,
        popScreen,
        refreshing,
        refreshStatus,
        refreshAll,
        toasts,
        showToast,
        dismissToast,
        changes,
        unseenChangesCount,
        markAllChangesSeen,
        clearChanges,
        simulateChange,
        flows,
        addFlowLog,
        overrideAttendance,
        setOverrideAttendance,
        effectTriggerCount,
        triggerThemeEffect,
        examSimulated401,
        setExamSimulated401,
        pendingInsightsPrompt,
        requestToggleInsights,
        confirmInsightsPrompt,
        cancelInsightsPrompt,
        livePayload,
        applyLiveSyncPayload,
        clearLiveSyncPayload,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

export { EXPRESSIVE_ID, ATMOSPHERE_NONE };
