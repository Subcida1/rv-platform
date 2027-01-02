import sys, re
sys.path.insert(0, '../../scripts')
from tool_icons import TOOL_ICONS as OLD

S = lambda d, w='': f'<path d="{d}"' + (f' stroke-width="{w}"' if w else '') + '/>'
F = lambda d: f'<path d="{d}" fill="currentColor" stroke="none"/>'
M = lambda d: f'<path d="{d}" fill="currentColor" fill-opacity=".18" stroke="none"/>'
K = lambda d, w=1.4: f'<path style="stroke:var(--knock,var(--surface));fill:none" stroke-width="{w}" d="{d}"/>'
circ = lambda x,y,r: f'M{x-r} {y}a{r} {r} 0 1 0 {2*r} 0a{r} {r} 0 1 0 {-2*r} 0z'
def box(x,y,w,h,r): return f'M{x+r} {y}h{w-2*r}a{r} {r} 0 0 1 {r} {r}v{h-2*r}a{r} {r} 0 0 1 {-r} {r}h{-(w-2*r)}a{r} {r} 0 0 1 {-r} {-r}v{-(h-2*r)}a{r} {r} 0 0 1 {r} {-r}z'

NEW = {
 'tool-weight-calculator': [
  # A: trailer on a platform scale
  M('M3 12V5a2 2 0 0 1 2-2h10a5 5 0 0 1 5 5v4z') + S('M7.500 12H4.500A1.500 1.500 0 0 1 3 10.500V5a2 2 0 0 1 2-2h10a5 5 0 0 1 5 5v2.500a1.500 1.500 0 0 1-1.500 1.500h-6') + S('M20 12h3') + F(box(6,5.5,4.5,3.5,.8)) + S(circ(10.5,12.5,2.2))
  + F(box(2,16,20,6,1.5)) + K('M8.5 20a3.5 3 0 0 1 7 0M12 20l1.800-2.200', 1.3),
  # B: hanging weight marked with a hitch ball
  M('M6.500 8h11L21 21.500H3z') + S('M6.500 8h11L21 21.500H3z') + S(circ(12,5,3)) + F(circ(12,13,2.6)) + F('M10.800 15h2.400v2.500h-2.400z') + F(box(7.5,17.2,9,2,.6)),
 ],
 'tool-tire-date-code': [
  # A: tire with a calendar badge
  M(circ(10,10,8.8)) + S(circ(10,10,8.8)) + S(circ(10,10,4)) + F(circ(10,10,1.4))
  + F(box(11,11,12,11.5,2)) + K('M11.500 14.800h11', 1.2) + K('M14 17.800h.100M17 17.800h.100M20 17.800h.100M14 20.300h.100M17 20.300h.100', 1.7),
  # B: magnifier reading the stamp on a tire
  M(circ(10,10,8.8)) + S(circ(10,10,8.8)) + S(circ(10,10,4))
  + F(circ(15,15,6.8)) + S('M19.500 19.500l3 3', 3) + K('M11.800 13.500v3M13.900 13.500v3M16.100 13.500v3M18.200 13.500v3', 1.2),
 ],
 'tool-fuel-cost': [
  # A: fuel pump and a dollar coin
  M(box(3,2.5,11,19,2)) + S('M3 21.500V4.500a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2V10') + S('M1.500 21.500H11') + F(box(5.5,5,6,5,1))
  + S('M14 6h2.500L20 9.500V11', 1.6)
  + F(circ(17,17,6)) + K('M19.100 15.300c-.4-.6-1.200-.9-2.100-.9-1.100 0-1.900.5-1.900 1.300 0 1.800 4 .8 4 2.700 0 .8-.9 1.400-2.100 1.400-.9 0-1.700-.4-2.100-1M17 13.100v1.300M17 19.800v1.300', 1.3),
  # B: fuel pump, nozzle hose and drop
  M(box(3,2.5,11,19,2)) + S('M3 21.500V4.500a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v17') + S('M1.500 21.500h14') + F(box(5.5,5,6,5,1))
  + S('M14 12h1.500a2 2 0 0 1 2 2v3a1.750 1.750 0 0 0 3.500 0V9l-3.500-4')
  + F('M8.500 12.500c1.600 2 2.500 3.300 2.500 4.500a2.500 2.500 0 0 1-5 0c0-1.200.9-2.500 2.500-4.500z'),
 ],
 'tool-rv-appliance-board-finder': [
  # A: circuit board with relay, capacitor, terminals
  M(box(2,3,20,15,2)) + S(box(2,3,20,15,2)) + F(box(4.8,6,6.5,6,.8)) + S(circ(16.5,8.5,2.6)) + F(circ(16.5,8.5,.9))
  + S('M5 15h6M14.500 14h4.500', 1.4) + S('M6 18v4M10 18v4M14 18v4M18 18v4', 2.2),
  # B: board with spade terminals and a flame
  M(box(2,7,20,15,2)) + S(box(2,7,20,15,2)) + F('M4.500 2.500h2.500V7H4.500zM9 2.500h2.500V7H9zM13.500 2.500H16V7h-2.500zM18 2.500h2.500V7H18z')
  + F(box(5,10.5,6,5,.8)) + S('M5 18.800h6', 1.4)
  + F('M16.500 9.500c.4 2.200 3 3.400 3 6a3 3 0 0 1-6 0c0-1.300.7-2.200 1.400-2.900.1.8.6 1.200 1 1.200.7-1 .1-2.600.6-4.300z'),
 ],
}
names = {'tool-weight-calculator':'Weight & towing','tool-tire-date-code':'Tire date code','tool-fuel-cost':'Fuel cost','tool-rv-appliance-board-finder':'Control board'}
svg = lambda g, s: f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">{g}</svg>'
def cell(g, label): return f'<figure><div class="tile">{svg(g,112)}</div><div class="row"><span class="t-ic">{svg(g,28).replace('<svg ', '<svg class="ic" ')}</span></div><figcaption>{label}</figcaption></figure>'
body = ''.join(f'<h2>{i}. {names[k]}</h2><div class="g">{cell(OLD[k],"Now")}{cell(v[0],"A")}{cell(v[1],"B")}</div>' for i,(k,v) in enumerate(NEW.items(),1))
css = open('../../assets/css/style.css').read()
ticrule = ' '.join(re.findall(r'[^{}\n]*\.t-ic[^{}\n]*\{[^}]*\}', css))
open('index.html','w').write(f'''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="style.css"><title>Icon options</title>
<style>body{{margin:0 auto;max-width:620px;padding:16px;font-family:system-ui}}h2{{font-size:1.05rem;margin:22px 0 8px}}.g{{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}}figure{{margin:0;text-align:center}}.tile{{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:10px;color:var(--brand)}}.tile svg{{max-width:100%;height:auto}}.row{{margin:8px 0;display:flex;justify-content:center}}</style>{body}''')
print(ticrule[:600])
