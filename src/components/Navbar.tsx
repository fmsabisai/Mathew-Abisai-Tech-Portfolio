import { UNAM_BRAND } from '../data/portfolio';

const NAV_LINKS = [
  { href: '#teaching', label: 'Teaching' },
  { href: '#projects', label: 'Projects' },
  { href: '#seminars', label: 'Seminars' },
  { href: '#photos', label: 'Drive Photos' },
  { href: '#research', label: 'Research' },
];

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b-[3px] border-[#FEC017] bg-white/95 backdrop-blur-md transition-colors dark:bg-[#0D0D0F]/95">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          className="flex items-center gap-2.5 font-display text-base font-bold tracking-tight text-[#1D1D1F] transition-colors hover:text-[#E11B22] whitespace-nowrap shrink-0 dark:text-[#F4F4F5] dark:hover:text-[#FEC017]"
        >
          <img
            src={UNAM_BRAND.symbol}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="h-7 w-auto object-contain shrink-0"
          />
          <span>Mathew Abisai</span>
        </a>

        {/* Zone 2: 5 Concise Single-Line Text Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#6D6F71] dark:text-[#A1A1AA]"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="py-1 transition-colors hover:text-[#1D1D1F] hover:underline underline-offset-4 decoration-[#E11B22] whitespace-nowrap shrink-0 dark:hover:text-[#F4F4F5] dark:decoration-[#FEC017]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center shrink-0">
          <a
            href="#book-me"
            className="inline-flex h-10 items-center justify-center rounded-md bg-[#E11B22] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#B8141A] whitespace-nowrap shrink-0"
          >
            Book Me
          </a>
        </div>
      </div>
    </header>
  );
}
