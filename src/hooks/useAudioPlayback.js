import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Synchronized audio/video playback state controller.
 *
 * `src` is the stream currently loaded in the media element. `resetKey` identifies the
 * uploaded file: playback resets when it changes, while swapping `src` alone (Original vs
 * Enhanced) keeps the playhead position and play state.
 */
export function useAudioPlayback(src, fallbackDuration = null, resetKey = src) {
  const mediaRef = useRef(null);
  const positionRef = useRef({ time: 0, playing: false });
  const restoreRef = useRef(null);
  const previousRef = useRef({ src, resetKey });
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
    positionRef.current = { time: 0, playing: false };
  }, [resetKey, fallbackDuration]);

  // Runs after the element's src attribute changed but before its queued media events,
  // so positionRef still holds the position in the previous stream.
  useLayoutEffect(() => {
    const previous = previousRef.current;
    const swappedStream = previous.src !== src && previous.resetKey === resetKey;
    restoreRef.current = swappedStream ? { ...positionRef.current } : null;
    previousRef.current = { src, resetKey };
  }, [src, resetKey]);

  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;

    el.volume = isMuted ? 0 : volume;
    el.muted = isMuted;
  }, [volume, isMuted, src]);

  const bindMediaEvents = useCallback(
    () => ({
      onLoadedMetadata: (e) => {
        const el = e.currentTarget;
        const d = el.duration;
        if (Number.isFinite(d) && d > 0) {
          setDuration(d);
        }
        setPlaybackError(null);

        const restore = restoreRef.current;
        restoreRef.current = null;
        if (restore) {
          const maxTime = Number.isFinite(d) ? d : restore.time;
          el.currentTime = Math.min(restore.time, maxTime);
          setCurrentTime(el.currentTime);
          positionRef.current = { time: el.currentTime, playing: restore.playing };
          if (restore.playing) {
            el.play().catch(() => setIsPlaying(false));
          }
        }
      },
      onTimeUpdate: (e) => {
        if (restoreRef.current) return; // stream is being swapped; keep the old position
        const time = e.currentTarget.currentTime || 0;
        positionRef.current.time = time;
        setCurrentTime(time);
      },
      onEnded: () => {
        positionRef.current.playing = false;
        setIsPlaying(false);
      },
      onPause: () => {
        if (restoreRef.current) return;
        positionRef.current.playing = false;
        setIsPlaying(false);
      },
      onPlay: () => {
        positionRef.current.playing = true;
        setIsPlaying(true);
      },
      onError: () => {
        restoreRef.current = null;
        positionRef.current.playing = false;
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
      positionRef.current.time = clamped;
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
