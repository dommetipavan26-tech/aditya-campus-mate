import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  ArrowLeft,
  Bell,
  BookOpen,
  Calendar,
  CalendarCheck,
  CalendarRange,
  Check,
  ChevronRight,
  CircleUser,
  ClipboardCheck,
  FileText,
  FlaskConical,
  GraduationCap,
  LayoutGrid,
  LogOut,
  LucideIcon,
  Palette,
  RefreshCw,
  Settings,
  Sparkles,
  Ticket,
  TrendingUp,
  Wrench,
  X,
} from "lucide-react";
import { useApp } from "../state/appStore";

function buildScallopedPolygonPoints(lobes: number, amp: number, steps = 96): string {
  const cx = 50;
  const cy = 50;
  const baseR = 48 - amp;
  const pts: string[] = [];
  for (let i = 0; i < steps; i++) {
    const theta = (i / steps) * Math.PI * 2 - Math.PI / 2;
    // Smooth cosine wave gives clean rounded scalloped lobes matching M3 Cookie / Sunny / Burst
    const r = baseR + amp * Math.pow(0.5 + 0.5 * Math.cos(lobes * theta), 0.72);
    const x = cx + r * Math.cos(theta);
    const y = cy + r * Math.sin(theta);
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(" ");
}

const SCALLOP_POINTS: Record<"cookie9" | "sunny" | "burst", string> = {
  cookie9: buildScallopedPolygonPoints(9, 4.8, 108),
  sunny: buildScallopedPolygonPoints(8, 6.2, 96),
  burst: buildScallopedPolygonPoints(12, 6.8, 120),
};

export function ScallopedBadge({
  shape = "cookie9",
  size = 64,
  fill = "var(--success-subtle)",
  color = "var(--on-success-subtle)",
  children,
  onClick,
  style,
}: {
  shape?: "cookie9" | "sunny" | "burst" | "circle";
  size?: number;
  fill?: string;
  color?: string;
  children: React.ReactNode;
  onClick?: () => void;
  style?: React.CSSProperties;
}) {
  const { settings } = useApp();
  const surface = settings.designConfig.surfaceId;
  const flatSquare = surface === "retropixel" || surface === "hairline_flat" || settings.designConfig.cornerScale <= 0.1;

  return (
    <div
      onClick={onClick}
      style={{
        position: "relative",
        width: size,
        height: size,
        flexShrink: 0,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        color,
        cursor: onClick ? "pointer" : undefined,
        ...style,
      }}
    >
      {flatSquare || shape === "circle" ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: fill,
            borderRadius:
              surface === "retropixel" ? 4 : shape === "circle" ? 999 : "calc(16px * var(--corner-scale))",
          }}
        />
      ) : (
        <svg
          viewBox="0 0 100 100"
          aria-hidden="true"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
        >
          <polygon points={SCALLOP_POINTS[shape]} fill={fill} />
        </svg>
      )}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          lineHeight: 1.05,
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function HeroWatermark({ color = "var(--accent)" }: { color?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      style={{
        position: "absolute",
        right: -54,
        top: -64,
        width: 210,
        height: 210,
        opacity: 0.085,
        pointerEvents: "none",
      }}
    >
      <polygon points={SCALLOP_POINTS.cookie9} fill={color} />
    </svg>
  );
}

export function KindChip({ isLab }: { isLab: boolean }) {
  return (
    <span
      className="status-chip"
      style={{
        background: isLab ? "var(--lab-subtle)" : "var(--accent-subtle)",
        color: isLab ? "var(--on-lab-subtle)" : "var(--on-accent-subtle)",
        padding: "2px 8px",
        fontSize: 11,
      }}
    >
      {isLab ? <FlaskConical size={11} /> : <BookOpen size={11} />}
      <span>{isLab ? "Lab" : "Theory"}</span>
    </span>
  );
}

export const FEATURE_ICONS: Record<string, LucideIcon> = {
  timetable: Calendar,
  attendance: ClipboardCheck,
  syllabus: BookOpen,
  exams: CalendarCheck,
  marks: TrendingUp,
  grades: GraduationCap,
  calendar: CalendarRange,
  outings: Activity,
  profile: CircleUser,
  more: LayoutGrid,
  settings: Settings,
  settings_notifications: Bell,
  settings_appearance: Palette,
  settings_insights: Sparkles,
  settings_advanced: Wrench,
  theme_studio: Palette,
  tabs: LayoutGrid,
  inbox: Bell,
  wrapped: Sparkles,
  inspector: Activity,
  developer: Wrench,
  about: FileText,
  sandbox: Sparkles,
  hallticket: Ticket,
};

export function FeatureIcon({
  id,
  size = 20,
}: {
  id: string;
  size?: number;
}) {
  const Icon = FEATURE_ICONS[id] ?? LayoutGrid;
  return <Icon size={size} />;
}

export function AtmosphereLayer() {
  const { settings } = useApp();
  const atmo = settings.designConfig.atmosphereId;
  if (atmo === "none") return null;
  const cls =
    atmo === "aurora_glow"
      ? "atmo-aurora"
      : atmo === "starfield"
      ? "atmo-starfield"
      : atmo === "holiday_snow"
      ? "atmo-snow"
      : atmo === "notebook_ruled"
      ? "atmo-notebook"
      : atmo === "nothing_dots"
      ? "atmo-dots"
      : atmo === "cyber_grid"
      ? "atmo-cyber"
      : "";
  return <div className={`atmo-layer ${cls}`} aria-hidden="true" />;
}

export function TopBar({
  title,
  showBack,
  actions,
}: {
  title?: string;
  showBack?: boolean;
  actions?: React.ReactNode;
}) {
  const {
    snapshot,
    routeStack,
    popScreen,
    pushScreen,
    refreshing,
    refreshStatus,
    unseenChangesCount,
    settings,
  } = useApp();

  const dateStr = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  const canBack = showBack ?? routeStack.length > 1;
  const initials = snapshot.profile.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="top-bar">
      <div className="top-bar-left">
        {canBack && (
          <button
            className="icon-btn plain"
            onClick={popScreen}
            aria-label="Back"
            title="Back"
          >
            <ArrowLeft size={20} />
          </button>
        )}
        <button
          onClick={() => pushScreen("inspector")}
          style={{
            background: "transparent",
            border: "none",
            padding: 0,
            color: "inherit",
            display: "flex",
            alignItems: "center",
            gap: 8,
            cursor: "pointer",
            minWidth: 0,
          }}
          title="Open Campus Connect Inspector"
        >
          {refreshing && <RefreshCw size={16} className="spin" />}
          <h1 className="page-title">
            {refreshStatus ?? title ?? dateStr}
          </h1>
        </button>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {actions}
        {settings.classMode && (
          <span
            className="status-chip"
            style={{
              background: "var(--accent-subtle)",
              color: "var(--on-accent-subtle)",
            }}
            title="In Class Mode (DND active during classes)"
          >
            DND
          </span>
        )}
        <button
          className="icon-btn"
          onClick={() => pushScreen("theme_studio")}
          title="Theme Studio & Appearance"
          aria-label="Theme Studio"
          style={{ borderRadius: 999 }}
        >
          <Sparkles size={17} />
        </button>
        <button
          className="avatar-btn"
          onClick={() => pushScreen("settings")}
          title="Settings & Appearance"
          aria-label="Settings"
        >
          {initials || "AM"}
          {unseenChangesCount > 0 && (
            <span
              className="avatar-dot"
              style={{ background: "var(--warning)" }}
            />
          )}
        </button>
      </div>
    </header>
  );
}

export function LiveUpdatesBanner() {
  const { settings, snapshot, activeTab, currentScreen, pushScreen } = useApp();
  const [dismissed, setDismissed] = useState(false);
  const [scrollHidden, setScrollHidden] = useState(false);

  useEffect(() => {
    setDismissed(false);
  }, [settings.liveUpdates, snapshot.id]);

  useEffect(() => {
    if (dismissed || !settings.liveUpdates) return;
    setScrollHidden(false);
    let lastY = 0;

    const handleScroll = (e: Event) => {
      const target = e.target;
      if (!(target instanceof HTMLElement) || !target.classList.contains("screen-scroll")) return;
      const y = target.scrollTop;
      if (y <= 16) {
        setScrollHidden(false);
        lastY = y;
        return;
      }
      const delta = y - lastY;
      if (delta > 10 && y > 24) {
        setScrollHidden(true);
        lastY = y;
      } else if (delta < -8) {
        setScrollHidden(false);
        lastY = y;
      }
    };

    document.addEventListener("scroll", handleScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", handleScroll, { capture: true });
  }, [dismissed, settings.liveUpdates, activeTab, currentScreen]);

  if (!settings.liveUpdates || dismissed) return null;
  const focusCourse = snapshot.courses[0];
  const nextPaper = snapshot.exams.find((e) => e.date);
  if (!focusCourse && !nextPaper) return null;
  return (
    <div className={`live-update-pill${scrollHidden ? " pill-hidden" : ""}`}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: 999,
            background: "var(--accent)",
            flexShrink: 0,
          }}
        />
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          Live update ·{" "}
          {focusCourse ? `${focusCourse.abbr} (${focusCourse.room || "Room TBA"})` : "Campus Connect synced"} ·{" "}
          {nextPaper ? `${nextPaper.examType} ${nextPaper.code} on ${nextPaper.date}` : "Class schedule active"}
        </span>
      </div>
      <button
        onClick={() => {
          setDismissed(true);
          pushScreen("timetable");
        }}
        style={{
          border: "none",
          background: "transparent",
          color: "var(--accent)",
          fontWeight: 800,
          fontSize: 11,
          cursor: "pointer",
          flexShrink: 0,
        }}
      >
        Open
      </button>
    </div>
  );
}

export function FloatingNavBar() {
  const { settings, activeTab, currentScreen, navigateTab, pushScreen, showToast } = useApp();
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setHidden(false);
    let lastY = 0;

    const handleScroll = (e: Event) => {
      const target = e.target;
      if (!(target instanceof HTMLElement) || !target.classList.contains("screen-scroll")) return;
      const y = target.scrollTop;
      if (y <= 16) {
        setHidden(false);
        lastY = y;
        return;
      }
      const delta = y - lastY;
      if (delta > 10 && y > 32) {
        setHidden(true);
        lastY = y;
      } else if (delta < -8) {
        setHidden(false);
        lastY = y;
      }
    };

    document.addEventListener("scroll", handleScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", handleScroll, { capture: true });
  }, [activeTab, currentScreen]);

  return (
    <div className={`floating-nav-wrap${hidden ? " nav-hidden" : ""}`}>
      <nav className="floating-nav" aria-label="Main navigation">
        {settings.navTabs.map((tabId) => {
          const isActive = activeTab === tabId;
          const label =
            tabId === "more"
              ? "More"
              : tabId === "settings"
              ? "Settings"
              : tabId === "timetable"
              ? "Timetable"
              : tabId === "attendance"
              ? "Attendance"
              : tabId === "marks"
              ? "Marks"
              : tabId === "grades"
              ? "Grades"
              : tabId === "exams"
              ? "Exams"
              : tabId === "syllabus"
              ? "Syllabus"
              : tabId === "calendar"
              ? "Calendar"
              : tabId === "outings"
              ? "Outings"
              : tabId === "profile"
              ? "Profile"
              : tabId;
          return (
            <button
              key={tabId}
              className={`floating-nav-item ${isActive ? "active" : ""}`}
              onClick={() => {
                if (!isActive && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
                  try {
                    navigator.vibrate(8);
                  } catch {
                    // Ignore unsupported/blocked vibration calls
                  }
                }
                navigateTab(tabId);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                pushScreen("tabs");
                showToast("Tabs customization", "Opened Tabs in the bar");
              }}
              title="Click to switch · Right-click to customize tabs"
            >
              <FeatureIcon id={tabId} size={19} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export function SectionCard({
  title,
  subtitle,
  right,
  children,
  onClick,
  style,
  className,
}: {
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  children?: React.ReactNode;
  onClick?: () => void;
  style?: React.CSSProperties;
  className?: string;
}) {
  return (
    <div
      className={className ? `vm-card ${className}` : "vm-card"}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      style={{
        cursor: onClick ? "pointer" : undefined,
        ...style,
      }}
    >
      {(title || subtitle || right) && (
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 10,
            marginBottom: children ? 10 : 0,
          }}
        >
          <div style={{ minWidth: 0 }}>
            {title && (
              <div style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.3 }}>
                {title}
              </div>
            )}
            {subtitle && (
              <div style={{ fontSize: 12.5, color: "var(--muted-fg)", marginTop: 2 }}>
                {subtitle}
              </div>
            )}
          </div>
          {right}
        </div>
      )}
      {children}
    </div>
  );
}

export function ListGroup({
  title,
  footer,
  note,
  children,
}: {
  title?: string;
  footer?: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      {(title || note) && (
        <div className="list-group-header">
          <span>{title}</span>
          {note && (
            <span style={{ fontSize: 11.5, color: "var(--muted-fg)", fontWeight: 600 }}>
              {note}
            </span>
          )}
        </div>
      )}
      <div className="list-group-stack">{children}</div>
      {footer && <div className="list-group-footer">{footer}</div>}
    </div>
  );
}

export function GroupItem({
  title,
  detail,
  icon,
  trailing,
  tone,
  active,
  disabled,
  onClick,
  below,
}: {
  title: string;
  detail?: string;
  icon?: LucideIcon;
  trailing?: React.ReactNode;
  tone?: "warning" | "danger" | "accent" | "success";
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  below?: React.ReactNode;
}) {
  const Icon = icon;
  const badgeBg =
    tone === "warning"
      ? "var(--warning-subtle)"
      : tone === "danger"
      ? "var(--danger-subtle)"
      : tone === "accent"
      ? "var(--accent-subtle)"
      : tone === "success"
      ? "var(--success-subtle)"
      : active
      ? "var(--primary-container)"
      : "var(--surface)";
  const badgeColor =
    tone === "warning"
      ? "var(--on-warning-subtle)"
      : tone === "danger"
      ? "var(--on-danger-subtle)"
      : tone === "accent"
      ? "var(--on-accent-subtle)"
      : tone === "success"
      ? "var(--on-success-subtle)"
      : active
      ? "var(--on-primary-container)"
      : "var(--fg)";

  return (
    <button
      className="list-group-item"
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      style={{ opacity: disabled ? 0.52 : 1, cursor: disabled ? "not-allowed" : onClick ? "pointer" : "default" }}
    >
      {Icon && (
        <span className="theme-badge" style={{ background: badgeBg, color: badgeColor }}>
          <Icon size={19} />
        </span>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 14.5 }}>{title}</div>
        {detail && (
          <div style={{ fontSize: 12.5, color: "var(--muted-fg)", marginTop: 1 }}>
            {detail}
          </div>
        )}
        {below}
      </div>
      {trailing}
    </button>
  );
}

export function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <span
      role="switch"
      aria-checked={checked}
      aria-label={label}
      tabIndex={disabled ? -1 : 0}
      className={`vm-switch ${checked ? "on" : ""}`}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
      onKeyDown={(e) => {
        if (!disabled && (e.key === " " || e.key === "Enter")) {
          e.preventDefault();
          onChange(!checked);
        }
      }}
      style={{ opacity: disabled ? 0.45 : 1 }}
    >
      <span className="vm-switch-thumb" />
    </span>
  );
}

export function ConnectedChoice<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string; icon?: LucideIcon; badge?: number | string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="connected-choice">
      {options.map((o) => {
        const selected = o.id === value;
        const Icon = o.icon;
        return (
          <button
            key={o.id}
            className={`connected-choice-btn ${selected ? "selected" : ""}`}
            onClick={() => onChange(o.id)}
          >
            {Icon && <Icon size={15} />}
            <span>{o.label}</span>
            {o.badge !== undefined && (
              <span
                className="nums"
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "1px 7px",
                  borderRadius: 999,
                  background: selected ? "rgba(0,0,0,0.16)" : "var(--surface-high)",
                  color: selected ? "inherit" : "var(--muted-fg)",
                }}
              >
                {o.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function StatusChip({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "success" | "warning" | "danger" | "accent" | "lab" | "neutral";
}) {
  const styles: Record<string, { bg: string; fg: string }> = {
    success: { bg: "var(--success-subtle)", fg: "var(--on-success-subtle)" },
    warning: { bg: "var(--warning-subtle)", fg: "var(--on-warning-subtle)" },
    danger: { bg: "var(--danger-subtle)", fg: "var(--on-danger-subtle)" },
    accent: { bg: "var(--accent-subtle)", fg: "var(--on-accent-subtle)" },
    lab: { bg: "var(--lab-subtle)", fg: "var(--on-lab-subtle)" },
    neutral: { bg: "var(--surface)", fg: "var(--fg)" },
  };
  const s = styles[tone];
  return (
    <span className="status-chip nums" style={{ background: s.bg, color: s.fg }}>
      {label}
    </span>
  );
}

export function AttendanceLine({
  percent,
  color,
  height = 8,
  threshold = 75,
  showThreshold = true,
  haloColor = "var(--card)",
}: {
  percent: number;
  color: string;
  height?: number;
  threshold?: number;
  showThreshold?: boolean;
  haloColor?: string;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: showThreshold ? height + 8 : height,
        display: "flex",
        alignItems: "center",
      }}
    >
      <div
        style={{
          width: "100%",
          height,
          display: "flex",
          alignItems: "center",
          gap: clamped > 0 && clamped < 100 ? 3 : 0,
        }}
      >
        {clamped > 0 && (
          <div
            style={{
              width: `${clamped}%`,
              height: "100%",
              borderRadius: 999,
              background: color,
              transition: "width var(--motion-duration) ease",
              flexShrink: 0,
            }}
          />
        )}
        {clamped < 100 && (
          <div
            style={{
              flex: 1,
              height: "100%",
              borderRadius: 999,
              background: "var(--surface-high)",
            }}
          />
        )}
      </div>
      {showThreshold && (
        <div
          title={`${threshold}% threshold`}
          style={{
            position: "absolute",
            left: `${threshold}%`,
            top: 0,
            bottom: 0,
            transform: "translateX(-50%)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <span
            style={{
              width: 7,
              height: "100%",
              borderRadius: 999,
              background: haloColor,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span
              style={{
                width: 3,
                height: "84%",
                borderRadius: 999,
                background: "var(--fg)",
              }}
            />
          </span>
        </div>
      )}
    </div>
  );
}

export function StatTile({
  value,
  label,
  tone = "neutral",
}: {
  value: string;
  label: string;
  tone?: "success" | "warning" | "danger" | "accent" | "neutral";
}) {
  const bg =
    tone === "success"
      ? "var(--success-subtle)"
      : tone === "warning"
      ? "var(--warning-subtle)"
      : tone === "danger"
      ? "var(--danger-subtle)"
      : tone === "accent"
      ? "var(--accent-subtle)"
      : "var(--surface)";
  const fg =
    tone === "success"
      ? "var(--on-success-subtle)"
      : tone === "warning"
      ? "var(--on-warning-subtle)"
      : tone === "danger"
      ? "var(--on-danger-subtle)"
      : tone === "accent"
      ? "var(--on-accent-subtle)"
      : "var(--fg)";

  return (
    <div
      style={{
        flex: 1,
        background: bg,
        color: fg,
        borderRadius: "calc(16px * var(--corner-scale))",
        padding: "12px 14px",
      }}
    >
      <div className="nums" style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.1 }}>
        {value}
      </div>
      <div style={{ fontSize: 12, fontWeight: 600, marginTop: 3, opacity: 0.85 }}>{label}</div>
    </div>
  );
}

export function SemesterPickerBar({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const { settings, snapshot } = useApp();
  if (!settings.semesterPicker) return null;
  return (
    <div className="no-scrollbar" style={{ display: "flex", alignItems: "center", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
      {snapshot.semesters.map((s) => {
        const active = s.id === value;
        return (
          <button
            key={s.id}
            onClick={() => onChange(s.id)}
            style={{
              padding: "5px 12px",
              borderRadius: 999,
              border: `1px solid ${active ? "var(--primary)" : "var(--border)"}`,
              background: active ? "var(--primary-container)" : "var(--card)",
              color: active ? "var(--on-primary-container)" : "var(--muted-fg)",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

export function ModalSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Focus management, Escape key, background scroll lock, and Android Back support
  useEffect(() => {
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    sheetRef.current?.focus({ preventScroll: true });

    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const scrollContainers = Array.from(document.querySelectorAll<HTMLElement>(".screen-scroll"));
    const prevScrollOverflows = scrollContainers.map((el) => {
      const prev = el.style.overflowY;
      el.style.overflowY = "hidden";
      return { el, prev };
    });

    const modalId = `modal-${titleId}`;
    let closedByPop = false;
    try {
      if (window.history.state?.adityaMateModal !== modalId) {
        window.history.pushState({ ...(window.history.state || {}), adityaMateModal: modalId }, "");
      }
    } catch {
      // Ignore restricted history contexts
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
      }
    };

    const onPopState = () => {
      if (window.history.state?.adityaMateModal !== modalId) {
        closedByPop = true;
        onCloseRef.current();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("popstate", onPopState);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("popstate", onPopState);
      document.body.style.overflow = prevBodyOverflow;
      for (const { el, prev } of prevScrollOverflows) {
        el.style.overflowY = prev;
      }
      if (!closedByPop) {
        try {
          if (window.history.state?.adityaMateModal === modalId) {
            const nextState = { ...(window.history.state || {}) };
            delete nextState.adityaMateModal;
            window.history.replaceState(nextState, "");
          }
        } catch {
          // Ignore
        }
      }
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [titleId]);

  const modalContent = (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={sheetRef}
        className="modal-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-drag-handle" aria-hidden="true" />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 14,
          }}
        >
          <h2 id={titleId} style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{title}</h2>
          <button className="icon-btn plain" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );

  const portalTarget =
    typeof document !== "undefined"
      ? document.querySelector(".app-shell") ?? document.body
      : null;

  return portalTarget ? createPortal(modalContent, portalTarget) : modalContent;
}

export function InsightsDisclaimerDialog() {
  const { pendingInsightsPrompt, confirmInsightsPrompt, cancelInsightsPrompt } = useApp();
  const [countdown, setCountdown] = useState(3);

  useEffect(() => {
    if (!pendingInsightsPrompt) {
      setCountdown(3);
      return;
    }
    const timer = window.setInterval(() => {
      setCountdown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pendingInsightsPrompt]);

  if (!pendingInsightsPrompt) return null;

  return (
    <ModalSheet title="Calculated insights" onClose={cancelInsightsPrompt}>
      <p style={{ margin: "0 0 14px", fontSize: 13.5, color: "var(--muted-fg)" }}>
        Totals, GPAs, attendance projections, and skip calculators are computed locally from Campus Connect
        data. They can be inaccurate if faculty post late or holidays shift. Always verify official counts
        on <strong>info.aec.edu.in/aus</strong>.
      </p>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
        <button className="vm-btn outline" onClick={cancelInsightsPrompt}>
          Cancel
        </button>
        <button
          className="vm-btn primary"
          disabled={countdown > 0}
          onClick={confirmInsightsPrompt}
        >
          <Check size={16} />
          {countdown > 0 ? `Accept (${countdown}s)` : "Accept"}
        </button>
      </div>
    </ModalSheet>
  );
}

export function ToastStack() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;
  return (
    <div className="toast-stack">
      {toasts.map((t) => (
        <div key={t.id} className="toast-item">
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700 }}>{t.title}</div>
            {t.detail && <div style={{ fontSize: 12, opacity: 0.8 }}>{t.detail}</div>}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {t.actionLabel && t.onAction && (
              <button
                onClick={() => {
                  t.onAction?.();
                  dismissToast(t.id);
                }}
                style={{
                  border: "none",
                  background: "var(--accent)",
                  color: "#fff",
                  padding: "4px 10px",
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {t.actionLabel}
              </button>
            )}
            <button
              onClick={() => dismissToast(t.id)}
              style={{ border: "none", background: "transparent", color: "inherit", cursor: "pointer" }}
              aria-label="Dismiss"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export { ChevronRight, LogOut };
