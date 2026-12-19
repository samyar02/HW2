import { persianMessage } from './persian';
import { useState } from 'react';
import type { IntervalUnit } from './scheduling';

export function SettingsPage({ unit, onChange }: {
  unit: IntervalUnit;
  onChange: (unit: IntervalUnit) => string | undefined;
}) {
  const [error, setError] = useState<string>();

  return (
    <div className="collection-form">
      <label htmlFor="review-interval">فاصلهٔ مرور</label>
      <select id="review-interval" value={unit}
        aria-describedby={error ? 'interval-note interval-error' : 'interval-note'}
        onChange={(event) => {
          const unit = event.currentTarget.value;
          if (unit === 'days' || unit === 'minutes') setError(onChange(unit));
        }}>
        <option value="days">روز</option>
        <option value="minutes">دقیقه (حالت آزمایشی)</option>
      </select>
      <p id="interval-note">این تنظیم فقط بر مرورهای بعدی اثر دارد.</p>
      {error && <p id="interval-error" role="alert">{persianMessage(error)}</p>}
    </div>
  );
}
