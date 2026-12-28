import { ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { WorkflowStep, WorkflowStepTemplateArgs } from '@syncfusion/ej2-workflow-designer';

export interface StepCardProps {
  step: WorkflowStep;
  /** Lower-case run state: idle, running, completed or failed. */
  state: string;
  selected: boolean;
  /** A number unique to this card, for SVG ids that must not collide between cards. */
  uid: number;
}

let cardCounter: number = 0;

/**
 * The Workflow Designer's `stepTemplate` expects a function that returns an element. The step cards are pure
 * presentation, so each is a React component rendered to static markup for the designer to place on the canvas.
 */
export function stepTemplateFrom(Card: ComponentType<StepCardProps>): (isSelected: (stepId: string) => boolean) => (args: WorkflowStepTemplateArgs) => HTMLElement {
  return (isSelected: (stepId: string) => boolean) => (args: WorkflowStepTemplateArgs): HTMLElement => {
    const host: HTMLElement = document.createElement('div');
    host.innerHTML = renderToStaticMarkup(<Card step={args.step} state={String(args.state || 'Idle').toLowerCase()} selected={isSelected(String(args.step.id))} uid={cardCounter++} />);
    return host.firstElementChild as HTMLElement;
  };
}

/** The status mark shown on completed and failed cards. */
export const STATUS_ICONS: { [key: string]: string } = {
  completed: 'M5 12.5l4.5 4.5L19 7.5',
  failed: 'M6 6l12 12M18 6L6 18',
  running: 'M12 3a9 9 0 1 0 9 9'
};

export const StatusBadge = ({ prefix, state }: { prefix: string; state: string }) => {
  if (!STATUS_ICONS[state]) {
    return null;
  }
  return (
    <span className={`${prefix}-status ${prefix}-status--${state}`} role="img" aria-label={state}>
      <svg viewBox="0 0 24 24" className={`${prefix}-status-svg`} aria-hidden="true" focusable="false">
        <path d={STATUS_ICONS[state]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
};
