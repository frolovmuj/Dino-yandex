import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const out='output/playgama/ad-diagnosis';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'ru-RU'});
const page=await context.newPage();const errors=[],ads=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250));});
page.on('response',r=>{if(/advert|adstag|sdk|bridge/i.test(r.url()))ads.push({url:r.url().split('?')[0],status:r.status()});});
try{
 await page.goto(process.env.GAME_URL,{waitUntil:'domcontentloaded'});
 await page.waitForTimeout(9000);
 const frames=[];
 for(const frame of page.frames()){
  const data=await frame.evaluate(()=>{
   const b=window.bridge;if(!b)return{bridge:false,title:document.title};
   return {bridge:true,initialized:b.isInitialized,version:b.gameVersion,platform:b.platform.id,
    rewardedSupported:b.advertisement.isRewardedSupported,rewardedState:b.advertisement.rewardedState,
    interstitialSupported:b.advertisement.isInterstitialSupported,interstitialState:b.advertisement.interstitialState,
    sdkType:typeof b.platform.sdk,sdkKeys:b.platform.sdk?Object.keys(b.platform.sdk).slice(0,30):[],
    start:document.querySelector('#start')?.disabled,shopAd:document.querySelector('#shop-ad')?.outerHTML,
    phase:document.body.dataset.phase};
  }).catch(e=>({error:e.message}));frames.push({url:frame.url().split('?')[0],...data});
 }
 await page.screenshot({path:out+'/live.png'});
 const report={frames,errors,ads};await writeFile(out+'/live.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
