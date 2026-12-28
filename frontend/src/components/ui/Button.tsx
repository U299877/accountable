import type { ComponentProps } from 'react';

const LOOKS = {
  main: 'bg-green text-midnight hover:bg-green/85',
  plain: 'bg-page text-midnight hover:bg-mist/60',
  /** Beside a page's title, where the plain look would vanish. */
  white: 'bg-white text-midnight hover:bg-mist/60',
  danger: 'bg-raspberry-dark text-white hover:bg-raspberry-dark/90',
};

type ButtonProps = ComponentProps<'button'> & { look?: keyof typeof LOOKS; small?: boolean };

export function Button({ look = 'main', small, className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] text-sm font-semibold whitespace-nowrap disabled:opacity-50 ${small ? 'px-3 py-1.5' : 'px-4.5 py-2.5'} ${LOOKS[look]} ${className}`}
      {...props}
    />
  );
}

/** A button that's only an icon. Its label is for screen readers, and shows on hover. */
export function IconButton({ label, className = '', ...props }: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-8 shrink-0 place-items-center rounded-lg text-quiet hover:bg-midnight/8 hover:text-midnight ${className}`}
      {...props}
    />
  );
}
