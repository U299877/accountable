import type { ReactNode } from 'react';
import { Link } from 'react-router';

/** A record's name, which opens its page. */
export const RecordLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link
    to={to}
    className="rounded-sm font-semibold decoration-green-dark decoration-2 underline-offset-3 hover:underline"
  >
    {children}
  </Link>
);
