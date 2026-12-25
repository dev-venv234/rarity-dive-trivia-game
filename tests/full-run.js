const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch();const path=require('path'),os=require('os'),fs=require('fs');const url='file://'+path.resolve(__dirname,'..','index.html');const OUT=fs.mkdtempSync(path.join(os.tmpdir(),'rd-'));
const errs=[],warns=[],net=[];
let p=await b.newPage({viewport:{width:1280,height:800}});
p.on('pageerror',e=>errs.push(e.message));
p.on('console',async m=>{const t=m.text();if(/validator/.test(t))warns.push(t);if(m.type()==='error'||m.type()==='warning')warns.push(m.type()+': '+t.slice(0,160))});
p.on('request',r=>{if(!/^(file|data):/.test(r.url()))net.push(r.url())});
await p.goto(url);await p.waitForTimeout(600);
// expand validator group by re-running with console capture
const v=await p.evaluate(()=>{const out=[];const o={error:console.error,warn:console.warn,info:console.info};
 console.error=(...a)=>out.push('E '+a.join(' '));console.warn=(...a)=>out.push('W '+a.join(' '));console.info=(...a)=>out.push('I '+a.join(' '));
 validateBank();Object.assign(console,o);return out});
console.log('VALIDATOR:\n'+v.join('\n').slice(0,3000));
console.log('prompts',await p.evaluate(()=>VALID_QS.length));
// scoring math
console.log(JSON.stringify(await p.evaluate(()=>[
 scoreAnswer(1,false,20000,[]), scoreAnswer(3,false,10000,[]), scoreAnswer(3,false,0,[{t:3},{t:4}]), scoreAnswer(6,false,20000,[{t:3},{t:4},{t:5},{t:6},{t:3}]), scoreAnswer(4,true,10000,[{t:1}]), scoreAnswer(0,false,5000,[{t:5}])
])));
// matcher on new prompts
console.log((await p.evaluate(()=>{const t=(id,i)=>{const q=VALID_QS.find(x=>x.id===id);const m=matchAnswer(q,i);return id+' | '+i+' -> '+(m?m.ans.a+' t'+m.ans.t+(m.fuzzy?'~':''):'null')};
 return [t('misc-pokemon','pikachuu'),t('misc-pokemon','charzard'),t('his-monarchs','henry 8'),t('his-monarchs','henry the eighth'),t('his-monarchs','queen elizabeth'),t('his-shakespeare','hamlet'),t('his-shakespeare','midsummer nights dream'),t('geo-rivers','nile river'),t('geo-us-states','california state'),t('geo-us-states','washington dc'),t('spo-nfl','cowboys'),t('spo-nfl','houston oilers'),t('car-porsche','porsche 911'),t('car-porsche','911 gt3'),t('car-chevrolet','chevy corvette'),t('misc-video-games','minecraft'),t('misc-video-games','mario'),t('mus-rock-bands','the beatles'),t('mus-rock-bands','acdc'),t('ani-dinosaurs','t rex'),t('sci-scientists','einstein'),t('misc-superheroes','spiderman'),t('food-vegetables','brocoli')].join('\n')})));
// full daily with real answers of tier 3+ to exercise streak
await p.click('#btnDaily');
for(let i=0;i<7;i++){
  await p.waitForSelector('#ansInput:not([disabled])');
  const a=await p.evaluate(()=>{const c=cur.q.answers.filter(a=>a.t===3||a.t===4);return c[Math.floor(c.length/2)].a});
  await p.fill('#ansInput',a);await p.keyboard.press('Enter');
  await p.waitForSelector('#revealPane:not([hidden])');await p.waitForTimeout(700);
  if(i===2)await p.screenshot({path:OUT+'/v3-reveal.png'});
  console.log(i,a,'|',(await p.textContent('#verdict')).replace(/\s+/g,' ').slice(0,110));
  await p.waitForTimeout(300);await p.click('#btnNext');
}
await p.waitForSelector('#s-end.active');await p.waitForTimeout(1300);
await p.screenshot({path:OUT+'/v3-end.png'});
console.log('END',await p.textContent('#endScore'),await p.textContent('#endZone'),await p.textContent('#endGrid'));
await p.click('#btnEndHome');await p.waitForTimeout(200);
await p.click('#btnStats');await p.waitForTimeout(400);await p.screenshot({path:OUT+'/v3-stats.png'});
await p.close();
// phone
p=await b.newPage({viewport:{width:390,height:780},deviceScaleFactor:2});
p.on('pageerror',e=>errs.push('phone:'+e.message));
await p.goto(url);await p.click('#btnUnlimited');await p.waitForSelector('#ansInput:not([disabled])');
const a2=await p.evaluate(()=>cur.q.answers.find(a=>a.t===5).a);await p.fill('#ansInput',a2);await p.keyboard.press('Enter');
await p.waitForSelector('#revealPane:not([hidden])');await p.waitForTimeout(900);await p.screenshot({path:OUT+'/v3-phone-reveal.png'});
console.log('hscroll',await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
await p.close();
// blocked storage
const c=await b.newContext();const p3=await c.newPage();await p3.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})});
p3.on('pageerror',e=>errs.push('blocked:'+e.message));await p3.goto(url);await p3.click('#btnUnlimited');await p3.waitForSelector('#ansInput:not([disabled])');
await p3.fill('#ansInput','zzzz');await p3.keyboard.press('Enter');await p3.waitForSelector('#revealPane:not([hidden])');
console.log('blocked ok');
console.log('ERRS',JSON.stringify(errs),'NET',JSON.stringify(net));
await b.close()})();
