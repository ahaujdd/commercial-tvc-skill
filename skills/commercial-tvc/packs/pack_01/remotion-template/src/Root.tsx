import React from 'react';
import { Composition } from 'remotion';
import { CommercialTVC } from './CommercialTVC';
import config from './config.json';
import type { TVCConfig } from './schema';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="CommercialTVC"
      component={CommercialTVC}
      durationInFrames={1100}
      fps={50}
      width={1080}
      height={1920}
      defaultProps={{ config: config as TVCConfig }}
    />
  );
};
