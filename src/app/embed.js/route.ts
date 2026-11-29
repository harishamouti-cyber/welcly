export async function GET() {
  const script = `(function(){
  var script=document.currentScript;if(!script)return;
  var shop=script.getAttribute('data-chatbot')||script.getAttribute('data-shop');if(!shop||!(/^[a-z0-9-]{1,90}$/).test(shop))return;
  var base=new URL(script.src).origin;
  if(document.querySelector('[data-welcly-widget]'))return;
  fetch(base+'/api/embed/'+shop+'?origin='+encodeURIComponent(location.origin)).then(function(r){if(!r.ok)throw new Error('Origin not enabled');return r.json();}).then(function(data){
    var color=data.brand_color||'#2438A8';var bot=data.bot_name||'Mae';
    var side=data.launcher_position==='left'?'left':'right';
    var host=document.createElement('div');host.setAttribute('data-welcly-widget','');
    host.style.cssText='position:fixed;'+side+':16px;bottom:16px;z-index:2147483000';
    document.body.appendChild(host);
    var root=host.attachShadow({mode:'open'});
    var style=document.createElement('style');
    style.textContent=':host{all:initial}button{font:14px system-ui,sans-serif;cursor:pointer;background:'+color+';color:#FFFFFF;border:0;border-radius:8px;padding:16px 24px;box-shadow:0 4px 24px #20282018;min-height:48px}button:focus-visible{outline:3px solid #202820;outline-offset:4px}button:hover{filter:brightness(0.92)}button[aria-expanded="true"]{padding:12px 24px}section{position:relative;display:flex;flex-direction:column;align-items:'+(side==='left'?'flex-start':'flex-end')+';gap:12px}iframe{width:min(400px,calc(100vw - 32px));height:min(640px,calc(100dvh - 96px));border:1px solid #D5DAD4;border-radius:12px;background:#FFFFFF;box-shadow:0 8px 32px #20282018}iframe[hidden]{display:none}.powered{font:11px system-ui,sans-serif;color:#5C655D;text-decoration:none;margin-top:4px}.nudge{font:13px/1.4 system-ui,sans-serif;background:#FFFFFF;color:#121733;border:1px solid #D8DBE3;border-radius:12px;padding:12px 14px;max-width:260px;box-shadow:0 8px 24px #12173318;display:flex;gap:8px;align-items:flex-start}.nudge-close{background:transparent;color:#565C75;padding:0 4px;min-height:auto;box-shadow:none;font-size:16px;line-height:1}';
    root.appendChild(style);
    var section=document.createElement('section'),button=document.createElement('button'),frame=document.createElement('iframe');
    function frameSrc(){return base+'/a/'+shop+'?embed=1&page='+encodeURIComponent(location.href);}
    var frameUrl=frameSrc();
    frame.id='welcly-frame';frame.title='Chat with '+bot+' at '+data.name;frame.hidden=true;frame.referrerPolicy='strict-origin';
    button.type='button';button.textContent='Ask '+bot;button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','welcly-frame');
    var nudge=null;
    function dismissNudge(){if(nudge){nudge.remove();nudge=null;}try{sessionStorage.setItem('welcly-nudge-'+shop,'1');}catch(e){}}
    function openChat(){dismissNudge();if(!frame.src)frame.src=frameSrc();frame.hidden=false;button.textContent='Close '+bot;button.setAttribute('aria-expanded','true');frame.focus();}
    function close(){frame.hidden=true;button.textContent='Ask '+bot;button.setAttribute('aria-expanded','false');button.focus();}
    button.onclick=function(){if(!frame.hidden){close();return;}openChat();};
    section.addEventListener('keydown',function(e){if(e.key==='Escape')close();});
    section.appendChild(frame);section.appendChild(button);
    if(data.proactive_enabled&&/\/products?\//i.test(location.pathname)){try{if(!sessionStorage.getItem('welcly-nudge-'+shop)){setTimeout(function(){if(!frame.hidden||sessionStorage.getItem('welcly-nudge-'+shop))return;nudge=document.createElement('div');nudge.className='nudge';var msg=document.createElement('span');msg.textContent=data.proactive_message||'Questions about sizing or shipping for this item?';msg.style.cursor='pointer';msg.onclick=openChat;var x=document.createElement('button');x.type='button';x.className='nudge-close';x.setAttribute('aria-label','Dismiss');x.textContent='×';x.onclick=dismissNudge;nudge.appendChild(msg);nudge.appendChild(x);section.insertBefore(nudge,button);sessionStorage.setItem('welcly-nudge-'+shop,'1');},12000);}}catch(e){}}
    if(data.show_powered_by!==false){var powered=document.createElement('a');powered.className='powered';powered.href=base;powered.target='_blank';powered.rel='noopener';powered.textContent='Powered by Welcly';section.appendChild(powered);}
    root.appendChild(section);
  }).catch(function(){console.warn('Welcly: this chatbot is not enabled on this website. Add the domain in the chatbot settings.');});
})();`;
  return new Response(script, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
