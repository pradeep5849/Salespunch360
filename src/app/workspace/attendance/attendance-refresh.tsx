"use client";
import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
export function AttendanceRefresh() {
  const router=useRouter(); const [pending,start]=useTransition();
  useEffect(()=>{const timer=setInterval(()=>{if(document.visibilityState==="visible")router.refresh()},60000);return()=>clearInterval(timer)},[router]);
  return <button type="button" disabled={pending} onClick={()=>start(()=>router.refresh())} style={{minHeight:40,padding:"8px 14px",border:"1px solid #cbd5e1",borderRadius:8,background:"#fff",color:"#0f172a",fontWeight:600,cursor:pending?"wait":"pointer"}}>{pending?"Refreshing…":"Refresh attendance"}</button>;
}
