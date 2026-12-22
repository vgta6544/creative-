import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { clampStr, generateSafeId, isValidSafeId } from './validation';
import { MediaCategory } from '../types/cms';

export interface UploadResult {
  url: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
  name: string;
}

export interface ResolvedStoredFile {
  blob: Blob;
  blobUrl: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
}

export const STORED_FILE_PROTOCOL = 'cbfile://';
export const MAX_STORED_FILE_BYTES = 25 * 1024 * 1024; // 25 MB per file in Firestore chunks
export const MAX_MEDIA_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB pre-optimization image limit
const RAW_CHUNK_BYTES = 150 * 1024; // 150 KB raw (~200 KB Base64) for reliable long-polling writes
const MAX_STORED_CHUNKS = 180;

const resolvedCache = new Map<string, Promise<ResolvedStoredFile>>();

export function isStoredFileUrl(url: string | undefined | null): boolean {
  return Boolean(url && url.startsWith(STORED_FILE_PROTOCOL));
}

export function extractStoredFileId(urlOrPath: string): string {
  if (urlOrPath.startsWith(STORED_FILE_PROTOCOL)) {
    return urlOrPath.slice(STORED_FILE_PROTOCOL.length).trim();
  }
  if (urlOrPath.startsWith('storedFiles/')) {
    return urlOrPath.slice('storedFiles/'.length).trim();
  }
  return '';
}

export function formatUploadErrorMessage(err: unknown, fallback = 'Upload failed.'): string {
  if (!(err instanceof Error)) return fallback;
  let msg = err.message || fallback;

  if (msg.startsWith('{')) {
    try {
      const parsed = JSON.parse(msg) as { error?: string; path?: string };
      if (parsed.error) {
        msg = parsed.error;
      }
    } catch {
      // keep raw message
    }
  }

  const lower = msg.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return 'Upload permission denied. Please verify your admin email and sign in again.';
  }
  if (lower.includes('unavailable') || lower.includes('offline') || lower.includes('network')) {
    return 'Network interruption while uploading. Please check your connection and try again.';
  }
  return msg;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const blockSize = 0x4000; // 16 KB blocks prevent call-stack overflow across all browsers
  let binary = '';
  for (let i = 0; i < bytes.length; i += blockSize) {
    const slice = bytes.subarray(i, Math.min(i + blockSize, bytes.length));
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function optimizeImageIfNeeded(
  file: File
): Promise<{ blob: Blob; mimeType: string }> {
  const compressibleTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!compressibleTypes.includes(file.type) || file.size <= 300 * 1024) {
    return {
      blob: file,
      mimeType: file.type || 'image/jpeg',
    };
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image decode failed'));
        el.src = objectUrl;
      });

      const maxDim = 1920;
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return { blob: file, mimeType: file.type || 'image/jpeg' };
      }

      ctx.drawImage(img, 0, 0, width, height);
      const outputMime = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
      const compressed = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, outputMime, 0.85);
      });

      if (compressed && compressed.size > 0 && compressed.size < file.size) {
        return { blob: compressed, mimeType: outputMime };
      }
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    // Fall back to original file if canvas optimization is unsupported
  }

  return {
    blob: file,
    mimeType: file.type || 'image/jpeg',
  };
}

function isRetryableFirestoreError(err: unknown): boolean {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'aborted' ||
    code === 'resource-exhausted' ||
    msg.includes('network') ||
    msg.includes('unavailable') ||
    msg.includes('timeout')
  );
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function writeWithRetry(fn: () => Promise<void>, maxAttempts = 3): Promise<void> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await fn();
      return;
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts && isRetryableFirestoreError(err)) {
        await sleep(350 * attempt);
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function uploadBlobToFirestore(
  blob: Blob,
  fileName: string,
  mimeType: string,
  onProgress?: (percent: number) => void
): Promise<UploadResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to the Admin Dashboard before uploading files.');
  }
  if (!user.emailVerified) {
    await user.reload().catch(() => {});
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your admin email address before uploading files.');
  }
  await user.getIdToken();

  if (blob.size <= 0) {
    throw new Error('Selected file is empty and cannot be uploaded.');
  }
  if (blob.size > MAX_STORED_FILE_BYTES) {
    throw new Error('File exceeds the 25 MB maximum upload limit.');
  }

  const buffer = await blob.arrayBuffer();
  const allBytes = new Uint8Array(buffer);
  const totalChunks = Math.max(1, Math.ceil(allBytes.byteLength / RAW_CHUNK_BYTES));
  if (totalChunks > MAX_STORED_CHUNKS) {
    throw new Error('File exceeds the 25 MB maximum upload limit.');
  }

  const fileId = generateSafeId('file');
  const safeFileName = clampStr(fileName || 'uploaded-file', 255) || 'uploaded-file';
  const safeMimeType =
    clampStr(mimeType || 'application/octet-stream', 100) || 'application/octet-stream';

  onProgress?.(4);

  const metaPath = `storedFiles/${fileId}`;
  try {
    await writeWithRetry(() =>
      setDoc(doc(db, 'storedFiles', fileId), {
        id: fileId,
        name: safeFileName,
        mimeType: safeMimeType,
        sizeBytes: allBytes.byteLength,
        chunkCount: totalChunks,
        visibility: 'public',
        uploadedBy: clampStr(user.email || 'admin', 254),
        uploadedByUid: user.uid,
        createdAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, metaPath);
  }

  try {
    for (let i = 0; i < totalChunks; i++) {
      const start = i * RAW_CHUNK_BYTES;
      const end = Math.min(start + RAW_CHUNK_BYTES, allBytes.byteLength);
      const slice = allBytes.subarray(start, end);
      const base64Chunk = uint8ArrayToBase64(slice);
      const chunkId = `chunk_${String(i).padStart(4, '0')}`;
      const chunkPath = `storedFiles/${fileId}/chunks/${chunkId}`;

      try {
        await writeWithRetry(() =>
          setDoc(doc(db, 'storedFiles', fileId, 'chunks', chunkId), {
            index: i,
            data: base64Chunk,
            createdAt: serverTimestamp(),
          })
        );
      } catch (chunkErr) {
        handleFirestoreError(chunkErr, OperationType.CREATE, chunkPath);
      }

      const pct = Math.min(99, Math.round(5 + ((i + 1) / totalChunks) * 94));
      onProgress?.(pct);
    }
  } catch (err) {
    // Best-effort cleanup of incomplete upload metadata
    void deleteStorageFile(`storedFiles/${fileId}`);
    throw err;
  }

  onProgress?.(100);

  const resolved: ResolvedStoredFile = {
    blob,
    blobUrl: URL.createObjectURL(blob),
    name: safeFileName,
    mimeType: safeMimeType,
    sizeBytes: allBytes.byteLength,
  };
  resolvedCache.set(fileId, Promise.resolve(resolved));

  return {
    url: `${STORED_FILE_PROTOCOL}${fileId}`,
    storagePath: `storedFiles/${fileId}`,
    mimeType: safeMimeType,
    sizeBytes: allBytes.byteLength,
    name: safeFileName,
  };
}

export async function uploadMediaFile(
  file: File,
  _category: MediaCategory,
  onProgress?: (percent: number) => void
): Promise<UploadResult> {
  if (file.size <= 0) {
    throw new Error('Selected media file is empty.');
  }
  const isVideo = file.type.startsWith('video/');
  const limitBytes = isVideo ? MAX_STORED_FILE_BYTES : MAX_MEDIA_IMAGE_BYTES;
  if (file.size > limitBytes) {
    throw new Error(
      isVideo
        ? 'Video exceeds 25 MB maximum upload limit.'
        : 'Image exceeds 10 MB maximum upload limit.'
    );
  }

  onProgress?.(2);
  if (isVideo) {
    return uploadBlobToFirestore(
      file,
      file.name,
      file.type || 'video/mp4',
      onProgress
    );
  }
  const { blob, mimeType } = await optimizeImageIfNeeded(file);
  return uploadBlobToFirestore(blob, file.name, mimeType, onProgress);
}

export async function uploadProjectFile(
  file: File,
  onProgress?: (percent: number) => void
): Promise<UploadResult> {
  if (file.size <= 0) {
    throw new Error('Selected project file is empty.');
  }
  if (file.size > MAX_STORED_FILE_BYTES) {
    throw new Error('Project file exceeds the 25 MB maximum upload limit.');
  }

  return uploadBlobToFirestore(
    file,
    file.name,
    file.type || 'application/octet-stream',
    onProgress
  );
}

export async function resolveStoredFile(url: string): Promise<ResolvedStoredFile> {
  const fileId = extractStoredFileId(url);
  if (!fileId || !isValidSafeId(fileId)) {
    throw new Error('Invalid stored file reference.');
  }

  const existing = resolvedCache.get(fileId);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    let metaSnap;
    try {
      metaSnap = await getDoc(doc(db, 'storedFiles', fileId));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `storedFiles/${fileId}`);
    }

    if (!metaSnap.exists()) {
      throw new Error('Stored file was not found.');
    }

    const meta = metaSnap.data() as {
      name?: string;
      mimeType?: string;
      sizeBytes?: number;
      chunkCount?: number;
    };

    let chunksSnap;
    try {
      chunksSnap = await getDocs(collection(db, 'storedFiles', fileId, 'chunks'));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `storedFiles/${fileId}/chunks`);
    }

    const sortedChunks = chunksSnap.docs
      .map((d) => d.data() as { index: number; data: string })
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));

    if (sortedChunks.length === 0) {
      throw new Error('Stored file contains no data chunks.');
    }
    if (meta.chunkCount && sortedChunks.length < meta.chunkCount) {
      throw new Error('Stored file upload was incomplete.');
    }

    const byteArrays: BlobPart[] = sortedChunks.map(
      (chunk) => new Uint8Array(base64ToUint8Array(chunk.data))
    );
    const mimeType = meta.mimeType || 'application/octet-stream';
    const blob = new Blob(byteArrays, { type: mimeType });
    const blobUrl = URL.createObjectURL(blob);

    return {
      blob,
      blobUrl,
      name: meta.name || 'project-file',
      mimeType,
      sizeBytes: meta.sizeBytes ?? blob.size,
    };
  })();

  resolvedCache.set(fileId, promise);
  promise.catch(() => {
    resolvedCache.delete(fileId);
  });

  return promise;
}

export async function downloadProjectFile(
  url: string,
  preferredName?: string
): Promise<void> {
  if (!url) return;

  if (isStoredFileUrl(url)) {
    const resolved = await resolveStoredFile(url);
    const link = document.createElement('a');
    link.href = resolved.blobUrl;
    link.download = preferredName || resolved.name || 'project-file';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  const link = document.createElement('a');
  link.href = url;
  if (preferredName) {
    link.download = preferredName;
  }
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function deleteStorageFile(storagePathOrUrl: string): Promise<void> {
  const fileId = extractStoredFileId(storagePathOrUrl);
  if (!fileId || !isValidSafeId(fileId)) return;

  try {
    resolvedCache.delete(fileId);
    const chunksSnap = await getDocs(collection(db, 'storedFiles', fileId, 'chunks'));
    await Promise.all(chunksSnap.docs.map((chunkDoc) => deleteDoc(chunkDoc.ref)));
    await deleteDoc(doc(db, 'storedFiles', fileId));
  } catch (err) {
    console.warn('Could not delete stored file from Firestore:', err);
  }
}
