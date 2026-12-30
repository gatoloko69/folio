# Hace antiguo.xls y libre.ods, los dos archivos de muestra de excel-antiguos.mjs. Datos inventados.
# python3 test/datos/antiguos.py   (hacen falta openpyxl, Pillow y LibreOffice; solo si se quieren cambiar)
import os, shutil, subprocess, tempfile, zipfile
from openpyxl import Workbook
from openpyxl.cell.rich_text import CellRichText, TextBlock
from openpyxl.cell.text import InlineFont
from openpyxl.chart import BarChart, Reference
from openpyxl.comments import Comment
from openpyxl.drawing.image import Image
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation
from PIL import Image as Foto, ImageDraw
import datetime as f
aqui = os.path.dirname(os.path.abspath(__file__)); t = tempfile.mkdtemp()
i = Foto.new('RGB', (300, 200), '#a8d5e2'); p = ImageDraw.Draw(i); p.rectangle((0, 140, 300, 200), fill='#7cb342'); p.rectangle((90, 80, 210, 160), fill='#f4e1c1'); p.polygon([(75, 80), (150, 25), (225, 80)], fill='#c0392b'); p.rectangle((135, 115, 165, 160), fill='#6d4c41'); p.ellipse((240, 15, 280, 55), fill='#ffd54f'); i.save(t + '/casa.png')
w = Workbook(); s = w.active; s.title = 'Reforma'; azul = PatternFill('solid', fgColor='1F4E79'); raya = Side(style='thin', color='999999'); caja = Border(left=raya, right=raya, top=raya, bottom=raya)
s['A1'] = 'Reforma de la casa'; s.merge_cells('A1:F1'); s['A1'].font = Font(name='Arial', size=16, bold=True, color='1F4E79'); s['A1'].alignment = Alignment(horizontal='center', vertical='center'); s.row_dimensions[1].height = 30
for c, x in enumerate(['Fecha', 'Partida', 'Estado', 'Previsto', 'Pagado', 'Queda'], 1):
    q = s.cell(3, c, x); q.font = Font(name='Arial', size=10, bold=True, color='FFFFFF'); q.fill = azul; q.border = caja; q.alignment = Alignment(horizontal='center')
for r, (d, a, e, m, n) in enumerate([(f.date(2009, 3, 2), 'Cocina', 'Pagado', 6200, 6200), (f.date(2009, 3, 16), 'Baño', 'A medias', 3400.5, 1500), (f.date(2009, 4, 6), 'Ventanas', 'Pagado', 2850, 2850), (f.date(2009, 4, 20), 'Pintura', 'Pendiente', 1200, 0), (f.date(2009, 5, 4), 'Suelo', 'Pendiente', 2600, 0)], 4):
    for c, x in enumerate([d, a, e, m, n, f'=D{r}-E{r}'], 1):
        q = s.cell(r, c, x); q.border = caja; q.font = Font(name='Arial', size=10); q.number_format = 'dd/mm/yyyy' if c == 1 else '#,##0.00\\ "€"' if c > 3 else 'General'
s['B9'] = 'Total'; s['B9'].font = Font(name='Arial', size=10, bold=True)
for c in 'DEF':
    s[c + '9'] = f'=SUM({c}4:{c}8)'; s[c + '9'].number_format = '#,##0.00\\ "€"'; s[c + '9'].font = Font(name='Arial', size=10, bold=True)
s['B10'] = 'Pagado hasta hoy'; s['E10'] = '=E9/D9'; s['E10'].number_format = '0.0%'
s['A12'] = CellRichText('Falta ', TextBlock(InlineFont(b=True, color='C00000'), 'elegir'), ' el suelo'); s['A13'] = 'Catálogo'; s['A13'].hyperlink = 'https://example.com/suelos'; s['A14'] = 'Dos\nlíneas'; s['A14'].alignment = Alignment(wrap_text=True); s['A15'] = 'IVA'; s['B15'] = '=Datos!B1'; s['B15'].number_format = '0%'; s['C15'] = '=Total*(1+IVA)'
s['B5'].comment = Comment('Falta el espejo', 'Obra'); v = DataValidation(type='list', formula1='"Pagado,A medias,Pendiente"', allow_blank=True); v.add('C4:C8'); s.add_data_validation(v)
s.conditional_formatting.add('F4:F8', CellIsRule(operator='greaterThan', formula=['1000'], font=Font(color='9C0006', bold=True), fill=PatternFill('solid', bgColor='FFC7CE')))
for c, a in zip('ABCDEF', (13, 20, 12, 14, 14, 14)): s.column_dimensions[c].width = a
s.freeze_panes = 'A4'; m = Image(t + '/casa.png'); m.width, m.height = 240, 160; s.add_image(m, 'H3'); g = BarChart(); g.title = 'Previsto y pagado'; g.add_data(Reference(s, min_col=4, max_col=5, min_row=3, max_row=8), titles_from_data=True); g.set_categories(Reference(s, min_col=2, min_row=4, max_row=8)); g.width, g.height = 14, 8; s.add_chart(g, 'H13')
s.page_setup.orientation = 'landscape'; s.page_setup.paperSize = 9; s.print_area = 'A1:F15'; s.oddFooter.center.text = 'Página &P'
z = w.create_sheet('Datos'); z['A1'] = 'IVA'; z['B1'] = 0.18; z['A2'] = 'Terminado'; z['B2'] = False; z['A3'] = 'Raíz'; z['B3'] = '=SQRT(16)'; z['A4'] = 'Fallo'; z['B4'] = '=1/0'; z.sheet_properties.tabColor = 'FF9900'
o = w.create_sheet('Oculta'); o['A1'] = 'secreto'; o.sheet_state = 'hidden'
w.defined_names['IVA'] = DefinedName('IVA', attr_text='Datos!$B$1'); w.defined_names['Total'] = DefinedName('Total', attr_text='Reforma!$D$9'); w.save(t + '/antiguo.xlsx')
for x in ('xls:MS Excel 97', 'ods'): subprocess.run(['soffice', f'-env:UserInstallation=file://{t}/lo', '--headless', '--convert-to', x, '--outdir', t, t + '/antiguo.xlsx'], check=True, stdout=subprocess.DEVNULL)
shutil.copy(t + '/antiguo.xls', aqui + '/antiguo.xls')
# LibreOffice sin ventana no apunta los paneles fijos: se añaden como los escribe con ella
a = zipfile.ZipFile(t + '/antiguo.ods'); b = zipfile.ZipFile(aqui + '/libre.ods', 'w', zipfile.ZIP_DEFLATED); k = lambda n, y, v: f'<config:config-item config:name="{n}" config:type="{y}">{v}</config:config-item>'
vista = '<config:config-item-set config:name="ooo:view-settings"><config:config-item-map-indexed config:name="Views"><config:config-item-map-entry><config:config-item-map-named config:name="Tables"><config:config-item-map-entry config:name="Reforma">' + k('HorizontalSplitMode', 'short', 0) + k('VerticalSplitMode', 'short', 2) + k('HorizontalSplitPosition', 'int', 0) + k('VerticalSplitPosition', 'int', 3) + k('ZoomValue', 'int', 100) + k('ShowGrid', 'boolean', 'false') + '</config:config-item-map-entry></config:config-item-map-named></config:config-item-map-entry></config:config-item-map-indexed></config:config-item-set>'
for n in a.infolist():
    if n.filename.startswith(('Thumbnails/', 'ObjectReplacements/')): continue
    d = a.read(n.filename); b.writestr(n, d.replace(b'<office:settings>', b'<office:settings>' + vista.encode()) if n.filename == 'settings.xml' else d, zipfile.ZIP_STORED if n.filename == 'mimetype' else zipfile.ZIP_DEFLATED)
b.close()
