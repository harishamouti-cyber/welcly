import {NextRequest,NextResponse} from 'next/server';
import {getShop} from '@/lib/store';
export async function proxy(req:NextRequest){
  const response=NextResponse.next();const slug=req.nextUrl.pathname.split('/')[2];
  let ancestors="'self'";
  try{const shop=await getShop(slug);if(shop)ancestors+=` ${new URL(shop.site_url).origin}`;}catch{ /* Fail closed to same-origin framing. */ }
  response.headers.set('Content-Security-Policy',`frame-ancestors ${ancestors}`);
  return response;
}
export const config={matcher:['/a/:path*']};
