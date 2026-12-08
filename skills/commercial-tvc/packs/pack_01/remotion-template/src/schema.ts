export interface ClipSlotConfig {
  /** Path relative to public/, e.g. "clips/s3.mp4" */
  file: string;
  /** Valid zero-artifact start time in seconds (from Gate 2 12-frame audit) */
  trimStartSec: number;
  /** Playback rate, usually 1.0 */
  playbackRate?: number;
  /** Optional volume if using clip audio directly (normally 0 when using pre-mixed master audio) */
  volume?: number;
}

export interface SceneCopyConfig {
  eyebrow: string;
  headline: string;
  subline?: string;
  /** Light or dark text theme for the top 26% safe area */
  tone?: 'light' | 'dark';
}

export interface TVCConfig {
  brand: {
    nameCn: string;
    nameEn: string;
    campaignTag: string;
    sku1Name: string;
    sku1Sub: string;
    sku2Name: string;
    sku2Sub: string;
    footerNote: string;
  };
  palette: {
    bgPrimary: string;
    bgSecondary: string;
    surfaceCard: string;
    inkPrimary: string;
    inkSecondary: string;
    accent: string;
    scrimTop: string;
    frameBorder: string;
  };
  typography: {
    /** Font file placed in public/fonts/, e.g. "brand-display.ttf" */
    displayFontFile: string;
    displayFontFamily: string;
    displayWeight?: number;
    bodyFontFile?: string;
    bodyFontFamily?: string;
    letterSpacingEm?: number;
  };
  assets: {
    /** Transparent 4K cutout PNGs relative to public/ */
    sku1Cutout: string;
    sku2Cutout: string;
    /** 90-degree full-bleed overhead flat-lay tabletop PNG/JPG relative to public/ */
    tabletopFlatlay: string;
    /** Optional close-up ingredient visual for S7 split collage (defaults to tabletopFlatlay) */
    s7IngredientStill?: string;
    /** Pre-mixed final master audio (BGM + pure ASMR foley) relative to public/ */
    masterAudio?: string;
  };
  clips: {
    s3: ClipSlotConfig;
    s4: ClipSlotConfig;
    s5: ClipSlotConfig;
    s6a: ClipSlotConfig;
    s6b: ClipSlotConfig;
  };
  scenes: {
    s2: SceneCopyConfig;
    s3: SceneCopyConfig;
    s4: SceneCopyConfig;
    s5: SceneCopyConfig;
    s6a: SceneCopyConfig;
    s6b: SceneCopyConfig;
    s7: SceneCopyConfig;
    s8: {
      eyebrow: string;
      headline: string;
      subline: string;
      ctaPill?: string;
    };
  };
}
