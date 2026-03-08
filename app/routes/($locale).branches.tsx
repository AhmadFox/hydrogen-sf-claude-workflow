import {MapPinIcon, Bars2Icon, MagnifyingGlassIcon} from '@heroicons/react/24/outline';
import {Page, Navbar} from 'konsta/react';
import {useAside} from '~/components/Aside';

export const meta = () => {
  return [
    {title: 'Branches | Find a Store Near You'},
    {name: 'description', content: 'Locate our nearest branch to you.'},
  ];
};

export async function loader() {
  return {};
}

/**
 * Branches page — placeholder for store locator feature.
 * Navbar: "Branches" title | Bars2 menu left | Search right.
 */
export default function BranchesPage() {
  const {open} = useAside();

  return (
    <Page>
      <Navbar
        title="Branches"
        centerTitle
        left={
          <button
            className="flex items-center justify-center ios:size-11"
            onClick={() => open('mobile')}
            aria-label="Open menu"
          >
            <Bars2Icon className="size-6" />
          </button>
        }
        right={
          <button
            className="flex items-center justify-center ios:size-11"
            onClick={() => open('search')}
            aria-label="Search"
          >
            <MagnifyingGlassIcon className="size-6" />
          </button>
        }
      />
      <main className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-6 text-center">
        <MapPinIcon
          className="size-16 text-primary opacity-40"
          strokeWidth={1}
          aria-hidden="true"
        />
        <h1 className="text-2xl font-semibold">Our Branches</h1>
        <p className="text-sm text-gray-500 max-w-xs">
          Store locator coming soon. We&apos;re working on bringing you the
          nearest branch experience.
        </p>
      </main>
    </Page>
  );
}
