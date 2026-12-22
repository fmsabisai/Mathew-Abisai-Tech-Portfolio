import { useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';
import { COURSES, UNAM_BRAND } from '../data/portfolio';

interface TeachingSectionProps {
  activeSkill: string | null;
  onSelectSkill: (skill: string | null) => void;
}

export function TeachingSection({ activeSkill, onSelectSkill }: TeachingSectionProps) {
  const [expandedCourseId, setExpandedCourseId] = useState<string>('computer-programming-1');

  return (
    <section
      id="teaching"
      className="scroll-mt-20 border-b border-[#E2E2E5] bg-[#F6F6F7]/65 py-16 md:py-24 dark:border-[#27272A] dark:bg-[#131316]"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#B8141A] dark:text-[#FEC017]">
              Teaching Portfolio · {UNAM_BRAND.academicYear} · {UNAM_BRAND.school}
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#1D1D1F] sm:text-3xl dark:text-[#F4F4F5]">
              Core Undergraduate Modules — {UNAM_BRAND.academicYear}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
              Four progressive computing modules for the 2027 Academic Year designed to take
              students from foundational digital fluency and computer architecture to rigorous C11
              systems programming and Python software engineering.
            </p>
          </div>
          <p className="font-mono text-xs tabular-nums text-[#6D6F71] dark:text-[#A1A1AA]">
            04 Modules · {UNAM_BRAND.academicYear} · FAENS
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {COURSES.map((course, idx) => {
            const isExpanded = expandedCourseId === course.id;
            const matchesActiveSkill =
              activeSkill !== null &&
              course.tools.some((t) => t.toLowerCase().includes(activeSkill.toLowerCase()));

            return (
              <article
                key={course.id}
                className={`flex flex-col justify-between rounded-lg border bg-white p-6 transition-colors dark:bg-[#161619] ${
                  matchesActiveSkill
                    ? 'border-[#E11B22] dark:border-[#FEC017]'
                    : 'border-[#E2E2E5] dark:border-[#27272A]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-4 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                    <span className="font-mono font-medium tabular-nums text-[#B8141A] dark:text-[#FEC017]">
                      0{idx + 1}. {course.code}
                    </span>
                    <span>
                      {course.level} · {course.semester}
                    </span>
                  </div>

                  <h3 className="mt-3 font-display text-xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F4F4F5]">
                    {course.title}
                  </h3>

                  <p className="mt-2.5 text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                    {course.summary}
                  </p>

                  {/* Clean unboxed tool metadata */}
                  <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                    {course.tools.map((tool, toolIdx) => {
                      const isSelected = activeSkill === tool;
                      return (
                        <span key={tool} className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectSkill(isSelected ? null : tool)}
                            className={`transition-colors hover:text-[#B8141A] dark:hover:text-[#FEC017] ${
                              isSelected
                                ? 'font-semibold text-[#B8141A] underline underline-offset-4 dark:text-[#FEC017]'
                                : ''
                            }`}
                          >
                            {tool}
                          </button>
                          {toolIdx < course.tools.length - 1 && <span aria-hidden="true">·</span>}
                        </span>
                      );
                    })}
                  </div>

                  {isExpanded && (
                    <div className="animate-reveal mt-5 space-y-4 border-t border-[#E2E2E5] pt-5 dark:border-[#27272A]">
                      <div>
                        <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                          Key Syllabus Outcomes
                        </p>
                        <ul className="mt-2.5 space-y-2 text-sm text-[#6D6F71] dark:text-[#A1A1AA]">
                          {course.focusAreas.map((area) => (
                            <li key={area} className="flex items-start gap-2.5">
                              <span
                                aria-hidden="true"
                                className="mt-2 h-1.5 w-1.5 shrink-0 bg-[#E11B22] dark:bg-[#FEC017]"
                              />
                              <span>{area}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {course.linkedResource && (
                        <div className="rounded-md bg-[#F6F6F7] p-4 dark:bg-[#1F1F23]">
                          <p className="text-xs font-medium text-[#6D6F71] dark:text-[#A1A1AA]">
                            Student Course Companion
                          </p>
                          <a
                            href={course.linkedResource.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[#B8141A] hover:underline underline-offset-4 dark:text-[#FEC017]"
                          >
                            {course.linkedResource.label}
                            <ArrowUpRight className="h-4 w-4" />
                          </a>
                          <p className="mt-1 text-xs leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                            {course.linkedResource.note}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#E2E2E5] pt-4 dark:border-[#27272A]">
                  <button
                    type="button"
                    onClick={() => setExpandedCourseId(isExpanded ? '' : course.id)}
                    aria-expanded={isExpanded}
                    className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#1D1D1F] transition-colors hover:text-[#B8141A] whitespace-nowrap dark:text-[#F4F4F5] dark:hover:text-[#FEC017]"
                  >
                    {isExpanded ? (
                      <>
                        Hide syllabus details
                        <ChevronUp className="h-4 w-4" />
                      </>
                    ) : (
                      <>
                        View syllabus &amp; lab tools
                        <ChevronDown className="h-4 w-4" />
                      </>
                    )}
                  </button>

                  {course.linkedResource && (
                    <a
                      href={course.linkedResource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#B8141A] hover:underline underline-offset-4 whitespace-nowrap dark:text-[#FEC017]"
                    >
                      Open tool
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
