import { chromium } from 'playwright-core'
import { mkdir, writeFile } from 'node:fs/promises'
const output='docs/beta/authored-ultimates'
await mkdir(output,{recursive:true})
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:680,height:420}})
 const errors=[];page.on('console',message=>{if(message.text().startsWith('Ultimate attempt'))console.log(message.text())});page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:3001/tools/beta/ultimate-harness.html')
 await page.locator('#start').click()
 await page.waitForFunction(()=>window.done,null,{timeout:900000})
 const report=await page.evaluate(()=>window.report);report.errors.push(...errors);report.passed&&=errors.length===0
 await writeFile(output+'/results.json',JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1
}finally{await browser.close()}
