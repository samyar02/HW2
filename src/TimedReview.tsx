import { useCallback, useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import { ReviewCard } from './ReviewCard';

type Attempt = { correct: boolean; at: number; deadline: number; endAfter?: true };
const CARD_TIME = 15_000;

export function TimedReview({ visible, practicing, register, onReveal, onEnd, ...cardProps }: Omit<ComponentProps<typeof ReviewCard>,
  'onReveal' | 'onGrade' | 'disabled'> & {
    visible: boolean;
    practicing: boolean;
    register: (attempt: Attempt) => string | undefined;
    onReveal: () => void;
    onEnd: (at: number) => void;
  }) {
  const deadline = useRef<number | null>(null);
  const settled = useRef(false);
  const failed = useRef<Attempt | null>(null);
  const [seconds, setSeconds] = useState(CARD_TIME / 1000);
  const [saveFailed, setSaveFailed] = useState(false);

  const submit = useCallback((attempt: Attempt) => {
    if (settled.current) return;
    settled.current = true;
    const error = register(attempt);
    if (error) {
      failed.current = attempt;
      settled.current = false;
      setSaveFailed(true);
    } else {
      failed.current = null;
      setSaveFailed(false);
    }
  }, [register]);

  useEffect(() => {
    if (practicing) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    const startIfVisible = () => {
      if (deadline.current === null && visible && document.visibilityState === 'visible') {
        deadline.current = Date.now() + CARD_TIME;
      }
    };

    function tick() {
      clearTimeout(timer);
      if (disposed || settled.current || failed.current) return;
      startIfVisible();
      const currentDeadline = deadline.current;
      if (currentDeadline === null) return;
      const now = Date.now();
      const remaining = currentDeadline - now;
      setSeconds(Math.max(0, Math.ceil(remaining / 1000)));
      if (remaining <= 0) {
        submit({ correct: false, at: now, deadline: currentDeadline });
      } else {
        timer = setTimeout(tick, remaining % 1000 || 1000);
      }
    }

    startIfVisible();
    timer = setTimeout(tick, 0);
    document.addEventListener('visibilitychange', tick);
    return () => {
      disposed = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [submit, visible, practicing]);

  function act(correct?: boolean) {
    const currentDeadline = deadline.current;
    if (currentDeadline === null || settled.current || failed.current) return;
    const now = Date.now();
    if (now >= currentDeadline || correct !== undefined) {
      submit({ correct: correct ?? false, at: now, deadline: currentDeadline });
    } else {
      onReveal();
    }
  }

  function end() {
    if (settled.current || failed.current) return;
    const at = Date.now();
    const currentDeadline = deadline.current;
    if (currentDeadline !== null && at >= currentDeadline) {
      submit({ correct: false, at, deadline: currentDeadline, endAfter: true });
    } else {
      onEnd(at);
    }
  }

  return (
    <>
      <p role="timer" className={seconds <= 5 ? 'study-timer-warning' : undefined}>
        {seconds} ثانیه باقی‌مانده{seconds <= 5 && ' · زمان رو به پایان است'}
      </p>
      <ReviewCard {...cardProps} disabled={saveFailed} onReveal={() => act()} onGrade={act} />
      <div className="actions study-controls">
        <button type="button" disabled>واگرد پاسخ</button>
        <button type="button" disabled>انجام دوباره</button>
        <button type="button" disabled={saveFailed} onClick={end}>پایان مطالعه</button>
        {saveFailed && (
          <button type="button" onClick={() => { if (failed.current) submit(failed.current); }}>تلاش دوباره برای ثبت پاسخ</button>
        )}
      </div>
    </>
  );
}
