import {launch} from './abrir.mjs'
import fs from 'fs'
fs.rmSync('/tmp/fdata',{recursive:true,force:true});fs.mkdirSync('/tmp/ns',{recursive:true})
let {app,w}=await launch();w.setDefaultTimeout(6000);const W=t=>w.waitForTimeout(t),S=n=>w.screenshot({path:`/tmp/ns/${n}.png`})
const step=async(n,f)=>{try{const r=await f();console.log('OK  ',n,JSON.stringify(r)??'')}catch(e){console.log('FALLA',n,e.message.split('\n').slice(0,3).join(' '));await S('err-'+n.replace(/\W/g,''))}}
await w.evaluate(async()=>{window.Th=await import('./theme.js')});const T=f=>w.evaluate(f)
const open=async f=>{await app.evaluate(({dialog},f)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[f]})},f);await w.keyboard.press('Control+o');await W(4500)}
await step('oscuro, hoja blanca',async()=>{await T(()=>Th.setMode('dark'));await open('/tmp/h/ventas.xlsx');await S('excel');await w.mouse.click(300,300);await w.keyboard.type('=SUMA(A1;B2');await W(500);await S('excel-edit');await w.keyboard.press('Escape');return w.evaluate(()=>[...__S.cur.frame.contentDocument.documentElement.classList])})
await step('Word y PDF',async()=>{await open('/tmp/h/Presupuesto.docx');await S('word');await open('/tmp/h/contrato.pdf');await S('pdf')})
await step('botón noche',async()=>{await w.click('#nightBtn');await W(500);const r=[await w.locator('.toast').last().innerText(),await w.evaluate(()=>[getComputedStyle(document.documentElement).getPropertyValue('--paperf'),document.querySelector('#warm').hidden,document.querySelector('#nightBtn').className])];await S('noche-pdf');await w.locator('.toast button').last().click();await W(500);await S('noche-panel');return r})
await step('panel: horario y descanso',async()=>{await w.locator('#tune button',{hasText:'Con horario'}).click();await w.locator('#tune button',{hasText:'20 min'}).click();await W(300);await S('horario');return T(()=>__S.theme.night)})
await step('horario cruza medianoche',()=>T(()=>{const t=structuredClone(__S.theme),d=h=>new Date('2027-01-05T'+h);return ['20:59','21:00','23:50','03:00','07:59','08:00'].map(h=>h+' '+Th.nightOn(t,d(h+':00')))}))
await step('tema elegido conserva la noche',async()=>{await T(()=>Th.toggleNight());await w.locator('#tune .sh',{hasText:'Temas'}).click();await w.locator('#tune .tc',{hasText:'Medianoche'}).click();await W(400);return T(()=>[__S.theme.name,__S.theme.night.mode,__S.theme.rest])})
await step('claro manda de noche',()=>T(()=>{Th.setMode('light');const r=[Th.nightOn(__S.theme),Th.isDark(__S.theme)];Th.setMode('dark');return r}))
await w.keyboard.press('Control+,');await step('excel de noche',async()=>{await w.locator('.tab',{hasText:'ventas'}).click();await W(900);await S('noche-excel');await T(()=>Th.setPaper('dark'));await W(500);await S('papel-oscuro');await T(()=>Th.setPaper('cream'));await W(500);await S('papel-crema');await T(()=>Th.setPaper('white'))})
await step('menú de Excel legible',async()=>{const f=w.frames().filter(f=>f.url().includes('hoja')).at(-1);await f.locator('[data-u-comp=ribbon] , header').first().waitFor({timeout:2000}).catch(()=>{});await w.mouse.click(400,300,{button:'right'});await W(700);await S('menu');await w.keyboard.press('Escape')})
await step('exportar no cambia',async()=>{const v=await w.evaluate(()=>__S.cur.dirty);return ['dirty',v]})
await step('se recuerda al reabrir',async()=>{await W(700);return JSON.parse(fs.readFileSync('/tmp/fdata/theme.json')).theme.night})
await w.click('#homeBtn');await W(700);await S('inicio')
await app.evaluate(({app})=>app.exit(0))
