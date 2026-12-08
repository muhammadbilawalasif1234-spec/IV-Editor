/** IVEditor — editable Midnight Mint v2 semantic palette. */
export const Colors = {
  light: {
    primary: '#09633E', background: '#F5F8F6', surface: '#E8F0EB',
    card: '#FFFFFF', textPrimary: '#12241C', textSecondary: '#4E665B',
    border: '#C9D8CF', accent: '#08734A', success: '#09633E',
    error: '#B42318', warning: '#8C5000', onPrimary: '#FFFFFF',
    ai: '#6542A8', aiSurface: '#F0EAFB', selectedSurface: '#D9F0E3',
    controlBorder: '#788D81', heroBackground: '#17382C', heroText: '#FFFFFF',
    heroMuted: '#D0E8DB', heroAccent: '#A7F3C9',
  },
  dark: {
    primary: '#A7F3C9', background: '#0C1110', surface: '#18211D',
    card: '#24312B', textPrimary: '#F5F8F6', textSecondary: '#A1B5AA',
    border: '#394C42', accent: '#16C784', success: '#86EFAC',
    error: '#FCA5A5', warning: '#FCD34D', onPrimary: '#0C1110',
    ai: '#C4B5FD', aiSurface: '#312944', selectedSurface: '#243F32',
    controlBorder: '#71897B', heroBackground: '#17382C', heroText: '#FFFFFF',
    heroMuted: '#D0E8DB', heroAccent: '#A7F3C9',
  },
};
export type ColorThemeType = typeof Colors.light;
