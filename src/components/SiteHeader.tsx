'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {Earth} from 'lucide-react';
const nav=[{href:'/',label:'Atlas'},{href:'/energy',label:'Energy Map'},{href:'/energy?view=markets',label:'Markets'},{href:'/energy?view=news',label:'News'},{href:'/energy?view=calendar',label:'Calendar'},{href:'/event-desk',label:'Event Desk'},{href:'/#intelligence',label:'Intelligence'},{href:'/#maritime-intel',label:'Maritime Intel'},{href:'/#ukraine-energy',label:'Ukraine Energy'},{href:'/research',label:'Research'},{href:'/about',label:'About'},{href:'/contact',label:'Contact'}];
export default function SiteHeader(){
  const path=usePathname();
  return <header className="border-b border-[#26354b] bg-[#0c1625]/95 sticky top-0 z-40 backdrop-blur px-4 md:px-6 py-3">
    <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <Link href="/" className="flex items-center gap-3 group" aria-label="Atlas home"><Earth size={28} className="text-cyan-400 group-hover:text-cyan-200"/><span><span className="block font-bold tracking-[.25em] text-xl leading-6">ATLAS</span><span className="block muted text-[10px] tracking-[.13em]">GEOPOLITICAL INTELLIGENCE</span></span></Link>
      <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1 sm:gap-2">{nav.map(n=><Link key={n.href} href={n.href} aria-current={path===n.href?'page':undefined} className={`text-xs sm:text-sm px-2.5 py-2 rounded-md transition hover:bg-[#1b3046] hover:text-cyan-200 ${path===n.href?'text-cyan-300 bg-[#162b40]':'text-slate-300'}`}>{n.label}</Link>)}</nav>
      <Link href="/about" className="text-xs text-slate-300 hover:text-cyan-300">Created by <strong className="text-slate-100">Luca Guerzoni</strong></Link>
    </div>
  </header>;
}
