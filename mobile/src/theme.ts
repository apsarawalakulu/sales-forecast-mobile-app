export const colors = {
  background: '#F3F6F5',
  surface: '#FFFFFF',
  surfaceMuted: '#EEF3F1',
  border: '#DDE7E3',
  text: '#10241E',
  textMuted: '#5C7269',
  textFaint: '#8A9B94',

  primary: '#0B6B53',
  primaryDark: '#07503E',
  primarySoft: '#E0F1EB',
  accent: '#1D4ED8',
  accentSoft: '#E3EAFE',

  success: '#047857',
  successSoft: '#D8F3E7',
  warning: '#B45309',
  warningSoft: '#FDF0D5',
  danger: '#B42318',
  dangerSoft: '#FEE7E4',
  info: '#1D4ED8',
  infoSoft: '#E3EAFE',
  neutralSoft: '#ECF1EF',
  white: '#FFFFFF',
  overlay: 'rgba(16, 36, 30, 0.45)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
} as const;

export const shadow = {
  card: {
    shadowColor: '#10241E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  floating: {
    shadowColor: '#10241E',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 6,
  },
} as const;
