'use client';
import {useEffect,useRef,useState} from 'react';
/** Repository-owned document with isolated styles and browser-local storage. */
export default function EventDeskFrame(){
 const [height,setHeight]=useState(1100);const [src,setSrc]=useState("/event-desk/index.html");
 useEffect(()=>{const query=new URLSearchParams(window.location.search);const next=new URLSearchParams();for(const key of ["country","tab"]){const value=query.get(key);if(value)next.set(key,value)}setSrc("/event-desk/index.html?"+next.toString())},[]);const observer=useRef<ResizeObserver|null>(null);
 useEffect(()=>()=>observer.current?.disconnect(),[]);
 return <iframe src={src} title="Atlas Event Desk: events, scenario calculators, theses and notes" className="block w-full border-0 bg-[#080f1c]" style={{height}} onLoad={e=>{
  observer.current?.disconnect();const body=e.currentTarget.contentDocument?.body;if(!body)return;
  const resize=()=>setHeight(Math.ceil(body.getBoundingClientRect().height)+2);
  resize();observer.current=new ResizeObserver(resize);observer.current.observe(body);
 }}/>;
}
