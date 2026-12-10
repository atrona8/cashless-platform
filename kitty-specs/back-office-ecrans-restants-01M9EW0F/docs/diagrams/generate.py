# Diagrammes de la mission back-office-ecrans-restants (14m) (rendu du skill /illustre, police sans-serif).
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
    d=D(); d.text(60,30,1300,50,title,34,'#0F172A','left'); d.text(60,84,1800,34,sub,22,'#64748B','left'); d.box(1400,30,460,44,'Plan finalisé, non implémentée','decision','rectangle',20)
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
    d=D(); d.text(60,30,1300,50,title,34,'#0F172A','left'); d.text(60,84,1800,34,sub,22,'#64748B','left'); d.box(1400,30,460,44,'Plan finalisé, non implémentée','decision','rectangle',20)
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
    for i,l in enumerate((note or '').split('\n')): d.text(60,max(bottom+24,1000)+i*32,1800,34,l,20,'#64748B','left')
    return d.save(name)
files=[]
P=lambda k,l,s='neutral':(k,l,s)
spec=importlib.util.spec_from_file_location('r',RENDER); r=importlib.util.module_from_spec(spec); spec.loader.exec_module(r)
r._FONT_FAMILY="Helvetica Neue, Helvetica, Arial, sans-serif"; r._font_face_css=lambda: ""
files=[]
A1="Terminal d'un stand\n(vendeur)"; A2="Superviseur"; A3="Admin du prestataire"; A4="Admin de la plateforme"
A5="Admin de l'organisateur"; A6="Admin du commerçant"
U1="Demander une annulation\nhors délai"; U2="Valider ou refuser\nla demande"; U3="Débloquer un portefeuille\nde l'app (à deux)"
U4="Recevoir rappels de clôture\net escalades"; U5="Régler le compte SMS"; U6="Lire l'audit d'un\nprestataire (motif)"
U7="Voir contrôles en cours\net redevance"; U8="Voir le solde du\ncompte d'attente"; U9="Émettre le code\nd'activation du caissier"
U10="Voir catalogue, administrateurs\net versements"
files.append(usecase('usecase-back-office-ecrans-restants',"Back-office, écrans restants (14m)","19 opérations ajoutées au contrat, 1 droit modifié (requestWalletUnblock), un nouveau processus d'envoi (notifier)",
 [A1,A2,A3,A4,A5,A6],
 [(U1,'primary'),(U2,'primary'),(U3,'accent'),(U4,'second'),(U5,'data'),(U6,'decision'),(U7,'data'),(U8,'neutral'),(U9,'accent'),(U10,'neutral')],
 [(A1,U1),(A2,U2),(A3,U3),(A3,U4),(A3,U8),(A4,U5),(A4,U6),(A4,U7),(A5,U4),(A5,U8),(A5,U9),(A6,U10)],
 note="Plan finalisé le 10/12/2026, non implémentée. SUP-08, OPE-14, COM-08, PLT-09, COM-06, PLT-01, ORG-15, ORG-12 (émission seule), MCH-06 à MCH-08.\nRestent partiels : OPE-12 (attend la mission H) et ORG-12 (activation, PIN et session : mission E). Transverse : restes de la 14k (dérive des règles, pagination, inventaire, piège de focus), cinq langues.\nL'escalade au prestataire part après 3 rappels sans action ; le déblocage exige deux OPERATOR_ADMIN distincts.",H=1000))
files.append(sequence('sequence-annulation-hors-delai',"Annulation hors délai demandée par le stand (SUP-08)","Terminal, en ligne, puis validation par le superviseur réauthentifié ; écriture d'annulation liée, inverse exacte",
 [P('t','Terminal du stand','data'),P('a','API centrale','neutral'),P('d','Base','second'),P('s','Navigateur\n(superviseur)','data')],
 [('t','a','createSaleReversalRequest (motif, note)'),
  ('a','d','Vente du terminal, hors délai, non annulée'),
  ('a','t','Hors ligne ou vente refusée : aucune demande','bad'),
  ('a','t','201 : demande en attente','ret'),
  ('s','a','listEventSaleReversalRequests'),
  ('a','s','File de l\'événement','ret'),
  ('s','a','validateSaleReversalRequest'),
  ('a','s','Réauthentification absente : 401','bad'),
  ('a','d','Annulation liée, inverse exacte, une par vente'),
  ('a','s','200 : validée ; le solde revient','ret'),
  ('s','a','refuseSaleReversalRequest (motif)'),
  ('t','a','listDeviceSaleReversalRequests'),
  ('a','t','Issue, ou motif du refus','ret')],
 note="Plan finalisé le 10/12/2026, non implémentée. Décision du superviseur seul, réauthentifié, sans plafond : écart de sécurité accepté (DM 01M9EXA445NS1437Q9VD38E7YN).\nMode SUPERVISOR_REQUEST de assert_reversible (7 paramètres) ; une seule demande en attente par vente ; demandes refusées d'office quand l'événement quitte LIVE ou CLOSING."))
files.append(sequence('sequence-rappels-de-cloture',"Rappels de clôture, escalade et envoi (COM-08)","Horloge de la base, cloche par personne, envoi par le processus notifier (e-mail, SMS) ; livraison au moins une fois",
 [P('m','Maintenance','neutral'),P('d','Base','second'),P('n','Processus notifier','accent'),P('p','E-mail et SMS\n(fournisseurs)','neutral'),P('a','API centrale','neutral'),P('b','Navigateur\n(admin)','data')],
 [('m','d','ops_issue_closing_reminders'),
  ('d','d','Rappels dus, notifications par admin','self'),
  ('d','d','3 rappels sans action : escalade','note'),
  ('n','d','ops_claim_deliveries (bail)'),
  ('n','p','E-mail ou SMS, contenu minimal'),
  ('n','d','ops_finish_delivery (envoyé, échec, 5 essais)'),
  ('b','a','listStaffNotifications, nombre non lu'),
  ('a','b','Cloche : ses notifications seulement','ret'),
  ('b','a','markStaffNotificationRead')],
 note="Plan finalisé le 10/12/2026, non implémentée. notifier : rôle de base cashless_notifier limité à deux fonctions ;\nl'anneau de clés SMTP et SMS y est copié (écart accepté, DM 01M9EXABEQ3YXAM8KMXB6S9DAR).\nUn canal en échec n'empêche ni la cloche ni les autres canaux ; fournisseur SMS factice refusé en production."))
for f in files: print(r.render(f))
