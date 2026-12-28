import { useEffect, useState } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { TabComponent, TabItemDirective, TabItemsDirective } from '@syncfusion/ej2-react-navigations';
import AppDialog from '../../components/Dialog/AppDialog';
import TextField from '../../components/Dialog/TextField';
import { backendJson } from '../../services/backend';
import { notify } from '../../services/feedback';
import { expectWebhook, camelCaseKeys } from '../../hooks/useTemplateWebhook';

interface Engineer { id: string; productTeam: string; engineerName: string; email: string; skillLevel?: string; expertise?: string; isAvailable: boolean; }

const TEAMS: string[] = ['UX', 'Diagram', 'Workflow Designer', 'Core'];
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Create Ticket: name, email, product team and query only. The workflow picks the engineer. */
export const CreateTicketDialog = ({ onClose }: { onClose: () => void }) => {
  const [name, setName] = useState('John Doe');
  const [email, setEmail] = useState('john.doe@northwind.test');
  const [team, setTeam] = useState('Diagram');
  const [query, setQuery] = useState('Diagram nodes are not updated correctly after changing the data source dynamically.');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = (): void => {
    const request = { customerName: name.trim(), email: email.trim(), query: query.trim(), productTeam: team };
    if (!request.customerName || !EMAIL.test(request.email) || !request.query) { setError('Enter a name, a valid email address and the query.'); return; }
    setBusy(true);
    backendJson<{ ticket: { [key: string]: unknown } }>('/api/tickets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request) })
      .then((result) => { const ticket = camelCaseKeys(result.ticket); expectWebhook(ticket); notify('info', 'Ticket submitted', String(ticket.ticketId) + ' was sent to the workflow for assignment.'); onClose(); })
      .catch((e: Error) => { setError(e.message); notify('error', 'Ticket not submitted', e.message); setBusy(false); });
  };

  return (
    <AppDialog
      title="Create a support ticket"
      onClose={onClose}
      footer={<>
        <ButtonComponent content="Cancel" onClick={onClose} />
        <ButtonComponent content="Create ticket" isPrimary={true} disabled={busy} onClick={submit} />
      </>}
    >
      <div className="sc-form">
        <TextField label="Name" value={name} onChange={setName} />
        <TextField label="Email" value={email} onChange={setEmail} type="email" />
        <div className="sc-field">
          <DropDownListComponent
            dataSource={TEAMS} value={team} placeholder="Product team" floatLabelType="Always" popupHeight="220px"
            change={(e: { value: string }) => setTeam(String(e.value))}
          />
        </div>
        <TextField label="Query" value={query} onChange={setQuery} multiline={true} />
        {error && <p className="sc-error" role="alert">{error}</p>}
      </div>
    </AppDialog>
  );
};

/** View Engineers: read-only, one Syncfusion Tab per product team. */
export const ViewEngineersDialog = ({ onClose }: { onClose: () => void }) => {
  const [lists, setLists] = useState<Engineer[][] | null>(null);
  useEffect(() => {
    let active = true;
    Promise.all(TEAMS.map((t: string) => backendJson<Engineer[]>('/api/engineers?team=' + encodeURIComponent(t))))
      .then((result: Engineer[][]) => { if (active) { setLists(result.map((l: Engineer[] | null) => Array.isArray(l) ? l : [])); } })
      .catch((e: Error) => { notify('error', 'Backend unavailable', e.message); if (active) { onClose(); } });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!lists) {
    return null;
  }
  return (
    <AppDialog title="Engineers by team" width="640px" onClose={onClose} footer={<ButtonComponent content="Close" isPrimary={true} onClick={onClose} />}>
      <div className="sc-form">
        <p className="sc-note">Availability as the workflow sees it. Assigned engineers are not offered new tickets.</p>
        <div className="team-tabs">
          <TabComponent selectedItem={1}>
            <TabItemsDirective>
              {TEAMS.map((t: string, i: number) => {
                const list = lists[i];
                const free = list.filter((e: Engineer) => e.isAvailable).length;
                return (
                  <TabItemDirective
                    key={t}
                    header={{ text: `${t} (${free}/${list.length})` }}
                    content={() => (
                      <div className="eng-list">
                        {!list.length && <p className="sc-note">No engineers in this team.</p>}
                        {list.map((e: Engineer) => (
                          <div className={'eng-row' + (e.isAvailable ? '' : ' is-busy')} key={e.id}>
                            <span className="sc-avatar" aria-hidden="true">{(e.engineerName || '').split(' ').filter((part: string) => !!part).map((part: string) => part.charAt(0)).join('').slice(0, 2)}</span>
                            <span className="eng-text"><b>{e.engineerName}</b><small>{[e.skillLevel, e.expertise].filter((v: string | undefined) => !!v).join(' · ')}</small></span>
                            <span className={'chip ' + (e.isAvailable ? 'chip-ok' : 'chip-err')}>{e.isAvailable ? 'Available' : 'Assigned'}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  />
                );
              })}
            </TabItemsDirective>
          </TabComponent>
        </div>
      </div>
    </AppDialog>
  );
};
