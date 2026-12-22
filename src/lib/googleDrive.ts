export interface DriveImageFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  source?: 'drive' | 'google_profile' | 'uploaded';
  imageMediaMetadata?: {
    width?: number;
    height?: number;
    time?: string;
    cameraMake?: string;
    cameraModel?: string;
  };
}

export interface PortraitAnalysisResult {
  id: string;
  isPersonalPortrait: boolean;
  matchesReferencePerson: boolean;
  category:
    | 'hero_portrait'
    | 'professional_gallery'
    | 'casual_personal'
    | 'other_person'
    | 'not_personal_photo';
  professionalScore: number;
  caption: string;
}

export class DriveAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'DriveAuthError';
    this.status = status;
  }
}

const PROFESSIONAL_KEYWORDS = [
  'portrait',
  'headshot',
  'profile',
  'professional',
  'unam',
  'graduation',
  'lecture',
  'conference',
  'campus',
  'mathew',
  'abisai',
  'andreki',
  'suit',
  'formal',
  'academic',
  'cv',
  'staff',
  'office',
  'me',
  'selfie',
  'photo',
  'img_',
  'dsc',
  'pxl_',
  'wa0',
];

const EXCLUDED_ASSET_PATTERNS = [
  'screenshot',
  'screen shot',
  'screen_shot',
  'snip',
  'logo',
  'favicon',
  'icon-',
  'icon_',
  'apple-touch',
  'qr',
  'qrcode',
  'banner',
  'diagram',
  'flowchart',
  'wireframe',
  'mockup',
  'slide',
  'receipt',
  'invoice',
  'barcode',
  'chart',
  'graph',
  'map',
  'schema',
  'table',
  'thumbnail',
  'wallpaper',
];

export function upgradeGoogleProfilePhotoUrl(photoUrl: string | null | undefined): string | null {
  if (!photoUrl) return null;
  if (photoUrl.includes('googleusercontent.com')) {
    return photoUrl.replace(/=s\d+-c$/, '=s800-c');
  }
  return photoUrl;
}

export function isLikelyNonPhotoAsset(file: DriveImageFile): boolean {
  const lower = file.name.toLowerCase();
  if (file.mimeType === 'image/svg+xml' || file.mimeType === 'image/gif' || file.mimeType === 'image/x-icon') {
    return true;
  }
  if (EXCLUDED_ASSET_PATTERNS.some((pat) => lower.includes(pat))) {
    return true;
  }
  const w = file.imageMediaMetadata?.width;
  const h = file.imageMediaMetadata?.height;
  if (w && h && (w < 320 || h < 320)) {
    return true;
  }
  return false;
}

export function isLikelyProfessionalPhoto(file: DriveImageFile): boolean {
  const lower = file.name.toLowerCase();
  if (isLikelyNonPhotoAsset(file)) return false;
  return (
    PROFESSIONAL_KEYWORDS.some((kw) => lower.includes(kw)) ||
    Boolean(file.imageMediaMetadata?.cameraMake || file.imageMediaMetadata?.cameraModel)
  );
}

export function scorePhotoCandidatePriority(file: DriveImageFile): number {
  if (isLikelyNonPhotoAsset(file)) return -100;
  let score = 0;
  const lower = file.name.toLowerCase();

  if (file.mimeType === 'image/jpeg' || file.mimeType === 'image/heic' || file.mimeType === 'image/heif') {
    score += 30;
  }
  if (file.imageMediaMetadata?.cameraMake || file.imageMediaMetadata?.cameraModel) {
    score += 40;
  }
  if (
    ['portrait', 'headshot', 'profile', 'mathew', 'abisai', 'unam', 'graduation', 'cv', 'formal', 'suit'].some(
      (kw) => lower.includes(kw)
    )
  ) {
    score += 50;
  }
  if (/^(img|pxl|dsc|mvimg|photo|whatsapp image)/i.test(file.name)) {
    score += 20;
  }
  const ori = getPhotoOrientation(file);
  if (ori === 'portrait' || ori === 'square') {
    score += 15;
  }
  return score;
}

export function getPhotoOrientation(file: DriveImageFile): 'portrait' | 'landscape' | 'square' | 'unknown' {
  const w = file.imageMediaMetadata?.width;
  const h = file.imageMediaMetadata?.height;
  if (!w || !h) return 'unknown';
  if (h > w * 1.08) return 'portrait';
  if (w > h * 1.08) return 'landscape';
  return 'square';
}

export async function listDriveImages(
  accessToken: string,
  options?: {
    searchQuery?: string;
    pageToken?: string;
    pageSize?: number;
    photosOnly?: boolean;
  }
): Promise<{ files: DriveImageFile[]; nextPageToken?: string }> {
  const clauses = [
    options?.photosOnly
      ? "(mimeType = 'image/jpeg' or mimeType = 'image/png' or mimeType = 'image/webp' or mimeType = 'image/heic' or mimeType = 'image/heif')"
      : "mimeType contains 'image/'",
    'trashed = false',
  ];

  if (options?.searchQuery && options.searchQuery.trim().length > 0) {
    const escaped = options.searchQuery.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    orderBy: 'modifiedTime desc',
    pageSize: String(options?.pageSize ?? 80),
    fields:
      'nextPageToken,files(id,name,mimeType,modifiedTime,size,imageMediaMetadata(width,height,time,cameraMake,cameraModel))',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  if (options?.pageToken) {
    params.set('pageToken', options.pageToken);
  }

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthError('Your Google Drive session expired or lacks permission. Please sign in again.', res.status);
  }

  if (!res.ok) {
    throw new Error(`Google Drive request failed (${res.status}).`);
  }

  const data = await res.json();
  const rawFiles: DriveImageFile[] = Array.isArray(data.files)
    ? data.files.map((f: DriveImageFile) => ({ ...f, source: 'drive' }))
    : [];

  return {
    files: rawFiles,
    nextPageToken: data.nextPageToken,
  };
}

export async function fetchDriveFileMetadata(
  accessToken: string,
  fileId: string
): Promise<DriveImageFile | null> {
  const params = new URLSearchParams({
    fields: 'id,name,mimeType,modifiedTime,size,imageMediaMetadata(width,height,time,cameraMake,cameraModel)',
    supportsAllDrives: 'true',
  });
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthError('Session expired.', res.status);
  }
  if (!res.ok) return null;
  const meta = (await res.json()) as DriveImageFile;
  return { ...meta, source: 'drive' };
}

export async function fetchDriveImageBlob(
  accessToken: string,
  fileId: string,
  signal?: AbortSignal
): Promise<Blob> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
    }
  );

  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthError('Your Google Drive session expired. Please sign in again.', res.status);
  }

  if (!res.ok) {
    throw new Error(`Could not load image (${res.status}).`);
  }

  return res.blob();
}

export async function fetchDriveImageBlobUrl(
  accessToken: string,
  fileId: string,
  signal?: AbortSignal
): Promise<string> {
  const blob = await fetchDriveImageBlob(accessToken, fileId, signal);
  return URL.createObjectURL(blob);
}

export async function createThumbnailBase64FromBlob(
  blob: Blob,
  maxDimension = 384
): Promise<{ base64: string; mimeType: string }> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image for analysis.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || maxDimension) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || maxDimension) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable.');
    }
    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    const base64 = dataUrl.split(',')[1] || '';
    return { base64, mimeType: 'image/jpeg' };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function analyzePersonalPortraits(
  accessToken: string,
  ownerName: string,
  referencePhotoUrl: string | null,
  candidates: Array<{ id: string; name: string; mimeType: string; base64: string }>
): Promise<{ usedReferencePhoto: boolean; results: PortraitAnalysisResult[] }> {
  const res = await fetch('/api/find-personal-portraits', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      ownerName,
      referencePhotoUrl,
      candidates,
    }),
  });

  if (res.status === 401) {
    throw new DriveAuthError('Your Google Drive session expired. Please sign in again.', 401);
  }

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Portrait analysis failed (${res.status}).`);
  }

  return {
    usedReferencePhoto: Boolean(data.usedReferencePhoto),
    results: Array.isArray(data.results) ? data.results : [],
  };
}

export function formatFileSize(bytesStr?: string): string {
  if (!bytesStr) return '';
  const bytes = Number(bytesStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDriveDate(iso?: string): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}
