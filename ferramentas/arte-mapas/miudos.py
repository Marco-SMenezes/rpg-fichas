"""Os miúdos que vão em cima das mesas. Cada um cabe em 0,75 casa.

No pintado são formas chapadas, com o traço do acabar.py; no semirrealista e no realista têm material
de verdade (manchas, relevo, metal e vidro) e, quando há, modelo da Poly Haven, sem traço.
"""
import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

from cores import linear

TAU = math.tau
NOMES = ('caneca', 'jarra', 'garrafa', 'prato', 'sopa', 'pao', 'vela', 'livro', 'pergaminho', 'moedas', 'adaga', 'pocao')


def lin(c):
    return tuple(linear(v) for v in c) + (1,)


# ---------- pintado
# ---------- objetos de mesa (z = base). Medidas em casas.
def caneca_pintado(c,x=0,y=0,z=0,s=1):
    c.cilindro(x,y,z,.085*s,.17*s,'viga',18,.012)
    for h in (.03,.13): c.cilindro(x,y,z+h*s,.092*s,.015*s,'ferro',18,.003)
    c.cilindro(x,y,z+.165*s,.064*s,.012*s,'caldo',18,.005)
    for dx,dy,l,a in ((.105,.035,.07,0),(.13,0,.035,1.57),(.105,-.035,.07,0)):
        c.caixa(x+dx*s,y+dy*s,z+.09*s,l*s if a==0 else .075*s,.028*s,.03*s,'viga',a,.008)
def jarra_pintado(c,x=0,y=0,z=0,s=1):
    c.cilindro(x,y,z,.13*s,.16*s,'barro',24,.05)
    c.cilindro(x,y,z+.15*s,.07*s,.09*s,'barro',20,.015)
    c.cilindro(x,y,z+.235*s,.09*s,.02*s,'barro',20,.006)
    c.cilindro(x,y,z+.256*s,.062*s,.004*s,'vinho',20,0)
    c.caixa(x+.15*s,y,z+.13*s,.11*s,.04*s,.04*s,'barro',0,.012)
def garrafa_pintado(c,x=0,y=0,z=0,s=1):
    # deitada seria outra peça; em pé
    c.cilindro(x,y,z,.095*s,.22*s,'garrafa',22,.04)
    c.cilindro(x,y,z+.21*s,.038*s,.11*s,'garrafa',14,.01)
    c.cilindro(x,y,z+.32*s,.03*s,.035*s,'barro',12,.005)
def prato_pintado(c,x=0,y=0,z=0,s=1):
    c.cilindro(x,y,z,.19*s,.022*s,'movel',30,.008)
    c.cilindro(x,y,z+.02*s,.145*s,.006*s,'viga',30,.002)
    c.caixa(x-.045*s,y+.02*s,z+.025*s,.15*s,.1*s,.08*s,'carne',.5,.045*s)
    c.caixa(x+.06*s,y+.085*s,z+.03*s,.09*s,.028*s,.028*s,'linho',.55,.01)
    c.cilindro(x+.105*s,y+.108*s,z+.03*s,.022*s,.028*s,'linho',10,.008)
    for dx,dy in ((.08,-.04),(.05,-.085),(.11,-.0)):
        c.cilindro(x+dx*s,y+dy*s,z+.025*s,.028*s,.035*s,'folha2',10,.012)
def sopa_pintado(c,x=0,y=0,z=0,s=1):
    c.cilindro(x,y,z,.13*s,.08*s,'barro',28,.035)
    c.cilindro(x,y,z+.075*s,.1*s,.01*s,'caldo',28,.002)
    for dx,dy in ((-.03,.02),(.04,-.03),(.02,.045)):
        c.cilindro(x+dx*s,y+dy*s,z+.08*s,.018*s,.012*s,'carne',10,.004)
    c.caixa(x+.11*s,y-.11*s,z+.085*s,.18*s,.03*s,.02*s,'movel',-.75,.008)
def pao_pintado(c,x=0,y=0,z=0,s=1):
    c.caixa(x,y,z,.34*s,.19*s,.11*s,'pao',.35,.055*s)
    for d in (-.08,0,.08):
        c.caixa(x+d*s*.94,y+d*s*.34,z+.108*s,.022*s,.11*s,.006*s,'miolo',-.15,.002)
def vela_pintado(c,x=0,y=0,z=0,s=1):
    c.cilindro(x,y,z,.11*s,.022*s,'ouro',24,.008)
    c.caixa(x+.13*s,y,z+.005*s,.06*s,.045*s,.02*s,'ouro',0,.008)
    c.cilindro(x,y,z+.02*s,.048*s,.16*s,'cera',18,.012)
    c.sem_traco(c.cilindro(x,y,z+.19*s,.03*s,.05*s,'chama',10,.012))
def livro_pintado(c,x=0,y=0,z=0,s=1):
    c.caixa(x,y,z,.46*s,.32*s,.03*s,'couro',0,.01)
    for d in (-1,1):
        c.caixa(x+d*.108*s,y,z+.03*s,.2*s,.28*s,.035*s,'papel',0,.012)
        for i in range(6):
            c.caixa(x+d*.108*s,y+(.1-.04*i)*s,z+.066*s,(.15 if i%3 else .11)*s,.01*s,.002,'tintaesc',chanfro=0)
def pergaminho_pintado(c,x=0,y=0,z=0,s=1):
    c.caixa(x,y,z,.42*s,.32*s,.006*s,'papel',0,.001,.006)
    for dx in (-.23,.23):
        c.caixa(x+dx*s,y,z,.06*s,.36*s,.055*s,'papel',0,.026*s)
    # rota e X
    for i,(dx,dy) in enumerate(((-.12,-.08),(-.08,-.04),(-.035,-.03),(.005,.0),(.03,.045),(.075,.06))):
        c.cilindro(x+dx*s,y+dy*s,z+.006*s,.008*s,.003*s,'tintaesc',8,0)
    for a in (.79,-.79):
        c.caixa(x+.12*s,y+.08*s,z+.006*s,.07*s,.016*s,.004*s,'pano',a,0)
def moedas_pintado(c,x=0,y=0,z=0,s=1):
    random.seed(7)
    for px,py,n in ((-.07,.04,4),(.03,.07,2),(.05,-.05,3),(-.04,-.07,1),(.13,.02,1),(-.13,-.02,1),(.11,-.11,1)):
        for i in range(n):
            c.cilindro(x+px*s+random.uniform(-.006,.006),y+py*s,z+.018*s*i,.042*s,.016*s,'ouro',18,.004)
def adaga_pintado(c,x=0,y=0,z=0,s=1):
    a=.55; co,se=math.cos(a),math.sin(a)
    q=lambda d,l=0:(x+(d*co-l*se)*s,y+(d*se+l*co)*s)
    def lam(d,l): X,Y=q(d,l); return (X,Y,z+.012*s)
    verts=[lam(-.02,.034),lam(.17,.03),lam(.25,0),lam(.17,-.03),lam(-.02,-.034)]
    verts+=[(v[0],v[1],z+.026*s) for v in verts]
    faces=[(4,3,2,1,0),(5,6,7,8,9)]+[(i,(i+1)%5,(i+1)%5+5,i+5) for i in range(5)]
    c.malha(verts,faces,'aco',.006)
    c.caixa(*q(-.035),z,.035*s,.16*s,.04*s,'ferro',a,.01)
    c.caixa(*q(-.11),z,.12*s,.05*s,.04*s,'couro',a,.015)
    c.cilindro(*q(-.18),z,.032*s,.042*s,'ouro',12,.01)
def pocao_pintado(c,x=0,y=0,z=0,s=1):
    c.cilindro(x,y,z,.11*s,.14*s,'pocao',26,.06*s)
    c.cilindro(x,y,z+.135*s,.045*s,.08*s,'vidro',16,.008)
    c.cilindro(x,y,z+.21*s,.038*s,.045*s,'barro',12,.006)


# ---------- semirrealista e realista
def mat(c,nome,a,b,escala=20,rugo=.7,metal=0.0,relevo=.3,vidro=0.0,emite=0.0):
    """Material com manchas (duas cores misturadas por ruído) e relevo miúdo."""
    if nome in bpy.data.materials: return bpy.data.materials[nome]
    m=bpy.data.materials.new(nome); m.use_nodes=True
    nos,L=m.node_tree.nodes,m.node_tree.links.new
    s=nos['Principled BSDF']
    tc=nos.new('ShaderNodeTexCoord'); n=nos.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value=escala; n.inputs['Detail'].default_value=8; n.inputs['Roughness'].default_value=.65
    L(tc.outputs['Object'],n.inputs['Vector'])
    r=nos.new('ShaderNodeValToRGB'); e=r.color_ramp.elements
    e[0].position,e[0].color=.36,lin(a); e[1].position,e[1].color=.66,lin(b)
    L(n.outputs['Fac'],r.inputs['Fac']); L(r.outputs['Color'],s.inputs['Base Color'])
    s.inputs['Roughness'].default_value=rugo; s.inputs['Metallic'].default_value=metal
    s.inputs['Transmission Weight'].default_value=vidro; s.inputs['IOR'].default_value=1.45
    if emite:
        s.inputs['Emission Color'].default_value=lin(b); s.inputs['Emission Strength'].default_value=emite
    if relevo:
        bp=nos.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=relevo; bp.inputs['Distance'].default_value=.02
        L(n.outputs['Fac'],bp.inputs['Height']); L(bp.outputs['Normal'],s.inputs['Normal'])
    return m

def bola(c,x,y,z,rx,ry,rz,material,amassa=.0,giro=0,sub=5,fino=3.0):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1)
    for v in bm.verts:
        k=1+amassa*noise.fractal(v.co*fino,1,2,3)
        v.co=Vector((v.co.x*rx*k,v.co.y*ry*k,v.co.z*rz*k))
    d=bpy.data.meshes.new('b'); bm.to_mesh(d); bm.free(); d.materials.append(material)
    for f in d.polygons: f.use_smooth=True
    o=c.juntar(bpy.data.objects.new('b',d)); o.location=(x,y,z); o.rotation_euler.z=giro
    return o

def torno(c,x,y,z,perfil,material,lados=40,chanfro=0):
    """Peça de revolução: perfil = [(raio, altura)...]."""
    V=[(r*math.cos(TAU*i/lados),r*math.sin(TAU*i/lados),h) for r,h in perfil for i in range(lados)]
    F=[(k*lados+i,k*lados+(i+1)%lados,(k+1)*lados+(i+1)%lados,(k+1)*lados+i) for k in range(len(perfil)-1) for i in range(lados)]
    o=c.malha(V,F,material,chanfro,liso=True); o.location=(x,y,z); return o

def peca(c,modelo,parte,x,y,z,maior,giro=0,deitar=None):
    """Um objeto de um modelo da Poly Haven, centrado, apoiado em z, com o maior lado = `maior`."""
    antes=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=str(c.assets / 'm' / modelo / 'm.gltf'))
    novos=[o for o in bpy.data.objects if o not in antes]; bpy.context.view_layer.update()
    alvo=[o for o in novos if o.type=='MESH' and (parte is None or parte in o.name)][:1 if parte else None]
    o=alvo[0]; M=o.matrix_world.copy(); d=o.data.copy(); d.transform(M)
    for n in novos: bpy.data.objects.remove(n)
    rot=None
    if deitar:
        d.transform(Matrix.Rotation(math.radians(90),4,deitar))
    pts=[v.co for v in d.vertices]
    lo=Vector([min(p[i] for p in pts) for i in range(3)]); hi=Vector([max(p[i] for p in pts) for i in range(3)])
    d.transform(Matrix.Translation((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z)))
    k=maior/max(hi.x-lo.x,hi.y-lo.y)
    o=c.juntar(bpy.data.objects.new(modelo,d)); o.location=(x,y,z); o.scale=(k,k,k); o.rotation_euler.z=giro
    return o,(hi.z-lo.z)*k,(hi.x-lo.x)*k

def ferro(): return mat(None,'ferro2',(52,52,56),(104,102,100),30,.38,1,.25)
def ouro(): return mat(None,'ouro2',(160,112,40),(244,200,96),12,.28,1,.2)

def caneca_real(c):
    mad=mat(None,'aduela',(78,44,20),(150,96,48),9,.55,0,.6)
    for i in range(14):
        a=TAU*i/14
        c.caixa(.075*math.cos(a),.075*math.sin(a),0,.028,.035,.19,mad,a,.006)
    for h in (.028,.14):
        torno(c,0,0,h,[(.092,0),(.096,.006),(.096,.018),(.092,.024)],ferro())
    torno(c,0,0,.14,[(0,0),(.066,0)],mat(None,'cerveja',(120,66,8),(178,108,18),14,.15))
    random.seed(3); espuma=mat(None,'espuma',(214,190,150),(248,238,214),40,.6,0,.5)
    for _ in range(46):
        a,r=random.uniform(0,TAU),random.uniform(.025,.058)
        bola(c,r*math.cos(a),r*math.sin(a),.158,.016,.016,.012,espuma,sub=3)
    alca=[(.09,.035),(.15,.04),(.155,.0),(.15,-.04),(.09,-.035)]
    for (x0,y0),(x1,y1) in zip(alca,alca[1:]):
        c.caixa((x0+x1)/2,(y0+y1)/2,.09,math.dist((x0,y0),(x1,y1))+.02,.028,.032,mad,math.atan2(y1-y0,x1-x0),.01)
def prato_real(c):
    _,h,_=peca(c,'carved_wooden_plate',None,0,0,0,.44)
    z=h*.55
    pele=mat(None,'assado',(84,30,8),(184,96,34),11,.32,0,.8)
    bola(c,-.045,.0,z+.04,.095,.065,.048,pele,.16,.5)
    osso=mat(None,'osso',(196,180,142),(238,228,200),25,.45,0,.3)
    c.caixa(.055,.055,z+.035,.1,.022,.022,osso,.55,.01)
    for dx,dy in ((.104,.096),(.118,.074)): bola(c,dx,dy,z+.046,.017,.017,.015,osso,sub=3)
    peca(c,'food_apple_01',None,.075,-.085,z-.008,.085)
    random.seed(5)
    erva=mat(None,'erva',(40,70,18),(104,140,40),30,.6)
    for _ in range(26):
        bola(c,random.uniform(-.13,.0),random.uniform(-.11,-.06),z+.012,.018,.008,.004,erva,giro=random.uniform(0,3),sub=2)
def sopa_real(c):
    _,h,w=peca(c,'wooden_bowl_01',None,0,0,0,.38)
    caldo=mat(None,'caldo2',(130,62,8),(196,122,28),7,.08,0,.15)
    torno(c,0,0,h*.62,[(0,0),(w*.42,0)],caldo)
    random.seed(11)
    cen=mat(None,'cenoura',(170,70,10),(226,120,30),20,.4); bat=mat(None,'batata',(178,142,78),(224,196,130),18,.5)
    car=mat(None,'carne2',(70,28,12),(130,62,30),16,.4,0,.6); erva=mat(None,'erva',(40,70,18),(104,140,40),30,.6)
    for i in range(14):
        a,r=random.uniform(0,TAU),random.uniform(.0,w*.32)
        bola(c,r*math.cos(a),r*math.sin(a),h*.62,.022,.02,.012,(cen,bat,car)[i%3],.25,random.random()*3,3)
    for i in range(30):
        a,r=random.uniform(0,TAU),random.uniform(.0,w*.38)
        bola(c,r*math.cos(a),r*math.sin(a),h*.625,.007,.004,.002,erva,giro=random.random()*3,sub=2)
    col=mat(None,'colher',(96,58,26),(164,112,58),14,.45,0,.4)
    c.caixa(.15,-.13,h*.98,.22,.026,.018,col,-.72,.009)
    bola(c,.055,-.047,h*.8,.042,.03,.014,col,giro=-.72,sub=4)
def pao_real(c):
    casca=mat(None,'casca',(112,58,16),(214,152,70),7,.62,0,.9)
    o=bola(c,0,0,.07,.19,.135,.09,casca,.07,.35,6,2.2)
    miolo=mat(None,'miolo2',(212,170,104),(244,220,162),22,.8,0,.8)
    co,se=math.cos(.35),math.sin(.35)
    for d in (-.075,0,.075):
        bola(c,d*co,d*se,.155-abs(d)*.14,.014,.075,.014,miolo,.3,.35-.35,4,6)
def folha(c,x0,larg,alt,z_base,material,lado):
    nx,ny=16,2; V=[];F=[]
    for j in range(ny+1):
        for i in range(nx+1):
            t=i/nx
            V.append((lado*(.008+t*larg),-alt/2+alt*j/ny,z_base+.05*math.sin(min(1,t*1.6)*math.pi*.62)*(1-t*.35)))
    for j in range(ny):
        for i in range(nx):
            a=j*(nx+1)+i; q=(a,a+1,a+nx+2,a+nx+1); F.append(q if lado>0 else q[::-1])
    c.malha(V,F,material,liso=True)
def livro_real(c):
    capa=mat(None,'capa',(54,22,10),(118,54,26),14,.45,0,.7)
    c.caixa(0,0,0,.5,.34,.022,capa,0,.01)
    pap=mat(None,'pagina',(196,168,116),(234,216,172),6,.85,0,.15)
    tin=mat(None,'tinta2',(58,36,20),(100,70,44),40,.8,0,0)
    random.seed(4)
    for lado in (-1,1):
        for k in range(3): c.caixa(lado*(.118-.002*k),0,.022+.006*k,.225-.006*k,.31-.006*k,.006,pap,0,.002)
        folha(c,0,.222,.296,.042,pap,lado)
        zf=lambda t:.042+.05*math.sin(min(1,t*1.6)*math.pi*.62)*(1-t*.35)+.0015
        if lado>0:
            c.caixa(lado*.05,.095,zf(.2),.035,.045,.001,mat(None,'iluminura',(130,24,18),(178,48,30),20,.6),0,0)
        for i in range(12):
            y=.118-.021*i; x=.03 if not(lado>0 and i<3) else .085
            fim=random.uniform(.17,.208) if i%5!=4 else random.uniform(.09,.13)
            while x<fim:
                w=random.uniform(.008,.026); t=(x+w/2)/.222
                c.caixa(lado*(x+w/2),y,zf(t),min(w,fim-x),.0065,.0008,tin,0,0)
                x+=w+.006
    c.caixa(.012,-.16,.03,.018,.08,.004,mat(None,'fita',(120,18,16),(170,36,30),30,.5),0,.001)
def pergaminho_real(c):
    pap=mat(None,'pergaminho2',(168,128,74),(232,208,154),5.5,.8,0,.35)
    nx,ny=40,30; V=[];F=[]
    for j in range(ny+1):
        for i in range(nx+1):
            x=-.23+.46*i/nx; y=-.17+.34*j/ny
            if j in(0,ny): y+=.006*noise.noise(Vector((x*30,j,0)))
            V.append((x,y,.008+.008*noise.noise(Vector((x*9,y*9,1)))))
    for j in range(ny):
        for i in range(nx):
            a=j*(nx+1)+i; F.append((a,a+1,a+nx+2,a+nx+1))
    c.malha(V,F,pap,liso=True)
    for x in (-.245,.245):
        o=torno(c,0,0,0,[(0,0),(.034,0),(.034,.37),(0,.37)],pap,24); o.location=(x,.185,.034); o.rotation_euler.x=math.pi/2
        o=torno(c,0,0,0,[(.018,0),(.018,.008),(0,.01)],mat(None,'miolo_rolo',(96,66,34),(140,104,60),30,.8),20); o.location=(x,.19,.034); o.rotation_euler.x=-math.pi/2
    tin=mat(None,'tinta2',(58,36,20),(100,70,44),40,.8,0,0); ver=mat(None,'tinta_v',(130,24,16),(170,44,28),30,.7,0,0)
    Z=.02
    def linha(pts,w,m,passo=None):
        for k,((x0,y0),(x1,y1)) in enumerate(zip(pts,pts[1:])):
            if passo and k%2: continue
            c.caixa((x0+x1)/2,(y0+y1)/2,Z,math.dist((x0,y0),(x1,y1))+.002,w,.001,m,math.atan2(y1-y0,x1-x0),0)
    costa=[(-.18+.012*i+.008*noise.noise(Vector((i,0,0))),.09+.035*noise.noise(Vector((i*.35,2,0)))) for i in range(31)]
    linha(costa,.005,tin)
    linha([(-.15+.014*i,-.11+.0075*i+.025*math.sin(i*.55)) for i in range(20)],.006,ver,True)
    for a in (.79,-.79): c.caixa(.13,.03,Z,.055,.012,.002,ver,a,0)
    for mx,my,s in ((-.1,-.0,.03),(-.06,.012,.022),(.03,-.085,.026),(.07,-.09,.018)):
        linha([(mx-s,my-s*.5),(mx,my+s*.6),(mx+s,my-s*.5)],.004,tin)
    for a in (0,1.571,.785,-.785):
        c.caixa(.15,-.1,Z,.06 if a in(0,1.571) else .035,.0035,.001,tin,a,0)
def moedas_real(c):
    random.seed(9); o1=ouro(); o2=mat(None,'ouro3',(120,82,30),(200,156,68),16,.35,1,.35)
    def uma(x,y,z,incl=0):
        base=torno(c,x,y,z,[(0,0),(.043,0),(.046,.004),(.046,.011),(.043,.015),(.037,.015),(.034,.011),(0,.011)],o1 if random.random()<.65 else o2,36)
        base.rotation_euler=(incl*random.uniform(-1,1),incl*random.uniform(-1,1),random.random()*6)
        torno(c,x,y,z+.011,[(.019,0),(.015,.004),(0,.004)],o2,6 if random.random()<.5 else 20).rotation_euler=base.rotation_euler
    for px,py,n in ((-.07,.045,6),(.035,.07,3),(.055,-.045,4)):
        for i in range(n): uma(px+random.uniform(-.008,.008),py+random.uniform(-.008,.008),.016*i)
    for px,py in ((-.045,-.07),(.135,.02),(-.13,-.02),(.11,-.11),(-.02,-.005),(.0,-.13),(-.11,-.1),(.13,.1)):
        uma(px,py,.002,.12)
def adaga_real(c): peca(c,'ornate_medieval_dagger','ornate_medieval_dagger',0,0,0,.56,giro=-.95,deitar='X')
def jarra_real(c):
    barro=mat(None,'barro_j',(112,52,28),(178,98,56),9,.38,0,.5)
    faixa=mat(None,'faixa',(54,26,16),(98,52,30),20,.3,0,.3)
    torno(c,0,0,0,[(0,0),(.09,0),(.145,.06),(.15,.12),(.11,.2),(.07,.25),(.068,.28),(.092,.31),(.082,.315),(.06,.29),(0,.29)],barro,48)
    torno(c,0,0,.115,[(.152,0),(.153,.012),(.15,.025)],faixa,48)
    torno(c,0,0,.292,[(0,0),(.064,0)],mat(None,'vinho_j',(44,0,8),(92,6,20),8,.05,0,0))
    alca=[(.08,.29),(.17,.285),(.215,.23),(.205,.15),(.145,.11)]
    for (x0,z0),(x1,z1) in zip(alca,alca[1:]):
        o=c.caixa((x0+x1)/2,0,(z0+z1)/2-.018,math.dist((x0,z0),(x1,z1))+.028,.05,.036,barro,0,.016); o.rotation_euler.y=-math.atan2(z1-z0,x1-x0)
    c.caixa(-.095,0,.29,.05,.055,.022,barro,0,.015)
def garrafa_real(c):
    o,_,_=peca(c,'wine_bottles_01','burgundy',0,0,0,.5,giro=-.6,deitar='X')
    o.data.materials.clear(); o.data.materials.append(mat(None,'vidro_g',(10,34,16),(24,58,30),14,.06,0,.08))
    d=Vector((math.cos(-.6+math.pi/2),math.sin(-.6+math.pi/2),0))
    # rolha e barbante no gargalo, do lado mais fino
    pts=[o.matrix_basis@v.co for v in o.data.vertices]
    bpy.context.view_layer.update()
    eixo=max(((o.matrix_world@v.co) for v in o.data.vertices),key=lambda p:p.x*d.x+p.y*d.y)
    fim=max(((o.matrix_world@v.co) for v in o.data.vertices),key=lambda p:-(p.x*d.x+p.y*d.y))
    def raio(p): 
        t=p.x*d.x+p.y*d.y
        viz=[q for q in ((o.matrix_world@v.co) for v in o.data.vertices) if abs(q.x*d.x+q.y*d.y-t)<.02]
        return (max(q.z for q in viz)-min(q.z for q in viz))/2
    ponta=min((eixo,fim),key=raio)
    sinal=1 if ponta.x*d.x+ponta.y*d.y>0 else -1
    r=max(raio(ponta),.025); z=max(q.z for q in (o.matrix_world@v.co for v in o.data.vertices))/2
    for desloc,raio_,alt,m in ((-.012,r*1.05,.06,mat(None,'cortica',(120,84,46),(184,142,90),26,.85,0,.8)),(-.06,r*1.25,.022,mat(None,'barbante',(110,82,48),(170,138,92),60,.9,0,.6))):
        t=ponta.x*d.x+ponta.y*d.y+sinal*desloc
        b=torno(c,0,0,0,[(0,0),(raio_,0),(raio_,alt),(0,alt)],m,20)
        rz=Vector((d.x*sinal,d.y*sinal,0))
        b.location=(d.x*t,d.y*t,r+.004); b.rotation_mode='QUATERNION'; b.rotation_quaternion=Vector((0,0,1)).rotation_difference(rz)
def vela_real(c):
    torno(c,0,0,0,[(.0,0),(.13,0),(.14,.012),(.128,.026),(.112,.016),(.05,.018),(.05,.05),(.058,.056)],ouro())
    alca=[(.12,.035),(.175,.04),(.188,0),(.175,-.04),(.12,-.035)]
    for (x0,y0),(x1,y1) in zip(alca,alca[1:]):
        c.caixa((x0+x1)/2,(y0+y1)/2,.012,math.dist((x0,y0),(x1,y1))+.015,.022,.016,ouro(),math.atan2(y1-y0,x1-x0),.007)
    cera=mat(None,'cera3',(196,164,104),(228,204,146),12,.4,0,.2)
    torno(c,0,0,.03,[(.052,0),(.05,.13),(.053,.145),(.042,.148),(.03,.132),(0,.13)],cera)
    random.seed(2)
    for a in (-.3,.5,3.5):
        bola(c,.06*math.cos(a),.06*math.sin(a),.075,.022,.014,.012,cera,.25,a,sub=3)
    c.sem_traco(bola(c,0,0,.175,.009,.009,.009,mat(None,'pavio',(20,12,8),(40,26,16),30,.8),sub=2))
def pocao_real(c):
    vid=mat(None,'vidro2',(214,232,226),(232,244,240),3,.03,0,0,1.0)
    liq=mat(None,'liquido',(120,0,18),(232,30,54),6,.08,0,0,.35,.35)
    a=.62; co,se=math.cos(a),math.sin(a); R=.115
    cx,cy=-.07*co,-.07*se
    bola(c,cx,cy,R,.096,.096,.092,liq,sub=5); bola(c,cx,cy,R,R,R,R,vid,sub=5)
    def deitado(d,perfil,m,lados=32):
        o=torno(c,0,0,0,perfil,m,lados); o.location=(cx+d*co,cy+d*se,R); o.rotation_euler=(0,math.pi/2,a); return o
    deitado(R*.86,[(.044,0),(.036,.02),(.036,.085),(.05,.092),(.05,.106),(.034,.11)],vid)
    deitado(R*.86+.095,[(.03,0),(.034,.055),(0,.058)],mat(None,'cortica',(120,84,46),(184,142,90),26,.85,0,.8),20)
    deitado(R*.86+.03,[(.041,0),(.046,.008),(.041,.016)],mat(None,'barbante',(110,82,48),(170,138,92),60,.9,0,.6))



def montar(nome):
    """Quem monta a peça, conforme o estilo da cena."""
    def fazer(c):
        globals()[f'{nome}_{"pintado" if c.estilo == "pintado" else "real"}'](c)
    return fazer
