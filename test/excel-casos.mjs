import {launch} from './abrir.mjs'
import fs from 'fs'
fs.rmSync('/tmp/fdata',{recursive:true,force:true});fs.rmSync('/tmp/x/d2',{recursive:true,force:true})
let {app,w}=await launch();w.setDefaultTimeout(8000);const W=t=>w.waitForTimeout(t),S=n=>w.screenshot({path:`/tmp/xs/${n}.png`})
const step=async(n,f)=>{try{const r=await f();console.log('OK  ',n,JSON.stringify(r)??'')}catch(e){console.log('FALLA',n,e.message.split('\n').slice(0,3).join(' '));await S('error2');await w.keyboard.press('Escape');await W(200)}}
const A=(fn,a)=>w.evaluate(([s,a])=>{const H=__S.cur.frame.contentWindow.FolioHoja;return (0,eval)('('+s+')')(H,a)},[fn.toString(),a])
const dlg=o=>app.evaluate(({dialog},o)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:o.open||[]});dialog.showSaveDialog=async()=>({canceled:false,filePath:o.save})},o)
const open=async f=>{await dlg({open:[f]});await w.locator('[title^="Abrir (Ctrl"],.btn:has-text("Abrir archivo")').first().click();await W(4000)}
const pal=async q=>{await w.locator('#extra [aria-label="Buscar una acción"]').click();await W(250);await w.locator('#cmd input').fill(q);await w.keyboard.press('Enter');await W(700)}
await S('inicio')
const tool=async n=>{await w.locator('#xbar .xtools').click();await w.locator('.xpop button',{hasText:n}).first().click()} // las de Folio, dentro de «Herramientas»
await step('no ensucia al abrir',async()=>{await open('/tmp/x/cache.xlsx');const a=await w.evaluate(()=>__S.cur.dirty);await S('cache');await open('/tmp/x/ventas.xlsx');return [a,await w.evaluate(()=>__S.cur.dirty)]})
await step('formato de vacías se guarda',async()=>{await w.locator('.tab',{hasText:'cache'}).click();await W(500);await A(H=>H.put('Proyectos',[[8,2,46400]]));await W(600);await S('vacias');await dlg({save:'/tmp/x/cache2.xlsx'});await w.keyboard.press('Control+Shift+S');await W(3000);return A(H=>H.display('Proyectos').text[8][2])})
await step('limpiar con hueco',async()=>{await open('/tmp/x/sucio.csv');await A(H=>H.goto({startRow:1,startColumn:0}));await tool('Limpiar');await W(300);const s=await w.locator('.dlg p').first().innerText();await w.locator('.dlg .btn.pri').click();await W(1000);return [s,await A(H=>H.display().text)]})
await step('comparar',async()=>{await w.evaluate(async f=>{const m=await import('./sheets.js');m.compare(f)},['/tmp/x/ventas.xlsx','/tmp/x/ventas2.xlsx']);await W(300);await w.locator('.dlg .btn.pri').click();await W(4500);await S('comparar');await w.evaluate(()=>{});const r=await A(H=>H.display('Cambios').text);await A(H=>H.goto({sheet:'Ventas 2026',startRow:3,startColumn:2}));await W(600);await S('comparar2');return r})
await step('mi dinero',async()=>{await pal('plantillas de excel');await w.locator('.pickl button',{hasText:'Mi dinero'}).click();await W(4500);await S('dinero');await A(H=>H.goto({sheet:'Año',startRow:4,startColumn:1}));await W(400);await w.locator('#modes button',{hasText:'Más'}).click();await W(300);await S('mas');await w.keyboard.press('Escape');return A(H=>H.charts().length)})
await step('verdadero',async()=>{await w.keyboard.press('Control+n');await W(3500);for(const l of ['verdadero','=2>3'])  {await w.keyboard.type(l);await w.keyboard.press('Enter');await W(200)}await S('bool');return A(H=>[H.grid().cells,H.display().text])})
await step('herramienta PDF desde hoja',async()=>{await w.locator('.tab',{hasText:'sucio.xlsx'}).click();await W(400);await pal('marca de agua');await W(3500);await S('marca');return w.evaluate(()=>__S.cur.kind)})
await step('buscar',async()=>{await w.keyboard.press('Escape');await w.locator('.tab',{hasText:'sucio.xlsx'}).click();await W(400);await w.keyboard.press('Control+f');await W(900);await S('buscar')})
await step('ventana pequeña',async()=>{await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(940,640));await W(700);await w.locator('.tab',{hasText:'sucio.xlsx'}).click();await W(500);await w.locator('#modes button',{hasText:/^Fórmulas$|Fórmulas/}).first().click();await W(600);await S('peque')})
await step('chuleta y cerrar',async()=>{await w.keyboard.press('F1');await W(500);await S('chuleta');await w.keyboard.press('Escape');const n=await w.locator('.tab').count();return n})
console.log('dirty ids',await w.evaluate(()=>__S.tabs.filter(t=>t.kind==='sheet').map(t=>[t.name,t.dirty])))
await app.evaluate(({app})=>app.exit(0))
