"""Paisajes inventados para los vídeos de Imágenes: python3 tools/videos/fotos.py carpeta"""
import sys,os,random,math
from PIL import Image,ImageDraw,ImageFilter
R=sys.argv[1];os.makedirs(R,exist_ok=True)
def paisaje(n,cielo,sol,montes,agua,seed,W=1800,H=1200):
    random.seed(seed);i=Image.new('RGB',(W,H));d=ImageDraw.Draw(i);hz=int(H*.62)
    for y in range(hz):
        t=y/hz;d.line([(0,y),(W,y)],fill=tuple(int(a+(b-a)*t) for a,b in zip(*cielo)))
    x,y,r=int(W*sol[0]),int(H*sol[1]),95;g=Image.new('RGB',(W,H));ImageDraw.Draw(g).ellipse([x-r*2,y-r*2,x+r*2,y+r*2],fill=(120,90,50));g=g.filter(ImageFilter.GaussianBlur(120))
    from PIL import ImageChops
    i=ImageChops.add(i,g);d=ImageDraw.Draw(i);d.ellipse([x-r,y-r,x+r,y+r],fill=(255,240,205))
    for k,c in enumerate(montes):
        b=hz-(len(montes)-1-k)*70;f=[random.random()*6 for _ in range(4)]
        d.polygon([(0,H)]+[(q,b-60-90*math.sin(q/330+f[0])-50*math.sin(q/140+f[1])-14*math.sin(q/45+f[2])) for q in range(0,W+9,8)]+[(W,H)],fill=c)
    for y in range(hz,H):
        t=(y-hz)/(H-hz);d.line([(0,y),(W,y)],fill=tuple(int(a+(b-a)*t) for a,b in zip(*agua)))
    for _ in range(420):
        yy=random.randint(hz+6,H);w=int(20+120*(yy-hz)/(H-hz));xx=int(random.gauss(x,160+(yy-hz)*.6));d.line([(xx-w//2,yy),(xx+w//2,yy)],fill=(255,226,178),width=2)
    i.filter(ImageFilter.GaussianBlur(.8)).save(f'{R}/{n}.jpg',quality=90)
paisaje('Playa',((60,110,170),(245,190,140)),(.68,.44),[(110,110,150),(70,80,120)],((110,130,160),(30,60,95)),1)
paisaje('Lago',((90,160,215),(215,235,240)),(.25,.2),[(120,160,150),(60,115,90),(35,85,62)],((130,185,200),(35,95,115)),5)
paisaje('Atardecer',((70,45,110),(250,130,80)),(.5,.5),[(95,50,95),(50,30,65)],((190,100,95),(45,30,70)),8)
paisaje('Sierra',((120,175,225),(235,240,235)),(.8,.17),[(150,165,185),(95,125,130),(55,90,70)],((85,120,80),(45,75,45)),13)
