import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button, type ButtonSize, type ButtonVariant } from './Button';

/**
 * Copies text to the clipboard: the Clipboard API where the page may use it (https, or
 * http://127.0.0.1 and localhost), else a hidden selected textarea. Resolves false when neither
 * worked, so the caller can say so instead of claiming a copy.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall back below */
  }
  try {
    if (typeof document === 'undefined') return false;
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    return copied;
  } catch {
    return false;
  }
}

/**
 * A copy button with a polite status next to it ("Copied." or why not). `text` may be a function
 * (for example a fill code built when pressed). Nothing is sent anywhere.
 */
export function CopyButton({
  label,
  text,
  copiedText = 'Copied.',
  onCopied,
  disabled = false,
  variant = 'outline',
  size = 'sm',
  describedBy,
  id,
}: {
  label: string;
  text: string | (() => Promise<string> | string);
  copiedText?: string;
  onCopied?: () => void;
  disabled?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
  describedBy?: string;
  id?: string;
}) {
  const [status, setStatus] = useState<'' | 'copied' | 'failed'>('');
  const [problem, setProblem] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    clearTimeout(timer.current);
    try {
      const value = typeof text === 'function' ? await text() : text;
      const done = await copyText(value);
      setStatus(done ? 'copied' : 'failed');
      setProblem(done ? '' : 'Copying is blocked in this browser: select the text and copy it yourself.');
      if (done) onCopied?.();
    } catch (error) {
      setStatus('failed');
      setProblem(error instanceof Error ? error.message : 'Could not prepare the text to copy.');
    }
    timer.current = setTimeout(() => setStatus(''), 4000);
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button
        id={id}
        type="button"
        variant={variant}
        size={size}
        disabled={disabled}
        aria-describedby={describedBy}
        icon={status === 'copied' ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />}
        onClick={() => void copy()}
      >
        {label}
      </Button>
      <span role="status" aria-live="polite" className={status ? 'text-sm text-surface-300' : 'sr-only'}>
        {status === 'copied' ? copiedText : status === 'failed' ? problem : ''}
      </span>
    </span>
  );
}
