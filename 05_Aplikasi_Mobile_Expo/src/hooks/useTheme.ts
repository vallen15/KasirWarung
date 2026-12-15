import { useMemo } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { getThemePalette, ThemePalette } from '../constants/theme';

export function useTheme(): ThemePalette {
  const colorMode = useAuthStore((s) => s.colorMode);
  const accentColor = useAuthStore((s) => s.store?.accentColor);

  return useMemo(
    () => getThemePalette(colorMode, accentColor),
    [colorMode, accentColor]
  );
}
