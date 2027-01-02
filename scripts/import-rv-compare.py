"""Write assets/data/rv-compare.json, the figures behind the compare tool on the brand page.

Run: python3 scripts/import-rv-compare.py <path to the RV catalog folder>

The catalog is collected outside this repo, so the JSON file here is the published snapshot.
"""
import collections
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import rv_compare_checks as verify  # noqa: E402

assert verify.judge("sleeps", {"a.com": (4, True), "b.com": (4, False)}) == "ok"
assert verify.judge("sleeps", {"a.com": (4, False), "b.com": (4, False)}) == "dealers"
assert verify.judge("sleeps", {"a.com": (4, True), "b.com": (8, False)}) == "diff"
assert verify.judge("sleeps", {"a.com": (4, False)}) == "one"
CLAIMS = verify.claims()
# Forest River's brands get listed under either name, so their sources are compared together.
FAMILY=[verify.key(b) for b in ('Forest River','Prime Time','Coachmen','Palomino','Shasta','East to West','Dynamax')]
def checked(r,f):
    b=verify.key(r['brand']);rest=(r['year'],verify.key(r['line']),verify.key(f['floorplan']))
    got={}
    for x in (FAMILY if b in FAMILY else [b]):
        for k,v in CLAIMS.get((x,*rest),{}).items(): got.setdefault(k,{}).update(v)
    out={}
    for k,v in got.items():
        if k not in f: continue
        s=verify.judge(k,v)
        if s=='diff': out[k]=sorted({x for x,_ in v.values() if abs(x-f[k])>verify.TOL[k]})  # what the others say
        elif s in('ok','dealers'): out[k]=s
    return out
d=json.loads((verify.CAT/'catalog-publishable.json').read_text())
K=['length_in','dry_weight_lb','gvwr_lb','cargo_lb','hitch_weight_lb','fresh_gal','gray_gal','black_gal','sleeps']
RANGE={'length_in':(80,600),'dry_weight_lb':(500,60000),'gvwr_lb':(800,70000),'cargo_lb':(50,20000),'hitch_weight_lb':(50,9000),'fresh_gal':(1,300),'gray_gal':(1,300),'black_gal':(1,200),'sleeps':(1,16)}
nice=lambda s:re.sub(r'\bHt\b','HT',s.replace('-',' ').replace('_',' ').title() if s==s.lower() else s)
rows=collections.defaultdict(list)
for r in d: rows[(r['brand'],nice(r['line']))].append(r)
X={'height_in':(50,180),'width_in':(60,110),'interior_height_in':(36,140),'slides':(0,8),'awning_ft':(3,45),'gcwr_lb':(2000,90000),'tow_rating_lb':(500,40000),'propane_lb':(5,200),'propane_gal':(5,200),'fuel_gal':(5,300),'gray_tanks':(1,4),'black_tanks':(1,3)}
T=['refrigerator','air_conditioner','water_heater','furnace','toilet','windows','dual_pane_windows']
def extra(f):
    x={k:f[k] for k,(lo,hi) in X.items() if isinstance(f.get(k),(int,float)) and lo<=f[k]<=hi}
    for k in T:
        if isinstance(f.get(k),str): x[k]=re.sub(r'^([\d.]+K)$',r'\1 BTU',re.sub(r'\s*\[[^\]]*\]\s*$','',f[k])[:90])
    if re.fullmatch(r'\d{1,2}',x.get('furnace','')): del x['furnace']
    elif re.fullmatch(r'\d+,\d{3}',x.get('furnace','')): x['furnace']+=' BTU'
    for k in('furnace','air_conditioner','water_heater'):
        if k in x: x[k]=btu(x[k])
    return x
def clip(parts):
    """Whole ';' pieces only, so an 'Optional:' label is never cut off its item."""
    out=[]
    for p in dict.fromkeys(p.strip() for p in parts):
        if p and len('; '.join(out+[p]))<=130: out.append(p)
    return '; '.join(out)
def shower(p):
    k,_,v=p.strip().partition(': ')
    if k in('Shower type','Shower'):
        v=v.replace('w/','with ').strip()
        v=v[:1].upper()+v[1:].lower()
        return v if 'shower' in v.lower() else v+' shower'
    return v if k=='Shower size' else p
def stove(p):
    k,_,v=p.strip().partition(': ')
    if k=='Cooktop burners': return v+'-burner cooktop'
    if v=='Yes': return k
    return p
def layout(f):
    x={}
    for k in ('beds','bathroom','kitchen','batteries','leveling','tires','construction'):
        if isinstance(f.get(k),str):
            fix={'bathroom':shower,'kitchen':stove}.get(k,str)
            t=clip(fix(p) for p in f[k].split(';'))
            if k=='tires': t=re.sub(r"'([A-Z])'",r' \1',re.sub(r'^([\d.]+)"$',r'\1 in wheels',t))
            if t: x[k]=t
    for k,lo,hi in (('bunks',0,8),('solar_w',10,5000),('inverter_w',100,12000)):
        if isinstance(f.get(k),int) and lo<=f[k]<=hi: x[k]=f[k]
    return x
def words(t):
    t=re.sub(r'[\x00-\x1f]','',t)
    t=re.sub(r'(^|; )(- )|\([A-Z](/[A-Z])*\) ',r'\1',t).replace('BTU BTU','BTU')
    t=re.sub(r'\s*[\u2013\u2014\u00b7]\s*',' - ',t).replace('Grey','Gray').replace('grey','gray').replace('Poecelain','Porcelain')
    t=re.sub(r'\(STD\)','(standard)',re.sub(r'\(OPT\)','(optional)',t),flags=re.I)
    return '' if re.search(r'N/A|\(N/O\)|^[\d.]+$',t) else t
def tidy(x):
    """Dealer and brochure leftovers out: dashes, order codes, bare numbers with no unit."""
    for k in list(x):
        if isinstance(x[k],str):
            x[k]=words(x[k])
            if not x[k]: del x[k]
    return x
def btu(t):
    t=re.sub(r'\b(\d{4,6})(?=\s*btu\b)',lambda m:f'{int(m[1]):,}',t,flags=re.I)
    return re.sub(r'\bbtu\b','BTU',t,flags=re.I)
def facts(rs):
    got={}
    for r in rs:
        for k,items in (r.get('facts') or {}).items():
            for i in items:
                t=re.sub(r'^[A-Za-z ]{3,30}(BTU)?:\s*','',i['text'])[:90]
                if k=='furnace' and re.fullmatch(r'\d[\d,]{3,}',t.strip()): t=f"{int(t.replace(',','')):,} BTU"
                if k=='furnace' and re.fullmatch(r'\d{1,2}',t): continue
                if i.get('optional'): t+=' (optional)'
                got.setdefault(k,{})[btu(t).lower()]=btu(t)
    # Only what every listing for the line agrees on: sizes often differ by floor plan.
    return tidy({k:next(iter(v.values())) for k,v in got.items() if len(v)==1})
D={'Brochure':('brochures','brochure'),'Floor plans':('floorplans','floorplan_pages','floorplan_flyers'),'Owner manual':('manuals','owners_manuals')}
def first(v):
    if isinstance(v,str): return v if v.startswith('https://') else None
    if isinstance(v,dict): v=list(v.values())
    for i in v or []:
        u=first(i)
        if u: return u
def docs(rs):
    got={}
    for label,keys in D.items():
        for r in rs:
            u=next((u for k in keys if (u:=first((r.get('documents') or {}).get(k)))),None)
            if u: got[label]=u; break
    return got
out={};n=0;lines={};papers={};makers=set()
for (b,l),rs in sorted(rows.items()):
    y=max(r['year'] or 0 for r in rs); plans={}
    for r in rs:
        if (r['year'] or 0)!=y: continue
        for f in r['floorplans']:
            v=[f.get(k) if isinstance(f.get(k),(int,float)) and RANGE[k][0]<=f[k]<=RANGE[k][1] else None for k in K]
            if any(x is not None for x in v) and f['floorplan'] not in plans and str(f['source']).startswith('http'):
                marks=checked(r,f)
                dry,gvwr,cargo=v[1:4]
                # Empty weight plus cargo room above the loaded max cannot be true: show neither.
                if dry and gvwr and cargo and dry+cargo>gvwr+50:
                    v[2]=v[3]=None;marks.pop('gvwr_lb',None);marks.pop('cargo_lb',None)
                plans[f['floorplan']]=[f['floorplan'],f['source'],r['type']]+v+[tidy({**extra(f),**layout(f),'v':marks})]
                verify.maker_figures(plans[f['floorplan']])
    if plans:
        name=f'{l} ({y})' if y else l
        out.setdefault(b,{})[name]=list(plans.values()); n+=len(plans)
        got=facts([r for r in rs if (r['year'] or 0)==y])
        if got: lines[b+'|'+name]=got
        got=docs([r for r in rs if (r['year'] or 0)==y])
        if got: papers[b+'|'+name]=got
(ROOT/'assets/data/rv-compare.json').write_text(json.dumps({'all':out,'facts':lines,'docs':papers},separators=(',',':'))+'\n')
print(len(out),'brands',sum(map(len,out.values())),'models',n,'plans')
