/* Fill a finder from the RV saved on /my-rv, and never invent an appliance answer.
 *
 * What My RV reliably stores (localStorage key "myrv", written by myrv.js):
 *   { ty, mk, md, yr, fp, has: { ... } }
 * rv.has is cleaned by rvgear.js: a pick-one flag equal to 1 is only ever written when the
 * reader explicitly picked that item (the dialog's answer() helper). Generic "usual setup"
 * guesses are NOT written into rv.has, so has.tankless === 1 means the owner said tankless.
 * Plus localStorage "myrv-has" holds equipment answered on a checklist before an RV was saved;
 * myrv.js merges it under rv.has, and readStore() merges it the same careful way.
 *
 * What My RV does NOT reliably know, and so this file never guesses:
 *   - Suburban vs Atwood/Dometic on a tank water heater (brochure specs say "Tank" or
 *     "Tankless", not the brand of a tank unit). A "tank" answer narrows to the brand question.
 *   - Toilet maker/model, or converter model number. RV brochures rarely publish them per
 *     floorplan, and swaps are common. Those get an honest note, never a guessed part number.
 *   - Model-line defaults in rvdefaults.js can come from one floorplan in the line. So a
 *     line-level tankless entry OFFERS a one-tap choice and never applies it automatically.
 *     Only the reader's own pick (rv.has) or an exact floorplan spec row (rv.fp) auto-answers.
 *   - An older RV with a saved floorplan. My RV offers today's floorplans for every year, so a floorplan
 *     row answers only when the saved year is that row's own year. Otherwise it asks (Dec 31, 2026).
 */
(function () {
  'use strict';

  var HEATER_IDS = ['tankheater', 'tankless', 'truma', 'alde', 'aquahot', 'noheater'];
  var TOILET_IDS = ['standard', 'macerator', 'cassette', 'composting', 'notoilet'];
  var HEATER_NAMES = {
    tankheater: 'tank', tankless: 'tankless', truma: 'Truma Combi', alde: 'Alde',
    aquahot: 'Aqua-Hot', noheater: 'no water heater'
  };
  var TYPE_NAMES = {
    'travel-trailer': 'Travel trailer', 'fifth-wheel': 'Fifth wheel', 'class-a': 'Class A motorhome',
    'class-b': 'Camper van (Class B)', 'class-c': 'Class C motorhome', 'class-b-plus': 'Class B+ motorhome',
    'super-c': 'Super C motorhome', 'toy-hauler-bumper': 'Toy hauler', 'toy-hauler-fifth': 'Toy hauler',
    'toy-hauler-motor': 'Toy hauler motorhome', 'truck-camper': 'Truck camper', 'pop-up': 'Pop-up trailer'
  };

  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function parseJSON(str) {
    try { var v = JSON.parse(str); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; }
    catch (e) { return null; }
  }

  /* Pick-one flag: 1 only from an explicit owner choice. Returns null if somehow two are 1. */
  function pickOne(has, ids) {
    if (!has || typeof has !== 'object') return null;
    var found = null;
    for (var i = 0; i < ids.length; i++) {
      if (has[ids[i]] === 1) { if (found) return null; found = ids[i]; }
    }
    return found;
  }

  /* Merge early checklist equipment under what the saved RV already says, restricted to known
     pick-one ids so a stray key from storage can never leak into our state. */
  function readStore(storage) {
    var st = storage;
    if (!st) { try { st = window.localStorage; } catch (e) { return null; } }
    if (!st || typeof st.getItem !== 'function') return null;
    var raw = null, earlyRaw = null;
    try { raw = st.getItem('myrv'); earlyRaw = st.getItem('myrv-has'); } catch (e) { return null; }
    var rv = parseJSON(raw);
    if (!rv || (!rv.mk && !rv.ty && !rv.md)) return null;
    var early = parseJSON(earlyRaw) || {};
    var outHas = {};
    var groups = [HEATER_IDS, TOILET_IDS];
    groups.forEach(function (ids) {
      var saidInGroup = ids.some(function (id) { return own(rv.has || {}, id) && (rv.has[id] === 0 || rv.has[id] === 1); });
      ids.forEach(function (id) {
        var h = rv.has || {};
        if (own(h, id) && (h[id] === 0 || h[id] === 1)) outHas[id] = h[id];
        else if (!saidInGroup && (early[id] === 0 || early[id] === 1)) outHas[id] = early[id];
      });
    });
    return {
      ty: typeof rv.ty === 'string' ? rv.ty : '',
      mk: typeof rv.mk === 'string' ? rv.mk : '',
      md: typeof rv.md === 'string' ? rv.md : '',
      yr: rv.yr != null && rv.yr !== '' ? String(rv.yr) : '',
      fp: typeof rv.fp === 'string' ? rv.fp : '',
      has: outHas
    };
  }

  function rvTitle(rv) {
    var mk = String(rv.mk || '').replace(/ (RV|towables)$/, '');
    var parts = [rv.yr, mk, rv.md].filter(function (x) { return !!x; });
    if (parts.length) return parts.join(' ');
    return TYPE_NAMES[rv.ty] || 'Your saved RV';
  }

  /* Exact floorplan row from window.RVSpecs, matched by rv.fp ("line-key/planName"). */
  function floorplanSpec(rv, specs) {
    if (!rv || !rv.fp || !specs || typeof specs !== 'object') return null;
    var keys = Object.keys(specs).filter(function (k) { return rv.fp.indexOf(k + '/') === 0; });
    keys.sort(function (a, b) { return b.length - a.length; });
    if (!keys.length) return null;
    var key = keys[0], line = specs[key];
    if (!line || !Array.isArray(line.plans)) return null;
    var planName = rv.fp.slice(key.length + 1);
    var plan = line.plans.filter(function (p) { return p && p[0] === planName; })[0];
    if (!plan || !Array.isArray(line.cols)) return null;
    var wi = line.cols.indexOf('Water heater');
    var src = typeof plan[2] === 'string' && /^https?:\/\//.test(plan[2]) ? plan[2] : '';
    return { wh: wi >= 0 && plan[1] ? String(plan[1][wi] || '') : '', src: src, yr: String(plan[4] || line.yr || '') };
  }

  /* Model-line defaults from rvdefaults.js. Used for suggestions and a brochure link, never
     to pretend every floorplan in the line has the same equipment. */
  function modelDefaults(rv, list) {
    var out = {}, src = '', yr = +rv.yr;
    if (!yr || !Array.isArray(list)) return { has: out, src: src };
    list.forEach(function (d) {
      if (!d || d.mk !== rv.mk || d.md !== rv.md) return;
      if (yr < +d.from || yr > +d.to) return;
      if (d.has) Object.keys(d.has).forEach(function (k) { out[k] = d.has[k]; });
      if (typeof d.src === 'string' && /^https?:\/\//.test(d.src)) src = d.src;
    });
    return { has: out, src: src };
  }

  function anodePlan(rv, data) {
    data = data || {};
    var h = pickOne(rv.has, HEATER_IDS);
    if (h === 'tankless') return { auto: 'tankless', label: 'You picked a tankless water heater in My RV. A tankless heater has no anode rod.', src: '' };
    if (h === 'tankheater') return { auto: 'tank', label: 'You picked a tank water heater in My RV. Its maker is on the data plate, not in our brochure specs, so pick it below.', src: '' };
    if (h === 'truma' || h === 'alde' || h === 'aquahot') {
      return { auto: null, label: 'You picked a ' + HEATER_NAMES[h] + ' heater in My RV. This finder matches Suburban and Atwood/Dometic tank heaters only, so it does not name an anode rod for a ' + HEATER_NAMES[h] + '. Check its own manual, or use the questions below for another heater.', src: '' };
    }
    if (h === 'noheater') return { auto: null, label: 'You marked no water heater in My RV. You can still use the finder below for another RV.', src: '' };
    var fp = floorplanSpec(rv, data.specs);
    if (fp && (fp.wh === 'Tankless' || fp.wh === 'Tank') && (!fp.yr || fp.yr !== String(rv.yr || ''))) {
      return { auto: null, suggestTankless: true, label: 'The ' + (fp.yr ? fp.yr + ' ' : '') + 'brochure lists a ' + fp.wh.toLowerCase() +
        ' water heater for this floorplan. ' + (!fp.yr ? 'It gives no model year, so yours can be different.' :
          rv.yr ? 'Yours is a ' + rv.yr + ', so it can be different.' : 'We do not have the year of yours, so it can be different.') + ' Is yours tankless?', src: fp.src };
    }
    if (fp && fp.wh === 'Tankless') return { auto: 'tankless', label: 'The brochure spec for this floorplan lists a tankless water heater, which takes no anode rod.', src: fp.src };
    if (fp && fp.wh === 'Tank') return { auto: 'tank', label: 'The brochure spec for this floorplan lists a tank water heater. Pick the name on its data plate below.', src: fp.src };
    var md = modelDefaults(rv, data.defaults);
    if (md.has.tankless === 1) {
      return { auto: null, suggestTankless: true, label: 'Brochures for this model line show a tankless water heater on some floorplans, but we could not confirm yours. Is yours tankless?', src: md.src };
    }
    return { auto: null, label: 'We do not have a confirmed water heater type for this RV, so we have not guessed one. Answer the question below.', src: '' };
  }

  function toiletPlan(rv, data) {
    data = data || {};
    var t = pickOne(rv.has, TOILET_IDS);
    if (t === 'macerator') return { auto: { flush: 'electric' }, label: 'You marked a macerator toilet in My RV. A macerator flushes with a switch or button and uses an electric valve.', src: '' };
    if (t === 'composting') return { auto: { flush: 'composting' }, label: 'You marked a composting toilet in My RV. It uses no flush water.', src: '' };
    if (t === 'cassette') return { auto: { flush: 'cassette' }, label: 'You marked a cassette or portable toilet in My RV.', src: '' };
    if (t === 'notoilet') return { auto: { flush: 'notoilet' }, label: 'You marked no toilet on this RV in My RV.', src: '' };
    if (t === 'standard') return { auto: null, label: 'You picked a standard toilet in My RV. Tell us how it flushes and the maker below.', src: '' };
    var md = modelDefaults(rv, data.defaults);
    if (md.has.macerator === 1) return { auto: { flush: 'electric' }, label: 'The brochure spec for this model lists a macerator toilet, which flushes electrically.', src: md.src };
    return { auto: null, label: 'Brochure specs do not reliably name the toilet model for this RV, so we have not guessed a valve. Answer the question below.', src: '' };
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var loading = {};
  function loadData(rel, globalName, done) {
    if (window[globalName]) { done(); return; }
    if (loading[rel]) { loading[rel].push(done); return; }
    loading[rel] = [done];
    var s = document.createElement('script');
    s.src = rel;
    s.async = true;
    function fin() {
      var cbs = loading[rel] || [];
      delete loading[rel];
      cbs.forEach(function (fn) { fn(); });
    }
    s.onload = fin;
    s.onerror = fin;
    (document.head || document.body || document.documentElement).appendChild(s);
  }

  /* opts: { kind: 'anode'|'toilet'|'converter', before: Element, onApply(auto, info), onFocus() } */
  function attach(opts) {
    if (typeof document === 'undefined' || !opts || !opts.before || !opts.before.parentNode) return null;
    var box = document.createElement('div');
    box.className = 'myrv-fill';
    box.id = opts.kind + '-myrv';
    box.hidden = true;
    opts.before.parentNode.insertBefore(box, opts.before);

    var state = { manual: false, override: null, touched: false };
    var rv = null, plan = null, lastKey = '';
    var api = { refresh: refresh, markManual: markManual };

    function effectiveAuto() {
      if (!plan || state.manual) return null;
      if (opts.kind === 'anode') {
        if (state.override === 'tankless') return 'tankless';
        if (state.override === 'tank') return 'tank';
      }
      return plan.auto || null;
    }

    function drawBanner() {
      if (!rv || !plan) { box.hidden = true; box.innerHTML = ''; return; }
      var title = rvTitle(rv), body = plan.label, auto = effectiveAuto(), acts = [];
      if (state.manual) {
        body = 'Answering without My RV for now. Your saved RV is still ' + title + '.';
      } else if (opts.kind === 'anode' && state.override === 'tankless') {
        body = 'Tankless water heater selected from My RV. A tankless heater takes no anode rod.';
      } else if (opts.kind === 'anode' && state.override === 'tank') {
        body = 'You said it has a tank water heater. Pick the name on its data plate below.';
      } else if (opts.kind === 'anode' && auto === 'tankless') {
        // label from the plan already explains the answer
      }

      if (opts.kind === 'converter') {
        body = 'Your converter model number is not in My RV, and brochures rarely publish it by floorplan. To avoid a wrong replacement, type the number off the converter sticker below rather than guessing from the RV make.';
        acts.push('<button type="button" class="btn btn-secondary" data-myrv-act="focus">Go to the converter model box</button>');
      } else {
        if (!state.manual && plan.suggestTankless && !state.override) {
          acts.push('<button type="button" class="btn btn-secondary" data-myrv-act="yes-tankless">Yes, it is tankless</button>');
          acts.push('<button type="button" class="btn btn-secondary" data-myrv-act="has-tank">It has a tank</button>');
        }
        if (!state.manual) acts.push('<button type="button" class="btn btn-secondary" data-myrv-act="manual">Answer without My RV</button>');
        else acts.push('<button type="button" class="btn btn-secondary" data-myrv-act="use-myrv">Use My RV again</button>');
      }

      var html = '<p class="myrv-fill-head"><b>My RV:</b> ' + esc(title) + ' <a class="link myrv-fill-edit" href="/my-rv">Change</a></p>' +
        '<p class="myrv-fill-body">' + esc(body) + '</p>' +
        (plan.src ? '<p class="myrv-fill-src"><a class="link" href="' + esc(plan.src) + '" target="_blank" rel="noopener">Brochure or model source</a></p>' : '') +
        (acts.length ? '<div class="myrv-fill-acts">' + acts.join('') + '</div>' : '');
      if (box.innerHTML !== html) box.innerHTML = html;
      box.hidden = false;
    }

    function apply() {
      drawBanner();
      if (opts.kind !== 'converter' && typeof opts.onApply === 'function') {
        var auto = effectiveAuto();
        opts.onApply(auto, { manual: state.manual, title: rv ? rvTitle(rv) : '' });
      }
    }

    function refresh(force) {
      var next = readStore();
      var key = next ? JSON.stringify(next) : '';
      var changed = key !== lastKey;
      if (!changed && !force) return;
      lastKey = key;
      rv = next;
      if (!rv) {
        plan = null;
        state.manual = false; state.override = null; state.touched = false;
        box.hidden = true;
        box.innerHTML = '';
        if (changed && opts.kind !== 'converter' && typeof opts.onApply === 'function') {
          opts.onApply(null, { manual: true, title: '' });
        }
        return;
      }
      state.manual = false;
      state.override = null;
      state.touched = false;
      plan = opts.kind === 'anode' ? anodePlan(rv, { specs: window.RVSpecs, defaults: window.RVDefaults })
        : opts.kind === 'toilet' ? toiletPlan(rv, { specs: window.RVSpecs, defaults: window.RVDefaults })
        : { auto: null, suggestTankless: false, label: 'Converter model is not in My RV.' };
      apply();
      /* Load the small defaults table and the floorplan spec table only when a profile exists
         and the finder can use them, and only once. Never overwrite a choice the reader makes
         while they download. */
      var mine = key;
      if (opts.kind === 'converter') return;
      function later() {
        if (lastKey !== mine || state.touched || state.manual) return;
        plan = opts.kind === 'anode' ? anodePlan(rv, { specs: window.RVSpecs, defaults: window.RVDefaults })
          : toiletPlan(rv, { specs: window.RVSpecs, defaults: window.RVDefaults });
        apply();
      }
      if (!window.RVDefaults) loadData('assets/js/rvdefaults.js?v=72ee1a16', 'RVDefaults', later);
      if (!window.RVSpecs) loadData('assets/js/myrvspecs.js?v=bf06a841', 'RVSpecs', later);
    }

    function markManual() {
      if (!rv || state.manual) return;
      state.manual = true;
      state.touched = true;
      drawBanner();
    }

    box.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-myrv-act]') : null;
      if (!b) return;
      var act = b.getAttribute('data-myrv-act');
      state.touched = true;
      if (act === 'manual') state.manual = true;
      else if (act === 'use-myrv') { state.manual = false; state.override = null; }
      else if (act === 'yes-tankless') { state.manual = false; state.override = 'tankless'; }
      else if (act === 'has-tank') { state.manual = false; state.override = 'tank'; }
      else if (act === 'focus') { if (typeof opts.onFocus === 'function') opts.onFocus(); return; }
      apply();
      if (typeof opts.onBannerAction === 'function') opts.onBannerAction(act, effectiveAuto(), state);
    });

    /* Browsers fire pageshow after every load, not only on Back. Redraw only when the saved RV itself
       changed, or the reader's own answers are wiped. */
    window.addEventListener('storage', function (e) { if (!e.key || e.key === 'myrv' || e.key === 'myrv-has') refresh(false); });
    window.addEventListener('pageshow', function () { refresh(false); });
    refresh(true);
    return api;
  }

  var api = { readStore: readStore, rvTitle: rvTitle, pickOne: pickOne, anodePlan: anodePlan, toiletPlan: toiletPlan, floorplanSpec: floorplanSpec };
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    api.attach = attach;
    window.RVToolMyRV = api;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
