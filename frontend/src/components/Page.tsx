import { ChevronLeft } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';

export interface Section {
  title: string;
  to: string;
}

interface Props {
  title: string;
  /** The section a record's page belongs to, linked above its title. */
  section?: Section;
  /** A line below the title, in the accent font. */
  tagline?: string;
  /** Shown beside the title, such as a status. */
  label?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}

/** A screen's title and its main buttons, with its content below. */
export function Page({ title, section, tagline, label, action, children }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { key } = useLocation();
  useEffect(() => {
    // A link that opens another screen is often gone afterwards, and the focus with it. The
    // new title takes it, which also reads it out. Not on the first screen, or after a refresh.
    if (key !== 'default' && document.activeElement === document.body) heading.current?.focus();
  }, [title, key]);

  return (
    <>
      <title>{`${title} | Accountable`}</title>
      {section && (
        <Link
          to={section.to}
          className="mb-1.5 -ml-1 inline-flex items-center gap-0.5 rounded-md pr-1 text-sm font-medium text-quiet hover:text-midnight"
        >
          <ChevronLeft size={16} aria-hidden />
          {section.title}
        </Link>
      )}
      <div className="mb-5.5 flex min-h-10 items-center justify-between gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-1">
          <h1
            ref={heading}
            tabIndex={-1}
            className="text-[28px] leading-tight font-semibold tracking-tight wrap-anywhere outline-none"
          >
            {title}
          </h1>
          {label}
          {tagline && <p className="w-full font-serif text-[19px] leading-tight text-quiet">{tagline}</p>}
        </div>
        {action && <div className="flex shrink-0 gap-2.5">{action}</div>}
      </div>
      {children}
    </>
  );
}

/** A white area of a screen. With a title, it can have a button beside it. */
export function Panel({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="min-w-0 rounded-[18px] bg-white p-4 xl:p-6">
      {title && (
        <div className="mb-3.5 flex min-h-8 items-center justify-between gap-3">
          <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
