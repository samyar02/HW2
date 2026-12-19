import { persianMessage } from './persian';
import { useState } from 'react';

function downloadOriginal(raw: string) {
  const url = URL.createObjectURL(new Blob([raw], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'leitner-box-recovery.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function StorageRecovery({ message, raw, hasCollection, onRecover, onRetry }: {
  message: string;
  raw?: string;
  hasCollection?: boolean;
  onRecover: () => string | undefined;
  onRetry: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();

  return (
    <section className="storage-recovery" aria-label="بازیابی داده‌ها">
      <h2>{raw === undefined ? 'دسترسی به حافظهٔ مرورگر ممکن نیست' : 'داده‌های ذخیره‌شده نیاز به بررسی دارند'}</h2>
      <p role="status">{persianMessage(message)}</p>
      {raw === undefined ? (
        <button type="button" onClick={onRetry}>تلاش دوباره</button>
      ) : (
        <>
          <p>{hasCollection
            ? 'دسته‌ها و کارت‌ها قابل مشاهده‌اند. برای ویرایش، داده‌ها را بازیابی کنید.'
            : 'پیش از شروع با مجموعهٔ خالی، دادهٔ اصلی را دریافت کنید.'}</p>
          <div className="actions">
            <button type="button" onClick={() => downloadOriginal(raw)}>دریافت دادهٔ اصلی</button>
            <button type="button" aria-expanded={confirming}
              onClick={() => setConfirming(!confirming)}>
              {hasCollection ? 'بازیابی داده‌ها' : 'شروع با مجموعهٔ خالی'}
            </button>
          </div>
          {confirming && (
            <fieldset>
              <legend>{hasCollection
                ? 'مجموعهٔ معتبر حفظ و داده‌های نامعتبر جایگزین شوند؟'
                : 'دادهٔ ذخیره‌شده با مجموعهٔ خالی جایگزین شود؟'}</legend>
              <div className="actions">
                <button type="button" onClick={() => { setConfirming(false); setError(undefined); }}>لغو بازیابی</button>
                <button type="button" onClick={() => setError(onRecover())}>تأیید بازیابی</button>
              </div>
              {error && <p role="alert">{persianMessage(error)}</p>}
            </fieldset>
          )}
        </>
      )}
    </section>
  );
}
