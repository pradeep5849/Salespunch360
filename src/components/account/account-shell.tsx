"use client";

import {AccountText} from "./display-preferences";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { accountNavSectionId, hasAccountNavigationItem, type AccountNavGroup } from "@/lib/account/navigation";
import { AccountBottomNav, type AccountBottomItem } from "./account-bottom-nav";
import { AccountIcon } from "./account-icons";
import { AccountProfileMenu } from "./account-profile-menu";
import {CompanyIdentity} from "@/components/workspace/company-identity";

type ShellProps={children:React.ReactNode;companyName:string;companyAddress?:string;hasCompanyLogo?:boolean;companyLogoVersion?:number;userName:string;role:string;isPlusPrimaryAdmin?:boolean;canSwitchWorkspace?:boolean;notifications:number;navigation:AccountNavGroup[];showItems:boolean};
const ROOT_ACCOUNT_PATHS=new Set(["/workspace/account","/workspace/account/dashboard","/workspace/account/projects","/workspace/account/inventory"]);

export function AccountShell({children,companyName,companyAddress,hasCompanyLogo=false,companyLogoVersion,userName,role,isPlusPrimaryAdmin=false,canSwitchWorkspace=false,notifications,navigation,showItems}:ShellProps){
 const pathname=usePathname();
 const isRoot=ROOT_ACCOUNT_PATHS.has(pathname);
 const showProjects=hasAccountNavigationItem(navigation,"Projects","/workspace/account/projects");
 const bottom:AccountBottomItem[]=[{label:"Home",href:"/workspace/account",icon:"home"},{label:"Dashboard",href:"/workspace/account/dashboard",icon:"dashboard"},...(showProjects?[{label:"Projects",href:"/workspace/account/projects",icon:"projects"} as const]:[]),...(showItems?[{label:"Items",href:"/workspace/account/inventory",icon:"items"} as const]:[])];
 return <div className={`account-shell${isRoot?"":" account-inner-shell"}`}>
  {isRoot&&<><header className="account-topbar"><Link className="account-hamburger" href="/workspace/account/menu" aria-label="Open Account menu"><AccountIcon name="menu"/></Link><CompanyIdentity href="/workspace/account" name={companyName} address={companyAddress} hasLogo={hasCompanyLogo} version={companyLogoVersion} className="account-identity workspace-identity"/><div className="account-top-actions">
   <Link aria-label={`${notifications} account notifications`} className="account-icon-button" href="/workspace/account/notifications"><AccountIcon name="bell"/>{notifications>0&&<b>{notifications>99?"99+":notifications}</b>}</Link><AccountProfileMenu userName={userName} role={role} isPlusPrimaryAdmin={isPlusPrimaryAdmin} canSwitchWorkspace={canSwitchWorkspace}/></div></header>
   <div className="account-desktop-nav" aria-label="Account modules">{navigation.map(group=>{const active=group.items.some(item=>pathname===item.href||pathname.startsWith(`${item.href}/`));return <Link key={group.label} href={`/workspace/account/menu#${accountNavSectionId(group.label)}`} aria-current={active?"page":undefined}><AccountText>{group.label}</AccountText></Link>})}</div></>}
  <main className="account-main">{children}</main>
  {isRoot&&<AccountBottomNav items={bottom}/>}
 </div>;
}
export function AccountPageHeader({title,subtitle,action,backHref}:{title:React.ReactNode;subtitle?:React.ReactNode;action?:React.ReactNode;backHref?:string}){return <header className="account-page-header"><div>{backHref&&<Link className="account-page-back" href={backHref} aria-label={typeof title==="string"?`Back from ${title}`:"Back"}>←</Link>}<h1>{typeof title==="string"?<AccountText>{title}</AccountText>:title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{action&&<div className="account-page-action">{action}</div>}</header>}
export function AccountCard({children,className=""}:{children:React.ReactNode;className?:string}){return <section className={`account-card ${className}`}>{children}</section>}
export function AccountEmptyState({title,detail,action}:{title:string;detail:string;action?:React.ReactNode}){return <div className="account-empty"><span className="account-empty-icon" aria-hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 7h16v12H4zM8 7V5h8v2M8 12h8"/></svg></span><strong>{title}</strong><p>{detail}</p>{action}</div>}
