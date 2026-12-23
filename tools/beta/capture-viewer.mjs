import { chromium } from 'playwright-core'
import { mkdir, writeFile } from 'node:fs/promises'
const output='docs/beta/character-views'
await mkdir(output,{recursive:true})
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1000,height:720}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:4178/')
 await page.locator('#viewer-status').waitFor({state:'hidden',timeout:90000})
 await page.locator('#quality').selectOption('high')
 for(const view of ['front','side','rear','face']){
  await page.locator(`[data-view="${view}"]`).click()
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  await page.screenshot({path:`${output}/${view}.png`,timeout:60000})
 }
 await writeFile(output+'/results.json',JSON.stringify({renderer:'Linux Chromium / SwiftShader WebGL 2',asset:'rama-mobile.glb',views:['front','side','rear','face'],errors,passed:errors.length===0},null,2)+'\n')
 if(errors.length)throw Error(errors.join('\n'))
 console.log('Captured front, side, rear and face of optimized Rama in the existing viewer')
}finally{await browser.close()}
