# Plantillas de Excel de ejemplo. Azul: lo que se escribe a mano. Negro: fórmulas
from openpyxl import Workbook
from openpyxl.styles import *
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule, FormulaRule, DataBarRule
from openpyxl.chart import BarChart, Reference
from datetime import date
import sys, os
OUT=sys.argv[1]; G='1B6A53'; E='#,##0.00 "€"'; P='0%'; D='dd/mm/yyyy'; F='Calibri'
thin=Side('thin',color='DDE4E1'); hd=Side('medium',color=G)
def sheet(wb,name,w,first=False):
    s=wb.active if first else wb.create_sheet(); s.title=name; s.sheet_view.showGridLines=False
    for i,x in enumerate(w,1): s.column_dimensions[L(i)].width=x
    return s
def put(s,a,v,**k):
    c=s[a]; c.value=v; c.font=Font(name=F,size=k.get('size',11),bold=k.get('b',False),italic=k.get('i',False),color=k.get('color','14181A'))
    if 'fmt' in k: c.number_format=k['fmt']
    if 'bg' in k: c.fill=PatternFill('solid',fgColor=k['bg'])
    c.alignment=Alignment(horizontal=k.get('h'),vertical='center',wrap_text=k.get('wrap',False)); return c
def title(s,t,sub):
    put(s,'A1',t,b=True,size=20,color=G); put(s,'A2',sub,color='5B6663'); s.row_dimensions[1].height=30; s.row_dimensions[2].height=20
def head(s,r,c0,names):
    s.row_dimensions[r].height=24
    for i,n in enumerate(names): c=put(s,f'{L(c0+i)}{r}',n,b=True,color='FFFFFF',bg=G); c.alignment=Alignment(horizontal='center' if i else 'left',vertical='center',wrap_text=True)
def body(s,r0,r1,c0,fm,inp):
    for r in range(r0,r1+1):
        for i,f in enumerate(fm):
            c=s.cell(r,c0+i); c.border=Border(bottom=thin); c.font=Font(name=F,color='1F4FD8' if i in inp else '14181A'); c.alignment=Alignment(vertical='center')
            if f: c.number_format=f
def lst(s,ref,f): d=DataValidation(type='list',formula1=f,allow_blank=True); d.add(ref); s.add_data_validation(d)
def save(wb,n): wb.save(os.path.join(OUT,n+'.xlsx'))
RED=PatternFill('solid',bgColor='FBD5D0'); GRN=PatternFill('solid',bgColor='CDEFD8'); YEL=PatternFill('solid',bgColor='FFEDB8')
MES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic']

# ---------------- Proyectos
wb=Workbook(); s=sheet(wb,'Proyectos',[26,14,13,30,14,14,14,14,10,12],True)
title(s,'Mis proyectos','Escribe en azul. Lo invertido, lo ingresado y las horas salen solos de la hoja Movimientos.')
for i,(t,f) in enumerate([('Invertido','=SUM(E8:E37)'),('Ingresado','=SUM(F8:F37)'),('Beneficio','=C5-A5'),('Horas','=SUM(I8:I37)')]):
    a='ACEG'[i]; put(s,a+'4',t,color='5B6663'); put(s,a+'5',f,b=True,size=16,fmt='0.0' if t=='Horas' else E,h='left')
s['C5'].value='=SUM(F8:F37)'; s['E5'].value='=C5-A5'; s.row_dimensions[5].height=26
head(s,7,1,['Proyecto','Estado','Empezó','Próximo paso','Invertido','Ingresado','Beneficio','Rentabilidad','Horas','€ por hora']); body(s,8,37,1,[None,None,D,None,E,E,E,P,'0.0',E],{0,1,2,3})
for r in range(8,38):
    s[f'E{r}']=f'=IF($A{r}="","",SUMIFS(Movimientos!$E$5:$E$1000,Movimientos!$B$5:$B$1000,$A{r},Movimientos!$C$5:$C$1000,"Gasto"))'; s[f'F{r}']=f'=IF($A{r}="","",SUMIFS(Movimientos!$E$5:$E$1000,Movimientos!$B$5:$B$1000,$A{r},Movimientos!$C$5:$C$1000,"Ingreso"))'
    s[f'G{r}']=f'=IF($A{r}="","",F{r}-E{r})'; s[f'H{r}']=f'=IF($A{r}="","",IF(E{r}=0,"",G{r}/E{r}))'; s[f'I{r}']=f'=IF($A{r}="","",SUMIFS(Movimientos!$F$5:$F$1000,Movimientos!$B$5:$B$1000,$A{r}))'; s[f'J{r}']=f'=IF($A{r}="","",IF(I{r}=0,"",G{r}/I{r}))'
s['A8']='Ejemplo (bórralo)'; s['B8']='En marcha'; s['C8']=date(2026,12,1); s['D8']='Enseñar la demo'; lst(s,'B8:B37','"Idea,Probando,En marcha,Parado,Terminado"')
s.conditional_formatting.add('G8:G37',CellIsRule(operator='lessThan',formula=['0'],fill=RED)); s.conditional_formatting.add('B8:B37',FormulaRule(formula=['$B8="En marcha"'],fill=GRN)); s.conditional_formatting.add('B8:B37',FormulaRule(formula=['$B8="Parado"'],fill=YEL)); s.freeze_panes='B8'
m=sheet(wb,'Movimientos',[13,26,12,38,14,10]); title(m,'Movimientos','Una línea por cada gasto, ingreso o rato de trabajo.'); head(m,4,1,['Fecha','Proyecto','Tipo','Concepto','Importe','Horas']); body(m,5,1000,1,[D,None,None,None,E,'0.0'],{0,1,2,3,4,5})
for r,v in enumerate([(date(2026,12,1),'Ejemplo (bórralo)','Gasto','Dominio',12,None),(date(2026,12,5),'Ejemplo (bórralo)','Trabajo','Preparar la demo',None,4),(date(2026,12,20),'Ejemplo (bórralo)','Ingreso','Primer cliente',150,None)],5):
    for i,x in enumerate(v,1): m.cell(r,i).value=x
lst(m,'B5:B1000','=Proyectos!$A$8:$A$37'); lst(m,'C5:C1000','"Gasto,Ingreso,Trabajo"'); m.freeze_panes='A5'; m.auto_filter.ref='A4:F1000'
c=sheet(wb,'Calculadora',[36,15,15,15,4,46]); title(c,'¿Sale a cuenta?','Rellena lo azul antes de meterte en un proyecto. Compara tres casos a la vez.'); head(c,4,1,['','Malo','Normal','Bueno'])
rows=[('Precio de venta',[20,25,30],E,1,'Lo que paga el cliente, sin IVA'),('Coste por venta',[12,11,10],E,1,'Producto, envío, comisión del transporte...'),('Comisión de cobro',[.03,.03,.03],'0.0%',1,'Tarjeta, plataforma'),('Publicidad por venta',[8,5,3],E,1,'Cuánto gastas en conseguir un cliente'),('Ventas al mes',[10,30,60],'0',1,''),('Gastos fijos al mes',[40,40,40],E,1,'Herramientas, dominio, cuotas'),('Inversión inicial',[300,300,300],E,1,'Lo que pones antes de vender'),None,
 ('Ganas por venta','={c}5-{c}6-{c}5*{c}7-{c}8',E,0,'Si es negativo, cuanto más vendes más pierdes'),('Margen','=IF({c}5=0,0,{c}13/{c}5)',P,0,''),('Beneficio al mes','={c}13*{c}9-{c}10',E,0,'Antes de impuestos'),('Ventas al mes para no perder','=IF({c}13<=0,"Imposible",ROUNDUP({c}10/{c}13,0))','0',0,'Cubre los gastos fijos'),('Meses para recuperar la inversión','=IF({c}15<=0,"Nunca",{c}11/{c}15)','0.0',0,''),('Beneficio en un año','={c}15*12-{c}11',E,0,'Descontada la inversión')]
for r,x in enumerate(rows,5):
    if not x: continue
    put(c,f'A{r}',x[0],b=not x[3]); c[f'A{r}'].border=Border(bottom=thin); put(c,f'F{r}',x[4],i=True,color='7A8582')
    for i,k in enumerate('BCD'): put(c,f'{k}{r}',x[1][i] if x[3] else x[1].format(c=k),fmt=x[2],color='1F4FD8' if x[3] else '14181A',b=not x[3],h='right'); c[f'{k}{r}'].border=Border(bottom=thin)
c.conditional_formatting.add('B13:D18',CellIsRule(operator='lessThan',formula=['0'],fill=RED)); c.freeze_panes='B5'
put(c,'A21','Consejo: usa «Buscar objetivo» (en «Más») para saber qué precio necesitas para ganar una cantidad.',i=True,color='5B6663')
save(wb,'Proyectos')

# ---------------- Mi dinero
CAT=['Vivienda','Comida','Transporte','Suscripciones','Ocio','Ropa','Salud','Regalos','Otros']
wb=Workbook(); s=sheet(wb,'Este mes',[24,15,15,15,14],True); title(s,'Mi dinero','Sale el mes en el que estás. Para ver otro, escribe encima el mes y el año.')
put(s,'A4','Mes (1 a 12)'); put(s,'B4','=MONTH(TODAY())',color='1F4FD8',h='left'); put(s,'C4','Año'); put(s,'D4','=YEAR(TODAY())',color='1F4FD8',h='left'); lst(s,'B4','"1,2,3,4,5,6,7,8,9,10,11,12"')
def sm(t,extra=''): return f'SUMIFS(Movimientos!$E$5:$E$2000,Movimientos!$D$5:$D$2000,"{t}",Movimientos!$A$5:$A$2000,">="&DATE($D$4,$B$4,1),Movimientos!$A$5:$A$2000,"<"&DATE($D$4,$B$4+1,1){extra})'
for a,t,f in [('A','Ha entrado','='+sm('Ingreso')),('B','Ha salido','='+sm('Gasto')),('C','Me queda','=A7-B7'),('D','He ahorrado','=IF(A7=0,0,C7/A7)')]: put(s,a+'6',t,color='5B6663'); put(s,a+'7',f,b=True,size=15,fmt=P if a=='D' else E,h='left')
s.row_dimensions[7].height=26; head(s,9,1,['Categoría','Límite al mes','Gastado','Me queda','Usado']); body(s,10,24,1,[None,E,E,E,P],{0,1})
for i,r in enumerate(range(10,25)):
    if i<len(CAT): s[f'A{r}']=CAT[i]
    s[f'C{r}']='=IF($A%d="","",%s)'%(r,sm('Gasto',f',Movimientos!$C$5:$C$2000,$A{r}')); s[f'D{r}']=f'=IF(OR($A{r}="",B{r}=""),"",B{r}-C{r})'; s[f'E{r}']=f'=IF(OR($A{r}="",B{r}=""),"",IF(B{r}=0,0,C{r}/B{r}))'
s.conditional_formatting.add('E10:E24',FormulaRule(formula=['AND(ISNUMBER($E10),$E10>1)'],fill=RED)); s.conditional_formatting.add('E10:E24',FormulaRule(formula=['AND(ISNUMBER($E10),$E10>0.8)'],fill=YEL))
m=sheet(wb,'Movimientos',[13,38,18,12,14]); title(m,'Movimientos','Apunta aquí todo lo que entra y sale.'); head(m,4,1,['Fecha','Concepto','Categoría','Tipo','Importe']); body(m,5,2000,1,[D,None,None,None,E],{0,1,2,3,4}); lst(m,'C5:C2000',"='Este mes'!$A$10:$A$24"); lst(m,'D5:D2000','"Gasto,Ingreso,Ahorro"'); m.freeze_panes='A5'; m.auto_filter.ref='A4:E2000'
for i,x in enumerate((date(2027,1,1),'Ejemplo (bórralo)','Comida','Gasto',35.5),1): m.cell(5,i).value=x
y=sheet(wb,'Año',[14,15,15,15]); title(y,'Mes a mes','Usa el año que hayas puesto en «Este mes».'); head(y,4,1,['Mes','Ingresos','Gastos','Ahorro']); body(y,5,17,1,[None,E,E,E],set())
for i in range(12):
    r=5+i; y[f'A{r}']=MES[i]
    for k,t in (('B','Ingreso'),('C','Gasto')): y[f'{k}{r}']=f'=SUMIFS(Movimientos!$E$5:$E$2000,Movimientos!$D$5:$D$2000,"{t}",Movimientos!$A$5:$A$2000,">="&DATE(\'Este mes\'!$D$4,{i+1},1),Movimientos!$A$5:$A$2000,"<"&DATE(\'Este mes\'!$D$4,{i+2},1))'
    y[f'D{r}']=f'=B{r}-C{r}'
y['A17']='Total'
for k in 'ABCD':
    if k!='A': y[f'{k}17']=f'=SUM({k}5:{k}16)'
    y[f'{k}17'].font=Font(name=F,bold=True); y[f'{k}17'].border=Border(top=hd)
ch=BarChart(); ch.title='Ingresos y gastos'; ch.add_data(Reference(y,min_col=2,max_col=3,min_row=4,max_row=16),titles_from_data=True); ch.set_categories(Reference(y,min_col=1,min_row=5,max_row=16)); y.add_chart(ch,'F4')
t=sheet(wb,'Metas',[28,14,14,14,10,14,16]); title(t,'Metas de ahorro','Pon la fecha y te dice cuánto apartar cada mes.'); head(t,4,1,['Meta','Necesito','Ya tengo','Falta','Llevo','Para cuándo','Aparta al mes']); body(t,5,16,1,[None,E,E,E,P,D,E],{0,1,2,5})
for r in range(5,17): t[f'D{r}']=f'=IF(B{r}="","",MAX(0,B{r}-C{r}))'; t[f'E{r}']=f'=IF(B{r}="","",IF(B{r}=0,0,C{r}/B{r}))'; t[f'G{r}']=f'=IF(OR(B{r}="",F{r}=""),"",IF(F{r}<=TODAY(),D{r},D{r}/MAX(1,ROUNDUP((F{r}-TODAY())/30.4,0))))'
t['A5']='Ejemplo (bórralo)'; t['B5']=600; t['C5']=150; t['F5']=date(2027,7,1)
# «Plan» y «Recibos»: el panel los lee y los rellena (ui/dinero-cuentas.mjs busca estos títulos)
q=sheet(wb,'Plan',[26,16,18,18,16]); title(q,'Plan','Tu reparto y tu colchón. Se cambia aquí, en azul, o en el panel con «Ajustar».')
for r,n,v,f,x in [(4,'Sueldo al mes',None,E,'Si lo dejas vacío, se usa lo que haya entrado ese mes.'),(5,'Ya tenía guardado',None,E,'Lo que tenías antes de apuntar ahorros en «Movimientos».'),(6,'Meses de colchón',3,'0','Cuántos meses de gasto quieres tener guardados.')]: put(q,f'A{r}',n); put(q,f'B{r}',v,color='1F4FD8',fmt=f,h='left'); put(q,f'C{r}',x,i=True,color='7A8582')
head(q,8,1,['Parte','Del sueldo','Como mucho','Llevas este mes','Te queda']); body(q,9,11,1,[None,P,E,E,E],{1})
for r,n,v,f in [(9,'Fijos',.7,'=SUMIF($B$15:$B$34,"Fijo",$C$15:$C$34)'),(10,'Ocio',.2,"='Este mes'!$B$7-D9"),(11,'Ahorro',.1,'='+sm('Ahorro').replace('$D$4',"'Este mes'!$D$4").replace('$B$4',"'Este mes'!$B$4"))]: q[f'A{r}']=n; q[f'B{r}']=v; q[f'C{r}']=f"=B{r}*MAX($B$4,'Este mes'!$A$7)"; q[f'D{r}']=f; q[f'E{r}']=f'=C{r}-D{r}'
head(q,14,1,['Categoría','Es','Gastado este mes']); body(q,15,34,1,[None,None,E],{0,1}); lst(q,'B15:B34','"Fijo,Ocio"')
for i,r in enumerate(range(15,35)):
    if i<len(CAT): q[f'A{r}']=CAT[i]; q[f'B{r}']='Ocio' if CAT[i] in ('Ocio','Ropa','Regalos') else 'Fijo'
    q[f'C{r}']=f'=IF(A{r}="","",SUMIF(\'Este mes\'!$A$10:$A$24,A{r},\'Este mes\'!$C$10:$C$24))'
z=sheet(wb,'Recibos',[32,18,14,14]); title(z,'Recibos fijos','Lo que pagas todos los meses. El panel te propone apuntarlos.'); head(z,4,1,['Recibo','Categoría','Importe','Día del mes']); body(z,5,44,1,[None,None,E,'0'],{0,1,2,3}); lst(z,'B5:B44',"='Este mes'!$A$10:$A$24"); z.freeze_panes='A5'
save(wb,'Mi dinero')

# ---------------- Clientes y cobros
wb=Workbook(); s=sheet(wb,'Cobros',[24,32,13,14,13,13,13,12],True); title(s,'Clientes y cobros','Pon la fecha de cobro cuando te paguen. El estado cambia solo.')
for a,t,f in [('A','Cobrado','=SUMIFS(D8:D500,G8:G500,"Cobrado")'),('B','Por cobrar','=SUM(D8:D500)-A5'),('D','Vencido','=SUMIFS(D8:D500,G8:G500,"Vencido")')]: put(s,a+'4',t,color='5B6663'); put(s,a+'5',f,b=True,size=16,fmt=E,h='left')
s.row_dimensions[5].height=26; head(s,7,1,['Cliente','Concepto','Fecha','Importe','Vence','Cobrado el','Estado','Días']); body(s,8,500,1,[None,None,D,E,D,D,None,'0'],{0,1,2,3,4,5})
for r in range(8,501): s[f'G{r}']=f'=IF(D{r}="","",IF(F{r}<>"","Cobrado",IF(AND(E{r}<>"",E{r}<TODAY()),"Vencido","Pendiente")))'; s[f'H{r}']=f'=IF(OR(D{r}="",E{r}="",F{r}<>""),"",E{r}-TODAY())'
for i,x in enumerate(('Ejemplo (bórralo)','Página web',date(2026,12,1),350,date(2027,1,15)),1): s.cell(8,i).value=x
for v,f in (('Cobrado',GRN),('Vencido',RED),('Pendiente',YEL)): s.conditional_formatting.add('G8:G500',FormulaRule(formula=[f'$G8="{v}"'],fill=f))
s.freeze_panes='A8'; s.auto_filter.ref='A7:H500'
k=sheet(wb,'Por cliente',[28,16,16,16]); title(k,'Por cliente','Escribe los nombres igual que en «Cobros».'); head(k,4,1,['Cliente','Facturado','Cobrado','Me debe']); body(k,5,54,1,[None,E,E,E],{0}); k['A5']='Ejemplo (bórralo)'
for r in range(5,55): k[f'B{r}']=f'=IF($A{r}="","",SUMIFS(Cobros!$D$8:$D$500,Cobros!$A$8:$A$500,$A{r}))'; k[f'C{r}']=f'=IF($A{r}="","",SUMIFS(Cobros!$D$8:$D$500,Cobros!$A$8:$A$500,$A{r},Cobros!$G$8:$G$500,"Cobrado"))'; k[f'D{r}']=f'=IF($A{r}="","",B{r}-C{r})'
save(wb,'Clientes y cobros')
