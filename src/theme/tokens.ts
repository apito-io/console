export const apitoTokens = {
  palette: {
    primary: "#0f172a",
    /** Page background. */
    bgLayout: "#ffffff",
    /** Sidebar background: a shade off the page. */
    bgSidebar: "#f8fafc",
    surface: "#ffffff",
    surfaceMuted: "#f1f5f9",
    /** Open sidebar item. Must stay visible on bgSidebar. */
    fillActive: "#e9eef5",
    border: "#e2e8f0",
    borderMuted: "#e2e8f0",
    text: "#0f172a",
    textMuted: "#475569",
    textSecondary: "#64748b",
    textHeading: "#020817",
    info: "#475569",
    success: "#16a34a",
    warning: "#f59e0b",
    error: "#dc2626",
  },
  typography: {
    fontFamily:
      "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif",
    fontSize: 14,
    headings: {
      h1: 28,
      h2: 22,
      h3: 18,
      h4: 16,
      h5: 14,
    },
    lineHeights: {
      body: 1.5714,
      h1: 1.2105,
      h2: 1.2727,
      h3: 1.3333,
      h4: 1.4,
      h5: 1.5714,
    },
  },
  radii: {
    xs: 2,
    sm: 4,
    md: 6,
    lg: 8,
  },
  spacing: {
    xs: 8,
    sm: 12,
    md: 16,
    lg: 24,
    xl: 32,
  },
  controlHeights: {
    sm: 24,
    md: 32,
    lg: 40,
  },
  layout: {
    sidebarWidth: 260,
    headerHeight: 56,
    projectSpaceMaxWidth: 1400,
    settingsMaxWidth: 1200,
  },
  semantic: {
    link: "#0f172a",
    infoBg: "#f1f5f9",
    successBg: "#f0fdf4",
    errorBg: "#fef2f2",
    warningBg: "#fffbeb",
    textLightSolid: "#ffffff",
  },
} as const;

