import { ReactNode, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { WorkflowDefinition } from '@syncfusion/ej2-workflow-designer';
import { AccordionComponent, AccordionItemDirective, AccordionItemsDirective } from '@syncfusion/ej2-react-navigations';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { findTemplate } from '../../templates';
import { askAi } from '../../services/recorder';
import { diagnose } from '../../services/diagnose';
import { loadRuns, loadWorkflow, saveWorkflow, clearDraft, isGeneratedId, RunRecord, RunStep } from '../../services/store';
import { notify } from '../../services/feedback';

const TYPE_LABELS: { [type: string]: string } = {
  ApiRequest: 'API request', AI: 'AI', Notify: 'Notify', Custom: 'Custom', Condition: 'Condition', Switch: 'Switch', Loop: 'Loop', Delay: 'Delay',
  SetVariable: 'Set variable', Filter: 'Filter', Sort: 'Sort', Formatter: 'Formatter', Approve: 'Approval', End: 'End',
  WebhookTrigger: 'Webhook trigger', ManualTrigger: 'Manual trigger', ScheduledTrigger: 'Scheduled trigger', FormInputTrigger: 'Form trigger'
};

const formatTime = (iso?: string): string => (iso ? new Date(iso).toLocaleString() : '—');
const formatDuration = (ms?: number): string => (ms === undefined || ms === null ? '—' : ms < 1000 ? ms + ' ms' : (ms / 1000).toFixed(1) + ' s');

const StatusChip = ({ status }: { status: string }) => {
  const tone = status === 'Completed' ? 'ok' : status === 'Failed' ? 'err' : status === 'Running' ? 'info' : 'muted';
  return <span className={'status-chip status-' + tone}><span className="status-dot" aria-hidden="true" />{status}</span>;
};

const Section = ({ title, error, children }: { title: string; error?: boolean; children: ReactNode }) => (
  <section className={'detail-section' + (error ? ' is-error' : '')}><h4>{title}</h4>{children}</section>
);

const Facts = ({ pairs }: { pairs: [string, ReactNode][] }) => (
  <dl className="facts">{pairs.map(([label, value]) => <div style={{ display: 'contents' }} key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
);

const Json = ({ text }: { text: string }) => <pre className="json">{text || 'No output'}</pre>;

const ErrorDetails = ({ run, aiNote }: { run: RunRecord; aiNote: string | null }) => {
  const navigate = useNavigate();
  const [applied, setApplied] = useState(false);
  const error = run.error as { code: string; message: string; stepId?: string };
  const failedStep = (run.steps || []).filter((s: RunStep) => s.id === error.stepId)[0];
  const template = findTemplate(run.workflowId);
  const real = template && !isGeneratedId(template.id) && template.id.indexOf('scratch-') !== 0 ? template : null;
  const saved = real ? loadWorkflow(real.id) : null;
  const definition: WorkflowDefinition | null = real ? (saved ? JSON.parse(saved) as WorkflowDefinition : real.workflow()) : null;
  const diagnosis = real && definition ? diagnose(run, definition) : null;
  const fix = diagnosis && diagnosis.fix;
  return (
    <Section title="Error details" error={true}>
      <Facts pairs={[['Code', error.code || '—'], ['Step', failedStep ? failedStep.name : (error.stepId || '—')], ['Message', error.message]]} />
      {real && definition && fix && (
        <div className="suggest">
          <strong>Suggested fix</strong>
          <ul>{fix.description.map((line: string) => <li key={line}>{line}</li>)}</ul>
          <div className="row-actions">
            <ButtonComponent
              content="Apply fix" isPrimary={true} disabled={applied}
              onClick={() => {
                saveWorkflow(real.id, JSON.stringify(fix.apply(definition)));
                clearDraft(real.id);
                setApplied(true);
                notify('success', 'Fix saved', 'The fix is saved to this workflow. Open it and run again.');
              }}
            />
            <ButtonComponent content="Open the workflow" onClick={() => navigate('/build/' + real.id)} />
          </div>
        </div>
      )}
      {aiNote && <p className="ai-note">{aiNote}</p>}
    </Section>
  );
};

const RunDetails = ({ run, aiNote }: { run: RunRecord; aiNote: string | null }) => (
  <div className="run-detail">
    <Section title="Execution summary">
      <Facts pairs={[
        ['Run', run.id], ['Workflow', run.workflowName], ['Status', <StatusChip status={run.status} />],
        ['Started', formatTime(run.startedAt)], ['Completed', formatTime(run.finishedAt)], ['Duration', formatDuration(run.durationMs)],
        ['Steps run', String((run.steps || []).length)]
      ]} />
    </Section>
    <Section title="Trigger">
      {run.trigger
        ? <><Facts pairs={[['Step', run.trigger.name], ['Type', TYPE_LABELS[run.trigger.stepType] || run.trigger.stepType]]} /><Json text={run.trigger.input} /></>
        : <p className="muted">No trigger information was recorded.</p>}
    </Section>
    <Section title="Step results">
      <div className="table-wrap">
        <table className="step-table">
          <thead><tr><th scope="col">Step</th><th scope="col">Type</th><th scope="col">Result</th><th scope="col">Time</th><th scope="col">Output</th></tr></thead>
          <tbody>
            {(run.steps || []).map((s: RunStep, i: number) => (
              <tr key={s.id + i}>
                <td><strong>{s.name}</strong></td>
                <td>{TYPE_LABELS[s.stepType] || s.stepType}</td>
                <td><StatusChip status={s.status === 'completed' ? 'Completed' : 'Failed'} /></td>
                <td>{formatDuration(s.ms)}</td>
                <td><Json text={s.error || s.output} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
    {run.error && <ErrorDetails run={run} aiNote={aiNote} />}
  </div>
);

/** One row: the same five fixed columns as the heading, so every row lines up whatever its status text. */
const RunHeader = ({ run }: { run: RunRecord }) => (
  <div className="run-row">
    <span className="run-id">{run.id}</span>
    <span className="run-wf" title={run.workflowName}>{run.workflowName}</span>
    <span className="run-when">{formatTime(run.startedAt)}</span>
    <span className="run-duration">{formatDuration(run.durationMs)}</span>
    <span className="run-status"><StatusChip status={run.status} /></span>
  </div>
);

/** Monitor: every recorded run, one open at a time. */
const Monitor = () => {
  const navigate = useNavigate();
  const { runId } = useParams();
  const [runs] = useState<RunRecord[]>(() => loadRuns());
  const [aiNote, setAiNote] = useState<string | null>(null);

  useEffect(() => {
    const failed = runs.filter((r: RunRecord) => r.error)[0];
    if (!failed) { return undefined; }
    let active = true;
    askAi('You explain automation failures to non-technical people in 2 short sentences.', 'Explain this failure: ' + JSON.stringify(failed.error))
      .then((text: string | null) => { if (active) { setAiNote(text); } });
    return () => { active = false; };
  }, [runs]);

  if (!runs.length) {
    return (
      <div className="section">
        <h1 className="page-title">Monitor</h1>
        <div className="empty-state">
          <h2>No runs yet</h2>
          <p>Open a workflow from the gallery and run it to see its executions here.</p>
          <ButtonComponent content="Template gallery" isPrimary={true} onClick={() => navigate('/')} />
        </div>
      </div>
    );
  }
  const stat = (label: string, value: number, tone: string) => <div className="stat"><span>{label}</span><b className={tone}>{value}</b></div>;
  const firstFailed = runs.filter((r: RunRecord) => r.error)[0];
  return (
    <div className="section">
      <h1 className="page-title">Monitor</h1>
      <div className="stats">
        {stat('Runs', runs.length, '')}
        {stat('Completed', runs.filter((r: RunRecord) => r.status === 'Completed').length, 'tone-ok')}
        {stat('Failed or stopped', runs.filter((r: RunRecord) => r.status !== 'Completed').length, 'tone-err')}
      </div>
      <div className="runs">
        <div className="run-head" aria-hidden="true"><span>Run</span><span>Workflow</span><span>Started</span><span>Duration</span><span>Status</span></div>
        <div className="runs-accordion">
          {/* One execution is open at a time; its result is the child content of its own row. */}
          <AccordionComponent expandMode="Single">
            <AccordionItemsDirective>
              {runs.map((run: RunRecord) => (
                <AccordionItemDirective
                  key={run.id}
                  expanded={run.id === runId}
                  header={() => <RunHeader run={run} />}
                  content={() => <RunDetails run={run} aiNote={firstFailed && firstFailed.id === run.id ? aiNote : null} />}
                />
              ))}
            </AccordionItemsDirective>
          </AccordionComponent>
        </div>
      </div>
    </div>
  );
};

export default Monitor;
