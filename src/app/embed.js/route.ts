export async function GET() {
  const script = `(function(){
  var script=document.currentScript;if(!script)return;
  var shop=script.getAttribute('data-chatbot')||script.getAttribute('data-shop');if(!shop||!(/^[a-z0-9-]{1,90}$/).test(shop))return;
  var base=new URL(script.src).origin;
  if(document.querySelector('[data-welcly-widget]'))return;
  fetch(base+'/api/embed/'+shop+'?origin='+encodeURIComponent(location.origin)).then(function(r){if(!r.ok)throw new Error('Origin not enabled');return r.json();}).then(function(data){
    var color=data.brand_color||'#3C5946';var bot=data.bot_name||'Mae';
    var side=data.launcher_position==='left'?'left':'right';
    var host=document.createElement('div');host.setAttribute('data-welcly-widget','');
    host.style.cssText='position:fixed;'+side+':16px;bottom:16px;z-index:2147483000';
    document.body.appendChild(host);
    var root=host.attachShadow({mode:'open'});
    var style=document.createElement('style');
    style.textContent=':host{all:initial}button{font:14px system-ui,sans-serif;cursor:pointer;background:'+color+';color:#FFFFFF;border:0;border-radius:8px;padding:16px 24px;box-shadow:0 4px 24px #20282018;min-height:48px}button:focus-visible{outline:3px solid #202820;outline-offset:4px}button:hover{filter:brightness(0.92)}button[aria-expanded="true"]{padding:12px 24px}section{position:relative;display:flex;flex-direction:column;align-items:'+(side==='left'?'flex-start':'flex-end')+';gap:12px}iframe{width:min(400px,calc(100vw - 32px));height:min(640px,calc(100dvh - 96px));border:1px solid #D5DAD4;border-radius:12px;background:#FFFFFF;box-shadow:0 8px 32px #20282018}iframe[hidden]{display:none}.powered{font:11px system-ui,sans-serif;color:#5C655D;text-decoration:none;margin-top:4px}';
    root.appendChild(style);
    var section=document.createElement('section'),button=document.createElement('button'),frame=document.createElement('iframe');
    frame.id='welcly-frame';frame.title='Chat with '+bot+' at '+data.name;frame.src=base+'/a/'+shop+'?embed=1';frame.hidden=true;frame.referrerPolicy='strict-origin';
    button.type='button';button.textContent='Ask '+bot;button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','welcly-frame');
    function close(){frame.hidden=true;button.textContent='Ask '+bot;button.setAttribute('aria-expanded','false');button.focus();}
    button.onclick=function(){if(!frame.hidden){close();return;}frame.hidden=false;button.textContent='Close '+bot;button.setAttribute('aria-expanded','true');frame.focus();};
    section.addEventListener('keydown',function(e){if(e.key==='Escape')close();});
    section.appendChild(frame);section.appendChild(button);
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
