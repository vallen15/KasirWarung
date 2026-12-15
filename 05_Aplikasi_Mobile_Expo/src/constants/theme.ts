export type ColorMode = 'dark' | 'light';

export interface AccentPreset {
  id: string;
  label: string;
  hex: string;
  darkHex: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'emerald', label: 'Emerald', hex: '#10b981', darkHex: '#059669' },
  { id: 'amber', label: 'Amber', hex: '#f59e0b', darkHex: '#d97706' },
  { id: 'sky', label: 'Biru Langit', hex: '#0ea5e9', darkHex: '#0284c7' },
  { id: 'indigo', label: 'Indigo', hex: '#6366f1', darkHex: '#4f46e5' },
  { id: 'rose', label: 'Merah Marun', hex: '#f43f5e', darkHex: '#e11d48' },
];

export interface ThemePalette {
  mode: ColorMode;
  bgCanvas: string;
  bgCard: string;
  bgSurface: string;
  bgElevated: string;
  bgInput: string;
  borderSubtle: string;
  borderMedium: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textOnAccent: string;
  accent: string;
  accentDark: string;
  accentSoft: string;
  accentBorder: string;
  accentText: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
  dangerText: string;
  warning: string;
  warningSoft: string;
  warningBorder: string;
  warningText: string;
  info: string;
  infoSoft: string;
  infoBorder: string;
  infoText: string;
  receiptBg: string;
  receiptText: string;
  receiptMuted: string;
  overlay: string;
  tabBarBg: string;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { r: 16, g: 185, b: 129 };
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function getThemePalette(mode: ColorMode, accentHex = '#10b981'): ThemePalette {
  const preset = ACCENT_PRESETS.find((p) => p.hex.toLowerCase() === accentHex.toLowerCase());
  const accent = preset ? preset.hex : accentHex || '#10b981';
  const accentDark = preset ? preset.darkHex : accent;
  const { r, g, b } = hexToRgb(accent);

  if (mode === 'dark') {
    return {
      mode: 'dark',
      bgCanvas: '#090e1a',
      bgCard: '#111827',
      bgSurface: '#1a2333',
      bgElevated: '#1e293b',
      bgInput: '#0f172a',
      borderSubtle: '#1f2937',
      borderMedium: '#334155',
      textPrimary: '#f8fafc',
      textSecondary: '#cbd5e1',
      textMuted: '#64748b',
      textOnAccent: '#ffffff',
      accent,
      accentDark,
      accentSoft: `rgba(${r}, ${g}, ${b}, 0.16)`,
      accentBorder: `rgba(${r}, ${g}, ${b}, 0.35)`,
      accentText: '#6ee7b7',
      danger: '#f43f5e',
      dangerSoft: 'rgba(244, 63, 94, 0.15)',
      dangerBorder: 'rgba(244, 63, 94, 0.35)',
      dangerText: '#fda4af',
      warning: '#f59e0b',
      warningSoft: 'rgba(245, 158, 11, 0.15)',
      warningBorder: 'rgba(245, 158, 11, 0.35)',
      warningText: '#fcd34d',
      info: '#38bdf8',
      infoSoft: 'rgba(56, 189, 248, 0.15)',
      infoBorder: 'rgba(56, 189, 248, 0.35)',
      infoText: '#7dd3fc',
      receiptBg: '#ffffff',
      receiptText: '#0f172a',
      receiptMuted: '#64748b',
      overlay: 'rgba(2, 6, 23, 0.80)',
      tabBarBg: '#0f172a',
    };
  }

  return {
    mode: 'light',
    bgCanvas: '#f8fafc',
    bgCard: '#ffffff',
    bgSurface: '#f1f5f9',
    bgElevated: '#ffffff',
    bgInput: '#f8fafc',
    borderSubtle: '#e2e8f0',
    borderMedium: '#cbd5e1',
    textPrimary: '#0f172a',
    textSecondary: '#475569',
    textMuted: '#94a3b8',
    textOnAccent: '#ffffff',
    accent: accentDark,
    accentDark,
    accentSoft: `rgba(${r}, ${g}, ${b}, 0.10)`,
    accentBorder: `rgba(${r}, ${g}, ${b}, 0.28)`,
    accentText: accentDark,
    danger: '#e11d48',
    dangerSoft: '#fff1f2',
    dangerBorder: '#fecdd3',
    dangerText: '#be123c',
    warning: '#d97706',
    warningSoft: '#fffbeb',
    warningBorder: '#fde68a',
    warningText: '#b45309',
    info: '#0284c7',
    infoSoft: '#f0f9ff',
    infoBorder: '#bae6fd',
    infoText: '#0369a1',
    receiptBg: '#ffffff',
    receiptText: '#0f172a',
    receiptMuted: '#64748b',
    overlay: 'rgba(15, 23, 42, 0.65)',
    tabBarBg: '#ffffff',
  };
}
