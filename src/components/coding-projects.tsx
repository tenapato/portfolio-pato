import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Github, ExternalLink, Folder, Lock, X } from 'lucide-react';
import { Locale, portfolioCopy } from '@/data/portfolio-copy';
import { Category, Project, ProjectPreview, projects } from '@/data/projects';
import { mountAsciiReveal } from '@/lib/ascii-reveal';
import { TYPE_MS, TypedCommand } from './terminal-prompt';

const categories: Category[] = ['All', 'Apps & platforms', 'Developer tools', 'Experiments'];
const LEAVE_MS = 320;

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
const inCategory = (category: Category) => projects.filter((project) => category === 'All' || project.category === category);

type PreviewSelection = { image: string; title: string; alt: string };
type ArtworkProps = { project: Project; locale: Locale; onOpen: (selection: PreviewSelection) => void };

function ProjectPreviewImage({ preview, project, locale, onOpen }: ArtworkProps & { preview: ProjectPreview }) {
  const [imageFailed, setImageFailed] = useState(false);
  const copy = portfolioCopy[locale].projects;
  const alt = preview.alt?.[locale] ?? copy.imageAlt(project.title);
  const title = preview.label ? `${project.title} · ${copy.previews[preview.label]}` : project.title;
  const className = `project-artwork artwork-${project.id} project-artwork--${preview.layout ?? 'screen'}`;

  if (imageFailed) {
    return preview.label ? <div className={className}><ProjectIcon /></div> : <ProjectIcon />;
  }

  return (
    <button
      type="button"
      className={className}
      aria-label={copy.enlargeImage(title)}
      aria-haspopup="dialog"
      onClick={(event) => {
        event.currentTarget.focus({ preventScroll: true });
        onOpen({ image: preview.image, title, alt });
      }}
    >
      <img src={preview.image} alt={alt} loading="lazy" width="600" height="338" decoding="async" onError={() => setImageFailed(true)} />
    </button>
  );
}

function ProjectIcon() {
  return <div className="project-tool-icon" aria-hidden="true"><Folder size={28} strokeWidth={1.4} /></div>;
}

function ProjectArtwork({ project, locale, onOpen }: ArtworkProps) {
  const { previews } = project;
  if (!previews) return <ProjectIcon />;
  if (previews.length === 1) {
    return <ProjectPreviewImage preview={previews[0]} project={project} locale={locale} onOpen={onOpen} />;
  }

  const labels = portfolioCopy[locale].projects.previews;
  return (
    <div className="project-previews">
      {previews.map((preview) => (
        <figure className={`project-preview project-preview--${preview.layout}`} key={preview.image}>
          <ProjectPreviewImage preview={preview} project={project} locale={locale} onOpen={onOpen} />
          <figcaption>{labels[preview.label]}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export default function CodingProjectsComponent({ locale }: { locale: Locale }) {
  // `selected` follows the button right away; `category` changes once the filter command has run.
  const [selected, setSelected] = useState<Category>('All');
  const [category, setCategory] = useState<Category>('All');
  const [leaving, setLeaving] = useState<string[]>([]);
  const [selection, setSelection] = useState<PreviewSelection | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const filterRun = useRef(0);

  useEffect(() => {
    if (grid.current) return mountAsciiReveal(grid.current);
  }, []);

  async function filter(next: Category) {
    if (next === selected) return;
    const run = ++filterRun.current;
    setSelected(next);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCategory(next);
      return;
    }
    // Let the command finish typing, tear out cards that no longer match, then filter.
    await wait(command(next).length * TYPE_MS + 120);
    if (run !== filterRun.current) return;
    const kept = new Set(inCategory(next).map((project) => project.id));
    setLeaving(visibleProjects.filter((project) => !kept.has(project.id)).map((project) => project.id));
    await wait(LEAVE_MS);
    if (run !== filterRun.current) return;
    setCategory(next);
    setLeaving([]);
  }

  function openPreview(preview: PreviewSelection) {
    setSelection(preview);
    dialog.current?.showModal();
  }
  const visibleProjects = inCategory(category);
  const { projects: copy, technologies } = portfolioCopy[locale];
  const command = (item: Category) => item === 'All' ? 'ls' : `ls | grep -i "${copy.categories[item].toLowerCase()}"`;
  return (
    <div className="project-browser">
      <div className="project-filters" role="group" aria-label={copy.filters}>
        {categories.map((item) => <button type="button" key={item} aria-pressed={selected === item} onClick={() => filter(item)}>{copy.categories[item]}<span>{item === 'All' ? projects.length : projects.filter((project) => project.category === item).length}</span></button>)}
      </div>
      <TypedCommand command={command(selected)} result={copy.matches(inCategory(selected).length)} />
      <p className="sr-only" role="status">{copy.count(visibleProjects.length, category === 'All' ? undefined : copy.categories[category])}</p>
      <div className="project-grid" ref={grid}>
        {visibleProjects.map((project) => (
          <article className={`project-card${project.previews ? '' : ' project-card-compact'}${leaving.includes(project.id) ? ' is-leaving' : ''}`} key={project.id} data-subtle-glitch>
            <ProjectArtwork project={project} locale={locale} onOpen={openPreview} />
            <div className="project-body">
              <p className="project-category">{copy.categories[project.category]}</p>
              <h3><span className="syntax">&lt;</span> {project.title} <span className="syntax">/&gt;</span></h3>
              <p className="project-description">{project.description[locale]}</p>
              <ul className="project-tags" aria-label={technologies(project.title)}>
                {project.tags.map((tag) => typeof tag === 'string' ? <li key={tag}>{tag}</li> : <li key={tag.en}>{tag[locale]}</li>)}
              </ul>
              <div className="project-links">
                {project.sourceVisibility === 'private' && <span className="project-private"><Lock size={14} aria-hidden="true" /> {copy.privateSource}</span>}
                {project.githubUrl && <a href={project.githubUrl} target="_blank" rel="noopener noreferrer" aria-label={copy.sourceLabel(project.title)}><Github size={16} aria-hidden="true" /> {copy.source} <ArrowUpRight size={13} aria-hidden="true" /></a>}
                {project.externalLinks?.map((link) => {
                  const label = copy.links[link.label];
                  return <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer" aria-label={`${project.title}: ${label}`}><ExternalLink size={16} aria-hidden="true" /> {label} <ArrowUpRight size={13} aria-hidden="true" /></a>;
                })}
              </div>
            </div>
          </article>
        ))}
      </div>
      <dialog
        ref={dialog}
        className="project-lightbox"
        aria-labelledby="project-lightbox-title"
        onClose={() => setSelection(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="project-lightbox-header">
          <span id="project-lightbox-title">{selection?.title}</span>
          <button type="button" aria-label={copy.closeImage} onClick={() => dialog.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {selection && <img src={selection.image} alt={selection.alt} />}
      </dialog>
    </div>
  );
}
