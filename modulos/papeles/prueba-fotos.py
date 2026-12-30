"""Fotos inventadas de papeles sobre una mesa, para la prueba. Escribe también dónde está cada esquina.
Uso: python3 prueba-fotos.py carpeta. Necesita Pillow y numpy."""
import json,os,sys
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
rng=np.random.default_rng(7);S=sys.argv[1];os.makedirs(S,exist_ok=True)
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/fonts/Carlito-Regular.ttf');W,H=1500,2000
def hoja(titulo):
    im=Image.new('RGB',(1240,1754),(250,249,245));d=ImageDraw.Draw(im);f=ImageFont.truetype(F,32);t=ImageFont.truetype(F,62)
    d.text((110,110),titulo,font=t,fill=(20,20,25));y=240;n=0
    L='El arrendatario pagará la renta de 640 euros al mes y conservará la vivienda en buen estado durante el año del contrato, sin hacer obras sin permiso por escrito del propietario.'.split()
    while y<1400:
        s=''
        while d.textlength(s,font=f)<900: s+=L[n%len(L)]+' ';n+=1
        d.text((110,y),s,font=f,fill=(30,30,35));y+=48
    d.text((110,1520),'TOTAL 1.284,50 €',font=t,fill=(20,20,20));d.line([(700,1560),(760,1520),(800,1590),(860,1530),(960,1580)],fill=(25,50,170),width=6);d.ellipse((980,1480,1130,1630),outline=(190,30,40),width=7);return im
def mesa(k):
    y,x=np.mgrid[0:H,0:W].astype(np.float32);v=np.sin(y/9+3*np.sin(x/300))
    b={'madera':np.stack([120+18*v,82+14*v,50+10*v],-1),'negra':np.full((H,W,3),(38,40,44),np.float32),'clara':np.full((H,W,3),(212,210,206),np.float32)}[k];return b+rng.normal(0,3,(H,W,1))
def foto(n,im,Q,k,sombra=False,giro=0):
    w,h=im.size;A=[];B=[]
    for (x,y),(u,v) in zip(Q,[(0,0),(w,0),(w,h),(0,h)]): A+=[[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]];B+=[u,v]
    c=np.linalg.solve(np.array(A,float),np.array(B,float));p=im.transform((W,H),Image.PERSPECTIVE,c,Image.BICUBIC);m=Image.new('L',im.size,255).transform((W,H),Image.PERSPECTIVE,c,Image.BICUBIC);a=np.asarray(m,np.float32)[...,None]/255
    s=np.asarray(m.transform((W,H),Image.AFFINE,(1,0,-14,0,1,-16)).filter(ImageFilter.GaussianBlur(16)),np.float32)[...,None]/255
    o=mesa(k)*(1-.35*s)*(1-a)+np.asarray(p,np.float32)*a;y,x=np.mgrid[0:H,0:W].astype(np.float32);l=.92-.25*x/W-.12*y/H
    if sombra: l=l*(1-.38/(1+np.exp(-(x*.8+y*.6-1500)/35)))
    o=np.clip(o*l[...,None]*np.array([1,.96,.88])+rng.normal(0,4,o.shape),0,255).astype(np.uint8);i=Image.fromarray(o).filter(ImageFilter.GaussianBlur(.7))
    (i.rotate(giro,expand=True) if giro else i).save(f'{S}/{n}.jpg',quality=88);V[n]=[[x/W,y/H] for x,y in Q]
V={};c=hoja('Contrato de alquiler');r=hoja('Recibo de la comunidad')
foto('1 madera',c,[(250,280),(1240,230),(1290,1700),(190,1750)],'madera',True)
foto('2 clara',r,[(300,250),(1260,300),(1200,1760),(210,1690)],'clara')
foto('3 del revés',r,[(230,260),(1270,250),(1250,1740),(240,1730)],'negra',giro=180)
foto('4 tumbada ñ',c,[(230,260),(1270,250),(1250,1740),(240,1730)],'madera',giro=90)
Image.fromarray(np.clip(rng.normal(128,3,(1200,900,3)),0,255).astype(np.uint8)).save(f'{S}/5 sin papel.jpg')
open(f'{S}/6 rota.jpg','wb').write(b'\xff\xd8nada')
json.dump(V,open(f'{S}/verdad.json','w'))
