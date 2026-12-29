import type { ReactNode } from 'react';

/** A record's fields, each with its name. A blank one shows as "Not set". */
export function Details({ fields }: { fields: [name: string, value: ReactNode][] }) {
  return (
    <dl className="grid gap-3.5">
      {fields.map(([name, value]) => (
        <div key={name} className="min-w-0">
          <dt className="text-[13px] text-quiet">{name}</dt>
          <dd className="font-medium whitespace-pre-wrap wrap-anywhere">
            {value ?? <span className="font-normal text-quiet">Not set</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Key figures in a row. The first is the largest. */
export function Figures({ figures }: { figures: [name: string, value: ReactNode][] }) {
  return (
    <dl className="flex flex-wrap items-end gap-x-11 gap-y-4">
      {figures.map(([name, value], index) => (
        <div key={name} className="flex flex-col-reverse">
          <dt className="text-sm text-quiet">{name}</dt>
          <dd
            className={`font-mono font-medium tabular-nums ${index === 0 ? 'text-[36px] leading-tight tracking-tighter' : 'text-xl tracking-tight'}`}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
