import { Platform } from 'react-native';

export const colors = {
  bg: '#07090D',
  bgRaised: '#0C1016',
  surface: '#10151D',
  surface2: '#161C26',
  surface3: '#1D2430',
  border: 'rgba(255,255,255,0.07)',
  borderStrong: 'rgba(255,255,255,0.14)',
  text: '#F4F1EA',
  textDim: '#A3ACBA',
  textFaint: '#6B7586',
  accent: '#FF8A1F',
  accentSoft: 'rgba(255,138,31,0.14)',
  accent2: '#FFB25B',
  safe: '#2BD48A',
  info: '#4FB6FF',
  warn: '#FFC23D',
  orange: '#FF8A1F',
  danger: '#FF4D5E',
  dangerSoft: 'rgba(255,77,94,0.16)',
  drop: '#B07CFF',
  black: '#000000',
};

/** Colour for each alert level 0..4 (and drop-off). */
export const levelColor = (level: number, drop = false) => {
  if (drop) return colors.drop;
  return [colors.safe, colors.info, colors.warn, colors.orange, colors.danger][Math.max(0, Math.min(4, level))];
};

export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  black: 'Inter_800ExtraBold',
};

export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };
export const space = (n: number) => n * 4;

export const shadow = Platform.select({
  ios: { shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } },
  default: { elevation: 6 },
});
