"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

interface SessionActivity {
  active: boolean;
  setActive: (active: boolean) => void;
}

const SessionActivityContext = createContext<SessionActivity | null>(null);

/**
 * Shares "is a practice session open?" with page-level UI that lives outside
 * PracticeApp (e.g. the Quick Tip card), without lifting session state.
 */
export function SessionActivityProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  return (
    <SessionActivityContext.Provider value={{ active, setActive }}>
      {children}
    </SessionActivityContext.Provider>
  );
}

/** Called by PracticeApp. A no-op when there's no provider (e.g. in tests). */
export function useReportSessionActive(active: boolean) {
  const setActive = useContext(SessionActivityContext)?.setActive;
  useEffect(() => {
    setActive?.(active);
  }, [setActive, active]);
}

/** Renders its children only while no session is open. */
export function HideDuringSession({ children }: { children: ReactNode }) {
  const active = useContext(SessionActivityContext)?.active ?? false;
  return active ? null : children;
}
