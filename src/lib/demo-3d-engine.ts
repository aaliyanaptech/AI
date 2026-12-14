import { injectBeforeLastTag, safeJsonForScript } from "./security";

export type WebsiteDesignStyle = "3d_luxury" | "clean_editorial";

export type AnimationEngineId =
  | "morph_stage"
  | "motion_bento"
  | "scroll_story"
  | "spotlight_architect"
  | "ambient_silk";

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

export interface MorphSlideSpec {
  label: string;
  watermark: string;
  title: string;
  subtitle: string;
  basePrice: number;
  unitLabel: string;
  bgDark: string;
  bgLight: string;
  accent: string;
  highlight1: string;
  highlight2: string;
  turnaround: string;
}

export interface BeforeAfterSpec {
  title: string;
  beforeLabel: string;
  afterLabel: string;
  beforePoints: string[];
  afterPoints: string[];
}

export interface AiCreativeOverride {
  animationEngine?: AnimationEngineId;
  creativeReason?: string;
  paletteIndex?: number;
  defaultTheme?: "light" | "dark";
  layoutId?: LayoutArchetypeId;
  fontIndex?: number;
  bespokeHeadline?: string;
  bespokeSubheadline?: string;
  morphSlides?: MorphSlideSpec[];
  beforeAfter?: BeforeAfterSpec;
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
  animationEngine: AnimationEngineId;
  animationEngineName: string;
  creativeReason: string;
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
  bespokeHeadline?: string;
  bespokeSubheadline?: string;
  storyChapters: [string, string, string];
  interactiveWidgetTitle: string;
  interactiveWidgetSpec: string;
  brandTonePrompt: string;
  morphSlides: MorphSlideSpec[];
  beforeAfter: BeforeAfterSpec;
}

export interface AnimationEngineMeta {
  id: AnimationEngineId;
  name: string;
  shortBadge: string;
  bestFor: string;
  usesWebGL: boolean;
  promptBlueprint: string;
}

export const ANIMATION_ENGINE_META: Record<AnimationEngineId, AnimationEngineMeta> = {
  morph_stage: {
    id: "morph_stage",
    name: "Interactive Morphing Showcase",
    shortBadge: "Morph Stage (FROTH-Style)",
    bestFor:
      "Multi-product, visual, retail, bakery/cafe, embroidery/apparel, auto detailing, salon/spa, or package-based local businesses.",
    usesWebGL: false,
    promptBlueprint: `HERO MUST IMPLEMENT OUR INTERACTIVE MORPHING STAGE (FROTH-STYLE):
- Wrap the Hero in <section id="lf-3d-hero" data-lf-morph-stage class="relative min-h-[88vh] pt-24 pb-20 flex flex-col justify-center overflow-hidden transition-colors duration-700">.
- Inside it include:
  1) A giant subtle watermark word behind everything: <div data-lf-morph-watermark aria-hidden="true" class="pointer-events-none select-none absolute inset-0 flex items-center justify-center lf-font-display text-[17vw] font-black uppercase tracking-tighter opacity-[0.08] transition-all duration-700">WORD</div>
  2) A 12-col responsive grid (relative z-10 max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-8 items-center):
     - Left (lg:col-span-4): Active category eyebrow pill (<span data-lf-morph-badge>), bold headline (<h1 data-lf-morph-title class="lf-font-display text-4xl sm:text-5xl font-bold leading-[1.06]">), crisp description (<p data-lf-morph-desc>), and prominent rolling animated price (<div data-lf-morph-price class="text-4xl font-extrabold tracking-tight">$...</div> + <span data-lf-morph-unit>).
     - Center (lg:col-span-4): Spring-animated showcase card (<div data-lf-morph-center class="lf-glass-card rounded-3xl p-6 flex flex-col items-center justify-between gap-5 min-h-[300px]" data-tilt>) with a bold multi-element inline SVG visual (at least 110x110px with accent fills), a clean two-pill feature row BELOW the SVG (<span data-lf-morph-h1> and <span data-lf-morph-h2>), and turnaround pill (<span data-lf-morph-turnaround>). Keep pills neatly inside flex rows (never overlapping text).
     - Right (lg:col-span-4): Live interactive "Project Configurator" panel (.lf-glass-card rounded-3xl p-5 flex flex-col gap-4) with:
       * Tier toggle buttons (3 buttons with data-lf-morph-tier="1" / "1.25" / "1.55")
       * Quantity/Scope range input (<input type="range" data-lf-morph-qty min="1" max="100" value="25" /> + <span data-lf-morph-qty-label>)
       * Rush Priority checkbox/toggle (<input type="checkbox" data-lf-morph-rush />)
       * Live calculated total stacked neatly ABOVE the button (<div id="lf-estimate-summary" data-lf-morph-total class="text-base font-bold">...</div>)
       * Full-width CTA button on its own row (<button type="button" data-lf-apply-estimate class="lf-btn-primary w-full rounded-xl py-3 px-4 font-bold text-center whitespace-nowrap">Lock In Estimate</button>) — NEVER squeeze this button inline next to a wide total string!
  3) Bottom interactive switcher bar: Prev arrow (<button data-lf-morph-prev>), 4 circular color-ringed switcher pills (<button data-lf-morph-dot="0..3"> with short label), and Next arrow (<button data-lf-morph-next>).
- Our runtime automatically handles ALL color morphing, watermark sliding, spring centerpiece transitions, rolling price animations, customizer math, keyboard arrows, touch swipe, and pre-filling #contact textarea!`,
  },
  motion_bento: {
    id: "motion_bento",
    name: "Interactive Motion Bento UI",
    shortBadge: "Motion Bento (@CODE.XR-Style)",
    bestFor:
      "B2B services, tech/agencies, commercial contractors, logistics, high-review modern studios, and data-driven businesses.",
    usesWebGL: true,
    promptBlueprint: `HERO & SHOWCASE MUST IMPLEMENT INTERACTIVE MOTION BENTO UI (@CODE.XR STYLE):
- Hero (<section id="lf-3d-hero" class="lf-hero-3d-host pt-28 pb-24">): Asymmetric 12-col layout with crisp high-contrast typography on left (lg:col-span-6) and an interlocking 3-tile interactive Glass Bento Preview on right (lg:col-span-6) showing REAL business KPIs (rating/reviews if >0 or turnaround/quality metrics with data-counter), a sleek inline SVG area/sparkline chart with path attribute data-lf-draw-svg (auto-draws smoothly on scroll!), and animated progress bars with data-lf-bar="96%".
- Interactive Process / Capabilities section: MUST use data-lf-tab-group with a sleek horizontal tab pill bar (3-4 buttons with data-lf-tab="...") — our runtime injects a Framer-Motion-style sliding spring pill indicator that glides smoothly behind the active tab!
- Every Bento card uses class="lf-glass-card rounded-3xl" with data-tilt and data-reveal for magnetic 3D mouse-tilt + cursor spotlight glow.`,
  },
  scroll_story: {
    id: "scroll_story",
    name: "Editorial Scroll Storytelling",
    shortBadge: "Editorial Scroll Story",
    bestFor:
      "Boutique studios, hospitality, coffee/bakery, custom craft/monogramming, interior design, and brand-first luxury businesses.",
    usesWebGL: false,
    promptBlueprint: `HERO & STORY MUST IMPLEMENT EDITORIAL SCROLL CHOREOGRAPHY (APPLE / DAILY FOUR PACING):
- Hero (<section id="lf-3d-hero" class="pt-28 pb-24">): Monumental editorial typography with data-lf-kinetic on the main <h1> (our runtime animates every word smoothly upward out of a clean editorial mask!). Generous whitespace, refined hairline dividers, dual CTAs, and floating subtle data-parallax accent stat badges.
- Signature Sticky Scroll-Storytelling Section (<section data-lf-story-container class="relative py-24">):
  * 2-column desktop split (lg:grid-cols-12 gap-12):
  * Left column (lg:col-span-6 space-y-24): 3 substantial editorial story chapters (<article data-lf-story-step="0">, "1", "2") with oversized chapter numbers (01, 02, 03), rich narrative tailored to this business, and concrete client benefits.
  * Right column (lg:col-span-6): Sticky glass visual showcase (<div class="lg:sticky lg:top-28 lf-glass-card rounded-3xl p-8"> with a top progress track <div data-lf-story-progress class="h-1 rounded-full"> and 3 stacked visual cards <div data-lf-story-visual="0">, "1", "2" featuring crisp custom inline SVG illustrations/metrics). As visitors scroll past Chapters 01 -> 02 -> 03, our runtime smoothly cross-fades & scales the sticky showcase automatically!
- Include ONE dramatic contrast band mid-page (class="lf-contrast-dark bg-slate-950 text-white py-20") for warm light-to-dark editorial pacing.`,
  },
  spotlight_architect: {
    id: "spotlight_architect",
    name: "Architectural Precision + Before/After",
    shortBadge: "Before/After Precision",
    bestFor:
      "Roofing, remodeling, construction, landscaping, restoration, auto repair/detailing, cosmetic dental, and visual transformation trades.",
    usesWebGL: true,
    promptBlueprint: `HERO & SHOWCASE MUST IMPLEMENT ARCHITECTURAL PRECISION + DRAGGABLE BEFORE/AFTER SLIDER:
- Hero (<section id="lf-3d-hero" class="lf-hero-3d-host pt-28 pb-24">): Bold architectural split hero over our subtle 3D blueprint perspective horizon wave, paired with magnetic CTAs (data-lf-magnetic + .lf-btn-primary) and crisp local authority metrics.
- Signature Interactive Draggable Before / After Transformation Section:
  * Build a crisp visual comparison container with data-lf-compare class="relative rounded-3xl overflow-hidden select-none cursor-ew-resize border border-[var(--lf-border)] min-h-[340px] sm:min-h-[380px]":
    - Base layer (AFTER — Upgraded Result): <div class="p-8 sm:p-10 h-full flex flex-col justify-between" style="background:linear-gradient(135deg,var(--lf-bg-elevated),color-mix(in srgb,var(--lf-accent) 16%,var(--lf-bg)))"> showing the crisp AFTER label, bold transformation headline, inline SVG visual diagram/checklist of the upgraded result, and verified outcomes.
    - Clipped top layer (BEFORE — Legacy / Unfinished State): <div data-lf-compare-before class="absolute inset-0 p-8 sm:p-10 flex flex-col justify-between bg-zinc-900 text-zinc-200"> showing the BEFORE label, typical client frustrations / old-site or old-condition pain points, and contrast checklist.
    - Divider & draggable handle: <div data-lf-compare-handle class="absolute top-0 bottom-0 w-0.5 bg-white/80 z-20 pointer-events-none" style="left:52%"><div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full lf-btn-primary flex items-center justify-center font-bold shadow-xl">&#8596;</div></div>
  * Our runtime automatically powers butter-smooth mouse drag, touch swipe, click-to-jump, keyboard arrows, and an inviting first-view peek animation!`,
  },
  ambient_silk: {
    id: "ambient_silk",
    name: "Calm Ambient Luxury Motion",
    shortBadge: "Calm Ambient Luxury",
    bestFor:
      "Dental/medical clinics, medspas, skincare/wellness, law firms, real estate advisory, accounting, and private-client executive firms.",
    usesWebGL: true,
    promptBlueprint: `HERO & EXPERIENCE MUST IMPLEMENT CALM AMBIENT LUXURY MOTION:
- Hero (<section id="lf-3d-hero" class="lf-hero-3d-host pt-28 pb-24">): Serene, unhurried editorial spacing over our silky low-opacity 3D light-wave/liquid-pearl ambient backdrop. Put data-lf-kinetic on the main <h1> for calm masked line/word reveals, subtle data-lf-magnetic on the primary consultation CTA, and refined trust credentials (board/local experience, response guarantee, or verified Google reviews if >0).
- Focus on understated executive elegance: generous whitespace, crisp hairline dividers, smooth interactive tabbed Care/Advisory Process (data-lf-tab-group), subtle floating glass cards (.lf-glass-card), and a serene Consultation Planner.`,
  },
};

function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export const FONT_PAIRINGS: FontPairing[] = [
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

export const LAYOUT_ARCHETYPES: LayoutArchetype[] = [
  {
    id: "editorial_split",
    name: "Asymmetric Editorial Split",
    heroInstructions:
      "12-col asymmetric split hero: left 7 cols oversized editorial headline + value pitch + dual CTAs; right 5 cols bespoke real-business showcase card (turnaround/quality proof + quick highlights — strictly real business content).",
    sectionRhythmInstructions:
      "Alternate airy editorial typography sections with 2-col feature spotlights, 4 tailored service cards, and a clean split contact section.",
  },
  {
    id: "bento_studio",
    name: "Modern Motion Bento Grid",
    heroInstructions:
      "Crisp hero header paired directly with an interlocking 3-tile Glass Bento preview (verified trust metric, inline SVG sparkline chart with data-lf-draw-svg, and availability badge).",
    sectionRhythmInstructions:
      "Architectural Bento grid for services (1 wide featured tile + 3 crisp tiles), sliding-pill interactive tabs, and card-framed estimator.",
  },
  {
    id: "centered_luxury",
    name: "Monumental Centered Storytelling",
    heroInstructions:
      "Centered display hero with refined eyebrow pill, dramatic 2-line display headline (5xl-7xl), concise subheadline, centered dual CTAs, and sleek 3-column glass highlight deck below.",
    sectionRhythmInstructions:
      "Centered editorial section headers with generous breathing room, chapter showcase, and clean 2x2 service grid.",
  },
  {
    id: "swiss_editorial",
    name: "Swiss Minimalist Agency",
    heroInstructions:
      "Fine hairline rules, oversized left-aligned display headline spanning container width, paired with a bottom split strip (mission left, CTAs & local address right).",
    sectionRhythmInstructions:
      "Numbered editorial service showcase (01, 02, 03, 04) with fine borders, generous whitespace, and smooth hover elevation.",
  },
  {
    id: "contrast_band",
    name: "Light-to-Dark Editorial Contrast",
    heroInstructions:
      "Crisp luminous opening hero leading smoothly into a dramatic full-bleed dark contrast showcase band mid-page (class='lf-contrast-dark bg-slate-950 text-white') for the signature craft/process story.",
    sectionRhythmInstructions:
      "Dramatic light-to-dark-to-light visual pacing keeping visitors scrolling naturally into the interactive estimator.",
  },
  {
    id: "kinetic_modern",
    name: "Interactive Above-The-Fold Studio",
    heroInstructions:
      "High-conversion split hero with bold display headline + local trust badge on left and an interactive quick-explorer or live configurator panel right above the fold.",
    sectionRhythmInstructions:
      "Razor-sharp conversion rhythm: compact KPI bar, visual showcase, interactive estimator, and split booking form.",
  },
];

export const PALETTE_LIBRARY: Record<NicheDesignProfile["nicheId"], PaletteVariant[]> = {
  craft: [
    {
      name: "Atelier Ivory & Forest Emerald",
      defaultTheme: "light",
      light: {
        bg: "#f8f6f1",
        bgElevated: "#ffffff",
        surface: "rgba(255, 255, 255, 0.88)",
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
        surface: "rgba(17, 25, 45, 0.78)",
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
        surface: "rgba(255, 255, 255, 0.90)",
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
  preferredEngines: AnimationEngineId[];
  preferredScenes: RefinedSceneType[];
  headlineAngles: string[];
  storyChapters: [string, string, string];
  interactiveWidgetTitle: string;
  interactiveWidgetSpec: string;
  brandTonePrompt: string;
  defaultMorphSlides: MorphSlideSpec[];
  defaultBeforeAfter: BeforeAfterSpec;
}

const NICHE_BLUEPRINTS: Record<NicheDesignProfile["nicheId"], NicheCopyBlueprint> = {
  construction: {
    preferredEngines: ["spotlight_architect", "motion_bento", "scroll_story"],
    preferredScenes: ["blueprint_grid", "glass_facets", "orbital_rings"],
    headlineAngles: [
      "Lead with durability, transparent written estimates, and zero-surprise project timelines.",
      "Lead with local craftsmanship pride, licensed & insured peace of mind, and rapid scheduling.",
      "Lead with architectural transformation, long-term property value, and direct owner accountability.",
    ],
    storyChapters: ["01 / SITE INSPECTION", "02 / PRECISION EXECUTION", "03 / LONG-TERM WARRANTY"],
    interactiveWidgetTitle: "Instant Project Scope & Estimate Calculator",
    interactiveWidgetSpec:
      "Build a live interactive JavaScript Project Scope Estimator tailored to this trade (3 clickable project types, property size/scope slider, standard vs priority timeline toggle) updating #lf-estimate-summary live with a data-lf-apply-estimate button pre-filling #contact textarea.",
    brandTonePrompt:
      "Authoritative, dependable craftsman aesthetic — clean structural hierarchy, zero hype, transparent pricing clarity, and prominent click-to-call & estimate CTAs.",
    defaultMorphSlides: [
      {
        label: "Full Replacement",
        watermark: "REPLACE",
        title: "Architectural System Upgrade",
        subtitle: "Complete tear-off, reinforced underlayment, and long-term manufacturer warranty.",
        basePrice: 8400,
        unitLabel: "est. turnkey project",
        bgDark: "#0b131e",
        bgLight: "#f4f7fb",
        accent: "#f59e0b",
        highlight1: "25-Yr Warranty",
        highlight2: "2-Day Install",
        turnaround: "2–3 Days",
      },
      {
        label: "Storm & Repair",
        watermark: "RESTORE",
        title: "Rapid Structural Restoration",
        subtitle: "Same-week diagnostics, photo documentation, and watertight precision repairs.",
        basePrice: 1450,
        unitLabel: "est. service package",
        bgDark: "#14100b",
        bgLight: "#faf6f0",
        accent: "#ea580c",
        highlight1: "48h Dispatch",
        highlight2: "Photo Report",
        turnaround: "24–48 Hrs",
      },
      {
        label: "Commercial",
        watermark: "COMMERCIAL",
        title: "Commercial Grade Durability",
        subtitle: "Low-disruption crew scheduling and preventive maintenance contracts.",
        basePrice: 14500,
        unitLabel: "starting commercial scope",
        bgDark: "#091512",
        bgLight: "#f3faf7",
        accent: "#10b981",
        highlight1: "Licensed Crew",
        highlight2: "Zero Downtime",
        turnaround: "Scheduled",
      },
      {
        label: "Inspection",
        watermark: "INSPECT",
        title: "21-Point Preventative Audit",
        subtitle: "Thermal & structural assessment with an itemized priority report.",
        basePrice: 249,
        unitLabel: "credited toward work",
        bgDark: "#0e111a",
        bgLight: "#f6f7fb",
        accent: "#38bdf8",
        highlight1: "Full Photos",
        highlight2: "Same Week",
        turnaround: "1 Visit",
      },
    ],
    defaultBeforeAfter: {
      title: "See the Transformation Difference",
      beforeLabel: "BEFORE · AGING & UNPROTECTED",
      afterLabel: "AFTER · PRECISION UPGRADE",
      beforePoints: [
        "Hidden wear, leaks, and climbing energy bills",
        "Vague contractor quotes with surprise add-ons",
        "Slow scheduling and messy job sites",
      ],
      afterPoints: [
        "Engineered weatherproof finish built to last decades",
        "Itemized transparent estimate locked before work begins",
        "Spotless daily cleanup and written workmanship guarantee",
      ],
    },
  },
  medical: {
    preferredEngines: ["ambient_silk", "scroll_story", "spotlight_architect"],
    preferredScenes: ["liquid_pearl", "silk_wave", "orbital_rings"],
    headlineAngles: [
      "Lead with calm, comfort-first clinical precision and same-week patient scheduling.",
      "Lead with modern diagnostics, gentle personalized care, and transparent treatment plans.",
      "Lead with lasting confidence, trusted local specialists, and stress-free visits.",
    ],
    storyChapters: ["01 / DIGITAL ASSESSMENT", "02 / GENTLE CARE", "03 / EFFORTLESS VISITS"],
    interactiveWidgetTitle: "Interactive Visit & Care Plan Planner",
    interactiveWidgetSpec:
      "Build a clean interactive JavaScript Visit & Care Planner (clickable treatment goals, new vs returning patient selector, preferred visit window) updating #lf-estimate-summary live with a data-lf-apply-estimate button pre-filling #contact textarea.",
    brandTonePrompt:
      "Calm, reassuring, boutique clinical elegance — generous breathing space, serene typography, verified patient trust, and frictionless booking.",
    defaultMorphSlides: [
      {
        label: "Consultation",
        watermark: "ASSESS",
        title: "Comprehensive Digital Exam",
        subtitle: "3D diagnostic imaging and a calm, unhurried personalized care plan.",
        basePrice: 149,
        unitLabel: "new patient visit",
        bgDark: "#071519",
        bgLight: "#f2fbfb",
        accent: "#14b8a6",
        highlight1: "3D Imaging",
        highlight2: "Same-Week",
        turnaround: "45 Min",
      },
      {
        label: "Cosmetic",
        watermark: "RADIANCE",
        title: "Aesthetic Enhancement Plan",
        subtitle: "Natural, tailored refinements designed around your unique harmony.",
        basePrice: 650,
        unitLabel: "starting tailored plan",
        bgDark: "#14110c",
        bgLight: "#fbf8f3",
        accent: "#d97706",
        highlight1: "Natural Look",
        highlight2: "Zero Rush",
        turnaround: "1–2 Visits",
      },
      {
        label: "Restorative",
        watermark: "RESTORE",
        title: "Precision Restorative Care",
        subtitle: "Long-lasting biocompatible solutions focused on comfort and strength.",
        basePrice: 1200,
        unitLabel: "flexible payment options",
        bgDark: "#081220",
        bgLight: "#f3f8fe",
        accent: "#38bdf8",
        highlight1: "Gentle Care",
        highlight2: "Financing",
        turnaround: "Custom",
      },
      {
        label: "Preventive",
        watermark: "WELLNESS",
        title: "Ongoing Preventive Membership",
        subtitle: "Year-round maintenance visits with transparent member savings.",
        basePrice: 45,
        unitLabel: "per month",
        bgDark: "#081710",
        bgLight: "#f2fbf6",
        accent: "#22c55e",
        highlight1: "No Surprises",
        highlight2: "Priority Slot",
        turnaround: "Ongoing",
      },
    ],
    defaultBeforeAfter: {
      title: "The Modern Patient Experience",
      beforeLabel: "TRADITIONAL CLINIC FRICTION",
      afterLabel: "MODERN COMFORT-FIRST CARE",
      beforePoints: [
        "Phone tag, paper clipboards, and unpredictable wait times",
        "Unclear out-of-pocket costs until after the visit",
        "Rushed 10-minute appointments",
      ],
      afterPoints: [
        "Instant online scheduling and clear pre-visit estimates",
        "Gentle digital diagnostics with visual walk-throughs",
        "Calm, private, unhurried care tailored to you",
      ],
    },
  },
  craft: {
    preferredEngines: ["morph_stage", "scroll_story", "motion_bento"],
    preferredScenes: ["silk_wave", "orbital_rings", "glass_facets"],
    headlineAngles: [
      "Lead with tactile craftsmanship, vibrant lasting detail, and fast local studio turnaround.",
      "Lead with brand-elevating custom apparel & signage for local teams, businesses, and events.",
      "Lead with small-batch flexibility paired with commercial-grade consistency and in-house proofing.",
      "Lead with bespoke customization, crisp stitching/print quality, and dependable delivery dates.",
    ],
    storyChapters: [
      "01 / PREMIUM BLANKS & THREADS",
      "02 / IN-HOUSE STUDIO PROOFING",
      "03 / ON-TIME LOCAL DELIVERY",
    ],
    interactiveWidgetTitle: "Live Custom Order & Volume Estimator",
    interactiveWidgetSpec:
      "Build a working interactive JavaScript Custom Order Estimator (clickable item options, quantity slider 12–250 with volume tiers, standard vs rush toggle) updating #lf-estimate-summary live with a data-lf-apply-estimate button pre-filling #contact textarea.",
    brandTonePrompt:
      "Tactile boutique design-studio elegance — refined editorial spacing, real attention to garment/craft detail, crisp typography, and zero cheesy clutter.",
    defaultMorphSlides: [
      {
        label: "Embroidered Polos",
        watermark: "POLOS",
        title: "Signature Team Polos",
        subtitle: "High-density multi-head stitching on breathable performance and piqué blanks.",
        basePrice: 22,
        unitLabel: "per piece (24+ qty)",
        bgDark: "#081713",
        bgLight: "#f2faf7",
        accent: "#10b981",
        highlight1: "No Fade Thread",
        highlight2: "Free Proof",
        turnaround: "5 Days",
      },
      {
        label: "Custom Caps",
        watermark: "CAPS",
        title: "3D Puff & Patch Headwear",
        subtitle: "Structured Richardson & studio caps finished with crisp raised embroidery.",
        basePrice: 18,
        unitLabel: "per cap (24+ qty)",
        bgDark: "#0a1122",
        bgLight: "#f3f6fc",
        accent: "#3b82f6",
        highlight1: "3D Puff Stitch",
        highlight2: "Custom Patches",
        turnaround: "5 Days",
      },
      {
        label: "Screen Print",
        watermark: "APPAREL",
        title: "Soft-Hand Tees & Hoodies",
        subtitle: "Vibrant multi-color inks on heavyweight cotton for events, crews, and merch.",
        basePrice: 14,
        unitLabel: "per garment (36+ qty)",
        bgDark: "#1a0c12",
        bgLight: "#fcf3f6",
        accent: "#e11d48",
        highlight1: "Heavyweight",
        highlight2: "Bulk Tiers",
        turnaround: "4–6 Days",
      },
      {
        label: "Signs & Merch",
        watermark: "BRANDING",
        title: "Banners, Decals & Promo",
        subtitle: "Cohesive trade-show displays, storefront vinyl, and branded client gifts.",
        basePrice: 195,
        unitLabel: "starting studio kit",
        bgDark: "#19110a",
        bgLight: "#fdf7f1",
        accent: "#ea580c",
        highlight1: "Color Matched",
        highlight2: "Local Pickup",
        turnaround: "3–5 Days",
      },
    ],
    defaultBeforeAfter: {
      title: "Why Local Brands Upgrade With Us",
      beforeLabel: "GENERIC ONLINE BULK SITES",
      afterLabel: "LOCAL STUDIO CRAFTSMANSHIP",
      beforePoints: [
        "Off-color logos, crooked stitching, and thin blanks",
        "Zero local proofing before 100 pieces ship",
        "Missed event deadlines with no one to call",
      ],
      afterPoints: [
        "Physical thread/ink color matching and in-house QC",
        "Crisp stitch density on premium heavyweight blanks",
        "Guaranteed local pickup or direct delivery on schedule",
      ],
    },
  },
  hospitality: {
    preferredEngines: ["morph_stage", "scroll_story", "ambient_silk"],
    preferredScenes: ["silk_wave", "liquid_pearl", "orbital_rings"],
    headlineAngles: [
      "Lead with fresh daily craft, unforgettable atmosphere, and effortless table/catering booking.",
      "Lead with signature local favorites, handcrafted quality, and warm neighborhood hospitality.",
      "Lead with elevated sensory experience, curated menus/services, and easy group reservations.",
    ],
    storyChapters: ["01 / FRESH DAILY CRAFT", "02 / CURATED EXPERIENCE", "03 / EFFORTLESS BOOKING"],
    interactiveWidgetTitle: "Interactive Booking & Package Estimator",
    interactiveWidgetSpec:
      "Build a working interactive JavaScript Booking/Catering Configurator (package/menu tiers, guest/order slider, timing preference) updating #lf-estimate-summary live with a data-lf-apply-estimate button pre-filling #contact textarea.",
    brandTonePrompt:
      "Warm, sensory editorial storytelling — refined culinary/hospitality typography, appetizing clarity, and prominent Reserve/Order actions.",
    defaultMorphSlides: [
      {
        label: "Signature Box",
        watermark: "SIGNATURE",
        title: "Handcrafted Daily Favorites",
        subtitle: "Small-batch creations made fresh every morning with locally sourced ingredients.",
        basePrice: 28,
        unitLabel: "curated tasting box",
        bgDark: "#170e09",
        bgLight: "#fdf7f0",
        accent: "#d97706",
        highlight1: "Made Fresh",
        highlight2: "Local Craft",
        turnaround: "Same Day",
      },
      {
        label: "Event Catering",
        watermark: "CATERING",
        title: "Private & Office Spreads",
        subtitle: "Effortless presentation-ready platters tailored for meetings and celebrations.",
        basePrice: 240,
        unitLabel: "serves 15–20 guests",
        bgDark: "#0b1610",
        bgLight: "#f4faf5",
        accent: "#16a34a",
        highlight1: "Setup Ready",
        highlight2: "Custom Menu",
        turnaround: "24h Notice",
      },
      {
        label: "Seasonal Menu",
        watermark: "SEASONAL",
        title: "Limited Chef Editions",
        subtitle: "Rotating weekly pairings crafted around peak seasonal flavors.",
        basePrice: 18,
        unitLabel: "per seasonal pairing",
        bgDark: "#1a0c10",
        bgLight: "#fdf2f5",
        accent: "#e11d48",
        highlight1: "Limited Run",
        highlight2: "Fan Favorite",
        turnaround: "Daily",
      },
      {
        label: "VIP Booking",
        watermark: "RESERVE",
        title: "Group Tables & Hosting",
        subtitle: "Warm atmosphere, dedicated service, and custom pre-fixe experiences.",
        basePrice: 45,
        unitLabel: "per guest package",
        bgDark: "#12101a",
        bgLight: "#f7f5fc",
        accent: "#7c3aed",
        highlight1: "Private Area",
        highlight2: "Dedicated Host",
        turnaround: "Instant Hold",
      },
    ],
    defaultBeforeAfter: {
      title: "Elevated Local Hospitality",
      beforeLabel: "STANDARD TAKEOUT EXPERIENCE",
      afterLabel: "HANDCRAFTED SIGNATURE EXPERIENCE",
      beforePoints: [
        "Generic mass-produced menus with zero personality",
        "Confusing ordering and slow group inquiry replies",
        "Inconsistent freshness during peak hours",
      ],
      afterPoints: [
        "Small-batch freshness crafted with care every day",
        "Instant online table reservations and catering quotes",
        "Warm neighborhood hospitality guests come back for",
      ],
    },
  },
  realestate: {
    preferredEngines: ["ambient_silk", "scroll_story", "motion_bento"],
    preferredScenes: ["glass_facets", "blueprint_grid", "orbital_rings"],
    headlineAngles: [
      "Lead with local market mastery, private-client discretion, and decisive representation.",
      "Lead with strategic advisory clarity, proven client advocacy, and transparent next steps.",
      "Lead with tailored guidance, deep local expertise, and responsive communication.",
    ],
    storyChapters: ["01 / STRATEGIC DISCOVERY", "02 / BESPOKE STRATEGY", "03 / DECISIVE RESULTS"],
    interactiveWidgetTitle: "Interactive Advisory & Consultation Planner",
    interactiveWidgetSpec:
      "Build a clean interactive JavaScript Consultation Scope Planner (service focus chips, timeline selector, scope slider) updating #lf-estimate-summary live with a data-lf-apply-estimate button pre-filling #contact textarea.",
    brandTonePrompt:
      "Executive, discreet, architectural luxury — crisp alignment, authoritative serif/sans typography, refined contrast, and zero flashy gimmicks.",
    defaultMorphSlides: [
      {
        label: "Advisory",
        watermark: "ADVISORY",
        title: "Private Client Strategy",
        subtitle: "Dedicated representation grounded in hyper-local data and calm negotiation.",
        basePrice: 0,
        unitLabel: "complimentary discovery",
        bgDark: "#080e1a",
        bgLight: "#f4f7fc",
        accent: "#d4af37",
        highlight1: "Direct Partner",
        highlight2: "Confidential",
        turnaround: "24h Reply",
      },
      {
        label: "Valuation",
        watermark: "VALUE",
        title: "Precision Market Assessment",
        subtitle: "Clear comparative insights and positioning roadmap tailored to your goals.",
        basePrice: 0,
        unitLabel: "tailored briefing",
        bgDark: "#071512",
        bgLight: "#f3faf7",
        accent: "#059669",
        highlight1: "Live Comps",
        highlight2: "Action Plan",
        turnaround: "48 Hours",
      },
      {
        label: "Execution",
        watermark: "CLOSING",
        title: "End-to-End Representation",
        subtitle: "Seamless coordination from initial evaluation through final closing.",
        basePrice: 0,
        unitLabel: "transparent fee structure",
        bgDark: "#12101a",
        bgLight: "#f7f6fc",
        accent: "#4f46e5",
        highlight1: "Full Oversight",
        highlight2: "Clear Terms",
        turnaround: "Dedicated",
      },
      {
        label: "Retainer",
        watermark: "PARTNER",
        title: "Ongoing Executive Counsel",
        subtitle: "Year-round strategic support for families, portfolios, and businesses.",
        basePrice: 0,
        unitLabel: "custom engagement",
        bgDark: "#16110a",
        bgLight: "#fcf9f2",
        accent: "#b45309",
        highlight1: "Priority Access",
        highlight2: "Proactive",
        turnaround: "Year-Round",
      },
    ],
    defaultBeforeAfter: {
      title: "Clarity vs Complexity",
      beforeLabel: "FRAGMENTED ADVICE",
      afterLabel: "STRATEGIC PRIVATE REPRESENTATION",
      beforePoints: [
        "Slow responses and hand-offs to junior staff",
        "Confusing jargon with opaque timelines",
        "Reactive decisions instead of proactive strategy",
      ],
      afterPoints: [
        "Direct senior-level communication and clear milestones",
        "Data-backed positioning tailored to local market nuances",
        "Calm, disciplined execution from discovery to completion",
      ],
    },
  },
  automotive: {
    preferredEngines: ["morph_stage", "spotlight_architect", "motion_bento"],
    preferredScenes: ["orbital_rings", "blueprint_grid", "glass_facets"],
    headlineAngles: [
      "Lead with showroom-grade precision, certified technicians, and same-week bay booking.",
      "Lead with lasting vehicle protection, transparent packages, and honest turnaround times.",
      "Lead with obsessive attention to finish and reliability backed by local trust.",
    ],
    storyChapters: ["01 / FULL INSPECTION", "02 / PRECISION SERVICE", "03 / SHOWROOM HANDOFF"],
    interactiveWidgetTitle: "Vehicle Tier & Service Package Configurator",
    interactiveWidgetSpec:
      "Build a working interactive JavaScript Vehicle Package Configurator (Coupe/Sedan, SUV, Truck/Exotic chips + package toggles) updating #lf-estimate-summary live with a data-lf-apply-estimate button pre-filling #contact textarea.",
    brandTonePrompt:
      "Crisp automotive showroom precision — clean contrast, telemetry-inspired spacing, transparent packages, and instant bay booking.",
    defaultMorphSlides: [
      {
        label: "Ceramic Coat",
        watermark: "CERAMIC",
        title: "5-Year Glass Shield Protection",
        subtitle: "Multi-stage paint decontamination, machine gloss refinement, and hydrophobic ceramic armor.",
        basePrice: 899,
        unitLabel: "starting sedan package",
        bgDark: "#14090b",
        bgLight: "#fdf4f5",
        accent: "#ef4444",
        highlight1: "5-Yr Gloss",
        highlight2: "Hydrophobic",
        turnaround: "2 Days",
      },
      {
        label: "Paint Correction",
        watermark: "POLISH",
        title: "Swirl & Mirror Restoration",
        subtitle: "Precision multi-step compounding restoring deep liquid reflection.",
        basePrice: 549,
        unitLabel: "2-stage correction",
        bgDark: "#08121f",
        bgLight: "#f2f7fd",
        accent: "#0ea5e9",
        highlight1: "90%+ Clarity",
        highlight2: "LED Inspected",
        turnaround: "1–2 Days",
      },
      {
        label: "Full Detail",
        watermark: "SHOWROOM",
        title: "Interior & Exterior Reset",
        subtitle: "Steam sanitization, leather conditioning, and crisp exterior protection.",
        basePrice: 279,
        unitLabel: "complete reset",
        bgDark: "#151108",
        bgLight: "#fdf9f0",
        accent: "#f59e0b",
        highlight1: "Deep Steam",
        highlight2: "Same Day",
        turnaround: "4–5 Hrs",
      },
      {
        label: "PPF & Tint",
        watermark: "ARMOR",
        title: "Rock-Chip & UV Defense",
        subtitle: "Self-healing clear bra film and ceramic heat-rejection window tint.",
        basePrice: 1290,
        unitLabel: "front-end package",
        bgDark: "#081612",
        bgLight: "#f2fbf8",
        accent: "#10b981",
        highlight1: "Self-Healing",
        highlight2: "99% UV Block",
        turnaround: "2 Days",
      },
    ],
    defaultBeforeAfter: {
      title: "Drag to See the Showroom Transformation",
      beforeLabel: "BEFORE · SWIRLS & OXIDATION",
      afterLabel: "AFTER · MIRROR CERAMIC FINISH",
      beforePoints: [
        "Automated car-wash swirl marks and dull clear coat",
        "Water spots, road tar, and faded trim",
        "Zero UV protection against harsh sun",
      ],
      afterPoints: [
        "Deep optical mirror gloss under direct sunlight",
        "Hydrophobic ceramic shield repelling dirt & grime",
        "Protected resale value with warranty coverage",
      ],
    },
  },
  tech: {
    preferredEngines: ["motion_bento", "scroll_story", "ambient_silk"],
    preferredScenes: ["constellation_mesh", "blueprint_grid", "orbital_rings"],
    headlineAngles: [
      "Lead with measurable operational speed, clear ROI, and frictionless onboarding.",
      "Lead with modern engineering reliability, transparent deliverables, and dedicated partner support.",
      "Lead with scalable systems built cleanly around real business outcomes.",
    ],
    storyChapters: ["01 / SYSTEM AUDIT", "02 / RAPID EXECUTION", "03 / MEASURABLE SCALE"],
    interactiveWidgetTitle: "Interactive Scope & ROI Preview Calculator",
    interactiveWidgetSpec:
      "Build a sleek @CODE.XR-inspired interactive Scope & ROI Calculator (plan/service chips + team/volume slider + inline SVG trend chart) updating #lf-estimate-summary live with a data-lf-apply-estimate button pre-filling #contact textarea.",
    brandTonePrompt:
      "Ultra-crisp modern product design (Linear / Raycast / @CODE.XR caliber) — clean Bento spacing, sharp data hierarchy, zero buzzword bloat.",
    defaultMorphSlides: [
      {
        label: "Growth Core",
        watermark: "GROWTH",
        title: "Full-Stack Digital Engine",
        subtitle: "High-converting digital presence paired with measurable lead pipelines.",
        basePrice: 2400,
        unitLabel: "project sprint",
        bgDark: "#090b1b",
        bgLight: "#f4f6fd",
        accent: "#6366f1",
        highlight1: "Fast Launch",
        highlight2: "Live Analytics",
        turnaround: "2 Weeks",
      },
      {
        label: "Automation",
        watermark: "AUTOMATE",
        title: "Workflow & CRM Velocity",
        subtitle: "Eliminate repetitive manual admin with dependable connected systems.",
        basePrice: 1850,
        unitLabel: "custom integration",
        bgDark: "#071612",
        bgLight: "#f2fbf8",
        accent: "#10b981",
        highlight1: "Zero Busywork",
        highlight2: "99.9% Uptime",
        turnaround: "10 Days",
      },
      {
        label: "Advisory",
        watermark: "SCALE",
        title: "Dedicated Technical Partner",
        subtitle: "Ongoing optimization, security oversight, and priority roadmap execution.",
        basePrice: 1500,
        unitLabel: "per month",
        bgDark: "#08141c",
        bgLight: "#f2f9fd",
        accent: "#0ea5e9",
        highlight1: "Priority SLA",
        highlight2: "Monthly ROI",
        turnaround: "Ongoing",
      },
      {
        label: "Audit",
        watermark: "AUDIT",
        title: "Architecture & Speed Audit",
        subtitle: "Pinpoint bottlenecks and receive a prioritized 90-day execution blueprint.",
        basePrice: 490,
        unitLabel: "fixed diagnostic",
        bgDark: "#151008",
        bgLight: "#fdf9f2",
        accent: "#f59e0b",
        highlight1: "Full Report",
        highlight2: "48h Delivery",
        turnaround: "48 Hours",
      },
    ],
    defaultBeforeAfter: {
      title: "Operational Velocity Upgrade",
      beforeLabel: "LEGACY MANUAL WORKFLOWS",
      afterLabel: "AUTOMATED MODERN INFRASTRUCTURE",
      beforePoints: [
        "Disconnected spreadsheets and slow response times",
        "Invisible pipeline performance and missed leads",
        "High maintenance overhead",
      ],
      afterPoints: [
        "Unified automated workflows with live KPI visibility",
        "Sub-second speed and clean scalable architecture",
        "Predictable monthly ROI and zero guesswork",
      ],
    },
  },
  universal: {
    preferredEngines: ["motion_bento", "morph_stage", "scroll_story", "spotlight_architect", "ambient_silk"],
    preferredScenes: ["silk_wave", "glass_facets", "orbital_rings", "constellation_mesh"],
    headlineAngles: [
      "Lead with trusted local expertise, rapid response times, and transparent pricing.",
      "Lead with modern customer experience, dependable local service, and clear next steps.",
      "Lead with tailored quality built specifically for local homes and businesses.",
    ],
    storyChapters: ["01 / CLEAR CONSULTATION", "02 / TAILORED EXECUTION", "03 / LASTING TRUST"],
    interactiveWidgetTitle: "Interactive Service & Instant Quote Estimator",
    interactiveWidgetSpec:
      "Build a clean working JavaScript Service & Quote Estimator (3 clickable service options, scope slider, timeline toggle) updating #lf-estimate-summary live with a data-lf-apply-estimate button pre-filling #contact textarea.",
    brandTonePrompt:
      "Clean, modern boutique agency craftsmanship — generous spacing, tailored visual identity, authentic local authority, and effortless lead capture.",
    defaultMorphSlides: [
      {
        label: "Essential",
        watermark: "ESSENTIAL",
        title: "Core Local Service Package",
        subtitle: "Dependable everyday excellence backed by transparent upfront pricing.",
        basePrice: 199,
        unitLabel: "starting package",
        bgDark: "#081512",
        bgLight: "#f2faf7",
        accent: "#10b981",
        highlight1: "Fast Booking",
        highlight2: "Local Pros",
        turnaround: "Same Week",
      },
      {
        label: "Signature",
        watermark: "SIGNATURE",
        title: "Complete Premium Care",
        subtitle: "Our most popular full-scope option with priority support and warranty.",
        basePrice: 449,
        unitLabel: "complete package",
        bgDark: "#0a1020",
        bgLight: "#f4f6fc",
        accent: "#3b82f6",
        highlight1: "Most Popular",
        highlight2: "Guaranteed",
        turnaround: "Priority",
      },
      {
        label: "Commercial",
        watermark: "BUSINESS",
        title: "Tailored Business Accounts",
        subtitle: "Flexible recurring schedules and dedicated account coordination.",
        basePrice: 899,
        unitLabel: "custom scope",
        bgDark: "#17110a",
        bgLight: "#fdf8f1",
        accent: "#f59e0b",
        highlight1: "Volume Rates",
        highlight2: "Dedicated Rep",
        turnaround: "Scheduled",
      },
      {
        label: "Express",
        watermark: "EXPRESS",
        title: "Rapid Priority Turnaround",
        subtitle: "Fast-track scheduling when timing matters most.",
        basePrice: 299,
        unitLabel: "priority dispatch",
        bgDark: "#150a14",
        bgLight: "#fcf3fb",
        accent: "#a855f7",
        highlight1: "24–48h Slot",
        highlight2: "Direct Line",
        turnaround: "24–48 Hrs",
      },
    ],
    defaultBeforeAfter: {
      title: "The Local Standard Upgraded",
      beforeLabel: "TYPICAL LOCAL EXPERIENCE",
      afterLabel: "MODERN CLIENT-FIRST SERVICE",
      beforePoints: [
        "Slow callbacks and unclear pricing ranges",
        "Hard-to-navigate mobile websites",
        "Inconsistent communication on delivery dates",
      ],
      afterPoints: [
        "Instant online scope estimates and quick confirmation",
        "Transparent local team you can call directly",
        "Reliable on-time service backed by real local pride",
      ],
    },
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

export function detectNicheId(input: {
  category?: string | null;
  businessName?: string | null;
  businessDescription?: string | null;
}): NicheDesignProfile["nicheId"] {
  const haystack = [input.category ?? "", input.businessName ?? "", input.businessDescription ?? ""]
    .join(" ")
    .toLowerCase();
  for (const rule of NICHE_RULES) {
    if (rule.pattern.test(haystack)) return rule.id;
  }
  return "universal";
}

export function getNicheCreativeMenu(input: {
  category?: string | null;
  businessName?: string | null;
  city?: string | null;
  businessDescription?: string | null;
}) {
  const nicheId = detectNicheId(input);
  const palettes = PALETTE_LIBRARY[nicheId];
  const blueprint = NICHE_BLUEPRINTS[nicheId];
  const seedKey = `${(input.businessName ?? "").trim().toLowerCase()}|${(input.city ?? "").trim().toLowerCase()}|${(input.category ?? "").trim().toLowerCase()}`;
  const h1 = hashString(seedKey);
  const h2 = hashString(`${seedKey}::engine`);
  const suggestedEngine = blueprint.preferredEngines[h2 % blueprint.preferredEngines.length];
  const suggestedPaletteIndex = h1 % palettes.length;
  return {
    nicheId,
    palettes: palettes.map((p, idx) => ({ index: idx, name: p.name, defaultTheme: p.defaultTheme })),
    layouts: LAYOUT_ARCHETYPES.map((l) => ({ id: l.id, name: l.name })),
    fonts: FONT_PAIRINGS.map((f, idx) => ({ index: idx, name: f.name })),
    preferredEngines: blueprint.preferredEngines,
    suggestedEngine,
    suggestedPaletteIndex,
  };
}

function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw === "string" && /^#[0-9a-f]{6}$/i.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

export function resolveNicheDesignProfile(
  input: {
    category?: string | null;
    businessName?: string | null;
    city?: string | null;
    businessDescription?: string | null;
  },
  aiOverride?: AiCreativeOverride | null
): NicheDesignProfile {
  const nicheId = detectNicheId(input);
  const seedKey = `${(input.businessName ?? "").trim().toLowerCase()}|${(input.city ?? "").trim().toLowerCase()}|${(input.category ?? "").trim().toLowerCase()}`;
  const h1 = hashString(seedKey);
  const h2 = hashString(`${seedKey}::layout`);
  const h3 = hashString(`${seedKey}::fonts`);
  const h4 = hashString(`${seedKey}::scene`);
  const h5 = hashString(`${seedKey}::engine`);

  const palettes = PALETTE_LIBRARY[nicheId];
  const blueprint = NICHE_BLUEPRINTS[nicheId];

  const validEngineIds: AnimationEngineId[] = [
    "morph_stage",
    "motion_bento",
    "scroll_story",
    "spotlight_architect",
    "ambient_silk",
  ];
  const animationEngine: AnimationEngineId =
    aiOverride?.animationEngine && validEngineIds.includes(aiOverride.animationEngine)
      ? aiOverride.animationEngine
      : blueprint.preferredEngines[h5 % blueprint.preferredEngines.length];

  const engineMeta = ANIMATION_ENGINE_META[animationEngine];

  const paletteIdx =
    typeof aiOverride?.paletteIndex === "number" &&
    aiOverride.paletteIndex >= 0 &&
    aiOverride.paletteIndex < palettes.length
      ? Math.floor(aiOverride.paletteIndex)
      : h1 % palettes.length;
  const palette = palettes[paletteIdx];

  const defaultTheme: "light" | "dark" =
    aiOverride?.defaultTheme === "light" || aiOverride?.defaultTheme === "dark"
      ? aiOverride.defaultTheme
      : palette.defaultTheme;

  const matchedLayout = aiOverride?.layoutId
    ? LAYOUT_ARCHETYPES.find((l) => l.id === aiOverride.layoutId)
    : undefined;
  const layout = matchedLayout ?? LAYOUT_ARCHETYPES[h2 % LAYOUT_ARCHETYPES.length];

  const fontIdx =
    typeof aiOverride?.fontIndex === "number" &&
    aiOverride.fontIndex >= 0 &&
    aiOverride.fontIndex < FONT_PAIRINGS.length
      ? Math.floor(aiOverride.fontIndex)
      : h3 % FONT_PAIRINGS.length;
  const fonts = FONT_PAIRINGS[fontIdx];

  // Match the refined WebGL scene directly to the chosen animation engine
  let sceneType: RefinedSceneType = blueprint.preferredScenes[h4 % blueprint.preferredScenes.length];
  if (animationEngine === "spotlight_architect") sceneType = "blueprint_grid";
  else if (animationEngine === "motion_bento") sceneType = "constellation_mesh";
  else if (animationEngine === "ambient_silk") {
    sceneType = nicheId === "medical" ? "liquid_pearl" : "silk_wave";
  }

  const headlineAngle = blueprint.headlineAngles[(h1 + h3) % blueprint.headlineAngles.length];

  // Validate AI-generated morphSlides or fall back cleanly to tailored niche defaults
  const morphSlides: MorphSlideSpec[] =
    Array.isArray(aiOverride?.morphSlides) && aiOverride.morphSlides.length >= 3
      ? aiOverride.morphSlides.slice(0, 4).map((s, idx) => {
          const fb = blueprint.defaultMorphSlides[idx % blueprint.defaultMorphSlides.length];
          return {
            label: String(s?.label || fb.label).slice(0, 26),
            watermark: String(s?.watermark || fb.watermark)
              .toUpperCase()
              .replace(/[^A-Z0-9 &]/g, "")
              .slice(0, 12) || fb.watermark,
            title: String(s?.title || fb.title).slice(0, 56),
            subtitle: String(s?.subtitle || fb.subtitle).slice(0, 150),
            basePrice: Number.isFinite(Number(s?.basePrice)) && Number(s?.basePrice) >= 0 ? Number(s.basePrice) : fb.basePrice,
            unitLabel: String(s?.unitLabel || fb.unitLabel).slice(0, 36),
            bgDark: sanitizeHexColor(s?.bgDark, fb.bgDark),
            bgLight: sanitizeHexColor(s?.bgLight, fb.bgLight),
            accent: sanitizeHexColor(s?.accent, fb.accent),
            highlight1: String(s?.highlight1 || fb.highlight1).slice(0, 22),
            highlight2: String(s?.highlight2 || fb.highlight2).slice(0, 22),
            turnaround: String(s?.turnaround || fb.turnaround).slice(0, 20),
          };
        })
      : blueprint.defaultMorphSlides;

  const beforeAfter: BeforeAfterSpec =
    aiOverride?.beforeAfter &&
    aiOverride.beforeAfter.title &&
    Array.isArray(aiOverride.beforeAfter.beforePoints) &&
    aiOverride.beforeAfter.beforePoints.length >= 2 &&
    Array.isArray(aiOverride.beforeAfter.afterPoints) &&
    aiOverride.beforeAfter.afterPoints.length >= 2
      ? {
          title: String(aiOverride.beforeAfter.title).slice(0, 80),
          beforeLabel: String(aiOverride.beforeAfter.beforeLabel || blueprint.defaultBeforeAfter.beforeLabel).slice(0, 44),
          afterLabel: String(aiOverride.beforeAfter.afterLabel || blueprint.defaultBeforeAfter.afterLabel).slice(0, 44),
          beforePoints: aiOverride.beforeAfter.beforePoints.slice(0, 4).map((p) => String(p).slice(0, 90)),
          afterPoints: aiOverride.beforeAfter.afterPoints.slice(0, 4).map((p) => String(p).slice(0, 90)),
        }
      : blueprint.defaultBeforeAfter;

  const creativeReason =
    (aiOverride?.creativeReason ?? "").trim() ||
    `Selected ${engineMeta.name} (${palette.name}) to showcase ${input.businessName ?? "this business"}'s ${input.category ?? "local"} services with tailored interactive motion.`;

  return {
    nicheId,
    animationEngine,
    animationEngineName: engineMeta.shortBadge,
    creativeReason,
    fingerprintLabel: `${engineMeta.shortBadge} · ${palette.name}`,
    defaultTheme,
    sceneType,
    layout,
    fonts,
    paletteName: palette.name,
    dark: palette.dark,
    light: palette.light,
    threeColors: palette.threeColors,
    headlineAngle,
    bespokeHeadline: aiOverride?.bespokeHeadline?.trim() || undefined,
    bespokeSubheadline: aiOverride?.bespokeSubheadline?.trim() || undefined,
    storyChapters: blueprint.storyChapters,
    interactiveWidgetTitle: blueprint.interactiveWidgetTitle,
    interactiveWidgetSpec: blueprint.interactiveWidgetSpec,
    brandTonePrompt: blueprint.brandTonePrompt,
    morphSlides,
    beforeAfter,
  };
}

/**
 * Injects the 5-Engine Adaptive Motion & Interactive Showcase Runtime tailored to the
 * AI Creative Director's chosen animation engine for this specific business:
 * - morph_stage (FROTH-style color-morphing multi-scene hero + rolling price + customizer)
 * - motion_bento (@CODE.XR sliding spring-pill tabs + 3D tilt spotlight + self-drawing SVG charts)
 * - scroll_story (Kinetic masked word reveal + scroll-linked sticky chapter showcase)
 * - spotlight_architect (Interactive draggable Before/After slider + subtle 3D blueprint wave + magnetic buttons)
 * - ambient_silk (Calm silky 3D light-wave/liquid-pearl ambient motion + masked editorial typography)
 */
export function enhanceDemoHtmlWith3DEngine(params: {
  html: string;
  profile: NicheDesignProfile;
  businessName: string;
  enable3D?: boolean;
  currencySymbol?: string;
}): string {
  const { html, profile, enable3D = true, currencySymbol = "$" } = params;
  if (!html || html.includes('id="lf-3d-motion-engine"')) {
    return html;
  }

  const engineMeta = ANIMATION_ENGINE_META[profile.animationEngine];
  const shouldBootWebGL = enable3D && engineMeta.usesWebGL;

  const headCss = `
<!-- LeadForge Adaptive 5-Engine Motion Runtime (${profile.animationEngine}) -->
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
    transition: background-color 0.38s ease, color 0.3s ease;
  }
  h1, h2, h3, .lf-font-display {
    font-family: var(--lf-font-display);
  }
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
  #lf-3d-canvas-wrap.ready canvas { opacity: 0.68; }
  html[data-theme="light"] #lf-3d-canvas-wrap.ready canvas { opacity: 0.50; }
  .lf-hero-3d-host > *:not(#lf-3d-canvas-wrap) { position: relative; z-index: 2; }

  .lf-gradient-text {
    background: linear-gradient(120deg, var(--lf-accent), var(--lf-accent-2));
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent !important;
  }

  /* Engine 1: FROTH Morph Stage Transitions & Floating Orbit Accents */
  [data-lf-morph-stage] {
    transition: background 0.72s cubic-bezier(0.22, 1, 0.36, 1) !important;
  }
  [data-lf-morph-center] {
    transition: transform 0.52s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease;
  }
  [data-lf-morph-center].lf-slide-out-left {
    opacity: 0;
    transform: translate3d(-56px, 8px, 0) scale(0.92) rotate(-3deg);
  }
  [data-lf-morph-center].lf-slide-out-right {
    opacity: 0;
    transform: translate3d(56px, 8px, 0) scale(0.92) rotate(3deg);
  }
  [data-lf-morph-watermark] {
    transition: transform 0.65s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.45s ease;
  }
  [data-lf-morph-watermark].lf-wm-shift {
    opacity: 0 !important;
    transform: translateY(18px) scale(0.94);
  }
  [data-lf-orbit] {
    animation: lfOrbitBob 4.8s ease-in-out infinite alternate;
  }
  [data-lf-orbit]:nth-of-type(2) {
    animation-delay: -2.2s;
  }
  @keyframes lfOrbitBob {
    0% { transform: translate3d(0, -4px, 0); }
    100% { transform: translate3d(0, 6px, 0); }
  }
  [data-lf-morph-dot] {
    transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease, border-color 0.25s ease;
  }
  [data-lf-morph-dot][aria-pressed="true"] {
    transform: scale(1.12);
    box-shadow: 0 0 0 3px var(--lf-glow);
  }

  /* Engine 2: @CODE.XR Glass Cards + 3D Mouse Tilt + Sliding Spring Pill Tabs */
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
    background: radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), var(--lf-glow), transparent 66%);
    transition: opacity 0.24s ease;
    z-index: 0;
  }
  .lf-glass-card:hover::before, [data-tilt]:hover::before { opacity: 1; }
  .lf-glass-card:hover, [data-tilt]:hover {
    border-color: color-mix(in srgb, var(--lf-accent) 42%, var(--lf-border));
    box-shadow: 0 18px 42px -18px rgba(0, 0, 0, 0.34);
  }
  html[data-theme="light"] .lf-glass-card:hover,
  html[data-theme="light"] [data-tilt]:hover {
    box-shadow: 0 18px 40px -18px rgba(15, 23, 42, 0.14);
  }
  .lf-glass-card > *, [data-tilt] > * { position: relative; z-index: 1; }

  .lf-tab-bar-sliding {
    position: relative;
    isolation: isolate;
  }
  .lf-tab-pill-slider {
    position: absolute;
    top: 0;
    left: 0;
    border-radius: 9999px;
    background: linear-gradient(135deg, var(--lf-accent), var(--lf-accent-2));
    box-shadow: 0 8px 22px -6px var(--lf-glow);
    transition: transform 0.38s cubic-bezier(0.34, 1.45, 0.64, 1), width 0.35s cubic-bezier(0.22, 1, 0.36, 1), height 0.35s ease;
    z-index: 0;
    pointer-events: none;
  }
  .lf-tab-bar-sliding [data-lf-tab] {
    position: relative;
    z-index: 1;
    transition: color 0.25s ease;
  }

  /* Engine 3: Kinetic Masked Word Reveal & Sticky Story Chapters */
  .lf-kw {
    display: inline-block;
    overflow: hidden;
    vertical-align: bottom;
    padding-bottom: 0.06em;
  }
  .lf-kw-in {
    display: inline-block;
    transform: translateY(112%);
    opacity: 0;
    transition: transform 0.68s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.45s ease;
  }
  .lf-kw-in.lf-kw-show {
    transform: translateY(0%);
    opacity: 1;
  }
  [data-lf-story-step] {
    transition: opacity 0.4s ease, transform 0.45s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.35s ease;
    opacity: 0.48;
  }
  [data-lf-story-step].lf-story-active {
    opacity: 1 !important;
    transform: translateX(4px);
    border-color: var(--lf-accent) !important;
  }
  [data-lf-story-visual] {
    transition: opacity 0.45s ease, transform 0.5s cubic-bezier(0.22, 1, 0.36, 1);
  }

  /* Engine 4: Interactive Draggable Before/After Comparison Slider */
  [data-lf-compare] {
    --lf-split: 52%;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }
  [data-lf-compare-before] {
    clip-path: inset(0 calc(100% - var(--lf-split)) 0 0);
    will-change: clip-path;
  }
  [data-lf-compare-handle] {
    left: var(--lf-split) !important;
    will-change: left;
  }

  /* Anchor scroll margin & floating Claim Bar clearance */
  html { scroll-behavior: smooth; }
  body { padding-bottom: 88px; }
  section[id], article[id], div[id] { scroll-margin-top: 88px; }

  /* Kinetic words inside .lf-gradient-text must carry the gradient fill on each word span */
  .lf-gradient-text .lf-kw-in {
    background: linear-gradient(120deg, var(--lf-accent), var(--lf-accent-2));
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent !important;
  }

  /* Magnetic & Primary Buttons */
  .lf-btn-primary {
    background: linear-gradient(135deg, var(--lf-accent), var(--lf-accent-2));
    color: #ffffff !important;
    box-shadow: 0 10px 26px -10px var(--lf-glow);
    transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.24s ease, filter 0.2s ease;
  }
  .lf-btn-primary:hover {
    filter: brightness(1.06);
  }
  [data-lf-apply-estimate] {
    white-space: nowrap !important;
    flex-shrink: 0 !important;
  }

  /* Snappy scroll reveals (never hide children inside dynamic tabs or sticky story panels) */
  html.lf-anim-ready [data-reveal] {
    opacity: 0;
    transform: translateY(14px);
    transition: opacity 0.42s cubic-bezier(0.22, 1, 0.36, 1), transform 0.44s cubic-bezier(0.22, 1, 0.36, 1);
  }
  html.lf-anim-ready [data-reveal].lf-revealed,
  html.lf-anim-ready [data-lf-panel] [data-reveal],
  html.lf-anim-ready [data-lf-story-visual] [data-reveal],
  html.lf-anim-ready [data-lf-story-container] [data-reveal] {
    opacity: 1 !important;
    transform: translateY(0) !important;
  }

  /* Floating Theme Dock (auto-hidden when navbar toggle exists) */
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

  /* Contrast safeguards across Light <-> Dark */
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
  html[data-theme="light"] section:not(.lf-contrast-dark) .bg-zinc-900:not([data-lf-compare-before]),
  html[data-theme="light"] section:not(.lf-contrast-dark) .bg-slate-900:not([data-lf-compare-before]) {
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
  .lf-field-highlight {
    outline: 2px solid var(--lf-accent) !important;
    box-shadow: 0 0 0 4px var(--lf-glow) !important;
  }
  @media (prefers-reduced-motion: reduce) {
    html.lf-anim-ready [data-reveal], .lf-kw-in {
      opacity: 1 !important;
      transform: none !important;
      transition: none !important;
    }
    [data-lf-orbit] { animation: none !important; }
  }
</style>`;

  const engineConfigJson = safeJsonForScript({
    engine: profile.animationEngine,
    sceneType: profile.sceneType,
    defaultTheme: profile.defaultTheme,
    enableWebGL: shouldBootWebGL,
    colors: profile.threeColors,
    morphSlides: profile.morphSlides,
    currencySymbol: currencySymbol || "$",
  });

  const bodyScript = `
<!-- LeadForge 5-Engine Adaptive Motion Runtime -->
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

  /* 1. Adaptive Light <-> Dark Theme Controller */
  var themeListeners = [];
  function isLightMode() { return root.getAttribute("data-theme") === "light"; }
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
    applyTheme(isLightMode() ? "dark" : "light");
  }
  applyTheme(CFG.defaultTheme || "dark");

  var dockBtn = document.getElementById("lf-theme-dock");
  var navToggles = document.querySelectorAll("[data-lf-theme-toggle], #lf-theme-toggle");
  if (navToggles.length > 0 && dockBtn) dockBtn.style.display = "none";
  if (dockBtn) dockBtn.addEventListener("click", toggleTheme);
  navToggles.forEach(function(btn){ btn.addEventListener("click", toggleTheme); });

  /* 2. Scroll Progress + Parallax */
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
        var shift = Math.max(-36, Math.min(36, ((rect.top + rect.height * 0.5) - window.innerHeight * 0.5) * speed));
        el.style.transform = "translate3d(0," + shift.toFixed(1) + "px,0)";
      }
    }
  }
  window.addEventListener("scroll", onScrollUpdate, { passive: true });
  onScrollUpdate();

  /* 3. Bulletproof Scroll Reveals (works across async Tailwind CDN layout & nested scroll hosts) */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
  function revealVisibleNow() {
    var cut = (window.innerHeight || 900) + 280;
    for (var i = 0; i < revealEls.length; i++) {
      var el = revealEls[i];
      if (!el.classList.contains("lf-revealed")) {
        var top = el.getBoundingClientRect().top;
        if (top <= cut) el.classList.add("lf-revealed");
      }
    }
  }
  if (revealEls.length && !prefersReduced) {
    root.classList.add("lf-anim-ready");
    if ("IntersectionObserver" in window) {
      var revealObs = new IntersectionObserver(function(entries){
        entries.forEach(function(entry){
          if (entry.isIntersecting) {
            entry.target.classList.add("lf-revealed");
            revealObs.unobserve(entry.target);
          }
        });
      }, { threshold: 0, rootMargin: "280px 0px 280px 0px" });
      revealEls.forEach(function(el){ revealObs.observe(el); });
    }
    revealVisibleNow();
    window.addEventListener("scroll", revealVisibleNow, { passive: true });
    document.addEventListener("scroll", revealVisibleNow, { capture: true, passive: true });
    window.addEventListener("resize", revealVisibleNow, { passive: true });
    window.addEventListener("load", revealVisibleNow);
    setTimeout(revealVisibleNow, 250);
    setTimeout(revealVisibleNow, 900);
    setTimeout(function(){
      for (var i = 0; i < revealEls.length; i++) {
        revealEls[i].classList.add("lf-revealed");
      }
    }, 2600);
  }

  /* 4. Animated Metric Counters ([data-counter]) */
  function animateNumberRoll(el, fromVal, toVal, prefix, suffix, decimals, duration) {
    if (prefersReduced) {
      el.textContent = prefix + (decimals > 0 ? toVal.toFixed(decimals) : Math.round(toVal).toLocaleString()) + suffix;
      return;
    }
    var start = performance.now();
    var dur = duration || 650;
    function frame(now) {
      var t = Math.min(1, (now - start) / dur);
      var ease = 1 - Math.pow(1 - t, 3);
      var val = fromVal + (toVal - fromVal) * ease;
      el.textContent = prefix + (decimals > 0 ? val.toFixed(decimals) : Math.round(val).toLocaleString()) + suffix;
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  var counterEls = Array.prototype.slice.call(document.querySelectorAll("[data-counter]"));
  if (counterEls.length && !prefersReduced && "IntersectionObserver" in window) {
    var cntObs = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if (!entry.isIntersecting || entry.target.__lfCounted) return;
        entry.target.__lfCounted = true;
        var raw = String(entry.target.getAttribute("data-counter") || entry.target.textContent || "");
        var m = raw.match(/([^0-9.-]*)([0-9][0-9,]*(?:\\.[0-9]+)?)(.*)/);
        if (m) {
          var cleanNum = m[2].replace(/,/g, "");
          animateNumberRoll(entry.target, 0, parseFloat(cleanNum), m[1] || "", m[3] || "", (cleanNum.split(".")[1] || "").length, 900);
        }
        cntObs.unobserve(entry.target);
      });
    }, { threshold: 0.15 });
    counterEls.forEach(function(el){ cntObs.observe(el); });
  }

  /* 5. 3D Mouse Tilt + Cursor Spotlight + Magnetic CTA Buttons */
  if (!prefersReduced && window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
    document.querySelectorAll(".lf-glass-card, [data-tilt]").forEach(function(card){
      card.addEventListener("mousemove", function(e){
        var r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var x = e.clientX - r.left, y = e.clientY - r.top;
        card.style.setProperty("--mx", x.toFixed(0) + "px");
        card.style.setProperty("--my", y.toFixed(0) + "px");
        var rx = ((y / r.height) - 0.5) * -5.2;
        var ry = ((x / r.width) - 0.5) * 5.2;
        card.style.transform = "perspective(1100px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg) translateY(-3px)";
      });
      card.addEventListener("mouseleave", function(){ card.style.transform = ""; });
    });

    document.querySelectorAll("[data-lf-magnetic], .lf-btn-primary").forEach(function(btn){
      btn.addEventListener("mousemove", function(e){
        var r = btn.getBoundingClientRect();
        var dx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 9;
        var dy = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 7;
        btn.style.transform = "translate3d(" + dx.toFixed(1) + "px," + (dy - 1.5).toFixed(1) + "px,0)";
      });
      btn.addEventListener("mouseleave", function(){ btn.style.transform = ""; });
    });
  }

  /* 6. Sliding Spring-Pill Tab Controller (@CODE.XR Motion Bento polish) */
  document.querySelectorAll("[data-lf-tab-group]").forEach(function(group){
    var buttons = Array.prototype.slice.call(group.querySelectorAll("[data-lf-tab]"));
    var panels = Array.prototype.slice.call(group.querySelectorAll("[data-lf-panel]"));
    if (!buttons.length || !panels.length) return;

    var bar = buttons[0].parentElement;
    var slider = null;
    if (bar && buttons.every(function(b){ return b.parentElement === bar; })) {
      bar.classList.add("lf-tab-bar-sliding");
      slider = document.createElement("span");
      slider.className = "lf-tab-pill-slider";
      bar.insertBefore(slider, bar.firstChild);
    }

    function positionSlider(activeBtn) {
      if (!slider || !activeBtn) return;
      slider.style.width = activeBtn.offsetWidth + "px";
      slider.style.height = activeBtn.offsetHeight + "px";
      slider.style.transform = "translate3d(" + activeBtn.offsetLeft + "px," + activeBtn.offsetTop + "px,0)";
    }

    function activate(key) {
      var activeBtn = buttons[0];
      buttons.forEach(function(b){
        var active = b.getAttribute("data-lf-tab") === key;
        if (active) activeBtn = b;
        b.setAttribute("aria-selected", active ? "true" : "false");
        if (active) {
          if (!slider) b.style.background = "linear-gradient(135deg, var(--lf-accent), var(--lf-accent-2))";
          else b.style.background = "transparent";
          b.style.color = "#ffffff";
          b.style.borderColor = "transparent";
        } else {
          b.style.background = "transparent";
          b.style.color = "";
          b.style.borderColor = "";
        }
      });
      panels.forEach(function(p){
        p.style.display = p.getAttribute("data-lf-panel") === key ? "" : "none";
      });
      positionSlider(activeBtn);
    }

    buttons.forEach(function(btn){
      btn.addEventListener("click", function(){ activate(btn.getAttribute("data-lf-tab")); });
    });
    var initialKey = buttons[0].getAttribute("data-lf-tab");
    buttons.forEach(function(b){ if (b.getAttribute("aria-selected") === "true") initialKey = b.getAttribute("data-lf-tab"); });
    activate(initialKey);
    window.addEventListener("resize", function(){
      var cur = buttons.find(function(b){ return b.getAttribute("aria-selected") === "true"; }) || buttons[0];
      positionSlider(cur);
    });
  });

  /* 7. Self-Drawing SVG Charts & Animated Metric Bars (Motion Bento) */
  var drawPaths = Array.prototype.slice.call(document.querySelectorAll("[data-lf-draw-svg]"));
  if (drawPaths.length && !prefersReduced && "IntersectionObserver" in window) {
    drawPaths.forEach(function(path){
      try {
        var len = path.getTotalLength();
        path.style.strokeDasharray = String(len);
        path.style.strokeDashoffset = String(len);
        path.style.transition = "stroke-dashoffset 1.35s cubic-bezier(0.22, 1, 0.36, 1)";
      } catch(e) {}
    });
    var svgObs = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if (entry.isIntersecting) {
          entry.target.style.strokeDashoffset = "0";
          svgObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    drawPaths.forEach(function(p){ svgObs.observe(p); });
  }
  var animBars = Array.prototype.slice.call(document.querySelectorAll("[data-lf-bar]"));
  if (animBars.length && !prefersReduced && "IntersectionObserver" in window) {
    animBars.forEach(function(b){
      b.style.width = "0%";
      b.style.transition = "width 1.1s cubic-bezier(0.22, 1, 0.36, 1)";
    });
    var barObs = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if (entry.isIntersecting) {
          entry.target.style.width = entry.target.getAttribute("data-lf-bar") || "85%";
          barObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    animBars.forEach(function(b){ barObs.observe(b); });
  }

  /* 8. Kinetic Masked Word Reveal (Editorial Scroll Story & Calm Luxury) */
  if (!prefersReduced) {
    document.querySelectorAll("[data-lf-kinetic]").forEach(function(heading){
      if (heading.__lfKineticDone) return;
      heading.__lfKineticDone = true;
      var wordIndex = 0;
      function wrapNode(node) {
        if (node.nodeType === 3) {
          var txt = node.nodeValue || "";
          if (!txt.trim()) return;
          var frag = document.createDocumentFragment();
          var parts = txt.split(/(\\s+)/);
          parts.forEach(function(part){
            if (!part) return;
            if (/^\\s+$/.test(part)) {
              frag.appendChild(document.createTextNode(part));
            } else {
              var outer = document.createElement("span");
              outer.className = "lf-kw";
              var inner = document.createElement("span");
              inner.className = "lf-kw-in";
              inner.style.transitionDelay = (wordIndex * 45) + "ms";
              inner.textContent = part;
              outer.appendChild(inner);
              frag.appendChild(outer);
              wordIndex++;
            }
          });
          node.parentNode.replaceChild(frag, node);
        } else if (node.nodeType === 1 && node.childNodes.length) {
          Array.prototype.slice.call(node.childNodes).forEach(wrapNode);
        }
      }
      wrapNode(heading);
      requestAnimationFrame(function(){
        setTimeout(function(){
          heading.querySelectorAll(".lf-kw-in").forEach(function(el){ el.classList.add("lf-kw-show"); });
        }, 60);
      });
    });
  }

  /* 9. Scroll-Linked Sticky Story Chapters (Engine 3: scroll_story) */
  document.querySelectorAll("[data-lf-story-container]").forEach(function(container){
    var steps = Array.prototype.slice.call(container.querySelectorAll("[data-lf-story-step]"));
    var visuals = Array.prototype.slice.call(container.querySelectorAll("[data-lf-story-visual]"));
    var prog = container.querySelector("[data-lf-story-progress]");
    if (!steps.length) return;
    function setActiveChapter(idx) {
      steps.forEach(function(s, i){ s.classList.toggle("lf-story-active", i === idx); });
      if (visuals.length > 0) {
        var targetVisIdx = Math.min(idx, visuals.length - 1);
        // Never leave a blank card if a visual element is empty
        if (!visuals[targetVisIdx] || !visuals[targetVisIdx].innerHTML.trim()) {
          targetVisIdx = 0;
        }
        visuals.forEach(function(v, i){
          if (i === targetVisIdx) {
            v.style.display = "";
            v.style.opacity = "1";
            v.style.transform = "scale(1)";
          } else {
            v.style.display = "none";
            v.style.opacity = "0";
            v.style.transform = "scale(0.97)";
          }
        });
      }
      if (prog) {
        prog.style.width = (((idx + 1) / steps.length) * 100).toFixed(0) + "%";
        prog.style.background = "linear-gradient(90deg, var(--lf-accent), var(--lf-accent-2))";
        prog.style.transition = "width 0.4s cubic-bezier(0.22, 1, 0.36, 1)";
      }
    }
    setActiveChapter(0);
    steps.forEach(function(s, i){
      s.style.cursor = "pointer";
      s.addEventListener("click", function(){ setActiveChapter(i); });
    });
    window.addEventListener("scroll", function(){
      var mid = window.innerHeight * 0.45;
      var bestIdx = 0, bestDist = Infinity;
      for (var i = 0; i < steps.length; i++) {
        var r = steps[i].getBoundingClientRect();
        var dist = Math.abs((r.top + r.height * 0.5) - mid);
        if (dist < bestDist) { bestDist = dist; bestIdx = i; }
      }
      setActiveChapter(bestIdx);
    }, { passive: true });
  });

  /* 10. Interactive Draggable Before/After Slider (Engine 4: spotlight_architect) */
  document.querySelectorAll("[data-lf-compare]").forEach(function(box){
    var dragging = false;
    var split = 52;
    function setSplit(pct) {
      split = Math.max(6, Math.min(94, pct));
      box.style.setProperty("--lf-split", split.toFixed(1) + "%");
    }
    function updateFromClientX(clientX) {
      var r = box.getBoundingClientRect();
      if (!r.width) return;
      setSplit(((clientX - r.left) / r.width) * 100);
    }
    setSplit(52);
    box.addEventListener("pointerdown", function(e){
      dragging = true;
      updateFromClientX(e.clientX);
      try { box.setPointerCapture(e.pointerId); } catch(err) {}
    });
    box.addEventListener("pointermove", function(e){ if (dragging) updateFromClientX(e.clientX); });
    box.addEventListener("pointerup", function(){ dragging = false; });
    box.addEventListener("pointercancel", function(){ dragging = false; });
    box.setAttribute("tabindex", "0");
    box.addEventListener("keydown", function(e){
      if (e.key === "ArrowLeft") setSplit(split - 5);
      if (e.key === "ArrowRight") setSplit(split + 5);
    });
    /* Inviting 1-time introductory peek animation when scrolled into view */
    if (!prefersReduced && "IntersectionObserver" in window) {
      var peeked = false;
      var cmpObs = new IntersectionObserver(function(entries){
        if (peeked || !entries[0] || !entries[0].isIntersecting) return;
        peeked = true;
        cmpObs.disconnect();
        var startT = performance.now();
        function peekFrame(now) {
          if (dragging) return;
          var t = Math.min(1, (now - startT) / 1400);
          setSplit(52 + Math.sin(t * Math.PI * 2) * 14 * (1 - t * 0.4));
          if (t < 1) requestAnimationFrame(peekFrame);
          else setSplit(52);
        }
        requestAnimationFrame(peekFrame);
      }, { threshold: 0.35 });
      cmpObs.observe(box);
    }
  });

  /* 11. FROTH-Style Interactive Morphing Stage Controller (Engine 1: morph_stage) */
  var morphStage = document.querySelector("[data-lf-morph-stage]");
  if (morphStage && Array.isArray(CFG.morphSlides) && CFG.morphSlides.length > 0) {
    var slides = CFG.morphSlides;
    var activeIdx = 0;
    var lastPriceShown = slides[0].basePrice || 0;
    var tierMult = 1;
    var qtyVal = 1;
    var rushOn = false;
    var autoPaused = false;

    var wmEl = morphStage.querySelector("[data-lf-morph-watermark]");
    var badgeEl = morphStage.querySelector("[data-lf-morph-badge]");
    var titleEl = morphStage.querySelector("[data-lf-morph-title]");
    var descEl = morphStage.querySelector("[data-lf-morph-desc]");
    var priceEl = morphStage.querySelector("[data-lf-morph-price]");
    var unitEl = morphStage.querySelector("[data-lf-morph-unit]");
    var centerEl = morphStage.querySelector("[data-lf-morph-center]");
    var h1El = morphStage.querySelector("[data-lf-morph-h1]");
    var h2El = morphStage.querySelector("[data-lf-morph-h2]");
    var turnEl = morphStage.querySelector("[data-lf-morph-turnaround]");
    var totalEl = morphStage.querySelector("[data-lf-morph-total]") || document.getElementById("lf-estimate-summary");
    var qtyInput = morphStage.querySelector("[data-lf-morph-qty]");
    var qtyLabel = morphStage.querySelector("[data-lf-morph-qty-label]");
    var rushInput = morphStage.querySelector("[data-lf-morph-rush]");
    var tierBtns = Array.prototype.slice.call(morphStage.querySelectorAll("[data-lf-morph-tier]"));
    var dotBtns = Array.prototype.slice.call(morphStage.querySelectorAll("[data-lf-morph-dot]"));

    if (qtyInput) qtyVal = Math.max(1, parseInt(qtyInput.value || "1", 10) || 1);

    function computePrice(slide) {
      var base = Number(slide.basePrice || 0);
      if (base <= 0) return { unit: 0, total: 0 };
      var unit = base * tierMult * (rushOn ? 1.2 : 1);
      var effectiveQty = qtyInput && parseInt(qtyInput.max || "1", 10) > 10 ? qtyVal : 1;
      var discount = effectiveQty >= 50 ? 0.85 : effectiveQty >= 24 ? 0.92 : 1;
      var finalUnit = unit * discount;
      return { unit: finalUnit, total: finalUnit * effectiveQty, effectiveQty: effectiveQty };
    }

    function applyStageBackground(slide) {
      var bg = isLightMode() ? slide.bgLight : slide.bgDark;
      morphStage.style.background =
        "radial-gradient(64% 62% at 50% 48%, " + slide.accent + (isLightMode() ? "26" : "36") + ", transparent 72%), " + bg;
      morphStage.style.setProperty("--lf-accent", slide.accent);
    }

    var curSym = CFG.currencySymbol || "$";
    function refreshPricing(animateMain) {
      var slide = slides[activeIdx];
      var calc = computePrice(slide);
      if (priceEl) {
        if (calc.unit <= 0) {
          priceEl.textContent = "Custom Quote";
        } else if (animateMain) {
          animateNumberRoll(priceEl, lastPriceShown || calc.unit, calc.unit, curSym, "", calc.unit < 100 ? 2 : 0, 480);
          lastPriceShown = calc.unit;
        } else {
          priceEl.textContent = curSym + (calc.unit < 100 ? calc.unit.toFixed(2) : Math.round(calc.unit).toLocaleString());
          lastPriceShown = calc.unit;
        }
      }
      if (qtyLabel && qtyInput) qtyLabel.textContent = String(qtyVal);
      if (totalEl) {
        if (calc.total <= 0) {
          totalEl.textContent = slide.label + " · Complimentary Consultation (" + slide.turnaround + ")";
        } else {
          var totStr = curSym + Math.round(calc.total).toLocaleString();
          var qtyPart = calc.effectiveQty > 1 ? (" · Qty " + calc.effectiveQty) : "";
          var rushPart = rushOn ? " · Rush Priority" : "";
          totalEl.textContent = slide.label + qtyPart + rushPart + " — Est. " + totStr;
        }
      }
    }

    function goToSlide(nextIdx, dir) {
      var wrapped = ((nextIdx % slides.length) + slides.length) % slides.length;
      activeIdx = wrapped;
      var slide = slides[activeIdx];
      applyStageBackground(slide);

      if (wmEl) {
        wmEl.classList.add("lf-wm-shift");
        setTimeout(function(){
          wmEl.textContent = slide.watermark;
          wmEl.classList.remove("lf-wm-shift");
        }, 180);
      }
      if (centerEl && !prefersReduced && dir) {
        var cls = dir > 0 ? "lf-slide-out-left" : "lf-slide-out-right";
        centerEl.classList.add(cls);
        setTimeout(function(){
          if (h1El) h1El.textContent = slide.highlight1;
          if (h2El) h2El.textContent = slide.highlight2;
          if (turnEl) turnEl.textContent = slide.turnaround;
          centerEl.classList.remove(cls);
        }, 210);
      } else {
        if (h1El) h1El.textContent = slide.highlight1;
        if (h2El) h2El.textContent = slide.highlight2;
        if (turnEl) turnEl.textContent = slide.turnaround;
      }

      if (badgeEl) badgeEl.textContent = slide.label;
      if (titleEl) titleEl.textContent = slide.title;
      if (descEl) descEl.textContent = slide.subtitle;
      if (unitEl) unitEl.textContent = slide.unitLabel;

      dotBtns.forEach(function(d, idx){
        var active = idx === activeIdx;
        d.setAttribute("aria-pressed", active ? "true" : "false");
        d.style.borderColor = active ? slide.accent : "";
        if (active) {
          d.style.background = slide.accent;
          d.style.color = "#ffffff";
        } else {
          d.style.background = "";
          d.style.color = "";
        }
      });
      refreshPricing(true);
    }

    dotBtns.forEach(function(btn, idx){
      if (slides[idx] && !btn.textContent.trim()) btn.textContent = slides[idx].label;
      btn.addEventListener("click", function(){
        autoPaused = true;
        goToSlide(idx, idx >= activeIdx ? 1 : -1);
      });
    });
    var prevBtn = morphStage.querySelector("[data-lf-morph-prev]");
    var nextBtn = morphStage.querySelector("[data-lf-morph-next]");
    if (prevBtn) prevBtn.addEventListener("click", function(){ autoPaused = true; goToSlide(activeIdx - 1, -1); });
    if (nextBtn) nextBtn.addEventListener("click", function(){ autoPaused = true; goToSlide(activeIdx + 1, 1); });

    tierBtns.forEach(function(tb, idx){
      tb.addEventListener("click", function(){
        autoPaused = true;
        tierMult = parseFloat(tb.getAttribute("data-lf-morph-tier") || "1") || 1;
        tierBtns.forEach(function(b, j){
          b.style.borderColor = j === idx ? slides[activeIdx].accent : "";
          b.style.background = j === idx ? slides[activeIdx].accent + "28" : "";
        });
        refreshPricing(true);
      });
    });
    if (qtyInput) {
      qtyInput.addEventListener("input", function(){
        autoPaused = true;
        qtyVal = Math.max(1, parseInt(qtyInput.value || "1", 10) || 1);
        refreshPricing(false);
      });
    }
    if (rushInput) {
      rushInput.addEventListener("change", function(){
        autoPaused = true;
        rushOn = Boolean(rushInput.checked);
        refreshPricing(true);
      });
    }

    /* Touch swipe + keyboard arrows */
    var touchStartX = 0;
    morphStage.addEventListener("touchstart", function(e){
      if (e.touches && e.touches[0]) touchStartX = e.touches[0].clientX;
    }, { passive: true });
    morphStage.addEventListener("touchend", function(e){
      if (!e.changedTouches || !e.changedTouches[0]) return;
      var dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 48) {
        autoPaused = true;
        goToSlide(activeIdx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
      }
    }, { passive: true });

    morphStage.addEventListener("mouseenter", function(){ autoPaused = true; });
    themeListeners.push(function(){ applyStageBackground(slides[activeIdx]); });
    goToSlide(0, 0);

    if (!prefersReduced) {
      setInterval(function(){
        if (!autoPaused && !document.hidden && scrollYVal < window.innerHeight * 0.5) {
          goToSlide(activeIdx + 1, 1);
        }
      }, 6500);
    }
  }

  /* 12. Bulletproof Estimator -> Quote Form Bridge */
  document.addEventListener("click", function(e){
    var btn = e.target && e.target.closest ? e.target.closest("[data-lf-apply-estimate], button, a") : null;
    if (!btn) return;
    var isEstimateBtn =
      btn.hasAttribute("data-lf-apply-estimate") ||
      /use this estimate|lock in this estimate|apply estimate|attach estimate|send this estimate/i.test(btn.textContent || "");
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

  /* 12b. Smart Anchor Navigation & Button Wrap Guard (fixes missing #id links & crushed estimate CTAs) */
  document.querySelectorAll("[data-lf-apply-estimate]").forEach(function(btn){
    var row = btn.parentElement;
    if (row && getComputedStyle(row).display === "flex") {
      row.style.flexWrap = "wrap";
      row.style.gap = "0.75rem";
    }
  });
  document.addEventListener("click", function(e){
    var link = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!link) return;
    var hash = link.getAttribute("href") || "";
    if (hash.length <= 1) return;
    var targetId = hash.slice(1);
    var target = document.getElementById(targetId);
    if (!target) {
      var low = targetId.toLowerCase();
      var sections = Array.prototype.slice.call(document.querySelectorAll("section, article, footer"));
      if (low.includes("contact") || low.includes("start") || low.includes("inquir")) {
        target = document.querySelector("form") || sections[sections.length - 1] || null;
      } else if (low.includes("quote") || low.includes("estimate") || low.includes("price")) {
        target = document.getElementById("lf-estimate-summary") || document.getElementById("lf-3d-hero") || sections[0] || null;
      } else if (low.includes("service") || low.includes("capabilit")) {
        target = sections.find(function(s){ return /service|capabilit|offer/i.test(s.textContent || ""); }) || sections[2] || sections[1] || null;
      } else if (low.includes("why") || low.includes("process") || low.includes("story") || low.includes("about")) {
        target = document.querySelector("[data-lf-story-container]") || sections[1] || null;
      }
    }
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      for (var i = 0; i < revealEls.length; i++) revealEls[i].classList.add("lf-revealed");
    }
  });

  /* 13. Subtle WebGL Ambient Backdrop (ONLY for engines that use WebGL: motion_bento, spotlight_architect, ambient_silk) */
  if (!CFG.enableWebGL || prefersReduced) return;
  var heroHost =
    document.getElementById("lf-3d-hero") ||
    document.querySelector("[data-lf-hero]") ||
    document.querySelector("main > section") ||
    document.querySelector("section");
  if (!heroHost || heroHost.hasAttribute("data-lf-morph-stage")) return;

  heroHost.classList.add("lf-hero-3d-host");
  var canvasWrap = document.getElementById("lf-3d-canvas-wrap");
  if (!canvasWrap) {
    canvasWrap = document.createElement("div");
    canvasWrap.id = "lf-3d-canvas-wrap";
    canvasWrap.setAttribute("aria-hidden", "true");
    heroHost.insertBefore(canvasWrap, heroHost.firstChild);
  }

  function loadThree(urls, idx, onReady) {
    if (window.THREE) return onReady(window.THREE);
    if (idx >= urls.length) return;
    var s = document.createElement("script");
    s.src = urls[idx];
    s.async = true;
    s.onload = function(){ if (window.THREE) onReady(window.THREE); else loadThree(urls, idx + 1, onReady); };
    s.onerror = function(){ loadThree(urls, idx + 1, onReady); };
    document.head.appendChild(s);
  }

  function bootThreeScene(THREE) {
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    } catch (e) { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    canvasWrap.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 0.35, 6.8);

    var hemi = new THREE.HemisphereLight(0xffffff, 0x1e293b, 0.95);
    scene.add(hemi);
    var keyLight = new THREE.DirectionalLight(CFG.colors.primary, 1.6);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);
    var rimLight = new THREE.PointLight(CFG.colors.secondary, 1.8, 20);
    rimLight.position.set(-4, -1.5, 4);
    scene.add(rimLight);

    var stageGroup = new THREE.Group();
    scene.add(stageGroup);

    var waveMesh = null, pearlMesh = null, pearlBase = null, floaters = [];
    var wireMat = new THREE.MeshBasicMaterial({ color: CFG.colors.wireframe, wireframe: true, transparent: true, opacity: 0.20 });
    var satinMat = new THREE.MeshPhysicalMaterial({ color: CFG.colors.primary, metalness: 0.3, roughness: 0.26, clearcoat: 0.85, transparent: true, opacity: 0.38 });
    var glassMat = new THREE.MeshPhysicalMaterial({ color: CFG.colors.secondary, metalness: 0.2, roughness: 0.16, clearcoat: 1.0, transparent: true, opacity: 0.32 });

    if (CFG.sceneType === "silk_wave") {
      var planeGeo = new THREE.PlaneGeometry(10.5, 6.2, 40, 24);
      waveMesh = new THREE.Mesh(planeGeo, wireMat);
      waveMesh.rotation.x = -1.05;
      waveMesh.rotation.z = 0.2;
      waveMesh.position.set(0.5, -0.55, -0.6);
      stageGroup.add(waveMesh);
    } else if (CFG.sceneType === "blueprint_grid") {
      var gridGeo = new THREE.PlaneGeometry(12, 8, 28, 18);
      waveMesh = new THREE.Mesh(gridGeo, wireMat);
      waveMesh.rotation.x = -1.18;
      waveMesh.position.set(0.4, -1.15, -0.5);
      stageGroup.add(waveMesh);
    } else if (CFG.sceneType === "liquid_pearl") {
      var pGeo = new THREE.IcosahedronGeometry(1.08, 4);
      pearlMesh = new THREE.Mesh(pGeo, satinMat);
      pearlBase = pGeo.attributes.position.array.slice(0);
      stageGroup.add(pearlMesh);
      var halo = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.012, 12, 110), glassMat);
      halo.rotation.x = 1.25;
      stageGroup.add(halo);
      floaters.push(halo);
    } else {
      var netGeo = new THREE.IcosahedronGeometry(1.62, 2);
      var netWire = new THREE.Mesh(netGeo, wireMat);
      stageGroup.add(netWire);
      floaters.push(netWire);
    }

    var pCount = 110, pPos = new Float32Array(pCount * 3);
    for (var i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 9;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 5;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 4 - 0.8;
    }
    var ptGeo = new THREE.BufferGeometry();
    ptGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    var ptMat = new THREE.PointsMaterial({ color: CFG.colors.particles, size: 0.03, transparent: true, opacity: 0.42 });
    var dust = new THREE.Points(ptGeo, ptMat);
    scene.add(dust);

    function syncThreeTheme(isLight) {
      hemi.intensity = isLight ? 1.35 : 0.95;
      ptMat.opacity = isLight ? 0.20 : 0.42;
      wireMat.opacity = isLight ? 0.14 : 0.22;
    }
    themeListeners.push(syncThreeTheme);
    syncThreeTheme(isLightMode());

    function resize() {
      var w = Math.max(1, heroHost.clientWidth || window.innerWidth);
      var h = Math.max(1, heroHost.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      var isHorizon = CFG.sceneType === "silk_wave" || CFG.sceneType === "blueprint_grid";
      stageGroup.position.x = isHorizon ? 0 : (w >= 920 ? 2.15 : 0.5);
      var sc = w >= 920 ? 0.9 : 0.62;
      stageGroup.scale.set(sc, sc, sc);
    }
    resize();
    window.addEventListener("resize", resize);

    var tmx = 0, tmy = 0, mx = 0, my = 0;
    window.addEventListener("pointermove", function(e){
      tmx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      tmy = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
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
      mx += (tmx - mx) * 0.04;
      my += (tmy - my) * 0.04;
      var hs = Math.min(1.2, Math.max(0, scrollYVal / Math.max(1, window.innerHeight)));
      camera.position.z = 6.8 - hs * 0.7;
      camera.position.x = mx * 0.22;
      camera.position.y = 0.35 - my * 0.16;
      camera.lookAt(0, 0, 0);
      dust.rotation.y = t * 0.025 + hs * 0.2;

      if (waveMesh) {
        var pos = waveMesh.geometry.attributes.position;
        for (var i = 0; i < pos.count; i++) {
          var vx = pos.getX(i), vy = pos.getY(i);
          pos.setZ(i, Math.sin(vx * 0.65 + t * 0.8) * 0.26 + Math.cos(vy * 0.72 + t * 0.6 + hs * 2.0) * 0.20);
        }
        pos.needsUpdate = true;
      }
      if (pearlMesh && pearlBase) {
        var pa = pearlMesh.geometry.attributes.position, arr = pa.array;
        for (var v = 0; v < arr.length; v += 3) {
          var bx = pearlBase[v], by = pearlBase[v + 1], bz = pearlBase[v + 2];
          var wv = 1 + 0.045 * Math.sin(bx * 2.4 + t * 1.1) * Math.cos(by * 2.4 + t * 0.9);
          arr[v] = bx * wv; arr[v + 1] = by * wv; arr[v + 2] = bz * wv;
        }
        pa.needsUpdate = true;
        pearlMesh.geometry.computeVertexNormals();
        pearlMesh.rotation.y = t * 0.15 + hs * 0.7;
      }
      for (var f = 0; f < floaters.length; f++) {
        floaters[f].rotation.y = t * (0.14 + f * 0.04) + hs * 0.8;
        floaters[f].rotation.x += 0.002;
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
  result = injectBeforeLastTag(result, "</head>", headCss);
  result = injectBeforeLastTag(result, "</body>", bodyScript);
  return result;
}
