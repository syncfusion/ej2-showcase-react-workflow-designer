import { StepCardProps } from '../step-card';
import { NODE_ICON_PATHS, NODE_VISUALS, NodeVisual } from './step-data';

const Icon = ({ name }: { name: string }) => (
  <svg className="inv-node-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d={NODE_ICON_PATHS[name] || NODE_ICON_PATHS.database} fill="currentColor" />
  </svg>
);

const ExecutionMark = ({ state }: { state: string }) => {
  if (state === 'running') {
    return <span className="inv-run-orbit" aria-label="Running"><i /></span>;
  }
  if (state === 'completed' || state === 'failed') {
    return (
      <span className={`inv-result inv-result--${state === 'completed' ? 'success' : 'failed'}`} aria-label={state === 'completed' ? 'Completed' : 'Failed'}>
        <Icon name={state === 'completed' ? 'check' : 'cross'} />
      </span>
    );
  }
  return null;
};

/** The Inventory template's step card. */
const InventoryStepCard = ({ step, state, selected }: StepCardProps) => {
  const id = String(step.id);
  const visual: NodeVisual = NODE_VISUALS[id] ||
    { eyebrow: String(step.stepType), accent: '#64748b', soft: '#f1f5f9', shape: 'round', icon: 'database', shortName: step.label || id };
  const style = { '--node-accent': visual.accent, '--node-soft': visual.soft } as React.CSSProperties;
  return (
    <div
      className={`inv-node inv-node--${visual.shape} inv-node--${state}${selected ? ' inv-node--selected' : ''}`}
      style={style}
      aria-current={selected ? 'true' : 'false'}
      aria-label={`${visual.shortName}, ${visual.eyebrow}, ${state}`}
    >
      <div className="inv-node-shape">
        <span className="inv-node-icon"><Icon name={visual.icon} /></span>
        <ExecutionMark state={state} />
      </div>
      <div className="inv-node-copy">
        <div className="inv-node-type">{visual.eyebrow}</div>
        <div className="inv-node-name">{visual.shortName}</div>
      </div>
    </div>
  );
};

export default InventoryStepCard;
