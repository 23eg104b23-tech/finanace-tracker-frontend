import { createContext } from 'react';

// Base context object used by consumers.
export const ThemeModeContext = createContext({
  mode: 'dark',
  toggleTheme: () => {},
});

