/* What an RV can have, shared by /my-rv and the checklist pages: the types, the equipment, the
 * yes / no / not said yet rules and the fill-out dialog. Nothing here leaves the device.
 * An answer is 1 yes, 0 no, or absent for not said yet. Only a definite no hides a step. */
(function () {
  'use strict';

  /* id: [label, checklist type code, drawing] */
  var TYPES = {
    'travel-trailer': ['Travel trailer', 'tt', 'travel-trailer'],
    'fifth-wheel': ['Fifth wheel', 'fw', 'fifth-wheel'],
    'toy-hauler-bumper': ['Toy hauler, bumper pull', 'th', 'toy-hauler'],
    'toy-hauler-fifth': ['Toy hauler, fifth wheel', 'th', 'fifth-wheel'],
    'toy-hauler-motor': ['Toy hauler motorhome', 'th', 'toy-hauler'],
    'pop-up': ['Pop-up trailer', 'popup', 'pop-up'],
    'truck-camper': ['Truck camper', 'tc', 'truck-camper'],
    'class-a': ['Class A motorhome', 'a', 'class-a'],
    'class-c': ['Class C motorhome', 'c', 'class-c'],
    'super-c': ['Super C motorhome', 'c', 'class-c'],
    'class-b': ['Camper van (Class B)', 'b', 'camper-van'],
    'class-b-plus': ['Class B+ motorhome', 'c', 'class-c'],
    'bus': ['Converted bus', 'bus', 'bus'],
    'park-model': ['Park model', 'pm', 'destination'],
    'destination': ['Destination trailer', 'tt', 'destination'],
    'overland': ['Overland trailer', 'tt', 'travel-trailer']
  };
  var TAGS = { tt: 'bumper towable wheels road', fw: 'fifth towable wheels road', th: 'wheels road',
    popup: 'bumper towable wheels road', tc: 'road', b: 'motorhome wheels road', c: 'motorhome bigmotor wheels road',
    a: 'motorhome bigmotor wheels road', bus: 'motorhome bigmotor wheels road', pm: '' };
  var HITCH = { 'toy-hauler-bumper': 'bumper towable', 'toy-hauler-fifth': 'fifth towable', 'toy-hauler-motor': 'motorhome bigmotor' };
  var WORDS = 'tt fw th popup tc b c a bus pm bumper fifth towable motorhome bigmotor wheels road'.split(' ');
  /* the tiles in the dialog. A toy hauler then asks which kind. */
  var TILES = [['travel-trailer', 'Travel trailer', 'Hybrid or teardrop too'], ['fifth-wheel', 'Fifth wheel'],
    ['toy-hauler', 'Toy hauler'], ['pop-up', 'Pop-up', 'A-frame or folding too'], ['truck-camper', 'Truck camper'],
    ['class-b', 'Camper van', 'Class B'], ['class-c', 'Class C', 'B+ or Super C too'], ['class-a', 'Class A'],
    ['bus', 'Converted bus', 'Skoolie, shuttle or coach'], ['park-model', 'Park model']];
  var KITS = [['toy-hauler-bumper', 'Bumper pull'], ['toy-hauler-fifth', 'Fifth wheel'], ['toy-hauler-motor', 'Motorhome with a garage']];

  /* k: one = pick one, many = tap all you have, yn = yes or no. o: [id, label, which RVs can have it] */
  var STEPS = [
    { id: 'type', name: 'RV type', h: 'What kind of RV is it?', p: 'This one answer does the most. It sorts trailers from motorhomes on your checklists.' },
    { id: 'model', name: 'Make and model', h: 'Which one is it?', p: 'Optional. It names your RV here and brings up its recalls, specs and manual on My RV.' },
    { id: 'water', name: 'Water', h: 'Water and toilet', p: 'Skip anything you are not sure about. You can add it later.', qs: [
      { id: 'toilet', q: 'Toilet', k: 'one', o: [['standard', 'Standard'], ['macerator', 'Macerator'], ['cassette', 'Cassette or portable'], ['composting', 'Composting'], ['notoilet', 'None', 'tt popup tc b bus']] },
      { id: 'heater', q: 'Water heater', k: 'one', o: [['tankheater', 'Tank'], ['tankless', 'Tankless'], ['truma', 'Truma Combi', 'tt popup tc b c th a bus'], ['alde', 'Alde', 'tt tc b c fw'], ['aquahot', 'Aqua-Hot', 'fw b c a bus'], ['noheater', 'None', 'tt popup tc b bus']] },
      { id: 'plumb', q: 'Also on the water lines', k: 'many', o: [['ice', 'Ice maker or water dispenser', 'tt fw th c a pm bus'], ['washer', 'Washer or dryer', 'tt fw th c a pm bus'], ['dishwasher', 'Dishwasher'], ['outkitchen', 'Outside kitchen'], ['flush', 'Black tank flush', 'tt fw th tc b c a bus'], ['tankpads', 'Tank heating pads', 'tt fw th tc b c a bus'], ['macpump', 'Macerator pump']] }] },
    { id: 'gas', name: 'Propane and appliances', h: 'Propane and appliances', p: 'Propane turns whole safety sections on or off, so it gets its own question.', qs: [
      { id: 'propane', q: 'Does it have propane?', k: 'yn', o: [['propane', 'Yes']] },
      { id: 'fridge', q: 'Fridge', k: 'one', when: '!pm', o: [['absorption', 'Propane or two-way'], ['compressor', '12V compressor'], ['resfridge', 'Residential', 'tt fw th c a bus']] },
      { id: 'heat', q: 'Cooling and extra heat', k: 'many', o: [['ac', 'Air conditioner'], ['unvented', 'Portable propane heater'], ['dieselheat', 'Diesel air heater', 'bus'], ['woodstove', 'Wood stove', 'bus']] }] },
    { id: 'power', name: 'Power', h: 'Battery and power', p: 'Lithium and lead-acid batteries need different care, so the lists treat them apart.', qs: [
      { id: 'battery', q: 'House battery', k: 'one', when: '!pm', o: [['leadacid', 'Flooded lead-acid'], ['agm', 'AGM or gel'], ['lithium', 'Lithium']] },
      { id: 'source', q: 'Power gear', k: 'many', o: [['generator', 'Generator'], ['solar', 'Solar', '!pm'], ['inverter', 'Inverter', '!pm']] }] },
    { id: 'body', name: 'Outside and travel', h: 'Outside and travel', p: 'The moving parts, and what comes along.', qs: [
      { id: 'outside', q: 'On the outside', k: 'many', o: [['slides', 'Slide-outs', 'tt fw th popup tc c a pm bus'], ['toppers', 'Slide toppers', 'tt fw th popup tc c a pm bus'], ['awning', 'Awning'], ['autolevel', 'Powered leveling jacks', 'tt fw th b c a bus'], ['steps', 'Power or folding steps', '!pm'], ['poproof', 'Pop-up roof', 'tc b'], ['tentends', 'Fold-out tent ends', 'tt'], ['dropbed', 'Drop-down or lift bed', 'tt fw th tc b c a'], ['fishhouse', 'Fish house or drop-down frame', 'tt fw th+towable'], ['fuel', 'Toy hauler fuel station', 'th']] },
      { id: 'along', q: 'On the road', k: 'many', o: [['pets', 'Pets on board'], ['towcar', 'A car you tow behind', 'motorhome tc'], ['airbrake', 'Air brakes', 'bigmotor']] }] }];

  var SAYS = { standard: 'a standard toilet', macerator: 'a macerator toilet', cassette: 'a cassette toilet', composting: 'a composting toilet',
    notoilet: 'no toilet', tankheater: 'a tank water heater', tankless: 'a tankless water heater', truma: 'a Truma Combi heater',
    alde: 'Alde heating', aquahot: 'Aqua-Hot heating', noheater: 'no water heater', ice: 'an ice maker', washer: 'a washer or dryer',
    dishwasher: 'a dishwasher', outkitchen: 'an outside kitchen', flush: 'a black tank flush', tankpads: 'tank heating pads',
    macpump: 'a macerator pump', propane: 'propane', absorption: 'a propane or two-way fridge', compressor: 'a compressor fridge',
    resfridge: 'a residential fridge', ac: 'an air conditioner', unvented: 'a portable propane heater', dieselheat: 'a diesel air heater',
    woodstove: 'a wood stove', leadacid: 'a flooded lead-acid battery', agm: 'an AGM or gel battery', lithium: 'a lithium battery',
    generator: 'a generator', solar: 'solar', inverter: 'an inverter', slides: 'slide-outs', toppers: 'slide toppers', awning: 'an awning',
    autolevel: 'powered leveling jacks', steps: 'power or folding steps', poproof: 'a pop-up roof', tentends: 'tent ends',
    dropbed: 'a drop-down bed', fishhouse: 'a drop-down frame', fuel: 'a fuel station', pets: 'pets on board',
    towcar: 'a car you tow behind', airbrake: 'air brakes' };
  var KINDS = { tt: 'travel trailers', fw: 'fifth wheels', th: 'toy haulers', popup: 'pop-ups', tc: 'truck campers',
    b: 'camper vans', c: 'Class C', a: 'Class A', bus: 'converted buses', pm: 'park models', bumper: 'bumper-pull trailers',
    fifth: 'fifth wheels', towable: 'trailers', motorhome: 'motorhomes', bigmotor: 'larger motorhomes', road: 'RVs that travel',
    wheels: 'RVs with their own wheels' };

  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function eachQ(fn) { STEPS.forEach(function (s) { (s.qs || []).forEach(function (q) { fn(q, s); }); }); }
  var IDS = {};
  eachQ(function (q) { q.o.forEach(function (o) { IDS[o[0]] = q; }); });

  /* ---------------- the rules ---------------- */

  /* "a+b" needs both, "!x" means not x, a list or a spaced string of alternatives means any.
     Returns 1, 0 or undefined when the answer is not known. */
  function term(on, t) {
    var not = t.charAt(0) === '!', v = on[not ? t.slice(1) : t];
    return v === undefined ? undefined : (not ? (v ? 0 : 1) : (v ? 1 : 0));
  }
  function alt(on, a) {
    var out = 1, parts = a.split('+');
    for (var i = 0; i < parts.length; i++) {
      var v = term(on, parts[i]);
      if (v === 0) return 0;
      if (v === undefined) out = undefined;
    }
    return out;
  }
  function list(rule) { return !rule ? [] : typeof rule === 'string' ? rule.split(' ') : rule; }
  function fit(on, rule) {
    var alts = list(rule), out = 0;
    if (!alts.length) return 1;
    for (var i = 0; i < alts.length; i++) {
      var v = alt(on, alts[i]);
      if (v === 1) return 1;
      if (v === undefined) out = undefined;
    }
    return out;
  }

  function typeWords(ty) {
    var on = {};
    if (!own(TYPES, ty)) return on;
    var code = TYPES[ty][1];
    WORDS.forEach(function (w) { on[w] = 0; });
    (code + ' ' + TAGS[code] + ' ' + (HITCH[ty] || '')).split(' ').forEach(function (w) { if (w) on[w] = 1; });
    return on;
  }
  /* T, 2026-12-30: equipment is off unless the RV has it. ON is what almost every RV leaves the factory
     with. ASK is off too, but too common to guess, so the checklists ask once. A model that differs
     from the usual is listed in rvdefaults.js. */
  var ON = 'standard tankheater propane absorption ac awning steps leadacid'.split(' ');
  var ASK = 'slides toppers composting solar lithium generator airbrake towcar'.split(' ');
  /* asked once we know it is a motorhome; with no RV saved their steps stay, marked "If you have" */
  var MOTOR_ONLY = ['airbrake', 'towcar'];
  /* carbon monoxide: this one stays on the lists until the reader says No */
  var SHOW = ['unvented'];
  function goneFor(types, id) {
    var q = IDS[id], o = q.o.filter(function (x) { return x[0] === id; })[0];
    return fit(types, q.when) === 0 || fit(types, o[2]) === 0;
  }
  function modelHas(rv) {
    var out = {}, all = (typeof window !== 'undefined' && window.RVDefaults) || [];
    all.forEach(function (d) {
      if (rv && d.mk === rv.mk && d.md === rv.md && +rv.yr >= d.from && +rv.yr <= d.to) Object.assign(out, d.has);
    });
    return out;
  }
  /* every equipment id as this RV starts out, before anything the reader said */
  function defaults(rv) {
    var types = typeWords(rv && rv.ty), model = modelHas(rv), out = {};
    eachQ(function (q) {
      /* a model that names one of a pick-one question takes the usual choice's place */
      var named = q.k === 'one' && q.o.some(function (o) { return model[o[0]] === 1; });
      q.o.forEach(function (o) {
        var id = o[0];
        if (goneFor(types, id)) out[id] = 0;
        else if (model[id] !== undefined) out[id] = model[id];
        else if (SHOW.indexOf(id) >= 0 || (!types.tt && types.tt !== 0 && MOTOR_ONLY.indexOf(id) >= 0)) return;
        else out[id] = !named && ON.indexOf(id) >= 0 ? 1 : 0;
      });
    });
    return out;
  }
  /* answers given before the RV was saved go under what was said since */
  function under(said, early) {
    var out = Object.assign({}, said);
    Object.keys(early || {}).forEach(function (id) {
      var q = IDS[id];
      if (!q || out[id] !== undefined) return;
      if (q.k === 'one' && early[id] === 1 && q.o.some(function (o) { return out[o[0]] === 1; })) return;
      out[id] = early[id];
    });
    return noSlides(out);
  }
  /* what the RV is taken to have: what was said, and the usual for the rest */
  function assumed(rv) {
    var said = (rv && rv.has) || {}, out = defaults(rv);
    eachQ(function (q) {
      if (q.k === 'one' && q.o.some(function (o) { return said[o[0]] === 1; })) q.o.forEach(function (o) { out[o[0]] = 0; });
    });
    if (said.propane === 0) out.absorption = 0;
    if (said.resfridge === 1) out.inverter = 1;
    Object.assign(out, said);
    if (out.slides === 0) out.toppers = 0;
    return out;
  }
  /* the equipment still worth asking about, out of the ids a page uses */
  function asks(rv, used) {
    var said = (rv && rv.has) || {}, types = typeWords(rv && rv.ty), now = assumed(rv);
    return ASK.filter(function (id) {
      if (said[id] !== undefined || now[id] === 1 || goneFor(types, id)) return false;
      if (id === 'toppers' && now.slides !== 1) return false;
      if (MOTOR_ONLY.indexOf(id) >= 0 && types.motorhome !== 1) return false;
      /* toppers come up wherever slides do */
      return used.indexOf(id) >= 0 || (id === 'toppers' && used.indexOf('slides') >= 0);
    });
  }

  /* every type word and equipment id, for one RV. rv may be null. open: leave what was not said unknown,
     for the lists about an RV the reader does not own. */
  function tokens(rv, open) {
    var on = typeWords(rv && rv.ty), types = Object.assign({}, on), has = open ? (rv && rv.has) || {} : assumed(rv);
    eachQ(function (q) {
      q.o.forEach(function (o) {
        var gone = fit(types, q.when) === 0 || fit(types, o[2]) === 0;
        /* a yes beats the type: an unusual RV is still this person's RV */
        on[o[0]] = gone && has[o[0]] !== 1 ? 0 : has[o[0]];
      });
    });
    /* "no propane" beside a propane appliance cannot both be right: keep the propane steps */
    if (on.propane === 0 && (on.absorption === 1 || on.unvented === 1)) on.propane = undefined;
    return on;
  }

  function cleanHas(has) {
    var out = {};
    if (!has || typeof has !== 'object') return out;
    eachQ(function (q) {
      var yes = q.o.filter(function (o) { return has[o[0]] === 1; });
      if (q.k === 'one' && yes.length > 1) return;
      q.o.forEach(function (o) { if (has[o[0]] === 0 || has[o[0]] === 1) out[o[0]] = has[o[0]]; });
    });
    return noSlides(out);
  }
  /* one answer from a Yes or No button. A pick-one question has only one yes. */
  function answer(has, id, yes) {
    var out = Object.assign({}, has), q = IDS[id];
    if (yes && q.k === 'one') q.o.forEach(function (o) { out[o[0]] = 0; });
    out[id] = yes ? 1 : 0;
    /* toppers sit on slide-outs, so having them says both */
    if (yes && id === 'toppers') out.slides = 1;
    return noSlides(out);
  }
  /* no slide-outs means no slide toppers: the tick comes off with it */
  function noSlides(out) {
    if (out.slides === 0 && out.toppers === 1) delete out.toppers;
    return out;
  }

  /* ---------------- saying why, in words ---------------- */

  function orList(a) {
    a = a.filter(function (x, i) { return a.indexOf(x) === i; });
    return a.length < 2 ? a[0] || '' : a.slice(0, -1).join(', ') + ' or ' + a[a.length - 1];
  }
  /* the alternatives of a rule that came out `want`, split into type words and equipment */
  function parts(on, rule, want) {
    return list(rule).filter(function (a) { return alt(on, a) === want; }).map(function (a) {
      var ty = [], eq = [];
      a.split('+').forEach(function (t) {
        if (term(on, t) !== want) return;
        if (t.charAt(0) === '!') { if (t === '!noheater') eq.push('!noheater'); return; }
        if (WORDS.indexOf(t) >= 0) { if ((t !== 'road' && t !== 'wheels') || want === 0) ty.push(t); }
        else if (own(IDS, t)) eq.push(t);
      });
      if (ty.indexOf('th') >= 0 && ty.length > 1) ty = ['th'];
      return { ty: ty, eq: eq };
    });
  }
  function says(t) { return t === '!noheater' ? 'a water heater' : SAYS[t] || ''; }
  /* for a step that is shown without knowing whether it applies: { text, id }. id is set when
     one Yes or No would settle it. */
  function maybe(on, rule) {
    var found = parts(on, rule, undefined), by = {};
    if (!found.length || found.some(function (g) { return !g.ty.length && !g.eq.length; })) return null;
    found.forEach(function (g) {
      var k = g.eq.map(says).join(' and ');
      (by[k] = by[k] || []).push(KINDS[g.ty[0]] || '');
    });
    var keys = Object.keys(by), plain = keys.filter(function (k) { return k && !by[k][0]; });
    var text = plain.length ? 'If you have ' + orList(plain) : 'For ' + keys.filter(function (k) { return by[k][0]; })
      .map(function (k) { return orList(by[k]) + (k ? ' with ' + k : ''); }).join(', or ');
    /* "do you have no toilet" cannot be answered yes or no */
    var one = found.length === 1 && !found[0].ty.length && found[0].eq.length === 1 && found[0].eq[0] !== 'notoilet' ? found[0].eq[0] : '';
    return text === 'For ' ? null : { text: text, id: one };
  }
  /* for a hidden step: why it is hidden, and the one thing that would bring it back */
  function why(on, rule, has) {
    var found = parts(on, rule, 0), eq = [], ty = [];
    found.forEach(function (g) {
      if (!g.ty.length) eq = eq.concat(g.eq); else ty.push(KINDS[g.ty[0]]);
    });
    eq = eq.filter(function (t, i) { return t !== '!noheater' && eq.indexOf(t) === i; });
    /* hidden by the type or by the usual setup, not by anything the reader answered */
    if (eq.length && !eq.every(function (t) { return has && has[t] === 0; })) {
      var gone = eq.every(function (t) { return IDS[t] && goneFor(on, t); });
      return { text: gone ? 'Not usual on your RV type' : 'Not in your equipment', id: eq.length === 1 ? eq[0] : '' };
    }
    var named = eq.filter(function (t) { return t !== 'notoilet'; });
    if (eq.length && !named.length) return { text: 'You said it has a toilet', id: '' };
    if (eq.length) return { text: 'You said no ' + orList(named.map(function (t) { return says(t).replace(/^(an?|no) /, ''); })), id: eq.length === 1 ? eq[0] : '' };
    return { text: ty.length ? 'For ' + orList(ty) : 'Does not fit your RV', id: '' };
  }

  /* ---------------- keeping it ---------------- */

  /* All of these keys or none. A key that held something is never removed, because a browser that
     refuses every write would not let it back. Keys that are new go first, then the old values go
     back in rounds: each that gets shorter makes room for the ones that get longer. */
  function commit(values, box) {
    var was = {}, k;
    try { for (k in values) was[k] = box.getItem(k); } catch (e) { return false; }
    try {
      for (k in values) box.setItem(k, JSON.stringify(values[k]));
      return true;
    } catch (e) {
      for (k in was) if (was[k] === null) box.removeItem(k);
      Object.keys(was).forEach(function () {
        for (k in was) {
          if (was[k] === null || box.getItem(k) === was[k]) continue;
          try { box.setItem(k, was[k]); } catch (e2) { /* no room yet: the next round tries again */ }
        }
      });
      return false;
    }
  }

  /* is `next` a different RV from `old`, so that Done jobs and equipment should not carry over?
     Adding a make and model to an RV saved by type alone is the same RV. */
  function changed(old, next) {
    if (!old) return false;
    if (old.ty && next.ty && TYPES[old.ty] && TYPES[next.ty] && TYPES[old.ty][1] !== TYPES[next.ty][1]) return true;
    return !!old.md && (old.mk !== next.mk || old.md !== next.md);
  }

  var api = { TYPES: TYPES, TILES: TILES, KITS: KITS, STEPS: STEPS, SAYS: SAYS, WORDS: WORDS, IDS: IDS, fit: fit,
    typeWords: typeWords, tokens: tokens, defaults: defaults, assumed: assumed, under: under, asks: asks, ON: ON, ASK: ASK, cleanHas: cleanHas, answer: answer, maybe: maybe, why: why, commit: commit,
    changed: changed };

  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  window.RVGear = api;

  /* ---------------- the fill-out dialog ---------------- */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function pic(drawing) { return '<span class="rv-pic" aria-hidden="true">' + (window.RVPics ? window.RVPics(drawing) : '') + '</span>'; }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }).sort(); }

  var waiting = null;
  /* the make and model list is large, so a checklist fetches it only when the dialog needs it */
  function models() {
    if (window.RVData) return Promise.resolve(window.RVData.models);
    return waiting || (waiting = new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = window.RV_DATA_SRC || 'assets/js/myrvdata.js?v=02f1c779';
      s.onload = function () { ok(window.RVData.models); };
      s.onerror = function () { waiting = null; s.remove(); no(); };
      document.head.appendChild(s);
    }));
  }

  /* o.rv what to start from (may be null), o.step where to open, o.done label of the last button,
     o.count(rv) a line for the footer, o.save(rv) called once when the dialog closes with a type. */
  api.openFlow = function (o) {
    var old = o.rv || null, rv = JSON.parse(JSON.stringify(old || {})), list = null, failed = false;
    var kit = /^toy-hauler/.test(rv.ty || ''), step = rv.ty ? o.step || 'type' : 'type', unsure = {};
    rv.has = rv.has || {};
    var dlg = document.createElement('dialog');
    dlg.className = 'rvf';
    dlg.setAttribute('aria-labelledby', 'rvf-h');
    dlg.innerHTML = '<div class="rvf-head"><p id="rvf-name"></p><button type="button" class="btn btn-ghost btn-sm" data-shut>Save and close</button><div class="rvf-segs"></div></div>' +
      '<div class="rvf-body"></div><div class="rvf-foot"></div>';
    document.body.appendChild(dlg);
    var body = dlg.querySelector('.rvf-body');

    function types() { return typeWords(rv.ty); }
    function opts(q) { var on = types(); return q.o.filter(function (x) { return fit(on, x[2]) !== 0 || rv.has[x[0]] === 1; }); }
    function shown(q) { return opts(q).length > 0 && (fit(types(), q.when) !== 0 || q.o.some(function (x) { return rv.has[x[0]] === 1; })); }
    function steps() { return STEPS.filter(function (s) { return !s.qs || s.qs.some(shown); }); }
    function answered(q) {
      var a = opts(q);
      return a.some(function (x) { return rv.has[x[0]] === 1; }) || a.every(function (x) { return rv.has[x[0]] === 0; });
    }
    function filled(s) {
      if (s.id === 'type') return !!rv.ty;
      if (s.id === 'model') return !!(rv.mk && rv.md && rv.yr);
      return s.qs.filter(shown).every(answered);
    }
    /* partly filled make and model: say so and stay */
    function half() { return !!(rv.mk || rv.md || rv.yr) && !(rv.mk && rv.md && rv.yr); }
    var last = rv.ty, kept = {}, touched = false;
    function setType(ty) {
      var was = last && TYPES[last][1], now = TYPES[ty][1];
      if (was && was !== now) {
        kept[was] = { ty: last, has: rv.has, mk: rv.mk, md: rv.md, yr: rv.yr };
        var back = kept[now] || { has: {} };
        rv.has = back.has;
        ['mk', 'md', 'yr'].forEach(function (k) { if (back[k]) rv[k] = back[k]; else delete rv[k]; });
        unsure = {};
        /* a tile names the first type of its kind: go back to the exact one */
        if (back.ty && now !== 'th') ty = back.ty;
      }
      rv.ty = last = ty;
    }
    function chip(type, name, val, label, on, quiet) {
      return '<label class="chip' + (quiet ? ' quiet' : '') + '"><input type="' + type + '" name="' + name + '" value="' + val + '"' +
        (on ? ' checked' : '') + '><span>' + esc(label) + '</span></label>';
    }
    function select(id, label, vals, cur, first) {
      return '<div class="field"><label for="rvf-' + id + '">' + label + '</label><select id="rvf-' + id + '" data-car="' + id + '"' +
        (vals.length ? '' : ' disabled') + '><option value="">' + esc(first) + '</option>' + vals.map(function (v) {
          return '<option' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(v) + '</option>';
        }).join('') + '</select></div>';
    }
    /* the model list for this type, always with the unsorted models and the one already picked */
    function fits() {
      var want = rv.ty === 'toy-hauler-motor' ? ['toy-hauler', 'class-a', 'class-c', 'super-c'] : /^toy-hauler/.test(rv.ty) ? ['toy-hauler'] : null;
      var code = TYPES[rv.ty][1];
      return list.filter(function (m) {
        if (!m[2].length || (m[0] === rv.mk && m[1] === rv.md)) return true;
        return m[2].some(function (seg) {
          return want ? want.indexOf(seg) >= 0 : (TYPES[seg] && TYPES[seg][1] === code) || seg === rv.ty;
        });
      });
    }
    function modelHtml() {
      var code = TYPES[rv.ty][1];
      if (code === 'popup' || code === 'bus' || code === 'pm') return '<div class="panel"><p>We do not have makes and models for these yet. Your equipment still sorts your checklists, so carry on.</p></div>';
      if (failed) return '<div class="panel"><p>The list of makes and models did not load. You can add yours later on My RV.</p></div>';
      if (!list) return '<p>Loading makes and models.</p>';
      var ms = fits(), years = [];
      for (var y = new Date().getFullYear() + 1; y >= 1973; y--) years.push(y);
      return select('mk', 'Make', uniq(ms.map(function (m) { return m[0]; })), rv.mk, 'Choose a make') +
        select('md', 'Model', rv.mk ? uniq(ms.filter(function (m) { return m[0] === rv.mk; }).map(function (m) { return m[1]; })) : [], rv.md, rv.mk ? 'Choose a model' : 'Choose a make first') +
        select('yr', 'Year', rv.md ? years : [], rv.yr, rv.md ? 'Choose a year' : 'Choose a model first');
    }
    function questions(s) {
      return s.qs.filter(shown).map(function (q) {
        var a = opts(q), none = answered(q) && !a.some(function (x) { return rv.has[x[0]] === 1; });
        var h = '<fieldset class="q"><legend>' + esc(q.q) + '</legend>' + (q.k === 'many' ? '<p class="hint">Tap all you have. The rest count as no.</p>' : '') + '<div class="chips">';
        var usual = defaults(rv), text = function (x) { return x[1] + (q.k !== 'yn' && usual[x[0]] === 1 ? ' (default)' : ''); };
        if (q.k === 'many') h += a.map(function (x) { return chip('checkbox', q.id, x[0], text(x), rv.has[x[0]] === 1 || (rv.has[x[0]] === undefined && usual[x[0]] === 1)); }).join('') + chip('checkbox', q.id, '-none', 'None of these', none, true);
        else {
          h += a.map(function (x) { return chip('radio', q.id, x[0], text(x), rv.has[x[0]] === 1); }).join('');
          if (q.k === 'yn') h += chip('radio', q.id, '-no', 'No', rv.has[a[0][0]] === 0);
          h += chip('radio', q.id, '-un', 'Not sure', unsure[q.id] && !answered(q), true);
        }
        return h + '</div></fieldset>';
      }).join('');
    }
    function foot() {
      var all = steps(), i = all.map(function (s) { return s.id; }).indexOf(step), s = all[i], last = i === all.length - 1;
      var blank = s.id === 'model' ? !rv.mk : s.qs ? !s.qs.some(function (q) { return shown(q) && (answered(q) || unsure[q.id]); }) : !rv.ty;
      dlg.querySelector('.rvf-foot').innerHTML = '<p role="status">' + (o.count && rv.ty ? o.count(rv) : '') + '</p><p class="rvf-err" role="alert"></p><div>' +
        (i ? '<button type="button" class="btn btn-ghost" data-go="' + all[i - 1].id + '">Back</button>' : '') +
        '<button type="button" class="btn ' + (blank && !last && s.id !== 'type' ? 'btn-secondary' : 'btn-primary') + '" ' +
        (last ? 'data-shut>' + esc(o.done) : 'data-go="' + all[i + 1].id + '">' + (blank && s.id !== 'type' ? 'Skip for now' : 'Next')) + '</button></div>';
      dlg.querySelector('#rvf-name').textContent = s.name + ', ' + (i + 1) + ' of ' + all.length;
      dlg.querySelector('.rvf-segs').innerHTML = all.map(function (x, n) {
        return '<button type="button" data-go="' + x.id + '"' + (filled(x) ? ' class="did"' : '') + (n === i ? ' aria-current="step"' : '') +
          ' aria-label="' + esc(x.name) + (filled(x) ? ', filled in' : '') + '"></button>';
      }).join('');
    }
    function draw(focus) {
      var s = STEPS.filter(function (x) { return x.id === step; })[0];
      var h = '<h2 tabindex="-1" id="rvf-h">' + esc(s.h) + '</h2><p>' + esc(s.p) + '</p>';
      if (s.id === 'type') {
        h += '<fieldset class="q"><legend class="sr-only">RV type</legend><div class="tiles">' + TILES.map(function (t) {
          var on = t[0] === 'toy-hauler' ? kit : !kit && rv.ty && TYPES[rv.ty][1] === TYPES[t[0]][1];
          return '<label class="tile"><input type="radio" name="tile" value="' + t[0] + '"' + (on ? ' checked' : '') + '>' +
            pic(TYPES[t[0] === 'toy-hauler' ? 'toy-hauler-bumper' : t[0]][2]) + '<span>' + esc(t[1]) + (t[2] ? '<small>' + esc(t[2]) + '</small>' : '') + '</span></label>';
        }).join('') + '</div></fieldset>';
        if (kit) h += '<fieldset class="q" id="rvf-kit"><legend>What kind of toy hauler?</legend><div class="chips">' + KITS.map(function (k) {
          return chip('radio', 'kit', k[0], k[1], rv.ty === k[0]);
        }).join('') + '</div></fieldset>';
      } else if (s.id === 'model') h += modelHtml();
      else h += questions(s);
      var top = body.scrollTop;
      body.innerHTML = h;
      foot();
      body.scrollTop = focus ? 0 : top;
      if (focus) dlg.querySelector('#rvf-h').focus({ preventScroll: true });
    }
    function complain(text) { dlg.querySelector('.rvf-err').textContent = text; }
    function go(to) {
      if (to !== 'type' && !rv.ty) return complain(kit ? 'Choose which kind of toy hauler.' : 'Choose your RV type first.');
      if (step === 'model' && half() && steps().map(function (s) { return s.id; }).indexOf(to) > 1) return complain('Pick the model and year too, or clear the make.');
      step = to;
      draw(true);
      if (step === 'model' && !list && !failed) models().then(function (m) { list = m; }, function () { failed = true; }).then(function () { if (dlg.isConnected && step === 'model') draw(); });
    }
    function shut(finished) {
      dlg.close();
      dlg.remove();
      /* a guess from old ticks is saved only once the reader has touched or finished it */
      if (o.guessed && !touched && !finished) return;
      if (!rv.ty && last) rv.ty = last;
      if (half()) { delete rv.mk; delete rv.md; delete rv.yr; if (old && old.yr && old.ty === rv.ty) { rv.mk = old.mk; rv.md = old.md; rv.yr = old.yr; } }
      rv.has = cleanHas(rv.has);
      if (!Object.keys(rv.has).length) delete rv.has;
      if (rv.ty) o.save(rv);
    }

    dlg.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-shut')) shut(true);
      else if (b.dataset.go) go(b.dataset.go);
    });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); shut(false); });
    dlg.addEventListener('change', function (e) {
      var i = e.target, v = i.value, car = i.getAttribute('data-car');
      complain('');
      touched = true;
      if (car) {
        rv[car] = v;
        if (car === 'mk') rv.md = rv.yr = '';
        if (car === 'md') rv.yr = '';
        /* a model of another kind of RV than the one saved takes its equipment with it */
        if (old && old.md && car !== 'yr' && (rv.mk !== old.mk || rv.md !== old.md) && changed(old, rv)) { rv.has = {}; old = null; }
        /* the tile picked the first type of its kind; the model may name a closer one */
        var hit = list.filter(function (m) { return m[0] === rv.mk && m[1] === rv.md; })[0];
        var segs = hit ? hit[2].filter(function (s) { return TYPES[s] && TYPES[s][1] === TYPES[rv.ty][1]; }) : [];
        if (segs.length && segs.indexOf(rv.ty) < 0) rv.ty = segs[0];
        draw();
        body.querySelector('#rvf-' + car).focus();
        return;
      }
      if (i.name === 'tile') {
        kit = v === 'toy-hauler';
        if (kit) delete rv.ty; else setType(v);
      } else if (i.name === 'kit') setType(v);
      else {
        var q = null;
        eachQ(function (z) { if (z.id === i.name) q = z; });
        var a = opts(q), none = v === '-none' || v === '-no';
        unsure[q.id] = v === '-un';
        if (v === '-un') q.o.forEach(function (x) { delete rv.has[x[0]]; });
        else if (none) a.forEach(function (x) { if (i.checked) rv.has[x[0]] = 0; else delete rv.has[x[0]]; });
        else if (q.k !== 'many') rv.has = answer(rv.has, v, true);
        else {
          var usual = defaults(rv);
          a.forEach(function (x) { if (rv.has[x[0]] === undefined && usual[x[0]] !== 1) rv.has[x[0]] = 0; });
          rv.has[v] = i.checked ? 1 : 0;
        }
      }
      draw();
      var again = body.querySelector('input[name="' + i.name + '"][value="' + v + '"]');
      if (again) again.focus({ preventScroll: true });
      if (i.name === 'tile' && kit) body.querySelector('#rvf-kit').scrollIntoView({ block: 'end' });
    });

    dlg.showModal();
    go(step);
  };
})();
