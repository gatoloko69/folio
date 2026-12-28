"""Crea en /tmp los archivos de ejemplo que usan las pruebas. Todo es inventado.
Necesita: pip install openpyxl, y LibreOffice (soffice)."""
import os,shutil,subprocess
for d in ('/tmp/x','/tmp/h','/tmp/n','/tmp/out'):
    shutil.rmtree(d,ignore_errors=True);os.makedirs(d)
import openpyxl
from openpyxl.styles import *
from openpyxl.formatting.rule import *
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.chart import BarChart,Reference
from openpyxl.comments import Comment
import datetime
wb=openpyxl.Workbook();w=wb.active;w.title='Ventas 2026'
w.append(['Fecha','Cliente','Importe','IVA','Total','Estado'])
for i in range(20): w.append([datetime.date(2026,1+i%12,3+i),['Ana','Luis','Eva'][i%3],100.5+i*10,0.21,f'=C{i+2}*(1+D{i+2})',['Pagado','Pendiente'][i%2]])
for c in w[1]: c.font=Font(bold=True,color='FFFFFF');c.fill=PatternFill('solid',fgColor='1B6A53');c.alignment=Alignment(horizontal='center')
for r in w.iter_rows(min_row=2):
    r[0].number_format='dd/mm/yyyy';r[2].number_format='#,##0.00 "€"';r[3].number_format='0%';r[4].number_format='#,##0.00 "€"';r[1].border=Border(bottom=Side('thin',color='FF0000'))
w['H1']='Total';w['H2']='=SUM(E2:E21)';w['H3']='=SUMIF(F2:F21,"Pagado",E2:E21)';w['H4']='=IFERROR(VLOOKUP("Eva",B2:C21,2,FALSE),0)';w['H5']='=1/0'
w.merge_cells('H7:J8');w['H7']='Unidas';w.freeze_panes='B2';w.column_dimensions['B'].width=24;w.auto_filter.ref='A1:F21'
w.conditional_formatting.add('C2:C21',ColorScaleRule(start_type='min',start_color='FFFFFF',end_type='max',end_color='63BE7B'));w.conditional_formatting.add('E2:E21',CellIsRule(operator='greaterThan',formula=['200'],fill=PatternFill('solid',bgColor='FFC7CE')))
dv=DataValidation(type='list',formula1='"Pagado,Pendiente"');dv.add('F2:F21');w.add_data_validation(dv);w['B2'].comment=Comment('Cliente bueno','Folio');w['B3'].hyperlink='https://example.com';
ch=BarChart();ch.title='Importes';ch.add_data(Reference(w,min_col=3,min_row=1,max_row=6),titles_from_data=True);ch.set_categories(Reference(w,min_col=2,min_row=2,max_row=6));w.add_chart(ch,'L2')
s=wb.create_sheet('Otra');s['A1']="='Ventas 2026'!H2";s['A2']=True;s.sheet_state='visible'
from openpyxl.workbook.defined_name import DefinedName
wb.defined_names['Iva']=DefinedName('Iva',attr_text="'Ventas 2026'!$D$2")
wb.save('/tmp/x/ventas.xlsx')
w=openpyxl.load_workbook('/tmp/x/ventas.xlsx');s=w.worksheets[0];s['C4']=999;s['B22']='Nuevo';s['C22']=5;w.save('/tmp/x/ventas2.xlsx')
open('/tmp/x/sucio.csv','w').write('Cliente;Importe;Fecha\n  ana  LÓPEZ;1.250,50 €;3/2/26\nLuis;20,5;04/02/2026\nluis;20,5;04/02/2026\n;;\nEva;"12";5 de marzo de 2026\n')
open('/tmp/x/tel.csv','w').write('Tel;Cliente\n600;Ana López\n601;EVA\n')
open('/tmp/out/nota.txt','w').write('Línea uno\nLínea ñ')
# la misma plantilla, pero con los resultados de las fórmulas ya calculados
subprocess.run(['soffice','--headless','--convert-to','xlsx','--outdir','/tmp/n','assets/hojas/Proyectos.xlsx'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
shutil.move('/tmp/n/Proyectos.xlsx','/tmp/x/cache.xlsx');shutil.copy('/tmp/x/cache.xlsx','/tmp/h/Proyectos.xlsx')
shutil.copy('/tmp/x/ventas.xlsx','/tmp/h/ventas.xlsx');shutil.copy('/tmp/x/ventas.xlsx','/tmp/h/un nombre de excel bastante largo 2026.xlsx');shutil.copy('test/datos/contrato.pdf','/tmp/h/contrato.pdf')
for f in ('Presupuesto','Contrato de servicios'):shutil.copy(f'assets/plantillas/{f}.docx',f'/tmp/h/{f}.docx')
# contrato largo y su versión cambiada, para el comparador y las recetas; y un archivo que Folio no admite
cl=[f'Cláusula {n}. El arrendatario pagará la renta de {600+n} euros al mes y conservará la vivienda en buen estado durante el año {n} del contrato, sin hacer obras sin permiso por escrito del arrendador.' for n in range(1,61)]
open('/tmp/n/a.txt','w').write('\n\n'.join(['Contrato de arrendamiento']+cl))
b=cl[:];b[2]=b[2].replace('603','750');del b[28];b.insert(40,'Cláusula añadida. Se permite tener un perro en la vivienda.')
open('/tmp/n/b.txt','w').write('\n\n'.join(['Contrato de arrendamiento']+b))
open('/tmp/n/no-vale.py','w').write('x=1')
