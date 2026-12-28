import {launch} from './abrir.mjs'
import fs from 'fs'
fs.rmSync('/tmp/fdata',{recursive:true,force:true});const R=process.cwd()+'/test/datos/'
const {app,w}=await launch(R+'contrato.pdf');const W=t=>w.waitForTimeout(t),S=n=>w.screenshot({path:`/tmp/t${n}.png`});await W(2500)
await app.evaluate(({dialog},f)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[global.PF||f]});dialog.showSaveDialog=async()=>({canceled:false,filePath:'/tmp/tema.json'})},R+'foto.jpg')
await w.click('#homeBtn');await W(300);await w.locator('#extra button[title^=Personalizar]').click();await W(600);await S(1)
await w.locator('.tc',{hasText:'Medianoche'}).click();await W(500);await S(2)
await w.locator('.tab').first().click();await W(1200);await w.locator('#tune .sh',{hasText:'Colores'}).click();await W(300);await S(3)
await w.locator('#tune .sh',{hasText:'Hoja'}).click();await W(200);await w.locator('.pg button',{hasText:'Oscura'}).click();await W(500);await w.locator('#modes button',{hasText:'Editar'}).click();await W(500);await S(4)
await w.keyboard.press('Control+n');await W(5000);await w.keyboard.type('Documento con tema oscuro');await W(300);const f=await (await w.locator('#docs iframe').elementHandle()).contentFrame();await f.locator('[data-item=btn-linkedStyles]').first().click();await W(500);await S(5);await w.keyboard.press('Escape')
await w.click('#homeBtn');await w.locator('#tune .sh',{hasText:'Temas'}).click();await w.locator('.tc',{hasText:'Melocotón'}).click();await w.locator('#tune .sh',{hasText:'Fondo'}).click();await W(300);const d=await w.locator('.dot').first().boundingBox();await w.mouse.move(d.x+14,d.y+14);await w.mouse.down();await w.mouse.move(d.x+150,d.y+80,{steps:5});await w.mouse.up();await W(300);await S(6)
await w.locator('.pick').click();await w.mouse.move(400,25);await W(200);await w.mouse.move(150,120);await W(200);await S(7);await w.mouse.click(700,18);await W(400);await S(8);console.log('zona',await w.locator('#tune section.open .sh').innerText())
await w.locator('#tune .sh',{hasText:'Fondo'}).click();await w.locator('#tune .btn',{hasText:'Poner una foto'}).click();await W(1500);await S(9)
await w.locator('#tune footer .btn',{hasText:'Exportar'}).click();await W(500);console.log('exp',fs.statSync('/tmp/tema.json').size);await app.evaluate(()=>{global.PF='/tmp/tema.json'});await w.locator('#tune footer .btn',{hasText:'Importar'}).click();await W(500);console.log('tras importar',await w.evaluate(()=>__S.theme.bg.type+' '+__S.theme.name))
await w.locator('#tune .sh',{hasText:'inicio'}).click();await w.locator('.sb input[type=text]').first().fill('Hola, Lucía');await w.locator('.chips button',{hasText:'Aplanar'}).click();await w.locator('#tune .sh',{hasText:'Barras'}).click();await W(300);await S(10)
await W(500);await app.evaluate(({app})=>app.exit(0));const r=await launch();await r.w.waitForFunction(()=>window.__S);console.log('persiste',await r.w.locator('.start h1').innerText(),await r.w.locator('.tool',{hasText:'Aplanar'}).count(),await r.w.evaluate(()=>__S.theme.name));await r.app.evaluate(({app})=>app.exit(0))
