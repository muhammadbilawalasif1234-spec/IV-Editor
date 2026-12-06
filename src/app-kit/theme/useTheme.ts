import { useColorScheme } from 'react-native';
import { Colors } from './colors';
import type { ColorThemeType } from './colors';
import { Spacing } from './spacing';
import {useAppearance} from './AppearanceProvider';

/** Returns theme colors and spacing based on the session appearance preference (or device color scheme in System mode). */
export const useTheme = () => {
  const colorScheme = useColorScheme();
  const {mode} = useAppearance();
  const isDark = mode === 'system' ? colorScheme === 'dark' : mode === 'dark';

  const themeColors: ColorThemeType = isDark ? Colors.dark : Colors.light;

  return {
    colors: themeColors,
    spacing: Spacing,
    isDark,
  };
};
