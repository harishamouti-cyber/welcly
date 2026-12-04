/** Hovering, focusing or touching the bubble loads the chat window early; the window then wakes
 * the chat server (GET /api/shops/[slug]/chat), so the first question meets a warm server. */
export async function GET() {
  const script = `(function(){
var s=document.currentScript;if(!s)return;
var shop=s.getAttribute('data-chatbot')||s.getAttribute('data-shop');if(!shop||!(/^[a-z0-9-]{1,90}$/).test(shop))return;
var base=new URL(s.src).origin;if(document.querySelector('[data-welcly-widget]'))return;
fetch(base+'/api/embed/'+shop+'?origin='+encodeURIComponent(location.origin)).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(d){
var bg=d.brand_color||'#2438A8',ink=d.brand_ink||'#FFFFFF',bot=d.bot_name||'Mae',side=d.launcher_position==='left'?'left':'right',dk=d.widget_theme==='dark';
var h=document.createElement('div');h.setAttribute('data-welcly-widget','');
h.style.cssText='position:fixed;'+side+':16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:2147483000';
document.body.appendChild(h);
var rt=h.attachShadow({mode:'open'}),st=document.createElement('style');
st.textContent=':host{all:initial}button{font:500 14px/1 system-ui,-apple-system,sans-serif;cursor:pointer;background:'+bg+';color:'+ink+';border:0;border-radius:999px;padding:14px 20px;box-shadow:0 8px 28px rgb(18 23 51/.18);min-height:46px;transition:transform .2s,filter .2s}button:focus-visible{outline:2px solid #121733;outline-offset:3px}button:hover{filter:brightness(.94);transform:translateY(-1px)}section{position:relative;display:flex;flex-direction:column;align-items:'+(side==='left'?'flex-start':'flex-end')+';gap:10px}iframe{width:min(404px,calc(100vw - 32px));height:min(650px,calc(100dvh - 104px));border:1px solid '+(dk?'#262D4D':'#D8DBE3')+';border-radius:12px;background:'+(dk?'#121733':'#FFFFFF')+';box-shadow:0 20px 56px rgb(18 23 51/.18);transition:opacity .22s,transform .22s}iframe[hidden]{display:none;opacity:0;transform:translateY(8px)}.powered{font:11px system-ui,sans-serif;color:#565C75;text-decoration:none;margin-top:2px}.nudge{font:13px/1.45 system-ui,sans-serif;background:#FFFFFF;color:#121733;border:1px solid #D8DBE3;border-radius:12px;padding:12px 14px;max-width:268px;box-shadow:0 12px 32px rgb(18 23 51/.14);display:flex;gap:8px;align-items:flex-start}.nudge-text{all:unset;cursor:pointer;flex:1}.nudge-text:focus-visible{outline:2px solid #121733;outline-offset:2px}.nudge-close{background:transparent;color:#565C75;padding:0 4px;min-height:auto;box-shadow:none;font-size:16px;line-height:1}@media(max-width:640px){:host([data-open]){left:0!important;right:0!important;bottom:0!important;width:100vw}section[data-open]{width:100vw;gap:0;align-items:stretch}section[data-open] iframe{width:100vw;height:min(88dvh,calc(100dvh - 16px));border-radius:12px 12px 0 0;border:0}section[data-open] .launcher{position:fixed;top:12px;right:12px;min-height:36px;padding:8px 14px;font-size:13px;z-index:2}section[data-open] .powered{display:none}}@media(prefers-reduced-motion:reduce){button,iframe{transition:none}}';
rt.appendChild(st);
var sec=document.createElement('section'),btn=document.createElement('button'),frame=document.createElement('iframe');
function frameSrc(){return base+'/a/'+shop+'?embed=1&page='+encodeURIComponent(location.href);}
frame.id='welcly-frame';frame.title='Chat with '+bot+' at '+d.name;frame.hidden=true;frame.referrerPolicy='strict-origin';
btn.type='button';btn.className='launcher';btn.textContent='Ask '+bot;btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-controls','welcly-frame');
var n=null,tagged=null,CK='welcly-cart-'+shop;function cart(){var g;try{g=JSON.parse(localStorage.getItem(CK)||'null');}catch(x){}if(!g||Date.now()-g.t>2592e5)return;var W=!window.Shopify&&document.querySelector('.woocommerce,body[class*=woocommerce]'),P=window.Shopify?fetch('/cart.js',{credentials:'same-origin'}).then(function(r){return r.json();}).then(function(j){return{platform:'shopify',items:(j.items||[]).map(function(i){return{title:i.product_title+(i.variant_title?' - '+i.variant_title:''),quantity:i.quantity};}),total:j.total_price,currency:j.currency,cart_url:'/cart'};}):W?fetch('/wp-json/wc/store/v1/cart',{credentials:'same-origin'}).then(function(r){return r.json();}).then(function(j){return{platform:'woocommerce',items:(j.items||[]).map(function(i){return{title:i.name,quantity:i.quantity};}),total:Number(j.totals&&j.totals.total_price),currency:j.totals&&j.totals.currency_code,cart_url:'/cart/'};}):null;if(P)P.then(function(b){b.conversation_id=g.c;var t=JSON.stringify(b);try{if(sessionStorage.getItem(CK)===t)return;sessionStorage.setItem(CK,t);}catch(x){}fetch(base+'/api/shops/'+shop+'/cart',{method:'POST',body:t,keepalive:true}).catch(function(){});}).catch(function(){});}
(function(){var m=location.pathname.match(/order-received.(\\d+)/),k=new URLSearchParams(location.search).get('key'),c;try{c=sessionStorage.getItem('wc-'+shop);}catch(x){}if(m&&k&&c)fetch(base+'/api/shops/'+shop+'/sale',{method:'POST',body:JSON.stringify({c:c,o:m[1],k:k}),keepalive:true}).catch(function(){});})();
function dismiss(){if(n){n.remove();n=null;}try{sessionStorage.setItem('welcly-nudge-'+shop,'1');}catch(e){}}
function sendPage(){if(frame.src&&frame.contentWindow)frame.contentWindow.postMessage({welclyPageUrl:location.href},base);}
function openChat(){dismiss();if(!frame.src)frame.src=frameSrc();frame.hidden=false;h.setAttribute('data-open','');sec.setAttribute('data-open','');btn.textContent='Close';btn.setAttribute('aria-expanded','true');frame.focus();sendPage();}
function close(){frame.hidden=true;h.removeAttribute('data-open');sec.removeAttribute('data-open');btn.textContent='Ask '+bot;btn.setAttribute('aria-expanded','false');btn.focus();}
btn.onclick=function(){if(!frame.hidden){close();return;}openChat();};
function warm(){if(!frame.src)frame.src=frameSrc();}['pointerenter','focus','touchstart'].forEach(function(e){btn.addEventListener(e,warm,{passive:true});});
sec.addEventListener('keydown',function(e){if(e.key==='Escape')close();});
window.addEventListener('popstate',sendPage);window.addEventListener('hashchange',sendPage);
window.addEventListener('message',function(e){
if(e.origin!==base||!e.data||typeof e.data!=='object')return;
if(e.data.welclyClose){close();return;}var k=e.data.welclyConsent;if(k&&/^[0-9a-f-]{36}$/.test(k)){try{localStorage.setItem(CK,JSON.stringify({c:k,t:Date.now()}));}catch(x){}cart();}var c=e.data.welclyChatted;if(c&&/^[0-9a-f-]{36}$/.test(c))try{sessionStorage.setItem('wc-'+shop,c);}catch(x){}if(c&&window.Shopify&&/^[0-9a-f-]{36}$/.test(c)&&tagged!==c){tagged=c;fetch(location.origin+'/cart/update.js',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({attributes:{welcly_chat:c}})}).catch(function(){});}
var add=e.data.welclyAddToCart;
if(add&&/^[0-9]+$/.test(String(add.variantId||''))){
var vid=String(add.variantId);
fetch(location.origin+'/cart/add.js',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},credentials:'same-origin',body:JSON.stringify({items:[{id:Number(vid),quantity:1}]})}).then(function(r){
if(frame.contentWindow)frame.contentWindow.postMessage({welclyCartResult:{variantId:vid,ok:r.ok}},base);
}).catch(function(){if(frame.contentWindow)frame.contentWindow.postMessage({welclyCartResult:{variantId:vid,ok:false}},base);});
}});
sec.appendChild(frame);sec.appendChild(btn);
var E=d.proactive_enabled;if(E||d.leave_offer){var P=location.pathname,K='welcly-nudge-'+shop,Q=!E?'':/\\/(checkout|cart)\\b/i.test(P)?'Questions about delivery or returns before you check out?':/\\/(pricing|plans?)\\b/i.test(P)?'Questions about prices or plans?':/\\/products?\\//i.test(P)?(d.proactive_message||'Questions about sizing or delivery for this item?'):'';function nudge(t){try{if(!t||!frame.hidden||n||sessionStorage.getItem(K))return;sessionStorage.setItem(K,'1');}catch(e){return;}n=document.createElement('div');n.className='nudge';n.setAttribute('role','status');var m=document.createElement('button');m.type='button';m.className='nudge-text';m.textContent=t;m.onclick=openChat;var x=document.createElement('button');x.type='button';x.className='nudge-close';x.setAttribute('aria-label','Dismiss');x.textContent='×';x.onclick=dismiss;n.appendChild(m);n.appendChild(x);sec.insertBefore(n,btn);}if(Q)setTimeout(function(){nudge(Q);},12000);var O=' I answer from this shop’s own pages.',B=d.leave_offer||'Before you go: any questions?'+O;document.addEventListener('mouseout',function(e){if(!e.relatedTarget&&e.clientY<=0)nudge(B);});var y=scrollY,t=Date.now(),deep=0;addEventListener('scroll',function(){var Y=scrollY,T=Date.now();if(Y>(document.documentElement.scrollHeight-innerHeight)*.3)deep=1;if(deep&&y-Y>innerHeight*.5&&T-t<700)nudge(B);if(T-t>700||Y>y){y=Y;t=T;}},{passive:true});var away=0;if(E)document.addEventListener('visibilitychange',function(){if(document.hidden)away=Date.now();else if(away&&Date.now()-away>3000)nudge('Welcome back. Any questions before you decide?'+O);});}
if(d.show_powered_by!==false){var p=document.createElement('a');p.className='powered';p.href=base;p.target='_blank';p.rel='noopener';p.textContent='Powered by Welcly';sec.appendChild(p);}
rt.appendChild(sec);cart();var Q=document.querySelector('[data-welcly-qa]');if(Q)fetch(base+'/api/shops/'+shop+'/product-qa?url='+encodeURIComponent(location.href)).then(function(r){return r.ok?r.json():null;}).then(function(j){if(!j||!j.items||!j.items.length)return;var H=document.createElement('h2');H.textContent='Questions shoppers asked';Q.appendChild(H);j.items.forEach(function(i){var D=document.createElement('details'),S=document.createElement('summary'),P=document.createElement('p');S.textContent=i.question;P.textContent=i.answer;D.appendChild(S);D.appendChild(P);Q.appendChild(D);});}).catch(function(){});
}).catch(function(){console.warn('Welcly: domain not enabled in chatbot settings.');});
})();`;
  return new Response(script, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
