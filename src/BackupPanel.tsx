import { persianMessage } from './persian';
import { useState } from 'react';
import { parseBackup, serializeBackup } from './backup';
import type { BackupCollection } from './backup';

export function BackupPanel({ collection, replace }: {
  collection: BackupCollection;
  replace: (backup: BackupCollection) => string | undefined;
}) {
  const [pending, setPending] = useState<BackupCollection>();
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string>();

  async function read(file: File) {
    setPending(undefined);
    setError(undefined);
    setMessage(undefined);
    setReading(true);
    try {
      const result = parseBackup(await file.text());
      if (typeof result === 'string') setError(result);
      else setPending(result);
    } catch {
      setError('خواندن فایل ممکن نبود. دوباره تلاش کنید یا فایل دیگری انتخاب کنید.');
    } finally {
      setReading(false);
    }
  }

  function download() {
    const text = serializeBackup(collection);
    const checked = parseBackup(text);
    if (typeof checked === 'string') {
      setError(checked);
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'leitner-box-backup.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="storage-recovery" aria-labelledby="backup-heading">
      <h2 id="backup-heading">پشتیبان‌گیری و بازیابی</h2>
      <p>پشتیبان شامل دسته‌ها، کارت‌ها و پیشرفت مرور است. ورود فایل مجموعهٔ فعلی را جایگزین می‌کند.</p>
      <div className="collection-form">
        <div className="actions"><button type="button" onClick={download}>دریافت پشتیبان JSON</button></div>
        <label htmlFor="backup-file">انتخاب فایل پشتیبان JSON</label>
        <input id="backup-file" type="file" accept=".json,application/json" disabled={reading}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void read(file);
          }} />
      </div>
      {reading && <p role="status">در حال خواندن فایل…</p>}
      {pending && (
        <fieldset>
          <legend>مجموعه جایگزین شود؟</legend>
          <p>{pending.decks.length} دسته و {pending.cards.length} کارت وارد می‌شود. مجموعه، جلسهٔ ناتمام و آخرین نتیجه جایگزین یا پاک می‌شوند. تنظیمات مرور حفظ می‌شود.</p>
          <div className="actions">
            <button type="button" onClick={() => {
              setPending(undefined);
              setError(undefined);
              setMessage('ورود فایل لغو شد.');
            }}>لغو ورود فایل</button>
            <button type="button" onClick={() => {
              const failure = replace(pending);
              setError(failure);
              if (!failure) {
                setPending(undefined);
                setMessage('پشتیبان بازیابی شد.');
              }
            }}>تأیید جایگزینی</button>
          </div>
        </fieldset>
      )}
      {message && <p role="status">{persianMessage(message)}</p>}
      {error && <p role="alert">{persianMessage(error)}</p>}
    </section>
  );
}
