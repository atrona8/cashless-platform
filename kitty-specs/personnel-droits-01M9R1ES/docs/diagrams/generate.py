# Diagrammes de la mission E (personnel-droits), plan du 13/12/2026, recalés sur le code livré le 15/12/2026 (addendum post-review) (rendu du skill /illustre, police sans-serif).
# Usage : python3 generate.py <dossier de sortie> <render_excalidraw.py>
import json, sys, os, importlib.util
OUT = sys.argv[1]; RENDER = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
C = dict(primary=('#0061FF','#0047CC','#FFFFFF'), data=('#CCE0FF','#0052D6','#0F172A'), neutral=('#F1F5F9','#334155','#374151'),
         ok=('#A7F3D0','#047857','#0F172A'), warn=('#FEE2E2','#DC2626','#0F172A'), accent=('#FF8A00','#CC6E00','#0F172A'),
         second=('#06B6D4','#0E7490','#0F172A'), decision=('#FEF3C7','#B45309','#0F172A'))
class D:
    def __init__(s): s.e=[]; s.n=0
    def _b(s,t,x,y,w,h,**k):
        s.n+=1
        el=dict(id=f'{t}-{s.n}',type=t,x=x,y=y,width=w,height=h,angle=0,strokeColor='#334155',backgroundColor='transparent',fillStyle='solid',
                strokeWidth=2,strokeStyle='solid',roughness=0,opacity=100,groupIds=[],frameId=None,roundness=None,seed=1000+s.n,version=1,
                versionNonce=s.n,isDeleted=False,boundElements=[],updated=1,link=None,locked=False)
        el.update(k); s.e.append(el); return el
    def text(s,x,y,w,h,t,size=22,color='#334155',align='center'):
        s._b('text',x,y,w,h,text=t,fontSize=size,fontFamily=2,textAlign=align,verticalAlign='middle',strokeColor=color,containerId=None,originalText=t,lineHeight=1.25,baseline=size)
    def box(s,x,y,w,h,t,style='neutral',shape='rectangle',size=22,dashed=False):
        f,st,tc=C[style]
        s._b(shape,x,y,w,h,backgroundColor=f,strokeColor=st,roundness={'type':3} if shape=='rectangle' else None,strokeStyle='dashed' if dashed else 'solid')
        s.text(x,y,w,h,t,size,tc)
    def arrow(s,x1,y1,x2,y2,color='#334155',dashed=False,kind='arrow',width=2):
        s._b(kind,x1,y1,x2-x1,y2-y1,points=[[0,0],[x2-x1,y2-y1]],strokeColor=color,strokeStyle='dashed' if dashed else 'solid',strokeWidth=width,
             startArrowhead=None,endArrowhead='arrow' if kind=='arrow' else None,lastCommittedPoint=None,startBinding=None,endBinding=None)
    def save(s,name):
        p=os.path.join(OUT,name+'.excalidraw')
        json.dump(dict(type='excalidraw',version=2,source='https://excalidraw.com',elements=s.e,appState=dict(viewBackgroundColor='#FFFFFF',gridSize=None),files={}),open(p,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
        return p
def usecase(name,title,sub,actors,ucs,links,includes=(),note=None,H=820):
    d=D(); d.text(60,30,1300,50,title,34,'#0F172A','left'); d.text(60,84,1800,34,sub,22,'#64748B','left'); d.box(1400,30,460,44,'Livré, relu le 15/12/2026','decision','rectangle',20)
    ah,uh=96,84; top=170
    ay={a:top+i*(H/len(actors))+(H/len(actors)-ah)/2 for i,a in enumerate(actors)}
    uy={u:top+i*(H/len(ucs))+(H/len(ucs)-uh)/2 for i,(u,_) in enumerate(ucs)}
    ax,aw,ux,uw=110,330,1010,430
    d.text(ax,top-44,aw,30,'Acteurs',20,'#0061FF'); d.text(ux,top-44,uw,30,"Cas d'usage",20,'#0061FF')
    for a in actors: d.box(ax,ay[a],aw,ah,a,'data','ellipse')
    for u,st in ucs: d.box(ux,uy[u],uw,uh,u,st)
    for a,u in links: d.arrow(ax+aw+8,ay[a]+ah/2,ux-10,uy[u]+uh/2,'#0052D6')
    for i,(u,v,lab) in enumerate(includes):
        xr=ux+uw+70+i*95
        y1,y2=uy[u]+uh/2,uy[v]+uh/2
        d.arrow(ux+uw+6,y1,xr,y1,'#64748B',True,'line'); d.arrow(xr,y1,xr,y2,'#64748B',True,'line'); d.arrow(xr,y2,ux+uw+10,y2,'#64748B',True)
    if includes: d.text(ux+uw+40,top-44,330,30,includes[0][2],18,'#64748B')
    for i,l in enumerate((note or '').split('\n')): d.text(60,top+H+20+i*32,1800,34,l,20,'#64748B','left')
    return d.save(name)
def sequence(name,title,sub,parts,msgs,note=None):
    # Styles de message : call, ret (pointillé), bad, self (action interne), note (Note over, a..b),
    # et cadres : ('#open', libellé) / ('#else', libellé) / ('#close',) (loop, alt).
    d=D(); d.text(60,30,1300,50,title,34,'#0F172A','left'); d.text(60,84,1800,34,sub,22,'#64748B','left'); d.box(1400,30,460,44,'Livré, relu le 15/12/2026','decision','rectangle',20)
    n=len(parts); pw=250; gap=(1800-pw)/(n-1) if n>1 else 0; top=160
    rows=sum(1 for m in msgs if m[0]!='#close'); step=max(min((1000-top-110)/max(rows,1),104),76)
    cx={k:60+pw/2+i*gap for i,(k,_,_) in enumerate(parts)}
    bottom=top+90+rows*step+10+40*sum(1 for m in msgs if m[0]=='#close')
    for k,lab,st in parts:
        d.box(cx[k]-pw/2,top,pw,76,lab,st,'ellipse' if st=='data' else 'rectangle',20)
        d.arrow(cx[k],top+76,cx[k],bottom,'#94A3B8',True,'line')
    L=64; R=60+pw/2+(n-1)*gap+pw/2+60
    r=0; k=0; fstack=[]
    for m in msgs:
        if m[0]=='#close':
            y0,lab=fstack.pop(); y1=top+76+step*r+12; r+=0.45
            d._b('rectangle',L,y0,R-L,y1-y0,strokeColor='#94A3B8',strokeStyle='dashed',strokeWidth=2)
            continue
        y=top+76+step*(r+0.72); r+=1
        if m[0] in ('#open','#else'):
            if m[0]=='#open': fstack.append((y-32,m[1]))
            else: d.arrow(L,y-32,R,y-32,'#94A3B8',True,'line')
            kind='loop' if m[0]=='#open' and m[1].startswith('loop') else ('alt' if m[1].startswith('alt') else '')
            d._b('rectangle',L+6,y-26,len(m[1])*10+14,28,backgroundColor='#FFFFFF',strokeColor='#FFFFFF',strokeWidth=1); d.text(L+10,y-26,len(m[1])*10+20,28,m[1],18,'#64748B','left')
            continue
        a,b,lab=m[0],m[1],m[2]; style=m[3] if len(m)>3 else 'call'
        col={'call':'#0047CC','ret':'#047857','bad':'#DC2626'}.get(style,'#0047CC')
        if style=='note':
            x1,x2=min(cx[a],cx[b]),max(cx[a],cx[b]); w=max(x2-x1+120,len(lab)*10+40)
            d.box((x1+x2)/2-w/2,y-30,w,56,lab,'decision','rectangle',19)
        elif a==b:
            sw=max(300,len(lab)*10+40); d.box(max(cx[a]-sw/2,70),y-30,sw,56,lab,'warn' if style=='bad' else ('neutral' if style=='self' else 'decision'),'rectangle',19)
            k+=1; d.text(14,y-16,40,30,str(k),18,'#94A3B8')
        else:
            x1,x2=cx[a],cx[b]; s=1 if x2>x1 else -1
            d.arrow(x1+s*6,y,x2-s*8,y,col,style=='ret',width=2)
            tw=len(lab)*10.4+20; mx=(x1+x2)/2
            d._b('rectangle',mx-tw/2,y-37,tw,28,backgroundColor='#FFFFFF',strokeColor='#FFFFFF',strokeWidth=1)
            d.text(min(x1,x2)+10,y-38,abs(x2-x1)-20,30,lab,19,'#0F172A')
            k+=1; d.text(14,y-16,40,30,str(k),18,'#94A3B8')
    if note: d.text(60,max(bottom+24,1000),1800,34,note,20,'#64748B','left')
    return d.save(name)
files=[]
P=lambda k,l,s='neutral':(k,l,s)
spec=importlib.util.spec_from_file_location('r',RENDER); r=importlib.util.module_from_spec(spec); spec.loader.exec_module(r)
r._FONT_FAMILY="Helvetica Neue, Helvetica, Arial, sans-serif"; r._font_face_css=lambda: ""
A1,A2,A3,A4,A5='Admin plateforme','Admin prestataire','Admin organisateur','Admin commerçant','Caissier ou superviseur'
U=[('Gérer admins et personnalisateurs','neutral'),('Gérer organisateurs','neutral'),('Gérer superviseurs et caissiers','neutral'),('Gérer commerçants et vendeurs','neutral'),
   ('Désactiver ou réactiver un compte','decision'),('Voir sa descendance en lecture','neutral'),('Ouvrir une session au guichet','ok'),('Valider une action sur place','ok')]
u=[x[0] for x in U]
files.append(usecase('usecase-qui-gere-qui','Qui gère qui, et connexion du personnel','Chaque administrateur agit sur son niveau direct et lit seulement le reste de sa descendance ; le personnel se connecte au guichet par PIN',
 [A1,A2,A3,A4,A5],U,
 [(A1,u[0]),(A2,u[0]),(A2,u[1]),(A3,u[2]),(A3,u[3]),(A4,u[3]),(A1,u[4]),(A2,u[4]),(A3,u[4]),(A2,u[5]),(A3,u[5]),(A4,u[5]),(A5,u[6]),(A5,u[7])],
 note="Mission E livrée (ADR-358 à ADR-372). Hors niveau direct, une action rend 403 sans dire si la personne existe.\nSeul le superviseur valide sur place (OP-N336). Un gestionnaire partiel ne peut pas désactiver un compte qui a d'autres rôles.\nUn admin plateforme réactive un OPERATOR_ADMIN seul (ADR-371)."))
files.append(sequence('sequence-session-caissier','Session du caissier au guichet (createStaffSession)','Le PIN est compté en base avant tout appel à Keycloak ; la session est liée au terminal en base',
 [P('t','Terminal (guichet)','data'),P('a','API centrale','primary'),P('d','Base'),P('k','Keycloak (terminal)','second')],
 [('t','a','createStaffSession : caissier et PIN'),
  ('a','d','begin_staff_pin_check : compte l\'essai'),
  ('d','a','OK, ou REFUSED sans distinguer la cause','ret'),
  ('a','k','Direct grant, client cashless-terminal-session'),
  ('k','a','Jeton signé (jti, sub, exp)','ret'),
  ('a','d','staff_pin_check_ok puis staff_session_open (jti, terminal, 12 h au plus)'),
  ('a','t','201 : jeton pour X-Staff-Authorization','ret'),
  ('a','t','401 STAFF_PIN_INVALID, même corps pour toute cause','bad'),
  ('d','d','5e PIN faux : blocage 15 min sur tous les terminaux','self')],
 note="Livré (ADR-360, ADR-361 ; OP-N333, OP-N334). Le jeton n'est accepté que du terminal de sa ligne staff_session, par l'API et par la passerelle (edge_staff_session).\nL'échec garde l'essai compté ; le déblocage par unlockCashier ne touche pas au PIN. Le PIN n'est jamais journalisé."))
files.append(sequence('sequence-jeton-approbation','Jeton d\'approbation et déblocage sur place','Le superviseur valide sur le terminal d\'un autre ; le jeton sert une fois, pour une action précise',
 [P('t','Terminal','data'),P('a','API centrale','primary'),P('d','Base'),P('k','Keycloak (terminal)','second')],
 [('t','a','createApprovalToken : superviseur, PIN, opération, act_hash'),
  ('a','d','begin_staff_pin_check, rôle SUPERVISOR, différent de l\'appelant'),
  ('a','k','Direct grant, client cashless-terminal-approval'),
  ('k','a','Jeton de 5 min (jti)','ret'),
  ('a','d','approval_token_grant_create (jti, act, act_hash)'),
  ('a','t','201 : approval_token','ret'),
  ('t','a','unlockCashier avec X-Approval-Token (terminal sans session)'),
  ('a','d','approval_token_grant_check (action, corps, terminal) puis approval_token_use'),
  ('a','t','204 : blocage levé, PIN intact, audit','ret'),
  ('a','t','403 APPROVAL_INVALID : rejoué, autre action, même personne','bad')],
 note="Livré (ADR-362, ADR-367 ; OP-N335, OP-N336, OP-N341). Le jeton Keycloak ne porte pas la liaison à l'action : elle est en base (approval_token_grant).\nOpérations admises, liste fermée : releaseMedia, reversePayment, unlockVendor, unlockCashier ; les opérations qui utilisent déjà le jeton passent au nouveau mode sans période mixte."))
for f in files: print(r.render(f))
