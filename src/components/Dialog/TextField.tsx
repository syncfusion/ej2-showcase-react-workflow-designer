import { useEffect, useRef } from 'react';
import { TextBox } from '@syncfusion/ej2-inputs';

interface TextFieldProps {
  label: string;
  /** The starting value. The box keeps its own value afterwards, and reports edits through `onChange`. */
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  type?: string;
}

/**
 * A Syncfusion TextBox with a floating label.
 *
 * It uses the core TextBox rather than `TextBoxComponent`: the React-mode TextBox clears a module-level map in
 * `@syncfusion/ej2-inputs` when it is destroyed, after which the MutationObservers of every other input throw
 * "Cannot read properties of null (reading 'delete')" on each DOM change.
 */
const TextField = ({ label, value, onChange, multiline, type }: TextFieldProps) => {
  const host = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const box = new TextBox({
      placeholder: label,
      // 'Always': the fields open filled, so an 'Auto' label would animate up as the dialog appears.
      floatLabelType: 'Always',
      value,
      multiline: !!multiline,
      input: (e: { value?: string }) => onChangeRef.current(String(e.value ?? '')),
      change: (e: { value?: string }) => onChangeRef.current(String(e.value ?? ''))
    });
    box.appendTo(host.current as HTMLElement);
    return () => box.destroy();
    // The box is created once; the parent only needs the edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="sc-field">
      {multiline ? <textarea ref={host} /> : <input ref={host} type={type || 'text'} />}
    </div>
  );
};

export default TextField;
