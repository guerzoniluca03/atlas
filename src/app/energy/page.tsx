import type { Metadata } from 'next';
import SiteHeader from '@/components/SiteHeader';

export const metadata: Metadata = {
  title: 'Energy Atlas',
  description: 'Energy infrastructure, benchmarks, news and political and monetary events.',
};

const sections = {
  map: '',
  news: '#news',
  markets: '#benchmark-market',
  calendar: '#calendar',
} as const;

export default async function EnergyPage({ searchParams }: {
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const { view } = await searchParams;
  const fragment = typeof view === 'string' && Object.hasOwn(sections, view)
    ? sections[view as keyof typeof sections]
    : '';

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-[1600px] p-3 md:p-6">
        <iframe
          title="Energy Atlas — map, markets, news and calendar"
          src={'/energy-atlas.html' + fragment}
          className="block h-[85dvh] min-h-[32rem] w-full rounded-xl border border-[#26354b]"
        />
      </main>
    </>
  );
}
