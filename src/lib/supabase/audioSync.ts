import type { SupabaseClient } from '@supabase/supabase-js';

const SPEAKING_AUDIO_BUCKET = 'speaking-audio';

function extensionForMime(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('wav')) return 'wav';
  return 'webm';
}

export async function uploadSpeakingAudioToCloud(
  supabase: SupabaseClient,
  userId: string,
  sessionId: string,
  blob: Blob
): Promise<string | null> {
  try {
    const ext = extensionForMime(blob.type || 'audio/webm');
    const path = `${userId}/${sessionId}.${ext}`;
    const { error } = await supabase.storage
      .from(SPEAKING_AUDIO_BUCKET)
      .upload(path, blob, {
        upsert: true,
        contentType: blob.type || 'audio/webm',
      });

    if (error) {
      return null;
    }
    return path;
  } catch {
    return null;
  }
}

export async function downloadSpeakingAudioFromCloud(
  supabase: SupabaseClient,
  cloudAudioPath: string
): Promise<Blob | null> {
  try {
    const { data, error } = await supabase.storage
      .from(SPEAKING_AUDIO_BUCKET)
      .download(cloudAudioPath);

    if (error || !data) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export async function deleteSpeakingAudioFromCloud(
  supabase: SupabaseClient,
  cloudAudioPath: string
): Promise<void> {
  try {
    await supabase.storage
      .from(SPEAKING_AUDIO_BUCKET)
      .remove([cloudAudioPath]);
  } catch {
    // Non-blocking cleanup
  }
}
