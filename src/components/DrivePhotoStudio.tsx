import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Image as ImageIcon,
  LogOut,
  Maximize2,
  RefreshCw,
  ScanFace,
  Search,
  Star,
  Upload,
  X,
} from 'lucide-react';
import {
  formatDriveDate,
  formatFileSize,
  getPhotoOrientation,
  type DriveImageFile,
  type PortraitAnalysisResult,
} from '../lib/googleDrive';
import { GoogleSignInButton } from './GoogleSignInButton';

type PhotoViewTab = 'personal' | 'portrait' | 'all';

interface DrivePhotoStudioProps {
  user: User | null;
  isCheckingAuth: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  files: DriveImageFile[];
  uploadedFiles: DriveImageFile[];
  googleProfileFile: DriveImageFile | null;
  isLoadingFiles: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  driveError: string | null;
  needsReauth: boolean;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onSearchSubmit: () => void;
  onRefresh: () => void;
  onLoadMore: () => void;
  blobUrls: Record<string, string>;
  loadingIds: Record<string, boolean>;
  onEnsureLoaded: (fileId: string) => void;
  heroPhotoId: string | null;
  onSelectHeroPhoto: (file: DriveImageFile) => void;
  galleryPhotoIds: string[];
  onToggleGalleryPhoto: (file: DriveImageFile) => void;
  selectedGalleryFiles: DriveImageFile[];
  // Personal portrait verification state
  analysisMap: Record<string, PortraitAnalysisResult>;
  isAnalyzingPortraits: boolean;
  analysisProgress: string | null;
  analysisError: string | null;
  usedReferencePhoto: boolean;
  unscannedCandidateCount: number;
  onScanMorePortraits: () => void;
  onUploadLocalPhotos: (fileList: FileList) => void;
}

function getCategoryLabel(result: PortraitAnalysisResult): string {
  switch (result.category) {
    case 'hero_portrait':
      return 'Best for Hero Portrait';
    case 'professional_gallery':
      return 'Professional Portrait';
    case 'casual_personal':
      return 'Personal Photo';
    case 'other_person':
      return 'Different Subject';
    default:
      return 'Non-Portrait Image';
  }
}

export function DrivePhotoStudio({
  user,
  isCheckingAuth,
  isSigningIn,
  authNotice,
  onSignIn,
  onSignOut,
  files,
  uploadedFiles,
  googleProfileFile,
  isLoadingFiles,
  isLoadingMore,
  hasMore,
  driveError,
  needsReauth,
  searchQuery,
  onSearchQueryChange,
  onSearchSubmit,
  onRefresh,
  onLoadMore,
  blobUrls,
  loadingIds,
  onEnsureLoaded,
  heroPhotoId,
  onSelectHeroPhoto,
  galleryPhotoIds,
  onToggleGalleryPhoto,
  selectedGalleryFiles,
  analysisMap,
  isAnalyzingPortraits,
  analysisProgress,
  analysisError,
  usedReferencePhoto,
  unscannedCandidateCount,
  onScanMorePortraits,
  onUploadLocalPhotos,
}: DrivePhotoStudioProps) {
  const [activeTab, setActiveTab] = useState<PhotoViewTab>('personal');
  const [lightboxFile, setLightboxFile] = useState<DriveImageFile | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const verifiedPersonalFiles = useMemo(() => {
    const driveVerified = files
      .filter((file) => {
        const analysis = analysisMap[file.id];
        return Boolean(
          analysis &&
            analysis.isPersonalPortrait &&
            analysis.category !== 'not_personal_photo' &&
            analysis.category !== 'other_person'
        );
      })
      .sort((a, b) => {
        const scoreA = analysisMap[a.id]?.professionalScore ?? 0;
        const scoreB = analysisMap[b.id]?.professionalScore ?? 0;
        return scoreB - scoreA;
      });

    const combined: DriveImageFile[] = [...uploadedFiles, ...driveVerified];
    if (googleProfileFile) {
      combined.push(googleProfileFile);
    }
    return combined;
  }, [files, analysisMap, uploadedFiles, googleProfileFile]);

  const skippedCount = useMemo(() => {
    return Object.values(analysisMap).filter(
      (r) => !r.isPersonalPortrait || r.category === 'not_personal_photo' || r.category === 'other_person'
    ).length;
  }, [analysisMap]);

  const visibleFiles = useMemo(() => {
    if (activeTab === 'personal') {
      return verifiedPersonalFiles;
    }
    if (activeTab === 'portrait') {
      const portraitDrive = files.filter((f) => {
        const ori = getPhotoOrientation(f);
        return ori === 'portrait' || ori === 'square';
      });
      return [...uploadedFiles, ...(googleProfileFile ? [googleProfileFile] : []), ...portraitDrive];
    }
    return [...uploadedFiles, ...(googleProfileFile ? [googleProfileFile] : []), ...files];
  }, [activeTab, verifiedPersonalFiles, files, uploadedFiles, googleProfileFile]);

  // Preload visible Drive images cleanly via authenticated fetch
  useEffect(() => {
    if (!user) return;
    visibleFiles.slice(0, 18).forEach((f) => {
      if (f.source === 'drive') {
        onEnsureLoaded(f.id);
      }
    });
  }, [user, visibleFiles, onEnsureLoaded]);

  useEffect(() => {
    if (!user) return;
    selectedGalleryFiles.forEach((f) => {
      if (f.source === 'drive') {
        onEnsureLoaded(f.id);
      }
    });
  }, [user, selectedGalleryFiles, onEnsureLoaded]);

  const handleCloseLightbox = useCallback(() => setLightboxFile(null), []);

  useEffect(() => {
    if (!lightboxFile) return;
    if (lightboxFile.source === 'drive') {
      onEnsureLoaded(lightboxFile.id);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseLightbox();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxFile, handleCloseLightbox, onEnsureLoaded]);

  return (
    <section
      id="photos"
      className="scroll-mt-20 border-b border-[#E2E2E5] py-16 md:py-24 dark:border-[#27272A]"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#B8141A] dark:text-[#FEC017]">
              Personal Portrait Finder · Google Drive &amp; Google Photos Import
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#1D1D1F] sm:text-3xl dark:text-[#F4F4F5]">
              Mathew Abisai&apos;s Personal &amp; Professional Portraits
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
              Automatically filters out screenshots, documents, diagrams, and unrelated images in
              your Google Drive to surface only your own personal and professional portraits—or
              import a portrait directly from Google Photos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onUploadLocalPhotos(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#E2E2E5] bg-white px-3 py-1.5 text-xs font-medium text-[#1D1D1F] transition-colors hover:border-[#E11B22] hover:text-[#B8141A] whitespace-nowrap shrink-0 dark:border-[#27272A] dark:bg-[#161619] dark:text-[#E4E4E7] dark:hover:border-[#FEC017] dark:hover:text-[#FEC017]"
            >
              <Upload className="h-3.5 w-3.5" />
              Import from Google Photos / Device
            </button>

            {user && (
              <>
                <span className="truncate max-w-[200px]">
                  <strong className="font-medium text-[#1D1D1F] dark:text-[#F4F4F5]">
                    {user.email ?? user.displayName}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#E2E2E5] px-3 py-1.5 text-xs font-medium text-[#1D1D1F] transition-colors hover:border-[#E11B22] hover:text-[#B8141A] whitespace-nowrap shrink-0 dark:border-[#27272A] dark:text-[#E4E4E7] dark:hover:border-[#FEC017] dark:hover:text-[#FEC017]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </>
            )}
          </div>
        </div>

        {/* Checking auth state */}
        {isCheckingAuth && (
          <div className="mt-8 rounded-lg border border-[#E2E2E5] bg-[#F6F6F7] p-8 dark:border-[#27272A] dark:bg-[#161619]">
            <div className="flex items-center gap-3 text-sm text-[#6D6F71] dark:text-[#A1A1AA]">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#E11B22] border-t-transparent" />
              Checking Google Drive connection...
            </div>
          </div>
        )}

        {/* Signed-out Connect Screen (Zero fake/mocked Drive data) */}
        {!isCheckingAuth && !user && (
          <div className="mt-8 rounded-lg border border-[#E2E2E5] bg-[#F6F6F7] p-8 sm:p-10 dark:border-[#27272A] dark:bg-[#161619]">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <p className="font-mono text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                  Google Drive · Automated Personal Portrait Screening
                </p>
                <h3 className="mt-2 text-xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F4F4F5]">
                  Connect Google Drive to find only your own personal photos
                </h3>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                  Sign in with your Google account so the portfolio can scan your Google Drive
                  camera photos, match them against your Google profile photo, ignore screenshots
                  and documents, and automatically select your sharpest professional portraits. If
                  your portraits live in Google Photos rather than Google Drive, you can also import
                  them directly using the button above.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                  <span>Skips screenshots &amp; logos automatically</span>
                  <span aria-hidden="true">·</span>
                  <span>Matches your own portraits</span>
                  <span aria-hidden="true">·</span>
                  <span>Read-only Google Drive access</span>
                </div>
              </div>

              <div className="flex flex-col items-start gap-3 lg:col-span-5 lg:items-end">
                <GoogleSignInButton
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  label={isSigningIn ? 'Connecting to Google...' : 'Sign in with Google'}
                />
                {authNotice && (
                  <p
                    role="alert"
                    className="max-w-sm text-xs text-[#B8141A] lg:text-right dark:text-[#FCA5A5]"
                  >
                    {authNotice}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Featured Gallery Strip (shows whenever personal Drive or imported photos are curated) */}
        {selectedGalleryFiles.length > 0 && (
          <div className="mt-8">
            <div className="flex items-baseline justify-between border-b border-[#E2E2E5] pb-3 dark:border-[#27272A]">
              <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                Featured Personal Portfolio Gallery
              </h3>
              <span className="font-mono text-xs tabular-nums text-[#6D6F71] dark:text-[#A1A1AA]">
                {selectedGalleryFiles.length}{' '}
                {selectedGalleryFiles.length === 1 ? 'portrait' : 'portraits'} featured
              </span>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {selectedGalleryFiles.map((file) => {
                const src = blobUrls[file.id];
                const isHero = heroPhotoId === file.id;
                const analysis = analysisMap[file.id];
                return (
                  <figure
                    key={`featured-${file.id}`}
                    className="group overflow-hidden rounded-lg border border-[#E2E2E5] bg-white dark:border-[#27272A] dark:bg-[#161619]"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-[#F6F6F7] dark:bg-[#1F1F23]">
                      {src ? (
                        <img
                          src={src}
                          alt={analysis?.caption || file.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.02]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-[#6D6F71]">
                          Loading portrait...
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setLightboxFile(file)}
                        aria-label={`View ${file.name} full screen`}
                        className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-md bg-[#1D1D1F]/75 text-white transition-colors hover:bg-[#E11B22]"
                      >
                        <Maximize2 className="h-4 w-4" />
                      </button>
                    </div>
                    <figcaption className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#1D1D1F] dark:text-[#F4F4F5]">
                          {analysis?.caption || file.name}
                        </p>
                        <p className="mt-0.5 text-[#6D6F71] dark:text-[#A1A1AA]">
                          {isHero ? 'Active Hero Portrait' : 'Featured Portrait'}
                          {file.modifiedTime ? ` · ${formatDriveDate(file.modifiedTime)}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleGalleryPhoto(file)}
                        className="shrink-0 text-xs font-medium text-[#6D6F71] underline-offset-4 hover:text-[#B8141A] hover:underline dark:text-[#A1A1AA] dark:hover:text-[#FEC017]"
                      >
                        Remove
                      </button>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          </div>
        )}

        {/* Authenticated Drive Browser + Personal Portrait Scanner */}
        {!isCheckingAuth && user && (
          <div className="mt-8 space-y-8">
            {/* Personal Portrait Scan Banner */}
            <div className="flex flex-col justify-between gap-4 rounded-lg border border-[#E2E2E5] bg-[#F6F6F7] p-5 sm:flex-row sm:items-center dark:border-[#27272A] dark:bg-[#161619]">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                  <ScanFace className="h-4 w-4 text-[#E11B22] dark:text-[#FEC017]" />
                  <span>
                    {isAnalyzingPortraits
                      ? analysisProgress || 'Scanning Google Drive for your personal portraits...'
                      : `Verified ${verifiedPersonalFiles.length} personal ${
                          verifiedPersonalFiles.length === 1 ? 'portrait' : 'portraits'
                        }`}
                  </span>
                </div>
                <p className="text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                  {isAnalyzingPortraits
                    ? 'Comparing candidate camera photos to separate your personal portraits from screenshots, documents, and unrelated images.'
                    : `${
                        usedReferencePhoto
                          ? 'Matched using your Google profile photo as reference · '
                          : ''
                      }${skippedCount} non-portrait or unrelated Drive images automatically filtered out.`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {unscannedCandidateCount > 0 && (
                  <button
                    type="button"
                    onClick={onScanMorePortraits}
                    disabled={isAnalyzingPortraits}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#E11B22] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#B8141A] disabled:opacity-60 whitespace-nowrap"
                  >
                    <ScanFace className="h-3.5 w-3.5" />
                    {isAnalyzingPortraits
                      ? 'Scanning...'
                      : `Scan Next ${Math.min(12, unscannedCandidateCount)} Drive Photos`}
                  </button>
                )}
              </div>
            </div>

            {analysisError && (
              <div
                role="alert"
                className="flex flex-col justify-between gap-3 rounded-lg border border-[#E11B22]/30 bg-[#E11B22]/5 p-4 text-xs text-[#B8141A] sm:flex-row sm:items-center dark:border-[#E11B22]/40 dark:bg-[#E11B22]/10 dark:text-[#FCA5A5]"
              >
                <span>{analysisError}</span>
                {unscannedCandidateCount > 0 && (
                  <button
                    type="button"
                    onClick={onScanMorePortraits}
                    className="inline-flex h-8 items-center rounded-md bg-[#E11B22] px-3 font-medium text-white hover:bg-[#B8141A] whitespace-nowrap self-start sm:self-auto"
                  >
                    Retry portrait scan
                  </button>
                )}
              </div>
            )}

            {/* Search & Tab Controls */}
            <div className="flex flex-col gap-4 border-t border-[#E2E2E5] pt-6 lg:flex-row lg:items-center lg:justify-between dark:border-[#27272A]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSearchSubmit();
                }}
                className="flex w-full max-w-md items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6D6F71]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => onSearchQueryChange(e.target.value)}
                    placeholder="Search Drive by name (e.g. Mathew, portrait, graduation)"
                    aria-label="Search Google Drive photos"
                    className="h-10 w-full rounded-md border border-[#E2E2E5] bg-white pl-9 pr-3 text-sm text-[#1D1D1F] placeholder:text-[#6D6F71] focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#161619] dark:text-[#F4F4F5] dark:focus:border-[#FEC017]"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-10 items-center justify-center rounded-md bg-[#E11B22] px-4 text-xs font-medium text-white transition-colors hover:bg-[#B8141A] whitespace-nowrap shrink-0"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={onRefresh}
                  aria-label="Refresh Google Drive photos"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#E2E2E5] text-[#6D6F71] transition-colors hover:border-[#1D1D1F] hover:text-[#1D1D1F] shrink-0 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#F4F4F5] dark:hover:text-[#F4F4F5]"
                >
                  <RefreshCw className={`h-4 w-4 ${isLoadingFiles ? 'animate-spin' : ''}`} />
                </button>
              </form>

              <div
                role="tablist"
                aria-label="Filter personal photos"
                className="flex flex-wrap items-center gap-1 rounded-md bg-[#F6F6F7] p-1 dark:bg-[#161619]"
              >
                {(
                  [
                    { id: 'personal', label: `My Personal Portraits (${verifiedPersonalFiles.length})` },
                    { id: 'portrait', label: 'Portrait Orientation' },
                    { id: 'all', label: `All Drive Photos (${files.length})` },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`min-h-[34px] rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white text-[#1D1D1F] shadow-xs dark:bg-[#27272A] dark:text-[#F4F4F5]'
                          : 'text-[#6D6F71] hover:text-[#1D1D1F] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Drive Error / 401 Re-Auth Notice */}
            {driveError && (
              <div
                role="alert"
                className="flex flex-col justify-between gap-4 rounded-lg border border-[#E11B22]/30 bg-[#E11B22]/5 p-5 sm:flex-row sm:items-center dark:border-[#E11B22]/40 dark:bg-[#E11B22]/10"
              >
                <p className="text-sm text-[#B8141A] dark:text-[#FCA5A5]">{driveError}</p>
                <div className="shrink-0">
                  {needsReauth ? (
                    <GoogleSignInButton onClick={onSignIn} label="Reconnect Google Drive" />
                  ) : (
                    <button
                      type="button"
                      onClick={onRefresh}
                      className="inline-flex h-10 items-center gap-2 rounded-md bg-[#E11B22] px-4 text-xs font-medium text-white hover:bg-[#B8141A] whitespace-nowrap"
                    >
                      Retry
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Loading Skeletons */}
            {(isLoadingFiles || (isAnalyzingPortraits && activeTab === 'personal' && verifiedPersonalFiles.length <= 1)) && (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="overflow-hidden rounded-lg border border-[#E2E2E5] bg-white dark:border-[#27272A] dark:bg-[#161619]"
                  >
                    <div className="aspect-[4/3] animate-pulse bg-[#E9E9EB] dark:bg-[#27272A]" />
                    <div className="space-y-2 p-4">
                      <div className="h-4 w-3/4 animate-pulse rounded bg-[#E9E9EB] dark:bg-[#27272A]" />
                      <div className="h-3 w-1/2 animate-pulse rounded bg-[#F6F6F7] dark:bg-[#1F1F23]" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Real Empty State */}
            {!isLoadingFiles && !isAnalyzingPortraits && !driveError && visibleFiles.length === 0 && (
              <div className="rounded-lg border border-[#E2E2E5] bg-[#F6F6F7] px-6 py-12 text-center dark:border-[#27272A] dark:bg-[#161619]">
                <ImageIcon className="mx-auto h-7 w-7 text-[#6D6F71]" />
                <h3 className="mt-3 text-base font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                  {activeTab === 'personal'
                    ? 'No personal portraits found in the scanned Drive batch yet'
                    : 'No matching photos found in Google Drive'}
                </h3>
                <p className="mx-auto mt-1.5 max-w-lg text-sm text-[#6D6F71] dark:text-[#A1A1AA]">
                  {activeTab === 'personal'
                    ? 'Your Google Drive may store your personal portraits deeper in older folders, or they may live in Google Photos (photos.google.com) rather than Drive. You can scan the next Drive batch or import directly from Google Photos / your device.'
                    : 'Try clearing your search term or importing your portraits directly from Google Photos.'}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  {unscannedCandidateCount > 0 && (
                    <button
                      type="button"
                      onClick={onScanMorePortraits}
                      className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#E11B22] px-4 text-xs font-medium text-white hover:bg-[#B8141A]"
                    >
                      <ScanFace className="h-3.5 w-3.5" />
                      Scan Next Batch in Drive
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E2E2E5] bg-white px-4 text-xs font-medium text-[#1D1D1F] hover:border-[#E11B22] hover:text-[#B8141A] dark:border-[#27272A] dark:bg-[#1D1D20] dark:text-[#F4F4F5]"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import from Google Photos / Device
                  </button>
                  {activeTab !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('all')}
                      className="inline-flex h-9 items-center rounded-md border border-[#E2E2E5] bg-white px-4 text-xs font-medium text-[#6D6F71] hover:text-[#1D1D1F] dark:border-[#27272A] dark:bg-[#1D1D20] dark:text-[#A1A1AA]"
                    >
                      Browse All Drive Photos
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Verified Personal Portraits / Drive Photo Grid */}
            {visibleFiles.length > 0 && (
              <>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleFiles.map((file) => {
                    const src = blobUrls[file.id];
                    const isLoadingImg = loadingIds[file.id];
                    const isHero = heroPhotoId === file.id;
                    const isInGallery = galleryPhotoIds.includes(file.id);
                    const analysis = analysisMap[file.id];
                    const w = file.imageMediaMetadata?.width;
                    const h = file.imageMediaMetadata?.height;

                    const subtitleLabel =
                      file.source === 'google_profile'
                        ? 'Google Account Profile Photo'
                        : file.source === 'uploaded'
                          ? 'Imported Personal Photo'
                          : analysis
                            ? getCategoryLabel(analysis)
                            : 'Google Drive Image';

                    return (
                      <article
                        key={file.id}
                        className={`flex flex-col overflow-hidden rounded-lg border bg-white transition-colors dark:bg-[#161619] ${
                          isHero
                            ? 'border-[#E11B22] dark:border-[#FEC017]'
                            : 'border-[#E2E2E5] dark:border-[#27272A]'
                        }`}
                      >
                        <div className="relative aspect-[4/3] overflow-hidden bg-[#F6F6F7] dark:bg-[#1F1F23]">
                          {src ? (
                            <img
                              src={src}
                              alt={analysis?.caption || file.name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover object-top"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => onEnsureLoaded(file.id)}
                              className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs text-[#6D6F71] hover:text-[#1D1D1F] dark:text-[#A1A1AA]"
                            >
                              {isLoadingImg ? (
                                <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#E11B22] border-t-transparent" />
                              ) : (
                                <ImageIcon className="h-5 w-5" />
                              )}
                              <span>{isLoadingImg ? 'Loading preview...' : 'Load preview'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setLightboxFile(file)}
                            aria-label={`Preview ${file.name}`}
                            className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#1D1D1F]/70 text-white transition-colors hover:bg-[#E11B22]"
                          >
                            <Maximize2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex flex-1 flex-col justify-between p-4">
                          <div>
                            <p className="text-[11px] font-medium text-[#B8141A] dark:text-[#FEC017]">
                              {subtitleLabel}
                              {analysis?.matchesReferencePerson ? ' · Face Match' : ''}
                            </p>
                            <h4
                              className="mt-1 truncate text-sm font-medium text-[#1D1D1F] dark:text-[#F4F4F5]"
                              title={analysis?.caption || file.name}
                            >
                              {analysis?.caption || file.name}
                            </h4>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] tabular-nums text-[#6D6F71] dark:text-[#A1A1AA]">
                              <span className="truncate max-w-[140px]">{file.name}</span>
                              {w && h && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {w}×{h}
                                  </span>
                                </>
                              )}
                              {file.size && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{formatFileSize(file.size)}</span>
                                </>
                              )}
                              {file.modifiedTime && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{formatDriveDate(file.modifiedTime)}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="mt-4 flex items-center gap-2 border-t border-[#E2E2E5] pt-3 dark:border-[#27272A]">
                            <button
                              type="button"
                              onClick={() => onSelectHeroPhoto(file)}
                              className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                                isHero
                                  ? 'bg-[#E11B22] text-white'
                                  : 'bg-[#F6F6F7] text-[#1D1D1F] hover:bg-[#E11B22] hover:text-white dark:bg-[#27272A] dark:text-[#F4F4F5] dark:hover:bg-[#E11B22]'
                              }`}
                            >
                              {isHero ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  Hero Portrait
                                </>
                              ) : (
                                'Set as Hero'
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => onToggleGalleryPhoto(file)}
                              className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                isInGallery
                                  ? 'border-[#FEC017] bg-[#FEC017] text-[#1D1D1F]'
                                  : 'border-[#E2E2E5] text-[#1D1D1F] hover:border-[#1D1D1F] dark:border-[#27272A] dark:text-[#E4E4E7] dark:hover:border-[#FEC017]'
                              }`}
                            >
                              <Star className={`h-3.5 w-3.5 ${isInGallery ? 'fill-current' : ''}`} />
                              {isInGallery ? 'In Gallery' : 'Gallery'}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {hasMore && activeTab !== 'personal' && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={onLoadMore}
                      disabled={isLoadingMore}
                      className="inline-flex h-10 items-center justify-center rounded-md border border-[#E2E2E5] bg-white px-5 text-xs font-medium text-[#1D1D1F] transition-colors hover:border-[#E11B22] hover:text-[#B8141A] disabled:opacity-60 whitespace-nowrap dark:border-[#27272A] dark:bg-[#161619] dark:text-[#F4F4F5] dark:hover:border-[#FEC017]"
                    >
                      {isLoadingMore ? 'Loading more Drive photos...' : 'Load more from Google Drive'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox Modal */}
      {lightboxFile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxFile.name}
          onClick={handleCloseLightbox}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg bg-[#161619] text-white"
          >
            <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {analysisMap[lightboxFile.id]?.caption || lightboxFile.name}
                </p>
                <p className="font-mono text-xs text-white/60">
                  {lightboxFile.name}
                  {lightboxFile.imageMediaMetadata?.width && lightboxFile.imageMediaMetadata?.height
                    ? ` · ${lightboxFile.imageMediaMetadata.width}×${lightboxFile.imageMediaMetadata.height}`
                    : ''}
                  {lightboxFile.modifiedTime ? ` · ${formatDriveDate(lightboxFile.modifiedTime)}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseLightbox}
                aria-label="Close preview"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-white/10 text-white hover:bg-[#E11B22]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-black p-4">
              {blobUrls[lightboxFile.id] ? (
                <img
                  src={blobUrls[lightboxFile.id]}
                  alt={lightboxFile.name}
                  referrerPolicy="no-referrer"
                  className="max-h-[70vh] w-auto object-contain"
                />
              ) : (
                <div className="py-20 text-sm text-white/70">Loading full resolution portrait...</div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 px-5 py-3.5">
              <button
                type="button"
                onClick={() => onSelectHeroPhoto(lightboxFile)}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#E11B22] px-4 text-xs font-medium text-white hover:bg-[#B8141A]"
              >
                Use as Hero Portrait
              </button>
              <button
                type="button"
                onClick={() => onToggleGalleryPhoto(lightboxFile)}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#FEC017] px-4 text-xs font-medium text-[#1D1D1F] hover:brightness-95"
              >
                {galleryPhotoIds.includes(lightboxFile.id) ? 'Remove from Gallery' : 'Add to Gallery'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
