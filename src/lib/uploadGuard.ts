export const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
export const MAX_TOTAL_AUDIO_BYTES = 30 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_ESSAY_CHARS = 15_000;

export type UploadValidationResult =
  | { ok: true }
  | { ok: false; status: 400 | 413; error: string };

export function validateAudioBlob(blob: Blob): UploadValidationResult {
  if (blob.size > MAX_AUDIO_BYTES) {
    return {
      ok: false,
      status: 413,
      error: 'Ukuran rekaman audio terlalu besar (maksimal 15 MB per file).',
    };
  }

  const mime = (blob.type || '').toLowerCase();
  if (
    mime &&
    !mime.startsWith('audio/') &&
    mime !== 'application/octet-stream'
  ) {
    return {
      ok: false,
      status: 400,
      error: 'Format file audio tidak didukung.',
    };
  }

  return { ok: true };
}

export function validateImageBlob(blob: Blob): UploadValidationResult {
  if (blob.size > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      status: 413,
      error: 'Ukuran gambar grafik terlalu besar (maksimal 5 MB).',
    };
  }

  const mime = (blob.type || '').toLowerCase();
  if (mime && !mime.startsWith('image/')) {
    return {
      ok: false,
      status: 400,
      error: 'Format file gambar tidak didukung.',
    };
  }

  return { ok: true };
}
