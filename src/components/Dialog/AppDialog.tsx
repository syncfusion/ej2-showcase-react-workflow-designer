import { ReactNode } from 'react';
import { DialogComponent } from '@syncfusion/ej2-react-popups';

interface AppDialogProps {
  title: string;
  width?: string;
  onClose: () => void;
  footer: ReactNode;
  children: ReactNode;
}

/** A modal Syncfusion Dialog with a body and footer. The parent mounts it to open it and unmounts it in `onClose`. */
const AppDialog = ({ title, width = '560px', onClose, footer, children }: AppDialogProps) => (
  <div className="dialog-host">
  <DialogComponent
    header={title}
    isModal={true}
    showCloseIcon={true}
    closeOnEscape={true}
    width={width}
    target={document.body}
    cssClass="showcase-dialog"
    animationSettings={{ effect: 'None' }}
    close={onClose}
    footerTemplate={() => <>{footer}</>}
  >
    {children}
  </DialogComponent>
  </div>
);

export default AppDialog;
