import { chromium } from 'playwright-core'
import { mkdir, writeFile } from 'node:fs/promises'
const output = 'docs/beta/rendered-endurance'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] })
const page = await browser.newPage({ viewport: { width: 680, height: 420 } })
const errors = []
page.on('pageerror', error => errors.push(error.message))
const session = await page.context().newCDPSession(page)
try {
 await page.goto('http://127.0.0.1:3000/tools/beta/rendered-harness.html')
 await page.locator('#start').click()
 let collected=0
 const heaps=[]
 while(!await page.evaluate(()=>Boolean(window.done))) {
   await page.waitForTimeout(1000)
   const count=await page.evaluate(()=>window.completed??0)
   if(count>=collected+5&&await page.evaluate(()=>Boolean(window.checkpoint))){await session.send('HeapProfiler.collectGarbage');const heap=await page.evaluate(()=>performance.memory?.usedJSHeapSize);heaps.push({completed:count,heap});collected=count;await page.evaluate(()=>window.resume());console.log('Rendered matches',count)}
 }
 const report=await page.evaluate(()=>window.report)
 report.browser='Linux Chromium / SwiftShader software WebGL 2'
 report.errors.push(...errors)
 report.heapAfterGC=heaps
 const values=heaps.filter(s=>s.completed>=10).map(s=>s.heap)
 report.retainedHeapGrowthBytes=values.length?Math.max(...values)-Math.min(...values):null
 await session.send('HeapProfiler.collectGarbage')
 report.heapAfterDisposal=await page.evaluate(()=>performance.memory?.usedJSHeapSize)
 report.passed&&=report.matches.length===50&&report.errors.length===0&&report.retainedHeapGrowthBytes<50*1024*1024
 await page.screenshot({path:output+'/final.png'})
 await writeFile(output+'/results.json',JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({passed:report.passed,completed:report.matches.length,errors:report.errors,heapGrowth:report.retainedHeapGrowthBytes,audio:report.audio}))
 if(!report.passed)process.exitCode=1
}finally{await browser.close()}
