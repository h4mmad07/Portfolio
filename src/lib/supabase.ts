import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { 
  PortfolioProfile, 
  Project, 
  Certification, 
  Experience, 
  Education, 
  Service, 
  ContactMessage, 
  SiteSettings 
} from '../types/portfolio';

const rawUrl = (import.meta as any).env?.VITE_SUPABASE_URL || '';
const rawKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = (): boolean => {
  return (
    typeof rawUrl === 'string' &&
    rawUrl.startsWith('https://') &&
    !rawUrl.includes('your-project-id') &&
    typeof rawKey === 'string' &&
    rawKey.length > 20 &&
    !rawKey.includes('your-anon-key')
  );
};

// Create client or mock if unconfigured to prevent fatal initialization crashes
export const supabase: SupabaseClient = isSupabaseConfigured()
  ? createClient(rawUrl, rawKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : createClient('https://placeholder-project.supabase.co', 'placeholder-key-000000000000000000000000', {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

/**
 * File upload handler with validation for size & MIME type.
 * Supports public Supabase Storage buckets: 'portfolio-media' and 'portfolio-documents'.
 */
export interface UploadProgress {
  loadedBytes: number;
  totalBytes: number;
  percent: number;
  speedBps: number;
  etaSeconds: number | null;
}

export interface UploadOptions {
  onProgress?: (progress: UploadProgress) => void;
  signal?: AbortSignal;
}

export async function uploadPortfolioFile(
  file: File,
  bucket: 'portfolio-media' | 'portfolio-documents',
  prefix = '',
  options: UploadOptions = {}
): Promise<{ url: string; error?: string }> {
  // Size validation
  const maxBytes = bucket === 'portfolio-documents' ? 10 * 1024 * 1024 : 5 * 1024 * 1024; // 10MB vs 5MB
  if (file.size > maxBytes) {
    return {
      url: '',
      error: `File size exceeds the limit of ${bucket === 'portfolio-documents' ? '10MB' : '5MB'}.`
    };
  }

  // Type validation
  const VIDEO_MIME_TYPES = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'video/x-msvideo'];
  if (bucket === 'portfolio-documents' && file.type !== 'application/pdf') {
    return { url: '', error: 'Documents must be in PDF format.' };
  }
  if (bucket === 'portfolio-media') {
    const isImage = file.type.startsWith('image/');
    const isVideo = VIDEO_MIME_TYPES.includes(file.type);
    const isPdf = file.type === 'application/pdf';
    if (!isImage && !isVideo && !isPdf) {
      return { url: '', error: 'Only image files (PNG, JPG, WEBP, SVG), video files (MP4, WebM, OGG), and PDF documents are allowed.' };
    }
    if (isVideo && file.size > 50 * 1024 * 1024) {
      return { url: '', error: 'Video file size exceeds the limit of 50MB.' };
    }
    if (isPdf && file.size > 10 * 1024 * 1024) {
      return { url: '', error: 'PDF file size exceeds the limit of 10MB.' };
    }
  }

  if (!isSupabaseConfigured()) {
    // Local fallback for offline/demo testing
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ url: reader.result as string });
      reader.onerror = () => resolve({ url: '', error: 'Failed to read file locally.' });
      reader.readAsDataURL(file);
    });
  }

  try {
    if (options.signal?.aborted) return { url: '', error: 'Upload cancelled.' };

    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (sessionError || !accessToken) {
      return { url: '', error: 'Your admin session has expired. Sign in again and retry.' };
    }
    if (options.signal?.aborted) return { url: '', error: 'Upload cancelled.' };

    const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const safePrefix = prefix.split('/').filter(Boolean).map((part) => encodeURIComponent(part)).join('/');
    const objectPath = `${safePrefix ? safePrefix + '/' : ''}${Date.now()}_${cleanFileName}`;
    const encodedPath = objectPath.split('/').map((part) => encodeURIComponent(part)).join('/');
    const endpoint = `${rawUrl.replace(/\/+$/, '')}/storage/v1/object/${bucket}/${encodedPath}`;

    const result = await new Promise<{ ok: boolean; message?: string }>((resolve) => {
      const xhr = new XMLHttpRequest();
      const startedAt = performance.now();
      let previousLoaded = 0;
      let previousAt = startedAt;
      const abortUpload = () => xhr.abort();
      options.signal?.addEventListener('abort', abortUpload, { once: true });

      xhr.upload.onprogress = (event) => {
        const now = performance.now();
        const totalBytes = event.lengthComputable ? event.total : file.size;
        const elapsedSeconds = Math.max((now - previousAt) / 1000, 0.001);
        const speedBps = Math.max(0, (event.loaded - previousLoaded) / elapsedSeconds);
        const remainingBytes = Math.max(0, totalBytes - event.loaded);
        options.onProgress?.({
          loadedBytes: event.loaded,
          totalBytes,
          percent: totalBytes > 0 ? Math.min(100, (event.loaded / totalBytes) * 100) : 0,
          speedBps,
          etaSeconds: speedBps > 0 ? remainingBytes / speedBps : null,
        });
        previousLoaded = event.loaded;
        previousAt = now;
      };

      xhr.onload = () => {
        options.signal?.removeEventListener('abort', abortUpload);
        if (xhr.status >= 200 && xhr.status < 300) resolve({ ok: true });
        else {
          let message = 'Storage upload failed.';
          try {
            const payload = JSON.parse(xhr.responseText);
            message = payload.message || payload.error || message;
          } catch { /* keep the generic message */ }
          resolve({ ok: false, message });
        }
      };
      xhr.onerror = () => {
        options.signal?.removeEventListener('abort', abortUpload);
        resolve({ ok: false, message: 'Network error while uploading. Check your connection and retry.' });
      };
      xhr.onabort = () => {
        options.signal?.removeEventListener('abort', abortUpload);
        resolve({ ok: false, message: 'Upload cancelled.' });
      };

      xhr.open('POST', endpoint);
      xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
      xhr.setRequestHeader('apikey', rawKey);
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      xhr.setRequestHeader('Cache-Control', 'max-age=3600');
      xhr.setRequestHeader('x-upsert', 'true');
      xhr.send(file);
    });

    if (!result.ok) return { url: '', error: result.message || 'File upload failed.' };

    options.onProgress?.({
      loadedBytes: file.size,
      totalBytes: file.size,
      percent: 100,
      speedBps: 0,
      etaSeconds: 0,
    });
    const { data: publicUrlData } = supabase.storage.from(bucket).getPublicUrl(objectPath);
    return { url: publicUrlData.publicUrl };
  } catch (err: any) {
    console.error('File upload exception:', err);
    return { url: '', error: err.message || 'File upload failed.' };
  }
}

/**
 * Submit Contact Message
 */
export async function sendContactInquiry(inquiry: {
  name: string;
  email: string;
  subject?: string;
  message: string;
}): Promise<{ success: boolean; error?: string; notificationSent?: boolean }> {
  try {
    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(inquiry),
    });
    const result = await response.json();
    return response.ok ? { success: true, notificationSent: result.notificationSent === true } : { success: false, error: result.error || 'Could not send your message.' };
  } catch {
    return { success: false, error: 'Could not reach the contact service. Please try again later.' };
  }
}
