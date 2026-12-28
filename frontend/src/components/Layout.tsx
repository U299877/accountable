import { Outlet } from 'react-router';
import { Toaster } from 'sonner';
import { Sidebar } from './Sidebar';

export function Layout() {
  return (
    <>
      <div className="grid min-h-screen grid-cols-[196px_minmax(0,1fr)]">
        <Sidebar />
        <main className="px-4 pt-7 pb-9 xl:px-7">
          <Outlet />
        </main>
      </div>
      {/* Outside the grid, where it would take a row of its own */}
      <Toaster
        position="bottom-right"
        toastOptions={{
          unstyled: true,
          className: 'w-full rounded-xl bg-midnight px-4 py-3 text-sm font-medium text-white font-sans wrap-anywhere',
        }}
      />
    </>
  );
}
