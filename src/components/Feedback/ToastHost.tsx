import { useEffect, useRef } from 'react';
import { ToastComponent } from '@syncfusion/ej2-react-notifications';
import { escapeHtml, registerToast, ToastKind } from '../../services/feedback';

const TOAST_CLASS: { [kind: string]: string } = { success: 'e-toast-success', error: 'e-toast-danger', info: 'e-toast-info', warning: 'e-toast-warning' };

/** The single Syncfusion Toast of the app (bottom right). Everything else shows messages through `notify`. */
const ToastHost = () => {
  const toast = useRef<ToastComponent>(null);

  useEffect(() => {
    registerToast((kind: ToastKind, title: string, content: string) => {
      toast.current?.show({ title: escapeHtml(title), content: escapeHtml(content), cssClass: TOAST_CLASS[kind] });
    });
    return () => registerToast(null);
  }, []);

  return (
    <div className="toast-host">
    <ToastComponent
      ref={toast}
      position={{ X: 'Right', Y: 'Bottom' }}
      timeOut={5000}
      extendedTimeout={2000}
      showCloseButton={true}
      newestOnTop={true}
      width={380}
      target={document.body}
    />
    </div>
  );
};

export default ToastHost;
