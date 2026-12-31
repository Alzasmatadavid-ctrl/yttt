"""Cuerpo humano del juego: malla, formas, músculos de la cara, raíces del pelo y ropa de otras épocas.
uso: python human.py <carpeta de fuentes>   (deja ../models/body.bin)
Fuentes, todas CC0: datos MPFB2 de MakeHuman (anny/anny/data/mpfb2) y su paquete de recursos (sys/x)."""
import numpy as np, gzip, json, os, re, sys, struct
R=sys.argv[1].rstrip('/')+'/'; D=R+'anny/anny/data/mpfb2/'; X=R+'sys/x/'; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../models/')
# ---------- malla base ----------
V=[];VT=[];F=[];FT=[];grp=None;GR={}
for l in open(D+'3dobjs/base.obj'):
    if l[:2]=='v ': V.append([float(x) for x in l.split()[1:4]])
    elif l[:3]=='vt ': VT.append([float(x) for x in l.split()[1:3]])
    elif l[:2]=='g ': grp=l.split()[1]
    elif l[:2]=='f ' and grp=='body': p=[x.split('/') for x in l.split()[1:]]; F.append([int(x[0])-1 for x in p]); FT.append([int(x[1])-1 for x in p])
    elif l[:2]=='f ': GR.setdefault(grp,[]).append([int(x.split('/')[0])-1 for x in l.split()[1:]])
V=np.array(V);VT=np.array(VT);N=len(V)
def tgt(p):
    d=np.zeros((N,3)); 
    for l in gzip.open(D+'targets/'+p+'.target.gz','rt'):
        s=l.split()
        if len(s)==4 and s[0]!='#': d[int(s[0])]=[float(x) for x in s[1:]]
    return d
def ex(p): return os.path.exists(D+'targets/'+p+'.target.gz')
def lr(p): return sum(tgt(p.replace('*',s)) for s in 'lr')
# ---------- formas generales ----------
T={}
for g in('female','male'):
    for m in('min','average','max'):
        for w in('min','average','max'): T[f'{g[0]}{m[0:2]}{w[0:2]}']=tgt(f'macrodetails/universal-{g}-young-{m}muscle-{w}weight')
    for r in('african','asian','caucasian'): T[f'{g[0]}_{r[:2]}']=tgt(f'macrodetails/{r}-{g}-young')
    for h in('min','max'): T[f'{g[0]}h{h}']=tgt(f'macrodetails/height/{g}-young-averagemuscle-averageweight-{h}height')
    T[f'{g[0]}ideal']=tgt(f'macrodetails/proportions/{g}-young-averagemuscle-averageweight-idealproportions')
MACRO=len(T)
# ---------- deslizadores: nombre -> (menos, más); cada lado suma varios ajustes ----------
S={
'headSize':(['head/head-scale-horiz-decr','head/head-scale-vert-decr','head/head-scale-depth-decr'],['head/head-scale-horiz-incr','head/head-scale-vert-incr','head/head-scale-depth-incr']),
'headWidth':(['head/head-scale-horiz-decr'],['head/head-scale-horiz-incr']),'headDepth':(['head/head-scale-depth-decr'],['head/head-scale-depth-incr']),'headHeight':(['head/head-scale-vert-decr'],['head/head-scale-vert-incr']),
'headShape':(['head/head-oval'],['head/head-square']),'headFat':(['head/head-fat-decr'],['head/head-fat-incr']),'age':([],['head/head-age-incr']),
'neckSize':(['neck/neck-scale-horiz-decr','neck/neck-scale-depth-decr'],['neck/neck-scale-horiz-incr','neck/neck-scale-depth-incr']),'neckLength':(['neck/neck-scale-vert-decr'],['neck/neck-scale-vert-incr']),
'forehead':(['forehead/forehead-scale-vert-decr'],['forehead/forehead-scale-vert-incr']),'browHeight':(['eyebrows/eyebrows-trans-down'],['eyebrows/eyebrows-trans-up']),'browAngle':(['eyebrows/eyebrows-angle-down'],['eyebrows/eyebrows-angle-up']),
'eyeSize':(['eyes/*-eye-scale-decr'],['eyes/*-eye-scale-incr']),'eyeHeight':(['eyes/*-eye-trans-down'],['eyes/*-eye-trans-up']),'eyeDist':(['eyes/*-eye-trans-in'],['eyes/*-eye-trans-out']),'eyeTilt':(['eyes/*-eye-corner2-down'],['eyes/*-eye-corner2-up']),'eyeOpen':(['eyes/*-eye-height2-decr'],['eyes/*-eye-height2-incr']),
'noseSize':(['nose/nose-scale-horiz-decr','nose/nose-scale-vert-decr','nose/nose-scale-depth-decr'],['nose/nose-scale-horiz-incr','nose/nose-scale-vert-incr','nose/nose-scale-depth-incr']),'noseWidth':(['nose/nose-width1-decr','nose/nose-width2-decr','nose/nose-width3-decr'],['nose/nose-width1-incr','nose/nose-width2-incr','nose/nose-width3-incr']),'noseHump':(['nose/nose-hump-decr'],['nose/nose-hump-incr']),'nosePoint':(['nose/nose-point-down'],['nose/nose-point-up']),
'mouthWidth':(['mouth/mouth-scale-horiz-decr'],['mouth/mouth-scale-horiz-incr']),'lips':(['mouth/mouth-upperlip-volume-decr','mouth/mouth-lowerlip-volume-decr','mouth/mouth-upperlip-height-decr','mouth/mouth-lowerlip-height-decr'],['mouth/mouth-upperlip-volume-incr','mouth/mouth-lowerlip-volume-incr','mouth/mouth-upperlip-height-incr','mouth/mouth-lowerlip-height-incr']),'mouthHeight':(['mouth/mouth-trans-down'],['mouth/mouth-trans-up']),'smile':(['mouth/mouth-angles-down'],['mouth/mouth-angles-up']),
'jaw':(['chin/chin-bones-decr'],['chin/chin-bones-incr']),'chinWidth':(['chin/chin-width-decr'],['chin/chin-width-incr']),'chinHeight':(['chin/chin-height-decr'],['chin/chin-height-incr']),'chinOut':(['chin/chin-prominent-decr'],['chin/chin-prominent-incr']),
'cheekbones':(['cheek/*-cheek-bones-decr'],['cheek/*-cheek-bones-incr']),'cheeks':(['cheek/*-cheek-volume-decr'],['cheek/*-cheek-volume-incr']),'earSize':(['ears/*-ear-scale-decr'],['ears/*-ear-scale-incr']),'earOut':(['ears/*-ear-wing-decr'],['ears/*-ear-wing-incr']),'earPoint':([],['ears/*-ear-shape-pointed']),
'chest':(['torso/measure-bust-circ-decr','torso/torso-muscle-pectoral-decr'],['torso/measure-bust-circ-incr','torso/torso-muscle-pectoral-incr']),'shoulders':(['torso/measure-shoulder-dist-decr'],['torso/measure-shoulder-dist-incr']),'back':(['torso/torso-muscle-dorsi-decr'],['torso/torso-muscle-dorsi-incr']),'vshape':(['torso/torso-vshape-decr'],['torso/torso-vshape-incr']),
'torsoWidth':(['torso/torso-scale-horiz-decr'],['torso/torso-scale-horiz-incr']),'torsoHeight':(['torso/torso-scale-vert-decr'],['torso/torso-scale-vert-incr']),'torsoDepth':(['torso/torso-scale-depth-decr'],['torso/torso-scale-depth-incr']),
'waist':(['torso/measure-waist-circ-decr'],['torso/measure-waist-circ-incr']),'belly':(['stomach/stomach-tone-incr'],['stomach/stomach-pregnant-incr']),'hip':(['hip/hip-scale-horiz-decr'],['hip/hip-scale-horiz-incr']),'glutes':(['buttocks/buttocks-volume-decr'],['buttocks/buttocks-volume-incr']),
'armLength':(['arms/measure-upperarm-length-decr','arms/measure-lowerarm-length-decr'],['arms/measure-upperarm-length-incr','arms/measure-lowerarm-length-incr']),'upperArm':(['arms/*-upperarm-scale-horiz-decr','arms/*-upperarm-scale-depth-decr'],['arms/*-upperarm-scale-horiz-incr','arms/*-upperarm-scale-depth-incr']),'lowerArm':(['arms/*-lowerarm-scale-horiz-decr','arms/*-lowerarm-scale-depth-decr'],['arms/*-lowerarm-scale-horiz-incr','arms/*-lowerarm-scale-depth-incr']),'deltoid':(['arms/*-upperarm-shoulder-muscle-decr'],['arms/*-upperarm-shoulder-muscle-incr']),'hand':(['hands/*-hand-scale-decr'],['hands/*-hand-scale-incr']),
'legLength':(['legs/measure-upperleg-height-decr','legs/measure-lowerleg-height-decr'],['legs/measure-upperleg-height-incr','legs/measure-lowerleg-height-incr']),'thigh':(['legs/*-upperleg-scale-horiz-decr','legs/*-upperleg-scale-depth-decr'],['legs/*-upperleg-scale-horiz-incr','legs/*-upperleg-scale-depth-incr']),'calf':(['legs/*-lowerleg-scale-horiz-decr','legs/*-lowerleg-scale-depth-decr'],['legs/*-lowerleg-scale-horiz-incr','legs/*-lowerleg-scale-depth-incr']),'foot':(['feet/*-foot-scale-decr'],['feet/*-foot-scale-incr'])}
def side(l):
    d=np.zeros((N,3))
    for p in l: d+= lr(p) if '*' in p else tgt(p)
    return d
SL=[]
for k,(a,b) in S.items():
    for n,l in(('-',a),('+',b)):
        if l: SL.append((k+n,side(l)))
# ---------- piezas ajustadas a la malla ----------
def asset(obj,mh):
    v=[];vt=[];f=[]
    for l in open(X+obj):
        if l[:2]=='v ': v.append(1)
        elif l[:3]=='vt ': vt.append([float(x) for x in l.split()[1:3]])
        elif l[:2]=='f ':
            p=[(int(a.split('/')[0])-1,int(a.split('/')[1])-1) for a in l.split()[1:]]
            f+= [[p[0],p[i],p[i+1]] for i in range(1,len(p)-1)]
    refs=[];sc=[None]*3;on=False;dele=[];ind=False
    for l in open(X+mh):
        s=l.split()
        if not s: 
            continue
        if s[0] in('x_scale','y_scale','z_scale'): sc['xyz'.index(s[0][0])]=(int(s[1]),int(s[2]),float(s[3]))
        elif s[0]=='verts': on=True
        elif s[0]=='delete_verts': on=False;ind=True
        elif re.match(r'^[a-zA-Z]',s[0]): 
            if ind or on and len(refs)==len(v): on=False
            if ind and s[0]!='-': ind=False
        elif on and re.match(r'^\d',s[0]):
            refs.append([int(s[0])]*3+[1,0,0,0,0,0] if len(s)==1 else [int(x) for x in s[:3]]+[float(x) for x in s[3:9]])
        elif ind:
            q=re.sub(r'\s*-\s*','-',l.strip()).split()
            for e in q:
                a=e.split('-'); dele+=range(int(a[0]),int(a[-1])+1)
    assert len(refs)==len(v),(obj,len(refs),len(v))
    m={};U=[];I=[];uv=[]
    for t in f:
        for c in t:
            if c not in m: m[c]=len(U);U.append(c[0]);uv.append(vt[c[1]])
            I.append(m[c])
    return dict(refs=refs,sc=sc,map=U,uv=uv,idx=I,dele=dele)
A={'bodyM':('proxymeshes/male1591/male1591.obj','proxymeshes/male1591/male1591.proxy'),'bodyF':('proxymeshes/female1605/female1605.obj','proxymeshes/female1605/female1605.proxy'),'bodyL':('proxymeshes/proxy741/proxy741.obj','proxymeshes/proxy741/proxy741.proxy'),
'eyes':('eyes/low-poly/low-poly.obj','eyes/low-poly/low-poly.mhclo'),'lashes':('eyelashes/eyelashes01/eyelashes01.obj','eyelashes/eyelashes01/eyelashes01.mhclo')}
for n in('001','004','007','010'): A['brow'+n]=(f'eyebrows/eyebrow{n}/eyebrow{n}.obj',f'eyebrows/eyebrow{n}/eyebrow{n}.mhclo')
CLO={'work':('male_worksuit01','male_worksuit01'),'casual':('male_casualsuit04','male_casualsuit04'),'casualF':('female_casualsuit01','female_casualsuit01'),'sport':('female_sportsuit01','female_sportsuit01'),'shoes':('shoes01','shoes01'),'fedora':('fedora01','fedora')}
for k,(d,o) in CLO.items(): A[k]=(f'clothes/{d}/{o}.obj',f'clothes/{d}/{d}.mhclo')
P={k:asset(*v) for k,v in A.items()}
# ---------- cuerpo detallado (la malla completa) y dentadura ----------
def whole(faces,uvs):
    m={};U=[];I=[];uv=[]
    for f,t in zip(faces,uvs):
        q=list(zip(f,t))
        for a in range(1,len(q)-1):
            for c in(q[0],q[a],q[a+1]):
                if c not in m: m[c]=len(U);U.append(c[0]);uv.append(c[1] if isinstance(c[1],tuple) else VT[c[1]])
                I.append(m[c])
    ids=sorted(set(U)); at={v:i for i,v in enumerate(ids)}; return dict(refs=[[v]*3+[1,0,0,0,0,0] for v in ids],sc=[None]*3,map=[at[v] for v in U],uv=uv,idx=I,dele=[])
P['bodyH']=whole(F,FT); tf=[(f,k) for k,g in enumerate(('helper-upper-teeth','helper-lower-teeth','helper-tongue')) for f in GR[g]]; P['teeth']=whole([f for f,_ in tf],[[(k/2,0.)]*len(f) for f,k in tf])
# ---------- huesos ----------
rig=json.load(open(D+'rigs/standard/rig.game_engine.json')); W=json.load(open(D+'rigs/standard/weights.game_engine.json'))['weights']; VG=json.load(open(D+'mesh_metadata/basemesh_vertex_groups.json'))
B=['pelvis','spine_01','spine_02','spine_03','neck_01','head']+[b+s for s in('_l','_r') for b in('clavicle','upperarm','lowerarm','hand','thumb_01','index_01','thigh','calf','foot','ball')]
parent={b:rig[b]['parent'] for b in B}
def bone(b):
    if b=='Root': return 'pelvis'
    m=re.match(r'(thumb|index|middle|ring|pinky)_\d+(_[lr])',b)
    return (('thumb_01' if m[1]=='thumb' else 'index_01')+m[2]) if m else b
def cube(e):
    if e['strategy']=='CUBE': a,b=VG[e['cube_name']][0]; return list(range(a,b+1))
    return e['vertex_indices']
J=[cube(rig[b]['head']) for b in B]
extra={'eyeL':'joint-l-eye','eyeR':'joint-r-eye','top':'joint-head-2','mouth':'joint-mouth','toeL':'joint-l-foot-2','ground':'joint-ground'}
J+= [cube({'strategy':'CUBE','cube_name':c}) for c in extra.values()]
wt=np.zeros((N,len(B)))
for b,l in W.items():
    k=B.index(bone(b))
    for i,w in l: wt[i,k]+=w
# ---------- vértices usados ----------
used=set(sum(J,[]))
for p in P.values():
    for r in p['refs']: used.update(r[:3])
    for s in p['sc']:
        if s: used.update(s[:2])
hv=wt[:,5]>.35; used=np.array(sorted(used,key=lambda i:(not hv[i],i))); HN=int(hv[used].sum()); new=-np.ones(N,int); new[used]=np.arange(len(used)); print('usados',len(used),'macros',MACRO,'ajustes',len(SL))
# ---------- binario ----------
blob=bytearray(); head={'n':len(used),'hn':HN,'bones':B,'parent':[B.index(parent[b]) if parent[b] in B else -1 for b in B],'extra':list(extra)}
def put(a):
    while len(blob)%4: blob.append(0)
    o=len(blob); blob.extend(a.tobytes()); return [o,int(a.size)]
c=V.copy(); head['base']=put(np.round(c[used]*3500).astype('<i2')); head['q']=3500
top=np.argsort(-wt[used],1)[:,:4]; tw=np.take_along_axis(wt[used],top,1); tw/=np.maximum(tw.sum(1,keepdims=True),1e-6); head['si']=put(top.astype('u1')); head['sw']=put(np.round(tw*255).astype('u1'))
head['joints']=[[int(new[i]) for i in j] for j in J]
head['macro']={}
for k,d in T.items():
    # la cabeza va aparte: su media se guarda exacta y lo que queda es pequeño, así no aparecen escalones en la cara
    d=d[used]; o=d[:HN].mean(0); a=d[:HN]-o; b=d[HN:]; sa=max(np.abs(a).max(),1e-6)/127; w=np.abs(b).max()>3.2; sb=max(np.abs(b).max(),1e-6)/(32000 if w else 127)
    head['macro'][k]=[[float(x) for x in o],put(np.round(a/sa).astype('i1')),float(sa),put(np.round(b/sb).astype('<i2' if w else 'i1')),float(sb),int(w)]
head['sl']={}
for k,d in SL:
    d=d[used]; s=max(np.abs(d).max(),1e-6)/127; q=np.round(d/s).astype('i1'); ix=np.nonzero(np.abs(d).max(1)>max(.004,s))[0]
    head['sl'][k]=[put(ix.astype('<u2')),put(q[ix]),float(s)]
# ---------- músculos de la cara ----------
E='expression/units/caucasian/'
UNITS={'blinkL':['eye-left-closure'],'blinkR':['eye-right-closure'],'wide':['eye-left-opened-up','eye-right-opened-up'],'squint':['eye-left-slit','eye-right-slit'],'browDn':['eyebrows-left-down','eyebrows-right-down'],'browUpL':['eyebrows-left-up'],'browUpR':['eyebrows-right-up'],'browIn':['eyebrows-left-inner-up','eyebrows-right-inner-up'],'browOut':['eyebrows-left-extern-up','eyebrows-right-extern-up'],
'smile':['mouth-corner-puller'],'frown':['mouth-depression'],'sad':['mouth-depression-retraction'],'open':['mouth-open'],'press':['mouth-compression'],'pucker':['mouth-pursing'],'round':['mouth-protusion'],'stretch':['mouth-retraction'],'grin':['mouth-upward-retraction'],'part':['mouth-parling'],'lift':['mouth-elevation'],'sneer':['nose-left-elevation','nose-right-elevation'],'flare':['nose-left-dilatation','nose-right-dilatation'],'neck':['neck-platysma']}
head['face']={}
for k,l in UNITS.items():
    d=sum(tgt(E+x) for x in l)[used]; s=max(np.abs(d).max(),1e-6)/127; q=np.round(d/s).astype('i1'); ix=np.nonzero(np.abs(q).max(1)>0)[0]; head['face'][k]=[put(ix.astype('<u2')),put(q[ix]),float(s)]; print(k,len(ix),round(float(np.abs(d).max()),3),end=' · ')
print()
# ---------- raíces del pelo y de la barba, ordenadas para que cualquier principio de la lista reparta bien ----------
vg=lambda n:V[VG[n][0][0]:VG[n][0][1]+1].mean(0); A0=V+T['mavav']; vm=lambda n:A0[VG[n][0][0]:VG[n][0][1]+1].mean(0); eye,hdj,mouth=vm('joint-l-eye'),vm('joint-head'),vm('joint-mouth')
def roots(ok,N0,seed):
    r=np.random.RandomState(seed); tri=np.array([[f[0],f[a],f[a+1]] for f in F for a in(1,2)]); tri=tri[wt[tri][:,:,4:6].sum(2).min(1)>.6]; Q=A0[tri]; ar=np.linalg.norm(np.cross(Q[:,1]-Q[:,0],Q[:,2]-Q[:,0]),axis=1); k=r.choice(len(tri),60000,p=ar/ar.sum()); a,b=r.rand(2,60000); m=a+b>1; a[m]=1-a[m]; b[m]=1-b[m]; w=np.stack([1-a-b,a,b],1); p=(Q[k]*w[...,None]).sum(1); n=np.cross(Q[k][:,1]-Q[k][:,0],Q[k][:,2]-Q[k][:,0]); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    g=ok(p,n); p,w,k=p[g],w[g],k[g]; pick=[0]; d=np.linalg.norm(p-p[0],axis=1)
    for _ in range(min(N0,len(p))-1): j=int(d.argmax()); pick.append(j); d=np.minimum(d,np.linalg.norm(p-p[j],axis=1))
    print('raíces',len(p),'elegidas',len(pick),'separación',round(float(d.max()),3)); return {'r':put(new[tri[k[pick]]].astype('<u2')),'w':put(np.round(w[pick]*65535).astype('<u2'))}
def hairline(h,f,ax):
    """Dónde nace el pelo (decímetros): h sobre los ojos, f por delante del centro de la cabeza, ax a los lados. Frente, sien, patilla y nuca."""
    line=.60+.13*np.cos(ax*2.1)-.05*np.exp(-(ax/.12)**2); front=np.interp(h,[-.36,-.26,-.1,.12,.32,.62],[.44,.49,.51,.53,.61,.80]); low=np.interp(f,[-.5,-.25,-.02,.06,.14,.40,.43,.62],[-.66,-.60,-.42,-.12,.11,.11,-.33,-.33])
    return (((h>line)&(f>.45))|((f<=front)&(h>low)))&~((ax>.745)&(h<.10)&(f>-.02))
def scalp(p,n): return hairline(p[:,1]-eye[1],p[:,2]-hdj[2],np.abs(p[:,0]))
def beard(p,n):
    h=p[:,1]-mouth[1]; f=p[:,2]-hdj[2]; ax=np.abs(p[:,0]); must=(h>.075)&(h<.30)&(ax<.40)&(f>.55); lip=(np.abs(h)<.10)&(ax<.30)&(f>.6); jaw=(h<.02+.75*np.clip((ax-.36)/.42,0,1))&(h>-.72-.25*(f<.7))&(f>.0); return (must|jaw)&~lip&(n[:,1]>-.985)
head['roots']={'scalp':roots(scalp,720,3),'beard':roots(beard,340,5)}
head['parts']={}
for k,p in P.items():
    r=np.array(p['refs']); print(k,'peso',np.abs(r[:,3:6]).max().round(2),'sep',np.abs(r[:,6:9]).max().round(2),end=' ')
    head['parts'][k]={'r':put(new[r[:,:3].astype(int)].astype('<u2')),'w':put(np.round(np.clip(r[:,3:6],-8,8)*4000).astype('<i2')),'d':put(np.round(np.clip(r[:,6:9],-8,8)*4000).astype('<i2')),'map':put(np.array(p['map']).astype('<u2')),'uv':put(np.round(np.clip(np.array(p['uv']),0,1)*65535).astype('<u2')),'idx':put(np.array(p['idx']).astype('<u2')),
      'sc':[[int(new[s[0]]),int(new[s[1]]),s[2]] if s else None for s in p['sc']]}
    if p['dele']:
        dl=set(p['dele'])
        for b in('bodyM','bodyF'): head['parts'][k]['hide'+b[-1]]=put(np.array([i for i,r in enumerate(P[b]['refs']) if all(int(x) in dl for x in r[:3])],dtype='<u2'))
h=json.dumps(head,separators=(',',':')).encode()
h+=b' '*((-len(h)-4)%4)
z=gzip.compress(struct.pack('<I',len(h))+h+bytes(blob),9); open(OUT+'body.bin','wb').write(z); print('bin',(len(h)+len(blob))//1024,'KB','gz',len(z)//1024,'KB'); 
for k,p in P.items(): print(k,len(p['map']),len(p['idx'])//3,end=' · ')
