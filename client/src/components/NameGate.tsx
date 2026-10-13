import { useState, type FormEvent } from 'react';
import { storage } from '../storage';

interface Props {
  outingId: string;
  name: string;
  onChange: (name: string) => void;
  knownNames: string[];
}

/** Lightweight identity: just a name, remembered per outing. Re-entering a name resumes those votes. */
export function NameGate({ outingId, name, onChange, knownNames }: Props) {
  const [editing, setEditing] = useState(!name);
  const [draft, setDraft] = useState(name || storage.getLastName());

  function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    storage.setName(outingId, trimmed);
    onChange(trimmed);
    setEditing(false);
  }

  if (!editing) {
    return (
      <div className="name-bar">
        Voting as <strong>{name}</strong>
        <button type="button" className="link" onClick={() => setEditing(true)}>
          change
        </button>
      </div>
    );
  }

  return (
    <form className="name-bar" onSubmit={submit}>
      <label htmlFor="name">What's your name?</label>
      <input id="name" list="known-names" maxLength={40} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} />
      <datalist id="known-names">
        {knownNames.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <button type="submit" className="primary" disabled={!draft.trim()}>
        Start voting
      </button>
    </form>
  );
}
