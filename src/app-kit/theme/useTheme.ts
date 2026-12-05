import { useColorScheme } from 'react-native';
import { Colors } from './colors';
import type { ColorThemeType } from './colors';
import { Spacing } from './spacing';

/** Returns theme colors and spacing based on the device color scheme. */
export const useTheme = () => {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const themeColors: ColorThemeType = isDark ? Colors.dark : Colors.light;

  return {
    colors: themeColors,
    spacing: Spacing,
    isDark,
  };
};
