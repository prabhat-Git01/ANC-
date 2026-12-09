import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Synchronized audio/video playback state controller.
 */
export function useAudioPlayback(objectUrl, fallbackDuration = null) {
  const mediaRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.9);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackError, setPlaybackError] = useState(null);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(fallbackDuration || 0);
    setPlaybackError(null);
  }, [objectUrl, fallbackDuration]);

  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;

    el.volume = isMuted ? 0 : volume;
    el.muted = isMuted;
  }, [volume, isMuted, objectUrl]);

  const bindMediaEvents = useCallback(
    () => ({
      onLoadedMetadata: (e) => {
        const d = e.currentTarget.duration;
        if (Number.isFinite(d) && d > 0) {
          setDuration(d);
        }
        setPlaybackError(null);
      },
      onTimeUpdate: (e) => {
        setCurrentTime(e.currentTarget.currentTime || 0);
      },
      onEnded: () => {
        setIsPlaying(false);
      },
      onPause: () => {
        setIsPlaying(false);
      },
      onPlay: () => {
        setIsPlaying(true);
      },
      onError: () => {
        setIsPlaying(false);
        setPlaybackError('Media playback failed in this browser for the selected file.');
      },
    }),
    []
  );

  const play = useCallback(async () => {
    const el = mediaRef.current;
    if (!el) return;
    try {
      await el.play();
      setIsPlaying(true);
      setPlaybackError(null);
    } catch {
      setIsPlaying(false);
      setPlaybackError('Unable to start playback. The browser may not support this codec.');
    }
  }, []);

  const pause = useCallback(() => {
    const el = mediaRef.current;
    if (!el) return;
    el.pause();
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  }, [isPlaying, play, pause]);

  const seekTo = useCallback(
    (timeSeconds) => {
      const el = mediaRef.current;
      const maxDuration = el && Number.isFinite(el.duration) ? el.duration : duration;
      const clamped = Math.max(0, Math.min(timeSeconds, maxDuration || 0));
      if (el) {
        el.currentTime = clamped;
      }
      setCurrentTime(clamped);
    },
    [duration]
  );

  const skipBy = useCallback(
    (deltaSeconds) => {
      seekTo(currentTime + deltaSeconds);
    },
    [currentTime, seekTo]
  );

  const setVolume = useCallback(
    (nextVol) => {
      const clamped = Math.max(0, Math.min(1, nextVol));
      setVolumeState(clamped);
      if (clamped > 0 && isMuted) {
        setIsMuted(false);
      }
    },
    [isMuted]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  return {
    mediaRef,
    isPlaying,
    currentTime,
    duration: duration || fallbackDuration || 0,
    volume,
    isMuted,
    playbackError,
    bindMediaEvents,
    play,
    pause,
    togglePlay,
    seekTo,
    skipBy,
    setVolume,
    toggleMute,
  };
}
