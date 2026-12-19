import { useState } from 'react';
import type { ClozeSource, Deck } from '../types';
import { parseCloze } from './cloze';
import { deleteClozeSource, saveClozeSource } from './clozeCollection';
import type { Collection } from './collection';

type Props = {
  collection: Collection;
  deck: Deck;
  commit: (result: Collection | string, now?: number) => string | undefined;
  readOnly?: boolean;
};

function EditSource({ source, save, close }: {
  source: ClozeSource;
  save: (source: ClozeSource) => void;
  close: () => void;
}) {
  const [draft, setDraft] = useState(() => {
    const parts = parseCloze(source.text);
    if (typeof parts === 'string') return [];
    let blank = 0;
    return parts.map((part) => ({ ...part, key: crypto.randomUUID(), id: part.blank ? source.blankCardIds[blank++] : undefined }));
  });
  const [error, setError] = useState('');
  return (
    <form className="collection-form" onSubmit={(event) => {
      event.preventDefault();
      if (draft.some(({ text }) => /\[\[|\]\]/.test(text))) {
        setError('نشانه‌های جای خالی را در فیلدها وارد نکنید.');
        return;
      }
      const original = parseCloze(source.text);
      if (typeof original === 'string') { setError(original); return; }
      const originalAnswers = original.filter(({ blank }) => blank);
      const blankCardIds = draft.filter(({ blank }) => blank).map(({ id, text }) => {
        const index = id === undefined ? -1 : source.blankCardIds.indexOf(id);
        return id && originalAnswers[index]?.text.trim() === text.trim() ? id : crypto.randomUUID();
      });
      setError('');
      save({ ...source, blankCardIds, text: draft.map(({ blank, text }) => blank ? `[[${text}]]` : text).join('') });
    }}>
      {draft.map((part, index) => (
        <fieldset key={part.key}>
          <label>
            {part.blank ? 'پاسخ جای خالی' : 'متن پیرامون'}
            <textarea dir="auto" value={part.text} onChange={(event) =>
              setDraft(draft.map((item) => item.key === part.key ? { ...item, text: event.target.value } : item))}
            />
          </label>
          <div className="actions">
            <button type="button" onClick={() => setDraft([...draft.slice(0, index),
              { key: crypto.randomUUID(), text: '', blank: true, id: undefined }, ...draft.slice(index)])}>افزودن جای خالی پیش از این بخش</button>
            <button type="button" onClick={() => setDraft(draft.filter((item) => item.key !== part.key))}>حذف بخش</button>
            <button type="button" disabled={index === 0} onClick={() => {
              const prior = draft[index - 1];
              if (prior) setDraft([...draft.slice(0, index - 1), part, prior, ...draft.slice(index + 1)]);
            }}>انتقال به بالا</button>
          </div>
        </fieldset>
      ))}
      <div className="actions">
        <button type="button" onClick={() => setDraft([...draft, { key: crypto.randomUUID(), text: '', blank: true, id: undefined }])}>افزودن جای خالی</button>
        <button type="button" onClick={() => setDraft([...draft, { key: crypto.randomUUID(), text: '', blank: false, id: undefined }])}>افزودن متن</button>
        <button type="submit">ذخیرهٔ متن جای خالی</button>
        <button type="button" onClick={close}>لغو ویرایش متن</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export function ClozeEditor({ collection, deck, commit, readOnly }: Props) {
  const [text, setText] = useState('');
  const [edit, setEdit] = useState<string>();
  const [deleting, setDeleting] = useState<string>();
  const [error, setError] = useState<string>();
  const sources = collection.clozeSources?.filter((source) => source.deckId === deck.id) ?? [];
  function save(source: ClozeSource) {
    const now = Date.now();
    const failure = commit(saveClozeSource(collection, source, now), now);
    setError(failure);
    if (!failure) { setText(''); setEdit(undefined); }
  }
  return (
    <section className="storage-recovery">
      <h3>کارت‌های جای خالی</h3>
      {!readOnly && (
        <form className="collection-form" onSubmit={(event) => {
          event.preventDefault();
          const parts = parseCloze(text);
          if (typeof parts === 'string') { setError(parts); return; }
          save({ id: crypto.randomUUID(), deckId: deck.id, text, blankCardIds: parts.filter(({ blank }) => blank).map(() => crypto.randomUUID()) });
        }}>
          <label htmlFor="cloze-text">متن جای خالی</label>
          <textarea id="cloze-text" dir="auto" placeholder="پایتخت [[ایران]]، [[تهران]] است."
            value={text} onChange={(event) => setText(event.target.value)} />
          <div className="actions"><button type="submit">ساخت کارت‌های جای خالی</button></div>
        </form>
      )}
      {sources.map((source) => (
        <div className="collection-item" key={source.id}>
          <p className="card-text" dir="auto">{source.text}</p>
          {!readOnly && (edit === source.id
            ? <EditSource source={source} save={save} close={() => { setEdit(undefined); setError(undefined); }} />
            : <div className="actions">
              <button type="button" onClick={() => { setError(undefined); setEdit(source.id); }}>ویرایش متن جای خالی</button>
              <button type="button" onClick={() => setDeleting(source.id)}>حذف متن و کارت‌ها</button>
            </div>)}
          {!readOnly && deleting === source.id && (
            <fieldset>
              <legend>متن و تمام کارت‌های وابسته حذف شوند؟</legend>
              <div className="actions">
                <button type="button" onClick={() => setDeleting(undefined)}>انصراف</button>
                <button type="button" onClick={() => {
                  const failure = commit(deleteClozeSource(collection, source));
                  setError(failure);
                  if (!failure) { setDeleting(undefined); setEdit(undefined); }
                }}>تأیید حذف متن</button>
              </div>
            </fieldset>
          )}
        </div>
      ))}
      {error && <p className="study-error" role="alert">{error}</p>}
    </section>
  );
}
