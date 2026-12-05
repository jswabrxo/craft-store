import { useRef, useState } from 'react';
import { storefrontHref } from '@/lib/storefront-link';

type Props = {
  label: string;
  name?: string;
  initialValue?: string;
  value?: string;
  onChange?: (value: string) => void;
};

export function LinkedTextarea({ label, name, initialValue = '', value, onChange }: Props) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState(initialValue);
  const [link, setLink] = useState<{ start: number; end: number; label: string; url: string }>();
  const [hasSelection,setHasSelection]=useState(false);
  const [error, setError] = useState('');
  const text = value ?? draft;

  function update(next: string) {
    if (onChange) onChange(next);
    else setDraft(next);
  }

  function startLink() {
    const field = textarea.current;
    if (!field) return;
    const {selectionStart: start, selectionEnd: end} = field;
    const selected = text.slice(start, end);
    const existing = /^\[([^\[\]\r\n]+)\]\(([^()\s]+)\)$/u.exec(selected);
    setLink({ start, end, label: existing?.[1] ?? selected, url: existing?.[2] ?? '' });
    setError('');
  }

  function insertLink() {
    if (!link) return;
    const label = link.label.trim();
    const href = storefrontHref(link.url.trim());
    if (!label || /[\[\]\r\n]/u.test(label)) {
      setError('Enter a link label on one line without square brackets.');
      return;
    }
    if (!href) {
      setError('Enter an https:// or http:// address, a site path like /item/, or a section like #cart.');
      return;
    }
    update(text.slice(0, link.start) + `[${label}](${href})` + text.slice(link.end));
    setLink(undefined);
    textarea.current?.focus();
  }

  return <div className="linked-textarea">
    {hasSelection&&!link&&<button className="selection-link-action" type="button" onMouseDown={event=>event.preventDefault()} onClick={startLink}>Add link to selection</button>}
    <label>{label}
      <textarea onSelect={event=>setHasSelection(event.currentTarget.selectionStart!==event.currentTarget.selectionEnd)} ref={textarea} name={name} value={text} readOnly={!!link} onChange={event => update(event.target.value)}/>
    </label>
    {link ? <div className="linked-textarea-tools" onKeyDown={event => {
      if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
        event.preventDefault();
        insertLink();
      }
    }}>
      <label>Link text<input value={link.label} onChange={event => setLink({...link, label: event.target.value})}/></label>
      <label>Destination<input autoFocus value={link.url} onChange={event => setLink({...link, url: event.target.value})} placeholder="https://example.com or #cart"/></label>
      {error && <small role="alert">{error}</small>}
      <div><button type="button" onClick={insertLink}>Insert link</button>{' '}
      <button type="button" onClick={() => { setLink(undefined); textarea.current?.focus(); }}>Cancel</button></div>
    </div> : null}
  </div>;
}
