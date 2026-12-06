export type WebsiteDesignStyle = "3d_luxury" | "clean_editorial";

export type RefinedSceneType =
  | "silk_wave"
  | "orbital_rings"
  | "glass_facets"
  | "blueprint_grid"
  | "liquid_pearl"
  | "constellation_mesh";

export type LayoutArchetypeId =
  | "editorial_split"
  | "bento_studio"
  | "centered_luxury"
  | "swiss_editorial"
  | "contrast_band"
  | "kinetic_modern";

export interface ThemePalette {
  bg: string;
  bgElevated: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  glow: string;
}

export interface PaletteVariant {
  name: string;
  defaultTheme: "light" | "dark";
  dark: ThemePalette;
  light: ThemePalette;
  threeColors: {
    primary: number;
    secondary: number;
    wireframe: number;
    particles: number;
  };
}

export interface FontPairing {
  name: string;
  googleFontsHref: string;
  displayFont: string;
  bodyFont: string;
}

export interface LayoutArchetype {
  id: LayoutArchetypeId;
  name: string;
  heroInstructions: string;
  sectionRhythmInstructions: string;
}

export interface NicheDesignProfile {
  nicheId:
    | "construction"
    | "medical"
    | "craft"
    | "hospitality"
    | "realestate"
    | "automotive"
    | "tech"
    | "universal";
  fingerprintLabel: string;
  defaultTheme: "light" | "dark";
  sceneType: RefinedSceneType;
  layout: LayoutArchetype;
  fonts: FontPairing;
  paletteName: string;
  dark: ThemePalette;
  light: ThemePalette;
  threeColors: {
    primary: number;
    secondary: number;
    wireframe: number;
    particles: number;
  };
  headlineAngle: string;
  storyChapters: [string, string, string];
  interactiveWidgetTitle: string;
  interactiveWidgetSpec: string;
  brandTonePrompt: string;
}

/** Deterministic FNV-1a 32-bit hash so every business gets a distinct, repeatable design fingerprint */
function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const FONT_PAIRINGS: FontPairing[] = [
  {
    name: "Fraunces + Plus Jakarta Sans",
    googleFontsHref:
      "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,600;0,9..144,700;1,9..144,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
    displayFont: "'Fraunces', Georgia, serif",
    bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
  },
  {
    name: "Space Grotesk + Inter",
    googleFontsHref:
      "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap",
    displayFont: "'Space Grotesk', system-ui, sans-serif",
    bodyFont: "'Inter', system-ui, sans-serif",
  },
  {
    name: "Cormorant Garamond + DM Sans",
    googleFontsHref:
      "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600&family=DM+Sans:wght@400;500;600;700&display=swap",
    displayFont: "'Cormorant Garamond', Georgia, serif",
    bodyFont: "'DM Sans', system-ui, sans-serif",
  },
  {
    name: "Syne + Plus Jakarta Sans",
    googleFontsHref:
      "https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
    displayFont: "'Syne', system-ui, sans-serif",
    bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
  },
  {
    name: "Playfair Display + Inter",
    googleFontsHref:
      "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Inter:wght@400;500;600;700&display=swap",
    displayFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Inter', system-ui, sans-serif",
  },
  {
    name: "Outfit + DM Sans",
    googleFontsHref:
      "https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800&family=DM+Sans:wght@400;500;600;700&display=swap",
    displayFont: "'Outfit', system-ui, sans-serif",
    bodyFont: "'DM Sans', system-ui, sans-serif",
  },
];

const LAYOUT_ARCHETYPES: LayoutArchetype[] = [
  {
    id: "editorial_split",
    name: "Asymmetric Editorial Split",
    heroInstructions:
      "Use a crisp 12-column asymmetric split hero: left 7 cols feature an oversized editorial headline, concise value pitch, and dual CTA buttons; right 5 cols feature a REAL business showcase panel (e.g., 'Featured Client Turnaround & Quality Card' with real service checklist, studio/service hours, and 1-click quick callback preview — strictly business content, NEVER a tech/WebGL status box).",
    sectionRhythmInstructions:
      "Alternate airy editorial typography sections with sleek 2-column feature spotlights, followed by a 4-card service showcase and clean split contact section.",
  },
  {
    id: "bento_studio",
    name: "Modern Motion Bento Grid",
    heroInstructions:
      "Inspired by modern SaaS product design: compact crisp hero header on top-left paired directly with a 3-tile interlocking Bento preview grid on the right (showing real local trust rating or response promise, a sleek inline SVG visual turnaround/quality chart, and live availability badge — all real business metrics!).",
    sectionRhythmInstructions:
      "Use a tight architectural Bento grid layout for services (1 wide featured card spanning 2 cols + 3 crisp vertical cards), an interactive 3-tab process switcher, and a sleek card-framed calculator.",
  },
  {
    id: "centered_luxury",
    name: "Monumental Centered Storytelling",
    heroInstructions:
      "Apple-inspired centered hero layout: refined uppercase eyebrow pill, dramatic centered 2-line display headline (5xl-7xl), concise centered subheadline (max-w-2xl), centered primary + secondary CTA buttons, and a sleek 3-column floating glass highlight bar cleanly docked below the CTAs.",
    sectionRhythmInstructions:
      "Use centered storytelling section headers with generous breathing room, a 3-chapter horizontal scroll/tab showcase, and clean symmetrical 2x2 service cards.",
  },
  {
    id: "swiss_editorial",
    name: "Swiss Minimalist Agency",
    heroInstructions:
      "High-fashion Swiss editorial hero: fine hairline horizontal rules, bold oversized left-aligned typography spanning full container width, paired with a bottom split strip (left: concise studio mission statement; right: direct Call + Estimate CTAs and local address).",
    sectionRhythmInstructions:
      "Present services as an upscale numbered editorial list/grid (01, 02, 03, 04) with crisp hairline borders, generous whitespace, and hover highlight transitions instead of boxy generic cards.",
  },
  {
    id: "contrast_band",
    name: "Light-to-Dark Editorial Contrast",
    heroInstructions:
      "Crisp editorial opening hero with generous breathing space and left-aligned authority headline, leading smoothly into a dramatic full-bleed high-contrast showcase band mid-page (dark slate/obsidian accent band with luminous highlights) for the signature craftsmanship/process story, then returning to the main surface.",
    sectionRhythmInstructions:
      "Create dramatic visual pacing by alternating clean open sections with one bold full-width contrast showcase band for the interactive tabs & craft story.",
  },
  {
    id: "kinetic_modern",
    name: "Interactive Above-The-Fold Studio",
    heroInstructions:
      "Modern high-conversion split hero: left column features bold display headline, city trust badge, and direct CTA; right column embeds a compact, genuinely interactive 'Quick Service Explorer' card (using data-lf-tab-group with 3 clickable core services showing real deliverables & typical turnaround right above the fold!).",
    sectionRhythmInstructions:
      "Keep sections razor-sharp and conversion-oriented: compact metric strip, visual before/after value comparison cards, interactive estimator, and clean split booking form.",
  },
];

const PALETTE_LIBRARY: Record<NicheDesignProfile["nicheId"], PaletteVariant[]> = {
  craft: [
    {
      name: "Atelier Ivory & Forest Emerald",
      defaultTheme: "light",
      light: {
        bg: "#f8f6f1",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.86)",
        border: "rgba(20, 34, 28, 0.11)",
        text: "#121f1a",
        muted: "#4d5e57",
        accent: "#0f766e",
        accent2: "#b45309",
        glow: "rgba(15, 118, 110, 0.16)",
      },
      dark: {
        bg: "#09110e",
        bgElevated: "#111e19",
        surface: "rgba(18, 32, 27, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f3faf7",
        muted: "#95aba2",
        accent: "#14b8a6",
        accent2: "#f59e0b",
        glow: "rgba(20, 184, 166, 0.22)",
      },
      threeColors: { primary: 0x0f766e, secondary: 0xd97706, wireframe: 0x2dd4bf, particles: 0x99f6e4 },
    },
    {
      name: "Midnight Navy & Champagne Thread",
      defaultTheme: "dark",
      dark: {
        bg: "#080d18",
        bgElevated: "#10182b",
        surface: "rgba(17, 25, 45, 0.76)",
        border: "rgba(212, 175, 55, 0.18)",
        text: "#f8fafc",
        muted: "#94a3b8",
        accent: "#d4af37",
        accent2: "#38bdf8",
        glow: "rgba(212, 175, 55, 0.20)",
      },
      light: {
        bg: "#f7f8fb",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.88)",
        border: "rgba(15, 23, 42, 0.10)",
        text: "#0f172a",
        muted: "#475569",
        accent: "#b48a1e",
        accent2: "#1d4ed8",
        glow: "rgba(180, 138, 30, 0.14)",
      },
      threeColors: { primary: 0xd4af37, secondary: 0x60a5fa, wireframe: 0xfde68a, particles: 0xe2e8f0 },
    },
    {
      name: "Gallery White & Royal Cobalt",
      defaultTheme: "light",
      light: {
        bg: "#f9fafb",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(15, 23, 42, 0.09)",
        text: "#0f172a",
        muted: "#475569",
        accent: "#2563eb",
        accent2: "#0891b2",
        glow: "rgba(37, 99, 235, 0.15)",
      },
      dark: {
        bg: "#070b14",
        bgElevated: "#0f1626",
        surface: "rgba(16, 23, 39, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f8fafc",
        muted: "#94a3b8",
        accent: "#3b82f6",
        accent2: "#22d3ee",
        glow: "rgba(59, 130, 246, 0.22)",
      },
      threeColors: { primary: 0x2563eb, secondary: 0x06b6d4, wireframe: 0x60a5fa, particles: 0xbae6fd },
    },
    {
      name: "Warm Linen & Burgundy Heritage",
      defaultTheme: "light",
      light: {
        bg: "#faf5f0",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.88)",
        border: "rgba(68, 28, 34, 0.11)",
        text: "#221216",
        muted: "#6b4f56",
        accent: "#9f1239",
        accent2: "#c2410c",
        glow: "rgba(159, 18, 57, 0.14)",
      },
      dark: {
        bg: "#120a0d",
        bgElevated: "#1e1116",
        surface: "rgba(31, 18, 23, 0.78)",
        border: "rgba(255, 228, 230, 0.11)",
        text: "#fff1f2",
        muted: "#b89ca3",
        accent: "#f43f5e",
        accent2: "#fb923c",
        glow: "rgba(244, 63, 94, 0.20)",
      },
      threeColors: { primary: 0xe11d48, secondary: 0xf97316, wireframe: 0xfda4af, particles: 0xfecdd3 },
    },
    {
      name: "Obsidian Studio & Brushed Copper",
      defaultTheme: "dark",
      dark: {
        bg: "#0b0b0e",
        bgElevated: "#141419",
        surface: "rgba(22, 22, 28, 0.78)",
        border: "rgba(255, 255, 255, 0.09)",
        text: "#fafafa",
        muted: "#a1a1aa",
        accent: "#ea580c",
        accent2: "#eab308",
        glow: "rgba(234, 88, 12, 0.20)",
      },
      light: {
        bg: "#fafaf9",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(24, 24, 27, 0.10)",
        text: "#18181b",
        muted: "#52525b",
        accent: "#c2410c",
        accent2: "#ca8a04",
        glow: "rgba(194, 65, 12, 0.14)",
      },
      threeColors: { primary: 0xea580c, secondary: 0xeab308, wireframe: 0xfdba74, particles: 0xfef08a },
    },
  ],
  construction: [
    {
      name: "Architectural Stone & Amber Steel",
      defaultTheme: "light",
      light: {
        bg: "#f6f5f1",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(15, 23, 42, 0.10)",
        text: "#111827",
        muted: "#4b5563",
        accent: "#d97706",
        accent2: "#0f766e",
        glow: "rgba(217, 119, 6, 0.15)",
      },
      dark: {
        bg: "#090c11",
        bgElevated: "#121721",
        surface: "rgba(19, 24, 34, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f8fafc",
        muted: "#94a3b8",
        accent: "#f59e0b",
        accent2: "#14b8a6",
        glow: "rgba(245, 158, 11, 0.20)",
      },
      threeColors: { primary: 0xd97706, secondary: 0x0d9488, wireframe: 0xfbbf24, particles: 0xfde68a },
    },
    {
      name: "Obsidian Blueprint & Slate Blue",
      defaultTheme: "dark",
      dark: {
        bg: "#080b12",
        bgElevated: "#111726",
        surface: "rgba(18, 24, 38, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f8fafc",
        muted: "#94a3b8",
        accent: "#38bdf8",
        accent2: "#f59e0b",
        glow: "rgba(56, 189, 248, 0.20)",
      },
      light: {
        bg: "#f8fafc",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(15, 23, 42, 0.10)",
        text: "#0f172a",
        muted: "#475569",
        accent: "#0284c7",
        accent2: "#d97706",
        glow: "rgba(2, 132, 199, 0.14)",
      },
      threeColors: { primary: 0x38bdf8, secondary: 0xf59e0b, wireframe: 0x7dd3fc, particles: 0xe0f2fe },
    },
    {
      name: "Timber Charcoal & Copper",
      defaultTheme: "dark",
      dark: {
        bg: "#0c0a09",
        bgElevated: "#181411",
        surface: "rgba(26, 22, 19, 0.80)",
        border: "rgba(255, 255, 255, 0.09)",
        text: "#fafaf9",
        muted: "#a8a29e",
        accent: "#ea580c",
        accent2: "#f59e0b",
        glow: "rgba(234, 88, 12, 0.20)",
      },
      light: {
        bg: "#faf8f5",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(41, 37, 36, 0.10)",
        text: "#1c1917",
        muted: "#57534e",
        accent: "#c2410c",
        accent2: "#b45309",
        glow: "rgba(194, 65, 12, 0.14)",
      },
      threeColors: { primary: 0xea580c, secondary: 0xd97706, wireframe: 0xfdba74, particles: 0xfed7aa },
    },
    {
      name: "Clean Concrete & Deep Forest",
      defaultTheme: "light",
      light: {
        bg: "#f5f7f6",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(17, 24, 39, 0.10)",
        text: "#111827",
        muted: "#4b5563",
        accent: "#047857",
        accent2: "#0369a1",
        glow: "rgba(4, 120, 87, 0.14)",
      },
      dark: {
        bg: "#07100c",
        bgElevated: "#0e1d17",
        surface: "rgba(15, 30, 24, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#ecfdf5",
        muted: "#9ca3af",
        accent: "#10b981",
        accent2: "#38bdf8",
        glow: "rgba(16, 185, 129, 0.20)",
      },
      threeColors: { primary: 0x059669, secondary: 0x0284c7, wireframe: 0x34d399, particles: 0xa7f3d0 },
    },
  ],
  medical: [
    {
      name: "Porcelain Pearl & Clinical Teal",
      defaultTheme: "light",
      light: {
        bg: "#f5fbfb",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(15, 118, 110, 0.12)",
        text: "#0f172a",
        muted: "#475569",
        accent: "#0d9488",
        accent2: "#0284c7",
        glow: "rgba(13, 148, 136, 0.15)",
      },
      dark: {
        bg: "#061014",
        bgElevated: "#0c1c23",
        surface: "rgba(13, 29, 36, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f0fdfa",
        muted: "#94a3b8",
        accent: "#14b8a6",
        accent2: "#38bdf8",
        glow: "rgba(20, 184, 166, 0.22)",
      },
      threeColors: { primary: 0x14b8a6, secondary: 0x38bdf8, wireframe: 0x99f6e4, particles: 0xe0f2fe },
    },
    {
      name: "Spa Alabaster & Warm Champagne",
      defaultTheme: "light",
      light: {
        bg: "#faf8f5",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(87, 68, 52, 0.11)",
        text: "#1f1b18",
        muted: "#635952",
        accent: "#a16207",
        accent2: "#0f766e",
        glow: "rgba(161, 98, 7, 0.14)",
      },
      dark: {
        bg: "#0e0c0a",
        bgElevated: "#191613",
        surface: "rgba(27, 23, 20, 0.80)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#faf8f5",
        muted: "#a8a29e",
        accent: "#eab308",
        accent2: "#2dd4bf",
        glow: "rgba(234, 179, 8, 0.18)",
      },
      threeColors: { primary: 0xca8a04, secondary: 0x2dd4bf, wireframe: 0xfef08a, particles: 0xfef9c3 },
    },
    {
      name: "Deep Ocean Calm & Ice Cyan",
      defaultTheme: "dark",
      dark: {
        bg: "#050d16",
        bgElevated: "#0b1929",
        surface: "rgba(12, 27, 44, 0.78)",
        border: "rgba(56, 189, 248, 0.15)",
        text: "#f0f9ff",
        muted: "#94a3b8",
        accent: "#38bdf8",
        accent2: "#34d399",
        glow: "rgba(56, 189, 248, 0.22)",
      },
      light: {
        bg: "#f4f9fd",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(14, 116, 144, 0.12)",
        text: "#0c1b2a",
        muted: "#475569",
        accent: "#0284c7",
        accent2: "#059669",
        glow: "rgba(2, 132, 199, 0.14)",
      },
      threeColors: { primary: 0x38bdf8, secondary: 0x34d399, wireframe: 0xbae6fd, particles: 0xd1fae5 },
    },
    {
      name: "Botanical Ivory & Sage",
      defaultTheme: "light",
      light: {
        bg: "#f5f8f5",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(22, 62, 46, 0.11)",
        text: "#12211a",
        muted: "#4c6257",
        accent: "#15803d",
        accent2: "#0f766e",
        glow: "rgba(21, 128, 61, 0.14)",
      },
      dark: {
        bg: "#08120c",
        bgElevated: "#102117",
        surface: "rgba(17, 35, 25, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f0fdf4",
        muted: "#94a3b8",
        accent: "#22c55e",
        accent2: "#2dd4bf",
        glow: "rgba(34, 197, 94, 0.20)",
      },
      threeColors: { primary: 0x16a34a, secondary: 0x14b8a6, wireframe: 0x86efac, particles: 0xdcfce7 },
    },
  ],
  hospitality: [
    {
      name: "Warm Cream & Espresso Caramel",
      defaultTheme: "light",
      light: {
        bg: "#fdf8f2",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.88)",
        border: "rgba(67, 38, 22, 0.11)",
        text: "#241610",
        muted: "#6b5447",
        accent: "#c2410c",
        accent2: "#d97706",
        glow: "rgba(194, 65, 12, 0.15)",
      },
      dark: {
        bg: "#100a08",
        bgElevated: "#1c120e",
        surface: "rgba(30, 20, 15, 0.80)",
        border: "rgba(255, 232, 204, 0.12)",
        text: "#fef7ee",
        muted: "#b8a69a",
        accent: "#f59e0b",
        accent2: "#ea580c",
        glow: "rgba(245, 158, 11, 0.22)",
      },
      threeColors: { primary: 0xd97706, secondary: 0xea580c, wireframe: 0xfde68a, particles: 0xfed7aa },
    },
    {
      name: "Bistro Noir & Saffron Gold",
      defaultTheme: "dark",
      dark: {
        bg: "#0e0a09",
        bgElevated: "#191311",
        surface: "rgba(27, 21, 18, 0.80)",
        border: "rgba(245, 158, 11, 0.16)",
        text: "#fffbeb",
        muted: "#a8a29e",
        accent: "#f59e0b",
        accent2: "#f43f5e",
        glow: "rgba(245, 158, 11, 0.22)",
      },
      light: {
        bg: "#fcf9f5",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(28, 25, 23, 0.10)",
        text: "#1c1917",
        muted: "#57534e",
        accent: "#b45309",
        accent2: "#be123c",
        glow: "rgba(180, 83, 9, 0.14)",
      },
      threeColors: { primary: 0xf59e0b, secondary: 0xf43f5e, wireframe: 0xfef08a, particles: 0xfecdd3 },
    },
    {
      name: "Olive Grove & Terracotta",
      defaultTheme: "light",
      light: {
        bg: "#f7f6f0",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.88)",
        border: "rgba(42, 54, 36, 0.11)",
        text: "#1c2418",
        muted: "#576152",
        accent: "#4d7c0f",
        accent2: "#c2410c",
        glow: "rgba(77, 124, 15, 0.14)",
      },
      dark: {
        bg: "#0b0f0a",
        bgElevated: "#141c12",
        surface: "rgba(22, 30, 20, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f7fee7",
        muted: "#9ca3af",
        accent: "#84cc16",
        accent2: "#fb923c",
        glow: "rgba(132, 204, 22, 0.18)",
      },
      threeColors: { primary: 0x65a30d, secondary: 0xea580c, wireframe: 0xbef264, particles: 0xfed7aa },
    },
  ],
  realestate: [
    {
      name: "Alabaster Estate & Navy Gold",
      defaultTheme: "light",
      light: {
        bg: "#f8fafc",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(15, 23, 42, 0.10)",
        text: "#0b1324",
        muted: "#475569",
        accent: "#1e3a8a",
        accent2: "#b48a1e",
        glow: "rgba(30, 58, 138, 0.14)",
      },
      dark: {
        bg: "#070b14",
        bgElevated: "#0f172a",
        surface: "rgba(15, 23, 42, 0.78)",
        border: "rgba(212, 175, 55, 0.18)",
        text: "#f8fafc",
        muted: "#94a3b8",
        accent: "#d4af37",
        accent2: "#60a5fa",
        glow: "rgba(212, 175, 55, 0.20)",
      },
      threeColors: { primary: 0xd4af37, secondary: 0x3b82f6, wireframe: 0xfef08a, particles: 0xbfdbfe },
    },
    {
      name: "Midnight Executive & Champagne",
      defaultTheme: "dark",
      dark: {
        bg: "#080c14",
        bgElevated: "#111827",
        surface: "rgba(17, 24, 39, 0.78)",
        border: "rgba(212, 175, 55, 0.18)",
        text: "#f8fafc",
        muted: "#94a3b8",
        accent: "#d4af37",
        accent2: "#38bdf8",
        glow: "rgba(212, 175, 55, 0.20)",
      },
      light: {
        bg: "#f8f7f4",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(15, 23, 42, 0.10)",
        text: "#0f172a",
        muted: "#475569",
        accent: "#a16207",
        accent2: "#1d4ed8",
        glow: "rgba(161, 98, 7, 0.14)",
      },
      threeColors: { primary: 0xd4af37, secondary: 0x38bdf8, wireframe: 0xfde68a, particles: 0xe2e8f0 },
    },
    {
      name: "Marble Slate & Emerald",
      defaultTheme: "light",
      light: {
        bg: "#f6f8f7",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(15, 23, 42, 0.10)",
        text: "#0f172a",
        muted: "#475569",
        accent: "#065f46",
        accent2: "#0284c7",
        glow: "rgba(6, 95, 70, 0.14)",
      },
      dark: {
        bg: "#06100d",
        bgElevated: "#0d1f1a",
        surface: "rgba(14, 31, 26, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#ecfdf5",
        muted: "#94a3b8",
        accent: "#10b981",
        accent2: "#38bdf8",
        glow: "rgba(16, 185, 129, 0.20)",
      },
      threeColors: { primary: 0x059669, secondary: 0x0ea5e9, wireframe: 0x6ee7b7, particles: 0xd1fae5 },
    },
  ],
  automotive: [
    {
      name: "Carbon Matte & Racing Crimson",
      defaultTheme: "dark",
      dark: {
        bg: "#08090d",
        bgElevated: "#12151e",
        surface: "rgba(19, 22, 31, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f8fafc",
        muted: "#9ca3af",
        accent: "#ef4444",
        accent2: "#06b6d4",
        glow: "rgba(239, 68, 68, 0.22)",
      },
      light: {
        bg: "#f4f6f9",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(17, 24, 39, 0.10)",
        text: "#111318",
        muted: "#4b5563",
        accent: "#dc2626",
        accent2: "#0891b2",
        glow: "rgba(220, 38, 38, 0.14)",
      },
      threeColors: { primary: 0xef4444, secondary: 0x06b6d4, wireframe: 0x94a3b8, particles: 0x67e8f9 },
    },
    {
      name: "Showroom Silver & Electric Cobalt",
      defaultTheme: "light",
      light: {
        bg: "#f5f7fa",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(15, 23, 42, 0.10)",
        text: "#0f172a",
        muted: "#475569",
        accent: "#1d4ed8",
        accent2: "#0891b2",
        glow: "rgba(29, 78, 216, 0.15)",
      },
      dark: {
        bg: "#070b13",
        bgElevated: "#101726",
        surface: "rgba(17, 24, 39, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f8fafc",
        muted: "#94a3b8",
        accent: "#3b82f6",
        accent2: "#22d3ee",
        glow: "rgba(59, 130, 246, 0.22)",
      },
      threeColors: { primary: 0x2563eb, secondary: 0x06b6d4, wireframe: 0x93c5fd, particles: 0xbae6fd },
    },
    {
      name: "Titanium Dark & Amber Precision",
      defaultTheme: "dark",
      dark: {
        bg: "#0a0b0e",
        bgElevated: "#15171d",
        surface: "rgba(22, 25, 32, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f9fafb",
        muted: "#9ca3af",
        accent: "#f59e0b",
        accent2: "#38bdf8",
        glow: "rgba(245, 158, 11, 0.20)",
      },
      light: {
        bg: "#f7f7f5",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(24, 24, 27, 0.10)",
        text: "#18181b",
        muted: "#52525b",
        accent: "#d97706",
        accent2: "#0284c7",
        glow: "rgba(217, 119, 6, 0.14)",
      },
      threeColors: { primary: 0xf59e0b, secondary: 0x38bdf8, wireframe: 0xfde68a, particles: 0xe0f2fe },
    },
  ],
  tech: [
    {
      name: "Cloud White & Electric Indigo",
      defaultTheme: "light",
      light: {
        bg: "#f8fafc",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(15, 23, 42, 0.09)",
        text: "#0f172a",
        muted: "#475569",
        accent: "#4f46e5",
        accent2: "#059669",
        glow: "rgba(79, 70, 229, 0.15)",
      },
      dark: {
        bg: "#070812",
        bgElevated: "#101224",
        surface: "rgba(18, 20, 40, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f8fafc",
        muted: "#94a3b8",
        accent: "#6366f1",
        accent2: "#10b981",
        glow: "rgba(99, 102, 241, 0.22)",
      },
      threeColors: { primary: 0x6366f1, secondary: 0x10b981, wireframe: 0x818cf8, particles: 0x34d399 },
    },
    {
      name: "Obsidian Telemetry & Mint",
      defaultTheme: "dark",
      dark: {
        bg: "#070b0e",
        bgElevated: "#0f171d",
        surface: "rgba(16, 25, 32, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f8fafc",
        muted: "#94a3b8",
        accent: "#10b981",
        accent2: "#06b6d4",
        glow: "rgba(16, 185, 129, 0.22)",
      },
      light: {
        bg: "#f6faf9",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(15, 23, 42, 0.09)",
        text: "#0f172a",
        muted: "#475569",
        accent: "#059669",
        accent2: "#0891b2",
        glow: "rgba(5, 150, 105, 0.14)",
      },
      threeColors: { primary: 0x10b981, secondary: 0x06b6d4, wireframe: 0x6ee7b7, particles: 0xa5f3fc },
    },
    {
      name: "Minimal Slate & Cyan",
      defaultTheme: "dark",
      dark: {
        bg: "#080b12",
        bgElevated: "#111726",
        surface: "rgba(17, 23, 38, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f8fafc",
        muted: "#94a3b8",
        accent: "#0ea5e9",
        accent2: "#6366f1",
        glow: "rgba(14, 165, 233, 0.22)",
      },
      light: {
        bg: "#f8fafc",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(15, 23, 42, 0.09)",
        text: "#0f172a",
        muted: "#475569",
        accent: "#0284c7",
        accent2: "#4f46e5",
        glow: "rgba(2, 132, 199, 0.14)",
      },
      threeColors: { primary: 0x0ea5e9, secondary: 0x6366f1, wireframe: 0x7dd3fc, particles: 0xc7d2fe },
    },
  ],
  universal: [
    {
      name: "Editorial Porcelain & Emerald",
      defaultTheme: "light",
      light: {
        bg: "#f8faf9",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(15, 23, 42, 0.10)",
        text: "#0f172a",
        muted: "#475569",
        accent: "#059669",
        accent2: "#0284c7",
        glow: "rgba(5, 150, 105, 0.14)",
      },
      dark: {
        bg: "#080d0c",
        bgElevated: "#101a18",
        surface: "rgba(17, 28, 26, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f8fafc",
        muted: "#94a3b8",
        accent: "#10b981",
        accent2: "#38bdf8",
        glow: "rgba(16, 185, 129, 0.20)",
      },
      threeColors: { primary: 0x10b981, secondary: 0x38bdf8, wireframe: 0x6ee7b7, particles: 0xbae6fd },
    },
    {
      name: "Midnight Slate & Warm Gold",
      defaultTheme: "dark",
      dark: {
        bg: "#090b11",
        bgElevated: "#121622",
        surface: "rgba(19, 23, 35, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f8fafc",
        muted: "#94a3b8",
        accent: "#f59e0b",
        accent2: "#10b981",
        glow: "rgba(245, 158, 11, 0.20)",
      },
      light: {
        bg: "#f9f8f5",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(15, 23, 42, 0.10)",
        text: "#0f172a",
        muted: "#475569",
        accent: "#d97706",
        accent2: "#059669",
        glow: "rgba(217, 119, 6, 0.14)",
      },
      threeColors: { primary: 0xf59e0b, secondary: 0x10b981, wireframe: 0xfde68a, particles: 0xa7f3d0 },
    },
    {
      name: "Gallery Sand & Deep Indigo",
      defaultTheme: "light",
      light: {
        bg: "#f9f8f4",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.90)",
        border: "rgba(30, 27, 75, 0.10)",
        text: "#111322",
        muted: "#4f5268",
        accent: "#4338ca",
        accent2: "#0d9488",
        glow: "rgba(67, 56, 202, 0.14)",
      },
      dark: {
        bg: "#090a14",
        bgElevated: "#121426",
        surface: "rgba(19, 22, 41, 0.78)",
        border: "rgba(255, 255, 255, 0.10)",
        text: "#f8fafc",
        muted: "#94a3b8",
        accent: "#818cf8",
        accent2: "#2dd4bf",
        glow: "rgba(129, 140, 248, 0.20)",
      },
      threeColors: { primary: 0x6366f1, secondary: 0x14b8a6, wireframe: 0xa5b4fc, particles: 0x99f6e4 },
    },
  ],
};

interface NicheCopyBlueprint {
  preferredScenes: RefinedSceneType[];
  headlineAngles: string[];
  storyChapters: [string, string, string];
  interactiveWidgetTitle: string;
  interactiveWidgetSpec: string;
  brandTonePrompt: string;
}

const NICHE_BLUEPRINTS: Record<NicheDesignProfile["nicheId"], NicheCopyBlueprint> = {
  construction: {
    preferredScenes: ["blueprint_grid", "glass_facets", "orbital_rings"],
    headlineAngles: [
      "Lead with durability, transparent written estimates, and zero-surprise project timelines.",
      "Lead with local craftsmanship pride, licensed & insured peace of mind, and rapid scheduling.",
      "Lead with architectural transformation, long-term property value, and direct owner accountability.",
    ],
    storyChapters: [
      "01 / SITE INSPECTION",
      "02 / PRECISION EXECUTION",
      "03 / LONG-TERM WARRANTY",
    ],
    interactiveWidgetTitle: "Instant Project Scope & Estimate Calculator",
    interactiveWidgetSpec:
      "Build a live interactive JavaScript Project Scope Estimator tailored to this trade (3 clickable project types, property size/scope slider, standard vs priority timeline toggle) that updates a clean estimated price range inside #lf-estimate-summary and wires a button with data-lf-apply-estimate to pre-fill #contact textarea.",
    brandTonePrompt:
      "Authoritative, dependable local craftsman aesthetic — clean structural hierarchy, zero hype, transparent pricing clarity, and prominent click-to-call & estimate CTAs.",
  },
  medical: {
    preferredScenes: ["liquid_pearl", "silk_wave", "orbital_rings"],
    headlineAngles: [
      "Lead with calm, comfort-first clinical precision and same-week patient scheduling.",
      "Lead with modern diagnostics, gentle personalized care, and transparent treatment plans.",
      "Lead with lasting confidence, trusted local doctors/specialists, and stress-free visits.",
    ],
    storyChapters: [
      "01 / DIGITAL ASSESSMENT",
      "02 / GENTLE CARE",
      "03 / EFFORTLESS VISITS",
    ],
    interactiveWidgetTitle: "Interactive Visit & Care Plan Planner",
    interactiveWidgetSpec:
      "Build a clean interactive JavaScript Visit & Care Planner (clickable treatment goals, new vs returning patient selector, preferred visit window) that displays a clear visit summary inside #lf-estimate-summary and wires a button with data-lf-apply-estimate to pre-fill the appointment request textarea in #contact.",
    brandTonePrompt:
      "Calm, reassuring, boutique clinical elegance — generous breathing space, serene typography, verified patient trust, and frictionless booking.",
  },
  craft: {
    preferredScenes: ["silk_wave", "orbital_rings", "glass_facets"],
    headlineAngles: [
      "Lead with tactile craftsmanship, vibrant lasting detail, and fast local studio turnaround.",
      "Lead with brand-elevating custom merchandise/apparel for local teams, businesses, and events.",
      "Lead with small-batch flexibility paired with commercial-grade consistency and in-house quality control.",
      "Lead with bespoke customization, zero-headache artwork proofing, and dependable delivery dates.",
    ],
    storyChapters: [
      "01 / PREMIUM BLANKS & THREADS",
      "02 / IN-HOUSE STUDIO PROOFING",
      "03 / ON-TIME LOCAL DELIVERY",
    ],
    interactiveWidgetTitle: "Live Custom Order & Volume Estimator",
    interactiveWidgetSpec:
      "Build a working interactive JavaScript Custom Order Estimator (clickable item/service options specific to this business, quantity slider 12–250 with realistic volume tiers, standard vs rush turnaround toggle) that updates a crisp unit & total range inside #lf-estimate-summary and includes a button with data-lf-apply-estimate that copies the full selection into #contact textarea.",
    brandTonePrompt:
      "Tactile boutique design-studio elegance — refined editorial spacing, real attention to garment/craft detail, crisp typography, and zero cheesy neon clutter.",
  },
  hospitality: {
    preferredScenes: ["silk_wave", "liquid_pearl", "orbital_rings"],
    headlineAngles: [
      "Lead with fresh daily craft, unforgettable atmosphere, and effortless table/catering booking.",
      "Lead with signature local favorites, handcrafted quality, and warm neighborhood hospitality.",
      "Lead with elevated sensory experience, curated menus/services, and easy group reservations.",
    ],
    storyChapters: [
      "01 / FRESH DAILY CRAFT",
      "02 / CURATED EXPERIENCE",
      "03 / EFFORTLESS RESERVATIONS",
    ],
    interactiveWidgetTitle: "Interactive Booking & Package Estimator",
    interactiveWidgetSpec:
      "Build a working interactive JavaScript Booking/Catering Configurator (clickable package/menu tiers, guest/order slider, timing preference) updating #lf-estimate-summary live with a data-lf-apply-estimate button that pre-fills the #contact textarea.",
    brandTonePrompt:
      "Warm, sensory editorial storytelling — refined culinary/hospitality typography, appetizing clarity, and prominent Reserve/Order actions.",
  },
  realestate: {
    preferredScenes: ["glass_facets", "blueprint_grid", "orbital_rings"],
    headlineAngles: [
      "Lead with local market mastery, private-client discretion, and decisive representation.",
      "Lead with strategic advisory clarity, proven client advocacy, and transparent next steps.",
      "Lead with tailored guidance, deep neighborhood/industry knowledge, and responsive communication.",
    ],
    storyChapters: [
      "01 / STRATEGIC DISCOVERY",
      "02 / BESPOKE REPRESENTATION",
      "03 / DECISIVE RESULTS",
    ],
    interactiveWidgetTitle: "Interactive Advisory & Consultation Planner",
    interactiveWidgetSpec:
      "Build a clean interactive JavaScript Consultation Scope Planner (clickable service focus chips, timeline selector, scope slider) updating #lf-estimate-summary live with a data-lf-apply-estimate button that pre-fills #contact textarea.",
    brandTonePrompt:
      "Executive, discreet, architectural luxury — crisp alignment, authoritative serif/sans typography, refined contrast, and zero flashy gimmicks.",
  },
  automotive: {
    preferredScenes: ["orbital_rings", "blueprint_grid", "glass_facets"],
    headlineAngles: [
      "Lead with showroom-grade precision, certified technicians, and same-week bay booking.",
      "Lead with lasting vehicle protection, transparent service packages, and honest turnaround times.",
      "Lead with obsessive attention to finish and mechanical reliability backed by local trust.",
    ],
    storyChapters: [
      "01 / FULL INSPECTION",
      "02 / PRECISION SERVICE",
      "03 / SHOWROOM HANDOFF",
    ],
    interactiveWidgetTitle: "Vehicle Tier & Service Package Configurator",
    interactiveWidgetSpec:
      "Build a working interactive JavaScript Vehicle Package Configurator (Coupe/Sedan, SUV, Truck/Specialty chips + service tier toggles) updating #lf-estimate-summary live with a data-lf-apply-estimate button that pre-fills #contact textarea.",
    brandTonePrompt:
      "Crisp automotive showroom precision — clean contrast, telemetry-inspired spacing, transparent packages, and instant bay booking.",
  },
  tech: {
    preferredScenes: ["constellation_mesh", "blueprint_grid", "orbital_rings"],
    headlineAngles: [
      "Lead with measurable operational speed, clear ROI, and frictionless onboarding.",
      "Lead with modern engineering reliability, transparent deliverables, and dedicated partner support.",
      "Lead with scalable systems built cleanly around real business outcomes.",
    ],
    storyChapters: [
      "01 / SYSTEM AUDIT",
      "02 / RAPID IMPLEMENTATION",
      "03 / MEASURABLE SCALE",
    ],
    interactiveWidgetTitle: "Interactive Scope & ROI Preview Calculator",
    interactiveWidgetSpec:
      "Build a sleek @CODE.XR-inspired interactive Scope & ROI Calculator (clickable plan/service chips + team/volume slider + inline SVG trend chart) updating #lf-estimate-summary live with a data-lf-apply-estimate button that pre-fills #contact textarea.",
    brandTonePrompt:
      "Ultra-crisp modern product design (Linear / Raycast / @CODE.XR caliber) — clean Bento spacing, sharp data hierarchy, zero buzzword bloat.",
  },
  universal: {
    preferredScenes: ["silk_wave", "glass_facets", "orbital_rings", "constellation_mesh"],
    headlineAngles: [
      "Lead with trusted local expertise, rapid response times, and transparent pricing.",
      "Lead with modern customer experience, dependable local service, and clear next steps.",
      "Lead with tailored quality built specifically for local homes and businesses.",
    ],
    storyChapters: [
      "01 / CLEAR CONSULTATION",
      "02 / TAILORED EXECUTION",
      "03 / LASTING SATISFACTION",
    ],
    interactiveWidgetTitle: "Interactive Service & Instant Quote Estimator",
    interactiveWidgetSpec:
      "Build a clean working JavaScript Service & Quote Estimator (3 clickable service options, scope slider, timeline toggle) updating #lf-estimate-summary live with a data-lf-apply-estimate button that pre-fills #contact textarea.",
    brandTonePrompt:
      "Clean, modern boutique agency craftsmanship — generous spacing, tailored visual identity, authentic local authority, and effortless lead capture.",
  },
};

const NICHE_RULES: Array<{ id: NicheDesignProfile["nicheId"]; pattern: RegExp }> = [
  {
    id: "automotive",
    pattern:
      /\b(auto\b|automotive|detailing|car wash|car wrap|ceramic coating|ppf\b|tint|mechanic|transmission|brake|body shop|collision|dealership|motors|tire|wheel|marine|boat|yacht|aviation|motorcycle|towing|fleet|diesel|muffler|alignment)/i,
  },
  {
    id: "construction",
    pattern:
      /\b(roof|construct|remodel|contractor|hvac|heating|cooling|air conditioning|plumb|electric|solar|lumber|timber|hardwood|millwork|landscap|lawn|tree service|fenc|paving|asphalt|concrete|masonry|pool|paint|drywall|flooring|carpet|window|siding|gutter|handyman|restoration|clean|janitor|pest|exterminat|excavat|demolit|garage door|insulat|waterproof)/i,
  },
  {
    id: "medical",
    pattern:
      /\b(dent|orthodont|medspa|med spa|dermatol|clinic|aesthetic|skincare|skin care|wellness|chiropract|optometr|eye care|physical therap|veterinar|vet\b|animal hospital|health|medical|doctor|surgeon|plastic surgery|cosmetic|laser|botox|iv therapy|pharmacy|counseling|therapy|audiolog|podiatr)/i,
  },
  {
    id: "craft",
    pattern:
      /\b(embroider|screen print|apparel|t-shirt|tshirt|uniform|merch|tailor|alteration|fashion|boutique|jewel|print shop|printing|signage|sign company|graphic|photograph|videograph|florist|flower|art studio|tattoo|leather|upholster|pottery|craft|custom wear|promo|monogram)/i,
  },
  {
    id: "hospitality",
    pattern:
      /\b(baker|bakery|cafe|coffee|espresso|restaurant|cater|pizza|sushi|bistro|grill|steakhouse|taco|burger|dessert|pastry|donut|cinnamon|ice cream|gelato|bar\b|brewery|winery|food|kitchen|salon|barber|hair|nail|spa\b|massage|fitness|gym\b|pilates|yoga|crossfit|hotel|resort|venue|wedding|event)/i,
  },
  {
    id: "realestate",
    pattern:
      /\b(real estate|realtor|realty|property|mortgage|interior design|architect|law\b|lawyer|attorney|legal|litigation|notary|account|cpa\b|bookkeep|tax\b|insurance|wealth|financial|invest|advisory|title company|escrow)/i,
  },
  {
    id: "tech",
    pattern:
      /\b(software|saas|digital|agency|marketing|seo\b|web design|web dev|it service|managed it|cyber|cloud|tech|ai\b|analytics|logistics|freight|trucking|supply chain|warehouse|manufactur|cnc\b|machin|engineer|consult|b2b\b|staffing|recruit|telecom)/i,
  },
];

export function resolveNicheDesignProfile(input: {
  category?: string | null;
  businessName?: string | null;
  city?: string | null;
  businessDescription?: string | null;
}): NicheDesignProfile {
  const haystack = [input.category ?? "", input.businessName ?? "", input.businessDescription ?? ""]
    .join(" ")
    .toLowerCase();

  let nicheId: NicheDesignProfile["nicheId"] = "universal";
  for (const rule of NICHE_RULES) {
    if (rule.pattern.test(haystack)) {
      nicheId = rule.id;
      break;
    }
  }

  // Unique deterministic fingerprint per individual business so two leads in the SAME niche
  // receive completely distinct palettes, Light/Dark defaults, fonts, layouts, 3D scenes & copy angles!
  const seedKey = `${(input.businessName ?? "").trim().toLowerCase()}|${(input.city ?? "").trim().toLowerCase()}|${(input.category ?? "").trim().toLowerCase()}`;
  const h1 = hashString(seedKey);
  const h2 = hashString(`${seedKey}::layout`);
  const h3 = hashString(`${seedKey}::fonts`);
  const h4 = hashString(`${seedKey}::scene`);

  const palettes = PALETTE_LIBRARY[nicheId];
  const palette = palettes[h1 % palettes.length];
  const layout = LAYOUT_ARCHETYPES[h2 % LAYOUT_ARCHETYPES.length];
  const fonts = FONT_PAIRINGS[h3 % FONT_PAIRINGS.length];
  const blueprint = NICHE_BLUEPRINTS[nicheId];
  const sceneType = blueprint.preferredScenes[h4 % blueprint.preferredScenes.length];
  const headlineAngle = blueprint.headlineAngles[(h1 + h3) % blueprint.headlineAngles.length];

  return {
    nicheId,
    fingerprintLabel: `${palette.name} · ${layout.name}`,
    defaultTheme: palette.defaultTheme,
    sceneType,
    layout,
    fonts,
    paletteName: palette.name,
    dark: palette.dark,
    light: palette.light,
    threeColors: palette.threeColors,
    headlineAngle,
    storyChapters: blueprint.storyChapters,
    interactiveWidgetTitle: blueprint.interactiveWidgetTitle,
    interactiveWidgetSpec: blueprint.interactiveWidgetSpec,
    brandTonePrompt: blueprint.brandTonePrompt,
  };
}

/**
 * Injects the refined Per-Business Adaptive 3D & Motion Runtime:
 * - Tasteful atmospheric WebGL 3D hero backdrop (never chunky or overlapping text!)
 * - Respects per-business Light-first or Dark-first default theme + 1-click live toggle
 * - @CODE.XR 3D cursor-tilt glass cards + spotlight glow + smooth tabs + counters
 * - Snappy zero-lag scroll reveals + guaranteed Estimator -> Quote Form pre-fill bridge
 * Idempotent: skips if already injected.
 */
export function enhanceDemoHtmlWith3DEngine(params: {
  html: string;
  profile: NicheDesignProfile;
  businessName: string;
  enable3D?: boolean;
}): string {
  const { html, profile, enable3D = true } = params;
  if (!html || html.includes('id="lf-3d-motion-engine"')) {
    return html;
  }

  const headCss = `
<!-- LeadForge Adaptive Theme & Refined 3D Motion Runtime -->
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="${profile.fonts.googleFontsHref}" rel="stylesheet" />
<style id="lf-3d-motion-engine">
  :root {
    --lf-bg: ${profile.dark.bg};
    --lf-bg-elevated: ${profile.dark.bgElevated};
    --lf-surface: ${profile.dark.surface};
    --lf-border: ${profile.dark.border};
    --lf-text: ${profile.dark.text};
    --lf-muted: ${profile.dark.muted};
    --lf-accent: ${profile.dark.accent};
    --lf-accent-2: ${profile.dark.accent2};
    --lf-glow: ${profile.dark.glow};
    --lf-font-display: ${profile.fonts.displayFont};
    --lf-font-body: ${profile.fonts.bodyFont};
    color-scheme: dark;
  }
  html[data-theme="light"] {
    --lf-bg: ${profile.light.bg};
    --lf-bg-elevated: ${profile.light.bgElevated};
    --lf-surface: ${profile.light.surface};
    --lf-border: ${profile.light.border};
    --lf-text: ${profile.light.text};
    --lf-muted: ${profile.light.muted};
    --lf-accent: ${profile.light.accent};
    --lf-accent-2: ${profile.light.accent2};
    --lf-glow: ${profile.light.glow};
    color-scheme: light;
  }
  html {
    scroll-behavior: smooth;
    background-color: var(--lf-bg);
    color: var(--lf-text);
    font-family: var(--lf-font-body);
  }
  body {
    background-color: var(--lf-bg) !important;
    color: var(--lf-text) !important;
    font-family: var(--lf-font-body);
    overflow-x: hidden;
    padding-bottom: 92px;
    transition: background-color 0.35s ease, color 0.3s ease;
  }
  h1, h2, h3, .lf-font-display {
    font-family: var(--lf-font-display);
  }
  /* Subtle scroll progress hairline */
  #lf-scroll-progress {
    position: fixed;
    top: 0;
    left: 0;
    height: 2.5px;
    width: 0%;
    z-index: 999980;
    background: linear-gradient(90deg, var(--lf-accent), var(--lf-accent-2));
    pointer-events: none;
    transition: width 55ms linear;
  }
  /* Refined 3D hero host — ambient depth that NEVER fights text legibility */
  .lf-hero-3d-host {
    position: relative !important;
    overflow: hidden !important;
    isolation: isolate;
    padding-bottom: max(5rem, 84px);
  }
  #lf-3d-canvas-wrap {
    position: absolute;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    overflow: hidden;
  }
  /* Soft radial/directional scrim ensures razor-sharp headline contrast in both Light & Dark */
  #lf-3d-canvas-wrap::after {
    content: "";
    position: absolute;
    inset: 0;
    background:
      radial-gradient(56% 52% at 78% 46%, var(--lf-glow), transparent 72%),
      linear-gradient(90deg, var(--lf-bg) 0%, color-mix(in srgb, var(--lf-bg) 74%, transparent) 46%, color-mix(in srgb, var(--lf-bg) 24%, transparent) 100%);
    pointer-events: none;
  }
  #lf-3d-canvas-wrap canvas {
    width: 100% !important;
    height: 100% !important;
    display: block;
    opacity: 0;
    transition: opacity 0.85s ease;
  }
  #lf-3d-canvas-wrap.ready canvas {
    opacity: 0.72;
  }
  html[data-theme="light"] #lf-3d-canvas-wrap.ready canvas {
    opacity: 0.56;
  }
  .lf-3d-css-fallback {
    position: absolute;
    right: -6%;
    top: 50%;
    width: min(46vw, 480px);
    height: min(46vw, 480px);
    transform: translateY(-50%);
    border-radius: 9999px;
    background: radial-gradient(circle at 35% 30%, var(--lf-accent-2), var(--lf-accent) 44%, transparent 72%);
    filter: blur(48px);
    opacity: 0.24;
    animation: lfFloatOrb 11s ease-in-out infinite alternate;
  }
  @keyframes lfFloatOrb {
    0% { transform: translateY(-53%) scale(0.96); }
    100% { transform: translateY(-46%) scale(1.04); }
  }
  .lf-hero-3d-host > *:not(#lf-3d-canvas-wrap) {
    position: relative;
    z-index: 2;
  }
  /* Accent gradient text */
  .lf-gradient-text {
    background: linear-gradient(120deg, var(--lf-accent), var(--lf-accent-2));
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent !important;
  }
  /* @CODE.XR Glass Cards + Subtle 3D Mouse Tilt + Cursor Spotlight */
  .lf-glass-card, [data-tilt] {
    position: relative;
    background: var(--lf-surface);
    border: 1px solid var(--lf-border);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    transform-style: preserve-3d;
    will-change: transform;
    transition:
      transform 0.28s cubic-bezier(0.22, 1, 0.36, 1),
      border-color 0.24s ease,
      box-shadow 0.28s ease,
      background-color 0.3s ease;
    overflow: hidden;
  }
  .lf-glass-card::before, [data-tilt]::before {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0;
    background: radial-gradient(
      320px circle at var(--mx, 50%) var(--my, 50%),
      var(--lf-glow),
      transparent 66%
    );
    transition: opacity 0.24s ease;
    z-index: 0;
  }
  .lf-glass-card:hover::before, [data-tilt]:hover::before {
    opacity: 1;
  }
  .lf-glass-card:hover, [data-tilt]:hover {
    border-color: color-mix(in srgb, var(--lf-accent) 42%, var(--lf-border));
    box-shadow: 0 18px 42px -18px rgba(0, 0, 0, 0.36);
  }
  html[data-theme="light"] .lf-glass-card:hover,
  html[data-theme="light"] [data-tilt]:hover {
    box-shadow: 0 18px 40px -18px rgba(15, 23, 42, 0.14);
  }
  .lf-glass-card > *, [data-tilt] > * {
    position: relative;
    z-index: 1;
  }
  .lf-btn-primary {
    background: linear-gradient(135deg, var(--lf-accent), var(--lf-accent-2));
    color: #ffffff !important;
    box-shadow: 0 10px 26px -10px var(--lf-glow);
    transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.24s ease, filter 0.2s ease;
  }
  .lf-btn-primary:hover {
    transform: translateY(-2px);
    filter: brightness(1.06);
  }
  /* Snappy scroll reveals — pre-triggered early so fast scroll NEVER looks dim */
  html.lf-anim-ready [data-reveal] {
    opacity: 0;
    transform: translateY(18px);
    transition: opacity 0.44s cubic-bezier(0.22, 1, 0.36, 1), transform 0.48s cubic-bezier(0.22, 1, 0.36, 1);
  }
  html.lf-anim-ready [data-reveal].lf-revealed {
    opacity: 1 !important;
    transform: translateY(0) !important;
  }
  /* Floating Theme Dock (auto-hidden if navbar already has a toggle) */
  #lf-theme-dock {
    position: fixed;
    top: 82px;
    right: 16px;
    z-index: 999970;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 10px 5px 7px;
    border-radius: 9999px;
    background: var(--lf-surface);
    border: 1px solid var(--lf-border);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16);
    color: var(--lf-text);
    font-family: var(--lf-font-body);
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    transition: transform 0.2s ease, border-color 0.2s ease;
  }
  #lf-theme-dock:hover {
    transform: translateY(-1px);
    border-color: var(--lf-accent);
  }
  #lf-theme-dock .lf-dot {
    width: 22px;
    height: 22px;
    border-radius: 9999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, var(--lf-accent), var(--lf-accent-2));
    color: #fff;
    font-size: 12px;
    line-height: 1;
  }
  /* Contrast safeguards when switching between Light & Dark */
  html[data-theme="light"] nav,
  html[data-theme="light"] header {
    background-color: rgba(255, 255, 255, 0.84) !important;
    border-color: var(--lf-border) !important;
  }
  html[data-theme="light"] main .text-white:not(.lf-btn-primary):not(.lf-keep-light),
  html[data-theme="light"] nav .text-white:not(.lf-btn-primary):not(.lf-keep-light),
  html[data-theme="light"] footer .text-white:not(.lf-btn-primary):not(.lf-keep-light),
  html[data-theme="light"] section:not(.lf-contrast-dark) .text-white:not(.lf-btn-primary):not(.lf-keep-light) {
    color: var(--lf-text) !important;
  }
  html[data-theme="light"] section:not(.lf-contrast-dark) .bg-zinc-950,
  html[data-theme="light"] section:not(.lf-contrast-dark) .bg-slate-950,
  html[data-theme="light"] section:not(.lf-contrast-dark) .bg-black {
    background-color: var(--lf-bg) !important;
  }
  html[data-theme="light"] section:not(.lf-contrast-dark) .bg-zinc-900,
  html[data-theme="light"] section:not(.lf-contrast-dark) .bg-slate-900 {
    background-color: var(--lf-bg-elevated) !important;
  }
  html[data-theme="light"] section:not(.lf-contrast-dark) .text-zinc-300:not(.lf-keep-light),
  html[data-theme="light"] section:not(.lf-contrast-dark) .text-zinc-400:not(.lf-keep-light),
  html[data-theme="light"] section:not(.lf-contrast-dark) .text-slate-300:not(.lf-keep-light),
  html[data-theme="light"] section:not(.lf-contrast-dark) .text-slate-400:not(.lf-keep-light) {
    color: var(--lf-muted) !important;
  }
  html:not([data-theme="light"]) nav,
  html:not([data-theme="light"]) header {
    background-color: color-mix(in srgb, var(--lf-bg) 82%, transparent) !important;
    border-color: var(--lf-border) !important;
  }
  html:not([data-theme="light"]) section .bg-white:not(.lf-keep-bg),
  html:not([data-theme="light"]) section .bg-stone-50,
  html:not([data-theme="light"]) section .bg-slate-50,
  html:not([data-theme="light"]) section .bg-zinc-50 {
    background-color: var(--lf-bg-elevated) !important;
  }
  html:not([data-theme="light"]) main .text-slate-900,
  html:not([data-theme="light"]) main .text-zinc-900,
  html:not([data-theme="light"]) main .text-gray-900,
  html:not([data-theme="light"]) nav .text-slate-900,
  html:not([data-theme="light"]) nav .text-zinc-900 {
    color: var(--lf-text) !important;
  }
  html:not([data-theme="light"]) main .text-slate-600,
  html:not([data-theme="light"]) main .text-zinc-600,
  html:not([data-theme="light"]) main .text-gray-600 {
    color: var(--lf-muted) !important;
  }
  /* Estimate pre-fill confirmation flash */
  .lf-field-highlight {
    outline: 2px solid var(--lf-accent) !important;
    box-shadow: 0 0 0 4px var(--lf-glow) !important;
    transition: box-shadow 0.3s ease;
  }
  @media (prefers-reduced-motion: reduce) {
    html.lf-anim-ready [data-reveal] {
      opacity: 1 !important;
      transform: none !important;
      transition: none !important;
    }
    .lf-3d-css-fallback { animation: none !important; }
  }
</style>`;

  const engineConfigJson = JSON.stringify({
    sceneType: profile.sceneType,
    defaultTheme: profile.defaultTheme,
    enable3D,
    colors: profile.threeColors,
  });

  const bodyScript = `
<!-- LeadForge Interactive Motion & Refined 3D Runtime -->
<div id="lf-scroll-progress" aria-hidden="true"></div>
<button id="lf-theme-dock" type="button" aria-label="Toggle Light and Dark Theme">
  <span class="lf-dot" id="lf-theme-icon">&#9788;</span>
  <span id="lf-theme-label">Theme</span>
</button>
<script>
(function(){
  if (window.__LF_3D_BOOTED__) return;
  window.__LF_3D_BOOTED__ = true;

  var CFG = ${engineConfigJson};
  var prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;

  /* 1. Per-Business Adaptive Theme Controller (Light-First or Dark-First + 1-Click Toggle) */
  var themeListeners = [];
  function applyTheme(mode) {
    var isLight = mode === "light";
    if (isLight) root.setAttribute("data-theme", "light");
    else root.removeAttribute("data-theme");
    var icon = document.getElementById("lf-theme-icon");
    var label = document.getElementById("lf-theme-label");
    if (icon) icon.innerHTML = isLight ? "&#9790;" : "&#9788;";
    if (label) label.textContent = isLight ? "Dark" : "Light";
    for (var i = 0; i < themeListeners.length; i++) {
      try { themeListeners[i](isLight); } catch(e) {}
    }
  }
  function toggleTheme() {
    var next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    applyTheme(next);
  }
  applyTheme(CFG.defaultTheme || "dark");

  var dockBtn = document.getElementById("lf-theme-dock");
  var navToggles = document.querySelectorAll("[data-lf-theme-toggle], #lf-theme-toggle");
  if (navToggles.length > 0 && dockBtn) {
    dockBtn.style.display = "none";
  }
  if (dockBtn) dockBtn.addEventListener("click", toggleTheme);
  navToggles.forEach(function(btn){
    btn.addEventListener("click", toggleTheme);
  });

  /* 2. Scroll Progress Hairline & Smooth Parallax */
  var progressBar = document.getElementById("lf-scroll-progress");
  var parallaxEls = Array.prototype.slice.call(document.querySelectorAll("[data-parallax]"));
  var scrollYVal = window.scrollY || 0;

  function onScrollUpdate() {
    scrollYVal = window.scrollY || window.pageYOffset || 0;
    var docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var p = Math.min(1, Math.max(0, scrollYVal / docH));
    if (progressBar) progressBar.style.width = (p * 100).toFixed(2) + "%";
    if (!prefersReduced && parallaxEls.length) {
      for (var i = 0; i < parallaxEls.length; i++) {
        var el = parallaxEls[i];
        var speed = parseFloat(el.getAttribute("data-parallax") || "0.08");
        var rect = el.getBoundingClientRect();
        var centerOffset = (rect.top + rect.height * 0.5) - window.innerHeight * 0.5;
        var shift = Math.max(-36, Math.min(36, centerOffset * speed));
        el.style.transform = "translate3d(0," + shift.toFixed(1) + "px,0)";
      }
    }
  }
  window.addEventListener("scroll", onScrollUpdate, { passive: true });
  onScrollUpdate();

  /* 3. Snappy Scroll Reveals (Pre-reveals before viewport entry so fast scrolling never looks dim) */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
  if (revealEls.length && !prefersReduced && "IntersectionObserver" in window) {
    root.classList.add("lf-anim-ready");
    var revealObs = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if (entry.isIntersecting) {
          entry.target.classList.add("lf-revealed");
          revealObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.01, rootMargin: "140px 0px 140px 0px" });
    revealEls.forEach(function(el){
      var rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight + 120) {
        el.classList.add("lf-revealed");
      } else {
        revealObs.observe(el);
      }
    });
    window.addEventListener("scroll", function(){
      var cut = window.innerHeight + 100;
      for (var i = 0; i < revealEls.length; i++) {
        var el = revealEls[i];
        if (!el.classList.contains("lf-revealed") && el.getBoundingClientRect().top < cut) {
          el.classList.add("lf-revealed");
        }
      }
    }, { passive: true });
  }

  /* 4. Animated Metric Counters ([data-counter]) */
  var counterEls = Array.prototype.slice.call(document.querySelectorAll("[data-counter]"));
  function animateCounter(el) {
    if (el.__lfCounted) return;
    el.__lfCounted = true;
    var raw = String(el.getAttribute("data-counter") || el.textContent || "");
    var match = raw.match(/([^0-9.-]*)([0-9]+(?:\\.[0-9]+)?)(.*)/);
    if (!match) return;
    var prefix = match[1] || "";
    var target = parseFloat(match[2]);
    var suffix = match[3] || "";
    var decimals = (match[2].split(".")[1] || "").length;
    var start = performance.now();
    var duration = 900;
    function step(now) {
      var t = Math.min(1, (now - start) / duration);
      var ease = 1 - Math.pow(1 - t, 3);
      var val = target * ease;
      el.textContent = prefix + (decimals > 0 ? val.toFixed(decimals) : Math.round(val).toLocaleString()) + suffix;
      if (t < 1) requestAnimationFrame(step);
      else el.textContent = raw;
    }
    requestAnimationFrame(step);
  }
  if (counterEls.length && !prefersReduced && "IntersectionObserver" in window) {
    var cntObs = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          cntObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    counterEls.forEach(function(el){ cntObs.observe(el); });
  }

  /* 5. @CODE.XR Subtle 3D Mouse Tilt + Cursor Spotlight */
  if (!prefersReduced && window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
    var tiltCards = document.querySelectorAll(".lf-glass-card, [data-tilt]");
    tiltCards.forEach(function(card){
      card.addEventListener("mousemove", function(e){
        var r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var x = e.clientX - r.left;
        var y = e.clientY - r.top;
        card.style.setProperty("--mx", x.toFixed(0) + "px");
        card.style.setProperty("--my", y.toFixed(0) + "px");
        var rx = ((y / r.height) - 0.5) * -5.0;
        var ry = ((x / r.width) - 0.5) * 5.0;
        card.style.transform = "perspective(1100px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg) translateY(-3px)";
      });
      card.addEventListener("mouseleave", function(){
        card.style.transform = "";
      });
    });
  }

  /* 6. Universal Interactive Tabs ([data-lf-tab-group]) */
  document.querySelectorAll("[data-lf-tab-group]").forEach(function(group){
    var buttons = group.querySelectorAll("[data-lf-tab]");
    var panels = group.querySelectorAll("[data-lf-panel]");
    if (!buttons.length || !panels.length) return;
    function activate(key) {
      buttons.forEach(function(b){
        var active = b.getAttribute("data-lf-tab") === key;
        b.setAttribute("aria-selected", active ? "true" : "false");
        if (active) {
          b.style.background = "linear-gradient(135deg, var(--lf-accent), var(--lf-accent-2))";
          b.style.color = "#ffffff";
          b.style.borderColor = "transparent";
        } else {
          b.style.background = "";
          b.style.color = "";
          b.style.borderColor = "";
        }
      });
      panels.forEach(function(p){
        p.style.display = p.getAttribute("data-lf-panel") === key ? "" : "none";
      });
    }
    buttons.forEach(function(btn){
      btn.addEventListener("click", function(){
        activate(btn.getAttribute("data-lf-tab"));
      });
    });
    var initialKey = buttons[0].getAttribute("data-lf-tab");
    buttons.forEach(function(b){
      if (b.getAttribute("aria-selected") === "true") initialKey = b.getAttribute("data-lf-tab");
    });
    activate(initialKey);
  });

  /* 7. Bulletproof Estimator -> Quote Form Bridge (fixes blank textarea on click!) */
  document.addEventListener("click", function(e){
    var btn = e.target && e.target.closest ? e.target.closest("[data-lf-apply-estimate], button, a") : null;
    if (!btn) return;
    var isEstimateBtn =
      btn.hasAttribute("data-lf-apply-estimate") ||
      /use this estimate|apply estimate|attach estimate|send this estimate/i.test(btn.textContent || "");
    if (!isEstimateBtn) return;

    var estSection = btn.closest("section") || btn.closest("div");
    setTimeout(function(){
      var contactRoot = document.getElementById("contact") || document.querySelector("form");
      if (!contactRoot) return;
      var textarea = contactRoot.querySelector("textarea");
      if (!textarea) return;
      if (!textarea.value || textarea.value.trim().length < 6) {
        var summaryEl = document.getElementById("lf-estimate-summary");
        var summaryText = summaryEl ? summaryEl.textContent.replace(/\\s+/g, " ").trim() : "";
        if (!summaryText && estSection) {
          var dollarMatches = (estSection.textContent || "").match(/\\$[0-9,]+(?:\\.[0-9]{2})?(?:\\s*[-–]\\s*\\$[0-9,]+)?/g);
          var rangeInputs = estSection.querySelectorAll("input[type='range']");
          var qtyInfo = rangeInputs.length ? ("Scope/Quantity: " + rangeInputs[0].value) : "";
          summaryText = [
            "Interactive Estimate Request",
            qtyInfo,
            dollarMatches && dollarMatches.length ? ("Estimated Quote: " + dollarMatches.join(" / ")) : ""
          ].filter(Boolean).join(" · ");
        }
        if (summaryText) {
          textarea.value = summaryText + "\\n\\nPlease confirm availability and next steps.";
        }
      }
      contactRoot.scrollIntoView({ behavior: "smooth", block: "start" });
      textarea.classList.add("lf-field-highlight");
      try { textarea.focus({ preventScroll: true }); } catch(err) {}
      setTimeout(function(){ textarea.classList.remove("lf-field-highlight"); }, 2200);
    }, 60);
  });

  /* 8. Refined Atmospheric Three.js 3D Hero Scenes (6 Tasteful Studio Styles) */
  if (!CFG.enable3D) return;
  var heroHost =
    document.getElementById("lf-3d-hero") ||
    document.querySelector("[data-lf-hero]") ||
    document.querySelector("main > section") ||
    document.querySelector("section");
  if (!heroHost) return;

  heroHost.classList.add("lf-hero-3d-host");
  var canvasWrap = document.getElementById("lf-3d-canvas-wrap");
  if (!canvasWrap) {
    canvasWrap = document.createElement("div");
    canvasWrap.id = "lf-3d-canvas-wrap";
    canvasWrap.setAttribute("aria-hidden", "true");
    heroHost.insertBefore(canvasWrap, heroHost.firstChild);
  }

  function mountCssFallback() {
    if (!canvasWrap.querySelector(".lf-3d-css-fallback")) {
      var orb = document.createElement("div");
      orb.className = "lf-3d-css-fallback";
      canvasWrap.appendChild(orb);
    }
  }

  if (prefersReduced) {
    mountCssFallback();
    return;
  }

  function loadThree(urls, idx, onReady) {
    if (window.THREE) return onReady(window.THREE);
    if (idx >= urls.length) {
      mountCssFallback();
      return;
    }
    var s = document.createElement("script");
    s.src = urls[idx];
    s.async = true;
    s.onload = function(){
      if (window.THREE) onReady(window.THREE);
      else loadThree(urls, idx + 1, onReady);
    };
    s.onerror = function(){ loadThree(urls, idx + 1, onReady); };
    document.head.appendChild(s);
  }

  function bootThreeScene(THREE) {
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    } catch (e) {
      mountCssFallback();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    canvasWrap.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 0.35, 6.8);

    var hemi = new THREE.HemisphereLight(0xffffff, 0x1e293b, 0.95);
    scene.add(hemi);
    var keyLight = new THREE.DirectionalLight(CFG.colors.primary, 1.7);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);
    var rimLight = new THREE.PointLight(CFG.colors.secondary, 2.0, 20);
    rimLight.position.set(-4, -1.5, 4);
    scene.add(rimLight);

    var stageGroup = new THREE.Group();
    scene.add(stageGroup);

    var waveMesh = null;
    var waveBaseZ = null;
    var pearlMesh = null;
    var pearlBase = null;
    var floaters = [];

    var wireMat = new THREE.MeshBasicMaterial({
      color: CFG.colors.wireframe,
      wireframe: true,
      transparent: true,
      opacity: 0.22
    });
    var satinMat = new THREE.MeshPhysicalMaterial({
      color: CFG.colors.primary,
      metalness: 0.35,
      roughness: 0.28,
      clearcoat: 0.85,
      transparent: true,
      opacity: 0.42
    });
    var glassMat = new THREE.MeshPhysicalMaterial({
      color: CFG.colors.secondary,
      metalness: 0.2,
      roughness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.34
    });

    if (CFG.sceneType === "silk_wave") {
      /* Silky undulating 3D woven ribbon mesh — tasteful, airy, zero clunky blobs */
      var planeGeo = new THREE.PlaneGeometry(10.5, 6.2, 42, 26);
      waveBaseZ = new Float32Array(planeGeo.attributes.position.count);
      waveMesh = new THREE.Mesh(planeGeo, wireMat);
      waveMesh.rotation.x = -1.05;
      waveMesh.rotation.z = 0.22;
      waveMesh.position.set(0.6, -0.55, -0.6);
      stageGroup.add(waveMesh);

      var silkOverlay = new THREE.Mesh(planeGeo, satinMat);
      silkOverlay.rotation.copy(waveMesh.rotation);
      silkOverlay.position.set(0.6, -0.58, -0.64);
      satinMat.opacity = 0.16;
      satinMat.side = THREE.DoubleSide;
      stageGroup.add(silkOverlay);
    } else if (CFG.sceneType === "blueprint_grid") {
      /* Architectural 3D perspective wave grid + fine hovering nodes */
      var gridGeo = new THREE.PlaneGeometry(12, 8, 30, 20);
      waveBaseZ = new Float32Array(gridGeo.attributes.position.count);
      wireMat.opacity = 0.20;
      waveMesh = new THREE.Mesh(gridGeo, wireMat);
      waveMesh.rotation.x = -1.18;
      waveMesh.position.set(0.5, -1.15, -0.5);
      stageGroup.add(waveMesh);

      for (var g = 0; g < 4; g++) {
        var box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), wireMat);
        box.position.set(1.4 + (g % 2) * 1.15, -0.25 + Math.floor(g / 2) * 1.05, -0.4 - g * 0.25);
        stageGroup.add(box);
        floaters.push(box);
      }
    } else if (CFG.sceneType === "orbital_rings") {
      /* Delicate luxury concentric gimbal rings (Apple/Stripe feel) */
      var radii = [1.55, 2.05, 2.55];
      for (var r = 0; r < radii.length; r++) {
        var torus = new THREE.Mesh(
          new THREE.TorusGeometry(radii[r], 0.012 + (r === 1 ? 0.008 : 0), 14, 140),
          r % 2 === 0 ? satinMat : glassMat
        );
        torus.rotation.x = 1.1 + r * 0.32;
        torus.rotation.y = r * 0.45;
        satinMat.opacity = 0.55;
        glassMat.opacity = 0.48;
        stageGroup.add(torus);
        floaters.push(torus);
      }
      var coreNode = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), glassMat);
      stageGroup.add(coreNode);
      floaters.push(coreNode);
    } else if (CFG.sceneType === "glass_facets") {
      /* Floating translucent architectural glass prisms pushed cleanly to depth */
      var coords = [
        [0.4, 0.85, -0.3, 0.52],
        [1.55, -0.45, 0.15, 0.64],
        [-0.35, -0.85, -0.6, 0.38],
        [1.85, 0.95, -0.85, 0.42],
        [0.95, 0.12, -0.1, 0.34]
      ];
      for (var f = 0; f < coords.length; f++) {
        var c = coords[f];
        var facet = new THREE.Mesh(
          f % 2 === 0 ? new THREE.OctahedronGeometry(c[3], 0) : new THREE.IcosahedronGeometry(c[3], 0),
          f % 2 === 0 ? glassMat : satinMat
        );
        facet.position.set(c[0], c[1], c[2]);
        var cage = new THREE.Mesh(
          f % 2 === 0 ? new THREE.OctahedronGeometry(c[3] * 1.06, 0) : new THREE.IcosahedronGeometry(c[3] * 1.06, 0),
          wireMat
        );
        facet.add(cage);
        stageGroup.add(facet);
        floaters.push(facet);
      }
    } else if (CFG.sceneType === "liquid_pearl") {
      /* Refined translucent breathing liquid-glass orb + fine halo */
      var pGeo = new THREE.IcosahedronGeometry(1.12, 4);
      satinMat.opacity = 0.46;
      satinMat.roughness = 0.16;
      pearlMesh = new THREE.Mesh(pGeo, satinMat);
      pearlBase = pGeo.attributes.position.array.slice(0);
      stageGroup.add(pearlMesh);

      var halo = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.012, 14, 120), glassMat);
      halo.rotation.x = 1.25;
      stageGroup.add(halo);
      floaters.push(halo);
    } else {
      /* Fine geodesic constellation mesh */
      var netGeo = new THREE.IcosahedronGeometry(1.68, 2);
      wireMat.opacity = 0.24;
      var netWire = new THREE.Mesh(netGeo, wireMat);
      stageGroup.add(netWire);
      floaters.push(netWire);

      var ringA = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.012, 12, 120), glassMat);
      ringA.rotation.x = 1.22;
      stageGroup.add(ringA);
      floaters.push(ringA);
    }

    /* Subtle ambient dust particles */
    var pCount = 130;
    var pPos = new Float32Array(pCount * 3);
    for (var i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 9.5;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 5.5;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 4.5 - 0.8;
    }
    var ptGeo = new THREE.BufferGeometry();
    ptGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    var ptMat = new THREE.PointsMaterial({
      color: CFG.colors.particles,
      size: 0.032,
      transparent: true,
      opacity: 0.48
    });
    var dust = new THREE.Points(ptGeo, ptMat);
    scene.add(dust);

    function syncThreeTheme(isLight) {
      hemi.intensity = isLight ? 1.4 : 0.95;
      ptMat.opacity = isLight ? 0.24 : 0.48;
      wireMat.opacity = isLight ? 0.16 : 0.24;
    }
    themeListeners.push(syncThreeTheme);
    syncThreeTheme(root.getAttribute("data-theme") === "light");

    function resize() {
      var w = Math.max(1, heroHost.clientWidth || window.innerWidth);
      var h = Math.max(1, heroHost.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      var isWide = w >= 920;
      var isHorizon = CFG.sceneType === "silk_wave" || CFG.sceneType === "blueprint_grid";
      stageGroup.position.x = isHorizon ? 0 : (isWide ? 2.1 : 0.55);
      stageGroup.position.y = isHorizon ? 0 : 0.05;
      var sc = isWide ? 0.92 : 0.65;
      stageGroup.scale.set(sc, sc, sc);
    }
    resize();
    window.addEventListener("resize", resize);

    var targetMx = 0, targetMy = 0, mx = 0, my = 0;
    window.addEventListener("pointermove", function(e){
      targetMx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      targetMy = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    }, { passive: true });

    var heroVisible = true;
    if ("IntersectionObserver" in window) {
      var visObs = new IntersectionObserver(function(entries){
        heroVisible = entries[0] ? entries[0].isIntersecting : true;
      }, { threshold: 0.01 });
      visObs.observe(heroHost);
    }

    canvasWrap.classList.add("ready");
    var clock = new THREE.Clock();

    function animate() {
      requestAnimationFrame(animate);
      if (!heroVisible || document.hidden) return;
      var t = clock.getElapsedTime();
      mx += (targetMx - mx) * 0.04;
      my += (targetMy - my) * 0.04;

      var heroScroll = Math.min(1.2, Math.max(0, scrollYVal / Math.max(1, window.innerHeight)));
      camera.position.z = 6.8 - heroScroll * 0.75;
      camera.position.x = mx * 0.25;
      camera.position.y = 0.35 - my * 0.18;
      camera.lookAt(0, 0, 0);

      dust.rotation.y = t * 0.03 + heroScroll * 0.25;

      if (waveMesh && waveBaseZ) {
        var pos = waveMesh.geometry.attributes.position;
        for (var i = 0; i < pos.count; i++) {
          var vx = pos.getX(i);
          var vy = pos.getY(i);
          var z = Math.sin(vx * 0.65 + t * 0.85) * 0.28 + Math.cos(vy * 0.75 + t * 0.65 + heroScroll * 2.2) * 0.22;
          pos.setZ(i, z);
        }
        pos.needsUpdate = true;
      }

      if (pearlMesh && pearlBase) {
        var pa = pearlMesh.geometry.attributes.position;
        var arr = pa.array;
        for (var v = 0; v < arr.length; v += 3) {
          var bx = pearlBase[v], by = pearlBase[v + 1], bz = pearlBase[v + 2];
          var wv = 1 + 0.045 * Math.sin(bx * 2.4 + t * 1.1) * Math.cos(by * 2.4 + t * 0.9);
          arr[v] = bx * wv;
          arr[v + 1] = by * wv;
          arr[v + 2] = bz * wv;
        }
        pa.needsUpdate = true;
        pearlMesh.geometry.computeVertexNormals();
        pearlMesh.rotation.y = t * 0.16 + heroScroll * 0.8;
      }

      for (var f = 0; f < floaters.length; f++) {
        var obj = floaters[f];
        obj.rotation.y = t * (0.14 + f * 0.04) + heroScroll * 0.9;
        obj.rotation.x += 0.002 + f * 0.0005;
      }

      renderer.render(scene, camera);
    }
    animate();
  }

  loadThree([
    "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js",
    "https://unpkg.com/three@0.160.0/build/three.min.js"
  ], 0, bootThreeScene);
})();
</script>`;

  let result = html;
  if (profile.defaultTheme === "light" && /<html(?![^>]*data-theme)/i.test(result)) {
    result = result.replace(/<html([^>]*)>/i, '<html$1 data-theme="light">');
  }
  if (/<\/head>/i.test(result)) {
    result = result.replace(/<\/head>/i, `${headCss}\n</head>`);
  } else {
    result = `${headCss}\n${result}`;
  }
  if (/<\/body>/i.test(result)) {
    result = result.replace(/<\/body>/i, `${bodyScript}\n</body>`);
  } else {
    result = `${result}\n${bodyScript}`;
  }
  return result;
}
