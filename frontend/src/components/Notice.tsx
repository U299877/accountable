import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Fills the space when there's nothing to list: no records, no matches, or a problem. */
export function Notice({
  icon: Icon,
  title,
  text,
  children,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-[420px] flex-col items-center px-4 py-16 text-center">
      <span className="grid size-13 place-items-center rounded-2xl bg-green-pale text-green-dark">
        <Icon size={24} strokeWidth={1.7} aria-hidden />
      </span>
      <h2 className="mt-4 text-[17px] font-semibold wrap-anywhere">{title}</h2>
      <p className="mt-1 mb-5 text-quiet">{text}</p>
      {children}
    </div>
  );
}
