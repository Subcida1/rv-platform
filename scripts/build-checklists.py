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


def picture(d, s):
    if not s.get("picture"):
        return ""
    svg = (ROOT / "_data/checklists/pictures" / d["id"] / (s["id"] + ".svg")).read_text(encoding="utf-8").strip()
    return ('<details><summary class="btn btn-ghost"><span class="js-cl-s">Show me</span><span class="js-cl-h">Hide picture</span></summary>'
            '<figure><figcaption>%s</figcaption>%s</figure></details>') % (E(s["picture"]), svg)


# Shown on every other list once Converted bus is picked.
BUS_NOTE = ('<p data-when="bus">No one manual covers a converted bus. Go by the bus or chassis maker for the driving parts, '
            'and each appliance\'s own manual for the rest. Air brakes, exits and other bus jobs are on the '
            '<a class="link" href="checklists/bus">converted bus checklist</a>.</p>')


def bus_questions(d):
    o = []
    for q in d["options"]:
        o.append('<fieldset%s><legend>%s</legend>' % (when(q), E(q["label"])))
        for i, (v, label, *tags) in enumerate(q["choices"]):
            attrs = (' data-tags="%s"' % tags[0] if tags and tags[0] else "") + ("" if i else " checked")
            o.append('<label%s><input type="radio" name="%s" value="%s"%s> %s</label>' % (when({"when": tags[1:]}), q["key"], v, attrs, E(label)))
        if q.get("note"):
            o.append('<p>%s</p>' % E(q["note"]))
        o.append('</fieldset>')
        if q["key"] == "type" and any(c[0] == "bus" for c in q["choices"]):
            o.append(BUS_NOTE)
    o.append('<fieldset><legend>Does your RV have any of these?</legend>')
    o += ['<label%s><input type="checkbox" name="has-%s" value="%s"%s> %s</label>' % (when({"when": w[0].split() if w else None}), v, v, " checked" if w[1:] else "", E(l)) for v, l, *w in d["extras"]]
    o.append('</fieldset>')
    return o


def chip(kind, name, value, label, attrs="", gate=None):
    return '<label class="chip"%s><input type="%s" name="%s" value="%s"%s><span>%s</span></label>' % (
        when({"when": gate}), kind, name, value, attrs, E(label))


def questions(d):
    """The other lists: the saved RV (drawn by checklist.js), then only the questions about today."""
    o = [] if d.get("buying") else ['<div id="cl-rv"></div>']
    if "bus" not in d.get("not_for", []) and (not d.get("buying") or any(c[0] == "bus" for c in d["options"][0]["choices"])):
        o.append(BUS_NOTE)
    for q in d["options"]:
        o.append('<fieldset class="q"%s><legend>%s</legend><div class="chips">' % (when(q), E(q["label"])))
        for i, (v, label, *tags) in enumerate(q["choices"]):
            attrs = (' data-tags="%s"' % tags[0] if tags and tags[0] else "") + ("" if i else " checked")
            o.append(chip("radio", q["key"], v, label, attrs, tags[1:]))
        o.append('</div></fieldset>')
    if d["extras"]:
        o.append('<fieldset class="q"><legend>Right now</legend><div class="chips">')
        o += [chip("checkbox", "has-" + v, v, l, "", w[0].split() if w else None) for v, l, *w in d["extras"]]
        o.append('</div></fieldset>')
    return o


def cl_attrs(d):
    if d["id"] == "bus":
        return ""
    return ' data-list="%s"%s%s' % (d["id"], ' data-buying' if d.get("buying") else "",
                                   ' data-not-for="%s"' % " ".join(d["not_for"]) if d.get("not_for") else "")


def body(d):
    o = ['<div class="wrap page-intro w-820">\n <a href="/%s" class="btn btn-ghost back">← %s</a>\n <h1>%s</h1>\n <p class="lede">%s</p>\n <p class="reviewed">By <a class="link" href="/about">OriginRV</a>. Your ticks stay on this device. Bookmark this page.</p>\n </div>' % (d["back"][0], E(d["back"][1]), E(d["title"]), E(d["desc"])),
         '<div class="sec prose">\n <div class="wrap narrow" id="cl"%s>' % cl_attrs(d),
         '<div class="callout flag flag-injury"><span class="flag-h">Can injure you</span>\n<b>%s</b> %s</div>' % tuple(map(E, d["warn"]))]
    if d["id"] == "bus":
        o += bus_questions(d)
        o.append('<p role="status" id="cl-count"></p><progress id="cl-bar" value="0" max="1"></progress>')
    else:
        o += questions(d)
        o.append('<div class="tally"><p role="status" id="cl-count"></p><button type="button" class="linkish" id="cl-hidden" hidden></button></div>'
                 '<progress id="cl-bar" value="0" max="1" aria-label="Steps done"></progress>')
    if any(s.get("picture") for g in d["groups"] for s in g["steps"]):
        o.append('<p><button type="button" class="btn btn-ghost" id="cl-pics">Show all pictures</button></p>')
    for g in d["groups"]:
        o.append('<section%s><h2>%s</h2>' % ("" if d["id"] == "bus" else " data-group", E(g["name"])))
        for s in g["steps"]:
            a = '<a class="link" href="%s">%s →</a>' % (s["link"][0], E(s["link"][1])) if s.get("link") else ""
            o.append('<div data-step%s><label><input type="checkbox" data-id="%s"> <span>%s</span></label>%s%s</div>' % (when(s), s["id"], E(s["text"]), a, picture(d, s)))
        o.append('</section>')
    o.append('<p><button type="button" class="btn btn-ghost" id="cl-reset">Clear all ticks</button></p>')
    if d.get("tips"):
        o.append('<h2>Good to know</h2>\n<ul>')
        o += ['<li%s>%s.</li>' % (when(t), E(t["text"])) for t in d["tips"]]
        o.append('</ul>')
    o.append('<h2>What you need</h2>\n<ul>')
    o += ['<li%s><b>%s.</b> %s</li>' % (when(g), E(g["item"]), E(g["note"])) for g in d["gear"]]
    road = ' <span data-when="road">%s</span>' % d["after_road"] if d.get("after_road") else ""
    o.append('</ul>\n<p>%s%s</p>' % (d["after"], road))
    if d.get("sources"):
        o.append('<h2 id="sources">Sources</h2>\n<ul>')
        o += ['<li><a class="link" href="%s" target="_blank" rel="noopener">%s</a>: %s</li>' % (html.escape(u), E(n), E(why)) for u, n, why in d["sources"]]
        o.append('</ul>')
    o.append(' </div>\n </div>')
    return "\n".join(o)

STYLE = """<style>
#cl fieldset{border:0;padding:0;margin:0 0 18px}#cl legend{font-weight:600;padding:0;margin-bottom:6px}
#cl fieldset label{display:inline-flex;gap:8px;align-items:center;margin:0 18px 6px 0;min-height:44px}
#cl input{width:20px;height:20px;flex:none}#cl progress{width:100%}
#cl [data-step]{border-top:1px solid var(--line);padding:12px 0}#cl [data-step] label{display:flex;gap:12px;align-items:flex-start}
#cl [data-step] a{display:inline-block;margin:4px 0 0 32px;font-size:.9em}#cl input:checked+span{text-decoration:line-through;opacity:.6}
#cl>p[data-when]{margin:0 0 18px}
#cl [hidden]{display:none}
#cl details{margin:6px 0 0 32px}#cl summary,#cl-pics{list-style:none;display:inline-flex;align-items:center;min-height:44px;border:1px solid var(--border-2);background:var(--surface);color:var(--brand-deep)}#cl summary::-webkit-details-marker{display:none}
#cl details .js-cl-h,#cl details[open] .js-cl-s{display:none}#cl details[open] .js-cl-h{display:inline}
#cl details figure{margin:10px 0 0;max-width:520px}#cl details figure>svg{display:block;width:100%;height:auto;min-width:0;font-family:inherit}#cl figcaption{font-weight:700;margin:0 0 6px}
@media(max-width:599px){#cl details[open]{margin-left:0}}
</style>"""

SCRIPT = """<script>(function(){
var root=document.getElementById('cl'),KEY='orv-checklist-%s',s={};
try{s=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
function all(q){return Array.prototype.slice.call(root.querySelectorAll(q))}
all('input').forEach(function(i){var k=i.dataset.id||i.name+':'+i.value;if(k in s)i.checked=s[k]});
// Air brakes, propane, wood stove and diesel heater are the same answers My RV and the other lists use.
var SHARED=['airbrake','propane','woodstove','dieselheat'];
function gear(){try{var c=JSON.parse(localStorage.getItem('myrv'));return{car:c,has:(c?c.has:JSON.parse(localStorage.getItem('myrv-has')))||{}}}catch(e){return{car:null,has:{}}}}
function fromGear(){var h=gear().has;SHARED.forEach(function(id){var i=root.querySelector('input[name="has-'+id+'"]');if(i&&(h[id]===0||h[id]===1))i.checked=!!h[id]})}
function toGear(i){var id=i.value,g=gear();if(i.name!=='has-'+id||SHARED.indexOf(id)<0)return;g.has[id]=i.checked?1:0;try{if(g.car){g.car.has=g.has;localStorage.setItem('myrv',JSON.stringify(g.car))}else localStorage.setItem('myrv-has',JSON.stringify(g.has))}catch(e){}}
fromGear();
function draw(){
 var on={};
 // A rule is a list of alternatives; "a+b" needs both, "!a" means not.
 function fits(el){return !el.dataset.when||el.dataset.when.split(' ').some(function(w){return w.split('+').every(function(t){return t[0]==='!'?!on[t.slice(1)]:on[t]})})}
 // In page order, RV type first: a question or box that does not fit this RV is hidden and its answer ignored.
 all('fieldset').forEach(function(f){
  var ins=Array.prototype.slice.call(f.querySelectorAll('input')),shown=fits(f),open=[];
  ins.forEach(function(i){var l=i.parentNode;l.hidden=!fits(l);if(!l.hidden)open.push(i)});
  var radio=ins[0].type==='radio';
  if(radio&&open.length&&!open.some(function(i){return i.checked}))open[0].checked=true;
  f.hidden=!shown||!open.length||(radio&&open.length<2);
  if(shown)open.forEach(function(i){if(i.checked)[i.value].concat((i.dataset.tags||'').split(' ')).forEach(function(t){on[t]=1})});
 });
 all('[data-step][data-when],li[data-when],p[data-when],span[data-when]').forEach(function(el){el.hidden=!fits(el)});
 all('section').forEach(function(x){x.hidden=!x.querySelector('[data-step]:not([hidden])')});
 var steps=all('[data-step]').filter(function(el){return !el.hidden});
 var done=steps.filter(function(el){return el.querySelector('input').checked}).length;
 document.getElementById('cl-count').textContent=done+' of '+steps.length+' done';
 var bar=document.getElementById('cl-bar');bar.max=steps.length;bar.value=done;
}
function save(){all('input').forEach(function(i){s[i.dataset.id||i.name+':'+i.value]=i.checked});try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}}
root.addEventListener('change',function(e){toGear(e.target);save();draw()});
window.addEventListener('pageshow',function(){fromGear();draw()});
var pics=document.getElementById('cl-pics');
function shut(){return all('details').some(function(d){return !d.open&&!d.closest('[hidden]')})}
if(pics){pics.addEventListener('click',function(){var open=shut();all('details').forEach(function(d){d.open=open})});
all('details').forEach(function(d){d.addEventListener('toggle',function(){pics.textContent=shut()?'Show all pictures':'Hide all pictures'})})}
document.getElementById('cl-reset').addEventListener('click',function(){all('[data-step] input').forEach(function(i){i.checked=false});save();draw()});
draw();
})();</script>"""

PAGE_SCRIPTS = ('<script src="assets/js/rvpics.js"></script>\n<script src="assets/js/rvdefaults.js"></script>\n<script src="assets/js/rvgear.js"></script>\n'
                '<script src="assets/js/checklist.js"></script>')

HUB = [("Travel days", [("leaving", "Leaving camp", "Secure, unhook, hitch and check"), ("arriving", "Arriving at camp", "Level, chock and hook up"), ("boondocking", "Boondocking", "Water, power and waste with no hookups")]),
       ("Weather and seasons", [("spring", "Spring", "Wake it up after storage"), ("summer", "Summer", "Heat, power, tires and pets"), ("winterize", "Winterize", "Drain and protect before a freeze"), ("cold-living", "Living in the cold", "Stay warm and unfrozen while you use it")]),
       ("Upkeep", [("monthly", "Monthly", "Alarms, battery, outlets"), ("quarterly", "Every three months", "Seals, locks and moving parts"), ("yearly", "Yearly", "Roof, propane, tires and bearings"), ("storage", "Storage", "Put it away and bring it back")]),
       ("Buying", [("inspection", "Used RV inspection", "Check it before you pay"), ("delivery", "New RV walkthrough", "Make the dealer show everything")]),
       ("Skoolies and converted buses", [("bus", "Converted bus", "Driving, buying, building, upkeep and campsites")]),
       ("When things go wrong", [("roadside", "Roadside", "Kit, flat tires and breakdowns"), ("emergency", "Emergency prep", "Go bag, storm, flood and wildfire")])]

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
    hub = {"id": "", "title": "RV checklists", "desc": "Tick-off RV checklists for travel days, every season, upkeep, storage, buying, converted buses, roadside trouble and emergencies, matched to your own RV."}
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
        shared = d["id"] not in ("", "bus")
        if shared:
            head += '<link rel="stylesheet" href="assets/css/rvgear.css">\n'
        page = head + (STYLE if d["id"] else "") + "\n</head>" + top + '<main id="main">\n' + (body(d) if d["id"] else hub_body()) + "\n</main>" + tail.replace("</body>", (PAGE_SCRIPTS if shared else SCRIPT % d["id"] if d["id"] else HUB_SCRIPT) + "\n</body>")
        out = ROOT / "checklists" / ((d["id"] or "index") + ".html")
        out.write_text(page, encoding="utf-8")
        print("wrote", out.relative_to(ROOT))

if __name__ == "__main__":
    main()
