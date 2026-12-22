import { ArrowUpRight } from 'lucide-react';
import { ACADEMIC_TIMELINE, RESEARCH_AREAS, UNAM_BRAND } from '../data/portfolio';

interface CareerTimelineSectionProps {
  activeSkill: string | null;
  onSelectSkill: (skill: string | null) => void;
  onOpenProject: (projectId: string) => void;
}

export function CareerTimelineSection({
  activeSkill,
  onSelectSkill,
  onOpenProject,
}: CareerTimelineSectionProps) {
  return (
    <section
      id="research"
      className="scroll-mt-20 border-b border-[#E2E2E5] bg-[#F6F6F7]/65 py-16 md:py-24 dark:border-[#27272A] dark:bg-[#131316]"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#B8141A] dark:text-[#FEC017]">
            Research &amp; Academic Appointment · {UNAM_BRAND.acronym}
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#1D1D1F] sm:text-3xl dark:text-[#F4F4F5]">
            Research Interests &amp; Engineering Practice
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
            Combining Master of Engineering foundations with applied research in parallel computing,
            embedded computer vision, software-defined networking, and accessible academic software.
          </p>
        </div>

        {/* 4 Research Focus Areas */}
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {RESEARCH_AREAS.map((area) => (
            <div
              key={area.id}
              className="rounded-lg border border-[#E2E2E5] bg-white p-6 dark:border-[#27272A] dark:bg-[#161619]"
            >
              <p className="font-mono text-xs font-medium tabular-nums text-[#B8141A] dark:text-[#FEC017]">
                {area.index}. Research Focus
              </p>
              <h3 className="mt-2 font-display text-lg font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F4F4F5]">
                {area.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                {area.summary}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                {area.keywords.map((kw, idx) => (
                  <span key={kw} className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectSkill(activeSkill === kw ? null : kw)}
                      className={`transition-colors hover:text-[#B8141A] dark:hover:text-[#FEC017] ${
                        activeSkill === kw
                          ? 'font-semibold text-[#B8141A] underline underline-offset-4 dark:text-[#FEC017]'
                          : ''
                      }`}
                    >
                      {kw}
                    </button>
                    {idx < area.keywords.length - 1 && <span aria-hidden="true">·</span>}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Academic Appointment & Trajectory */}
        <div className="mt-14 border-t border-[#E2E2E5] pt-12 dark:border-[#27272A]">
          <h3 className="font-display text-xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F4F4F5]">
            Academic Appointment &amp; Background
          </h3>

          <div className="mt-8 divide-y divide-[#E2E2E5] dark:divide-[#27272A]">
            {ACADEMIC_TIMELINE.map((item) => (
              <div
                key={item.id}
                className="grid gap-6 py-8 first:pt-0 last:pb-0 lg:grid-cols-12"
              >
                <div className="lg:col-span-4">
                  <p className="font-mono text-xs font-medium text-[#B8141A] dark:text-[#FEC017]">
                    {item.period}
                  </p>
                  <h4 className="mt-1.5 font-display text-lg font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                    {item.role}
                  </h4>
                  <p className="mt-1 text-sm font-medium text-[#1D1D1F] dark:text-[#E4E4E7]">
                    {item.institution}
                  </p>
                  <p className="mt-0.5 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                    {item.location}
                  </p>
                </div>

                <div className="lg:col-span-8">
                  <p className="text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                    {item.summary}
                  </p>

                  <ul className="mt-4 space-y-2.5 text-sm text-[#1D1D1F] dark:text-[#E4E4E7]">
                    {item.highlights.map((hl) => (
                      <li key={hl} className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1.5 w-1.5 shrink-0 bg-[#E11B22] dark:bg-[#FEC017]"
                        />
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                      {item.skills.map((skill, idx) => (
                        <span key={skill} className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectSkill(activeSkill === skill ? null : skill)}
                            className={`transition-colors hover:text-[#B8141A] dark:hover:text-[#FEC017] ${
                              activeSkill === skill
                                ? 'font-semibold text-[#B8141A] underline underline-offset-4 dark:text-[#FEC017]'
                                : ''
                            }`}
                          >
                            {skill}
                          </button>
                          {idx < item.skills.length - 1 && <span aria-hidden="true">·</span>}
                        </span>
                      ))}
                    </div>

                    {item.relatedProjectId && (
                      <button
                        type="button"
                        onClick={() => onOpenProject(item.relatedProjectId!)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#B8141A] hover:underline underline-offset-4 whitespace-nowrap dark:text-[#FEC017]"
                      >
                        Inspect related project
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
