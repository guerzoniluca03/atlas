import type {Metadata} from 'next';
import SiteFooter from '@/components/SiteFooter';
import './globals.css';
export const metadata:Metadata={title:{default:'Atlas | Geopolitical Intelligence by Luca Guerzoni',template:'%s'},description:'Atlas is an independent geopolitical intelligence prototype created by Luca Guerzoni, combining a globe, open-source reporting, and historical energy markets.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}<SiteFooter/></body></html>}
