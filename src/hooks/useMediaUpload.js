import { useCallback, useEffect, useRef, useState } from 'react';
import { validateMediaFile } from '../utils/fileValidation';
import {
  createMediaObjectUrl,
  fetchSampleMediaFile,
  revokeMediaObjectUrl,
} from '../services/mediaService';

export function useMediaUpload() {
  const [mediaState, setMediaState] = useState({
    file: null,
    objectUrl: null,
    mediaKind: null,
    extension: '',
    warning: null,
  });
  const [error, setError] = useState(null);
  const [isLoadingSample, setIsLoadingSample] = useState(false);

  const activeUrlRef = useRef(null);

  useEffect(() => {
    return () => {
      revokeMediaObjectUrl(activeUrlRef.current);
      activeUrlRef.current = null;
    };
  }, []);

  const loadValidatedFile = useCallback((candidateFile) => {
    const result = validateMediaFile(candidateFile);

    if (!result.valid) {
      setError(result.error);
      return false;
    }

    const nextUrl = createMediaObjectUrl(candidateFile);
    revokeMediaObjectUrl(activeUrlRef.current);
    activeUrlRef.current = nextUrl;

    setError(null);
    setMediaState({
      file: candidateFile,
      objectUrl: nextUrl,
      mediaKind: result.mediaKind,
      extension: result.extension,
      warning: result.warning,
    });
    return true;
  }, []);

  const removeMedia = useCallback(() => {
    revokeMediaObjectUrl(activeUrlRef.current);
    activeUrlRef.current = null;
    setError(null);
    setMediaState({
      file: null,
      objectUrl: null,
      mediaKind: null,
      extension: '',
      warning: null,
    });
  }, []);

  const loadSample = useCallback(
    async (sample) => {
      setIsLoadingSample(true);
      setError(null);
      try {
        const sampleFile = await fetchSampleMediaFile(sample);
        loadValidatedFile(sampleFile);
      } catch (err) {
        setError(err?.message || 'Unable to load sample audio recording.');
      } finally {
        setIsLoadingSample(false);
      }
    },
    [loadValidatedFile]
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    file: mediaState.file,
    objectUrl: mediaState.objectUrl,
    mediaKind: mediaState.mediaKind,
    extension: mediaState.extension,
    warning: mediaState.warning,
    error,
    isLoadingSample,
    selectFile: loadValidatedFile,
    removeMedia,
    loadSample,
    clearError,
  };
}
