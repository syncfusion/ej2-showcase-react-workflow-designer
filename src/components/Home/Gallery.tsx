import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { TEMPLATES } from '../../templates';
import { loadDraft, loadWorkflow, loadProjects, removeProject, removeGeneratedWorkflow, listGeneratedIds, isGeneratedId, Project } from '../../services/store';
import { confirmDialog } from '../../services/feedback';
import { TemplateIcon } from './Icons';
import HeroWorkflow from './HeroWorkflow';

interface CardProps { id: string; icon?: string; title: string; description?: string; badge?: string; meta?: string; action: string; onDelete?: () => void; }

const TemplateCard = ({ id, icon, title, description, badge, meta, action, onDelete }: CardProps) => {
  const navigate = useNavigate();
  const open = (): void => navigate('/build/' + id);
  return (
    <article className={'gallery-card' + (isGeneratedId(id) ? ' gallery-card--generated' : '')}>
      {onDelete && <button type="button" className="card-delete e-btn e-flat e-small" title={'Delete ' + title} aria-label={'Delete ' + title} onClick={onDelete}><span className="e-icons e-trash" aria-hidden="true" /></button>}
      <div className="card-top">
        <span className={'card-icon card-icon--' + (icon || id)} aria-hidden="true"><TemplateIcon id={icon || id} /></span>
        {badge && <span className={'card-badge' + (badge === 'AI-powered' ? ' card-badge--ai' : '')}>{badge}</span>}
      </div>
      <h3 className="card-title">{title}</h3>
      {description && <p className="card-text">{description}</p>}
      {meta && <p className="card-meta">{meta}</p>}
      <div className="card-actions"><ButtonComponent isPrimary content={action} aria-label={action + ': ' + title} onClick={open} /></div>
    </article>
  );
};

/** The home page: the ready-made templates, and the user's own workflows. */
const Gallery = () => {
  const navigate = useNavigate();
  const [, refresh] = useState(0);
  const [query, setQuery] = useState('');
  const remove = async (p: Project): Promise<void> => {
    if (await confirmDialog('Delete workflow', 'Delete “' + p.name + '”? This cannot be undone.', 'Delete')) {
      removeProject(p.id);
      refresh((n: number) => n + 1);
    }
  };
  const removeGenerated = async (id: string, name: string): Promise<void> => {
    if (await confirmDialog('Delete workflow', 'Delete “' + name + '”? This cannot be undone.', 'Delete')) {
      removeGeneratedWorkflow(id);
      refresh((n: number) => n + 1);
    }
  };
  const generatedName = (id: string): string => {
    const draft = loadDraft(id);
    const json = draft ? draft.json : loadWorkflow(id);
    try {
      const name = JSON.parse(json || '{}').name;
      return typeof name === 'string' && name.trim() ? name.trim() : 'Generated workflow';
    } catch (e) {
      return 'Generated workflow';
    }
  };
  const generatedIds: string[] = listGeneratedIds().filter((id: string) => !!(loadDraft(id) || loadWorkflow(id)));
  const projects: Project[] = loadProjects().filter((p: Project) => !!loadWorkflow(p.id));
  const q = query.trim().toLowerCase();
  const shown = TEMPLATES.filter((t) => !q || (t.title + ' ' + t.fix + ' ' + t.tags.join(' ')).toLowerCase().indexOf(q) >= 0);
  return (
    <div className="home-page">
      <HeroWorkflow />
      <div className="home">
      <section className="gallery" aria-labelledby="gallery-title">
        <div className="gallery-head">
          <h2 id="gallery-title">Templates</h2>
          <p className="gallery-sub">Start with a prebuilt workflow and adapt it to your process.</p>
        </div>
        <div className="gallery-search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search templates..." aria-label="Search templates" />
        </div>
        <div className="gallery-grid">
          {shown.map((t) => <TemplateCard key={t.id} id={t.id} title={t.title} description={t.fix} badge={t.tags.indexOf('AI') >= 0 ? 'AI-powered' : t.team} action="Open template" />)}
          {shown.length === 0 && <p className="gallery-empty" role="status">No templates match “{query}”.</p>}
        </div>
      </section>
      <section className="gallery" aria-labelledby="own-title">
        <div className="gallery-head">
          <h2 id="own-title">Your workflows</h2>
          <p className="gallery-sub">Create a new workflow or continue working on a saved one.</p>
        </div>
        <div className="gallery-grid">
          <article className="gallery-card gallery-card--blank">
            <div className="card-top"><span className="card-icon card-icon--blank" aria-hidden="true"><TemplateIcon id="blank" /></span></div>
            <h3 className="card-title">Create from scratch</h3>
            <p className="card-text">Build a workflow on an empty canvas.</p>
            <div className="card-actions"><ButtonComponent isPrimary content="Create" iconCss="e-icons e-plus" aria-label="Create workflow from scratch" onClick={() => navigate('/build/scratch')} /></div>
          </article>
          {projects.map((p: Project) => <TemplateCard key={p.id} id={p.id} icon="project" title={p.name} meta="Edited recently" action="Open" onDelete={() => { remove(p); }} />)}
          {generatedIds.map((id: string) => {
            const name = generatedName(id);
            return <TemplateCard key={id} id={id} icon="generated" title={name} meta="Edited recently" action="Open" onDelete={() => { removeGenerated(id, name); }} />;
          })}
        </div>
      </section>
      </div>
    </div>
  );
};

export default Gallery;
