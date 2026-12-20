import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export interface SettingsPageMeta {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** When true, content uses full width (e.g. DB Explorer). */
  fullWidth?: boolean;
  /** Fill remaining settings chrome height (split-pane tools). */
  fillViewport?: boolean;
}

interface SettingsPageMetaContextValue {
  meta: SettingsPageMeta;
  setMeta: (meta: SettingsPageMeta) => void;
}

const SettingsPageMetaContext = createContext<SettingsPageMetaContextValue | null>(
  null,
);

// Pages only set the meta; the settings shell reads it. Keep the setter in its
// own context so a page does not re-render when the meta it set changes.
// Otherwise a page that passes new JSX as `actions` on every render sets the
// meta, re-renders, sets it again, and never stops. A click then turns that
// into React's "Maximum update depth exceeded" crash.
const SetSettingsPageMetaContext = createContext<
  ((meta: SettingsPageMeta) => void) | null
>(null);

export const SettingsPageMetaProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [meta, setMetaState] = useState<SettingsPageMeta>({});

  const setMeta = useCallback((next: SettingsPageMeta) => {
    setMetaState(next);
  }, []);

  const value = useMemo(() => ({ meta, setMeta }), [meta, setMeta]);

  return (
    <SetSettingsPageMetaContext.Provider value={setMeta}>
      <SettingsPageMetaContext.Provider value={value}>
        {children}
      </SettingsPageMetaContext.Provider>
    </SetSettingsPageMetaContext.Provider>
  );
};

export function useSettingsPageMetaContext(): SettingsPageMetaContextValue {
  const ctx = useContext(SettingsPageMetaContext);
  if (!ctx) {
    throw new Error(
      "useSettingsPageMetaContext must be used within SettingsPageMetaProvider",
    );
  }
  return ctx;
}

/** Let a settings child page override the shared header or layout. */
export function useSettingsPageMeta(meta: SettingsPageMeta): void {
  const setMeta = useContext(SetSettingsPageMetaContext);
  if (!setMeta) {
    throw new Error(
      "useSettingsPageMeta must be used within SettingsPageMetaProvider",
    );
  }

  useEffect(() => {
    setMeta(meta);
    return () => setMeta({});
  }, [
    setMeta,
    meta.title,
    meta.description,
    meta.actions,
    meta.fullWidth,
    meta.fillViewport,
  ]);
}
