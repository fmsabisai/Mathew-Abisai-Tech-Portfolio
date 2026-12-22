import { ArrowUpRight } from 'lucide-react';
import { PROFILE, SKILL_GROUPS } from '../data/portfolio';

interface SkillsSectionProps {
  activeSkill: string | null;
  onSelectSkill: (skill: string | null) => void;
  onJumpToWorkWithSkill: (skill: string) => void;
}

const ACADEMIC_PROFILES = [
  {
    name: 'GitHub',
    handle: 'github.com/fmsabisai',
    note: '14 public repositories — UNAM primers, TeXForge, road mapping & Namibian POS',
    url: PROFILE.links.github,
  },
  {
    name: 'YouTube',
    handle: 'youtube.com/@fmsabisai',
    note: 'UNAM academic walkthroughs and conference submission guidance',
    url: PROFILE.links.youtube,
  },
  {
    name: 'Kaggle',
    handle: 'kaggle.com/mathewabisai',
    note: 'Machine learning & data science notebooks',
    url: PROFILE.links.kaggle,
  },
  {
    name: 'ResearchGate',
    handle: 'Mathew Abisai · UNAM',
    note: 'Engineering research profile and institutional affiliation',
    url: PROFILE.links.researchgate,
  },
];

export function SkillsSection({
  activeSkill,
  onSelectSkill,
  onJumpToWorkWithSkill,
}: SkillsSectionProps) {
  return (
    <section
      id="skills"
      className="scroll-mt-20 border-b border-[#E2E2E5] py-16 md:py-24 dark:border-[#27272A]"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#B8141A] dark:text-[#FEC017]">
              Technical Domains &amp; Public Profiles
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#1D1D1F] sm:text-3xl dark:text-[#F4F4F5]">
              Engineering Stack &amp; Academic Channels
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
              Select any skill below to filter matching UNAM modules and GitHub engineering
              projects directly.
            </p>
          </div>
          {activeSkill && (
            <button
              type="button"
              onClick={() => onSelectSkill(null)}
              className="self-start text-xs font-medium text-[#B8141A] underline underline-offset-4 md:self-auto dark:text-[#FEC017]"
            >
              Clear active skill ({activeSkill})
            </button>
          )}
        </div>

        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {SKILL_GROUPS.map((group) => (
            <div
              key={group.group}
              className="flex flex-col justify-between border-t-2 border-[#E11B22] pt-5 dark:border-[#FEC017]"
            >
              <div>
                <h3 className="font-display text-base font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                  {group.group}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                  {group.description}
                </p>

                <ul className="mt-5 divide-y divide-[#E2E2E5] dark:divide-[#27272A]">
                  {group.items.map((item) => {
                    const isActive = activeSkill === item;
                    return (
                      <li key={item}>
                        <button
                          type="button"
                          onClick={() => onJumpToWorkWithSkill(item)}
                          className={`flex min-h-[40px] w-full items-center justify-between py-2 text-left text-sm transition-colors ${
                            isActive
                              ? 'font-semibold text-[#B8141A] dark:text-[#FEC017]'
                              : 'text-[#1D1D1F] hover:text-[#B8141A] dark:text-[#E4E4E7] dark:hover:text-[#FEC017]'
                          }`}
                        >
                          <span>{item}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 opacity-55" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          ))}
        </div>

        {/* Verified Academic & Developer Channels */}
        <div className="mt-14 border-t border-[#E2E2E5] pt-10 dark:border-[#27272A]">
          <h3 className="font-display text-lg font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
            Verified Academic &amp; Open-Source Profiles
          </h3>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ACADEMIC_PROFILES.map((channel) => (
              <a
                key={channel.name}
                href={channel.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between rounded-lg border border-[#E2E2E5] bg-white p-5 transition-colors hover:border-[#E11B22] dark:border-[#27272A] dark:bg-[#161619] dark:hover:border-[#FEC017]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                      {channel.name}
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-[#6D6F71] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#E11B22] dark:group-hover:text-[#FEC017]" />
                  </div>
                  <p className="mt-1 font-mono text-xs text-[#B8141A] dark:text-[#FEC017]">
                    {channel.handle}
                  </p>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                    {channel.note}
                  </p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
