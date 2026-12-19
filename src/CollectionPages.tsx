import { persianMessage } from './persian';
import { ClozeEditor } from './ClozeEditor';
import { useReviewClock } from './useReviewClock';
import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Deck, Flashcard } from '../types';
import { countDeckCards, deleteCard, deleteDeck, saveCard, saveDeck } from './collection';
import type { Collection } from './collection';
import { deckCardsHref } from './navigation';

type CollectionPageProps = {
  collection: Collection;
  readOnly?: boolean;
  commit: (result: Collection | string, now?: number) => string | undefined;
};

function readText(fields: FormData, name: string) {
  const value = fields.get(name);
  return typeof value === 'string' ? value : '';
}

function DeckForm({ deck, onSave, onCancel }: {
  deck?: Deck;
  onSave: (name: string) => string | undefined;
  onCancel?: () => void;
}) {
  const fieldId = useId();
  const [error, setError] = useState<string>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const result = onSave(readText(fields, 'name'));
    setError(result);
    if (!result && !deck) form.reset();
  }

  return (
    <form className="collection-form" onSubmit={submit} noValidate>
      <label htmlFor={fieldId}>نام دسته</label>
      <input id={fieldId} name="name" dir="auto" defaultValue={deck?.name} required
        aria-invalid={Boolean(error)} aria-describedby={error ? fieldId + '-error' : undefined} />
      {error && <p id={fieldId + '-error'} role="alert">{persianMessage(error)}</p>}
      <div className="actions">
        <button type="submit">{deck ? 'ذخیرهٔ دسته' : 'ساخت دسته'}</button>
        {onCancel && <button type="button" onClick={onCancel}>لغو ویرایش</button>}
      </div>
    </form>
  );
}

function CardForm({ card, onSave, onCancel }: {
  card?: Flashcard;
  onSave: (question: string, answer: string) => string | undefined;
  onCancel?: () => void;
}) {
  const questionId = useId();
  const answerId = useId();
  const errorId = useId();
  const [error, setError] = useState<string>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const result = onSave(readText(fields, 'question'), readText(fields, 'answer'));
    setError(result);
    if (!result && !card) form.reset();
  }

  return (
    <form className="collection-form" onSubmit={submit} noValidate>
      <label htmlFor={questionId}>پرسش</label>
      <textarea id={questionId} name="question" dir="auto" defaultValue={card?.question} required
        aria-invalid={error === 'Enter a question.'} aria-describedby={error ? errorId : undefined} />
      <label htmlFor={answerId}>پاسخ</label>
      <textarea id={answerId} name="answer" dir="auto" defaultValue={card?.answer} required
        aria-invalid={error === 'Enter an answer.'} aria-describedby={error ? errorId : undefined} />
      {error && <p id={errorId} role="alert">{persianMessage(error)}</p>}
      <div className="actions">
        <button type="submit">{card ? 'ذخیرهٔ کارت' : 'ساخت کارت'}</button>
        {onCancel && <button type="button" onClick={onCancel}>لغو ویرایش</button>}
      </div>
    </form>
  );
}

function ConfirmDelete({ label, warning, onDelete }: {
  label: string;
  warning: string;
  onDelete: () => string | undefined;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const confirmationId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <div>
      <button ref={trigger} type="button" aria-expanded={confirming} aria-controls={confirmationId}
        onClick={() => setConfirming(!confirming)}>{label}</button>
      <div id={confirmationId} hidden={!confirming}>
        {confirming && (
          <fieldset>
            <legend>{warning}</legend>
            <div className="actions">
              <button type="button" onClick={() => {
                setConfirming(false);
                setError(undefined);
                trigger.current?.focus();
              }}>لغو حذف</button>
              <button type="button" onClick={() => setError(onDelete())}>تأیید حذف</button>
            </div>
            {error && <p role="alert">{persianMessage(error)}</p>}
          </fieldset>
        )}
      </div>
    </div>
  );
}

export function DecksPage({ collection, commit, readOnly }: CollectionPageProps) {
  const now = useReviewClock(collection.cards);
  const [editing, setEditing] = useState<string>();

  return (
    <>
      {!readOnly && <DeckForm onSave={(name) => commit(saveDeck(collection, name, {
        id: crypto.randomUUID(),
        mode: 'create',
      }))} />}
      {collection.decks.length === 0 && <p>{readOnly ? 'هنوز دسته‌ای ندارید.' : 'هنوز دسته‌ای ندارید. برای افزودن کارت، یک دسته بسازید.'}</p>}
      <ul className="collection-list">
        {collection.decks.map((deck) => {
          const counts = countDeckCards(collection.cards, deck.id, now);
          return (
            <li key={deck.id} className="collection-item">
              <h2><a href={deckCardsHref(deck.id)} dir="auto">{deck.name}</a></h2>
              <p>{counts.total} کارت · {counts.due} آمادهٔ مرور</p>
              {!readOnly && (editing === deck.id ? (
                <DeckForm deck={deck} onCancel={() => setEditing(undefined)} onSave={(name) => {
                  const error = commit(saveDeck(collection, name, { id: deck.id, mode: 'edit' }));
                  if (!error) setEditing(undefined);
                  return error;
                }} />
              ) : (
                <div className="actions">
                  <button type="button" onClick={() => setEditing(deck.id)}>ویرایش دسته</button>
                  <ConfirmDelete label="حذف دسته"
                    warning="دسته، کارت‌های آن و جلسهٔ ناتمام حذف شوند؟"
                    onDelete={() => commit(deleteDeck(collection, deck.id))} />
                </div>
              ))}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function CardsPage({ collection, deck, commit, readOnly }: CollectionPageProps & { deck: Deck }) {
  const [editing, setEditing] = useState<string>();
  const cards = collection.cards.filter((card) => card.deckId === deck.id);
  const generated = new Set(collection.clozeSources?.flatMap(({ blankCardIds }) => blankCardIds));

  return (
    <>
      <h2 dir="auto">{deck.name}</h2>
      {!readOnly && <CardForm onSave={(question, answer) => {
        const now = Date.now();
        return commit(saveCard(collection, deck.id, question, answer, {
          id: crypto.randomUUID(),
          mode: 'create',
        }, now), now);
      }} />}
      {cards.length === 0 && <p>این دسته هنوز کارتی ندارد.</p>}
      <ClozeEditor collection={collection} deck={deck} commit={commit} readOnly={readOnly} />
      <ul className="collection-list">
        {cards.map((card) => (
          <li key={card.id} className="collection-item">
            <h3 className="card-text" dir="auto">{card.question}</h3>
            <p className="card-text" dir="auto">{card.answer}</p>
            {!readOnly && !generated.has(card.id) && (editing === card.id ? (
              <CardForm card={card} onCancel={() => setEditing(undefined)} onSave={(question, answer) => {
                const now = Date.now();
                const error = commit(saveCard(collection, deck.id, question, answer, {
                  id: card.id,
                  mode: 'edit',
                }, now), now);
                if (!error) setEditing(undefined);
                return error;
              }} />
            ) : (
              <div className="actions">
                <button type="button" onClick={() => setEditing(card.id)}>ویرایش کارت</button>
                <ConfirmDelete label="حذف کارت" warning="این کارت حذف شود؟"
                  onDelete={() => commit(deleteCard(collection, deck.id, card.id))} />
              </div>
            ))}
          </li>
        ))}
      </ul>
    </>
  );
}
