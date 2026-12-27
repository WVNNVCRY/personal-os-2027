import React, {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  useRef,
} from 'react';
import { applyTheme } from './theme.js';

const ShellContext = createContext(null);

export function ShellProvider({ initial, children }) {
  const [data, setData] = useState(initial);
  const latest = useRef(initial);
  const resetVersion = useRef(initial.resetId || '');
  useLayoutEffect(() => {
    applyTheme(document, data.theme);
  }, [data.theme]);
  return (
    <ShellContext.Provider value={{ data, setData, latest, resetVersion }}>
      {children}
    </ShellContext.Provider>
  );
}

export function useShell() {
  return useContext(ShellContext);
}
