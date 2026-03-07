import {MapPinIcon} from '@heroicons/react/24/outline';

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
 * Displays a centered Map Pin icon with a coming-soon message.
 */
export default function BranchesPage() {
  return (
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
  );
}
