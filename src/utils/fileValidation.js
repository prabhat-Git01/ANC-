export const MAX_FILE_SIZE_BYTES = 250 * 1024 * 1024; // 250 MB

export const SUPPORTED_AUDIO_EXTENSIONS = ['mp3', 'wav', 'm4a', 'aac', 'ogg'];
export const SUPPORTED_VIDEO_EXTENSIONS = ['mp4', 'mov', 'webm', 'mkv'];
export const ALL_SUPPORTED_EXTENSIONS = [
  ...SUPPORTED_AUDIO_EXTENSIONS,
  ...SUPPORTED_VIDEO_EXTENSIONS,
];

export const AUDIO_MIME_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/x-aac',
  'audio/ogg',
  'application/ogg',
];

export const VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-matroska',
  'video/matroska',
];

export const ACCEPT_ATTRIBUTE = [
  '.mp3',
  '.wav',
  '.m4a',
  '.aac',
  '.ogg',
  '.mp4',
  '.mov',
  '.webm',
  '.mkv',
  'audio/*',
  'video/*',
].join(',');

/**
 * Extracts normalized lowercase file extension without leading dot.
 */
export function getFileExtension(filename = '') {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() : '';
}

/**
 * Determines media kind ('audio' | 'video' | null) from file extension and MIME type.
 */
export function detectMediaKind(file) {
  if (!file) return null;
  const ext = getFileExtension(file.name);

  if (SUPPORTED_AUDIO_EXTENSIONS.includes(ext)) return 'audio';
  if (SUPPORTED_VIDEO_EXTENSIONS.includes(ext)) return 'video';

  if (file.type) {
    if (AUDIO_MIME_TYPES.includes(file.type)) return 'audio';
    if (VIDEO_MIME_TYPES.includes(file.type)) return 'video';
  }

  return null;
}

/**
 * Checks whether the current browser likely supports native preview playback for a file.
 */
export function checkBrowserPreviewSupport(file, mediaKind) {
  if (!file || !mediaKind) {
    return { supported: false, reason: 'Unsupported media format.' };
  }

  const ext = getFileExtension(file.name);
  const el = document.createElement(mediaKind === 'video' ? 'video' : 'audio');

  const mimeToTest =
    file.type ||
    (ext === 'mp3'
      ? 'audio/mpeg'
      : ext === 'wav'
        ? 'audio/wav'
        : ext === 'm4a'
          ? 'audio/mp4'
          : ext === 'aac'
            ? 'audio/aac'
            : ext === 'ogg'
              ? 'audio/ogg'
              : ext === 'mp4'
                ? 'video/mp4'
                : ext === 'webm'
                  ? 'video/webm'
                  : ext === 'mov'
                    ? 'video/quicktime'
                    : ext === 'mkv'
                      ? 'video/x-matroska'
                      : '');

  if (!mimeToTest) {
    return { supported: true, reason: null };
  }

  const canPlay = el.canPlayType(mimeToTest);
  if (canPlay === '') {
    return {
      supported: false,
      reason: `This browser does not natively report playback support for .${ext.toUpperCase()} (${mimeToTest}). Metadata and preview may be limited until processed by a server engine.`,
    };
  }

  return { supported: true, reason: null };
}

/**
 * Centralized validation for uploaded or dropped files.
 * Returns { valid: boolean, error: string | null, warning: string | null, mediaKind: 'audio' | 'video' | null, extension: string }
 */
export function validateMediaFile(file) {
  if (!file) {
    return {
      valid: false,
      error: 'No file was selected. Please choose an audio or video file to continue.',
      warning: null,
      mediaKind: null,
      extension: '',
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: `"${file.name}" appears to be an empty file (0 bytes).`,
      warning: null,
      mediaKind: null,
      extension: getFileExtension(file.name),
    };
  }

  const ext = getFileExtension(file.name);
  const mediaKind = detectMediaKind(file);

  const isKnownMime =
    !file.type ||
    AUDIO_MIME_TYPES.includes(file.type) ||
    VIDEO_MIME_TYPES.includes(file.type) ||
    file.type.startsWith('audio/') ||
    file.type.startsWith('video/');

  if (!mediaKind || !ALL_SUPPORTED_EXTENSIONS.includes(ext) || !isKnownMime) {
    return {
      valid: false,
      error: `Unsupported format${ext ? ` (.${ext.toUpperCase()})` : ''}. Supported audio: ${SUPPORTED_AUDIO_EXTENSIONS.map((e) => e.toUpperCase()).join(', ')}. Supported video: ${SUPPORTED_VIDEO_EXTENSIONS.map((e) => e.toUpperCase()).join(', ')}.`,
      warning: null,
      mediaKind: null,
      extension: ext,
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `"${file.name}" exceeds the 250 MB maximum upload size limit.`,
      warning: null,
      mediaKind,
      extension: ext,
    };
  }

  const previewSupport = checkBrowserPreviewSupport(file, mediaKind);

  return {
    valid: true,
    error: null,
    warning: previewSupport.supported ? null : previewSupport.reason,
    mediaKind,
    extension: ext,
  };
}
