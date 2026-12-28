import { useEffect, useState } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import AppDialog from '../Dialog/AppDialog';
import { ConfirmRequest, registerConfirm } from '../../services/feedback';

/** The confirmation dialog behind `confirmDialog(...)`. */
const ConfirmHost = () => {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);

  useEffect(() => {
    registerConfirm((next: ConfirmRequest) => setRequest(next));
    return () => registerConfirm(null);
  }, []);

  if (!request) {
    return null;
  }
  const answer = (value: boolean): void => {
    request.resolve(value);
    setRequest(null);
  };
  return (
    <AppDialog
      title={request.title}
      width="440px"
      onClose={() => answer(false)}
      footer={
        <>
          <ButtonComponent content="Cancel" onClick={() => answer(false)} />
          <ButtonComponent content={request.confirmLabel} isPrimary={true} onClick={() => answer(true)} />
        </>
      }
    >
      <p className="sc-note">{request.message}</p>
    </AppDialog>
  );
};

export default ConfirmHost;
