export type WebsiteDesignStyle = "3d_luxury" | "clean_editorial";

export type NicheSceneType =
  | "architectural_cube"
  | "pearl_orb"
  | "woven_torus"
  | "golden_swirl"
  | "glass_monolith"
  | "carbon_turbine"
  | "neural_globe"
  | "crystal_facet";

export interface NichePalette {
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

export interface NicheDesignProfile {
  id:
    | "construction"
    | "medical"
    | "craft"
    | "hospitality"
    | "realestate"
    | "automotive"
    | "tech"
    | "universal";
  label: string;
  sceneType: NicheSceneType;
  googleFontsHref: string;
  displayFont: string;
  bodyFont: string;
  dark: NichePalette;
  light: NichePalette;
  threeColors: {
    primary: number;
    secondary: number;
    wireframe: number;
    particles: number;
  };
  moodTagline: string;
  storyChapters: [string, string, string];
  interactiveWidgetTitle: string;
  interactiveWidgetSpec: string;
  artDirectionPrompt: string;
}

const PROFILES: Record<NicheDesignProfile["id"], NicheDesignProfile> = {
  construction: {
    id: "construction",
    label: "Architectural Precision 3D",
    sceneType: "architectural_cube",
    googleFontsHref:
      "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
    displayFont: "'Space Grotesk', system-ui, sans-serif",
    bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
    dark: {
      bg: "#080a0f",
      bgElevated: "#10141e",
      surface: "rgba(18, 22, 32, 0.72)",
      border: "rgba(255, 255, 255, 0.10)",
      text: "#f8fafc",
      muted: "#94a3b8",
      accent: "#f59e0b",
      accent2: "#fb923c",
      glow: "rgba(245, 158, 11, 0.28)",
    },
    light: {
      bg: "#f8f7f3",
      bgElevated: "#ffffff",
      surface: "rgba(255, 255, 255, 0.84)",
      border: "rgba(15, 23, 42, 0.10)",
      text: "#0f172a",
      muted: "#475569",
      accent: "#d97706",
      accent2: "#ea580c",
      glow: "rgba(217, 119, 6, 0.16)",
    },
    threeColors: {
      primary: 0xf59e0b,
      secondary: 0x38bdf8,
      wireframe: 0xfbbf24,
      particles: 0xfde68a,
    },
    moodTagline: "Architectural Grade Craftsmanship · Engineered To Last",
    storyChapters: [
      "01 / PRECISION INSPECTION",
      "02 / BUILT FOR DECADES",
      "03 / TRANSPARENT ESTIMATES",
    ],
    interactiveWidgetTitle: "Instant Project Scope & Estimate Calculator",
    interactiveWidgetSpec:
      "Include a live interactive JavaScript Project Scope Estimator tailored to this trade (clickable service type chips, property size slider in sq ft or project scope, urgency selector) that instantly calculates an estimated ballpark range and lets the visitor pre-fill the quote form with 1 click.",
    artDirectionPrompt:
      "Bold architectural luxury aesthetic: Obsidian dark canvas with warm amber/copper precision highlights, crisp geometric blueprint grid accents, high-trust licensing/warranty KPI cards, and clear 1-tap mobile call & instant estimate CTAs.",
  },
  medical: {
    id: "medical",
    label: "Liquid-Crystal Clinical Luxury 3D",
    sceneType: "pearl_orb",
    googleFontsHref:
      "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
    displayFont: "'Cormorant Garamond', Georgia, serif",
    bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
    dark: {
      bg: "#061014",
      bgElevated: "#0c1b22",
      surface: "rgba(14, 30, 38, 0.72)",
      border: "rgba(255, 255, 255, 0.10)",
      text: "#f0fdfa",
      muted: "#94a3b8",
      accent: "#14b8a6",
      accent2: "#38bdf8",
      glow: "rgba(20, 184, 166, 0.28)",
    },
    light: {
      bg: "#f5fbfb",
      bgElevated: "#ffffff",
      surface: "rgba(255, 255, 255, 0.88)",
      border: "rgba(15, 118, 110, 0.12)",
      text: "#0f172a",
      muted: "#475569",
      accent: "#0d9488",
      accent2: "#0284c7",
      glow: "rgba(13, 148, 136, 0.14)",
    },
    threeColors: {
      primary: 0x2dd4bf,
      secondary: 0x38bdf8,
      wireframe: 0x99f6e4,
      particles: 0xe0f2fe,
    },
    moodTagline: "Modern Clinical Excellence · Calm, Personalized Care",
    storyChapters: [
      "01 / DIGITAL DIAGNOSTICS",
      "02 / COMFORT-FIRST CARE",
      "03 / EFFORTLESS BOOKING",
    ],
    interactiveWidgetTitle: "Interactive Care & Consultation Planner",
    interactiveWidgetSpec:
      "Include an interactive JavaScript Care & Visit Selector (clickable treatment/service goal chips, new vs returning patient toggle, preferred time window) that displays a tailored visit overview, expected visit duration, and pre-fills the booking request form.",
    artDirectionPrompt:
      "Serene luxury clinical aesthetic: Editorial Cormorant Garamond headlines paired with clean frosted glass cards, luminous teal & ice-cyan accents, calm generous whitespace, verified patient trust indicators, and frictionless appointment booking.",
  },
  craft: {
    id: "craft",
    label: "Atelier Metallic Craft 3D",
    sceneType: "woven_torus",
    googleFontsHref:
      "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
    displayFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
    dark: {
      bg: "#0b0912",
      bgElevated: "#151122",
      surface: "rgba(24, 19, 38, 0.72)",
      border: "rgba(255, 255, 255, 0.11)",
      text: "#faf8ff",
      muted: "#a1a1aa",
      accent: "#f59e0b",
      accent2: "#e879f9",
      glow: "rgba(232, 121, 249, 0.25)",
    },
    light: {
      bg: "#faf8f5",
      bgElevated: "#ffffff",
      surface: "rgba(255, 255, 255, 0.88)",
      border: "rgba(30, 20, 50, 0.10)",
      text: "#181224",
      muted: "#52525b",
      accent: "#c026d3",
      accent2: "#d97706",
      glow: "rgba(192, 38, 211, 0.14)",
    },
    threeColors: {
      primary: 0xf59e0b,
      secondary: 0xe879f9,
      wireframe: 0xfde68a,
      particles: 0xf5d0fe,
    },
    moodTagline: "Bespoke Studio Craftsmanship · Every Detail Perfected",
    storyChapters: [
      "01 / SIGNATURE MATERIALS",
      "02 / ARTISAN PRECISION",
      "03 / FAST STUDIO TURNAROUND",
    ],
    interactiveWidgetTitle: "Live Custom Order & Volume Quote Estimator",
    interactiveWidgetSpec:
      "Include an interactive JavaScript Custom Order Calculator (product/style selector chips, quantity range slider e.g. 12 to 250 units with automatic volume discount tiers, standard vs rush turnaround toggle) that live-updates estimated per-unit price & total and feeds directly into the inquiry form.",
    artDirectionPrompt:
      "High-fashion atelier aesthetic: Editorial Playfair Display headlines, tactile metallic gold & orchid-rose accents, sleek gallery-style bento showcase cards with 3D tilt, and clear custom bulk-order pricing transparency.",
  },
  hospitality: {
    id: "hospitality",
    label: "Sensory Swirl Storytelling 3D",
    sceneType: "golden_swirl",
    googleFontsHref:
      "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,600;0,9..144,700;1,9..144,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
    displayFont: "'Fraunces', Georgia, serif",
    bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
    dark: {
      bg: "#0f0a08",
      bgElevated: "#1b120e",
      surface: "rgba(31, 21, 16, 0.74)",
      border: "rgba(255, 232, 204, 0.12)",
      text: "#fef7ee",
      muted: "#b8a69a",
      accent: "#f59e0b",
      accent2: "#ea580c",
      glow: "rgba(245, 158, 11, 0.30)",
    },
    light: {
      bg: "#fdf8f2",
      bgElevated: "#ffffff",
      surface: "rgba(255, 255, 255, 0.88)",
      border: "rgba(67, 38, 22, 0.10)",
      text: "#231610",
      muted: "#6b5548",
      accent: "#d97706",
      accent2: "#c2410c",
      glow: "rgba(217, 119, 6, 0.15)",
    },
    threeColors: {
      primary: 0xf59e0b,
      secondary: 0xea580c,
      wireframe: 0xfde68a,
      particles: 0xfed7aa,
    },
    moodTagline: "Crafted Fresh Daily · Unforgettable Local Experience",
    storyChapters: [
      "01 / SIGNATURE CRAFT",
      "02 / PURE SENSORY DETAIL",
      "03 / RESERVE YOUR EXPERIENCE",
    ],
    interactiveWidgetTitle: "Interactive Experience & Reservation Estimator",
    interactiveWidgetSpec:
      "Include an interactive JavaScript Booking / Package Configurator (experience/menu tier chips, guest/order count slider, preferred time/date selector) with live instant summary and 1-click booking pre-fill.",
    artDirectionPrompt:
      "Cinematic Apple/SWIRL-inspired brand storytelling: Warm espresso dark luxury backdrop transitioning cleanly to cream light mode, expressive Fraunces display headlines, sensory chapter transitions, floating tasting/experience cards, and prominent Reserve/Order CTA.",
  },
  realestate: {
    id: "realestate",
    label: "Executive Monolith Luxury 3D",
    sceneType: "glass_monolith",
    googleFontsHref:
      "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Inter:wght@400;500;600;700&display=swap",
    displayFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Inter', system-ui, sans-serif",
    dark: {
      bg: "#070b14",
      bgElevated: "#0f172a",
      surface: "rgba(15, 23, 42, 0.74)",
      border: "rgba(212, 175, 55, 0.18)",
      text: "#f8fafc",
      muted: "#94a3b8",
      accent: "#d4af37",
      accent2: "#38bdf8",
      glow: "rgba(212, 175, 55, 0.24)",
    },
    light: {
      bg: "#f8fafc",
      bgElevated: "#ffffff",
      surface: "rgba(255, 255, 255, 0.90)",
      border: "rgba(15, 23, 42, 0.10)",
      text: "#0b1324",
      muted: "#475569",
      accent: "#b48a1e",
      accent2: "#1d4ed8",
      glow: "rgba(180, 138, 30, 0.15)",
    },
    threeColors: {
      primary: 0xd4af37,
      secondary: 0x60a5fa,
      wireframe: 0xfef08a,
      particles: 0xe2e8f0,
    },
    moodTagline: "Private Client Advisory · Strategic Precision & Discretion",
    storyChapters: [
      "01 / MARKET INTELLIGENCE",
      "02 / BESPOKE STRATEGY",
      "03 / DECISIVE OUTCOMES",
    ],
    interactiveWidgetTitle: "Interactive Advisory & Case Scope Estimator",
    interactiveWidgetSpec:
      "Include an interactive JavaScript Advisory / Valuation Scope Selector (matter/property category chips, timeline urgency, complexity slider) that surfaces a personalized consultation brief and pre-fills the private consultation request.",
    artDirectionPrompt:
      "Ultra-refined private-client aesthetic: Midnight navy & champagne gold palette, authoritative serif headlines, crisp executive KPI cards, structured case/service tabs, and discreet high-trust consultation booking.",
  },
  automotive: {
    id: "automotive",
    label: "Carbon Showroom Precision 3D",
    sceneType: "carbon_turbine",
    googleFontsHref:
      "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@600;700&family=Inter:wght@400;500;600;700&display=swap",
    displayFont: "'Space Grotesk', system-ui, sans-serif",
    bodyFont: "'Inter', system-ui, sans-serif",
    dark: {
      bg: "#08090c",
      bgElevated: "#12151c",
      surface: "rgba(20, 23, 31, 0.76)",
      border: "rgba(255, 255, 255, 0.10)",
      text: "#f8fafc",
      muted: "#9ca3af",
      accent: "#ef4444",
      accent2: "#06b6d4",
      glow: "rgba(239, 68, 68, 0.28)",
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
      glow: "rgba(220, 38, 38, 0.15)",
    },
    threeColors: {
      primary: 0xef4444,
      secondary: 0x06b6d4,
      wireframe: 0x94a3b8,
      particles: 0x67e8f9,
    },
    moodTagline: "Showroom Precision · Engineered Performance & Protection",
    storyChapters: [
      "01 / DIAGNOSTIC PRECISION",
      "02 / SHOWROOM FINISH",
      "03 / GUARANTEED TURNAROUND",
    ],
    interactiveWidgetTitle: "Vehicle Tier & Service Package Configurator",
    interactiveWidgetSpec:
      "Include an interactive JavaScript Vehicle & Service Configurator (vehicle class chips: Coupe/Sedan, SUV/Crossover, Truck/Exotic + service package toggles) that calculates estimated turnaround time & price range live and feeds into the booking form.",
    artDirectionPrompt:
      "High-contrast automotive showroom aesthetic: Carbon matte surfaces, electric crimson & cool cyan rim-light accents, telemetry-inspired KPI counters, 3D tilt package comparison cards, and instant bay booking.",
  },
  tech: {
    id: "tech",
    label: "Next-Gen Motion SaaS 3D",
    sceneType: "neural_globe",
    googleFontsHref:
      "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
    displayFont: "'Space Grotesk', system-ui, sans-serif",
    bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
    dark: {
      bg: "#070812",
      bgElevated: "#101224",
      surface: "rgba(18, 20, 40, 0.74)",
      border: "rgba(255, 255, 255, 0.10)",
      text: "#f8fafc",
      muted: "#94a3b8",
      accent: "#6366f1",
      accent2: "#10b981",
      glow: "rgba(99, 102, 241, 0.30)",
    },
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
    threeColors: {
      primary: 0x6366f1,
      secondary: 0x10b981,
      wireframe: 0x818cf8,
      particles: 0x34d399,
    },
    moodTagline: "Intelligent Execution · Measurable Growth Infrastructure",
    storyChapters: [
      "01 / REAL-TIME VISIBILITY",
      "02 / AUTOMATED SCALE",
      "03 / COMPOUNDING ROI",
    ],
    interactiveWidgetTitle: "Interactive Performance & ROI Preview Dashboard",
    interactiveWidgetSpec:
      "Include an interactive @CODE.XR-inspired live tabbed dashboard preview (using data-lf-tab-group with 3 clickable tabs like Overview, Performance, Roadmap, sleek inline SVG sparkline/area chart, and a live ROI/volume slider) so prospects experience interactive SaaS polish right on the landing page.",
    artDirectionPrompt:
      "Ultra-modern @CODE.XR-inspired product UI aesthetic: Glossy glass Bento cards, crisp animated KPI sparklines, interactive tab switcher, vibrant indigo + emerald accents, and clean Light/Dark surface hierarchy.",
  },
  universal: {
    id: "universal",
    label: "Sculpted Crystal Luxury 3D",
    sceneType: "crystal_facet",
    googleFontsHref:
      "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
    displayFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
    dark: {
      bg: "#090b11",
      bgElevated: "#121622",
      surface: "rgba(19, 23, 35, 0.74)",
      border: "rgba(255, 255, 255, 0.10)",
      text: "#f8fafc",
      muted: "#94a3b8",
      accent: "#10b981",
      accent2: "#f59e0b",
      glow: "rgba(16, 185, 129, 0.26)",
    },
    light: {
      bg: "#f8fafc",
      bgElevated: "#ffffff",
      surface: "rgba(255, 255, 255, 0.88)",
      border: "rgba(15, 23, 42, 0.10)",
      text: "#0f172a",
      muted: "#475569",
      accent: "#059669",
      accent2: "#d97706",
      glow: "rgba(5, 150, 105, 0.14)",
    },
    threeColors: {
      primary: 0x10b981,
      secondary: 0xf59e0b,
      wireframe: 0x34d399,
      particles: 0xfde68a,
    },
    moodTagline: "Trusted Local Excellence · Modern Digital Experience",
    storyChapters: [
      "01 / LOCAL AUTHORITY",
      "02 / TAILORED SOLUTIONS",
      "03 / INSTANT RESPONSE",
    ],
    interactiveWidgetTitle: "Interactive Service & Instant Quote Estimator",
    interactiveWidgetSpec:
      "Include an interactive JavaScript Service & Quote Estimator (3 clickable service options + scope slider + urgency toggle) that displays an instant tailored estimate and pre-fills the contact/booking form.",
    artDirectionPrompt:
      "Award-winning modern agency aesthetic: Editorial Playfair Display headlines, frosted glass bento cards with 3D tilt, luminous emerald + warm gold highlights, smooth scroll reveals, and crystal-clear inquiry conversion.",
  },
};

const NICHE_RULES: Array<{ id: NicheDesignProfile["id"]; pattern: RegExp }> = [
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
  businessDescription?: string | null;
}): NicheDesignProfile {
  const haystack = [input.category ?? "", input.businessName ?? "", input.businessDescription ?? ""]
    .join(" ")
    .toLowerCase();

  for (const rule of NICHE_RULES) {
    if (rule.pattern.test(haystack)) {
      return PROFILES[rule.id];
    }
  }
  return PROFILES.universal;
}

/**
 * Injects the bulletproof Niche-Aware 3D Motion Engine (Three.js interactive WebGL hero,
 * scroll-reactive 3D choreography, @CODE.XR 3D cursor-tilt glass cards + spotlight glow,
 * smooth scroll reveals, parallax depth, animated counters, universal tab controller,
 * and live Light <-> Dark mode switcher) into generated demo HTML.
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
<!-- LeadForge 3D Motion & Adaptive Theme Engine -->
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="${profile.googleFontsHref}" rel="stylesheet" />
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
    --lf-font-display: ${profile.displayFont};
    --lf-font-body: ${profile.bodyFont};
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
    transition: background-color 0.4s cubic-bezier(0.22, 1, 0.36, 1), color 0.35s ease;
  }
  h1, h2, h3, .lf-font-display {
    font-family: var(--lf-font-display);
  }
  /* Scroll progress hairline */
  #lf-scroll-progress {
    position: fixed;
    top: 0;
    left: 0;
    height: 3px;
    width: 0%;
    z-index: 999980;
    background: linear-gradient(90deg, var(--lf-accent), var(--lf-accent-2));
    box-shadow: 0 0 14px var(--lf-glow);
    pointer-events: none;
    transition: width 60ms linear;
  }
  /* Hero 3D container & atmospheric radial glow */
  .lf-hero-3d-host {
    position: relative !important;
    overflow: hidden !important;
    isolation: isolate;
  }
  #lf-3d-canvas-wrap {
    position: absolute;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    overflow: hidden;
  }
  #lf-3d-canvas-wrap::after {
    content: "";
    position: absolute;
    inset: 0;
    background:
      radial-gradient(62% 58% at 72% 45%, var(--lf-glow), transparent 70%),
      radial-gradient(45% 45% at 18% 80%, rgba(255,255,255,0.03), transparent 72%);
    pointer-events: none;
  }
  html[data-theme="light"] #lf-3d-canvas-wrap::after {
    background:
      radial-gradient(60% 56% at 74% 45%, var(--lf-glow), transparent 70%),
      linear-gradient(90deg, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.22) 55%, rgba(255,255,255,0.05) 100%);
  }
  #lf-3d-canvas-wrap canvas {
    width: 100% !important;
    height: 100% !important;
    display: block;
    opacity: 0;
    transition: opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1);
  }
  #lf-3d-canvas-wrap.ready canvas {
    opacity: 1;
  }
  /* Graceful CSS 3D fallback sphere when WebGL is unavailable */
  .lf-3d-css-fallback {
    position: absolute;
    right: 8%;
    top: 50%;
    width: min(44vw, 440px);
    height: min(44vw, 440px);
    transform: translateY(-50%);
    border-radius: 9999px;
    background: radial-gradient(circle at 32% 28%, var(--lf-accent-2), var(--lf-accent) 46%, transparent 74%);
    filter: blur(26px);
    opacity: 0.38;
    animation: lfFloatOrb 9s ease-in-out infinite alternate;
  }
  @keyframes lfFloatOrb {
    0% { transform: translateY(-54%) scale(0.96) rotate(0deg); }
    100% { transform: translateY(-44%) scale(1.06) rotate(16deg); }
  }
  .lf-hero-3d-host > *:not(#lf-3d-canvas-wrap) {
    position: relative;
    z-index: 2;
  }
  /* Gradient shimmer text */
  .lf-gradient-text {
    background: linear-gradient(120deg, var(--lf-accent), var(--lf-accent-2), var(--lf-accent));
    background-size: 200% auto;
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent !important;
    animation: lfGradientFlow 7s linear infinite;
  }
  @keyframes lfGradientFlow {
    0% { background-position: 0% 50%; }
    100% { background-position: 200% 50%; }
  }
  /* @CODE.XR Glass Cards + 3D Mouse Tilt + Cursor Spotlight */
  .lf-glass-card, [data-tilt] {
    position: relative;
    background: var(--lf-surface);
    border: 1px solid var(--lf-border);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    transform-style: preserve-3d;
    will-change: transform;
    transition:
      transform 0.32s cubic-bezier(0.22, 1, 0.36, 1),
      border-color 0.28s ease,
      box-shadow 0.35s ease,
      background-color 0.35s ease;
    overflow: hidden;
  }
  .lf-glass-card::before, [data-tilt]::before {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0;
    background: radial-gradient(
      340px circle at var(--mx, 50%) var(--my, 50%),
      var(--lf-glow),
      transparent 65%
    );
    transition: opacity 0.28s ease;
    z-index: 0;
  }
  .lf-glass-card:hover::before, [data-tilt]:hover::before {
    opacity: 1;
  }
  .lf-glass-card:hover, [data-tilt]:hover {
    border-color: color-mix(in srgb, var(--lf-accent) 45%, var(--lf-border));
    box-shadow: 0 22px 54px -20px rgba(0, 0, 0, 0.55), 0 0 0 1px color-mix(in srgb, var(--lf-accent) 20%, transparent);
  }
  html[data-theme="light"] .lf-glass-card:hover,
  html[data-theme="light"] [data-tilt]:hover {
    box-shadow: 0 20px 44px -18px rgba(15, 23, 42, 0.16), 0 0 0 1px color-mix(in srgb, var(--lf-accent) 26%, transparent);
  }
  .lf-glass-card > *, [data-tilt] > * {
    position: relative;
    z-index: 1;
  }
  /* Primary CTA button micro-polish */
  .lf-btn-primary {
    background: linear-gradient(135deg, var(--lf-accent), var(--lf-accent-2));
    color: #ffffff !important;
    box-shadow: 0 10px 30px -8px var(--lf-glow);
    transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease, filter 0.25s ease;
  }
  .lf-btn-primary:hover {
    transform: translateY(-2px);
    filter: brightness(1.06);
    box-shadow: 0 16px 36px -8px var(--lf-glow);
  }
  /* Scroll reveals (safe: only hidden after JS marks .lf-anim-ready) */
  html.lf-anim-ready [data-reveal] {
    opacity: 0;
    transform: translateY(28px) scale(0.985);
    transition: opacity 0.72s cubic-bezier(0.22, 1, 0.36, 1), transform 0.78s cubic-bezier(0.22, 1, 0.36, 1);
  }
  html.lf-anim-ready [data-reveal].lf-revealed {
    opacity: 1 !important;
    transform: translateY(0) scale(1) !important;
  }
  /* Floating Light <-> Dark Theme Switcher Dock */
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
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.24);
    color: var(--lf-text);
    font-family: var(--lf-font-body);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.02em;
    cursor: pointer;
    transition: transform 0.22s ease, border-color 0.22s ease, background-color 0.3s ease;
  }
  #lf-theme-dock:hover {
    transform: translateY(-2px);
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
  /* Light mode smart semantic contrast safeguard */
  html[data-theme="light"] nav,
  html[data-theme="light"] header {
    background-color: rgba(255, 255, 255, 0.78) !important;
    border-color: var(--lf-border) !important;
  }
  html[data-theme="light"] .lf-surface-auto,
  html[data-theme="light"] .bg-zinc-950,
  html[data-theme="light"] .bg-slate-950,
  html[data-theme="light"] .bg-neutral-950,
  html[data-theme="light"] .bg-black {
    background-color: var(--lf-bg) !important;
  }
  html[data-theme="light"] .bg-zinc-900,
  html[data-theme="light"] .bg-slate-900,
  html[data-theme="light"] .bg-neutral-900,
  html[data-theme="light"] .bg-gray-900 {
    background-color: var(--lf-bg-elevated) !important;
  }
  html[data-theme="light"] main .text-white:not(.lf-btn-primary):not(.lf-keep-light),
  html[data-theme="light"] nav .text-white:not(.lf-btn-primary):not(.lf-keep-light),
  html[data-theme="light"] footer .text-white:not(.lf-btn-primary):not(.lf-keep-light),
  html[data-theme="light"] section .text-white:not(.lf-btn-primary):not(.lf-keep-light) {
    color: var(--lf-text) !important;
  }
  html[data-theme="light"] .text-zinc-100:not(.lf-keep-light),
  html[data-theme="light"] .text-zinc-200:not(.lf-keep-light),
  html[data-theme="light"] .text-slate-100:not(.lf-keep-light),
  html[data-theme="light"] .text-slate-200:not(.lf-keep-light) {
    color: var(--lf-text) !important;
  }
  html[data-theme="light"] .text-zinc-300:not(.lf-keep-light),
  html[data-theme="light"] .text-zinc-400:not(.lf-keep-light),
  html[data-theme="light"] .text-slate-300:not(.lf-keep-light),
  html[data-theme="light"] .text-slate-400:not(.lf-keep-light),
  html[data-theme="light"] .text-gray-300:not(.lf-keep-light),
  html[data-theme="light"] .text-gray-400:not(.lf-keep-light) {
    color: var(--lf-muted) !important;
  }
  html[data-theme="light"] .border-white\\/10,
  html[data-theme="light"] .border-white\\/15,
  html[data-theme="light"] .border-white\\/5,
  html[data-theme="light"] .border-zinc-800,
  html[data-theme="light"] .border-slate-800 {
    border-color: var(--lf-border) !important;
  }
  /* Leave breathing room for floating Claim Bar at bottom */
  body {
    padding-bottom: 84px;
  }
  @media (prefers-reduced-motion: reduce) {
    html.lf-anim-ready [data-reveal] {
      opacity: 1 !important;
      transform: none !important;
      transition: none !important;
    }
    .lf-gradient-text, .lf-3d-css-fallback {
      animation: none !important;
    }
  }
</style>`;

  const engineConfigJson = JSON.stringify({
    sceneType: profile.sceneType,
    enable3D,
    colors: profile.threeColors,
    darkBg: profile.dark.bg,
    lightBg: profile.light.bg,
  });

  const bodyScript = `
<!-- LeadForge Interactive 3D & Motion Runtime -->
<div id="lf-scroll-progress" aria-hidden="true"></div>
<button id="lf-theme-dock" type="button" aria-label="Switch Light and Dark Mode" title="Switch Light / Dark Theme">
  <span class="lf-dot" id="lf-theme-icon">&#9788;</span>
  <span id="lf-theme-label">Light</span>
</button>
<script>
(function(){
  if (window.__LF_3D_BOOTED__) return;
  window.__LF_3D_BOOTED__ = true;

  var CFG = ${engineConfigJson};
  var prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;

  /* 1. Theme Controller (Light <-> Dark Mode like @CODE.XR) */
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
  var scrollProgress = 0;

  function onScrollUpdate() {
    scrollYVal = window.scrollY || window.pageYOffset || 0;
    var docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollProgress = Math.min(1, Math.max(0, scrollYVal / docH));
    if (progressBar) progressBar.style.width = (scrollProgress * 100).toFixed(2) + "%";
    if (!prefersReduced && parallaxEls.length) {
      for (var i = 0; i < parallaxEls.length; i++) {
        var el = parallaxEls[i];
        var speed = parseFloat(el.getAttribute("data-parallax") || "0.12");
        var rect = el.getBoundingClientRect();
        var centerOffset = (rect.top + rect.height * 0.5) - window.innerHeight * 0.5;
        var shift = Math.max(-60, Math.min(60, centerOffset * speed));
        el.style.transform = "translate3d(0," + shift.toFixed(1) + "px,0)";
      }
    }
  }
  window.addEventListener("scroll", onScrollUpdate, { passive: true });
  onScrollUpdate();

  /* 3. Scroll-Triggered Stagger Reveals (Guaranteed Never Stuck Invisible) */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
  if (revealEls.length && !prefersReduced && "IntersectionObserver" in window) {
    root.classList.add("lf-anim-ready");
    var revealObs = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if (entry.isIntersecting) {
          var delay = parseInt(entry.target.getAttribute("data-reveal-delay") || "0", 10);
          setTimeout(function(){ entry.target.classList.add("lf-revealed"); }, delay);
          revealObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });
    revealEls.forEach(function(el, idx){
      var rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.95) {
        el.classList.add("lf-revealed");
      } else {
        if (!el.getAttribute("data-reveal-delay")) {
          el.setAttribute("data-reveal-delay", String((idx % 4) * 70));
        }
        revealObs.observe(el);
      }
    });
    /* Safety net: never leave any element hidden */
    setTimeout(function(){
      revealEls.forEach(function(el){
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 1.1) el.classList.add("lf-revealed");
      });
    }, 1800);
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
    var duration = 1150;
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
    }, { threshold: 0.2 });
    counterEls.forEach(function(el){ cntObs.observe(el); });
  }

  /* 5. @CODE.XR 3D Mouse-Tilt + Cursor Spotlight Glow */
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
        var rx = ((y / r.height) - 0.5) * -7.5;
        var ry = ((x / r.width) - 0.5) * 7.5;
        card.style.transform = "perspective(1050px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg) translateY(-4px)";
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
        } else {
          b.style.background = "";
          b.style.color = "";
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

  /* 7. Real-Time Niche Three.js 3D Interactive Hero Scene */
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    canvasWrap.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0.15, 5.4);

    /* Studio lighting rig */
    var hemi = new THREE.HemisphereLight(0xffffff, 0x111827, 0.85);
    scene.add(hemi);

    var keyLight = new THREE.DirectionalLight(CFG.colors.primary, 2.4);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);

    var rimLight = new THREE.PointLight(CFG.colors.secondary, 3.2, 18);
    rimLight.position.set(-4.2, -2.0, 3.6);
    scene.add(rimLight);

    var cursorLight = new THREE.PointLight(0xffffff, 1.8, 12);
    cursorLight.position.set(0, 0, 3.8);
    scene.add(cursorLight);

    var heroGroup = new THREE.Group();
    scene.add(heroGroup);

    var primaryMat = new THREE.MeshPhysicalMaterial({
      color: CFG.colors.primary,
      metalness: 0.62,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.15,
      emissive: CFG.colors.primary,
      emissiveIntensity: 0.14
    });
    var secondaryMat = new THREE.MeshPhysicalMaterial({
      color: CFG.colors.secondary,
      metalness: 0.55,
      roughness: 0.25,
      clearcoat: 0.8,
      emissive: CFG.colors.secondary,
      emissiveIntensity: 0.16
    });
    var wireMat = new THREE.MeshBasicMaterial({
      color: CFG.colors.wireframe,
      wireframe: true,
      transparent: true,
      opacity: 0.26
    });

    var morphMesh = null;
    var morphBase = null;
    var subSpinner = null;

    /* Build bespoke 3D sculpture per niche */
    if (CFG.sceneType === "golden_swirl") {
      var swirlGeo = new THREE.TorusKnotGeometry(1.16, 0.34, 180, 28, 2, 3);
      var swirlMesh = new THREE.Mesh(swirlGeo, primaryMat);
      heroGroup.add(swirlMesh);
      var ribbonGeo = new THREE.TorusGeometry(1.88, 0.025, 16, 120);
      subSpinner = new THREE.Mesh(ribbonGeo, secondaryMat);
      subSpinner.rotation.x = 1.15;
      heroGroup.add(subSpinner);
    } else if (CFG.sceneType === "architectural_cube") {
      var outerBox = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.15, 2.15, 2, 2, 2), wireMat);
      heroGroup.add(outerBox);
      var coreOcta = new THREE.Mesh(new THREE.OctahedronGeometry(1.08, 0), primaryMat);
      heroGroup.add(coreOcta);
      subSpinner = new THREE.Group();
      for (var b = 0; b < 3; b++) {
        var beam = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.06, 0.06), secondaryMat);
        beam.rotation.z = (b * Math.PI) / 3;
        beam.rotation.y = (b * Math.PI) / 4;
        subSpinner.add(beam);
      }
      heroGroup.add(subSpinner);
    } else if (CFG.sceneType === "pearl_orb") {
      var orbGeo = new THREE.IcosahedronGeometry(1.32, 4);
      primaryMat.metalness = 0.28;
      primaryMat.roughness = 0.14;
      primaryMat.clearcoat = 1.0;
      morphMesh = new THREE.Mesh(orbGeo, primaryMat);
      morphBase = orbGeo.attributes.position.array.slice(0);
      heroGroup.add(morphMesh);
      subSpinner = new THREE.Group();
      var h1 = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.018, 16, 120), secondaryMat);
      h1.rotation.x = 1.25;
      var h2 = new THREE.Mesh(new THREE.TorusGeometry(2.12, 0.012, 16, 120), wireMat);
      h2.rotation.y = 0.9;
      subSpinner.add(h1, h2);
      heroGroup.add(subSpinner);
    } else if (CFG.sceneType === "woven_torus") {
      var knotGeo = new THREE.TorusKnotGeometry(1.08, 0.23, 200, 24, 3, 5);
      heroGroup.add(new THREE.Mesh(knotGeo, primaryMat));
      var laceMesh = new THREE.Mesh(new THREE.TorusKnotGeometry(1.16, 0.26, 100, 12, 3, 5), wireMat);
      heroGroup.add(laceMesh);
      subSpinner = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.016, 12, 100), secondaryMat);
      subSpinner.rotation.x = 1.3;
      heroGroup.add(subSpinner);
    } else if (CFG.sceneType === "glass_monolith") {
      subSpinner = new THREE.Group();
      for (var m = -1; m <= 1; m++) {
        var prism = new THREE.Mesh(
          new THREE.CylinderGeometry(0.92 - Math.abs(m) * 0.14, 0.92 - Math.abs(m) * 0.14, 0.44, 6),
          m === 0 ? primaryMat : secondaryMat
        );
        prism.position.y = m * 0.68;
        prism.rotation.y = m * 0.55;
        heroGroup.add(prism);
        var cage = new THREE.Mesh(
          new THREE.CylinderGeometry(1.02 - Math.abs(m) * 0.14, 1.02 - Math.abs(m) * 0.14, 0.48, 6),
          wireMat
        );
        cage.position.y = m * 0.68;
        subSpinner.add(cage);
      }
      var ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.02, 16, 120), primaryMat);
      ring.rotation.x = 1.38;
      subSpinner.add(ring);
      heroGroup.add(subSpinner);
    } else if (CFG.sceneType === "carbon_turbine") {
      var wheel = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.24, 24, 96), primaryMat);
      heroGroup.add(wheel);
      subSpinner = new THREE.Group();
      for (var k = 0; k < 8; k++) {
        var blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.08, 0.06), secondaryMat);
        var ang = (k / 8) * Math.PI * 2;
        blade.position.set(Math.cos(ang) * 0.54, Math.sin(ang) * 0.54, 0);
        blade.rotation.z = ang + 0.35;
        subSpinner.add(blade);
      }
      var hub = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 1), secondaryMat);
      subSpinner.add(hub);
      heroGroup.add(subSpinner);
    } else if (CFG.sceneType === "neural_globe") {
      var globeGeo = new THREE.IcosahedronGeometry(1.38, 2);
      var globeWire = new THREE.Mesh(globeGeo, wireMat);
      wireMat.opacity = 0.42;
      heroGroup.add(globeWire);
      var innerCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.88, 1), primaryMat);
      heroGroup.add(innerCore);
      subSpinner = new THREE.Group();
      var r1 = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.018, 14, 110), secondaryMat);
      r1.rotation.x = 1.1;
      var r2 = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.014, 14, 110), primaryMat);
      r2.rotation.y = 1.05;
      subSpinner.add(r1, r2);
      heroGroup.add(subSpinner);
    } else {
      var jewel = new THREE.Mesh(new THREE.OctahedronGeometry(1.26, 1), primaryMat);
      heroGroup.add(jewel);
      subSpinner = new THREE.Mesh(new THREE.DodecahedronGeometry(1.74, 0), wireMat);
      heroGroup.add(subSpinner);
    }

    /* Ambient floating particles */
    var pCount = 220;
    var pPos = new Float32Array(pCount * 3);
    for (var i = 0; i < pCount; i++) {
      var radius = 1.9 + Math.random() * 3.4;
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.acos((Math.random() * 2) - 1);
      pPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      pPos[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      pPos[i * 3 + 2] = radius * Math.cos(phi);
    }
    var pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    var pMat = new THREE.PointsMaterial({
      color: CFG.colors.particles,
      size: 0.042,
      transparent: true,
      opacity: 0.72
    });
    var particles = new THREE.Points(pGeo, pMat);
    heroGroup.add(particles);

    /* Adapt Three.js lighting live when user toggles Light <-> Dark mode */
    themeListeners.push(function(isLight){
      hemi.intensity = isLight ? 1.35 : 0.85;
      keyLight.intensity = isLight ? 2.0 : 2.4;
      pMat.opacity = isLight ? 0.35 : 0.72;
      wireMat.opacity = isLight ? 0.18 : 0.30;
    });

    function resize() {
      var w = Math.max(1, heroHost.clientWidth || window.innerWidth);
      var h = Math.max(1, heroHost.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      /* Position centerpiece cleanly to the right on wide viewports so left editorial copy stays ultra-legible */
      var isWide = w >= 920;
      heroGroup.position.x = isWide ? 1.48 : 0;
      heroGroup.position.y = isWide ? 0.05 : -0.15;
      var sc = isWide ? 1.0 : 0.76;
      heroGroup.scale.set(sc, sc, sc);
    }
    resize();
    window.addEventListener("resize", resize);

    var targetMouseX = 0, targetMouseY = 0;
    var curMouseX = 0, curMouseY = 0;
    window.addEventListener("pointermove", function(e){
      targetMouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      targetMouseY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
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
      curMouseX += (targetMouseX - curMouseX) * 0.055;
      curMouseY += (targetMouseY - curMouseY) * 0.055;

      /* Scroll-driven Apple/SWIRL choreography */
      var heroScroll = Math.min(1.4, Math.max(0, scrollYVal / Math.max(1, window.innerHeight)));
      heroGroup.rotation.y = t * 0.24 + curMouseX * 0.55 + heroScroll * 2.25;
      heroGroup.rotation.x = Math.sin(t * 0.35) * 0.14 + curMouseY * 0.38 + heroScroll * 0.85;
      heroGroup.position.y = (window.innerWidth >= 920 ? 0.05 : -0.15) + Math.sin(t * 0.9) * 0.12 - heroScroll * 0.55;
      camera.position.z = 5.4 - Math.min(1.15, heroScroll * 1.1);

      cursorLight.position.x = curMouseX * 3.8;
      cursorLight.position.y = -curMouseY * 2.8;

      if (subSpinner) {
        subSpinner.rotation.z = -t * 0.35 - heroScroll * 1.4;
        subSpinner.rotation.x += 0.004;
      }
      particles.rotation.y = -t * 0.08 - heroScroll * 0.6;
      particles.rotation.x = t * 0.04;

      /* Organic liquid-crystal wave morphing for medical/wellness pearl_orb */
      if (morphMesh && morphBase) {
        var posAttr = morphMesh.geometry.attributes.position;
        var arr = posAttr.array;
        for (var v = 0; v < arr.length; v += 3) {
          var bx = morphBase[v], by = morphBase[v + 1], bz = morphBase[v + 2];
          var wave = 1 + 0.06 * Math.sin(bx * 2.6 + t * 1.4) * Math.cos(by * 2.6 + t * 1.15);
          arr[v] = bx * wave;
          arr[v + 1] = by * wave;
          arr[v + 2] = bz * wave;
        }
        posAttr.needsUpdate = true;
        morphMesh.geometry.computeVertexNormals();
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
