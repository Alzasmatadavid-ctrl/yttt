"""Piel de las personas (gris neutro que el juego tiñe) y sus máscaras: pelo, barba y ropa interior.
uso: python skins.py <carpeta de fuentes>   (las mismas fuentes CC0 que human.py, con base.npz)"""
import numpy as np, os, sys
from PIL import Image, ImageFilter
R=sys.argv[1].rstrip('/')+'/'; X=R+'sys/x/'; TX=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../textures/')
def hairline(h,f,ax):
    """Dónde nace el pelo (decímetros): h sobre los ojos, f por delante del centro de la cabeza, ax a los lados. Frente, sien, patilla y nuca."""
    line=.60+.13*np.cos(ax*2.1)-.05*np.exp(-(ax/.12)**2); front=np.interp(h,[-.36,-.26,-.1,.12,.32,.62],[.44,.49,.51,.53,.61,.80]); low=np.interp(f,[-.5,-.25,-.02,.06,.14,.40,.43,.62],[-.66,-.60,-.42,-.12,.11,.11,-.33,-.33])
    return (((h>line)&(f>.45))|((f<=front)&(h>low)))&~((ax>.745)&(h<.10)&(f>-.02))
z=np.load(R+'base.npz'); V=z['V']; VT=z['VT']; F=z['F']; FT=z['FT']; wt=z['wt']
S=1024
def posmap(P,W):
    pm=np.zeros((S,S,3)); hit=np.zeros((S,S),bool); wm=np.zeros((S,S),'i4')
    for f,t in zip(F,FT):
        for a,b,c in((0,1,2),(0,2,3)):
            u=VT[[t[a],t[b],t[c]]]*[S,-S]+[0,S]; p=P[[f[a],f[b],f[c]]]
            x0,y0=np.floor(u.min(0)-1).astype(int); x1,y1=np.ceil(u.max(0)+1).astype(int)
            x0=max(x0,0);y0=max(y0,0);x1=min(x1,S-1);y1=min(y1,S-1)
            if x1<x0 or y1<y0: continue
            gx,gy=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
            d=(u[1,1]-u[2,1])*(u[0,0]-u[2,0])+(u[2,0]-u[1,0])*(u[0,1]-u[2,1])
            if abs(d)<1e-9: continue
            l0=((u[1,1]-u[2,1])*(gx-u[2,0])+(u[2,0]-u[1,0])*(gy-u[2,1]))/d; l1=((u[2,1]-u[0,1])*(gx-u[2,0])+(u[0,0]-u[2,0])*(gy-u[2,1]))/d; l2=1-l0-l1
            m=(l0>-.12)&(l1>-.12)&(l2>-.12)
            if not m.any(): continue
            sub=pm[y0:y1+1,x0:x1+1]; sub[m]=(l0[...,None]*p[0]+l1[...,None]*p[1]+l2[...,None]*p[2])[m]; hit[y0:y1+1,x0:x1+1]|=m
            wm[y0:y1+1,x0:x1+1][m]=W[f[a]]
    return pm,hit,wm
dom=wt.argmax(1)
B=['pelvis','spine_01','spine_02','spine_03','neck_01','head']
for tag,avg,src in(('m',z['avgM'],'young_caucasian_male/young_lightskinned_male_diffuse.png'),('f',z['avgF'],'young_caucasian_female/young_lightskinned_female_diffuse.png')):
    P=V+avg; pm,hit,wm=posmap(P,dom); x,y,zz=pm[...,0],pm[...,1],pm[...,2]
    im=np.asarray(Image.open(X+'skins/'+src).convert('RGB').resize((S,S),Image.LANCZOS)).astype(float)/255
    skin=hit&(y>-7)
    mean=np.median(im[hit&(wm<4)],0); det=np.clip(im/mean*.5,0,1)   # detalle: 0.5 = color de piel elegido
    # quita la sombra de pelo de la cabeza: se pinta aparte con el color de pelo
    lum=det.mean(2)
    limb=wm>=6; torso=(wm<4)|((wm>=12)&(wm<13))|((wm>=22)&(wm<23))
    crotch=P[:13380][np.abs(P[:13380,0])<.12][:,1]; 
    hipy=P[np.array([0])][0,1]
    # alturas de referencia (decímetros)
    from json import load
    vg=load(open(R+'anny/anny/data/mpfb2/mesh_metadata/basemesh_vertex_groups.json')); J=lambda n:P[vg[n][0][0]:vg[n][0][1]+1].mean(0)
    leg=J('joint-l-upper-leg'); pel=J('joint-pelvis'); sp2=J('joint-spine-2'); sh=J('joint-l-shoulder'); neck=J('joint-neck'); eye=J('joint-l-eye'); hd=J('joint-head')
    ax=np.abs(x); body=~((wm>=7)&(wm<=11)|(wm>=17)&(wm<=21))
    cut=leg[1]-.75-.55*np.clip((1.75-ax)/1.75,0,1)**1.5*0-ax*0
    brief=body&(y<pel[1]+.42-.10*np.cos(ax*1.2))&(y>leg[1]-1.35)
    if tag=='f': brief=body&(y<pel[1]+.30)&(y>leg[1]-.62+.62*np.clip(ax/1.7,0,1))
    cloth=brief&hit
    if tag=='f':
        bust=sp2[1]+.30; topc=bust+1.62-.55*np.clip((ax-.2)/1.2,0,1)*0
        band=body&(y>bust-.12)&(y<bust+1.45-.35*(zz<0))&(wm>=1)&(wm<4)
        strap=body&(np.abs(ax-.82)<.17)&(y>=bust+1.0)&(y<sh[1]+1.2)&((wm<4)|(wm==6)|(wm==16))
        cloth=(cloth|band|strap)&hit
    cl=np.asarray(Image.fromarray((cloth*255).astype('u1')).filter(ImageFilter.GaussianBlur(.9))).astype(float)/255
    # tela: tejido liso con dobladillo
    e=np.asarray(Image.fromarray((cloth*255).astype('u1')).filter(ImageFilter.GaussianBlur(3.2))).astype(float)/255
    yy,xx=np.mgrid[0:S,0:S]; fab=.5+.035*np.sin(xx*2.1)*np.sin(yy*2.1)-.16*np.clip(1-np.abs(e-.72)*9,0,1)
    det=det*(1-cl[...,None])+fab[...,None]*cl[...,None]
    # máscaras: pelo rapado, barba, bigote
    fwd=zz-hd[2]; h=y-eye[1]; head=wm==5
    scalp=head&hairline(h,fwd,ax)|(wm==4)&hairline(h,fwd,ax)&(fwd<0)
    mouth=J('joint-mouth'); jaw=J('joint-jaw')
    beard=(head|(wm==4))&(y<mouth[1]+.02+.62*np.clip((ax-.35)/.45,0,1))&(y>mouth[1]-.95)&(fwd>-.05)&(h<-.35)
    must=head&(y>mouth[1]+.05)&(y<mouth[1]+.30)&(ax<.36)&(fwd>.6)
    lip=np.zeros((S,S),bool)
    b=lambda m,r:np.asarray(Image.fromarray((m*255).astype('u1')).filter(ImageFilter.GaussianBlur(r)))
    rgba=np.dstack([np.clip(det,0,1)*255,(1-cl)*255]).astype('u1')
    # tapa los huecos sin usar
    Image.fromarray(rgba[...,:3]).save(TX+f'skin_{tag}.webp',quality=80); 
    Image.fromarray(np.dstack([b(scalp,6),b(beard,4),((cl)*255).astype('u1')])).resize((512,512),Image.LANCZOS).save(TX+f'skin_{tag}k.webp',quality=82)
