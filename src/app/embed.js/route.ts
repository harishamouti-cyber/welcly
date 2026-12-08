import { weakEtag } from "@/lib/rate-limit";

/**
 * Hovering, focusing or touching the bubble loads the chat window early; the window then wakes
 * the chat server (GET /api/shops/[slug]/chat), so the first question meets a warm server.
 * Product Q&A + FAQPage JSON-LD ([data-welcly-qa]) fetches in PARALLEL with /api/embed/[slug]
 * (zero waterfall), and the script + ETag are hoisted to module scope for 0-allocation 304s.
 */
const EMBED_SCRIPT = `(function(){
var D=document,W=window,L=location,SS=sessionStorage,LS=localStorage,ec=encodeURIComponent,js=JSON.stringify,s=D.currentScript;if(!s)return;
var shop=s.getAttribute('data-chatbot')||s.getAttribute('data-shop');if(!shop||!(/^[a-z0-9-]{1,90}$/).test(shop))return;
var base=new URL(s.src).origin;if(D.querySelector('[data-welcly-widget]'))return;
var el=(t,c,x)=>{var e=D.createElement(t);if(t==='button')e.type=t;if(c)e.className=c;if(x!=null)e.textContent=x;return e;},sa=(e,k,v)=>e.setAttribute(k,v),ap=(p,c)=>p.appendChild(c),rj=r=>r.json(),hd={'Content-Type':'application/json'},api=base+'/api/shops/'+shop,post=(u,b)=>fetch(u,{method:'POST',headers:hd,body:typeof b==='string'?b:js(b),keepalive:true}).catch(()=>{}),so=(u,b)=>fetch(u,{method:'POST',headers:hd,credentials:'same-origin',body:js(b)});
var QA=D.querySelector('[data-welcly-qa]');if(QA)fetch(api+'/product-qa?url='+ec(L.href)).then(r=>r.ok?r.json():null).then(j=>{if(!j||!j.items||!j.items.length)return;ap(QA,el('h2',0,'Questions shoppers asked'));j.items.forEach(i=>{var G=el('details'),S=el('summary'),P=el('p');S.textContent=i.question;P.textContent=i.answer;ap(G,S);ap(G,P);ap(QA,G);});if(j.faq_json_ld){var o=QA.querySelector('script[data-welcly-faq-ld]');if(o)o.remove();var J=el('script');J.type='application/ld+json';sa(J,'data-welcly-faq-ld','1');J.textContent=js(j.faq_json_ld).replace(/</g,'\\u003c');ap(QA,J);}}).catch(()=>{});
fetch(base+'/api/embed/'+shop+'?origin='+ec(L.origin)).then(r=>{if(!r.ok)throw 0;return r.json();}).then(d=>{
var bg=d.brand_color||'#2438A8',ink=d.brand_ink||'#fff',bot=d.bot_name||'Mae',side=d.launcher_position==='left'?'left':'right',dk=d.widget_theme==='dark',ff='system-ui,sans-serif';
var h=el('div');sa(h,'data-welcly-widget','');
h.style.cssText='position:fixed;'+side+':16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:2147483000';
ap(D.body,h);
var rt=h.attachShadow({mode:'open'}),st=el('style');
st.textContent=':host{all:initial}button{font:500 14px/1 '+ff+';cursor:pointer;background:'+bg+';color:'+ink+';border:0;border-radius:999px;padding:14px 20px;box-shadow:0 8px 28px rgb(18 23 51/.18);min-height:46px;transition:transform .2s,filter .2s}button:focus-visible{outline:2px solid #121733;outline-offset:3px}button:hover{filter:brightness(.94);transform:translateY(-1px)}section{position:relative;display:flex;flex-direction:column;align-items:'+(side==='left'?'flex-start':'flex-end')+';gap:10px}iframe{width:min(404px,calc(100vw - 32px));height:min(650px,calc(100dvh - 104px));border:1px solid '+(dk?'#262D4D':'#D8DBE3')+';border-radius:12px;background:'+(dk?'#121733':'#fff')+';box-shadow:0 20px 56px rgb(18 23 51/.18);transition:opacity .22s,transform .22s}iframe[hidden]{display:none;opacity:0;transform:translateY(8px)}.powered{font:11px '+ff+';color:#565C75;text-decoration:none;margin-top:2px}.nudge{font:13px/1.45 '+ff+';background:#fff;color:#121733;border:1px solid #D8DBE3;border-radius:12px;padding:12px 14px;max-width:280px;box-shadow:0 12px 32px rgb(18 23 51/.14);display:flex;gap:8px;align-items:flex-start}.nb{flex:1;min-width:0}.nt{all:unset;cursor:pointer;display:block}.nt:focus-visible{outline:2px solid #121733;outline-offset:2px}.na{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}.nbn{font:500 12px/1 '+ff+';padding:6px 10px;border-radius:8px;min-height:28px;box-shadow:none;text-decoration:none;display:inline-flex;align-items:center;border:1px solid #D8DBE3;background:#F5F6F8;color:#121733;cursor:pointer}.nap{background:'+bg+';color:'+ink+';border-color:transparent}.nc{background:transparent;color:#565C75;padding:0 4px;min-height:auto;box-shadow:none;font-size:16px;line-height:1}@media(max-width:640px){:host([data-open]){left:0!important;right:0!important;bottom:0!important;width:100vw}section[data-open]{width:100vw;gap:0;align-items:stretch}section[data-open] iframe{width:100vw;height:min(88dvh,calc(100dvh - 16px));border-radius:12px 12px 0 0;border:0}section[data-open] .launcher{position:fixed;top:12px;right:12px;min-height:36px;padding:8px 14px;font-size:13px;z-index:2}section[data-open] .powered{display:none}}@media(prefers-reduced-motion:reduce){button,iframe{transition:none}}';
ap(rt,st);
var sec=el('section'),btn=el('button','launcher','Ask '+bot),frame=el('iframe');
var frameSrc=()=>base+'/a/'+shop+'?embed=1&page='+encodeURIComponent(location.href),pm=m=>frame.contentWindow&&frame.contentWindow.postMessage(m,base);
frame.id='welcly-frame';frame.title='Chat with '+bot+' at '+d.name;frame.hidden=true;frame.referrerPolicy='strict-origin';
sa(btn,'aria-expanded','false');sa(btn,'aria-controls','welcly-frame');
var n=null,tagged=null,CK='welcly-cart-'+shop,U=/^[0-9a-f-]{36}$/;
function cart(){var g;try{g=JSON.parse(LS.getItem(CK)||'null');}catch{}if(!g||Date.now()-g.t>2592e5)return;var wc=!window.Shopify&&D.querySelector('.woocommerce,body[class*=woocommerce]'),P=window.Shopify?fetch('/cart.js',{credentials:'same-origin'}).then(rj).then(j=>({platform:'shopify',items:(j.items||[]).map(i=>({title:i.product_title+(i.variant_title?' - '+i.variant_title:''),quantity:i.quantity})),total:j.total_price,currency:j.currency,cart_url:'/cart'})):wc?fetch('/wp-json/wc/store/v1/cart',{credentials:'same-origin'}).then(rj).then(j=>({platform:'woocommerce',items:(j.items||[]).map(i=>({title:i.name,quantity:i.quantity})),total:Number(j.totals&&j.totals.total_price),currency:j.totals&&j.totals.currency_code,cart_url:'/cart/'})):null;if(P)P.then(b=>{b.conversation_id=g.c;var t=js(b);try{if(SS.getItem(CK)===t)return;SS.setItem(CK,t);}catch{}post(api+'/cart',t);}).catch(()=>{});}
(()=>{var m=L.pathname.match(/order-received.(\\d+)/),k=new URLSearchParams(L.search).get('key'),c;try{c=SS.getItem('wc-'+shop);}catch{}if(m&&k&&c)post(api+'/sale',{c,o:m[1],k});})();
var dismiss=()=>{if(n){n.remove();n=null;}try{SS.setItem('welcly-nudge-'+shop,'1');}catch{}},sendPage=()=>{if(frame.src)pm({welclyPageUrl:L.href});};
function openChat(){dismiss();if(!frame.src)frame.src=frameSrc();frame.hidden=false;sa(h,'data-open','');sa(sec,'data-open','');btn.textContent='Close';sa(btn,'aria-expanded','true');frame.focus();sendPage();}
function close(){frame.hidden=true;h.removeAttribute('data-open');sec.removeAttribute('data-open');btn.textContent='Ask '+bot;sa(btn,'aria-expanded','false');btn.focus();}
btn.onclick=()=>frame.hidden?openChat():close();
var warm=()=>{if(!frame.src)frame.src=frameSrc();};['pointerenter','focus','touchstart'].forEach(e=>btn.addEventListener(e,warm,{passive:true}));
sec.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
W.addEventListener('popstate',sendPage);W.addEventListener('hashchange',sendPage);
W.addEventListener('message',e=>{
if(e.origin!==base||!e.data||typeof e.data!=='object')return;
if(e.data.welclyClose){close();return;}var k=e.data.welclyConsent;if(k&&U.test(k)){try{LS.setItem(CK,js({c:k,t:Date.now()}));}catch{}cart();}var c=e.data.welclyChatted;if(c&&U.test(c))try{SS.setItem('wc-'+shop,c);}catch{}if(c&&window.Shopify&&U.test(c)&&tagged!==c){tagged=c;so(L.origin+'/cart/update.js',{attributes:{welcly_chat:c}}).catch(()=>{});}
var add=e.data.welclyAddToCart;
if(add&&/^[0-9]+$/.test(String(add.variantId||''))){var vid=String(add.variantId);so(L.origin+'/cart/add.js',{items:[{id:Number(vid),quantity:1}]}).then(r=>pm({welclyCartResult:{variantId:vid,ok:r.ok}})).catch(()=>pm({welclyCartResult:{variantId:vid,ok:false}}));}});
ap(sec,frame);ap(sec,btn);
var E=d.proactive_enabled;if(E||d.leave_offer){var P=L.pathname,K='welcly-nudge-'+shop,Q=!E?'':/\\/(checkout|cart)\\b/i.test(P)?'Questions about delivery or returns before you check out?':/\\/(pricing|plans?)\\b/i.test(P)?'Questions about prices or plans?':/\\/products?\\//i.test(P)?(d.proactive_message||'Questions about sizing or delivery for this item?'):'',ping=k=>post(api+'/events',{kind:k});function nudge(t,o){try{if(!t||!frame.hidden||n||SS.getItem(K))return;SS.setItem(K,'1');}catch{return;}n=el('div','nudge');sa(n,'role','status');var b=el('div','nb'),m=el('button','nt',t);m.onclick=openChat;ap(b,m);if(o&&d.leave_offer_code){ping('offer_shown');var a=el('div','na'),cp=el('button','nbn','Copy code');cp.onclick=()=>{ping('offer_copied');navigator.clipboard&&navigator.clipboard.writeText(d.leave_offer_code).then(()=>{cp.textContent='Copied!';}).catch(()=>{});};ap(a,cp);var au=d.leave_offer_apply_url||(window.Shopify?'https://'+L.host+'/discount/'+ec(d.leave_offer_code)+'?redirect=/cart':null);if(au&&/^https:\\/\\//i.test(au)){var A=el('a','nbn nap','Apply to cart');A.href=au;A.onclick=()=>ping('offer_clicked');ap(a,A);}ap(b,a);}var x=el('button','nc','×');sa(x,'aria-label','Dismiss');x.onclick=dismiss;ap(n,b);ap(n,x);sec.insertBefore(n,btn);}if(Q)setTimeout(()=>nudge(Q,0),12000);var O=' I answer from this shop’s own pages.',B=d.leave_offer||'Before you go: any questions?'+O,F=Boolean(d.leave_offer);D.addEventListener('mouseout',e=>{if(!e.relatedTarget&&e.clientY<=0)nudge(B,F);});var y=scrollY,t=Date.now(),deep=0;addEventListener('scroll',()=>{var Y=scrollY,T=Date.now();if(Y>(D.documentElement.scrollHeight-innerHeight)*.3)deep=1;if(deep&&y-Y>innerHeight*.5&&T-t<700)nudge(B,F);if(T-t>700||Y>y){y=Y;t=T;}},{passive:true});var away=0;if(E)D.addEventListener('visibilitychange',()=>{if(D.hidden)away=Date.now();else if(away&&Date.now()-away>3000)nudge('Welcome back. Any questions before you decide?'+O,0);});}
if(d.show_powered_by!==false){var p=el('a','powered','Powered by Welcly');p.href=base;p.target='_blank';p.rel='noopener';ap(sec,p);}
ap(rt,sec);cart();
}).catch(()=>{console.warn('Welcly: domain not enabled in chatbot settings.');});
})();`;

const EMBED_ETAG = weakEtag(EMBED_SCRIPT);
const EMBED_HEADERS = {
  "Content-Type": "application/javascript; charset=utf-8",
  "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
  "Access-Control-Allow-Origin": "*",
  ETag: EMBED_ETAG,
};

export async function GET(): Promise<Response>;
export async function GET(req: Request): Promise<Response>;
export async function GET(req?: Request): Promise<Response> {
  if (req?.headers?.get("if-none-match") === EMBED_ETAG) {
    return new Response(null, { status: 304, headers: EMBED_HEADERS });
  }
  return new Response(EMBED_SCRIPT, { headers: EMBED_HEADERS });
}
