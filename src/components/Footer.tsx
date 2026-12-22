import { Moon, Sun } from 'lucide-react';
import { PROFILE, UNAM_BRAND } from '../data/portfolio';

interface FooterProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export function Footer({ theme, onToggleTheme }: FooterProps) {
  return (
    <footer className="border-t-[3px] border-[#E11B22] bg-white py-12 dark:bg-[#0D0D0F]">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          {/* Official UNAM Vertical Crest (84px width with clear space per Brand Style Guide) */}
          <div className="flex items-start gap-5">
            <div className="rounded-md border border-[#E2E2E5] bg-white p-3 shrink-0">
              <img
                src={UNAM_BRAND.logoVertical}
                alt="University of Namibia"
                referrerPolicy="no-referrer"
                className="w-[82px] h-auto block"
              />
            </div>

            <div className="space-y-1.5">
              <p className="font-display text-base font-bold text-[#1D1D1F] dark:text-[#F4F4F5]">
                {PROFILE.name}, {PROFILE.credential}
              </p>
              <p className="text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]">
                {UNAM_BRAND.school}
              </p>
              <p className="max-w-md text-xs leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                {UNAM_BRAND.faculty}
                <br />
                {UNAM_BRAND.university} · {UNAM_BRAND.campus}, {UNAM_BRAND.city}
              </p>
            </div>
          </div>

          {/* Links & Appearance Switch */}
          <div className="flex flex-col items-start gap-4 md:items-end">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#6D6F71] dark:text-[#A1A1AA]">
              <a
                href={PROFILE.links.github}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#B8141A] dark:hover:text-[#FEC017]"
              >
                GitHub
              </a>
              <a
                href={PROFILE.links.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#B8141A] dark:hover:text-[#FEC017]"
              >
                YouTube
              </a>
              <a
                href={PROFILE.links.kaggle}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#B8141A] dark:hover:text-[#FEC017]"
              >
                Kaggle
              </a>
              <a
                href={PROFILE.links.researchgate}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#B8141A] dark:hover:text-[#FEC017]"
              >
                ResearchGate
              </a>
              <a
                href={PROFILE.links.unam}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#B8141A] dark:hover:text-[#FEC017]"
              >
                unam.edu.na
              </a>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-[#E2E2E5] px-3 text-xs font-medium text-[#6D6F71] transition-colors hover:border-[#1D1D1F] hover:text-[#1D1D1F] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FEC017] dark:hover:text-[#F4F4F5]"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[#FEC017]" />
                  Switch to Light Mode
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  Switch to Dark Mode
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-2 border-t border-[#E2E2E5] pt-6 text-xs text-[#6D6F71] sm:flex-row sm:items-center dark:border-[#27272A] dark:text-[#A1A1AA]">
          <p>
            © 2027 {PROFILE.fullName}. {UNAM_BRAND.academicYear} — {UNAM_BRAND.acronym}.
          </p>
          <p>The UNAM name and logo belong to the University of Namibia.</p>
        </div>
      </div>
    </footer>
  );
}
