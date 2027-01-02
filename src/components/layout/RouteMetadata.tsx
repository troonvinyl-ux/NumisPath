import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
const TITLES:Record<string,string>={'/':'Your collection. Beautifully organised.','/register':'Register','/auth/callback':'Confirm email','/auth/recovery':'Recover password','/login':'Log in','/forgot-password':'Password recovery','/reset-password':'Reset password','/transfer':'Collection Transfer','/privacy':'Privacy information','/terms':'Terms of use','/support':'Support','/shop':'Coin shop & collector showcase','/tools':'Free coin collecting tools','/live':'Production readiness','/status':'Release status','/opportunities':'Opportunities — buy smarter'};
export default function RouteMetadata(){
 const {pathname}=useLocation();
 useEffect(()=>{
  document.title='NumisPath — '+(TITLES[pathname]||(pathname.startsWith('/shop/')?'Coin details':'Your coin collecting companion'));
  const canonical=document.querySelector<HTMLLinkElement>('link[rel="canonical"]');if(canonical)canonical.href='https://numispath.com'+pathname;
  const robots=document.createElement('meta');robots.name='robots';robots.content=/^\/(?:sell-your-collection|opportunities|ebay|seller|commerce|orders|reports|app|studio|auth|register|login|forgot-password|reset-password|transfer|status|live)(?:\/|$)/.test(pathname)?'noindex,nofollow':'index,follow';document.head.append(robots);
  return()=>robots.remove();
 },[pathname]);
 return null;
}

