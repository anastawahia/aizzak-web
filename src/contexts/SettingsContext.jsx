import { createContext, useContext, useEffect, useState } from 'react';
import { DEFAULT_MODEL } from '../config/models';

const SettingsContext = createContext();

export function useSettings() {
  return useContext(SettingsContext);
}

const FONT_SIZES = { sm: '15px', md: '16px', lg: '18px' };

function getSystemTheme() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function SettingsProvider({ children }) {
  const [lang, setLangState] = useState(() => localStorage.getItem('lang') || 'en');
  const [theme, setThemeState] = useState(() => localStorage.getItem('theme') || 'dark');
  const [defaultModel, setDefaultModelState] = useState(() => localStorage.getItem('defaultModel') || DEFAULT_MODEL);
  const [fontScale, setFontScaleState] = useState(() => localStorage.getItem('fontScale') || 'md');
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);

  const setLang = (l) => { setLangState(l); localStorage.setItem('lang', l); };
  const setTheme = (val) => { setThemeState(val); localStorage.setItem('theme', val); };
  const setDefaultModel = (m) => { setDefaultModelState(m); localStorage.setItem('defaultModel', m); };
  const setFontScale = (f) => { setFontScaleState(f); localStorage.setItem('fontScale', f); };

  // 'system' follows the OS preference; otherwise it's the explicit choice.
  const resolvedTheme = theme === 'system' ? systemTheme : theme;

  // Track OS colour-scheme changes while in 'system' mode
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => setSystemTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Apply theme to <html> and direction to <body>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    document.body.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
  }, [resolvedTheme, lang]);

  // Apply font scale to the root so rem-based sizing follows
  useEffect(() => {
    document.documentElement.style.fontSize = FONT_SIZES[fontScale] || FONT_SIZES.md;
  }, [fontScale]);

  const t = (ar, en) => (lang === 'ar' ? ar : en);

  return (
    <SettingsContext.Provider value={{
      lang, setLang,
      theme, setTheme, resolvedTheme,
      defaultModel, setDefaultModel,
      fontScale, setFontScale,
      t,
    }}>
      {children}
    </SettingsContext.Provider>
  );
}
