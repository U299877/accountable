/** Says what went wrong, inside a dialog or a panel. */
export const Problem = ({ children }: { children: string }) => (
  <p
    role="alert"
    className="mt-3 rounded-[10px] bg-raspberry-pale px-3.5 py-2.5 text-sm font-medium text-raspberry-dark"
  >
    {children}
  </p>
);
