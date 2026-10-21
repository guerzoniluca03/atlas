import type {Metadata} from 'next';
import SiteHeader from '@/components/SiteHeader';
import BrazilTrackerFrame from '@/components/BrazilTrackerFrame';
export const metadata:Metadata={title:'Brazil Election & EWZ Tracker | Atlas',description:'Compare campaign policies, explore company exposure and trace political developments to potential effects on EWZ. Dated research with evidence labels.'};
export default function BrazilResearch(){return <><SiteHeader/><main><BrazilTrackerFrame/><noscript><p className="p-6 text-slate-300">Enable JavaScript for company filters and connection diagrams. <a className="text-cyan-300 underline" href="/trackers/brazil/index.html">Open the tracker directly</a>.</p></noscript></main></>}
