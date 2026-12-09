/**
 * Design system ported directly from vitap-mate's `DesignConfig.kt`, `Colors.kt`,
 * `ColorTables.kt`, `ExpressivePack.kt`, and the 6 pluggable theme packs.
 */

export const EXPRESSIVE_ID = "expressive";
export const ATMOSPHERE_NONE = "none";

export type FontChoice = "sans" | "mono" | "serif";
export type MotionChoice = "expressive" | "fluid" | "snappy" | "gentle" | "reduced";
export type ThemeMode = "system" | "light" | "dark";
export type PaletteId = "Graphite" | "Indigo" | "Ocean" | "Violet";
export type DisplaySize = 0 | 90 | 100 | 110;

export interface SavedPreset {
  id: string;
  name: string;
  config: Omit<DesignConfig, "savedPresets">;
}

export interface DesignConfig {
  presetId: string;
  surfaceId: string;
  controlsId: string;
  navBarId: string;
  atmosphereId: string;
  paletteId: string | null;
  customSeedHex: string | null;
  fontId: FontChoice;
  motionId: MotionChoice;
  cornerScale: number;
  borderScale: number;
  shadowScale: number;
  densityScale: number;
  atmosphereIntensity: number;
  params: Record<string, number>;
  savedPresets: SavedPreset[];
}

export const DEFAULT_DESIGN_CONFIG: DesignConfig = {
  presetId: EXPRESSIVE_ID,
  surfaceId: EXPRESSIVE_ID,
  controlsId: EXPRESSIVE_ID,
  navBarId: EXPRESSIVE_ID,
  atmosphereId: ATMOSPHERE_NONE,
  paletteId: null,
  customSeedHex: null,
  fontId: "sans",
  motionId: "expressive",
  cornerScale: 1,
  borderScale: 1,
  shadowScale: 1,
  densityScale: 1,
  atmosphereIntensity: 0.7,
  params: {},
  savedPresets: [],
};

export interface ThemeParamSpec {
  packId: string;
  key: string;
  label: string;
  defaultVal: number;
  min: number;
  max: number;
  unit?: string;
}

export interface DesignPresetSpec {
  id: string;
  label: string;
  badge?: string;
  tagline: string;
  previewPrimary: string;
  previewSurface: string;
  previewAccent: string;
  previewKind: "flat" | "glass" | "pixel" | "festive" | "notebook";
  config: Omit<DesignConfig, "savedPresets">;
}

export interface PackOption {
  id: string;
  label: string;
}

export interface ThemePaletteOption {
  id: string;
  label: string;
  primary: string;
  accent: string;
  surface: string;
  darkSurface?: string;
  darkPrimary?: string;
}

export const APP_PALETTES: { id: PaletteId; label: string; primary: string; accent: string; darkPrimary: string }[] = [
  { id: "Graphite", label: "Graphite", primary: "#18181B", accent: "#4F46E5", darkPrimary: "#FFFFFF" },
  { id: "Indigo", label: "Indigo", primary: "#4D44E3", accent: "#4F46E5", darkPrimary: "#C3C0FF" },
  { id: "Ocean", label: "Ocean", primary: "#006399", accent: "#0369A1", darkPrimary: "#94CCFF" },
  { id: "Violet", label: "Violet", primary: "#732EE4", accent: "#7C3AED", darkPrimary: "#D2BBFF" },
];

export const SEED_SWATCHES: { hex: string; label: string }[] = [
  { hex: "#4F46E5", label: "Indigo" },
  { hex: "#0EA5E9", label: "Sky" },
  { hex: "#10B981", label: "Emerald" },
  { hex: "#165B33", label: "Pine" },
  { hex: "#F59E0B", label: "Amber" },
  { hex: "#EF4444", label: "Crimson" },
  { hex: "#EC4899", label: "Pink" },
  { hex: "#8B5CF6", label: "Violet" },
  { hex: "#14B8A6", label: "Teal" },
  { hex: "#52525B", label: "Slate" },
];

export const SURFACE_OPTIONS: PackOption[] = [
  { id: "expressive", label: "Expressive" },
  { id: "hairline_flat", label: "Hairline Flat" },
  { id: "liquidglass", label: "Liquid Glass" },
  { id: "retropixel", label: "Retro Pixel" },
  { id: "holiday", label: "Holiday" },
  { id: "notebook", label: "Notebook" },
  { id: "nothing", label: "Nothing" },
  { id: "cyberpunk", label: "Cyberpunk" },
];

export const CONTROLS_OPTIONS: PackOption[] = [
  { id: "expressive", label: "Expressive" },
  { id: "liquidglass", label: "Liquid Glass" },
  { id: "retropixel", label: "Retro Pixel" },
  { id: "holiday", label: "Holiday" },
  { id: "notebook", label: "Notebook" },
  { id: "nothing", label: "Nothing" },
  { id: "cyberpunk", label: "Cyberpunk" },
];

export const NAVBAR_OPTIONS: PackOption[] = [
  { id: "expressive", label: "Expressive" },
  { id: "liquidglass", label: "Liquid Glass" },
  { id: "retropixel", label: "Retro Pixel" },
  { id: "holiday", label: "Holiday" },
  { id: "notebook", label: "Notebook" },
  { id: "nothing", label: "Nothing" },
  { id: "cyberpunk", label: "Cyberpunk" },
];

export const ATMOSPHERE_OPTIONS: PackOption[] = [
  { id: "none", label: "None" },
  { id: "aurora_glow", label: "Aurora Glow" },
  { id: "starfield", label: "Starfield" },
  { id: "holiday_snow", label: "Snowfall" },
  { id: "notebook_ruled", label: "Ruled Paper" },
  { id: "nothing_dots", label: "Dot Matrix" },
  { id: "cyber_grid", label: "Cyber HUD" },
];

export const THEME_PALETTES: ThemePaletteOption[] = [
  { id: "emerald", label: "Emerald", primary: "#047857", accent: "#10B981", surface: "#F4FBF8", darkSurface: "#0D1512", darkPrimary: "#6EE7B7" },
  { id: "rose", label: "Rose", primary: "#BE123C", accent: "#F43F5E", surface: "#FFF7F8", darkSurface: "#170E11", darkPrimary: "#FDA4AF" },
  { id: "amber", label: "Amber", primary: "#B45309", accent: "#F59E0B", surface: "#FFFBF2", darkSurface: "#16120B", darkPrimary: "#FCD34D" },
  { id: "crystal_glass", label: "Crystal Glass", primary: "#0070DC", accent: "#67D4FF", surface: "#EAF1F9", darkSurface: "#0B121C", darkPrimary: "#7AD6FF" },
  { id: "pixel_cartridge", label: "16-Bit Cartridge", primary: "#2E4EC4", accent: "#D95763", surface: "#F6F2E2", darkSurface: "#151624", darkPrimary: "#8FB8FF" },
  { id: "winter_gold", label: "Winter & Gold", primary: "#165B33", accent: "#D4A017", surface: "#FAF8F3", darkSurface: "#0D1812", darkPrimary: "#6EE7A8" },
  { id: "ink_paper", label: "Ink & Paper", primary: "#1B365D", accent: "#C93B3B", surface: "#FAF6EE", darkSurface: "#121917", darkPrimary: "#7CC6FE" },
  { id: "monochrome_red", label: "Monochrome Red", primary: "#111113", accent: "#D71921", surface: "#F3F3F0", darkSurface: "#0A0A0C", darkPrimary: "#FFFFFF" },
  { id: "neon_night", label: "Neon Night", primary: "#00F0FF", accent: "#FF2A85", surface: "#EEF8FC", darkSurface: "#070913", darkPrimary: "#00F0FF" },
];

export const DESIGN_PRESETS: DesignPresetSpec[] = [
  {
    id: "expressive",
    label: "Expressive",
    badge: "Default",
    tagline: "Material 3 Expressive pill shapes & dynamic color",
    previewPrimary: "#4D44E3",
    previewSurface: "#FBF9F9",
    previewAccent: "#4F46E5",
    previewKind: "flat",
    config: {
      presetId: "expressive",
      surfaceId: "expressive",
      controlsId: "expressive",
      navBarId: "expressive",
      atmosphereId: "none",
      paletteId: null,
      customSeedHex: null,
      fontId: "sans",
      motionId: "expressive",
      cornerScale: 1,
      borderScale: 1,
      shadowScale: 1,
      densityScale: 1,
      atmosphereIntensity: 0.7,
      params: {},
    },
  },
  {
    id: "liquidglass",
    label: "Liquid Glass",
    badge: "Shader",
    tagline: "Translucent crystal cards & frosted lenses",
    previewPrimary: "#0070DC",
    previewSurface: "#EAF1F9",
    previewAccent: "#67D4FF",
    previewKind: "glass",
    config: {
      presetId: "liquidglass",
      surfaceId: "liquidglass",
      controlsId: "liquidglass",
      navBarId: "liquidglass",
      atmosphereId: "aurora_glow",
      paletteId: "crystal_glass",
      customSeedHex: null,
      fontId: "sans",
      motionId: "fluid",
      cornerScale: 1.25,
      borderScale: 1.15,
      shadowScale: 1.2,
      densityScale: 1.04,
      atmosphereIntensity: 0.75,
      params: { blur: 0.75, specularity: 0.7, tintAlpha: 0.6 },
    },
  },
  {
    id: "retropixel",
    label: "Retro Pixel",
    badge: "16-Bit",
    tagline: "Crisp stepped edges & hard cartridge shadows",
    previewPrimary: "#3B5DC9",
    previewSurface: "#F4F1DE",
    previewAccent: "#E07A5F",
    previewKind: "pixel",
    config: {
      presetId: "retropixel",
      surfaceId: "retropixel",
      controlsId: "retropixel",
      navBarId: "retropixel",
      atmosphereId: "none",
      paletteId: "pixel_cartridge",
      customSeedHex: null,
      fontId: "mono",
      motionId: "snappy",
      cornerScale: 0.25,
      borderScale: 1.6,
      shadowScale: 1.5,
      densityScale: 0.96,
      atmosphereIntensity: 0.5,
      params: { notch: 0.5, hardShadow: 0.65 },
    },
  },
  {
    id: "holiday",
    label: "Holiday",
    badge: "Festive",
    tagline: "Pine green, champagne gold & gentle snowfall",
    previewPrimary: "#14532D",
    previewSurface: "#F9F7F2",
    previewAccent: "#C81E3A",
    previewKind: "festive",
    config: {
      presetId: "holiday",
      surfaceId: "holiday",
      controlsId: "holiday",
      navBarId: "holiday",
      atmosphereId: "holiday_snow",
      paletteId: "winter_gold",
      customSeedHex: null,
      fontId: "serif",
      motionId: "gentle",
      cornerScale: 1.15,
      borderScale: 1,
      shadowScale: 1,
      densityScale: 1.02,
      atmosphereIntensity: 0.72,
      params: { snow: 0.7, shimmer: 0.65 },
    },
  },
  {
    id: "notebook",
    label: "Notebook",
    badge: "Paper",
    tagline: "Ruled cream paper, navy ink & margin red",
    previewPrimary: "#1B365D",
    previewSurface: "#FAF6EE",
    previewAccent: "#C93B3B",
    previewKind: "notebook",
    config: {
      presetId: "notebook",
      surfaceId: "notebook",
      controlsId: "notebook",
      navBarId: "notebook",
      atmosphereId: "notebook_ruled",
      paletteId: "ink_paper",
      customSeedHex: null,
      fontId: "serif",
      motionId: "gentle",
      cornerScale: 0.65,
      borderScale: 1.15,
      shadowScale: 0.45,
      densityScale: 1,
      atmosphereIntensity: 0.65,
      params: { ruleOpacity: 0.65 },
    },
  },
  {
    id: "nothing",
    label: "Nothing",
    badge: "Mono",
    tagline: "Minimal dot-matrix monochrome + signature red LED",
    previewPrimary: "#111113",
    previewSurface: "#F3F3F0",
    previewAccent: "#D71921",
    previewKind: "flat",
    config: {
      presetId: "nothing",
      surfaceId: "nothing",
      controlsId: "nothing",
      navBarId: "nothing",
      atmosphereId: "nothing_dots",
      paletteId: "monochrome_red",
      customSeedHex: null,
      fontId: "mono",
      motionId: "snappy",
      cornerScale: 0.9,
      borderScale: 1.2,
      shadowScale: 0.2,
      densityScale: 0.98,
      atmosphereIntensity: 0.6,
      params: { dots: 0.7, redLed: 0.85 },
    },
  },
  {
    id: "cyberpunk",
    label: "Cyberpunk",
    badge: "HUD",
    tagline: "Neon cyan & magenta with beveled HUD scanlines",
    previewPrimary: "#00F0FF",
    previewSurface: "#0F1426",
    previewAccent: "#FF2A85",
    previewKind: "flat",
    config: {
      presetId: "cyberpunk",
      surfaceId: "cyberpunk",
      controlsId: "cyberpunk",
      navBarId: "cyberpunk",
      atmosphereId: "cyber_grid",
      paletteId: "neon_night",
      customSeedHex: null,
      fontId: "mono",
      motionId: "snappy",
      cornerScale: 0.4,
      borderScale: 1.35,
      shadowScale: 1.4,
      densityScale: 0.96,
      atmosphereIntensity: 0.75,
      params: { glow: 0.75, scanline: 0.55 },
    },
  },
];

export const PACK_PARAMS: ThemeParamSpec[] = [
  { packId: "liquidglass", key: "blur", label: "Glass frost blur", defaultVal: 0.75, min: 0.1, max: 1 },
  { packId: "liquidglass", key: "specularity", label: "Rim highlight", defaultVal: 0.7, min: 0, max: 1 },
  { packId: "retropixel", key: "hardShadow", label: "Hard shadow offset", defaultVal: 0.65, min: 0, max: 1 },
  { packId: "holiday", key: "snow", label: "Snowfall density", defaultVal: 0.7, min: 0, max: 1 },
  { packId: "notebook", key: "ruleOpacity", label: "Notebook rule lines", defaultVal: 0.65, min: 0, max: 1 },
  { packId: "nothing", key: "dots", label: "Perforated dot matrix", defaultVal: 0.7, min: 0, max: 1 },
  { packId: "cyberpunk", key: "glow", label: "Neon glow", defaultVal: 0.75, min: 0, max: 1 },
  { packId: "cyberpunk", key: "scanline", label: "HUD scanline", defaultVal: 0.55, min: 0, max: 1 },
];

export function activeParamsForConfig(cfg: DesignConfig): ThemeParamSpec[] {
  const activePacks = new Set([cfg.surfaceId, cfg.controlsId, cfg.navBarId, cfg.presetId]);
  return PACK_PARAMS.filter((p) => activePacks.has(p.packId));
}

export function normalizeDesignConfig(c: Partial<DesignConfig> | null | undefined): DesignConfig {
  const base = { ...DEFAULT_DESIGN_CONFIG, ...(c ?? {}) };
  return {
    ...base,
    presetId: base.presetId || EXPRESSIVE_ID,
    surfaceId: base.surfaceId || EXPRESSIVE_ID,
    controlsId: base.controlsId || EXPRESSIVE_ID,
    navBarId: base.navBarId || EXPRESSIVE_ID,
    atmosphereId: base.atmosphereId || ATMOSPHERE_NONE,
    paletteId: base.paletteId || null,
    customSeedHex: base.customSeedHex && /^#[0-9A-Fa-f]{6}$/.test(base.customSeedHex) ? base.customSeedHex.toUpperCase() : null,
    cornerScale: Math.min(1.5, Math.max(0, Number.isFinite(base.cornerScale) ? base.cornerScale : 1)),
    borderScale: Math.min(2, Math.max(0, Number.isFinite(base.borderScale) ? base.borderScale : 1)),
    shadowScale: Math.min(2, Math.max(0, Number.isFinite(base.shadowScale) ? base.shadowScale : 1)),
    densityScale: Math.min(1.15, Math.max(0.85, Number.isFinite(base.densityScale) ? base.densityScale : 1)),
    atmosphereIntensity: Math.min(1, Math.max(0, Number.isFinite(base.atmosphereIntensity) ? base.atmosphereIntensity : 0.7)),
    params: base.params ?? {},
    savedPresets: Array.isArray(base.savedPresets) ? base.savedPresets.slice(0, 12) : [],
  };
}

export interface ResolvedPaletteVars {
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceHigh: string;
  card: string;
  fg: string;
  mutedFg: string;
  border: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  accent: string;
  accentSubtle: string;
  onAccentSubtle: string;
  success: string;
  successSubtle: string;
  onSuccessSubtle: string;
  warning: string;
  warningSubtle: string;
  onWarningSubtle: string;
  danger: string;
  dangerSubtle: string;
  onDangerSubtle: string;
  lab: string;
  labSubtle: string;
  onLabSubtle: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `#${[r, g, bl].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function resolvePaletteVars(
  themeMode: ThemeMode,
  systemDark: boolean,
  pureBlack: boolean,
  colorChoice: PaletteId,
  design: DesignConfig
): ResolvedPaletteVars {
  const isDark = themeMode === "dark" || (themeMode === "system" && systemDark);
  const packPalette = design.paletteId ? THEME_PALETTES.find((p) => p.id === design.paletteId) : undefined;
  const appPalette = APP_PALETTES.find((p) => p.id === colorChoice) ?? APP_PALETTES[0];

  const seedPrimary = design.customSeedHex ?? (packPalette ? (isDark && packPalette.darkPrimary ? packPalette.darkPrimary : packPalette.primary) : isDark ? appPalette.darkPrimary : appPalette.primary);
  const seedAccent = design.customSeedHex ?? (packPalette ? packPalette.accent : appPalette.accent);

  let bg = isDark ? (pureBlack ? "#000000" : "#121414") : "#FBF9F9";
  let card = isDark ? (pureBlack ? "#090A0B" : "#1B1C1C") : "#FFFFFF";
  let surface = isDark ? (pureBlack ? "#111214" : "#1F2020") : "#EFEDED";
  let surfaceHigh = isDark ? (pureBlack ? "#18191C" : "#292A2A") : "#E9E8E7";
  let border = isDark ? (pureBlack ? "#27272A" : "rgba(255, 255, 255, 0.08)") : "rgba(0, 0, 0, 0.08)";

  if (packPalette) {
    if (isDark) {
      bg = pureBlack ? "#000000" : packPalette.darkSurface ?? "#111316";
      card = pureBlack ? "#090A0C" : mixHex(bg, "#FFFFFF", 0.055);
      surface = mixHex(bg, "#FFFFFF", 0.085);
      surfaceHigh = mixHex(bg, "#FFFFFF", 0.13);
      border = mixHex(bg, "#FFFFFF", 0.2);
    } else {
      bg = packPalette.surface;
      card = mixHex(packPalette.surface, "#FFFFFF", 0.72);
      surface = mixHex(packPalette.surface, seedPrimary, 0.06);
      surfaceHigh = mixHex(packPalette.surface, seedPrimary, 0.11);
      border = mixHex(packPalette.surface, seedPrimary, 0.22);
    }
  }

  // Special surface overrides for cyberpunk / liquidglass / nothing
  if (design.surfaceId === "cyberpunk" && isDark) {
    bg = pureBlack ? "#000000" : "#070913";
    card = pureBlack ? "#080B14" : "#0E1424";
    surface = "#131C33";
    surfaceHigh = "#1A2542";
    border = "rgba(0, 240, 255, 0.35)";
  }

  const fg = isDark ? (pureBlack ? "#FFFFFF" : "#E3E2E2") : "#1B1C1C";
  const mutedFg = isDark ? "#C7C6C6" : "#464747";

  const onPrimary = luminance(seedPrimary) > 0.45 ? "#1B1B21" : "#FFFFFF";
  const primaryContainer = isDark ? mixHex(bg, seedPrimary, 0.26) : mixHex("#FFFFFF", seedPrimary, 0.16);
  const onPrimaryContainer = isDark ? mixHex(seedPrimary, "#FFFFFF", 0.72) : mixHex(seedPrimary, "#000000", 0.42);
  const secondaryContainer = isDark ? "#292A2A" : "#E4E4E7";
  const onSecondaryContainer = isDark ? "#E3E2E2" : "#1B1B1B";

  // Exact PALETTE_TONES from vitap-mate ColorTables.kt
  const paletteTonePresets: Record<
    PaletteId,
    { light: [string, string, string]; dark: [string, string, string] }
  > = {
    Graphite: {
      light: ["#4D44E3", "#F2EFFF", "#1D00A5"],
      dark: ["#C3C0FF", "#2B2A3C", "#E2DFFF"],
    },
    Indigo: {
      light: ["#4D44E3", "#F2EFFF", "#1D00A5"],
      dark: ["#C3C0FF", "#2B2A3C", "#E2DFFF"],
    },
    Ocean: {
      light: ["#006399", "#E7F2FF", "#003352"],
      dark: ["#94CCFF", "#25323F", "#CDE5FF"],
    },
    Violet: {
      light: ["#732EE4", "#F7EDFF", "#3F008E"],
      dark: ["#D2BBFF", "#322B3F", "#EADDFF"],
    },
  };

  const usesBasePalette = !design.customSeedHex && !packPalette;
  const presetAccent = usesBasePalette
    ? paletteTonePresets[colorChoice][isDark ? "dark" : "light"]
    : [
        isDark ? mixHex(seedAccent, "#FFFFFF", 0.28) : seedAccent,
        isDark ? mixHex(bg, seedAccent, 0.22) : mixHex("#FFFFFF", seedAccent, 0.13),
        isDark ? mixHex(seedAccent, "#FFFFFF", 0.78) : mixHex(seedAccent, "#000000", 0.35),
      ];

  return {
    isDark,
    bg,
    surface,
    surfaceHigh,
    card,
    fg,
    mutedFg,
    border,
    primary: seedPrimary,
    onPrimary,
    primaryContainer,
    onPrimaryContainer,
    secondaryContainer,
    onSecondaryContainer,
    accent: presetAccent[0],
    accentSubtle: presetAccent[1],
    onAccentSubtle: presetAccent[2],
    success: isDark ? "#5FDDA8" : "#006C4B",
    successSubtle: isDark ? "#23362C" : "#DCFCE7",
    onSuccessSubtle: isDark ? "#7DF9C2" : "#003825",
    warning: isDark ? "#FFB694" : "#A14002",
    warningSubtle: isDark ? "#3F2A20" : "#FFEDE6",
    onWarningSubtle: isDark ? "#FFDBCC" : "#571F00",
    danger: isDark ? "#FFB2BC" : "#BD0047",
    dangerSubtle: isDark ? "#412A2E" : "#FFECED",
    onDangerSubtle: isDark ? "#FFD9DD" : "#670023",
    lab: isDark ? "#69D7DD" : "#00696E",
    labSubtle: isDark ? "#203437" : "#D4FBFF",
    onLabSubtle: isDark ? "#87F3F9" : "#003739",
  };
}
