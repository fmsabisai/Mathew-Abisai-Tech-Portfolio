import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Github,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  ALL_GITHUB_REPOS_INDEX,
  PORTFOLIO_PROJECTS,
  PROFILE,
  PROJECT_CATEGORIES,
  type ProjectCategory,
} from '../data/portfolio';
import { ResilientImage } from './ResilientImage';

interface LiveRepoSummary {
  name: string;
  desc: string;
  lang: string;
  year: string;
  url: string;
  live?: string;
}

interface CaseStudiesSectionProps {
  activeCategory: ProjectCategory;
  onCategoryChange: (cat: ProjectCategory) => void;
  activeSkill: string | null;
  onSelectSkill: (skill: string | null) => void;
  expandedProjectId: string | null;
  onToggleExpand: (id: string | null) => void;
}

export function CaseStudiesSection({
  activeCategory,
  onCategoryChange,
  activeSkill,
  onSelectSkill,
  expandedProjectId,
  onToggleExpand,
}: CaseStudiesSectionProps) {
  const [showFullIndex, setShowFullIndex] = useState(false);
  const [repoIndex, setRepoIndex] = useState<LiveRepoSummary[]>(ALL_GITHUB_REPOS_INDEX);
  const [isSyncingGitHub, setIsSyncingGitHub] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const filteredProjects = useMemo(() => {
    return PORTFOLIO_PROJECTS.filter((project) => {
      const matchesCat = activeCategory === 'All' || project.category === activeCategory;
      const matchesSkill =
        !activeSkill ||
        project.tags.some((t) => t.toLowerCase().includes(activeSkill.toLowerCase())) ||
        project.language.toLowerCase().includes(activeSkill.toLowerCase());
      return matchesCat && matchesSkill;
    });
  }, [activeCategory, activeSkill]);

  const handleSyncGitHub = async () => {
    setIsSyncingGitHub(true);
    setSyncMessage(null);
    try {
      const res = await fetch(
        `https://api.github.com/users/${PROFILE.githubHandle}/repos?per_page=100&sort=updated`,
        { headers: { Accept: 'application/vnd.github+json' } }
      );
      if (!res.ok) {
        throw new Error(`GitHub returned ${res.status}`);
      }
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const mapped: LiveRepoSummary[] = data.map((r: Record<string, unknown>) => ({
          name: String(r.name ?? ''),
          desc: String(r.description ?? 'Public GitHub repository'),
          lang: String(r.language ?? 'Web'),
          year: r.pushed_at ? String(r.pushed_at).slice(0, 4) : '2026',
          url: String(r.html_url ?? PROFILE.links.github),
          live: typeof r.homepage === 'string' && r.homepage.trim() ? r.homepage : undefined,
        }));
        setRepoIndex(mapped);
        setSyncMessage(`Synced ${mapped.length} live repositories from github.com/${PROFILE.githubHandle}.`);
      }
    } catch {
      setSyncMessage('Showing cached GitHub catalog (live API rate-limited or offline).');
    } finally {
      setIsSyncingGitHub(false);
    }
  };

  return (
    <section
      id="projects"
      className="scroll-mt-20 border-b border-[#E2E2E5] py-16 md:py-24 dark:border-[#27272A]"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#B8141A] dark:text-[#FEC017]">
              Open-Source Engineering · github.com/{PROFILE.githubHandle}
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#1D1D1F] sm:text-3xl dark:text-[#F4F4F5]">
              Selected Academic Tooling &amp; Namibian Software
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
              From browser-native WebAssembly compilers and UNAM LaTeX publishing to Raspberry Pi
              national road-condition mapping and retail tills built for Namibian shops.
            </p>
          </div>

          {/* Interactive Category Filter Controls */}
          <div
            role="tablist"
            aria-label="Filter projects by category"
            className="flex flex-wrap items-center gap-1 rounded-md bg-[#F6F6F7] p-1 dark:bg-[#161619]"
          >
            {PROJECT_CATEGORIES.map((category) => {
              const isActive = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onCategoryChange(category)}
                  className={`min-h-[36px] rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#E11B22] text-white'
                      : 'text-[#6D6F71] hover:text-[#1D1D1F] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Skill Filter Notice */}
        {activeSkill && (
          <div className="mt-6 flex items-center justify-between gap-4 border-y border-[#E2E2E5] py-3 text-xs dark:border-[#27272A]">
            <p className="text-[#6D6F71] dark:text-[#A1A1AA]">
              Filtering projects matching{' '}
              <strong className="font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                {activeSkill}
              </strong>{' '}
              ({filteredProjects.length} shown)
            </p>
            <button
              type="button"
              onClick={() => onSelectSkill(null)}
              className="inline-flex items-center gap-1 font-medium text-[#B8141A] hover:underline dark:text-[#FEC017]"
            >
              <X className="h-3.5 w-3.5" />
              Clear filter
            </button>
          </div>
        )}

        {/* Empty filter state */}
        {filteredProjects.length === 0 ? (
          <div className="mt-10 rounded-lg border border-[#E2E2E5] bg-[#F6F6F7] px-6 py-12 text-center dark:border-[#27272A] dark:bg-[#161619]">
            <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F4F4F5]">
              No projects match this combination of category and skill filter.
            </p>
            <button
              type="button"
              onClick={() => {
                onCategoryChange('All');
                onSelectSkill(null);
              }}
              className="mt-4 inline-flex h-9 items-center rounded-md bg-[#E11B22] px-4 text-xs font-medium text-white hover:bg-[#B8141A]"
            >
              Reset project filters
            </button>
          </div>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {filteredProjects.map((project) => {
              const isExpanded = expandedProjectId === project.id;

              return (
                <article
                  key={project.id}
                  className="flex flex-col overflow-hidden rounded-lg border border-[#E2E2E5] bg-white transition-colors hover:border-[#6D6F71]/50 dark:border-[#27272A] dark:bg-[#161619] dark:hover:border-[#6D6F71]"
                >
                  {/* Visual header: Editorial photograph for primary 4, clean typographic academic press header for secondary items */}
                  {project.image ? (
                    <div className="aspect-[16/10] overflow-hidden border-b border-[#E2E2E5] bg-[#F6F6F7] dark:border-[#27272A] dark:bg-[#1F1F23]">
                      <ResilientImage
                        src={project.image}
                        alt={project.imageAlt ?? project.title}
                        fallbackTitle={project.title}
                        fallbackSubtitle={project.repoName}
                        className="h-full w-full object-cover transition-transform duration-200 hover:scale-[1.02]"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center justify-between border-b border-[#E2E2E5] bg-[#F6F6F7] px-6 py-5 dark:border-[#27272A] dark:bg-[#1C1C20]">
                      <div>
                        <p className="font-mono text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                          github.com/{PROFILE.githubHandle}/{project.repoName}
                        </p>
                        <p className="mt-1 font-mono text-xs font-medium text-[#B8141A] dark:text-[#FEC017]">
                          {project.language}
                        </p>
                      </div>
                      <span
                        aria-hidden="true"
                        className="font-display text-2xl font-bold tracking-tight text-[#1D1D1F]/20 dark:text-white/20"
                      >
                        {project.accentGlyph ?? 'UNAM'}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      {/* Clean unboxed metadata row */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                        <span className="font-medium text-[#B8141A] dark:text-[#FEC017]">
                          {project.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{project.year}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{project.language}</span>
                      </div>

                      <h3 className="mt-2.5 font-display text-xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F4F4F5]">
                        {project.title}
                      </h3>

                      <p className="mt-2.5 text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                        {project.summary}
                      </p>

                      {/* Unboxed interactive skill metadata */}
                      <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                        {project.tags.map((tag, idx) => (
                          <span key={tag} className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectSkill(activeSkill === tag ? null : tag)}
                              className={`transition-colors hover:text-[#B8141A] dark:hover:text-[#FEC017] ${
                                activeSkill === tag
                                  ? 'font-semibold text-[#B8141A] underline underline-offset-4 dark:text-[#FEC017]'
                                  : ''
                              }`}
                            >
                              {tag}
                            </button>
                            {idx < project.tags.length - 1 && <span aria-hidden="true">·</span>}
                          </span>
                        ))}
                      </div>

                      {/* Expandable Engineering Case Brief */}
                      {isExpanded && (
                        <div className="animate-reveal mt-5 space-y-3.5 border-t border-[#E2E2E5] pt-5 text-sm dark:border-[#27272A]">
                          <div>
                            <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                              Engineering Problem
                            </p>
                            <p className="mt-1 leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                              {project.challenge}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                              Technical Architecture
                            </p>
                            <p className="mt-1 leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                              {project.architecture}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                              Academic &amp; Local Impact
                            </p>
                            <p className="mt-1 leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                              {project.impact}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E2E5] pt-4 dark:border-[#27272A]">
                      <button
                        type="button"
                        onClick={() => onToggleExpand(isExpanded ? null : project.id)}
                        aria-expanded={isExpanded}
                        className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#1D1D1F] transition-colors hover:text-[#B8141A] whitespace-nowrap dark:text-[#F4F4F5] dark:hover:text-[#FEC017]"
                      >
                        {isExpanded ? (
                          <>
                            Close brief
                            <ChevronUp className="h-4 w-4" />
                          </>
                        ) : (
                          <>
                            Read technical brief
                            <ChevronDown className="h-4 w-4" />
                          </>
                        )}
                      </button>

                      <div className="flex items-center gap-4 text-xs font-medium">
                        <a
                          href={project.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#6D6F71] transition-colors hover:text-[#1D1D1F] whitespace-nowrap dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                        >
                          <Github className="h-3.5 w-3.5" />
                          Source
                        </a>
                        {project.liveUrl && (
                          <a
                            href={project.liveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#B8141A] transition-colors hover:underline underline-offset-4 whitespace-nowrap dark:text-[#FEC017]"
                          >
                            Launch Live
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Complete GitHub Repository Index (All 14 Public Repositories) */}
        <div className="mt-12 rounded-lg border border-[#E2E2E5] bg-[#F6F6F7]/70 p-6 dark:border-[#27272A] dark:bg-[#161619]">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-display text-base font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                Complete Public GitHub Index ({repoIndex.length} Repositories)
              </h3>
              <p className="mt-0.5 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                {syncMessage ??
                  `Full catalog of public repositories under github.com/${PROFILE.githubHandle}.`}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleSyncGitHub}
                disabled={isSyncingGitHub}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E2E2E5] bg-white px-3 text-xs font-medium text-[#1D1D1F] transition-colors hover:border-[#E11B22] hover:text-[#B8141A] disabled:opacity-60 whitespace-nowrap dark:border-[#27272A] dark:bg-[#1D1D20] dark:text-[#F4F4F5] dark:hover:border-[#FEC017]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncingGitHub ? 'animate-spin' : ''}`} />
                Sync GitHub
              </button>
              <button
                type="button"
                onClick={() => setShowFullIndex((prev) => !prev)}
                aria-expanded={showFullIndex}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1D1D1F] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#E11B22] whitespace-nowrap dark:bg-[#27272A] dark:hover:bg-[#E11B22]"
              >
                {showFullIndex ? 'Collapse Index' : 'Browse All 14 Repos'}
                {showFullIndex ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {showFullIndex && (
            <div className="animate-reveal mt-5 overflow-x-auto border-t border-[#E2E2E5] pt-4 dark:border-[#27272A]">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E2E5] text-[#6D6F71] dark:border-[#27272A] dark:text-[#A1A1AA]">
                    <th className="py-2.5 pr-4 font-medium">Repository</th>
                    <th className="py-2.5 pr-4 font-medium">Description</th>
                    <th className="py-2.5 pr-4 font-medium">Primary Tech</th>
                    <th className="py-2.5 pr-4 font-medium">Year</th>
                    <th className="py-2.5 text-right font-medium">Links</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E2E5]/70 dark:divide-[#27272A]">
                  {repoIndex.map((repo) => (
                    <tr key={repo.name} className="hover:bg-white/70 dark:hover:bg-[#1F1F23]/60">
                      <td className="py-3 pr-4 font-mono font-medium text-[#1D1D1F] whitespace-nowrap dark:text-[#F4F4F5]">
                        {repo.name}
                      </td>
                      <td className="py-3 pr-4 text-[#6D6F71] dark:text-[#A1A1AA]">{repo.desc}</td>
                      <td className="py-3 pr-4 font-mono text-[#6D6F71] whitespace-nowrap dark:text-[#A1A1AA]">
                        {repo.lang}
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-[#6D6F71] whitespace-nowrap dark:text-[#A1A1AA]">
                        {repo.year}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          {repo.live && (
                            <a
                              href={repo.live}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-[#B8141A] hover:underline dark:text-[#FEC017]"
                            >
                              Demo
                            </a>
                          )}
                          <a
                            href={repo.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-[#1D1D1F] hover:text-[#B8141A] hover:underline dark:text-[#E4E4E7] dark:hover:text-[#FEC017]"
                          >
                            GitHub
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
