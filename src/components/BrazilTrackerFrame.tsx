'use client';
import {useEffect,useRef,useState} from 'react';

/** Same-origin, repository-owned tracker. CSS is isolated from Atlas's Tailwind reset. */
export default function BrazilTrackerFrame(){
 const [height,setHeight]=useState(1100);
 const observer=useRef<ResizeObserver|null>(null);
 useEffect(()=>()=>observer.current?.disconnect(),[]);
 return <iframe
  src="/trackers/brazil/index.html"
  title="Brazil Election and EWZ Tracker: policies, company exposure and developments"
  className="block w-full border-0 bg-[#080f1c]"
  style={{height}}
  onLoad={e=>{
   observer.current?.disconnect();
   const body=e.currentTarget.contentDocument?.body;
   if(!body)return;
   const resize=()=>setHeight(Math.ceil(body.getBoundingClientRect().height)+2);
   resize();
   observer.current=new ResizeObserver(resize);
   observer.current.observe(body);
  }}
 />;
}
