import { useCallback, useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { WorkflowDesignerComponent } from '@syncfusion/ej2-react-workflow-designer';
import {
  WorkflowDefinition, WorkflowStep, WorkflowExecutionError, WorkflowSelectionChangedEventArgs,
  WorkflowBeforeStepExecuteEventArgs, WorkflowExecutionCompletedEventArgs
} from '@syncfusion/ej2-workflow-designer';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { SAMPLE_CONFIG, AI_SERVER_URL } from '../../services/sample-config';
import { findTemplate, TEMPLATES } from '../../templates';
import { LiveTemplate, TemplateAction } from '../../templates/types';
import { RunRecorder } from '../../services/recorder';
import {
  loadWorkflow, saveWorkflow, clearSavedWorkflow, loadDraft, saveDraft, clearDraft, getGeneratedOriginal, setGeneratedOriginal, isGeneratedId, newGeneratedId,
  isScratchId, projectNameTaken, saveProject
} from '../../services/store';
import { stripSensitiveFields } from '../../services/secrets';
import { looksUnreachable, unreachableMessage } from '../../services/backend';
import { notify, confirmDialog } from '../../services/feedback';
import { useTemplateWebhook } from '../../hooks/useTemplateWebhook';
import { useAiOverlay } from '../../hooks/useAiOverlay';

const PROMPT_SUGGESTIONS: string[] = [
  'When a support ticket arrives, pick the best available engineer with AI and email the customer',
  'Check an order against live stock, then confirm it or tell the customer what is missing',
  'Triage a GitHub issue with AI, file an incident and notify engineering'
];

interface Session {
  template: LiveTemplate;
  /** The exported workflow when it was opened or last saved; the workflow is "modified" when it differs. */
  baseline: string;
}

/** Workflows saved before the AI server was configured have AI steps without a server URL; fill it in when they open. */
const withAiServer = (json: string): string => {
  try {
    const definition = JSON.parse(json);
    (definition.workflowSteps || []).forEach((step: { stepType?: string; props?: { serverUrl?: string } }) => {
      if (step.stepType === 'AI') {
        step.props = step.props || {};
        if (!String(step.props.serverUrl || '').trim()) { step.props.serverUrl = AI_SERVER_URL; }
      }
    });
    return JSON.stringify(definition);
  } catch (e) {
    return json;
  }
};

const originalOf = (template: LiveTemplate): string =>
  isGeneratedId(template.id) ? getGeneratedOriginal(template.id) : JSON.stringify(template.workflow());

interface StudioProps {
  /** A template id, or null for the home page, where the designer only offers AI Assist. */
  templateId: string | null;
}

/**
 * One Workflow Designer exists at a time. This component is keyed by the view, so changing the view destroys the previous
 * designer (with its AI Assist panel, overlay and listeners) and creates the next one.
 * - Home: a designer with a hidden surface, only so its built-in AI Assist button and panel can be used.
 * - A template: its own designer, with AI Assist disabled.
 * - Create from scratch, or a workflow AI Assist generated: a designer with AI Assist enabled.
 */
const Studio = ({ templateId }: StudioProps) => {
  const navigate = useNavigate();
  const template: LiveTemplate | null = templateId ? findTemplate(templateId) || null : null;
  const designerRef = useRef<WorkflowDesignerComponent>(null);
  const session = useRef<Session | null>(null);
  const selectedStepId = useRef('');
  const [ready, setReady] = useState(false);
  const [openAction, setOpenAction] = useState<TemplateAction | null>(null);
  const ai = template ? !!template.aiAssist : true;

  const designer = useCallback((): WorkflowDesignerComponent | null => designerRef.current, []);
  const connection = useTemplateWebhook(template, designer);
  useAiOverlay(ai, ready, () => (designerRef.current ? designerRef.current.element : null));

  /* ---------------------------------------------------------------- designer properties (stable between renders) */

  const props = useMemo(() => {
    const handlers = (template && template.handlers) || {};
    const refresh = (id: string): void => { if (template && template.stepTemplate && designerRef.current) { designerRef.current.refreshStepTemplate(id); } };
    // Only templates customise the step collection. Home, Create from scratch and generated workflows keep the designer's
    // defaults, so AI Assist sees the full step catalogue (including every trigger) exactly as in the stock sample.
    const stepPaletteSettings = template && TEMPLATES.includes(template)
      ? { customSteps: template.customSteps, visible: true, outputSteps: ['End'] as ('End')[] }
      : (template && template.customSteps.length ? { customSteps: template.customSteps } : undefined);
    return {
      width: '100%',
      height: '100%',
      executionSettings: { stepDelay: template ? template.stepDelay : 350, aiConnectionMode: 'Server' as const },
      propertyPanelSettings: { openOnStepSelection: false },
      ...(stepPaletteSettings ? { stepPaletteSettings } : {}),
      // Only templates with their own step cards set a template. With none set the designer draws its default step card;
      // a template function that returned null would be rendered as the text "null".
      ...(template && template.getStepDefaults ? { getStepDefaults: template.getStepDefaults } : {}),
      ...(template && template.stepTemplate ? { stepTemplate: template.stepTemplate((id: string) => id === selectedStepId.current) } : {}),
      aiAssistSettings: { enabled: ai, server: { url: SAMPLE_CONFIG.aiAssistUrl }, promptSuggestions: PROMPT_SUGGESTIONS },
      selectionChanged: (args: WorkflowSelectionChangedEventArgs): void => {
        const previous = selectedStepId.current;
        const item = args.selectedItem as { stepType?: string; id?: string } | null | undefined;
        selectedStepId.current = item && item.stepType ? String(item.id) : '';
        [previous, selectedStepId.current].filter((id, i, all) => id && all.indexOf(id) === i).forEach(refresh);
      },
      beforeStepExecute: (args: WorkflowBeforeStepExecuteEventArgs): void => {
        if (template && template.guardStep) {
          template.guardStep(args);
          if (args.cancel) { return; }
        }
      },
      executionCompleted: (args: WorkflowExecutionCompletedEventArgs): void => {
        const error = args.result.error;
        const d = designerRef.current;
        if (d && error && error.type === 'Validation') {
          const messages = d.validateWorkflow().messages.filter((m) => m.severity === 'Error').slice(0, 3).map((m) => m.message);
          notify('warning', 'Fix these before running', messages.join(' ') || error.message);
        }
      },
      aiAssistCompleted: (args: { workflow: WorkflowDefinition }): void => onAiGenerated(args.workflow),
      beforeRequestSend: handlers.beforeRequestSend,
      customStepRequested: handlers.customStepRequested,
      notificationRequested: handlers.notificationRequested
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, ai]);

  /** AI Assist built a workflow on the home page: open it in its own designer, with the gallery hidden. */
  function onAiGenerated(workflow: WorkflowDefinition): void {
    if (template) {
      return; // AI Assist changed the workflow that is already open
    }
    const d = designerRef.current;
    let exported = d ? d.saveWorkflow() : '';
    if (!exported || !JSON.parse(exported).workflowSteps.length) {
      exported = JSON.stringify(workflow);
    }
    // Every generation is a new workflow with its own id, so it gets its own card instead of replacing an earlier one.
    const id = newGeneratedId();
    setGeneratedOriginal(id, exported);
    saveDraft(id, { json: exported, baseline: exported });
    navigate('/build/' + id);
  }

  /* ---------------------------------------------------------------- open the workflow once the designer exists */

  const onCreated = useCallback(async (): Promise<void> => {
    const d = designerRef.current;
    if (!d) { return; }
    new RunRecorder(d, {
      workflowId: (): string => (template ? template.id : 'generated'),
      workflowName: (): string => {
        try { return String(JSON.parse(d.saveWorkflow()).name || 'Workflow'); } catch (e) { return 'Workflow'; }
      },
      describeError: (step: WorkflowStep, error: WorkflowExecutionError): string => {
        const message = String(error.message || '');
        return template && template.usesBackend && looksUnreachable(message) ? unreachableMessage() : message;
      },
      onStepFailed: (step: WorkflowStep, message: string): void => notify('error', 'Step failed: ' + (step.label || step.id), message),
      onSaved: (): void => undefined
    });
    if (!template) {
      setReady(true);
      return;
    }
    const draft = loadDraft(template.id);
    const saved = loadWorkflow(template.id);
    if (isGeneratedId(template.id) && !getGeneratedOriginal(template.id)) {
      setGeneratedOriginal(template.id, (draft && draft.baseline) || saved || '');
    }
    let baseline: string | undefined = draft ? draft.baseline : undefined;
    try {
      await d.loadWorkflow(withAiServer(draft ? draft.json : (saved || originalOf(template))));
    } catch (error) {
      clearSavedWorkflow(template.id);
      clearDraft(template.id);
      baseline = undefined;
      notify('warning', 'Opened the original', 'Your saved copy could not be loaded, so the original workflow was opened.');
      await d.loadWorkflow(originalOf(template));
    }
    session.current = { template, baseline: baseline !== undefined ? baseline : d.saveWorkflow() };
    setReady(true);
  }, [template]);

  /** Remembers unsaved edits in memory when the view is left. The designer is destroyed right after. */
  useLayoutEffect(() => () => {
    const left = session.current;
    const d = designerRef.current;
    session.current = null;
    if (!left || !d) { return; }
    try {
      d.stopWorkflow(); // a run never keeps going in the background
      const json = d.saveWorkflow();
      if (isGeneratedId(left.template.id) || json !== left.baseline) {
        saveDraft(left.template.id, { json, baseline: left.baseline });
      } else {
        clearDraft(left.template.id);
      }
    } catch (e) { /* the designer is already gone */ }
  }, []);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent): void => {
      const d = designerRef.current;
      if (session.current && d && d.saveWorkflow() !== session.current.baseline) { e.preventDefault(); }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  /* ---------------------------------------------------------------- action bar */

  const saveChanges = (): void => {
    const s = session.current;
    const d = designerRef.current;
    if (!s || !d) { return; }
    const json = d.saveWorkflow();
    // The built-in name editor's value is part of the export, so a rename is saved with everything else.
    if (isScratchId(s.template.id)) {
      const name = String(JSON.parse(json).name || '').trim() || 'My workflow';
      if (projectNameTaken(name, s.template.id)) {
        notify('error', 'Project name already exists', 'A project named “' + name + '” already exists. Rename this workflow to a unique name and save again.');
        return;
      }
      saveProject(s.template.id, name);
    }
    const clean = stripSensitiveFields(JSON.parse(json), s.template.sensitiveFields);
    saveWorkflow(s.template.id, JSON.stringify(clean));
    clearDraft(s.template.id);
    s.baseline = json;
    const hasSecrets = Object.keys(s.template.sensitiveFields).length > 0;
    notify('success', 'Changes saved', 'Your changes are saved in this browser.' + (hasSecrets ? ' Tokens and API keys are not saved.' : ' API keys are not saved.'));
  };

  const resetWorkflow = async (): Promise<void> => {
    const s = session.current;
    const d = designerRef.current;
    if (!s || !d) { return; }
    const modified = d.saveWorkflow() !== s.baseline || !!loadWorkflow(s.template.id);
    if (modified) {
      const confirmed = await confirmDialog('Reset workflow', 'Reset this workflow to its original version? Your unsaved and saved changes will be discarded.', 'Reset workflow');
      if (!confirmed) { return; }
    }
    d.stopWorkflow();
    clearSavedWorkflow(s.template.id);
    clearDraft(s.template.id);
    selectedStepId.current = '';
    await d.loadWorkflow(originalOf(s.template));
    s.baseline = d.saveWorkflow();
    notify('info', 'Workflow reset', 'The workflow is back to its original version.');
  };

  const ActionDialog = openAction && openAction.Dialog;
  return (
    <section id="studio" className="studio" aria-label="Workflow designer">
      {template && (
        <div id="actionbar" className="actionbar" role="toolbar" aria-label="Workflow actions">
          <ButtonComponent content="Template gallery" iconCss="e-icons e-chevron-left" cssClass="e-flat" title="Back to the template gallery" onClick={() => navigate('/')} />
          <span className="spacer" />
          {ready && template.actions && template.actions.length > 0 && (
            <>
              <div className="action-group" role="group" aria-label="Sample data">
                {template.actions.map((a: TemplateAction) => (
                  <ButtonComponent
                    key={a.label} content={a.label} isPrimary={!!a.primary}
                    disabled={!!a.needsConnection && connection !== 'none' && connection !== 'connected'}
                    title={a.needsConnection && connection !== 'none' && connection !== 'connected' ? 'Waiting for the server connection' : undefined}
                    onClick={() => (a.Dialog ? setOpenAction(a) : a.run && a.run())}
                  />
                ))}
              </div>
              <span className="action-divider" aria-hidden="true" />
            </>
          )}
          <div className="action-group" role="group" aria-label="Workflow">
            <ButtonComponent content="Save Changes" onClick={saveChanges} />
            {!(template.id === 'scratch' || template.id.indexOf('scratch-') === 0) && <ButtonComponent content="Reset Workflow" cssClass="e-flat" onClick={() => { resetWorkflow(); }} />}
          </div>
        </div>
      )}
      <div id="designer">
        <div className="designer-surface">
          <WorkflowDesignerComponent ref={designerRef} created={onCreated} {...props} />
        </div>
      </div>
      {ActionDialog && <ActionDialog onClose={() => setOpenAction(null)} />}
    </section>
  );
};

export default Studio;
