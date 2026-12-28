import { StepCardProps } from '../step-card';
import { ICONS, META } from './step-data';

const Svg = ({ name, className }: { name: string; className: string }) => {
  const status = name.indexOf('status-') === 0;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d={ICONS[name] || ICONS.format}
        fill={status ? 'none' : 'currentColor'}
        {...(status ? { stroke: 'currentColor', strokeWidth: '2.6', strokeLinecap: 'round', strokeLinejoin: 'round' } as const : {})}
      />
    </svg>
  );
};

const WebhookLogo = () => (
  <span className="support-webhook-logo">
    <svg viewBox="0 0 32 32" className="support-webhook-svg" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="9" fill="#ff4f12" />
      <path d="M9 8.5h14v15H9v-15Zm4 4v7h6v-7h-6Zm0 7 3 3 3-3h-6Z" fill="#ffffff" />
    </svg>
  </span>
);

const StateBadge = ({ state }: { state: string }) => {
  if (state === 'idle') {
    return null;
  }
  return (
    <span className={`support-state support-state--${state}`}>
      {state === 'running'
        ? <><span className="support-state-spinner" /><span className="support-state-text">Running</span></>
        : <><Svg name={state === 'completed' ? 'status-check' : 'status-cross'} className="support-state-icon" /><span className="support-state-text">{state === 'completed' ? 'Completed' : 'Failed'}</span></>}
    </span>
  );
};

/** The Support ticket template's step card. */
const SupportStepCard = ({ step, state, selected }: StepCardProps) => {
  const meta = META[String(step.id)] || { label: String(step.stepType), tint: '#64748b', icon: 'format', description: 'Workflow operation.' };
  const isTrigger = step.stepType === 'WebhookTrigger';
  return (
    <div
      className={`support-card support-card--${state}${selected ? ' support-card--selected' : ''}${isTrigger ? ' support-card--trigger' : ''}`}
      style={{ '--support-accent': meta.tint } as React.CSSProperties}
      aria-current={selected ? 'true' : 'false'}
      role="group"
      aria-label={`${step.label}, ${meta.label}, ${state}`}
    >
      {isTrigger && (
        <span className="support-trigger-label"><span className="support-trigger-play">▷</span><span>Trigger</span></span>
      )}
      <StateBadge state={state} />
      <div className="support-card-body">
        <span className="support-card-icon">{isTrigger ? <WebhookLogo /> : <Svg name={meta.icon} className="support-card-icon-svg" />}</span>
        <div className="support-card-copy">
          <div className="support-card-name">{step.label}</div>
          <div className="support-card-desc">{meta.description}</div>
        </div>
      </div>
      <span className="support-card-notch" />
    </div>
  );
};

export default SupportStepCard;
