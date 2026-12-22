import { ArrowDownRight, Camera, Github, Moon, Sun } from 'lucide-react';
import { PROFILE, UNAM_BRAND } from '../data/portfolio';
import type { DriveImageFile } from '../lib/googleDrive';
import { ResilientImage } from './ResilientImage';

interface HeroProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  heroPhotoFile: DriveImageFile | null;
  heroPhotoUrl: string | null;
  isDriveConnected: boolean;
  onJumpToPhotos: () => void;
}

export function Hero({
  theme,
  onToggleTheme,
  heroPhotoFile,
  heroPhotoUrl,
  isDriveConnected,
  onJumpToPhotos,
}: HeroProps) {
  return (
    <section
      id="top"
      className="border-b border-[#E2E2E5] bg-white pt-10 pb-14 md:pt-16 md:pb-20 dark:border-[#27272A] dark:bg-[#0D0D0F]"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        {/* Two-column split with matching height via items-stretch */}
        <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch lg:gap-12">
          {/* Left Column: Academic Identity & Hierarchy */}
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <p className="text-xs font-medium text-[#B8141A] dark:text-[#FEC017]">
                {UNAM_BRAND.university} · {UNAM_BRAND.school} · {UNAM_BRAND.academicYear}
              </p>

              <h1 className="mt-4 font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-[#1D1D1F] dark:text-[#F4F4F5]">
                {PROFILE.name}
                <span className="mt-1.5 block text-[clamp(1.25rem,2.2vw,1.75rem)] font-medium text-[#6D6F71] dark:text-[#A1A1AA]">
                  {PROFILE.title}
                </span>
              </h1>

              <p className="mt-5 max-w-[65ch] text-base leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                {PROFILE.bio}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                <span className="font-medium text-[#1D1D1F] dark:text-[#E4E4E7]">
                  {UNAM_BRAND.faculty}
                </span>
                <span aria-hidden="true">·</span>
                <span>{UNAM_BRAND.campus}</span>
                <span aria-hidden="true">·</span>
                <span>{UNAM_BRAND.city}</span>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#teaching"
                className="inline-flex h-11 items-center gap-2 rounded-md bg-[#E11B22] px-5 text-sm font-medium text-white transition-colors hover:bg-[#B8141A] whitespace-nowrap shrink-0"
              >
                Explore Courses &amp; Work
                <ArrowDownRight className="h-4 w-4" />
              </a>

              <a
                href={PROFILE.links.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-md border border-[#E2E2E5] bg-white px-4 text-sm font-medium text-[#1D1D1F] transition-colors hover:border-[#1D1D1F] whitespace-nowrap shrink-0 dark:border-[#27272A] dark:bg-[#161619] dark:text-[#F4F4F5] dark:hover:border-[#FEC017]"
              >
                <Github className="h-4 w-4" />
                github.com/{PROFILE.githubHandle}
              </a>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="inline-flex h-11 items-center gap-2 rounded-md border border-[#E2E2E5] px-3.5 text-xs font-medium text-[#6D6F71] transition-colors hover:border-[#1D1D1F] hover:text-[#1D1D1F] whitespace-nowrap shrink-0 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FEC017] dark:hover:text-[#F4F4F5]"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-4 w-4 text-[#FEC017]" />
                    Light
                  </>
                ) : (
                  <>
                    <Moon className="h-4 w-4" />
                    Dark
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Column: Official Drive Portrait OR UNAM Institutional Campus Visual */}
          <div className="lg:col-span-5">
            <div className="relative flex h-full min-h-[340px] flex-col overflow-hidden rounded-lg border border-[#E2E2E5] bg-[#F6F6F7] dark:border-[#27272A] dark:bg-[#161619]">
              {heroPhotoUrl && heroPhotoFile ? (
                <>
                  <img
                    src={heroPhotoUrl}
                    alt={`${PROFILE.name} — ${heroPhotoFile.name}`}
                    referrerPolicy="no-referrer"
                    className="h-full min-h-[340px] w-full flex-1 object-cover object-top"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-5 pt-16 text-white">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="font-display text-base font-semibold">
                          {PROFILE.name}, {PROFILE.credential}
                        </p>
                        <p className="mt-0.5 text-xs text-white/80">
                          {UNAM_BRAND.school} · {UNAM_BRAND.acronym}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onJumpToPhotos}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md bg-white/15 px-3 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-[#E11B22] whitespace-nowrap shrink-0"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Change
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <ResilientImage
                    src={UNAM_BRAND.campusHeroImage}
                    alt="University of Namibia School of Engineering architectural campus courtyard"
                    fallbackTitle="University of Namibia"
                    fallbackSubtitle="School of Engineering & the Built Environment"
                    priority
                    className="h-full min-h-[340px] w-full flex-1 object-cover"
                  />

                  {/* Official UNAM Vertical Crest Lockup Plate (84px width, generous clear space per 2023 Brand Style Guide) */}
                  <div className="absolute right-4 top-4 rounded-md bg-white p-3 shadow-sm">
                    <img
                      src={UNAM_BRAND.logoVertical}
                      alt="University of Namibia official logo"
                      referrerPolicy="no-referrer"
                      className="w-[82px] h-auto block"
                    />
                  </div>

                  {/* Measured contrast scrim for Drive portrait prompt */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/55 to-transparent p-5 pt-16 text-white">
                    <p className="font-mono text-[11px] text-[#FEC017]">
                      {UNAM_BRAND.campus} · {UNAM_BRAND.city}
                    </p>
                    <p className="mt-1 text-sm font-medium leading-snug text-white">
                      {isDriveConnected
                        ? 'Select one of your professional portraits from Google Drive to display here.'
                        : 'Connect Google Drive to feature Mathew Abisai’s professional portrait here.'}
                    </p>
                    <button
                      type="button"
                      onClick={onJumpToPhotos}
                      className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-md bg-[#FEC017] px-3.5 text-xs font-semibold text-[#1D1D1F] transition-colors hover:brightness-95 whitespace-nowrap"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      {isDriveConnected ? 'Choose Portrait from Drive' : 'Load Portrait from Google Drive'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Academic KPI Strip Below the Hero Split */}
        <div className="mt-12 grid grid-cols-1 gap-6 border-t border-[#E2E2E5] pt-8 sm:grid-cols-2 lg:grid-cols-4 dark:border-[#27272A]">
          {PROFILE.metrics.map((metric) => (
            <div key={metric.label} className="space-y-1">
              <p className="font-display text-2xl font-bold tracking-tight tabular-nums text-[#E11B22] dark:text-[#FEC017]">
                {metric.value}
              </p>
              <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                {metric.label}
              </p>
              <p className="text-xs leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                {metric.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
