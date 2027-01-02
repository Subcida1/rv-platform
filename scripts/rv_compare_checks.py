"""Cross-checks for scripts/import-rv-compare.py: how many separate websites give each figure.
ok    = 2+ agree, one of them the maker         dealers = only dealers agree (weaker)
maker = one maker page or brochure says it
one   = only one dealer or archive says it     diff  = sources disagree
A separate source is another website, or another page or brochure from the maker (catches misreads)."""
import collections, copy, json, re, sys
from pathlib import Path
from urllib.parse import urlparse

CAT = Path(sys.argv[1]).resolve()
sys.path.append(str(CAT))
from common import banned, BLOCKED  # noqa: E402
from merge import ALIAS, clean, key  # noqa: E402

# field: how far two sites may differ and still count as the same figure
TOL = {"length_in": 2, "height_in": 2, "width_in": 1, "interior_height_in": 1, "dry_weight_lb": 10,
       "gvwr_lb": 10, "cargo_lb": 10, "hitch_weight_lb": 10, "tow_rating_lb": 10, "gcwr_lb": 10,
       "fresh_gal": 1, "gray_gal": 1, "black_gal": 1, "fuel_gal": 1, "propane_lb": 1, "sleeps": 0,
       "slides": 0, "bunks": 0, "solar_w": 0, "inverter_w": 0}


def site(url):
    return ".".join((urlparse(str(url)).hostname or "").split(".")[-2:])


def claims():
    """(brand, year, line, plan) -> field -> {source: (value, is_maker)}"""
    out = collections.defaultdict(lambda: collections.defaultdict(dict))
    for f in sorted((CAT / "data").glob("*.json")):
        for r in json.loads(f.read_text()):
            brand = ALIAS.get(key(r["brand"]), r["brand"])
            maker = r.get("source_kind", "maker") == "maker"
            for fp in r["floorplans"]:
                url = fp.get("source") or r["source"]
                if banned(url, BLOCKED) or not site(url):
                    continue
                fp = clean(copy.copy(fp), f.stem, r["type"])
                k = (key(brand), r["year"], key(r["line"]), key(fp["floorplan"]))
                for field in TOL:
                    v = fp.get(field)
                    if isinstance(v, (int, float)):
                        out[k][field].setdefault(str(url) if maker else site(url), (v, maker))
    # disputes the catalog settled against a maker document: one maker figure, no longer "diff".
    # Same skip as merge.py: inferred ones wait for a second look.
    for x in json.loads((CAT / "settled.json").read_text()):
        if re.search(r"other way round|upper deck|box length", x["cause"]):
            continue
        k = (key(ALIAS.get(key(x["brand"]), x["brand"])), x["year"], key(x["line"]), key(x["floorplan"]))
        if k in out and x["field"] in out[k]:
            out[k][x["field"]] = {x["proof_url"]: (x["value"], True)}
    return out


def judge(field, by_site):
    values = [v for v, _ in by_site.values()]
    if max(values) - min(values) > TOL[field]:
        return "diff"
    if len(values) > 1:  # dealers likely copy one maker feed, so dealers alone count for less
        return "ok" if any(m for _, m in by_site.values()) else "dealers"
    return "maker" if next(iter(by_site.values()))[1] else "one"


# "Can tow" is the maker's maximum towing figure, never a hitch rating: a Roadtrek with a
# 3,500 lb hitch tows at most 1,675. So a figure shows only if its source document is listed
# here. A number replaces what the catalog holds; True keeps it. Anything unlisted is blank.
RT='RT_Premium_Brochure_Final_Web-Condensed-1.pdf'
TOW={RT:{'pivot':1662,'pivot slumber':1742,'zion':1675,'zion slumber':1706,'zion srt':1663},
     'RT-PLAY_SERIES_2025_Brochure_digital-compressed.pdf':dict.fromkeys(('play','play slumber','play srt'),2150),
     # Tiffin "Maximum Trailer Weight"
     'MY27-Allegro-Bay-Specifications-8.25.pdf':True,'MY26-Breeze-Specifications.pdf':True,
     'MY27-Allegro-RED-Specifications-8.13.pdf':True,'MY27-Phaeton-Specifications-11.19.pdf':True,
     'MY27-Phaeton-RTH-Specifications-11.19.pdf':True,'MY27-Zephyr-Specifications-12.9.pdf':True,
     'MY26-Byway-Specifications_1.14.26.pdf':3200,  # its hitch rating is 5,000
     # Renegade "towing capacity"
     **dict.fromkeys(('5-Explorer_SalesSheets_MY27.pdf','Explorer_TS_SalesSheets_MY27-New.pdf','2027-renegade-valencia.pdf',
                      'Veracruz_SalesSheets_MY27.pdf','2027-renegade-verona.pdf','4-VeronaLE_SalesSheets_MY27.pdf',
                      '2027-renegade-xl.pdf'),True)}

# Catalog misreadings, checked against the maker's brochure: document -> plan -> column -> figure.
ROW=('floorplan','source','type','length_in','dry_weight_lb','gvwr_lb','cargo_lb','hitch_weight_lb','fresh_gal','gray_gal','black_gal','sleeps')
FIXES={**dict.fromkeys(('1477430928_brc_pdf.pdf','1477430912_brc_pdf.pdf'),  # Tioga Ranger and Montara 2015
                       {'23b':{'length_in':292.5,'gray_gal':36},
                        '25k':{'length_in':314.5,'fresh_gal':50,'gray_gal':37,'black_gal':36},
                        '29a':{'length_in':369.5}}),
       '2017-Venture-RV-SportTrek-Travel-Trailers-Toy-Haulers-Brochure.pdf':{'st327vik':{'gvwr_lb':9600}},
       '2015-american-heritage.pdf':dict.fromkeys(('45a','45n','45t'),{'type':'class-a'})}

def maker_figures(row):
    """Fix one floor plan row in place."""
    x=row[-1]
    doc,plan=row[1].rsplit('/',1)[-1],str(row[0]).lower()
    for k,v in FIXES.get(doc,{}).get(plan,{}).items():
        row[ROW.index(k)]=v;x.get('v',{}).pop(k,None)
    tow=TOW.get(doc)
    if isinstance(tow,dict): tow=tow.get(plan)
    if tow is not True:
        x.get('v',{}).pop('tow_rating_lb',None)
        if tow: x['tow_rating_lb']=tow
        else: x.pop('tow_rating_lb',None)
    if doc==RT and plan=='zion srt': x['awning_ft']=12  # catalog had 13
    return row
