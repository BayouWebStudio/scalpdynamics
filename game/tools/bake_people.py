"""Builds ../people-data.js from the CC0 MakeHuman data in the npm package ara3d-data.
   python3 bake_people.py <ara3d-data/assets> <node_modules/meshoptimizer/index.js> <work dir>"""
import sys,os,gzip,json,struct,subprocess,base64,io
import numpy as np
from PIL import Image,ImageDraw
A,MO,WK=sys.argv[1:4];HERE=os.path.dirname(os.path.abspath(__file__));os.makedirs(WK,exist_ok=True)
DT=dict(Uint32Array='<u4',Uint8Array='u1',Float32Array='<f4',Uint16Array='<u2',Int16Array='<i2')
def pack(f):
    b=gzip.decompress(open(os.path.join(A,f),'rb').read());n=struct.unpack('<I',b[4:8])[0];h=json.loads(b[8:8+n]);s=(8+n+3)&~3
    return h['meta'],{a['name']:np.frombuffer(b,DT[a['type']],a['length'],s+a['offset']) for a in h['arrays']}
meta,B=pack('base.pack');BP=B['positions'].reshape(-1,3).astype(float);NB=len(meta['bones']);BN=[b['name'] for b in meta['bones']]
def target(name):
    m,a=pack('web/targets/'+name+'.pack');(s,n,q),=[v for v in m['targets'].values()];d=np.zeros_like(BP)
    def ax(k):return (a[k+'lo'].astype(np.uint16)|(a[k+'hi'].astype(np.uint16)<<8)).astype(np.int16).astype(float)
    x=np.stack([ax('x'),ax('y'),ax('z')],1)
    idx=np.cumsum(a['idx'].astype(int));return idx,np.cumsum(x,0)*q,d
def tgt(name,w=1.):
    idx,x,d=target(name);d[idx]=x*w;return d
mac=lambda n,w=1.:tgt('macrodetails_'+n,w)
def shape(g,race='caucasian'):
    p=BP+mac(f'{race}-{g}-young')+mac(f'proportions_{g}-young-averagemuscle-averageweight-idealproportions',.7)
    return p+(mac('universal-male-young-maxmuscle-averageweight',.35) if g=='male' else mac('universal-female-young-averagemuscle-minweight',.15))

# ---------- skeleton of the game (see Rig in people.js); half joints share the bend between two bones
BONES='hips waist chest neck head'.split()+[f'{b}{s}' for s in'AB' for b in('clav','arm','elbow','fore','wrist','hand','knuck','finger','thumb')]+[f'{b}{s}' for s in'lr' for b in('hip','thigh','knee','shin','foot')]
BI={b:i for i,b in enumerate(BONES)};NBO=len(BONES)
# game side A / l is -x; MakeHuman .L is +x
def bone_of(n):
    b,_,s=n.partition('.');a={'R':'A','L':'B'}.get(s,'');l={'R':'l','L':'r'}.get(s,'')
    if b in('root','pelvis','spine05'):return'hips'
    if b in('spine04','spine03'):return'waist'
    if b in('spine02','spine01','breast','clavicle'):return'chest'
    if b in('neck01','neck02'):return'neck'
    if b=='shoulder01':return'clav'+a
    if b.startswith('upperarm'):return'arm'+a
    if b=='lowerarm01':return'fore'+a
    if b=='lowerarm02':return'wrist'+a
    if b=='wrist' or b.startswith('metacarpal'):return'hand'+a
    if b.startswith('finger1'):return'thumb'+a
    if b.startswith('finger'):return('knuck' if b.endswith('-1') else'finger')+a
    if b.startswith('upperleg'):return'thigh'+l
    if b.startswith('lowerleg'):return'shin'+l
    if b.startswith('foot') or b.startswith('toe'):return'foot'+l
    return'head'
MAPB=np.array([BI[bone_of(n)] for n in BN])
W=np.zeros((len(BP),NBO));off=B['wOff'].astype(int)
vi=np.repeat(np.arange(len(BP)),np.diff(off));np.add.at(W,(vi,MAPB[B['wBone']]),B['wVal'])
bare=W.sum(1)<1e-6;W[bare,BI['hips']]=1;W/=W.sum(1,keepdims=True)
def half(a,b,h):
    m=np.minimum(W[:,BI[a]],W[:,BI[b]]);W[:,BI[a]]-=m;W[:,BI[b]]-=m;W[:,BI[h]]+=2*m
half('hips','chest','waist')
for s in'AB':half('chest','arm'+s,'clav'+s);half('arm'+s,'fore'+s,'elbow'+s)
for s in'lr':half('hips','thigh'+s,'hip'+s);half('thigh'+s,'shin'+s,'knee'+s)

def rot(a,b): # smallest rotation taking a to b
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
def halfrot(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);return rot(a,a+b)
def ry(t):return np.array([[np.cos(t),0,np.sin(t)],[0,1,0],[-np.sin(t),0,np.cos(t)]])
class Rig:
    """joint positions of one body, and the matrices that stand it upright with straight arms and legs"""
    def __init__(s,P):
        J=lambda n,e='head':P[meta['joints'][n+'____'+e]].mean(0)
        hipc=(J('upperleg01.L')+J('upperleg01.R'))/2;sole=P[:13380,1].min();k=s.k=.84/(hipc[1]-sole)
        s.c=np.array([0,sole,hipc[2]]);U=lambda p:(p-s.c)*k
        X={'hips':(np.eye(3),hipc,np.array([0,.84,0]))};up=lambda p:U(p)
        X['waist']=X['chest']=X['hips'];n1=J('neck01');n2=J('head');X['neck']=(np.eye(3),n1,U(n1));X['head']=(np.eye(3),n2,U(n2))
        dn=np.array([0,-1.,0]);D=s.dim={}
        for a,m,sg in(('A','.R',-1),('B','.L',1)):
            sh,el,wr=J('upperarm01'+m),J('lowerarm01'+m),J('wrist'+m);kn=(J('finger2-1'+m)+J('finger3-1'+m)+J('finger4-1'+m)+J('finger5-1'+m))/4;k2=(J('finger2-2'+m)+J('finger3-2'+m)+J('finger4-2'+m)+J('finger5-2'+m))/4;th=J('finger1-1'+m)
            S=U(sh)-np.array([sg*.022,.034,0]);ua=np.linalg.norm(el-sh)*k;fa=np.linalg.norm(wr-el)*k;pa=np.linalg.norm(kn-wr)*k;Ra=rot(el-sh,dn);Rf=rot(Ra@(wr-el),dn)@Ra
            lat=J('finger2-1'+m)-J('finger5-1'+m);Rh0=rot(Rf@(kn-wr),dn)@Rf;l=Rh0@lat;tw=-np.arctan2(l[0],l[2])
            Rh=ry(tw)@Rh0;Rw=ry(tw/2)@Rf;E=S+dn*ua;Wp=E+dn*fa;Kp=Wp+dn*pa;f=Rh@(k2-kn);fl=np.linalg.norm(k2-kn)*k
            Rk=rot(f,dn)@Rh;K2=Kp+dn*fl;t2=(J('finger2-3'+m,'tail')+J('finger3-3'+m,'tail')+J('finger4-3'+m,'tail')+J('finger5-3'+m,'tail'))/4;Rg=rot(Rk@(t2-k2),dn)@Rk
            X['arm'+a]=(Ra,sh,S);X['elbow'+a]=(halfrot(Ra@(wr-el),dn)@Ra,el,E);X['fore'+a]=(Rf,el,E);X['wrist'+a]=(Rw,wr,Wp);X['hand'+a]=(Rh,wr,Wp);X['knuck'+a]=(Rk,kn,Kp);X['finger'+a]=(Rg,k2,K2);X['thumb'+a]=(Rh,th,Wp+Rh@(th-wr)*k)
            if a=='B':D.update(sx=S[0],sy=S[1]-.84,sz=S[2],ua=ua,fa=fa,pa=pa,fl=fl,tx=X['thumb'+a][2][0]-Wp[0],ty=X['thumb'+a][2][1]-Wp[1],tz=X['thumb'+a][2][2],twist=tw)
            # collar area turns half way with the arm so the armpit keeps its volume
            ax=Ra;X['clav'+a]=(rot(el-sh,(el-sh)/np.linalg.norm(el-sh)+dn),sh,S+np.array([sg*.006,.013,0]))
        for a,m,sg in(('l','.R',-1),('r','.L',1)):
            h,kn,an=J('upperleg01'+m),J('lowerleg01'+m),J('foot'+m);H=U(h);H=np.array([H[0],.84,0]);Rt=rot(kn-h,dn);Rs=rot(an-kn,dn);tl=np.linalg.norm(kn-h);sl=np.linalg.norm(an-kn);full=(.84/k-(an[1]-sole))*k;q=full/(tl+sl)
            Kn=H+dn*tl*q;An=Kn+dn*sl*q
            X['hip'+a]=(rot(kn-h,(kn-h)/np.linalg.norm(kn-h)+dn),h,H);X['thigh'+a]=(Rt,h,H);X['knee'+a]=(halfrot(Rt@(an-kn),dn)@Rt,kn,Kn);X['shin'+a]=(Rs,kn,Kn);X['foot'+a]=(np.eye(3),an,An)
            if a=='r':D.update(hx=H[0],th=tl*q,sh=sl*q,an=An[1])
        D.update(ny=U(n1)[1]-.84,nz=U(n1)[2],hy=U(n2)[1]-.84,hz=U(n2)[2],top=U(P[:13380][P[:13380,1].argmax()])[1]);s.X=[X[b] for b in BONES];s.J=J;s.U=U
    def pose(s,V,w):
        o=np.zeros_like(V)
        for i,(R,p,t) in enumerate(s.X):
            m=w[:,i]>0
            if m.any():o[m]+=w[m,i:i+1]*(((V[m]-p)*s.k)@R.T+t)
        for a in'AB':# bring spread fingers together
            k=s.X[BI['knuck'+a]][2];t=np.clip((k[1]-o[:,1])/.09,0,1)*(w[:,BI['knuck'+a]]+w[:,BI['finger'+a]]);o[:,2]-=(o[:,2]-k[2])*.30*t
        return o
def tri(q,sizes=None):
    q=q.reshape(-1,4);t=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);return t
class Part:
    """a mesh fitted to the base body: proxies follow it through weighted references"""
    def __init__(s,f=None):
        if f is None:
            s.n=len(BP);s.fit=lambda P:P.copy();s.w=W;s.fv=tri(B['faceVerts']);s.fu=tri(B['faceUVs']);s.uv=B['uvs'].reshape(-1,2);s.dele=np.array([],int)
        else:
            m,a=pack('proxies/'+f+'.pack');r=a['refs'].reshape(-1,3).astype(int);w=a['weights'].reshape(-1,3).astype(float);of=a['offsets'].reshape(-1,3).astype(float);sc=m['scale']
            s.refs=r;s.fit=lambda P:(P[r]*w[:,:,None]).sum(1)+of*np.array([abs(P[q[0],i]-P[q[1],i])/q[2] for i,q in enumerate(sc)])
            s.w=np.clip((W[r]*w[:,:,None]).sum(1),0,None);s.w/=s.w.sum(1,keepdims=True)
            fs=a['faceSizes'].astype(int);fv,fu=a['faceVerts'].astype(int),a['faceUVs'].astype(int);o=np.concatenate([[0],np.cumsum(fs)[:-1]]);T,Ut=[],[]
            for c in(1,2):
                k=fs>c+1;T.append(np.stack([fv[o[k]],fv[o[k]+c],fv[o[k]+c+1]],1));Ut.append(np.stack([fu[o[k]],fu[o[k]+c],fu[o[k]+c+1]],1))
            s.fv,s.fu=np.concatenate(T),np.concatenate(Ut);s.uv=a['uvs'].reshape(-1,2);s.dele=a['deleteVerts'].astype(int);s.n=len(r)

# ---------- meshes ----------
SMOOTH=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
class Body:
    def __init__(s,g):
        s.g=g;s.P=P=shape(g);s.rig=r=Rig(P);y='young';s.M={}
        s.M['heavy']=P+mac(f'universal-{g}-young-averagemuscle-maxweight',.75)
        for q,n in(('african','af'),('asian','as')):d_=mac(f'{q}-{g}-young')-mac(f'caucasian-{g}-young');hw_=(W[:,BI['head']]>.95)&(np.arange(len(BP))<13380);s.M[n]=P+d_-d_[hw_].mean(0)
        s.M['smile']=P+tgt('mouth_mouth-angles-up',1.5)+tgt('mouth_mouth-scale-horiz-incr',.35)+tgt('mouth_mouth-dimples-in',.6)
        s.M['frown']=P+tgt('mouth_mouth-angles-down',1.5)+tgt('mouth_mouth-scale-horiz-decr',.2)
        s.M['browup']=P+tgt('eyebrows_eyebrows-trans-up',.9);s.M['browdown']=P+tgt('eyebrows_eyebrows-trans-down',.7)+tgt('eyebrows_eyebrows-angle-down',.9)
        # eyelids: turn each lid about the middle of its eye
        q=P.copy();raw=np.zeros((len(BP),NB));np.add.at(raw,(vi,B['wBone'].astype(int)),B['wVal'])
        for m in('.L','.R'):
            c=r.J('eye'+m)
            for b,ang in(('orbicularis03',.62),('orbicularis04',-.16)):
                w=raw[:,BN.index(b+m)]
                for i in np.where(w>.01)[0]:
                    a=ang*min(1,w[i]*1.25);d=q[i]-c;q[i]=c+np.array([d[0],d[1]*np.cos(a)-d[2]*np.sin(a),d[1]*np.sin(a)+d[2]*np.cos(a)])
        s.M['blink']=q;s.seam=r.dim['ny']+.84+.02
def normals(pos,tri,n):
    N=np.zeros((n,3));f=np.cross(pos[tri[:,1]]-pos[tri[:,0]],pos[tri[:,2]]-pos[tri[:,0]])
    for k in range(3):np.add.at(N,tri[:,k],f)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
class Mesh: pass
def build(b,part,morphs,keep=None):
    r=b.rig;V=r.pose(part.fit(b.P),part.w);N=normals(V,part.fv,part.n);fv,fu=part.fv,part.fu
    if keep is not None:fv,fu=fv[keep],fu[keep]
    key=fv.astype(np.int64)*1000003+fu;u,inv=np.unique(key.reshape(-1),return_inverse=True);v=(u//1000003).astype(int);t=(u%1000003).astype(int)
    m=Mesh();m.pos=V[v];m.nrm=N[v];m.uv=part.uv[t].astype(float);m.w=part.w[v];m.tri=inv.reshape(-1,3);m.src=v;m.lock=np.zeros(len(v),bool)
    m.mor={k:((r.pose(part.fit(b.M[k]),part.w)-V)*(SMOOTH(V[:,1],b.seam,b.seam+.05)[:,None] if k in('af','as') else 1))[v] for k in morphs};return m
def attr(m):return np.concatenate([m.pos,m.nrm,m.uv,m.w]+[m.mor[k] for k in m.mor],1)
def unattr(m,A):
    o=Mesh();o.pos,o.nrm,o.uv=A[:,:3],A[:,3:6],A[:,6:8];o.w=A[:,8:8+NBO];i=8+NBO;o.mor={}
    for k in m.mor:o.mor[k]=A[:,i:i+3];i+=3
    o.lock=np.zeros(len(A),bool);return o
def sub(m,tri):
    u,inv=np.unique(tri.reshape(-1),return_inverse=True);o=unattr(m,attr(m)[u]);o.tri=inv.reshape(-1,3);o.lock=m.lock[u];o.src=m.src[u] if hasattr(m,'src') else None;return o
def clip(m,axis,c,side): # keep the part where side*(p[axis]-c)>=0, cutting triangles cleanly
    A=[*attr(m)];d=side*(m.pos[:,axis]-c) if axis is not None else c;out=[];cache={}
    def cut(i,j):
        k=(min(i,j),max(i,j))
        if k not in cache:
            t=d[k[0]]/(d[k[0]]-d[k[1]]);A.append(A[k[0]]*(1-t)+A[k[1]]*t);cache[k]=len(A)-1
        return cache[k]
    for t in m.tri:
        poly=[]
        for a in range(3):
            i,j=t[a],t[(a+1)%3]
            if d[i]>=0:poly.append(i)
            if (d[i]>=0)!=(d[j]>=0):poly.append(cut(i,j))
        for q in range(1,len(poly)-1):out.append([poly[0],poly[q],poly[q+1]])
    A=np.array(A);o=unattr(m,A);o.tri=np.array(out,int);o.src=np.full(len(A),-1);return sub(o,o.tri)
def join(*ms):
    A=np.concatenate([attr(m) for m in ms]);o=unattr(ms[0],A);n=0;T=[]
    for m in ms:T.append(m.tri+n);n+=len(m.pos)
    o.tri=np.concatenate(T);o.lock=np.concatenate([m.lock for m in ms]);o.src=np.full(len(A),-1);return o
def comps(m): # connected pieces, welded by position
    _,inv=np.unique(np.round(m.pos*1e5).astype(np.int64),axis=0,return_inverse=True);inv=inv.reshape(-1);par=np.arange(inv.max()+1)
    def f(x):
        while par[x]!=x:par[x]=par[par[x]];x=par[x]
        return x
    for t in inv[m.tri]:
        a=f(t[0]);par[f(t[1])]=a;par[f(t[2])]=a
    root=np.array([f(x) for x in range(len(par))]);return root[inv][m.tri[:,0]]
JOBS=[]
def queue(m,target,error=.02,lock=False):m.job=len(JOBS);JOBS.append((m,target,error,lock));return m
def run_jobs():
    L=[]
    for i,(m,t,e,l) in enumerate(JOBS):
        f=f'{WK}/j{i}'
        with open(f,'wb') as h:
            h.write(struct.pack('<II',len(m.pos),m.tri.size));h.write(m.pos.astype('<f4').tobytes());h.write(np.concatenate([m.nrm,m.uv],1).astype('<f4').tobytes());h.write(m.lock.astype('<u4').tobytes());h.write(m.tri.astype('<u4').tobytes())
        L.append(dict(**{'in':f,'out':f+'.o'},target=t,error=e,lock=l))
    subprocess.run(['node',HERE+'/simplify.mjs',os.path.abspath(MO)],input=json.dumps(L).encode(),check=True)
    for i,(m,*_) in enumerate(JOBS):m.low=sub(m,np.fromfile(f'{WK}/j{i}.o','<u4').reshape(-1,3).astype(int))

FACE=['heavy','af','as','smile','frown','browup','browdown','blink'];SKULL=['heavy','af','as']
PEOPLE={};EXTRA={}
for g,G in(('male','m'),('female','f')):
    b=Body(g);r=b.rig;D=r.dim;base=Part();V=r.pose(b.P,W);N=normals(V,base.fv,len(BP));full=build(b,base,FACE)
    onhead=(W[:,BI['head']]+W[:,BI['neck']]>.5);fc=base.fv
    # skip helper geometry and the inside of the mouth
    hf=onhead[fc].all(1);head=build(b,base,FACE,hf);edge=set(np.unique(fc[hf]))&set(np.unique(fc[~hf]));lockset=np.zeros(len(BP),bool);lockset[list(edge)]=1;head.lock=lockset[head.src]
    PEOPLE[G+'_head']=[('skin',queue(head,2300,.012))]
    fine=lambda n,mor=SKULL:build(b,Part(n),mor)
    PEOPLE[G+'_eyes']=[('eyes',queue(fine('eyes_low-poly',SKULL),999,.0))]
    br=fine('eyebrows_eyebrow00%d'%(4 if G=='m' else 1),FACE);la=fine('eyelashes_eyelashes01',FACE);br.pos=br.pos+br.nrm*.0016+np.array([0,0,.0008]);br.uv[:,1]=br.uv[:,1]*.5+.5;la.uv[:,1]*=.5
    PEOPLE[G+'_brows']=[('brows',queue(join(br,la),999,0))]
    hair={'short':'short04','curly':'short02','messy':'short01','long':'long01','bob':'bob02','bun':'rehmanpolanski_hair_bun_brown','tail':'ponytail01','afro':'afro01'}
    for k,n in hair.items():PEOPLE[G+'_h_'+k]=[('hair',queue(fine('hair_'+n),1500,.02))]
    # ---- scalp and beard shells grown from the head itself
    H=V;ey=(r.U(r.J('eye.L'))[1]);chin=H[:13380][(np.abs(H[:13380,0])<.012)&(W[:13380,BI['head']]>.9)&(H[:13380,1]<ey-.05)];front=H[:13380][W[:13380,BI['head']]>.9][:,2].max()
    lips=np.where((np.abs(tgt('mouth_mouth-scale-vert-incr')).sum(1)>.01)&(np.arange(len(BP))<13380))[0]
    mouth=np.array([0,H[361 if False else lips][:,1].mean(),H[lips][:,2].max()]);cy=mouth[1]-(ey-mouth[1])*.62;earz=D['hz']+.005
    refs=np.zeros(len(BP),bool);refs[np.unique(Part('hair_short02').refs)]=1;scalp=refs&onhead
    e=ey;x,yy,z=np.abs(H[:,0]),H[:,1],H[:,2]
    hl=np.where(z>earz+.02,e+.052-(front-z)*.05,np.where(z>earz-.012,e+.0,e-.045))           # hairline: brow, sideburn, nape
    sa=SMOOTH(yy,hl-.004,hl+.014)*onhead
    # beard: cheeks line from sideburn to mouth corner, moustache, chin; lips stay clear
    t=np.clip((front-.012-z)/(front-.012-earz),0,1);line=mouth[1]+.004+t**1.7*(e-mouth[1]-.004)
    be=SMOOTH(yy,line+.010,line-.012)*SMOOTH(z,earz-.004,earz+.012)*SMOOTH(yy,cy-.030,cy-.004)
    lip=((x/.026)**2+((yy-mouth[1])/.0085)**2);be*=SMOOTH(lip,.8,1.7);nose=(x<.017)&(yy>mouth[1]+.017);be[nose]=0;be*=onhead
    def shell(mask,lifts,uvk):
        uvk=uvk/8
        f=(mask[fc]>.02).any(1)&onhead[fc].all(1)&(N[fc][:,:,:].sum(1)[:,2]>-9);ms=[]
        for L in lifts:
            m=build(b,base,FACE if mask is be else SKULL,f);m.pos=m.pos+m.nrm*L;a=np.arctan2(m.pos[:,0],m.pos[:,2]-D['hz']);m.uv=np.stack([a*.09*uvk,m.pos[:,1]*uvk],1);m.a=mask[m.src];ms.append(m)
        o=join(*ms);o.alpha=np.concatenate([m.a for m in ms]);return o
    def queue_a(m,n,e):# carry the edge fade through simplification in the lock-free weight column of the unused bone 'waist'
        m.w=m.w.copy();m.nrm=m.nrm;m.fade=m.alpha;return queue(m,n,e)
    bd=shell(be,(.0012,.0045),14);bz=shell(sa,(.0012,.0035),14)
    for nm,m,n in(('beard',bd,900),('buzz',bz,1000)):m.mor['_a']=np.stack([m.alpha,m.alpha*0,m.alpha*0],1);PEOPLE[G+'_'+nm]=[('fuzz',queue(m,n,.03))]
    line=e+.040-(front-z)*.30;bn=shell(np.where(onhead&(yy>line-.03),1.,0),(.010,),1);bn=clip(bn,None,bn.pos[:,1]-(e+.040-(front-bn.pos[:,2])*.30),1)
    hgt=bn.pos[:,1]-(e+.040-(front-bn.pos[:,2])*.30);cu=SMOOTH(hgt,.040,.034)[:,None];bn.pos=bn.pos+bn.nrm*np.array([1,.2,1])*.006*cu+np.array([0,.014,-.010])*SMOOTH(hgt,.05,.13)[:,None];PEOPLE[G+'_h_beanie']=[('knit',queue(bn,760,.015))]
    # mohawk: ribbons of straight hair standing along the middle of the head
    top=np.where((np.abs(H[:,0])<.006)&scalp)[0];ang=np.arctan2(H[top,2]-D['hz'],H[top,1]-(e+.02));o=np.argsort(-ang);top=top[o];ang=ang[o];A2=np.linspace(ang[0]-.02,max(ang[-1],-2.0),22);path=np.stack([np.interp(-A2,-ang,H[top,c]) for c in(1,2)],1)
    mk=Mesh();pos=[];uv=[];tr=[];nr=[];hw=W[top[len(top)//2]]
    for q,xo in enumerate(np.linspace(-.021,.021,6)):
        for i,(py,pz) in enumerate(path):
            a=A2[i];dy,dz=np.cos(a),np.sin(a);tt=i/(len(path)-1);ht=(.018+.047*np.sin(np.pi*min(1,.10+tt*.90))**.8)*(1-.25*abs(xo)/.021)*(.72+.5*abs(np.sin(i*1.9+q*1.3)))
            for j in range(4):
                h=j/3;pos.append([xo*(1-.55*h)+.004*np.sin(i*2.1+q)*h,py+dy*(ht*h-.006),pz+dz*(ht*h-.006)-.03*h*h*(1-tt)]);uv.append([.03+.24*((i*.13+q*.31)%1),1-(.30+.69*h)]);nr.append([np.sign(xo or .1)*.75*(1-h*.4),dy*.6+.2*h,dz*.6])
        n0=q*len(path)*4
        for i in range(len(path)-1):
            for j in range(3):a0=n0+i*4+j;tr+= [[a0,a0+4,a0+1],[a0+1,a0+4,a0+5]]
    mk.pos=np.array(pos);mk.uv=np.array(uv);mk.nrm=np.array(nr);mk.nrm/=np.linalg.norm(mk.nrm,axis=1,keepdims=True);mk.w=np.zeros((len(pos),NBO));mk.w[:,BI['head']]=1;mk.tri=np.array(tr);mk.lock=np.zeros(len(pos),bool);mk.src=np.full(len(pos),-1)
    near=np.array([top[np.argmin((H[top,1]-p[1])**2+(H[top,2]-p[2])**2)] for p in mk.pos]);mk.mor={k:(r.pose(b.M[k],W)-V)[near] for k in SKULL};PEOPLE[G+'_h_mohawk']=[('hair',queue(mk,9999,0))]
    # ---- outfits
    def outfit(name,file,shoes='shoes_shoes01',shorts=None,torso='on',ns=1500,nt=1300,np_=1200):
        p=Part(file);c=build(b,p,['heavy']);cid=comps(c);low={k:c.pos[c.tri[cid==k]].reshape(-1,3)[:,1].min() for k in np.unique(cid)};high={k:c.pos[c.tri[cid==k]].reshape(-1,3)[:,1].max() for k in np.unique(cid)};isp=np.array([low[k]<.6 or high[k]<1. for k in cid]);top_,pan=sub(c,c.tri[~isp]) if (~isp).any() else None,sub(c,c.tri[isp])
        gone=np.zeros(len(BP),bool);gone[p.dele]=1;belt=pan.pos[:,1].max()
        if shorts:pan=clip(pan,1,shorts,1);gone&=~((V[:,1]<shorts+.03)&(W[:,[BI[k] for k in('thighl','thighr','shinl','shinr','kneel','kneer','footl','footr')]].sum(1)>.5))
        legs=W[:,[BI[k] for k in('hips','hipl','hipr','thighl','thighr','kneel','kneer','shinl','shinr','footl','footr')]].sum(1)>.5
        if torso=='bare':gone&=(V[:,1]<belt-.075)|(legs&(V[:,1]<.86));top_=None
        if torso=='on':
            shw=top_.w[:,[BI['arm'+q] for q in'AB']].sum(1)>.6;hem=np.percentile(top_.pos[shw][:,1],2) if shw.any() else 9
            gone|=(W[:,[BI['clav'+q] for q in'AB']].sum(1)>.03)&(np.abs(V[:,0])>.088)&(V[:,1]>D['sy']+.84-.16);gone|=(W[:,[BI[k+q] for q in'AB' for k in('arm','clav')]].sum(1)>.5)&(V[:,1]>hem+.028)
        ARM=[BI[k+s] for s in'AB' for k in('arm','elbow','fore')];CL=[BI['clav'+s] for s in'AB']
        noarm=lambda m,c:clip(m,None,c-(m.w[:,ARM].sum(1)+.5*m.w[:,CL].sum(1)),1)
        if torso=='tank':top_=noarm(top_,.27);top_.pos=top_.pos+top_.nrm*.006;gone&=~((W[:,ARM].sum(1)+.5*W[:,CL].sum(1))>.18)
        if torso=='band':
            top_=noarm(top_,.33);lo,hi=D['sy']+.84-.20,D['sy']+.84-.030;top_=clip(clip(top_,1,lo,1),1,hi,-1);top_.pos=top_.pos+top_.nrm*.005;top_.w=top_.w.copy();mv=CL+ARM;top_.w[:,BI['chest']]+=top_.w[:,mv].sum(1);top_.w[:,mv]=0;body_=~legs&(W[:,[BI[k+s] for s in'AB' for k in('arm','elbow','fore','clav')]].sum(1)<.3);gone=(gone&((V[:,1]<belt-.075)|(legs&(V[:,1]<.86))))|(body_&(V[:,1]>lo+.016)&(V[:,1]<hi-.016)&(W[:,ARM].sum(1)+.5*W[:,CL].sum(1)<.26))
        if name=='work':pan.pos=pan.pos+pan.nrm*.004
        if torso in('bare','band'):# skin ends just under the waistband, wherever that is
            pa=np.arctan2(pan.pos[:,0],pan.pos[:,2]);sa_=np.arctan2(V[:,0],V[:,2]);edge_=np.array([pan.pos[np.abs((pa-t_+np.pi)%(2*np.pi)-np.pi)<.12][:,1].max() for t_ in np.linspace(-np.pi,np.pi,73)]);loc=np.interp(sa_,np.linspace(-np.pi,np.pi,73),edge_);armfree=W[:,ARM+[BI[k+q] for q in'AB' for k in('wrist','hand','knuck','finger','thumb')]].sum(1)<.3
            gone=gone&~(armfree&(V[:,1]>loc-.03)&(V[:,1]<belt+.05));gone|=armfree&(V[:,1]<loc-.022)&(V[:,1]>.7)
            pan.pos=pan.pos+pan.nrm*(.007*SMOOTH(pan.pos[:,1],.80,.90))[:,None]
        parts=[];crisp=torso!='on'
        if shoes:
            q=Part(shoes);sg=np.zeros(len(BP),bool);sg[q.dele]=1;low=shorts or name=='shorts'
            if low:sg&=V[:,1]<.105
            gone|=sg;sh=clip(build(b,q,['heavy']),1,.30 if G=='f' and name=='smart' else .125,-1);parts.append(('shoes',queue(sh,560,.03,True)))
        k=~hf&~gone[fc].all(1);sk=build(b,base,['heavy'],k)
        if torso in('bare','band'):# tuck skin in under the waistband and the top
            y_=sk.pos[:,1];tk=SMOOTH(y_,loc[sk.src]+.004,loc[sk.src]-.012)*armfree[sk.src]*(y_>.6)
            if torso=='band':tk=np.maximum(tk,SMOOTH(y_,lo-.004,lo+.010)*SMOOTH(y_,hi+.004,hi-.010)*armfree[sk.src])
            sk.pos=sk.pos-sk.nrm*(.012*tk)[:,None]
        sk.lock=lockset[sk.src]
        # hands apart, so artists can wear gloves
        hnd=sk.w[:,[BI[k+s] for s in'AB' for k in('hand','knuck','finger','thumb')]].sum(1)>.5;h=hnd[sk.tri].all(1);hs,bs=sub(sk,sk.tri[h]),sub(sk,sk.tri[~h]);bd_=set(map(tuple,np.round(hs.pos,6)))&set(map(tuple,np.round(bs.pos,6)))
        for m in(hs,bs):m.lock|=np.array([tuple(x) in bd_ for x in np.round(m.pos,6)])
        parts+=[('skin',queue(bs,ns,.012,crisp)),('hands',queue(hs,1100,.01)),('pants',queue(pan,np_,.02,crisp))]
        if top_ is not None:parts.append(('shirt',queue(top_,nt,.02,crisp)))
        PEOPLE[f'{G}_{name}']=parts;return p
    if G=='m':
        tee=outfit('tee','outfit_male_casualsuit04');outfit('long','outfit_male_casualsuit02',ns=300);outfit('smart','outfit_male_casualsuit03',ns=300,nt=1500);outfit('work','outfit_male_worksuit01',ns=900,np_=2200);outfit('suit','outfit_male_elegantsuit01',ns=200,np_=1800,nt=2000)
        outfit('shorts','outfit_male_casualsuit04',shorts=.50,ns=2000);outfit('bare','outfit_male_casualsuit04',torso='bare',ns=2200);outfit('tank','outfit_male_casualsuit04',torso='tank',ns=1700)
    else:
        tee=outfit('tee','outfit_female_casualsuit01');outfit('sport','outfit_female_sportsuit01');outfit('smart','outfit_female_elegantsuit01',shoes='shoes_shoes03',ns=1500,nt=1500);outfit('shorts','outfit_female_casualsuit02',ns=2000);outfit('bare','outfit_female_casualsuit01',torso='band',ns=2200);outfit('tank','outfit_female_sportsuit01' if 0 else 'outfit_female_casualsuit01',torso='tank',ns=1700)
    # ---- apron laid over the tee
    c=build(b,tee,['heavy']);cp=np.concatenate([c.pos,V[:13380]]);cw=np.concatenate([c.w,W[:13380]]);ch=np.concatenate([c.mor['heavy'],(r.pose(b.M['heavy'],W)-V)[:13380]]);armw=cw[:,[BI[k+s] for s in'AB' for k in('arm','elbow','fore','wrist','hand','knuck','finger','thumb')]].sum(1);ok=(armw<.1)&(cw[:,[BI['head'],BI['neck']]].sum(1)<.55);cp,cw,ch=cp[ok],cw[ok],ch[ok]
    ys=np.linspace(D['sy']+.84-.03,.50,20);xs=np.linspace(-1,1,13);ap=Mesh();gp=[];gw=[];gu=[];gh=[]
    for i,y in enumerate(ys):
        hwid=np.interp(y,[.50,.84,.95,1.10,1.30],[.17,.175,.165,.115,.085])
        for u in xs:
            x0=u*hwid;d=((cp[:,0]-x0)/.018)**2+((cp[:,1]-y)/.022)**2;nr_=d<1
            if not nr_.any():nr_=d<=np.partition(d,5)[5]
            zz=cp[nr_,2];j=np.where(nr_)[0][zz.argmax()];gp.append([x0,y,zz.max()]);w=cw[j].copy();gh.append(ch[j]);gw.append(w);gu.append([(u+1)/2,i/19])
    gp=np.array(gp);Z=gp[:,2].reshape(20,13);Z=np.maximum(Z,np.maximum.accumulate(Z,0)*.0+Z)
    for i in range(1,20):# hang straight down from the belly
        if ys[i]<.92:Z[i]=np.maximum(Z[i],Z[i-1]-.006)
    for _ in range(3):Z[1:-1]=np.maximum(Z[1:-1],(Z[:-2]+2*Z[1:-1]+Z[2:])/4);Z[:,1:-1]=np.maximum(Z[:,1:-1],(Z[:,:-2]+2*Z[:,1:-1]+Z[:,2:])/4)
    gp[:,2]=Z.reshape(-1)+.012;ap.pos=gp;gw=np.array(gw)
    for i,p in enumerate(gp):# below the waist it follows both thighs, blended across the middle
        t=SMOOTH(p[1],.90,.70)
        if t>0:
            a=SMOOTH(p[0],-.09,.09);n=np.zeros(NBO);n[BI['hips']]=.12;n[BI['thighl']]=.88*(1-a);n[BI['thighr']]=.88*a;gw[i]=gw[i]*(1-t)+n*t
    ap.w=gw;ap.uv=np.array(gu);ap.tri=np.array([q for i in range(19) for j in range(12) for q in([i*13+j,(i+1)*13+j,i*13+j+1],[i*13+j+1,(i+1)*13+j,(i+1)*13+j+1])]);ap.nrm=normals(gp,ap.tri,len(gp));ap.mor={'heavy':np.array(gh)};ap.lock=np.zeros(len(gp),bool);ap.src=np.full(len(gp),-1)
    
    def ribbon(pts,wid,side):# a strip following surface points, lifted clear of the cloth
        P_=[];N_=[];T_=[];wv=[];hv=[];pts=np.array(pts)
        for i,p in enumerate(pts):
            j=np.argmin(((cp-p)**2).sum(1))
            for s_ in(-1,1):P_.append(p+np.array(side[i])*s_*wid/2);wv.append(cw[j]);hv.append(ch[j])
        for i in range(len(pts)-1):T_+=[[2*i,2*i+1,2*i+2],[2*i+1,2*i+3,2*i+2]]
        o=Mesh();o.pos=np.array(P_);o.w=np.array(wv);o.uv=np.zeros((len(P_),2))+.5;o.tri=np.array(T_);o.mor={'heavy':np.array(hv)};o.lock=np.zeros(len(P_),bool);o.src=np.full(len(P_),-1);o.nrm=normals(o.pos,o.tri,len(P_))
        if (o.nrm*(o.pos-np.array([0,o.pos[:,1].mean(),.0]))).sum()<0:o.tri=o.tri[:,::-1];o.nrm=-o.nrm
        return o
    bits=[ap];top0=ys[0]
    for sx in(-1,1):
        pts=[];x0=.072*sx
        for a_ in np.linspace(0,1,9):# from the bib over the collarbone to behind the neck
            q=np.pi*a_;xx=x0*(1-.35*a_);pl=np.abs(cp[:,0]-xx)<.02;c_=np.array([top0-.03,.0]);dd=np.stack([cp[pl,1]-c_[0],cp[pl,2]-c_[1]],1);an=np.arctan2(dd[:,0],dd[:,1]);tgt_=.15+q*.60;k_=np.abs(an-tgt_)<.22
            if not k_.any():continue
            rr=np.linalg.norm(dd[k_],axis=1).max()+.008;pts.append([xx,c_[0]+rr*np.sin(tgt_),c_[1]+rr*np.cos(tgt_)])
        pts[0][1]=min(pts[0][1],top0);bits.append(ribbon(pts,.026,[[1,0,0]]*len(pts)))
    pts=[]
    for a_ in np.linspace(-1.05,-2*np.pi+1.05,22):
        near_=(np.abs(cp[:,1]-.965)<.025);aa=np.arctan2(cp[near_,0],cp[near_,2]);k_=np.abs((aa-a_+np.pi)%(2*np.pi)-np.pi)<.2;rr=(np.hypot(cp[near_,0],cp[near_,2])[k_].max() if k_.any() else .15)+.008;pts.append([rr*np.sin(a_),.965,rr*np.cos(a_)])
    bits.append(ribbon(pts,.028,[[0,1,0]]*len(pts)));ap=join(*bits);PEOPLE[G+'_apron']=[('apron',queue(ap,9999,0))]
    # ---- where tattoos go: skin texture position plus its two directions, per metre across and down the limb
    uvs=base.uv[base.fu];tp=V[fc];cen=tp.mean(1);tn=np.cross(tp[:,1]-tp[:,0],tp[:,2]-tp[:,0]);tn/=np.linalg.norm(tn,axis=1,keepdims=True)+1e-12;body=(fc<13380).all(1)
    armf=(W[fc][:,:,[BI[k+q] for q in'AB' for k in('arm','elbow','fore','wrist','hand','clav')]].sum(2)>.4).any(1)
    def decal(pt,out,R=.045,torso=False):
        out=np.array(out,float);out/=np.linalg.norm(out);s_=((cen-pt)@out);lat=np.linalg.norm((cen-pt)-s_[:,None]*out,axis=1);c0=np.where(body&~(armf&torso)&(tn@out>.55)&(lat<.03)&(np.abs(s_)<.14))[0];i=c0[np.argmin(lat[c0]-s_[c0]*.4)]
        o=cen[i];n=tn[i];dn=np.array([0,-1.,0]);dn=dn-n*(dn@n);dn/=np.linalg.norm(dn);ac=np.cross(dn,n);uv0=uvs[i].mean(0)
        k=np.where(body&(np.linalg.norm(cen-o,axis=1)<R)&(tn@n>.3)&(np.linalg.norm(uvs.mean(1)-uv0,axis=1)<R*1.6))[0];q=tp[k].reshape(-1,3)-o;X_=np.stack([q@ac,q@dn,np.ones(len(q))],1);sol,*_=np.linalg.lstsq(X_,uvs[k].reshape(-1,2),rcond=None);return[round(float(v),4) for v in(*sol[2],*sol[0],*sol[1],*o,*n)]
    T={};XB=dict(zip(BONES,r.X));Tt=lambda n:XB[n][2]
    for s,k,l in((-1,'A','l'),(1,'B','r')):
        f,a,sh,h=Tt('fore'+k),Tt('arm'+k),Tt('shin'+l),Tt('hips');c=np.array([s,0,0])
        T['forearm'+k]=decal(f+[0,-.09,0],[s*.75,0,.65]);T['shoulder'+k]=decal(a+[0,-.085,0],[s,0,.25]);T['calf'+k]=decal(sh+[0,-.13,-.01],[s*.8,0,.6]);T['ankle'+k]=decal(sh+[0,-.30,0],[s*.8,0,.6],.035)
        T['ribs'+k]=decal(h+[s*.10,.25 if G=='m' else .165,0],[s*.75,0,.65],.06,True);T['chest'+k]=decal(h+[s*.075,D['sy']-.035+(.035 if G=='f' else 0),0],[s*.1,.2,1],.05,True);T['back'+k]=decal(h+[s*.078,D['sy']-.05+(.078 if G=='f' else 0),0],[s*.15,0,-1],.05,True)
        T['sleeve'+k]=[decal(p,[np.sin(q),0,np.cos(q)],.03) for p,qs in((f+[0,-.035,0],(.4,2,3.6,5.2)),(f+[0,-.085,0],(1.2,2.8,4.4,6)),(f+[0,-.135,0],(.4,2,3.6,5.2)),(f+[0,-.18,0],(1.2,2.8,4.4,6)),(a+[0,-.15,0],(.4,2,3.6,5.2)),(a+[0,-.195,0],(1.2,2.8,4.4,6))) for q in qs]
    EXTRA[G]=dict(dim={k:round(float(v),4) for k,v in D.items()},rest=[[round(float(x),4) for x in t] for _,_,t in r.X],decal=T,eye=[round(float(v),4) for v in r.U(r.J('eye.L'))])
    print(g,'eye',ey.round(3),'mouth',mouth.round(3))
run_jobs()

# ---------- write the file ----------
blob=bytearray();head={}
def put(a):
    global blob
    while len(blob)%4:blob+=b'\0'
    o=len(blob);blob+=a.tobytes();return o
for k,parts in PEOPLE.items():
    L=[]
    for n,m in parts:
        q=m.low;w=np.clip(q.w,0,None);i=np.argsort(-w,1)[:,:4];v=np.take_along_axis(w,i,1);v/=v.sum(1,keepdims=True);b8=np.floor(v*255+.5).astype(int);b8[:,0]+=255-b8.sum(1)
        nr=q.nrm/(np.linalg.norm(q.nrm,axis=1,keepdims=True)+1e-9);al=q.mor.pop('_a',None);e=dict(m=n,v=len(q.pos),i=int(q.tri.size),p=put(np.round(q.pos*16000).astype('<i2')),n=put(np.round(nr*127).astype('i1')),u=put(np.round(q.uv*8000).astype('<i2')),b=put(i.astype('u1')),w=put(b8.astype('u1')),t=put(q.tri.astype('<u2')),d={})
        if al is not None:e['a']=put(np.round(np.clip(al[:,0],0,1)*255).astype('u1'))
        for mk,d in q.mor.items():
            mx=np.abs(d).max()
            if mx>2e-4:e['d'][mk]=[round(float(mx),6),put(np.round(d/mx*127).astype('i1'))]
        L.append(e)
    head[k]=L
# pictures: small, greyscale where the game adds the colour
IM={}
def enc(im,q=80,lossless=False):
    f=io.BytesIO();im.save(f,'WEBP',quality=q,method=6);return'data:image/webp;base64,'+base64.b64encode(f.getvalue()).decode()
PC=WK+'/pics.json'   # delete this file to redo the pictures
if os.path.exists(PC):IM,MEAN=json.load(open(PC))
else:
    tx=lambda n:Image.open(f'{A}/textures/{n}')
    def heal(im,spots):# paint over a spot with the colour around it
        a=np.asarray(im).astype(float);h,w=a.shape[:2];Y,X_=np.mgrid[:h,:w]
        for(cx,cy,r)in spots:
            d=np.hypot(X_/w-cx,Y/h-cy);ring=(d>r)&(d<r*1.25);ang=np.arctan2(Y/h-cy,X_/w-cx);y0,y1,x0,x1=int((cy-r*1.3)*h),int((cy+r*1.3)*h),int((cx-r*1.3)*w),int((cx+r*1.3)*w);sl=np.s_[y0:y1,x0:x1];rr=ring[sl];ry_,rx_=np.where(rr);col=a[sl][rr];sel=np.arange(0,len(col),max(1,len(col)//160));P2=np.stack([ry_[sel],rx_[sel]],1);yy_,xx_=np.mgrid[:y1-y0,:x1-x0]
            w_=1/(((yy_[...,None]-P2[:,0])**2+(xx_[...,None]-P2[:,1])**2)+4.);f=(w_[...,None]*col[sel]).sum(2)/w_.sum(2)[...,None];m=SMOOTH(d[sl],r,r*.8)[...,None];a[sl]=a[sl]*(1-m)+f*m
        return Image.fromarray(a.clip(0,255).astype('u1'))
    fem=[(.33,.30,.035),(.452,.30,.035),(.39,.50,.05)]
    MEAN={}
    for g,G in(('male','m'),('female','f')):
        for k,n in(('c','young_caucasian'),('m','middleage_caucasian'),('s','young_asian'),('a','young_african')):
            im=tx(f'skin_{n}_{g}_bare.jpg').convert('RGB').resize((1024,1024),Image.LANCZOS);im=heal(im,fem if g=='female' else [(.376,.52,.075)]);a=np.asarray(im)/255.;c=a[200:380,300:480].reshape(-1,3);lin=np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4).mean(0);MEAN[G+k]=[round(float(v),4) for v in lin];IM['skin_'+G+k]=enc(im,82)
    def blur(a,s_):
        fy=np.fft.fftfreq(a.shape[0])[:,None];fx=np.fft.fftfreq(a.shape[1])[None];return np.fft.ifft2(np.fft.fft2(a)*np.exp(-2*np.pi**2*s_*s_*(fx*fx+fy*fy))).real
    def cloth(n,normal,logo=None,copy=None,seed=1,folds=1.,size=512,shirt=None):
        g=tx(f'outfit_{n}_dye.jpg').convert('L').resize((1024,1024),Image.LANCZOS);a=np.asarray(g).astype(float)
        if 'female' in n:# spread the cloth colour past the edge of each piece, so no white shows at the seams
            f_=g.point(lambda v:v if v<254 else 255).convert('L').copy();from_=[(2,2),(1020,2),(2,1020),(1020,1020),(512,2),(2,500),(1020,560)]
            for p_ in from_:
                if f_.getpixel(p_)>232:ImageDraw.floodfill(f_,p_,0,thresh=9)
            m_=(np.asarray(f_)==0);w_=(~m_).astype(float);b1,b2=blur(a*w_,9),blur(w_,9);e_=np.where(b2>.01,b1/np.maximum(b2,.01),200);mb=blur(m_.astype(float),1.5)>.12;a=np.where(mb,e_,a)
        if logo:
            cx,cy,r=logo;Y,X_=np.mgrid[:1024,:1024]/1024.;m=SMOOTH(np.hypot(X_-cx,Y-cy),r,r*.88);a=a*(1-m)+np.roll(a,(int(-copy[1]*1024),int(-copy[0]*1024)),(0,1))*m
        IM['c_'+n]=enc(Image.fromarray(a.clip(0,255).astype('u1')).resize((size,size),Image.LANCZOS),78)
        nm=np.asarray(tx(f'outfit_{n}_normal.jpg').convert('RGB').resize((512,512),Image.LANCZOS)).astype(float)/127.5-1 if normal else np.dstack([np.zeros((512,512)),np.zeros((512,512)),np.ones((512,512))])
        # soft creases where the original has none
        R_=np.random.RandomState(seed);H_=np.zeros((512,512))
        def noise(sx,sy):
            z_=R_.randn(512,512);F=np.fft.fft2(z_);fy=np.fft.fftfreq(512)[:,None];fx=np.fft.fftfreq(512)[None];z_=np.fft.ifft2(F*np.exp(-2*np.pi**2*((fx*sx)**2+(fy*sy)**2))).real;return z_/z_.std()
        for an_,am in((.5,1.),(-.6,.8),(.05,.6)):
            z_=noise(9,34);z_=np.asarray(Image.fromarray(np.tile(z_,(3,3)).astype('f4')).rotate(np.degrees(an_),Image.BILINEAR).crop((512,512,1024,1024)));H_+=am*np.maximum(0,1-np.abs(z_)*1.3)*np.clip(noise(40,40)+.4,0,1.4)
        H_=blur(H_,2.2);gy,gx=np.gradient(H_);flat=SMOOTH(blur(np.hypot(nm[...,0],nm[...,1]),8),.07,.02)
        nm[...,0]+=-gx*3.2*folds*flat;nm[...,1]+=gy*3.2*folds*flat;nm[...,2]=np.maximum(nm[...,2],.3);nm/=np.linalg.norm(nm,axis=2,keepdims=True);IM['n_'+n]=enc(Image.fromarray(((nm+1)*127.5).clip(0,255).astype('u1')),72)
    cloth('male_casualsuit04',1,(.557,.165,.08),(-.385,0));cloth('male_casualsuit02',1,(.557,.165,.08),(-.38,0),2);cloth('male_casualsuit03',1,seed=3,folds=.6);cloth('male_worksuit01',1,seed=4,folds=.7);cloth('male_elegantsuit01',0,seed=5,folds=.35)
    cloth('female_casualsuit01',1,(.795,.248,.115),(-.5,0),6);cloth('female_casualsuit02',1,(.795,.24,.11),(-.5,0),7);cloth('female_sportsuit01',0,seed=8,folds=.5);cloth('female_elegantsuit01',1,seed=9,folds=.6)
    for n in('shoes01','shoes03'):IM['c_'+n]=enc(tx(f'outfit_{n}.jpg').convert('RGB').resize((512,512),Image.LANCZOS),74)
    for k,n in dict(short='short04',curly='short02',messy='short01',long='long01',bob='bob02',bun='rehmanpolanski_hair_bun_brown',tail='ponytail01',afro='afro01').items():
        im=tx(f'hair_{n}_dye.png').convert('RGBA').resize((512,512),Image.LANCZOS)
        if k=='long':# take the dark tips out of the picture
            a=np.asarray(im).astype(float);m_=a[...,3]>40;row=np.array([a[y][m_[y]][:,0].mean() if m_[y].any() else 200 for y in range(512)]);row=np.convolve(np.pad(row,20,'edge'),np.ones(41)/41,'valid');a[...,:3]=(a[...,:3]*np.clip(190/row,.7,4)[:,None,None]).clip(0,255);im=Image.fromarray(a.astype('u1'))
        IM['h_'+k]=enc(im,70)
    br=tx('eyebrows_eyebrow001.png').convert('RGBA').resize((512,256),Image.LANCZOS);la=tx('eyelashes_eyelashes01.png').convert('RGBA').resize((512,256),Image.LANCZOS);im=Image.new('RGBA',(512,512));im.paste(br,(0,0));im.paste(la,(0,256));a=np.asarray(im).copy();a[...,:3]=255;IM['brows']=enc(Image.fromarray(a),80)
    for c in('brown','blue','green'):IM['eye_'+c]=enc(tx(f'eyes_{c}.png').convert('RGB').resize((256,256),Image.LANCZOS),80)
    json.dump([IM,MEAN],open(PC,'w'))
out=dict(bones=BONES,mean=MEAN,body=EXTRA,mesh=head)
js="'use strict';\n/* Bodies, clothes, hair and skin for the people in the shop. Made by tools/bake_people.py from MakeHuman data (CC0, see PEOPLE-CREDITS.txt). */\nconst PEOPLE="+json.dumps(out,separators=(',',':'))+";\nPEOPLE.pics="+json.dumps(IM,separators=(',',':'))+";\nPEOPLE.bin='"+base64.b64encode(bytes(blob)).decode()+"';\n"
open(HERE+'/../people-data.js','w').write(js)
print('geometry',len(blob)//1024,'KB pictures',sum(map(len,IM.values()))//1024,'KB file',len(js)//1024,'KB');
