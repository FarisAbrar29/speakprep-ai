const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/ogg;codecs=opus',
];

export function normalizeAudioMimeType(raw?: string | null): string {
  const base = (raw ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  if (base === 'audio/m4a' || base === 'audio/x-m4a') return 'audio/mp4';
  if (base.startsWith('audio/')) return base;

  if (
    typeof MediaRecorder !== 'undefined' &&
    typeof MediaRecorder.isTypeSupported === 'function' &&
    MediaRecorder.isTypeSupported('audio/mp4') &&
    !MediaRecorder.isTypeSupported('audio/webm')
  ) {
    return 'audio/mp4';
  }
  return 'audio/webm';
}

export function getAudioFileExtension(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('wav')) return 'wav';
  return 'webm';
}

export function createBestAudioRecorder(stream: MediaStream): {
  recorder: MediaRecorder;
  mimeType: string;
} {
  let selected = '';
  if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
    for (const candidate of MIME_CANDIDATES) {
      try {
        if (MediaRecorder.isTypeSupported(candidate)) {
          selected = candidate;
          break;
        }
      } catch {
        // Ignore unsupported candidate errors on older Safari versions
      }
    }
  }

  let recorder: MediaRecorder;
  if (selected) {
    try {
      recorder = new MediaRecorder(stream, { mimeType: selected });
    } catch {
      recorder = new MediaRecorder(stream);
      selected = '';
    }
  } else {
    recorder = new MediaRecorder(stream);
  }

  return {
    recorder,
    mimeType: normalizeAudioMimeType(recorder.mimeType || selected),
  };
}

export function buildRecordedAudioBlob(
  chunks: Blob[],
  recorderMime?: string | null,
  fallbackMime?: string
): Blob {
  const mime = normalizeAudioMimeType(
    recorderMime || chunks[0]?.type || fallbackMime
  );
  return new Blob(chunks, { type: mime });
}
