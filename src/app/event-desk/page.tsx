import type {Metadata} from 'next';
import SiteHeader from '@/components/SiteHeader';
import EventDeskFrame from '@/components/EventDeskFrame';
export const metadata:Metadata={title:'Event Desk | Atlas',description:'Browser-local event monitoring, editable scenario calculators, research theses and notes. Import or export your own dated records.'};
export default function EventDesk(){return <><SiteHeader/><main><EventDeskFrame/><noscript><p className="p-6 text-slate-300">Enable JavaScript to use Event Desk calculators and local saving.</p></noscript></main></>}
