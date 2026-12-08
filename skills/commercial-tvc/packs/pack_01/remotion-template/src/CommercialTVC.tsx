import React, { useEffect, useState } from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { ClipSlotConfig, SceneCopyConfig, TVCConfig } from './schema';

const FPS = 50;

const FontLoader: React.FC<{ typography: TVCConfig['typography'] }> = ({ typography }) => {
  const [handle] = useState(() => delayRender('Loading brand fonts'));

  useEffect(() => {
    const loadFonts = async () => {
      try {
        const displayFace = new FontFace(
          typography.displayFontFamily,
          `url(${staticFile(`fonts/${typography.displayFontFile}`)})`
        );
        await displayFace.load();
        document.fonts.add(displayFace);

        if (typography.bodyFontFile && typography.bodyFontFamily) {
          const bodyFace = new FontFace(
            typography.bodyFontFamily,
            `url(${staticFile(`fonts/${typography.bodyFontFile}`)})`
          );
          await bodyFace.load();
          document.fonts.add(bodyFace);
        }
      } catch (err) {
        console.warn('Font load fallback triggered:', err);
      } finally {
        continueRender(handle);
      }
    };
    loadFonts();
  }, [handle, typography]);

  return null;
};

const TopTypography: React.FC<{
  copy: SceneCopyConfig;
  palette: TVCConfig['palette'];
  typography: TVCConfig['typography'];
  durationFrames: number;
  compact?: boolean;
}> = ({ copy, palette, typography, durationFrames, compact = false }) => {
  const frame = useCurrentFrame();
  const isLight = copy.tone !== 'dark';
  const primaryColor = isLight ? '#FFFFFF' : palette.inkPrimary;
  const secondaryColor = isLight ? 'rgba(255,255,255,0.82)' : palette.inkSecondary;

  const enterY = interpolate(frame, [0, 14], [28, 0], {
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const enterOpacity = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: 'clamp' });
  const exitOpacity = interpolate(frame, [durationFrames - 8, durationFrames], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: compact ? 380 : 500,
        paddingTop: compact ? 86 : 112,
        paddingLeft: 64,
        paddingRight: 64,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        background: isLight
          ? `linear-gradient(180deg, ${palette.scrimTop} 0%, rgba(0,0,0,0) 100%)`
          : 'none',
        opacity: enterOpacity * exitOpacity,
        transform: `translateY(${enterY}px)`,
        zIndex: 20,
        pointerEvents: 'none',
      }}
    >
      {copy.eyebrow ? (
        <div
          style={{
            fontFamily: typography.bodyFontFamily || typography.displayFontFamily,
            fontSize: compact ? 24 : 26,
            letterSpacing: '0.26em',
            textTransform: 'uppercase',
            color: isLight ? 'rgba(255,255,255,0.85)' : palette.accent,
            marginBottom: 16,
            fontWeight: 500,
          }}
        >
          {copy.eyebrow}
        </div>
      ) : null}

      <div
        style={{
          fontFamily: typography.displayFontFamily,
          fontSize: compact ? 64 : 84,
          lineHeight: 1.12,
          fontWeight: typography.displayWeight ?? 600,
          letterSpacing: `${typography.letterSpacingEm ?? 0.06}em`,
          color: primaryColor,
          textShadow: isLight ? '0 10px 34px rgba(0,0,0,0.34)' : 'none',
          maxWidth: 940,
        }}
      >
        {copy.headline}
      </div>

      {copy.subline ? (
        <div
          style={{
            marginTop: 18,
            fontFamily: typography.bodyFontFamily || typography.displayFontFamily,
            fontSize: compact ? 30 : 34,
            lineHeight: 1.35,
            letterSpacing: '0.08em',
            color: secondaryColor,
            fontWeight: 400,
          }}
        >
          {copy.subline}
        </div>
      ) : null}
    </div>
  );
};

/* ===========================
   S1: 悬念钩子 (0.0s - 1.8s, 90f)
   双杯悬浮、全程无字抓眼球
   =========================== */
const SceneS1Hook: React.FC<{ config: TVCConfig }> = ({ config }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pop1 = spring({ frame, fps, config: { damping: 16, stiffness: 120, mass: 0.9 } });
  const pop2 = spring({ frame: Math.max(0, frame - 7), fps, config: { damping: 16, stiffness: 120, mass: 0.9 } });

  const float1 = Math.sin(frame / 14) * 14;
  const float2 = Math.cos(frame / 14) * 14;

  const zoomOutRush = interpolate(frame, [76, 89], [1, 1.14], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.in(Easing.cubic),
  });

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 44%, ${config.palette.bgSecondary} 0%, ${config.palette.bgPrimary} 72%)`,
        overflow: 'hidden',
        transform: `scale(${zoomOutRush})`,
      }}
    >
      {/* Subtle studio aura */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '48%',
          width: 920,
          height: 920,
          borderRadius: '50%',
          transform: 'translate(-50%, -50%)',
          background: `radial-gradient(circle, ${config.palette.accent}24 0%, transparent 66%)`,
          filter: 'blur(24px)',
        }}
      />

      {/* Left / Back SKU */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '52%',
          width: 610,
          transform: `translate(-78%, -50%) translateY(${(1 - pop1) * 260 + float1}px) rotate(${interpolate(pop1, [0, 1], [-14, -7])}deg) scale(${0.86 + pop1 * 0.14})`,
          opacity: pop1,
          filter: 'drop-shadow(0 44px 48px rgba(0,0,0,0.22))',
        }}
      >
        <Img src={staticFile(config.assets.sku1Cutout)} style={{ width: '100%', height: 'auto' }} />
      </div>

      {/* Right / Front SKU */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '54%',
          width: 640,
          transform: `translate(-20%, -50%) translateY(${(1 - pop2) * 300 + float2}px) rotate(${interpolate(pop2, [0, 1], [15, 6])}deg) scale(${0.86 + pop2 * 0.14})`,
          opacity: pop2,
          filter: 'drop-shadow(0 52px 58px rgba(0,0,0,0.28))',
        }}
      >
        <Img src={staticFile(config.assets.sku2Cutout)} style={{ width: '100%', height: 'auto' }} />
      </div>
    </AbsoluteFill>
  );
};

/* ===========================
   S2: 破框展示 (1.8s - 3.8s, 100f)
   =========================== */
const SceneS2Breakout: React.FC<{ config: TVCConfig }> = ({ config }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cupSpring = spring({ frame, fps, config: { damping: 15, stiffness: 140 } });
  const bgScale = interpolate(frame, [0, 99], [1.04, 1.14], { extrapolateRight: 'clamp' });
  const cardScale = interpolate(frame, [0, 16], [0.92, 1], {
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  return (
    <AbsoluteFill style={{ backgroundColor: config.palette.bgPrimary, overflow: 'hidden' }}>
      {/* Softened full-bleed background */}
      <AbsoluteFill style={{ transform: `scale(${bgScale})`, opacity: 0.24 }}>
        <Img
          src={staticFile(config.assets.tabletopFlatlay)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(6px)' }}
        />
      </AbsoluteFill>

      <TopTypography
        copy={config.scenes.s2}
        palette={config.palette}
        typography={config.typography}
        durationFrames={100}
      />

      {/* Editorial frame */}
      <div
        style={{
          position: 'absolute',
          left: 110,
          right: 110,
          top: 560,
          bottom: 210,
          borderRadius: 44,
          border: `3px solid ${config.palette.frameBorder}`,
          background: config.palette.surfaceCard,
          overflow: 'hidden',
          transform: `scale(${cardScale})`,
          boxShadow: '0 40px 90px rgba(0,0,0,0.16)',
        }}
      >
        <Img
          src={staticFile(config.assets.tabletopFlatlay)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${bgScale})` }}
        />
      </div>

      {/* Product breaking out of top of the frame */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 505,
          width: 640,
          transform: `translateX(-50%) translateY(${(1 - cupSpring) * 200}px) scale(${0.92 + cupSpring * 0.1})`,
          filter: 'drop-shadow(0 46px 52px rgba(0,0,0,0.30))',
          zIndex: 12,
        }}
      >
        <Img src={staticFile(config.assets.sku1Cutout)} style={{ width: '100%', height: 'auto' }} />
      </div>
    </AbsoluteFill>
  );
};

/* ===========================
   S3 / S4 / S5: 9:16 实拍肉片幕 (各 2.0s, 100f)
   =========================== */
const SceneMacroClip: React.FC<{
  config: TVCConfig;
  clip: ClipSlotConfig;
  copy: SceneCopyConfig;
  wipeIn?: boolean;
}> = ({ config, clip, copy, wipeIn = false }) => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, 99], [1.0, 1.055], { extrapolateRight: 'clamp' });
  const wipeProgress = wipeIn
    ? interpolate(frame, [0, 10], [100, 0], {
        extrapolateRight: 'clamp',
        easing: Easing.out(Easing.cubic),
      })
    : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: config.palette.bgPrimary,
        clipPath: wipeIn ? `inset(0 0 0 ${wipeProgress}%)` : undefined,
        overflow: 'hidden',
      }}
    >
      <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
        <OffthreadVideo
          src={staticFile(clip.file)}
          startFrom={Math.round(clip.trimStartSec * FPS)}
          playbackRate={clip.playbackRate ?? 1}
          volume={clip.volume ?? 0}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </AbsoluteFill>

      <TopTypography
        copy={copy}
        palette={config.palette}
        typography={config.typography}
        durationFrames={100}
      />
    </AbsoluteFill>
  );
};

/* ===========================
   S6A + S6B: 换杯舞台 (9.8s - 14.2s, 220f)
   下半屏 90° 俯拍桌面锁死不动，上半屏 16:9 流体翻涌，双单品电梯无缝换杯
   =========================== */
const SceneS6ElevatorStage: React.FC<{ config: TVCConfig }> = ({ config }) => {
  const frame = useCurrentFrame();
  const swapFrame = 110; // 2.2s into S6

  // Elevator transition across frames 100..120
  const cup1Y = interpolate(frame, [0, 14, swapFrame - 10, swapFrame + 4], [260, 0, 0, 980], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const cup1Blur = interpolate(frame, [swapFrame - 10, swapFrame - 2, swapFrame + 4], [0, 14, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const cup2Y = interpolate(frame, [swapFrame - 4, swapFrame + 12], [-1050, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.back(1.15)),
  });
  const cup2Blur = interpolate(frame, [swapFrame - 4, swapFrame + 4, swapFrame + 12], [18, 8, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const isPhaseB = frame >= swapFrame;

  return (
    <AbsoluteFill style={{ backgroundColor: config.palette.bgPrimary, overflow: 'hidden' }}>
      {/* Upper Stage (54% height): 16:9 Google Flow fluid backdrop */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 1036,
          overflow: 'hidden',
        }}
      >
        <Sequence from={0} durationInFrames={swapFrame}>
          <AbsoluteFill>
            <OffthreadVideo
              src={staticFile(config.clips.s6a.file)}
              startFrom={Math.round(config.clips.s6a.trimStartSec * FPS)}
              playbackRate={config.clips.s6a.playbackRate ?? 1}
              volume={config.clips.s6a.volume ?? 0}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </AbsoluteFill>
          <TopTypography
            copy={config.scenes.s6a}
            palette={config.palette}
            typography={config.typography}
            durationFrames={swapFrame}
            compact
          />
        </Sequence>

        <Sequence from={swapFrame} durationInFrames={110}>
          <AbsoluteFill>
            <OffthreadVideo
              src={staticFile(config.clips.s6b.file)}
              startFrom={Math.round(config.clips.s6b.trimStartSec * FPS)}
              playbackRate={config.clips.s6b.playbackRate ?? 1}
              volume={config.clips.s6b.volume ?? 0}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </AbsoluteFill>
          <TopTypography
            copy={config.scenes.s6b}
            palette={config.palette}
            typography={config.typography}
            durationFrames={110}
            compact
          />
        </Sequence>
      </div>

      {/* Lower Stage (46% height): LOCKED 90-degree overhead full-bleed tabletop */}
      <div
        style={{
          position: 'absolute',
          top: 1036,
          left: 0,
          right: 0,
          bottom: 0,
          overflow: 'hidden',
          boxShadow: '0 -24px 60px rgba(0,0,0,0.28)',
        }}
      >
        <Img
          src={staticFile(config.assets.tabletopFlatlay)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center center' }}
        />
        {/* Subtle contact depth shadow directly under cup center */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 410,
            width: 440,
            height: 110,
            borderRadius: '50%',
            transform: 'translateX(-50%)',
            background: 'radial-gradient(ellipse, rgba(0,0,0,0.42) 0%, transparent 72%)',
            filter: 'blur(14px)',
          }}
        />
      </div>

      {/* Horizon separator hairline */}
      <div
        style={{
          position: 'absolute',
          top: 1035,
          left: 0,
          right: 0,
          height: 2,
          background: 'rgba(255,255,255,0.28)',
          zIndex: 15,
        }}
      />

      {/* Elevator Cup 1 */}
      {frame < swapFrame + 6 ? (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 635,
            width: 600,
            transform: `translateX(-50%) translateY(${cup1Y}px)`,
            filter: `blur(${cup1Blur}px) drop-shadow(0 38px 42px rgba(0,0,0,0.34))`,
            zIndex: 25,
          }}
        >
          <Img src={staticFile(config.assets.sku1Cutout)} style={{ width: '100%', height: 'auto' }} />
        </div>
      ) : null}

      {/* Elevator Cup 2 */}
      {frame >= swapFrame - 4 ? (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 635,
            width: 600,
            transform: `translateX(-50%) translateY(${cup2Y}px)`,
            filter: `blur(${cup2Blur}px) drop-shadow(0 38px 42px rgba(0,0,0,0.34))`,
            zIndex: 26,
          }}
        >
          <Img src={staticFile(config.assets.sku2Cutout)} style={{ width: '100%', height: 'auto' }} />
        </div>
      ) : null}

      {/* Bottom SKU Pill Indicator */}
      <div
        style={{
          position: 'absolute',
          bottom: 78,
          left: '50%',
          transform: 'translateX(-50%)',
          padding: '16px 40px',
          borderRadius: 999,
          backgroundColor: 'rgba(12, 14, 18, 0.72)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255,255,255,0.22)',
          color: '#FFFFFF',
          fontFamily: config.typography.displayFontFamily,
          fontSize: 32,
          letterSpacing: '0.1em',
          zIndex: 30,
        }}
      >
        {isPhaseB ? config.brand.sku2Name : config.brand.sku1Name}
      </div>
    </AbsoluteFill>
  );
};

/* ===========================
   S7: 记忆高潮 (14.2s - 17.0s, 140f)
   三栏反向滚动 + 半杯拼合原料 + 结尾极速甩屏
   =========================== */
const SceneS7Climax: React.FC<{ config: TVCConfig }> = ({ config }) => {
  const frame = useCurrentFrame();

  // Reverse scroll columns decelerate into crisp lockup at frame 55..124, then whip pan up at 126..139
  const scrollEased = interpolate(frame, [0, 56], [0, 1], {
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.poly(4)),
  });
  const col1Y = interpolate(scrollEased, [0, 1], [-540, 0]);
  const col2Y = interpolate(scrollEased, [0, 1], [620, 0]);
  const col3Y = interpolate(scrollEased, [0, 1], [-580, 0]);

  const whipY = interpolate(frame, [126, 139], [0, -1920], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.in(Easing.cubic),
  });
  const whipBlur = interpolate(frame, [126, 136], [0, 22], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const ingredientSrc = staticFile(config.assets.s7IngredientStill || config.assets.tabletopFlatlay);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: config.palette.bgPrimary,
        transform: `translateY(${whipY}px)`,
        filter: whipBlur > 0.5 ? `blur(${whipBlur}px)` : undefined,
        overflow: 'hidden',
      }}
    >
      {/* 3 Vertical Reverse-Scrolling Columns */}
      <div style={{ display: 'flex', width: '100%', height: '100%', gap: 10, padding: '0 10px' }}>
        {/* Left Column: SKU 1 detail + ingredient */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            transform: `translateY(${col1Y}px)`,
          }}
        >
          <div style={{ flex: 1, borderRadius: 24, overflow: 'hidden', background: config.palette.bgSecondary, position: 'relative' }}>
            <Img src={ingredientSrc} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scale(1.25)' }} />
          </div>
          <div style={{ flex: 1.4, borderRadius: 24, overflow: 'hidden', background: config.palette.surfaceCard, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Img src={staticFile(config.assets.sku1Cutout)} style={{ width: '135%', height: 'auto', transform: 'translateX(12%)' }} />
          </div>
          <div style={{ flex: 1, borderRadius: 24, overflow: 'hidden', background: config.palette.bgSecondary }}>
            <Img src={ingredientSrc} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'left bottom' }} />
          </div>
        </div>

        {/* Center Column: Hero Split Cup + Ingredient Merge */}
        <div
          style={{
            flex: 1.15,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            transform: `translateY(${col2Y}px)`,
          }}
        >
          <div style={{ flex: 1.1, borderRadius: 24, overflow: 'hidden', background: config.palette.bgSecondary, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
            <Img src={staticFile(config.assets.sku2Cutout)} style={{ width: '122%', height: 'auto', transform: 'translateY(14%)' }} />
          </div>
          <div
            style={{
              flex: 1.35,
              borderRadius: 24,
              overflow: 'hidden',
              position: 'relative',
              background: config.palette.accent,
              display: 'flex',
            }}
          >
            {/* Left half: real product cup */}
            <div style={{ width: '50%', height: '100%', overflow: 'hidden', background: config.palette.surfaceCard, position: 'relative' }}>
              <Img
                src={staticFile(config.assets.sku1Cutout)}
                style={{ position: 'absolute', right: -155, top: '50%', width: 390, transform: 'translateY(-50%)' }}
              />
            </div>
            {/* Right half: macro raw ingredient texture */}
            <div style={{ width: '50%', height: '100%', overflow: 'hidden' }}>
              <Img src={ingredientSrc} style={{ width: '200%', height: '100%', objectFit: 'cover', transform: 'scale(1.3)' }} />
            </div>
          </div>
          <div style={{ flex: 0.95, borderRadius: 24, overflow: 'hidden', background: config.palette.surfaceCard }}>
            <Img src={ingredientSrc} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'right top' }} />
          </div>
        </div>

        {/* Right Column: Ingredient + SKU 2 detail */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            transform: `translateY(${col3Y}px)`,
          }}
        >
          <div style={{ flex: 1, borderRadius: 24, overflow: 'hidden', background: config.palette.bgSecondary }}>
            <Img src={ingredientSrc} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'right bottom' }} />
          </div>
          <div style={{ flex: 1.4, borderRadius: 24, overflow: 'hidden', background: config.palette.surfaceCard, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Img src={staticFile(config.assets.sku2Cutout)} style={{ width: '135%', height: 'auto', transform: 'translateX(-12%)' }} />
          </div>
          <div style={{ flex: 1, borderRadius: 24, overflow: 'hidden', background: config.palette.bgSecondary }}>
            <Img src={ingredientSrc} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scale(1.2)' }} />
          </div>
        </div>
      </div>

      {/* Center High-Contrast Commercial Punchline Banner */}
      <div
        style={{
          position: 'absolute',
          left: 72,
          right: 72,
          top: '50%',
          transform: 'translateY(-50%)',
          padding: '40px 44px',
          borderRadius: 32,
          background: 'rgba(12, 15, 18, 0.78)',
          backdropFilter: 'blur(16px)',
          border: `2px solid ${config.palette.accent}`,
          textAlign: 'center',
          boxShadow: '0 32px 80px rgba(0,0,0,0.4)',
        }}
      >
        <div
          style={{
            fontFamily: config.typography.bodyFontFamily || config.typography.displayFontFamily,
            fontSize: 26,
            letterSpacing: '0.26em',
            color: config.palette.accent,
            marginBottom: 14,
          }}
        >
          {config.scenes.s7.eyebrow}
        </div>
        <div
          style={{
            fontFamily: config.typography.displayFontFamily,
            fontSize: 72,
            fontWeight: config.typography.displayWeight ?? 600,
            letterSpacing: '0.08em',
            color: '#FFFFFF',
            lineHeight: 1.15,
          }}
        >
          {config.scenes.s7.headline}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ===========================
   S8: 定版 KV (17.0s - 22.0s, 250f, 留足 5 秒收尾)
   =========================== */
const SceneS8Lockup: React.FC<{ config: TVCConfig }> = ({ config }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const settle = spring({ frame, fps, config: { damping: 18, stiffness: 110 } });
  const textFade = interpolate(frame, [8, 28], [0, 1], { extrapolateRight: 'clamp' });
  const textLift = interpolate(frame, [8, 28], [32, 0], {
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const shimmerX = interpolate(frame, [35, 115], [-400, 1500], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, ${config.palette.bgPrimary} 0%, ${config.palette.bgSecondary} 62%, ${config.palette.surfaceCard} 100%)`,
        overflow: 'hidden',
      }}
    >
      {/* Subtle studio podium glow */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 1320,
          width: 900,
          height: 180,
          borderRadius: '50%',
          transform: 'translateX(-50%)',
          background: 'radial-gradient(ellipse, rgba(0,0,0,0.22) 0%, transparent 72%)',
          filter: 'blur(22px)',
        }}
      />

      {/* Top Brand Lockup & Headline */}
      <div
        style={{
          position: 'absolute',
          top: 118,
          left: 64,
          right: 64,
          textAlign: 'center',
          opacity: textFade,
          transform: `translateY(${textLift}px)`,
          zIndex: 20,
        }}
      >
        <div
          style={{
            fontFamily: config.typography.bodyFontFamily || config.typography.displayFontFamily,
            fontSize: 28,
            letterSpacing: '0.32em',
            color: config.palette.accent,
            marginBottom: 18,
            fontWeight: 600,
          }}
        >
          {config.scenes.s8.eyebrow}
        </div>
        <div
          style={{
            fontFamily: config.typography.displayFontFamily,
            fontSize: 88,
            lineHeight: 1.12,
            fontWeight: config.typography.displayWeight ?? 600,
            letterSpacing: `${config.typography.letterSpacingEm ?? 0.06}em`,
            color: config.palette.inkPrimary,
          }}
        >
          {config.scenes.s8.headline}
        </div>
        <div
          style={{
            marginTop: 18,
            fontFamily: config.typography.bodyFontFamily || config.typography.displayFontFamily,
            fontSize: 34,
            letterSpacing: '0.12em',
            color: config.palette.inkSecondary,
          }}
        >
          {config.scenes.s8.subline}
        </div>
      </div>

      {/* Centered Hero Duo Lockup */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 525,
          width: 455,
          transform: `translateX(-84%) translateY(${(1 - settle) * 90}px) rotate(-4deg) scale(${0.92 + settle * 0.08})`,
          filter: 'drop-shadow(0 34px 38px rgba(0,0,0,0.22))',
          zIndex: 10,
        }}
      >
        <Img src={staticFile(config.assets.sku1Cutout)} style={{ width: '100%', height: 'auto' }} />
      </div>

      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 548,
          width: 472,
          transform: `translateX(-14%) translateY(${(1 - settle) * 110}px) rotate(4deg) scale(${0.92 + settle * 0.08})`,
          filter: 'drop-shadow(0 40px 44px rgba(0,0,0,0.28))',
          zIndex: 12,
        }}
      >
        <Img src={staticFile(config.assets.sku2Cutout)} style={{ width: '100%', height: 'auto' }} />
      </div>

      {/* Subtle diagonal specular sweep */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: shimmerX,
          width: 240,
          transform: 'skewX(-18deg)',
          background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.16), transparent)',
          pointerEvents: 'none',
          zIndex: 18,
        }}
      />

      {/* Footer Brand Signature & CTA */}
      <div
        style={{
          position: 'absolute',
          bottom: 92,
          left: 72,
          right: 72,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 18,
          opacity: textFade,
          zIndex: 30,
        }}
      >
        {config.scenes.s8.ctaPill ? (
          <div
            style={{
              padding: '18px 52px',
              borderRadius: 999,
              backgroundColor: config.palette.inkPrimary,
              color: config.palette.bgPrimary,
              fontFamily: config.typography.displayFontFamily,
              fontSize: 32,
              letterSpacing: '0.14em',
              fontWeight: 500,
            }}
          >
            {config.scenes.s8.ctaPill}
          </div>
        ) : null}

        <div
          style={{
            fontFamily: config.typography.bodyFontFamily || config.typography.displayFontFamily,
            fontSize: 28,
            letterSpacing: '0.24em',
            color: config.palette.inkPrimary,
            fontWeight: 600,
          }}
        >
          {config.brand.nameCn} · {config.brand.nameEn}
        </div>
        <div
          style={{
            fontFamily: config.typography.bodyFontFamily || config.typography.displayFontFamily,
            fontSize: 22,
            letterSpacing: '0.1em',
            color: config.palette.inkSecondary,
          }}
        >
          {config.brand.footerNote}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const CommercialTVC: React.FC<{ config: TVCConfig }> = ({ config }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: config.palette.bgPrimary }}>
      <FontLoader typography={config.typography} />

      {config.assets.masterAudio ? (
        <Audio src={staticFile(config.assets.masterAudio)} />
      ) : null}

      {/* S1: 0.0s - 1.8s (90f) */}
      <Sequence from={0} durationInFrames={90}>
        <SceneS1Hook config={config} />
      </Sequence>

      {/* S2: 1.8s - 3.8s (100f) */}
      <Sequence from={90} durationInFrames={100}>
        <SceneS2Breakout config={config} />
      </Sequence>

      {/* S3: 3.8s - 5.8s (100f) */}
      <Sequence from={190} durationInFrames={100}>
        <SceneMacroClip config={config} clip={config.clips.s3} copy={config.scenes.s3} />
      </Sequence>

      {/* S4: 5.8s - 7.8s (100f) */}
      <Sequence from={290} durationInFrames={100}>
        <SceneMacroClip config={config} clip={config.clips.s4} copy={config.scenes.s4} wipeIn />
      </Sequence>

      {/* S5: 7.8s - 9.8s (100f) */}
      <Sequence from={390} durationInFrames={100}>
        <SceneMacroClip config={config} clip={config.clips.s5} copy={config.scenes.s5} />
      </Sequence>

      {/* S6A + S6B: 9.8s - 14.2s (220f) */}
      <Sequence from={490} durationInFrames={220}>
        <SceneS6ElevatorStage config={config} />
      </Sequence>

      {/* S7: 14.2s - 17.0s (140f) */}
      <Sequence from={710} durationInFrames={140}>
        <SceneS7Climax config={config} />
      </Sequence>

      {/* S8: 17.0s - 22.0s (250f) */}
      <Sequence from={850} durationInFrames={250}>
        <SceneS8Lockup config={config} />
      </Sequence>
    </AbsoluteFill>
  );
};
