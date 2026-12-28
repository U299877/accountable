import { Link } from 'react-router';
import { Page, Panel, type Section } from '../components/Page';

/** For an address with nothing at it. `one` is the kind of record it would have been (G6). */
export function NotFoundPage({ section, one }: { section?: Section; one?: string }) {
  return (
    <Page title={one ? `${one[0].toUpperCase()}${one.slice(1)} not found` : 'Page not found'}>
      <Panel>
        <p>{one ? `This ${one} doesn't exist. It may have been deleted.` : "There's nothing at this address."}</p>
        <Link to={section?.to ?? '/'} className="mt-2 inline-block font-semibold text-green-dark hover:underline">
          Go to {section ? section.title.toLowerCase() : 'the dashboard'}
        </Link>
      </Panel>
    </Page>
  );
}
