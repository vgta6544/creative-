import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark';

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  isLightsOut: boolean;
  setTheme: (mode: ThemeMode) => void;
  setLightsOut: (off: boolean) => void;
  toggleTheme: () => void;
  toggleLights: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Default: Room lights ON (false). Pulling/clicking the lamp turns lights OFF into Torchlight Mode.
  const [lightsOut, setLightsOut] = useState<boolean>(false);

  // Keep the underlying website illuminated without switching CSS to dark-mode gray.
  // The lamp controls room darkness + cursor torchlight rather than theme colors.
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', 'light');
    root.classList.remove('dark');
    root.setAttribute('data-lights', lightsOut ? 'off' : 'on');
  }, [lightsOut]);

  const setTheme = useCallback((mode: ThemeMode) => {
    setLightsOut(mode === 'dark');
  }, []);

  const toggleLights = useCallback(() => {
    setLightsOut((prev) => !prev);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: lightsOut ? 'dark' : 'light',
        isDark: lightsOut,
        isLightsOut: lightsOut,
        setTheme,
        setLightsOut,
        toggleTheme: toggleLights,
        toggleLights,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
