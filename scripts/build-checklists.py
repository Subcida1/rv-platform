#!/usr/bin/env python3
"""Write checklists/<id>.html from _data/checklists/<id>.json.

The words live in the JSON so a mobile app can reuse them. "aff" marks a spot for a
paid link later; it is deliberately not rendered.
Head and footer are borrowed from the winterize guide; build-shell.mjs then fills the nav.
"""
import html, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
E = lambda s: html.escape(s, quote=False)

def when(x):
    return ' data-when="%s"' % " ".join(x["when"]) if x.get("when") else ""


def body(d):
    o = ['<div class="wrap page-intro w-820">\n <a href="/%s" class="btn btn-ghost back">← %s</a>\n <h1>%s</h1>\n <p class="lede">%s</p>\n <p class="reviewed">By <a class="link" href="/about">OriginRV</a>. Your ticks stay on this device. Bookmark this page.</p>\n </div>' % (d["back"][0], E(d["back"][1]), E(d["title"]), E(d["desc"])),
         '<div class="sec prose">\n <div class="wrap narrow" id="cl">',
         '<div class="callout flag flag-injury"><span class="flag-h">Can injure you</span>\n<b>%s</b> %s</div>' % tuple(map(E, d["warn"]))]
    for q in d["options"]:
        o.append('<fieldset><legend>%s</legend>' % E(q["label"]))
        for i, (v, label, *tags) in enumerate(q["choices"]):
            o.append('<label><input type="radio" name="%s" value="%s"%s%s> %s</label>' % (q["key"], v, ' data-tags="%s"' % tags[0] if tags else "", "" if i else " checked", E(label)))
        if q.get("note"):
            o.append('<p>%s</p>' % E(q["note"]))
        o.append('</fieldset>')
    o.append('<fieldset><legend>Does your RV have any of these?</legend>')
    o += ['<label><input type="checkbox" name="has-%s" value="%s"> %s</label>' % (v, v, E(l)) for v, l in d["extras"]]
    o.append('</fieldset>\n<p role="status" id="cl-count"></p><progress id="cl-bar" value="0" max="1"></progress>')
    for g in d["groups"]:
        o.append('<section><h2>%s</h2>' % E(g["name"]))
        for s in g["steps"]:
            a = '<a href="%s">%s</a>' % (s["link"][0], E(s["link"][1])) if s.get("link") else ""
            o.append('<div data-step%s><label><input type="checkbox" data-id="%s"> <span>%s</span></label>%s</div>' % (when(s), s["id"], E(s["text"]), a))
        o.append('</section>')
    o.append('<p><button type="button" class="btn btn-ghost" id="cl-reset">Clear all ticks</button></p>\n<h2>What you need</h2>\n<ul>')
    o += ['<li%s><b>%s.</b> %s</li>' % (when(g), E(g["item"]), E(g["note"])) for g in d["gear"]]
    o.append('</ul>\n<p>%s</p>\n </div>\n </div>' % d["after"])
    return "\n".join(o)

STYLE = """<style>
#cl fieldset{border:0;padding:0;margin:0 0 18px}#cl legend{font-weight:600;padding:0;margin-bottom:6px}
#cl fieldset label{display:inline-flex;gap:8px;align-items:center;margin:0 18px 6px 0;min-height:44px}
#cl input{width:20px;height:20px;flex:none}#cl progress{width:100%}
#cl [data-step]{border-top:1px solid var(--line);padding:12px 0}#cl [data-step] label{display:flex;gap:12px;align-items:flex-start}
#cl [data-step] a{display:inline-block;margin:4px 0 0 32px;font-size:.9em}#cl input:checked+span{text-decoration:line-through;opacity:.6}
#cl [hidden]{display:none}
</style>"""

SCRIPT = """<script>(function(){
var root=document.getElementById('cl'),KEY='orv-checklist-%s',s={};
try{s=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
function all(q){return Array.prototype.slice.call(root.querySelectorAll(q))}
all('input').forEach(function(i){var k=i.dataset.id||i.name+':'+i.value;if(k in s)i.checked=s[k]});
function draw(){
 var on={};all('fieldset input:checked').forEach(function(i){[i.value].concat((i.dataset.tags||'').split(' ')).forEach(function(t){on[t]=1})});
 all('[data-when]').forEach(function(el){el.hidden=!el.dataset.when.split(' ').some(function(w){return on[w]})});
 var steps=all('[data-step]').filter(function(el){return !el.hidden});
 var done=steps.filter(function(el){return el.querySelector('input').checked}).length;
 document.getElementById('cl-count').textContent=done+' of '+steps.length+' done';
 var bar=document.getElementById('cl-bar');bar.max=steps.length;bar.value=done;
}
function save(){all('input').forEach(function(i){s[i.dataset.id||i.name+':'+i.value]=i.checked});try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}}
root.addEventListener('change',function(){save();draw()});
document.getElementById('cl-reset').addEventListener('click',function(){all('[data-step] input').forEach(function(i){i.checked=false});save();draw()});
draw();
})();</script>"""

HUB = [("Travel days", [("leaving", "Leaving camp", "Secure, unhook, hitch and check"), ("arriving", "Arriving at camp", "Level, chock and hook up")]),
       ("By season", [("spring", "Spring", "Wake it up after storage"), ("summer", "Summer", "Heat, power, tires and pets"), ("winterize", "Winterize", "Drain and protect before a freeze")]),
       ("Upkeep", [("monthly", "Monthly", "Alarms, battery, outlets"), ("quarterly", "Every three months", "Seals, locks and moving parts"), ("yearly", "Yearly", "Roof, propane, tires and bearings")])]

HUB_STYLE = """<style>
.clx{max-width:720px}.clx h2{font-size:1.05rem;margin:28px 0 8px}
.clx-list{border:1px solid var(--line);border-radius:14px;overflow:hidden}
.clx-row{display:flex;align-items:center;gap:12px;padding:14px 16px;min-height:64px;text-decoration:none;color:inherit}
.clx-row+.clx-row{border-top:1px solid var(--line)}
.clx-row>span:first-child{flex:1;display:block}.clx-row b{display:block}.clx-row small{opacity:.7;font-size:.88rem}
.clx-done{font-style:normal;font-size:.8rem;opacity:.7;white-space:nowrap}.clx-go{font-size:1.4rem;opacity:.5}
.clx-now{display:block;border:1px solid var(--line);border-left:4px solid var(--brand);border-radius:14px;padding:18px;text-decoration:none;color:inherit}
.clx-now small{display:block;text-transform:uppercase;letter-spacing:.08em;font-size:.72rem;opacity:.7}.clx-now b{display:block;font-size:1.25rem;margin:4px 0}
</style>"""

HUB_SCRIPT = """<script>(function(){
var m=new Date().getMonth(),n=m>=2&&m<=4?['spring','Right now: spring','Wake up your RV','Check it over before the first trip.']:m>=5&&m<=7?['summer','Right now: summer','Beat the heat','Cooling, power, tires and pets.']:null;
var a=document.getElementById('clx-now');
if(n&&a){a.href='/checklists/'+n[0];a.querySelector('small').textContent=n[1];a.querySelector('b').textContent=n[2];a.querySelector('span').textContent=n[3];}
Array.prototype.forEach.call(document.querySelectorAll('.clx-row'),function(r){try{var s=JSON.parse(localStorage.getItem('orv-checklist-'+r.dataset.k))||{},c=Object.keys(s).filter(function(k){return k.indexOf(':')<0&&s[k]}).length;if(c)r.querySelector('.clx-done').textContent=c+' ticked'}catch(e){}})
})();</script>"""

def hub_body():
    o = ['<div class="wrap page-intro w-820">\n <h1>RV checklists</h1>\n <p class="lede">Pick a job. Tick as you go, and your ticks stay on this device.</p>\n </div>',
         '<div class="sec">\n <div class="wrap clx">',
         '<a class="clx-now" id="clx-now" href="/checklists/winterize"><small>Before a freeze</small><b>Winterize your RV</b><span>Protect the water system before the next freeze.</span></a>']
    for name, rows in HUB:
        o.append('<h2>%s</h2>\n<div class="clx-list">' % name)
        o += ['<a class="clx-row" href="/checklists/%s" data-k="%s"><span><b>%s</b><small>%s</small></span><i class="clx-done"></i><span class="clx-go" aria-hidden="true">›</span></a>' % (i, i, n, t) for i, n, t in rows]
        o.append('</div>')
    o.append('</div>\n </div>')
    return "\n".join(o)

def main():
    tpl = (ROOT / "guides/winterize-plumbing.html").read_text(encoding="utf-8")
    lists = [json.loads(f.read_text(encoding="utf-8")) for f in sorted((ROOT / "_data/checklists").glob("*.json"))]
    hub = {"id": "", "title": "RV checklists", "desc": "Free tick-off RV checklists for leaving camp, arriving, spring, summer, winterizing and monthly, quarterly and yearly upkeep, matched to your RV."}
    for d in lists + [hub]:
        url = "https://originrv.com/checklists/" + d["id"]
        head, rest = tpl.split("</head>", 1)
        head = re.sub(r'<script type="application/ld\+json">.*?</script>\n?', "", head, flags=re.S)
        head = head.replace("https://originrv.com/guides/winterize-plumbing", url)
        head = re.sub(r"<title>.*?</title>", "<title>%s | OriginRV</title>" % d["title"], head)
        head = re.sub(r'((?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*', lambda m: m[1] + d["desc"], head)
        head = re.sub(r'((?:property="og:title"|name="twitter:title") content=")[^"]*', lambda m: m[1] + d["title"], head)
        head = head.replace('content="article"', 'content="website"')
        top = rest.split('<main id="main">', 1)[0]
        tail = rest.split("</main>", 1)[1]
        page = head + (STYLE if d["id"] else HUB_STYLE) + "\n</head>" + top + '<main id="main">\n' + (body(d) if d["id"] else hub_body()) + "\n</main>" + tail.replace("</body>", (SCRIPT % d["id"] if d["id"] else HUB_SCRIPT) + "\n</body>")
        out = ROOT / "checklists" / ((d["id"] or "index") + ".html")
        out.write_text(page, encoding="utf-8")
        print("wrote", out.relative_to(ROOT))

if __name__ == "__main__":
    main()
