import type { SupabaseClient } from '@supabase/supabase-js';
import {
  getAudioFileExtension,
  normalizeAudioMimeType,
} from '@/lib/audioRecorder';

const SPEAKING_AUDIO_BUCKET = 'speaking-audio';

export async function uploadSpeakingAudioToCloud(
  supabase: SupabaseClient,
  userId: string,
  sessionId: string,
  blob: Blob
): Promise<string | null> {
  try {
    const cleanMime = normalizeAudioMimeType(blob.type);
    const ext = getAudioFileExtension(cleanMime);
    const path = `${userId}/${sessionId}.${ext}`;
    const { error } = await supabase.storage
      .from(SPEAKING_AUDIO_BUCKET)
      .upload(path, blob, {
        upsert: true,
        contentType: cleanMime,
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
