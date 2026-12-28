import {launch} from './abrir.mjs'
import fs from 'fs'
fs.rmSync('/tmp/fdata',{recursive:true,force:true})
const {app,w}=await launch('/tmp/out/nota.txt'); const W=t=>w.waitForTimeout(t); await W(5000);console.log(await w.locator('.toast').allInnerTexts(),await w.locator('.tab').count());console.log(await w.locator('.toast').allInnerTexts(),await w.locator('.tab').count());await w.screenshot({path:'/tmp/s0.png'})
let f=await (await w.locator('#docs iframe').last().elementHandle()).contentFrame(); const tx=()=>f.evaluate(()=>[...document.querySelectorAll('.ts-para')].map(e=>e.innerText).join('|')+' // foco '+document.activeElement.className+' '+document.activeElement.tagName+' '+document.hasFocus())
console.log('0',await tx()); await w.keyboard.press('Control+End'); await w.keyboard.type('X'); await W(300); console.log('sin clic',await tx())
const b=await w.locator('#docs iframe').boundingBox(); await w.mouse.click(b.x+500,b.y+400); await W(300); await w.keyboard.type('Y'); await W(300); console.log('clic abajo',await tx())
await w.keyboard.press('Enter'); await w.keyboard.type('Z'); await W(300); console.log('intro',await tx())
await f.locator('[data-item=btn-linkedStyles]').first().click(); await W(400); await w.screenshot({path:'/tmp/s1.png'}); await f.locator('[class*=style-item],[role=option],[role^=menuitem]').filter({hasText:'Título 1'}).first().click(); await W(500); console.log('estilo',await tx()); console.log(await f.evaluate(()=>window.BK));await w.keyboard.type('Titular'); await W(300); console.log('tras estilo',await tx())
await f.locator('[data-item=btn-bold]').click(); await w.keyboard.type('N'); await W(300); console.log('negrita',await tx())
await w.screenshot({path:'/tmp/s2.png'}); await app.evaluate(({app})=>app.exit(0))
