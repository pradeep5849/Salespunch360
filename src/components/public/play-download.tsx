"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
export const PLAY_URL = "https://play.google.com/store/apps/details?id=com.salespunch360.mobile";
export function PlayBadge() {
  return <a href={PLAY_URL} aria-label="Get SalesPunch360 on Google Play" style={{display:"inline-block",maxWidth:"100%"}}><Image unoptimized src="https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png" alt="Get it on Google Play" width={162} height={63} style={{maxWidth:"100%",height:"auto"}} /></a>;
}
export function isAndroidBrowser(ua: string) {
  return /Android/i.test(ua) && !/;\s*wv\)|\bVersion\/\d+(?:\.\d+)* Chrome\//i.test(ua);
}
export function PlayDownloadPopup() {
  const path = usePathname();
  const [visible,setVisible] = useState(false);
  const eligible = path === "/" || path === "/sign-in" || path === "/register";
  useEffect(()=>{
    if (!eligible || !isAndroidBrowser(navigator.userAgent) || window.matchMedia("(display-mode: standalone)").matches) return;
    try { if(sessionStorage.getItem("sp360-play-prompt")) return; sessionStorage.setItem("sp360-play-prompt","1"); } catch { /* storage unavailable */ }
    const timer=window.setTimeout(()=>setVisible(true),1200);
    return ()=>window.clearTimeout(timer);
  },[eligible]);
  if(!eligible || !visible) return null;
  return <aside role="region" aria-label="Download SalesPunch360 Android app" style={{position:"fixed",bottom:"max(16px, env(safe-area-inset-bottom))",left:"50%",transform:"translateX(-50%)",width:"min(360px, calc(100% - 32px))",boxSizing:"border-box",zIndex:1000,background:"#fff",color:"#0f172a",padding:20,borderRadius:16,boxShadow:"0 8px 40px #0004",textAlign:"center",border:"1px solid #cbd5e1"}}>
    <button type="button" aria-label="Close download prompt" onClick={()=>setVisible(false)} style={{float:"right",background:"transparent",border:0,color:"#0f172a",fontSize:24,cursor:"pointer"}}>×</button>
    <strong style={{display:"block",fontSize:20}}>Get the SalesPunch360 App</strong>
    <p>Manage your business on your Android phone.</p>
    <PlayBadge />
    <button type="button" onClick={()=>setVisible(false)} style={{display:"block",margin:"8px auto 0",padding:10,background:"transparent",border:0,color:"#1d4ed8",cursor:"pointer"}}>Continue on website</button>
  </aside>;
}
