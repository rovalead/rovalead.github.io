export type Theme = 'light' | 'dark';

export const THEME_KEY = 'rowalead_theme';

/**
 * Reads initial theme from localStorage or system preference or existing document class.
 */
export function getInitialTheme(): Theme {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // ignore
  }

  if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
    return 'dark';
  }

  if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }

  return 'light';
}

/**
 * Applies the theme instantaneously with zero transition-flash or visual jump.
 * Temporarily silences CSS transitions across all DOM elements so backgrounds and borders
 * update immediately without asynchronous color interpolation or white flicker.
 */
export function applyTheme(theme: Theme) {
  if (typeof document === 'undefined') return;

  const styleId = 'theme-transition-silencer';
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.textContent = `
      *, *::before, *::after {
        -webkit-transition: none !important;
        -moz-transition: none !important;
        -o-transition: none !important;
        -ms-transition: none !important;
        transition: none !important;
      }
    `;
    document.head.appendChild(styleEl);
  }

  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
    document.documentElement.style.colorScheme = 'dark';
  } else {
    document.documentElement.classList.remove('dark');
    document.documentElement.style.colorScheme = 'light';
  }

  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }

  // Force reflow to immediately commit the class and CSS variable updates without transitions
  if (typeof window !== 'undefined' && document.body) {
    void window.getComputedStyle(document.body).backgroundColor;
  }

  // Restore transitions cleanly on the next frame
  if (typeof requestAnimationFrame !== 'undefined') {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = document.getElementById(styleId);
        if (el) {
          el.remove();
        }
      });
    });
  } else {
    const el = document.getElementById(styleId);
    if (el) {
      el.remove();
    }
  }
}
