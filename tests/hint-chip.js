const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:800}});
await p.goto('file://'+require('path').resolve(__dirname,'..','index.html'));await p.click('#btnUnlimited');await p.waitForSelector('#ansInput:not([disabled])');
const a=await p.evaluate(()=>cur.q.answers.filter(a=>a.a.length>8&&a.t<=3)[0].a);
const typo=a.slice(0,2)+a.slice(3);
await p.type('#ansInput',typo,{delay:10});await p.waitForTimeout(600);
console.log(a,'|',typo,'chip:',await p.isVisible('#hintChip'),await p.textContent('#hintChip'));
await p.screenshot({path:require('os').tmpdir()+'/rd-v2-ask.png'});
await p.keyboard.press('Tab');console.log('tab->',await p.inputValue('#ansInput'));
await p.keyboard.press('Enter');await p.waitForSelector('#revealPane:not([hidden])');await p.waitForTimeout(900);
await p.screenshot({path:require('os').tmpdir()+'/rd-v2-reveal.png'});await b.close()})()
