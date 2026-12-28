import {launch} from './abrir.mjs'
import fs from 'fs'
fs.rmSync('/tmp/fdata',{recursive:true,force:true}); fs.writeFileSync('/tmp/out/nota.txt','Línea uno\nLínea ñ')
const {app,w}=await launch('/tmp/out/nota.txt'); const W=t=>w.waitForTimeout(t)
await app.evaluate(({dialog})=>{global.SAVE='/tmp/out/doc2.docx';dialog.showSaveDialog=async()=>({filePath:global.SAVE})})
await W(5000);const h=await w.locator('#docs iframe').elementHandle();const f=await h.contentFrame();console.log(await w.locator('.tab').allInnerTexts(),await f.evaluate(()=>document.querySelector('.ts-page').innerText))
const b=await w.locator('#docs iframe').boundingBox();const T=async(n,fn)=>{try{console.log('OK',n,await fn()??'')}catch(e){console.log('FALLO',n,e.message.split('\n')[0]);await w.screenshot({path:'/tmp/h-'+n+'.png'})}}
await w.mouse.click(b.x+500,b.y+300);await w.keyboard.press('Control+End');await w.keyboard.press('Enter')
await T('estilo',async()=>{await f.locator('[data-item=btn-linkedStyles]').first().click();await W(400);await f.getByText('Título 1',{exact:true}).first().click();await W(400);await w.keyboard.type('Un título de verdad');await w.keyboard.press('Enter');await w.keyboard.type('Texto normal debajo');await w.keyboard.press('Enter');await W(300)})
await T('tabla',async()=>{await f.locator('[data-item=btn-table]').first().click();await W(400);const g=await f.locator('[data-item=btn-table]').first().boundingBox();await w.mouse.move(g.x+60,g.y+90);await w.mouse.click(g.x+63,g.y+88);await W(800);for(const t of['Concepto','Precio','Total']){await w.keyboard.type(t);await w.keyboard.press('Tab')}await W(400);return await f.evaluate(()=>document.querySelectorAll('[class*=table]').length)})
await T('encabezado',async()=>{const p=await f.locator('.ts-page').first().boundingBox();await w.mouse.dblclick(p.x+300,p.y+45);await W(900);await w.keyboard.type('Encabezado de prueba');await W(400);await w.screenshot({path:'/tmp/r1.png'});await w.keyboard.press('Escape');await W(500)})
await T('imagen',async()=>{const [ch]=await Promise.all([w.waitForEvent('filechooser',{timeout:5000}),f.locator('[data-item=btn-image]').first().click()]);await ch.setFiles('test/datos/foto.jpg');await W(2500);await w.screenshot({path:'/tmp/r2.png'})})
await T('guardar',async()=>{await w.locator('#modes [title^=Guardar\\ \\(]').click();await W(2500);return fs.statSync('/tmp/out/doc2.docx').size})
await T('pdf',async()=>{await w.locator('#modes .rb',{hasText:'Pasar a PDF'}).click();await W(6000);await w.screenshot({path:'/tmp/r3.png'});return JSON.stringify(await w.evaluate(async()=>(await folio.call('engine','text',{id:__S.cur.id,page:0})).groups.map(g=>g.lines.map(l=>l.text).join('/'))))})
await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(960,700));await w.locator('.tab',{hasText:'docx'}).first().click();await W(1200);await w.screenshot({path:'/tmp/r4.png'})
await app.evaluate(({app})=>app.exit(0))
