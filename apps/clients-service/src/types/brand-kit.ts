/**
 * Single source of truth for Client.brandKit JSON shape.
 * @see Prisma Client.brandKit on Client model
 */

export interface BrandVoiceDnaVocabulary {
  preferred?: string[];
  avoid?: string[];
}

export interface BrandVoiceDna {
  voiceArchetype?: string;
  toneAttributes?: string[];
  vocabulary?: BrandVoiceDnaVocabulary;
  writingStyle?: {
    sentenceLength?: "short" | "medium" | "long";
    formality?: number;
    emotion?: number;
    technicality?: number;
  };
  contentDos?: string[];
  contentDonts?: string[];
  sampleHeadlines?: string[];
  elevatorPitch?: string;
}

export interface BrandColorPaletteEntry {
  hex: string;
  name?: string;
  usage?: string;
}

export interface BrandImageStyle {
  lighting?: string;
  composition?: string;
  colorGrading?: string;
  moodKeywords?: string[];
  avoidInImagery?: string[];
}

export interface BrandVideoStyle {
  pacing?: string;
  transitions?: string;
  movement?: string;
  musicMood?: string;
}

export interface BrandKit {
  /** Legacy single-hex fields */
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  primaryFont?: string;
  secondaryFont?: string;
  voiceSummary?: string;
  voiceDna?: BrandVoiceDna;
  /** Per-language voice profiles */
  voiceProfiles?: Record<string, BrandVoiceDna>;

  colorPalette?: BrandColorPaletteEntry[];
  typography?: {
    headingFont?: string;
    bodyFont?: string;
    accentFont?: string;
    fontPairings?: string[];
  };
  imageStyle?: BrandImageStyle;
  videoStyle?: BrandVideoStyle;
  moodBoardAssetIds?: string[];
  stylePresetCompiled?: string | null;
  stylePresetVersion?: number;
  /** e.g. pulse auto-extract */
  source?: string;
  /** Cached Brand Intelligence Brief from POST /clients/:id/intelligence */
  intelligenceBrief?: unknown;
  intelligenceBriefGeneratedAt?: string;
  [key: string]: unknown;
}

export function asBrandKit(raw: unknown): BrandKit {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw as BrandKit;
  return {};
}
