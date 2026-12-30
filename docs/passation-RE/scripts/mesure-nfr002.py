# Mesure NFR-002 (mission RE) : coût ajouté à une recharge et à une vente. Deux bases neuves, `cashless_rebench_avant`
# (migrations jusqu'à 0164) et `cashless_rebench_apres`, sur PGHOST/PGPORT/PGUSER. Lancer depuis la racine : python3 <ce fichier>.
import subprocess,re,statistics as st,os,time
R=os.getcwd()+'/packages/ledger-sql'
s=open(R+'/tests/tests_re_wallet_limits.sql').read()
s=s[:s.index('SET ROLE t165_app;')].replace('SELECT no_plan();','').replace('\\set QUIET 1','')
s=s.replace("'ORGANIZER', 100000, 100000, 150000,\n  150000)","'ORGANIZER', 900000000, 900000000, 900000000,\n  900000000)")
s=s.replace('CREATE ROLE t165_app IN ROLE cashless_app;','').replace('t165_app','cashless_app').replace('ARRAY[n, 100 + n]','ARRAY[n]').replace('generate_series(1, 40)','generate_series(1, 1000)')
s='SET check_function_bodies=off;\n'+s+"""
COMMIT; ANALYZE;
@@FILL@@
ANALYZE; CREATE TEMP TABLE d(k text, ms float8); CREATE TEMP SEQUENCE sq;
\\echo PRET
"""
FILL=''.join("""BEGIN; SELECT set_config('app.operator_id', pg_temp.id('165a01')::text, true) \\g /dev/null
DO $$ BEGIN FOR i IN %d..%d LOOP
 PERFORM pg_temp.post('TOPUP_CASH','f'||i,pg_temp.cash_lines(1,1+i%%1000,1000),1,1+i%%1000);
 PERFORM pg_temp.spend('g'||i,1+i%%1000,100); END LOOP; END $$;
COMMIT; ANALYZE;
"""%(lo,hi) for lo,hi in ((1,100),(101,500),(501,1500),(1501,3000)))
s=s.replace('@@FILL@@',FILL)
BL="""BEGIN; SELECT set_config('app.operator_id', pg_temp.id('165a01')::text, true) \\g /dev/null
TRUNCATE d;
DO $$ DECLARE t timestamptz; i bigint; w int; h bigint; BEGIN
 FOR j IN 1..150 LOOP i:=nextval('sq'); w:=1+(i*7)%1000;
  t:=clock_timestamp(); PERFORM wallet_topup_headroom(pg_temp.id('1651'||w), clock_timestamp());
  INSERT INTO d VALUES('marge',extract(epoch FROM clock_timestamp()-t)*1000);
  PERFORM pg_temp.post('TOPUP_CASH','b'||i,pg_temp.cash_lines(1,w,1000),1,w);
  INSERT INTO d VALUES('recharge',extract(epoch FROM clock_timestamp()-t)*1000);
  t:=clock_timestamp(); PERFORM pg_temp.spend('v'||i,w,100);
  INSERT INTO d VALUES('vente',extract(epoch FROM clock_timestamp()-t)*1000);
 END LOOP; END $$;
SELECT 'R|'||k||'|'||percentile_cont(0.5) WITHIN GROUP(ORDER BY ms) FROM d GROUP BY k; COMMIT;
\\echo FIN
"""
P={}
def rd(p,m):
    o=[]
    for l in p.stdout:
        o.append(l)
        if 'ERROR' in l: raise SystemExit(''.join(o[-5:]))
        if l.strip()==m: return ''.join(o)
    raise SystemExit(''.join(o[-8:]))
for k in('avant','apres'):
    P[k]=subprocess.Popen(['psql','-X','-q','-At','-v','ON_ERROR_STOP=1','-d','cashless_rebench_'+k],cwd=R+'/tests',stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,bufsize=1)
    P[k].stdin.write(s); P[k].stdin.flush()
for k in P: rd(P[k],'PRET')
res={}
for r in range(20):
    for k in (('avant','apres') if r%2 else ('apres','avant')):
        P[k].stdin.write(BL);P[k].stdin.flush(); o=rd(P[k],'FIN')
        if r<4: continue
        for a,v in re.findall(r'^R\|(\w+)\|([\d.]+)',o,re.M): res.setdefault((a,k),[]).append(float(v))
for a in('marge','recharge','vente'):
    x,y=res[a,'avant'],res[a,'apres']; d=[(j/i-1)*100 for i,j in zip(x,y)]
    print('%-9s avant %.3f ms, après %.3f ms ; écart médian par paire %+.1f %% (quartiles %s)'%(a,st.median(x),st.median(y),st.median(d),['%.1f'%q for q in st.quantiles(d)]))
for p in P.values(): p.stdin.close(); p.wait()
