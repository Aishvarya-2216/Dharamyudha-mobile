import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { writeFile } from 'node:fs/promises'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:640,height:360},isMobile:true,hasTouch:true})
const report={renderer:'Linux software WebGL 2',errors:[],passed:false}
page.on('pageerror',e=>report.errors.push(e.message))
await page.addInitScript(()=>localStorage.setItem('dharmayudha.settings',JSON.stringify({quality:'low',resolution:.55,sound:false,fps:true})))
try{
 await page.goto('http://127.0.0.1:4178/practice.html')
 await page.locator('#home [data-mode="practice"]').tap()
 await page.locator('#enter-arena').tap()
 await page.locator('#hud').waitFor({state:'visible',timeout:90000})
 await page.waitForFunction(()=>document.querySelector('#fps').dataset.fighters?.includes('Fighting Idle'),null,{timeout:60000})
 const health=await page.locator('#enemy-health').getAttribute('aria-valuenow')
 await page.evaluate(()=>{window.glLoss=document.querySelector('#arena').getContext('webgl2').getExtension('WEBGL_lose_context');if(!window.glLoss)throw Error('No loss extension');window.glLoss.loseContext()})
 await page.locator('#reload-arena').waitFor({state:'visible'})
 assert.equal(await page.locator('#resume').isDisabled(),true)
 await page.evaluate(()=>window.glLoss.restoreContext())
 await page.waitForFunction(()=>!document.querySelector('#resume').disabled,null,{timeout:90000})
 assert.equal(await page.locator('#enemy-health').getAttribute('aria-valuenow'),health)
 await page.locator('#resume').tap()
 await page.locator('#pause-view').waitFor({state:'hidden'})
 await page.locator('#enemy-health').evaluate(e=>{window.minimumHealth=100;new MutationObserver(()=>{window.minimumHealth=Math.min(window.minimumHealth,Number(e.getAttribute('aria-valuenow')))}).observe(e,{attributeFilter:['aria-valuenow']})})
 await page.locator('[data-action="special"]').tap()
 await page.waitForFunction(()=>window.minimumHealth<=80,null,{timeout:90000})
 assert.deepEqual(report.errors,[])
 await page.screenshot({path:'docs/beta/context-restored.png',timeout:60000})
 report.pausedOnLoss=true;report.healthPreserved=true;report.ultimateDamageAfterRestore=await page.evaluate(()=>window.minimumHealth);report.passed=true
}catch(error){report.errors.push(error.stack);report.telemetry=await page.evaluate(()=>({minimumHealth:window.minimumHealth,presentation:document.querySelector('#fps')?.dataset.fighters})).catch(()=>null);process.exitCode=1}
finally{await writeFile('docs/beta/context-recovery.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));await browser.close()}
