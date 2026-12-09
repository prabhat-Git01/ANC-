import { useEffect, useState } from 'react';
import { extractNativeMediaMetadata } from '../services/mediaService';
import { analyzeMediaWaveform } from '../services/waveformService';

const INITIAL_METADATA = {
  duration: null,
  videoWidth: null,
  videoHeight: null,
  playable: true,
  metadataError: null,
  peaks: null,
  audioStats: null,
  waveformDecoded: false,
  waveformMessage: null,
  isAnalyzing: false,
};

export function useMediaMetadata(file, objectUrl, mediaKind) {
  const [metadata, setMetadata] = useState(INITIAL_METADATA);

  useEffect(() => {
    if (!file || !objectUrl || !mediaKind) {
      setMetadata(INITIAL_METADATA);
      return;
    }

    let cancelled = false;
    setMetadata((prev) => ({
      ...prev,
      isAnalyzing: true,
      metadataError: null,
      waveformMessage: null,
      peaks: null,
      audioStats: null,
    }));

    Promise.all([
      extractNativeMediaMetadata(objectUrl, mediaKind),
      analyzeMediaWaveform(file),
    ]).then(([nativeMeta, waveformMeta]) => {
      if (cancelled) return;

      const resolvedDuration = nativeMeta.duration ?? waveformMeta.audioStats?.duration ?? null;

      setMetadata({
        duration: resolvedDuration,
        videoWidth: nativeMeta.videoWidth,
        videoHeight: nativeMeta.videoHeight,
        playable: nativeMeta.playable,
        metadataError: nativeMeta.error,
        peaks: waveformMeta.peaks,
        audioStats: waveformMeta.audioStats,
        waveformDecoded: waveformMeta.decoded,
        waveformMessage: waveformMeta.reason,
        isAnalyzing: false,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [file, objectUrl, mediaKind]);

  return metadata;
}
