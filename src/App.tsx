import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { BookMeSection } from './components/BookMeSection';
import { CareerTimelineSection } from './components/CareerTimelineSection';
import { CaseStudiesSection } from './components/CaseStudiesSection';
import { ContactSection } from './components/ContactSection';
import { DrivePhotoStudio } from './components/DrivePhotoStudio';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { Navbar } from './components/Navbar';
import { SeminarStudioSection } from './components/SeminarStudioSection';
import { SkillsSection } from './components/SkillsSection';
import { TeachingSection } from './components/TeachingSection';
import { PROFILE, type ProjectCategory } from './data/portfolio';
import { clearAccessToken, googleSignIn, initAuth, logout } from './lib/googleAuth';
import {
  analyzePersonalPortraits,
  createThumbnailBase64FromBlob,
  DriveAuthError,
  fetchDriveFileMetadata,
  fetchDriveImageBlob,
  fetchDriveImageBlobUrl,
  isLikelyNonPhotoAsset,
  listDriveImages,
  scorePhotoCandidatePriority,
  upgradeGoogleProfilePhotoUrl,
  type DriveImageFile,
  type PortraitAnalysisResult,
} from './lib/googleDrive';

type ThemeMode = 'light' | 'dark';

const HERO_PHOTO_STORAGE_KEY = 'unam-portfolio-hero-drive-id';
const GALLERY_PHOTOS_STORAGE_KEY = 'unam-portfolio-gallery-drive-ids';
const GOOGLE_PROFILE_PHOTO_ID = 'google-account-profile-photo';

function getInitialTheme(): ThemeMode {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
    return 'dark';
  }
  return 'light';
}

function readStoredHeroId(): string | null {
  try {
    return localStorage.getItem(HERO_PHOTO_STORAGE_KEY);
  } catch {
    return null;
  }
}

function readStoredGalleryIds(): string[] {
  try {
    const raw = localStorage.getItem(GALLERY_PHOTOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [activeCategory, setActiveCategory] = useState<ProjectCategory>('All');
  const [activeSkill, setActiveSkill] = useState<string | null>(null);
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);

  // Google Workspace / Drive Auth State (token lives strictly in memory)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Live Google Drive Photos & Local Imported Portraits State
  const [driveFiles, setDriveFiles] = useState<DriveImageFile[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<DriveImageFile[]>([]);
  const [pinnedMetadata, setPinnedMetadata] = useState<Record<string, DriveImageFile>>({});
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Personal Portrait Vision Verification State
  const [analysisMap, setAnalysisMap] = useState<Record<string, PortraitAnalysisResult>>({});
  const [isAnalyzingPortraits, setIsAnalyzingPortraits] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [usedReferencePhoto, setUsedReferencePhoto] = useState(false);
  const scannedIdsRef = useRef<Set<string>>(new Set());

  // Authenticated Blob URL cache (in-memory only, revoked on cleanup)
  const [blobUrls, setBlobUrls] = useState<Record<string, string>>({});
  const [loadingIds, setLoadingIds] = useState<Record<string, boolean>>({});
  const blobUrlsRef = useRef<Record<string, string>>({});
  const inFlightRef = useRef<Set<string>>(new Set());

  // Selected portrait IDs (metadata IDs only, never tokens)
  const [heroPhotoId, setHeroPhotoId] = useState<string | null>(readStoredHeroId);
  const [galleryPhotoIds, setGalleryPhotoIds] = useState<string[]>(readStoredGalleryIds);
  const heroPhotoIdRef = useRef<string | null>(heroPhotoId);
  const galleryPhotoIdsRef = useRef<string[]>(galleryPhotoIds);

  useEffect(() => {
    heroPhotoIdRef.current = heroPhotoId;
  }, [heroPhotoId]);

  useEffect(() => {
    galleryPhotoIdsRef.current = galleryPhotoIds;
  }, [galleryPhotoIds]);

  const googleProfilePhotoUrl = useMemo(
    () => upgradeGoogleProfilePhotoUrl(user?.photoURL),
    [user?.photoURL]
  );

  const googleProfileFile: DriveImageFile | null = useMemo(() => {
    if (!user || !googleProfilePhotoUrl) return null;
    return {
      id: GOOGLE_PROFILE_PHOTO_ID,
      name: `${user.displayName || PROFILE.name} — Google Profile`,
      mimeType: 'image/jpeg',
      source: 'google_profile',
    };
  }, [user, googleProfilePhotoUrl]);

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem('unam-portfolio-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Revoke any allocated object URLs on unmount
  useEffect(() => {
    return () => {
      Object.values(blobUrlsRef.current).forEach((url) => {
        if (url.startsWith('blob:')) URL.revokeObjectURL(url);
      });
    };
  }, []);

  // Register Google profile photo URL directly in blobUrls map when signed in
  useEffect(() => {
    if (googleProfilePhotoUrl) {
      setBlobUrls((prev) => ({ ...prev, [GOOGLE_PROFILE_PHOTO_ID]: googleProfilePhotoUrl }));
    }
  }, [googleProfilePhotoUrl]);

  const runPersonalPortraitScan = useCallback(
    async (
      token: string,
      filesToConsider: DriveImageFile[],
      referenceUrl: string | null,
      ownerName: string
    ) => {
      const unscanned = filesToConsider
        .filter((f) => f.source === 'drive' && !scannedIdsRef.current.has(f.id) && !isLikelyNonPhotoAsset(f))
        .sort((a, b) => scorePhotoCandidatePriority(b) - scorePhotoCandidatePriority(a))
        .slice(0, 12);

      if (unscanned.length === 0) return;

      setIsAnalyzingPortraits(true);
      setAnalysisError(null);
      setAnalysisProgress(`Preparing ${unscanned.length} camera photos from Google Drive...`);

      try {
        const prepared: Array<{ id: string; name: string; mimeType: string; base64: string }> = [];

        for (let i = 0; i < unscanned.length; i += 3) {
          const chunk = unscanned.slice(i, i + 3);
          const chunkResults = await Promise.all(
            chunk.map(async (file) => {
              try {
                const blob = await fetchDriveImageBlob(token, file.id);
                if (!blobUrlsRef.current[file.id]) {
                  const objUrl = URL.createObjectURL(blob);
                  blobUrlsRef.current[file.id] = objUrl;
                  setBlobUrls((prev) => ({ ...prev, [file.id]: objUrl }));
                }
                const thumb = await createThumbnailBase64FromBlob(blob, 384);
                if (!thumb.base64) return null;
                return {
                  id: file.id,
                  name: file.name,
                  mimeType: thumb.mimeType,
                  base64: thumb.base64,
                };
              } catch {
                return null;
              }
            })
          );
          for (const item of chunkResults) {
            if (item) prepared.push(item);
          }
          setAnalysisProgress(
            `Inspecting ${Math.min(i + chunk.length, unscanned.length)} of ${unscanned.length} Google Drive photos...`
          );
        }

        if (prepared.length === 0) {
          setAnalysisProgress(null);
          return;
        }

        setAnalysisProgress(`Identifying ${ownerName}'s personal portraits...`);
        const analysis = await analyzePersonalPortraits(
          token,
          ownerName,
          referenceUrl,
          prepared
        );

        prepared.forEach((p) => scannedIdsRef.current.add(p.id));
        setUsedReferencePhoto((prev) => prev || analysis.usedReferencePhoto);

        const nextResults: Record<string, PortraitAnalysisResult> = {};
        for (const r of analysis.results) {
          nextResults[r.id] = r;
        }
        setAnalysisMap((prev) => ({ ...prev, ...nextResults }));

        // Automatically pick the strongest verified personal portrait for Hero & Gallery if none manually chosen yet
        const verifiedSorted = analysis.results
          .filter(
            (r) =>
              r.isPersonalPortrait &&
              r.category !== 'not_personal_photo' &&
              r.category !== 'other_person'
          )
          .sort((a, b) => b.professionalScore - a.professionalScore);

        if (verifiedSorted.length > 0) {
          if (!heroPhotoIdRef.current) {
            const bestHero = verifiedSorted[0];
            setHeroPhotoId(bestHero.id);
            try {
              localStorage.setItem(HERO_PHOTO_STORAGE_KEY, bestHero.id);
            } catch {
              // Ignore storage errors
            }
          }
          if (galleryPhotoIdsRef.current.length === 0) {
            const topGalleryIds = verifiedSorted.slice(0, 3).map((r) => r.id);
            setGalleryPhotoIds(topGalleryIds);
            try {
              localStorage.setItem(GALLERY_PHOTOS_STORAGE_KEY, JSON.stringify(topGalleryIds));
            } catch {
              // Ignore storage errors
            }
          }
        }
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearAccessToken();
          setAccessToken(null);
          setNeedsReauth(true);
          setDriveError(err.message);
        } else {
          setAnalysisError(
            err instanceof Error
              ? err.message
              : 'Could not verify personal portraits automatically.'
          );
        }
      } finally {
        setIsAnalyzingPortraits(false);
        setAnalysisProgress(null);
      }
    },
    []
  );

  const loadDrivePhotos = useCallback(
    async (
      token: string,
      query: string,
      pageToken?: string,
      autoScanContext?: { ownerName: string; referenceUrl: string | null }
    ) => {
      if (pageToken) {
        setIsLoadingMore(true);
      } else {
        setIsLoadingFiles(true);
      }
      setDriveError(null);
      setNeedsReauth(false);

      try {
        const res = await listDriveImages(token, {
          searchQuery: query,
          pageToken,
          pageSize: 80,
          photosOnly: true,
        });

        const sortedBatch = [...res.files].sort(
          (a, b) => scorePhotoCandidatePriority(b) - scorePhotoCandidatePriority(a)
        );

        setDriveFiles((prev) => (pageToken ? [...prev, ...sortedBatch] : sortedBatch));
        setNextPageToken(res.nextPageToken);

        if (autoScanContext && sortedBatch.length > 0) {
          void runPersonalPortraitScan(
            token,
            sortedBatch,
            autoScanContext.referenceUrl,
            autoScanContext.ownerName
          );
        }
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearAccessToken();
          setAccessToken(null);
          setNeedsReauth(true);
          setDriveError(err.message);
        } else {
          setDriveError(
            err instanceof Error ? err.message : 'Unable to load photos from Google Drive.'
          );
        }
      } finally {
        setIsLoadingFiles(false);
        setIsLoadingMore(false);
      }
    },
    [runPersonalPortraitScan]
  );

  const ensureBlobLoaded = useCallback(
    async (fileId: string) => {
      if (fileId === GOOGLE_PROFILE_PHOTO_ID || fileId.startsWith('local-upload-')) return;
      if (!accessToken) return;
      if (blobUrlsRef.current[fileId] || inFlightRef.current.has(fileId)) return;

      inFlightRef.current.add(fileId);
      setLoadingIds((prev) => ({ ...prev, [fileId]: true }));

      try {
        const url = await fetchDriveImageBlobUrl(accessToken, fileId);
        blobUrlsRef.current[fileId] = url;
        setBlobUrls((prev) => ({ ...prev, [fileId]: url }));
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearAccessToken();
          setAccessToken(null);
          setNeedsReauth(true);
          setDriveError(err.message);
        }
      } finally {
        inFlightRef.current.delete(fileId);
        setLoadingIds((prev) => {
          const next = { ...prev };
          delete next[fileId];
          return next;
        });
      }
    },
    [accessToken]
  );

  // Restore any saved Hero or Gallery Drive IDs once signed in
  useEffect(() => {
    if (!accessToken) return;
    const idsToCheck = Array.from(
      new Set([heroPhotoId, ...galleryPhotoIds].filter((id): id is string => Boolean(id)))
    ).filter((id) => id !== GOOGLE_PROFILE_PHOTO_ID && !id.startsWith('local-upload-'));

    if (idsToCheck.length === 0) return;

    idsToCheck.forEach((id) => {
      ensureBlobLoaded(id);
      const existsInList = driveFiles.some((f) => f.id === id) || Boolean(pinnedMetadata[id]);
      if (!existsInList) {
        fetchDriveFileMetadata(accessToken, id)
          .then((meta) => {
            if (meta) {
              setPinnedMetadata((prev) => ({ ...prev, [meta.id]: meta }));
            }
          })
          .catch(() => {
            // Non-fatal if previously saved Drive file was removed
          });
      }
    });
  }, [accessToken, heroPhotoId, galleryPhotoIds, driveFiles, pinnedMetadata, ensureBlobLoaded]);

  // Initialize Firebase Auth state listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setIsCheckingAuth(false);
        loadDrivePhotos(token, '', undefined, {
          ownerName: signedInUser.displayName || PROFILE.name,
          referenceUrl: upgradeGoogleProfilePhotoUrl(signedInUser.photoURL),
        });
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, [loadDrivePhotos]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setAccessToken(result.accessToken);
        setNeedsReauth(false);
        scannedIdsRef.current.clear();
        setAnalysisMap({});
        await loadDrivePhotos(result.accessToken, searchQuery, undefined, {
          ownerName: result.user.displayName || PROFILE.name,
          referenceUrl: upgradeGoogleProfilePhotoUrl(result.user.photoURL),
        });
      }
    } catch (err) {
      console.error('Google sign-in error:', err);
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setDriveFiles([]);
    setNextPageToken(undefined);
    setDriveError(null);
    setNeedsReauth(false);
    setAnalysisMap({});
    setAnalysisError(null);
    setUsedReferencePhoto(false);
    scannedIdsRef.current.clear();

    // Revoke Drive blob URLs while keeping any local imported files intact
    const nextBlobs: Record<string, string> = {};
    Object.entries(blobUrlsRef.current).forEach(([id, url]) => {
      if (id.startsWith('local-upload-')) {
        nextBlobs[id] = url;
      } else if (url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
    });
    blobUrlsRef.current = nextBlobs;
    setBlobUrls(nextBlobs);
  };

  const handleUploadLocalPhotos = (fileList: FileList) => {
    const addedFiles: DriveImageFile[] = [];
    const newBlobs: Record<string, string> = {};

    Array.from(fileList).forEach((file, idx) => {
      if (!file.type.startsWith('image/')) return;
      const id = `local-upload-${Date.now()}-${idx}`;
      const url = URL.createObjectURL(file);
      newBlobs[id] = url;
      blobUrlsRef.current[id] = url;
      addedFiles.push({
        id,
        name: file.name,
        mimeType: file.type,
        size: String(file.size),
        modifiedTime: new Date(file.lastModified).toISOString(),
        source: 'uploaded',
      });
    });

    if (addedFiles.length === 0) return;

    setBlobUrls((prev) => ({ ...prev, ...newBlobs }));
    setUploadedFiles((prev) => [...addedFiles, ...prev]);

    // If user imported a portrait from Google Photos/device, immediately feature the first as Hero if none set
    if (!heroPhotoId || !blobUrls[heroPhotoId]) {
      setHeroPhotoId(addedFiles[0].id);
    }
    setGalleryPhotoIds((prev) => Array.from(new Set([...addedFiles.map((f) => f.id), ...prev])));
  };

  const handleSelectHeroPhoto = (file: DriveImageFile) => {
    setHeroPhotoId(file.id);
    setPinnedMetadata((prev) => ({ ...prev, [file.id]: file }));
    if (file.source === 'drive') {
      ensureBlobLoaded(file.id);
      try {
        localStorage.setItem(HERO_PHOTO_STORAGE_KEY, file.id);
      } catch {
        // Ignore storage errors
      }
    }
  };

  const handleToggleGalleryPhoto = (file: DriveImageFile) => {
    setPinnedMetadata((prev) => ({ ...prev, [file.id]: file }));
    setGalleryPhotoIds((prev) => {
      const next = prev.includes(file.id)
        ? prev.filter((id) => id !== file.id)
        : [...prev, file.id];
      const persistableIds = next.filter((id) => !id.startsWith('local-upload-'));
      try {
        localStorage.setItem(GALLERY_PHOTOS_STORAGE_KEY, JSON.stringify(persistableIds));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    if (file.source === 'drive') {
      ensureBlobLoaded(file.id);
    }
  };

  const unscannedCandidateCount = useMemo(() => {
    return driveFiles.filter(
      (f) => f.source === 'drive' && !scannedIdsRef.current.has(f.id) && !isLikelyNonPhotoAsset(f)
    ).length;
  }, [driveFiles, analysisMap]);

  const fileLookup = useMemo(() => {
    const map: Record<string, DriveImageFile> = { ...pinnedMetadata };
    if (googleProfileFile) {
      map[googleProfileFile.id] = googleProfileFile;
    }
    for (const f of uploadedFiles) {
      map[f.id] = f;
    }
    for (const f of driveFiles) {
      map[f.id] = f;
    }
    return map;
  }, [driveFiles, uploadedFiles, pinnedMetadata, googleProfileFile]);

  const heroPhotoFile = heroPhotoId ? fileLookup[heroPhotoId] ?? null : null;
  const heroPhotoUrl =
    heroPhotoId && (user || heroPhotoId.startsWith('local-upload-'))
      ? blobUrls[heroPhotoId] ?? null
      : null;

  const selectedGalleryFiles = useMemo(() => {
    return galleryPhotoIds
      .filter((id) => Boolean(user) || id.startsWith('local-upload-'))
      .map((id) => fileLookup[id])
      .filter((f): f is DriveImageFile => Boolean(f));
  }, [user, galleryPhotoIds, fileLookup]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleJumpToPhotos = () => {
    const el = document.getElementById('photos');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleOpenProjectFromTimeline = (projectId: string) => {
    setActiveCategory('All');
    setActiveSkill(null);
    setExpandedProjectId(projectId);
    const el = document.getElementById('projects');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleJumpToWorkWithSkill = (skill: string) => {
    setActiveCategory('All');
    setActiveSkill(skill);
    setExpandedProjectId(null);
    const el = document.getElementById('projects');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-white text-[#1D1D1F] transition-colors duration-200 dark:bg-[#0D0D0F] dark:text-[#F4F4F5]">
      <Navbar />

      <main>
        <Hero
          theme={theme}
          onToggleTheme={handleToggleTheme}
          heroPhotoFile={heroPhotoFile}
          heroPhotoUrl={heroPhotoUrl}
          isDriveConnected={Boolean(user && accessToken)}
          onJumpToPhotos={handleJumpToPhotos}
        />

        <TeachingSection activeSkill={activeSkill} onSelectSkill={setActiveSkill} />

        <CaseStudiesSection
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          activeSkill={activeSkill}
          onSelectSkill={setActiveSkill}
          expandedProjectId={expandedProjectId}
          onToggleExpand={setExpandedProjectId}
        />

        <SeminarStudioSection />

        <BookMeSection
          user={user}
          accessToken={accessToken}
          isSigningIn={isSigningIn}
          onSignIn={handleSignIn}
          onAuthExpired={(msg) => {
            clearAccessToken();
            setAccessToken(null);
            setNeedsReauth(true);
            setDriveError(msg);
          }}
        />

        <DrivePhotoStudio
          user={user}
          isCheckingAuth={isCheckingAuth}
          isSigningIn={isSigningIn}
          authNotice={authNotice}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          files={driveFiles}
          uploadedFiles={uploadedFiles}
          googleProfileFile={googleProfileFile}
          isLoadingFiles={isLoadingFiles}
          isLoadingMore={isLoadingMore}
          hasMore={Boolean(nextPageToken)}
          driveError={driveError}
          needsReauth={needsReauth}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          onSearchSubmit={() => {
            if (accessToken) {
              scannedIdsRef.current.clear();
              setAnalysisMap({});
              loadDrivePhotos(accessToken, searchQuery, undefined, {
                ownerName: user?.displayName || PROFILE.name,
                referenceUrl: googleProfilePhotoUrl,
              });
            }
          }}
          onRefresh={() => {
            if (accessToken) {
              scannedIdsRef.current.clear();
              setAnalysisMap({});
              loadDrivePhotos(accessToken, searchQuery, undefined, {
                ownerName: user?.displayName || PROFILE.name,
                referenceUrl: googleProfilePhotoUrl,
              });
            }
          }}
          onLoadMore={() => {
            if (accessToken && nextPageToken) {
              loadDrivePhotos(accessToken, searchQuery, nextPageToken);
            }
          }}
          blobUrls={blobUrls}
          loadingIds={loadingIds}
          onEnsureLoaded={ensureBlobLoaded}
          heroPhotoId={heroPhotoId}
          onSelectHeroPhoto={handleSelectHeroPhoto}
          galleryPhotoIds={galleryPhotoIds}
          onToggleGalleryPhoto={handleToggleGalleryPhoto}
          selectedGalleryFiles={selectedGalleryFiles}
          analysisMap={analysisMap}
          isAnalyzingPortraits={isAnalyzingPortraits}
          analysisProgress={analysisProgress}
          analysisError={analysisError}
          usedReferencePhoto={usedReferencePhoto}
          unscannedCandidateCount={unscannedCandidateCount}
          onScanMorePortraits={() => {
            if (accessToken) {
              void runPersonalPortraitScan(
                accessToken,
                driveFiles,
                googleProfilePhotoUrl,
                user?.displayName || PROFILE.name
              );
            }
          }}
          onUploadLocalPhotos={handleUploadLocalPhotos}
        />

        <CareerTimelineSection
          activeSkill={activeSkill}
          onSelectSkill={setActiveSkill}
          onOpenProject={handleOpenProjectFromTimeline}
        />

        <SkillsSection
          activeSkill={activeSkill}
          onSelectSkill={setActiveSkill}
          onJumpToWorkWithSkill={handleJumpToWorkWithSkill}
        />

        <ContactSection />
      </main>

      <Footer theme={theme} onToggleTheme={handleToggleTheme} />
    </div>
  );
}
