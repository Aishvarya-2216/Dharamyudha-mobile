import { chromium } from 'playwright-core'
import { mkdir, writeFile } from 'node:fs/promises'
const output='docs/beta/gameplay'
await mkdir(output,{recursive:true})
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:874,height:402},deviceScaleFactor:1,hasTouch:true,isMobile:true})
const errors=[];page.on('pageerror',e=>errors.push(e.message))
await page.addInitScript(()=>localStorage.setItem('dharmayudha.settings',JSON.stringify({quality:'ultra',resolution:1,fps:true,sound:false,difficulty:'normal'})))
try {
 await page.goto('http://127.0.0.1:4178/practice.html')
 await page.locator('#home [data-mode="fight"]').tap()
 await page.locator('[data-fighter="rama"]').tap()
 await page.locator('#enter-arena').tap()
 await page.locator('#hud').waitFor({state:'visible',timeout:90000})
 await page.waitForFunction(()=>Number(document.querySelector('#fps').dataset.drawCalls)>0,null,{timeout:90000})
 await page.waitForTimeout(3000)
 await page.screenshot({path:output+'/rama-vs-ravana-ultra.png',scale:'css',timeout:60000})
 // Record the actual canvas with original MediaRecorder timestamps. No simulation time scaling.
 await page.evaluate(()=>{
  const canvas=document.querySelector('canvas')
  const stream=canvas.captureStream(30),capture=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'}),chunks=[]
  window.recording=new Promise(resolve=>{capture.ondataavailable=e=>chunks.push(e.data);capture.onstop=()=>{stream.getTracks().forEach(t=>t.stop());const r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(new Blob(chunks,{type:'video/webm'}))}})
  window.stopRecording=()=>capture.stop()
  window.frameSamples=[];window.captureFrames=true;let last=performance.now()
  const frame=now=>{if(!window.captureFrames)return;window.frameSamples.push(now-last);last=now;requestAnimationFrame(frame)};requestAnimationFrame(frame);capture.start()
 })
 const start=Date.now()
 for(let i=0;i<6;i++){
  await page.keyboard.down(i%2?'KeyA':'KeyD')
  await page.waitForTimeout(350)
  await page.keyboard.up(i%2?'KeyA':'KeyD')
  await page.keyboard.press(i%2?'KeyK':'KeyJ')
  await page.waitForTimeout(1000)
 }
 await page.keyboard.press('KeyI')
 await page.waitForTimeout(2000)
 const media=await page.evaluate(()=>{window.captureFrames=false;window.stopRecording();return window.recording})
 await writeFile(output+'/combat-original-speed.webm',Buffer.from(media.split(',')[1],'base64'))
 const metrics=await page.evaluate(()=>({samples:window.frameSamples,drawCalls:document.querySelector('#fps').dataset.drawCalls,renderSize:document.querySelector('#fps').textContent,fighters:document.querySelector('#fps').dataset.fighters}))
 const samples=metrics.samples.filter(s=>s>0).sort((a,b)=>a-b)
 const report={renderer:'Linux Chromium / SwiftShader software WebGL 2; not iPhone performance',preset:'Ultra, resolution 100%, DPR 1, viewport 874x402',automationWallSeconds:(Date.now()-start)/1000,rafSamples:samples.length,medianFrameMs:samples[Math.floor(samples.length*.5)],p95FrameMs:samples[Math.floor(samples.length*.95)],...metrics,errors}
 delete report.samples
 await writeFile(output+'/performance.json',JSON.stringify(report,null,2)+'\n')
 if(errors.length)throw Error(errors.join('\n'))
 console.log(JSON.stringify(report,null,2))
}finally{await browser.close()}
