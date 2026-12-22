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
DESC = "Tick-off RV winterizing checklist. Pick antifreeze or compressed air and your water heater type, and see only the steps that apply to your RV."

def when(x):
    return ' data-when="%s"' % " ".join(x["when"]) if x.get("when") else ""

def body(d):
    o = ['<div class="wrap page-intro w-820">\n <a href="/guides/winterize-plumbing" class="btn btn-ghost back">← Full winterizing guide</a>\n <h1>%s</h1>\n <p class="lede">%s</p>\n <p class="reviewed">By <a class="link" href="/about">OriginRV</a>. Your ticks stay on this device. Bookmark this page.</p>\n </div>' % (E(d["title"]), DESC),
         '<div class="sec prose">\n <div class="wrap narrow" id="cl">',
         '<div class="callout flag flag-injury"><span class="flag-h">Can injure you</span>\n<b>Use only non-toxic RV antifreeze (propylene glycol).</b> Automotive antifreeze is poison.</div>']
    for q in d["options"]:
        o.append('<fieldset><legend>%s</legend>' % E(q["label"]))
        for i, (v, label) in enumerate(q["choices"]):
            o.append('<label><input type="radio" name="%s" value="%s"%s> %s</label>' % (q["key"], v, "" if i else " checked", E(label)))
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
    o.append('</ul>\n<p>In spring, follow <a href="guides/de-winterize-rv">de-winterizing</a>. Already froze? Start with <a href="guides/freeze-damage-triage">freeze damage triage</a>. Want it done for you? <a href="/directory/">Find an RV technician</a>.</p>\n </div>\n </div>')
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
 var on={};all('fieldset input:checked').forEach(function(i){on[i.value]=1});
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

def main():
    tpl = (ROOT / "guides/winterize-plumbing.html").read_text(encoding="utf-8")
    for f in sorted((ROOT / "_data/checklists").glob("*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        url = "https://originrv.com/checklists/" + d["id"]
        head, rest = tpl.split("</head>", 1)
        head = re.sub(r'<script type="application/ld\+json">.*?</script>\n?', "", head, flags=re.S)
        head = head.replace("https://originrv.com/guides/winterize-plumbing", url)
        head = re.sub(r"<title>.*?</title>", "<title>%s | OriginRV</title>" % d["title"], head)
        head = re.sub(r'((?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*', lambda m: m[1] + DESC, head)
        head = re.sub(r'((?:property="og:title"|name="twitter:title") content=")[^"]*', lambda m: m[1] + d["title"], head)
        head = head.replace('content="article"', 'content="website"')
        top = rest.split('<main id="main">', 1)[0]
        tail = rest.split("</main>", 1)[1]
        page = head + STYLE + "\n</head>" + top + '<main id="main">\n' + body(d) + "\n</main>" + tail.replace("</body>", SCRIPT % d["id"] + "\n</body>")
        out = ROOT / "checklists" / (d["id"] + ".html")
        out.write_text(page, encoding="utf-8")
        print("wrote", out.relative_to(ROOT))

if __name__ == "__main__":
    main()
