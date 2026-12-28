import {launch} from './abrir.mjs'
const {app,w}=await launch(process.cwd()+'/test/datos/contrato.pdf');const W=t=>w.waitForTimeout(t);await W(2000)
await app.evaluate(({dialog},f)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[f]})},process.cwd()+'/test/datos/foto.jpg')
await w.keyboard.press('Alt+2');await W(500);await w.locator('#ribbon .rb',{hasText:'Imagen'}).click();await W(900);await w.locator('.grab button',{hasText:'Listo'}).click();await W(1000)
const q=()=>w.evaluate(async()=>JSON.stringify((await folio.call('engine','text',{id:__S.cur.id,page:0})).images.map(i=>i.bbox.map(Math.round))));console.log(await q())
const e=await w.evaluate(()=>{const b=document.querySelector('.blk.img').getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2).className});console.log('en el centro hay:',e);await w.locator('.blk.img').click({timeout:3000});await w.keyboard.press('Escape');await W(200)
await w.locator('.blk.img').click({position:{x:8,y:8}});await W(300);const h=await w.locator('.placer').boundingBox();await w.mouse.move(h.x+30,h.y+30);await w.mouse.down();await w.mouse.move(h.x+60,h.y+160,{steps:4});await w.mouse.up();await w.locator('.grab button',{hasText:'Listo'}).click();await W(900);console.log(await q());await app.evaluate(({app})=>app.exit(0))
