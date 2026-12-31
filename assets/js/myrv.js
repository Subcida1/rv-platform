/* My RV: one or two saved RVs on this device, each with its recalls, specs, upkeep, manual and reminders.
 * Make, model and year go to NHTSA only. Counts carry an event name and nothing else, and
 * site.js does not count opened sections on this page. */
(function () {
  'use strict';

  var D = typeof window !== 'undefined' ? window.RVData : require('./myrvdata.js');
  var SPECS = (typeof window !== 'undefined' ? window.RVSpecs : require('./myrvspecs.js')) || {};
  var SITE = 'https://originrv.com/';

  var G = typeof window !== 'undefined' ? window.RVGear : require('./rvgear.js');
  var TYPES = G.TYPES, commit = G.commit;
  var MOTOR = /^(class-|super-c|toy-hauler-motor|bus)/;

  var MISS = 'We could not match any recalls to this make and model name. That does not mean your RV has none. ' +
    'The federal list may file it under a different name. Check your VIN with the maker.';
  var DOWN = 'We could not reach the federal recall service, so we have no answer yet. Try again.';
  var PART = ' Part of the search failed, so this list may be short.';
  var CHASSIS = ' This does not cover the chassis. Check your VIN with the chassis maker too.';

  /* "Forest River towables" and "Grand Design RV" read badly beside a model name */
  function short(mk) { return mk.replace(/ (RV|towables)$/, ''); }

  /* ---------------- recalls ---------------- */

  /* state 1 found, 2 nothing matched, 3 no answer, 4 found but part of the search failed */
  function recalls(rv, R) {
    var name = rv.alt || rv.md;
    return Promise.all(R.aliasesFor(rv.mk).map(function (make) {
      return R.getJson(R.recallUrl(make, name, rv.yr)).then(function (d) {
        return d && Array.isArray(d.results) ? d.results : null;
      }, function () { return null; });
    })).then(function (answers) {
      var seen = {}, list = [], failed = answers.indexOf(null) !== -1;
      answers.forEach(function (a) {
        (a || []).forEach(function (c) {
          if (!seen[c.NHTSACampaignNumber]) { seen[c.NHTSACampaignNumber] = 1; list.push(c); }
        });
      });
      return { state: list.length ? (failed ? 4 : 1) : (failed ? 3 : 2), list: list };
    });
  }

  function recallText(rv, r) {
    var n = r.list.length, text;
    if (r.state === 2) text = MISS;
    else if (r.state === 3) text = DOWN;
    else {
      text = n + (n === 1 ? ' recall is' : ' recalls are') + ' filed for the ' + rv.yr + ' ' + (rv.alt || rv.md) +
        '. Not all may apply to yours, and others may be filed under another spelling. Check your VIN.';
      if (r.state === 4) text += PART;
    }
    return MOTOR.test(rv.ty) ? text + CHASSIS : text;
  }

  /* ---------------- upkeep ---------------- */

  var PLACE = { damp: 'you camp in damp weather', salt: 'you camp on the coast or salted roads',
    dust: 'you camp in dusty places', cold: 'you camp in freezing weather', heat: 'it is heating season',
    ac: '' };

  /* null when the job is for another RV, '' when it always applies, else the condition */
  function condition(step, on) {
    if (!step.when || !step.when.length) return '';
    var best = null;
    for (var i = 0; i < step.when.length; i++) {
      var need = [], ok = true;
      step.when[i].split('+').forEach(function (t) {
        var not = t.charAt(0) === '!', word = not ? t.slice(1) : t;
        var known = G.WORDS.indexOf(word) !== -1 || Object.prototype.hasOwnProperty.call(G.IDS, word);
        if (!known) { if (!not) need.push(PLACE[word] || 'you have ' + word); return; }
        var v = on[word];
        if (v === undefined) { if (!not) need.push('you have ' + G.SAYS[word]); else if (word === 'noheater') need.push('you have a water heater'); return; }
        if ((not ? !v : !!v) === false) ok = false;
      });
      if (!ok) continue;
      if (!need.length) return '';
      if (best === null) best = need.join(' and ');
    }
    return best;
  }

  function every(text, days) {
    if (/weekly while/i.test(text)) return 7;
    if (/every two weeks/i.test(text)) return 14;
    if (/every six months|every six to 12/i.test(text)) return 182;
    if (/every two years/i.test(text)) return 730;
    return days;
  }

  function upkeep(ty, has, car) {
    var on = G.tokens(Object.assign({}, car, { ty: ty, has: has })), out = { core: [], more: [] };
    if (ty === 'toy-hauler-fifth') on.fw = 1;
    D.lists.forEach(function (list) {
      var core = [], more = [];
      list.steps.forEach(function (s) {
        var iff = condition(s, on);
        if (iff === null) return;
        (list.core.indexOf(s.id) !== -1 ? core : more).push({ id: s.id, key: list.id + '.' + s.id,
          text: s.text, link: s.link, iff: iff, days: every(s.text, list.days) });
      });
      if (core.length) out.core.push({ label: list.label, warn: list.warn, jobs: core });
      if (more.length) out.more.push({ label: list.label, warn: list.warn, jobs: more });
    });
    return out;
  }

  /* ---------------- floorplan figures, the same ones as /manuals/rv-specs ---------------- */

  /* a floorplan is saved as "line id/name", because two lines can share a model name */
  function plansFor(mk, md) {
    var out = [];
    Object.keys(SPECS).forEach(function (id) {
      var line = SPECS[id];
      if (line.mk !== mk || line.md !== md) return;
      line.plans.forEach(function (p) {
        out.push({ fp: id + '/' + p[0], id: id, name: p[0], line: line, cells: p[1], src: p[2], seen: p[3],
          year: p[4] || line.yr, doubt: p[5] });
      });
    });
    return out;
  }
  function modelOf(rv) {
    return D.models.filter(function (m) { return m[0] === rv.mk && m[1] === rv.md; })[0];
  }
  /* Model I, Roamer and Open Range 3X are each sold as a travel trailer and as a fifth wheel under
     one name. There, only the saved type's floorplans fit. Elsewhere the type is the reader's call. */
  function plansForType(rv) {
    var all = plansFor(rv.mk, rv.md), two = all.some(function (p) { return p.line.ty !== all[0].line.ty; });
    return two ? all.filter(function (p) { return p.line.ty === rv.ty; }) : all;
  }
  function planOf(rv) {
    return plansForType(rv).filter(function (p) { return p.fp === rv.fp; })[0] || null;
  }
  function named(rv) { return rv.md ? rv.yr + ' ' + short(rv.mk) + ' ' + rv.md : TYPES[rv.ty][0]; }

  /* what saving `next` would throw away, in words, or '' when nothing is lost */
  function replaces(rv, next, done) {
    var jobs = done && Object.keys(done).length;
    if (!rv) return '';
    var other = G.changed(rv, next) || (!!rv.yr && !!next.yr && rv.yr !== next.yr);
    if (!other || (!rv.md && !jobs && !rv.has)) return '';
    return 'You have a ' + named(rv) + ' saved. Saving this one replaces it' + (jobs ? ' and clears the jobs you marked Done.' : '.');
  }

  /* The figures are for one model year, and most RVs on the road are older than that. */
  function specWarning(rv, plan) {
    var own = 'Go by the weight label on your RV, not this table.';
    if (!plan.year) return 'The maker\'s page gives no model year for these figures. ' + own;
    if (String(plan.year) === rv.yr) return 'These are the ' + plan.year + ' figures. ' + own;
    return 'These are the ' + plan.year + ' figures. Yours is a ' + rv.yr + ', so its figures can be different. ' + own;
  }

  /* ---------------- the weights on the RV's own label ---------------- */

  /* Label titles and places are from 49 CFR 567.4 and 571.120 S10. Both give a second place: left of
     the dash where there is no driver's door post, and beside the tire label for the yellow one. Fields: [name on our specs
     page, label, where to find it]. */
  function ownFields(ty) {
    var motor = MOTOR.test(ty), camper = ty === 'truck-camper';
    return {
      gvwr: ['GVWR (lb)', 'Maximum weight (GVWR)', camper ? '' : motor ? 'On the certification label, by the driver\'s door.' +
        (ty === 'class-a' ? ' With no driver\'s door, look left of the steering wheel, and beside or behind the driver\'s seat.' : '')
        : 'On the certification label, outside on the front half of the left side.'],
      cargo: ['Cargo (lb)', motor ? 'People and cargo (OCCC)' : 'Cargo (CCC)', camper ? ''
        : 'On the yellow label inside the front door on the right side. If it is not there, look near the certification label.'],
      dry: ['Dry weight (lb)', 'Unloaded weight (UVW)', 'Many labels do not print this one.']
    };
  }
  function carKey(rv) { return [rv.mk || '', rv.md || '', rv.yr || rv.ty].join('|'); }

  /* "7,500 lb" and "7.500" are 7500, an empty box is 0, anything else is null */
  function pounds(text) {
    var t = String(text == null ? '' : text).toLowerCase().replace(/[,\s]|lbs?\.?$|pounds$/g, '');
    if (!t) return 0;
    if (/^\d{1,2}\.\d{3}$/.test(t)) t = t.replace('.', '');
    return /^\d{1,6}(\.\d+)?$/.test(t) ? Math.round(+t) : null;
  }
  function refused(text, label) {
    return /kg|kilo/i.test(text) ? 'That looks like kilograms. Type the pounds figure from the same label.'
      : label + ' needs to be a number of pounds, like 7,500.';
  }
  /* what was saved, for this RV only: another RV's weights must never show here */
  function ownFor(rv, saved) {
    var out = {};
    if (!saved || saved.car !== carKey(rv)) return out;
    ['gvwr', 'cargo', 'dry'].forEach(function (k) {
      if (typeof saved[k] === 'number' && saved[k] > 0 && saved[k] < 1e6) out[k] = Math.round(saved[k]);
    });
    return out;
  }
  function figure(plan, col) {
    var i = plan ? plan.line.cols.indexOf(col) : -1;
    return i < 0 ? 0 : +String(plan.cells[i]).replace(/,/g, '') || 0;
  }
  function lb(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ','); }

  /* the maker's figure is for one model year, so it is never given without it */
  function makers(n, plan) { return lb(n) + ' lb' + (plan.year ? ' for ' + plan.year : ', no year given'); }

  /* What cannot be right. These are shown beside the saved weights and never stop a save. */
  function ownDoubts(own, plan) {
    var out = [], maker = figure(plan, 'GVWR (lb)'), ratio = own.gvwr && maker ? own.gvwr / maker : 1;
    var over = own.dry && own.gvwr && own.dry >= own.gvwr, big = own.cargo && own.gvwr && own.cargo >= own.gvwr;
    if (over) out.push('The unloaded weight should be lower than the maximum weight.');
    if (big) out.push('The cargo weight should be lower than the maximum weight.');
    /* 50 lb for figures the label rounds */
    if (!over && !big && own.dry && own.cargo && own.gvwr && own.dry + own.cargo > own.gvwr + 50) {
      out.push('The unloaded weight and the cargo weight add up to ' + lb(own.dry + own.cargo) + ' lb, more than the maximum weight.');
    }
    /* a wide margin, in case a label counts water or people apart from cargo */
    if (own.dry && own.cargo && own.gvwr && own.dry + own.cargo < own.gvwr * 0.7) {
      out.push('The unloaded weight and the cargo weight add up to far less than the maximum weight. One of them may be the kilograms figure.');
    }
    if (own.dry && !own.gvwr && maker && own.dry >= maker) out.push('The unloaded weight is not below the maker\'s maximum of ' + makers(maker, plan) + '.');
    if (ratio > 0.4 && ratio < 0.52) out.push('The maximum weight is about half the maker\'s ' + makers(maker, plan) + '. It may be the kilograms figure.');
    else if (ratio < 0.65 || ratio > 1.5) out.push('The maximum weight is far from the maker\'s ' + makers(maker, plan) + '.');
    else if (own.gvwr && (own.gvwr < 1000 || own.gvwr > 60000)) out.push('A maximum weight of ' + lb(own.gvwr) + ' lb is unusual for an RV.');
    return out;
  }

  /* what a specs page link opens: "jayco-jay-flight" or "jayco-jay-flight/280BHS" */
  function fromSpecs(s) {
    try { s = decodeURIComponent(s || ''); } catch (e) { return null; }
    var id = s.split('/')[0], line = Object.prototype.hasOwnProperty.call(SPECS, id) ? SPECS[id] : null;
    if (!line) return null;
    var hit = plansFor(line.mk, line.md).filter(function (p) { return p.fp === s; })[0];
    return { mk: line.mk, md: line.md, ty: typeFor(line.ty), fp: hit ? hit.fp : line.plans.length === 1 ? id + '/' + line.plans[0][0] : '' };
  }
  /* the specs do not say which kind of toy hauler it is, so the reader picks */
  function typeFor(ty) { return TYPES[ty] ? ty : ''; }

  /* ---------------- the RV itself, the calendar link and file ---------------- */

  /* the type is required. Make, model and year are all three or none. */
  function valid(rv) {
    if (rv && rv.mk === 'Jayco' && rv.md === 'Grayhawk') rv.md = 'Greyhawk';   // saved before the spelling was fixed
    if (!rv || !Object.prototype.hasOwnProperty.call(TYPES, rv.ty)) return null;
    var out = { ty: rv.ty };
    if (rv.mk || rv.md || rv.yr) {
      if (!/^(19|20)\d\d$/.test(rv.yr) || !modelOf(rv)) return null;
      out = { mk: rv.mk, md: rv.md, yr: rv.yr, ty: rv.ty };
      if (rv.fp && planOf(rv)) out.fp = rv.fp;
      if (rv.alt && /^[\w .,&+'()\/-]{1,60}$/.test(rv.alt)) out.alt = rv.alt;
    }
    if (+rv.n === 2) out.n = 2;   // the second RV: its calendar reminders must not replace the first one's
    var has = G.cleanHas(rv.has);
    if (Object.keys(has).length) out.has = has;
    return out;
  }

  function fromLink(s) {
    var p = new URLSearchParams(s);
    return valid({ mk: p.get('mk'), md: p.get('md'), yr: p.get('yr'), ty: p.get('ty'),
      alt: p.get('alt'), fp: p.get('fp'), n: p.get('n') });
  }

  /* ---------------- everything kept for one RV, and the backup file ---------------- */

  /* { rv, done, own }, with anything we do not know left out. null when there is no RV we can open. */
  function record(raw, now) {
    var from = raw && typeof raw.rv === 'object' && raw.rv, text = {};
    if (!from) return null;
    Object.keys(from).forEach(function (k) { if (/^(string|number)$/.test(typeof from[k])) text[k] = String(from[k]); });
    text.has = from.has;
    var car = valid(text);
    if (!car) return null;
    var known = {}, done = {}, own = ownAny(raw.own);
    D.lists.forEach(function (l) { l.steps.forEach(function (s) { known[l.id + '.' + s.id] = 1; }); });
    Object.keys(raw.done || {}).forEach(function (k) {
      var at = raw.done[k];
      if (known[k] && typeof at === 'number' && at > 0 && at < +now + 864e5) done[k] = at;
    });
    return { rv: car, done: done, own: own };
  }
  /* weights with the RV they were typed for: kept even when that is another year of this one */
  function ownAny(saved) {
    var p = saved && typeof saved.car === 'string' ? saved.car.split('|') : [];
    var car = p.length === 3 && /^(19|20)\d\d$/.test(p[2]) && modelOf({ mk: p[0], md: p[1] }) ? { mk: p[0], md: p[1], yr: p[2] } : null;
    var own = car ? ownFor(car, saved) : {};
    return Object.keys(own).length ? Object.assign({ car: saved.car }, own) : null;
  }

  /* the RV with these fields changed and every other one kept */
  function amend(rv, fields) { return valid(Object.assign({}, rv, fields)); }

  /* a reminder opens the RV it is about: is that the second one? */
  function forSecond(link, first, other) {
    var hits = function (r) { return !!r && carKey(r) === carKey(link); };
    if (!link || !hits(other)) return false;
    return !hits(first) || ((link.n || 1) === (other.n || 1) && (first.n || 1) !== (link.n || 1));
  }

  function dashed(d) { return ymd(d).replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3'); }
  var APP = 'OriginRV My RV backup';
  function backup(records, now) {
    return JSON.stringify({ file: APP, version: 1, saved: dashed(now), rvs: records }, null, 1);
  }
  /* { rvs, saved } or { error }. Nothing is stored here, so a bad file cannot touch what is saved. */
  function readBackup(text, now) {
    var d = null;
    try { d = JSON.parse(text); } catch (e) { d = null; }
    if (!d || d.file !== APP || !Array.isArray(d.rvs)) return { error: 'That is not a My RV backup file. Nothing was changed.' };
    if (d.version !== 1) return { error: 'That backup is from a newer version of this page. Reload the page and try again. Nothing was changed.' };
    var rvs = d.rvs.slice(0, 2).map(function (r) { return record(r, now); });
    if (!rvs.length || rvs.indexOf(null) >= 0) return { error: 'We could not read the RV in that file. Nothing was changed.' };
    if (rvs[1]) { rvs[1].rv.n = rvs[0].rv.n === 2 ? undefined : 2; }
    var real = /^\d{4}-\d\d-\d\d$/.test(d.saved) && !isNaN(new Date(d.saved + 'T12:00'));
    return { rvs: JSON.parse(JSON.stringify(rvs)), saved: real ? d.saved : '' };
  }

  function addDays(from, n) { return new Date(from.getFullYear(), from.getMonth(), from.getDate() + n); }
  function ymd(d) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() + ''; }

  /* RFC 5545: escape text, and no line over 75 bytes */
  function esct(s) { return String(s).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'); }
  function fold(line) {
    var enc = new TextEncoder(), out = '', n = 0;
    Array.from(line).forEach(function (ch) {
      var size = enc.encode(ch).length;
      if (n + size > 74) { out += '\r\n '; n = 1; }
      out += ch; n += size;
    });
    return out;
  }

  function calendar(rv, today) {
    /* equipment never goes in a link: calendars sync to other people's servers */
    var link = valid(rv);
    delete link.has;
    var url = SITE + 'my-rv#rv=' + new URLSearchParams(link).toString();
    var name = named(rv);
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//OriginRV//My RV//EN'];
    D.lists.forEach(function (list) {
      var start = addDays(today, list.days);
      if (start.getDate() > 28) start.setDate(28);
      var title = 'RV ' + list.label.toLowerCase() + ' checks: ' + name;
      lines.push('BEGIN:VEVENT', 'UID:myrv-' + list.id + (rv.n === 2 ? '-2' : '') + '@originrv.com',
        'DTSTAMP:' + ymd(today) + 'T000000Z', 'DTSTART;VALUE=DATE:' + ymd(start),
        'RRULE:FREQ=' + list.rule, 'SUMMARY:' + esct(title), 'DESCRIPTION:' + esct('Open My RV: ' + url),
        'URL:' + url, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esct(title), 'TRIGGER:PT9H',
        'END:VALARM', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TYPES: TYPES, recalls: recalls, recallText: recallText, upkeep: upkeep,
      calendar: calendar, fromLink: fromLink, fromSpecs: fromSpecs, plansFor: plansFor, planOf: planOf,
      plansForType: plansForType, replaces: replaces,
      specWarning: specWarning, pounds: pounds, ownFor: ownFor, ownDoubts: ownDoubts, ownFields: ownFields,
      refused: refused, makers: makers, record: record, backup: backup, readBackup: readBackup,
      commit: commit, forSecond: forSecond, amend: amend };
    return;
  }

  /* ---------------- the page ---------------- */

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  var rv = null, flags = {}, asked = 0, adding = false, onYes = null, seen = '';

  /* TWO TABS. Each tab draws once and remembers what storage held then. Before any write it looks
     again: if another tab changed anything, it writes nothing, draws them afresh and says so. */
  function stored() {
    try {
      return ['myrv', 'myrv-other', 'myrv-done', 'myrv-own'].map(function (k) { return localStorage.getItem(k); }).join('\n');
    } catch (e) { return seen; }
  }
  function fresh(quiet) {
    if (stored() === seen) return true;
    seen = stored();
    rv = valid(store.get('myrv'));
    if (rv) showHome(); else showEmpty();
    note('Your saved RVs changed in another tab, so this page was refreshed.' + (quiet === true ? '' : ' Try again.'));
    if (quiet !== true) window.scrollTo(0, 0);
    return false;
  }
  function note(text) {
    $('my-note').textContent = text;
    $('my-note').hidden = !text;
  }

  /* the RV on show, and the second one when there is one */
  function mine() { return record({ rv: rv, done: store.get('myrv-done'), own: store.get('myrv-own') }, Date.now()); }
  function second() { return record(store.get('myrv-other'), Date.now()); }
  function write(values) {
    var ok = false;
    try { ok = commit(values, localStorage); } catch (e) { ok = false; }
    seen = stored();
    return ok;
  }
  function put(first, other) {
    var ok = write({ myrv: first.rv, 'myrv-done': first.done, 'myrv-own': first.own, 'myrv-other': other });
    if (ok) rv = first.rv;
    return ok;
  }

  /* once per device, and only if the device can remember that it was counted */
  function count(name) {
    if (flags[name]) return;
    flags[name] = 1;
    if (store.set('myrv-counted', flags) && window.RV && window.RV.track) window.RV.track(name);
  }

  function fill(el, list, first) {
    el.innerHTML = '<option value="">' + esc(first) + '</option>' + list.map(function (v) {
      return '<option value="' + esc(v[0]) + '">' + esc(v[1]) + '</option>';
    }).join('');
    el.disabled = !list.length;
  }
  function same(list) { return list.filter(function (v, i) { return list.indexOf(v) === i; }).sort(); }
  function pair(v) { return [v, v]; }

  function planChoice(p) {
    var length = p.cells[p.line.cols.indexOf('Length')];
    return [p.fp, p.name + (length ? ' (' + length + ')' : '')];
  }
  /* no RV yet: the button that starts one, and the backup loader */
  function showEmpty() {
    note('');
    $('my-h1').textContent = 'Which RV is yours?';
    $('my-lede').hidden = false;
    $('my-home').hidden = true;
    $('my-pick').hidden = false;
    $('my-load-row').hidden = false;
  }

  /* the fill-out dialog. add: a second RV. start: what a specs page link filled in. */
  function edit(step, add, start) {
    if (!fresh()) return;
    var opened = stored();
    G.openFlow({ rv: add ? null : start || rv, step: step, done: 'Save and see My RV',
      save: function (next) {
        /* a refresh may have run while the dialog was open, so compare with what it opened on */
        if (stored() !== opened) { fresh(true); note('Your saved RVs changed in another tab, so nothing was saved. Try again.'); return; }
        save(next, add);
      } });
  }

  function save(next, add) {
    if (!fresh()) return;
    var moved = !rv || add || G.changed(rv, next) || rv.yr !== next.yr;
    if (moved) delete next.alt;
    next = valid(next);
    if (!next) return;
    var model = next.md && modelOf(next);
    if (moved && model && model[5]) next = amend(next, { alt: model[5] });
    delete next.n;
    if (!rv) next = withEarly(next);
    var asSecond = function () {
      if (rv.n !== 2) next.n = 2;
      if (put({ rv: next, done: {}, own: null }, mine())) arrive();
      else tell('This browser would not save a second RV.');
    };
    if (add) { asSecond(); return; }
    var lost = replaces(rv, next, store.get('myrv-done'));
    var keepIt = function () {
      if (rv && rv.n) next.n = rv.n;
      var wipe = !!rv && (G.changed(rv, next) || (!!rv.yr && rv.yr !== next.yr));
      var kept = write(wipe ? { myrv: next, 'myrv-done': {} } : { myrv: next });
      if (!kept && valid(store.get('myrv'))) { note('This browser would not save it. Your ' + named(rv) + ' is still here.'); return; }
      rv = next;
      if (kept && !flags.day) flags.day = ymd(new Date());
      if (kept) count('myrv_saved');
      arrive();
      $('my-unsaved').hidden = kept;
    };
    if (!lost) { keepIt(); return; }
    ask(lost, 'Replace it', function () { if (fresh()) keepIt(); });
    if (second()) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-secondary';
    b.textContent = 'Save as my second RV';
    b.onclick = function () { if (fresh()) asSecond(); };
    $('my-ask').querySelector('p:last-child').appendChild(b);
  }
  /* equipment answered on a checklist before there was a saved RV */
  function withEarly(car) {
    var has = G.under(car.has, G.cleanHas(store.get('myrv-has')));
    return Object.keys(has).length ? Object.assign({}, car, { has: has }) : car;
  }
  function arrive() {
    showHome();
    window.scrollTo(0, 0);
    $('my-h1').focus();
  }

  /* ---------------- the second RV and the backup file ---------------- */

  function swap() {
    if (!fresh()) return;
    var other = second();
    if (!other) return;
    if (put(other, mine())) arrive(); else { note('This browser would not switch. Nothing was changed.'); window.scrollTo(0, 0); }
  }
  function keepHtml(other) {
    return '<section class="panel" id="my-keep"><h2>Backup and second RV</h2>' +
      '<p>A backup file holds your RV, its equipment, Done jobs and label weights. Save one, send it to your other device, and load it there on this page.</p>' +
      '<p><button type="button" class="btn btn-secondary" data-backup>Save a backup file</button> ' +
        '<button type="button" class="btn btn-secondary" data-load>Load a backup file</button></p>' +
      '<p>' + (other ? 'Second RV saved: <b>' + esc(named(other.rv)) + '</b>. ' : '') + '<button type="button" class="btn btn-secondary" ' +
        (other ? 'data-drop>Remove it' : 'data-add>Add a second RV') + '</button></p>' +
      '<div id="my-ask" tabindex="-1" hidden></div></section>';
  }
  function tell(text) {
    var box = $('my-home').hidden ? $('my-load-msg') : $('my-ask');
    onYes = null;
    box.innerHTML = '<p>' + esc(text) + '</p>';
    box.hidden = false;
    box.focus();
  }
  function ask(text, yes, then) {
    tell(text);
    onYes = then;
    $('my-ask').innerHTML += '<p><button type="button" class="btn btn-primary" data-yes>' + esc(yes) + '</button> ' +
      '<button type="button" class="btn btn-ghost" data-no>Keep what is here</button></p>';
  }
  function askDrop() {
    if (!fresh()) return;
    ask('Remove your ' + named(second().rv) + ', with its equipment, Done jobs and label weights?', 'Remove it', drop);
  }
  function drop() {
    if (!fresh()) return;
    if (put(mine(), null)) { showHome(); tell('Removed.'); } else tell('This browser would not remove it. Nothing was changed.');
  }
  function saveBackup() {
    if (!fresh()) return;
    var now = new Date(), other = second();
    fileOut(backup([mine()].concat(other || []), now), 'application/json', 'my-rv-backup-' + dashed(now) + '.json');
    tell('Look for the backup file in this device\'s downloads. It goes nowhere else unless you send it.');
  }
  function names(records) { return records.map(function (r) { return named(r.rv); }).join(' and your '); }
  function loadBackup(file) {
    if (!file) return;
    if (file.size > 1e5) { tell('That is not a My RV backup file. Nothing was changed.'); return; }
    file.text().then(function (text) {
      var got = readBackup(text, Date.now());
      if (got.error) { tell(got.error); return; }
      if (!fresh()) return;
      var load = function () {
        if (!fresh()) return;
        if (put(got.rvs[0], got.rvs[1] || null)) arrive();
        else tell('This browser would not save it. Nothing was changed.');
      };
      if (!rv) { load(); return; }
      ask('That file holds your ' + names(got.rvs) + (got.saved ? ', saved on ' + day(new Date(got.saved + 'T12:00')) : '') +
        '. Loading it replaces everything saved here: your ' + names([mine()].concat(second() || [])) + ', with equipment, Done jobs and label weights.', 'Load the file', load);
    }, function () { tell('This browser could not open that file. Nothing was changed.'); });
  }

  function row(href, title, sub) {
    var out = /^https?:/.test(href) ? ' target="_blank" rel="noopener"' : '';
    return '<a class="myrv-row" href="' + esc(href) + '"' + out + '><span><b>' + esc(title) + '</b>' +
      (sub ? '<span class="note-sm">' + esc(sub) + '</span>' : '') + '</span></a>';
  }

  function day(d) { return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
  function dueDate(job, log) { return addDays(new Date(log[job.key]), job.days); }
  /* logged and not yet due again: the only time the button offers Undo */
  function current(job, log) { return !!log[job.key] && dueDate(job, log) > new Date(); }
  function nextText(job, log) {
    if (!log[job.key]) return 'Not logged yet';
    return (current(job, log) ? 'Next ' : 'Due since ') + day(dueDate(job, log));
  }
  function jobLabel(done, text) { return (done ? 'Undo: ' : 'Done: ') + text; }

  function jobsHtml(groups, log) {
    return groups.map(function (g) {
      return '<h3>' + esc(g.label) + '</h3><p class="note-sm"><b>' + esc(g.warn[0]) + '</b> ' + esc(g.warn[1]) + '</p>' +
        g.jobs.map(function (j) {
          return '<div class="myrv-row"><div><p>' + esc(j.text) + '</p><p class="note-sm">' +
            (j.iff ? 'If ' + esc(j.iff) + '. ' : '') + '<span data-next>' + nextText(j, log) + '</span>' +
            (j.link ? ' &middot; <a class="link" href="' + esc(j.link[0]) + '">' + esc(j.link[1]) + '</a>' : '') +
            '</p></div><button type="button" class="btn btn-secondary btn-sm" data-job="' + j.key + '" data-days="' + j.days +
            '" aria-label="' + esc(jobLabel(current(j, log), j.text)) + '">' +
            (current(j, log) ? 'Undo' : 'Done') + '</button></div>';
        }).join('');
    }).join('');
  }

  function filed(s) {
    var m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s);
    return m ? day(new Date(+m[3], m[2] - 1, +m[1])) : s;
  }
  function urgent(list) {
    var out = [];
    if (list.some(function (c) { return c.parkIt === true; })) out.push('Do not drive or tow it until the maker confirms your VIN is not included, or the repair is done.');
    if (list.some(function (c) { return c.parkOutSide === true; })) out.push('Park it outside, away from buildings, until the maker confirms your VIN is not included, or the repair is done.');
    return out.length ? '<p class="myrv-answer is-found" role="alert">A recall here carries a federal warning. ' + out.join(' ') + '</p>' : '';
  }

  function campaignHtml(c) {
    var f = window.RVRecall.formatCampaign(c);
    /* The summary is the component only. */
    var part = f.component.split(':').join(', ').toLowerCase().replace(/\blpg\b/g, 'propane') || 'recall';
    return '<details class="myrv-recall"><summary>' + esc(part.charAt(0).toUpperCase() + part.slice(1)) +
      '</summary><p>' + esc(f.summary) + '</p>' +
      (f.consequence ? '<p><b>Risk:</b> ' + esc(f.consequence) + '</p>' : '') +
      (f.remedy ? '<p><b>Remedy:</b> ' + esc(f.remedy) + '</p>' : '') +
      '<p class="note-sm">NHTSA campaign ' + esc(f.campaign) + (f.date ? ', filed ' + esc(filed(f.date)) : '') + '</p></details>';
  }

  function loadRecalls() {
    var R = window.RVRecall, mine = ++asked, box = $('my-recalls'), car = rv;
    box.innerHTML = '<p>Checking the federal recall list.</p>';
    recalls(car, R).then(function (r) {
      if (mine !== asked) return;
      var maker = R.resolveMake(car.mk);
      var html = '<p class="myrv-answer' + (r.state === 1 || r.state === 4 ? ' is-found' : '') + '">' +
        esc(recallText(car, r)) + '</p>' + urgent(r.list) + (r.list.length ? '<details class="myrv-more"><summary>See the recalls</summary>' +
        r.list.map(campaignHtml).join('') + '</details>' : '');
      if (r.state > 2) html += '<p><button type="button" class="btn btn-secondary btn-sm" data-retry>Try again</button></p>';
      if (r.state !== 3) html += '<div id="my-names"></div>';
      if (maker && maker.lookup) html += row(maker.lookup, 'Check your VIN with the maker', 'Opens the maker\'s own lookup');
      html += row('tools/rv-recall-lookup', 'OriginRV recall lookup', 'Look up by VIN');
      box.innerHTML = html;
      if (r.state === 3) return;
      R.modelsFor(car.mk, car.yr).then(function (names) {
        if (mine !== asked || !(names.length || car.alt)) return;
        $('my-names').innerHTML = '<div class="field"><label for="my-alt">' +
          (r.state === 2 ? 'Names the federal list has for this make and year' : 'Wrong or missing model? Names on the federal list') +
          '</label><select id="my-alt"></select></div>';
        var own = car.alt ? [['*', 'Use my model name (' + car.md + ')']] : [];
        fill($('my-alt'), own.concat(names.map(pair)), 'Try another name');
        $('my-alt').onchange = saveAlt;
      });
    });
  }

  function ownHtml(own, plan) {
    var fields = ownFields(rv.ty), keys = Object.keys(own), saved = store.get('myrv-own');
    if (!keys.length) {
      var was = saved && (saved.gvwr || saved.cargo || saved.dry) ? String(saved.car).split('|') : [];
      var other = was.length === 3 && saved.car !== carKey(rv) ? '<p class="note-sm">The weights you typed before were for your ' +
        esc(named({ mk: was[0], md: was[1], yr: was[2] })) + ', so they are not shown here.</p>' : '';
      return '<p>The weights on your RV\'s own label are the ones that count. Type them once to keep them here.</p>' + other +
        '<p><button type="button" class="btn btn-secondary" data-own>Type my label weights</button></p>';
    }
    var doubts = ownDoubts(own, plan);
    return '<h3>From your label</h3><dl class="myrv-specs myrv-own">' + Object.keys(fields).filter(function (k) { return own[k]; })
      .map(function (k) {
        var maker = figure(plan, fields[k][0]);
        return '<div><dt>' + esc(fields[k][1]) + (maker && maker !== own[k] ? '<span class="note-sm">The maker lists ' + esc(makers(maker, plan)) + '</span>' : '') +
          '</dt><dd>' + lb(own[k]) + ' lb</dd></div>';
      }).join('') + '</dl>' +
      (doubts.length ? '<div class="myrv-doubt" role="status"><p><b>Check your label again.</b></p>' + doubts.map(function (d) {
        return '<p>' + esc(d) + '</p>'; }).join('') + '</div>' : '') +
      '<p><button type="button" class="btn btn-secondary btn-sm" data-own>Change my label weights</button></p>';
  }

  function ownForm() {
    var fields = ownFields(rv.ty), own = ownFor(rv, store.get('myrv-own'));
    $('my-own').innerHTML = '<h3>From your label</h3><p class="note-sm">Type the pounds, not the kilograms. Leave out any that your label does not show.</p>' +
      Object.keys(fields).map(function (k) {
        return '<div class="field"><label for="own-' + k + '">' + esc(fields[k][1]) + ', in pounds</label><input id="own-' + k +
          '" type="text" inputmode="numeric" autocomplete="off" maxlength="12" value="' + (own[k] ? lb(own[k]) : '') +
          '"' + (fields[k][2] ? ' aria-describedby="own-' + k + '-help"><p class="note-sm" id="own-' + k + '-help">' + esc(fields[k][2]) + '</p>' : '>') + '</div>';
      }).join('') + '<p class="note-sm" id="own-err" role="alert"></p>' +
      '<button type="button" class="btn btn-primary btn-block" data-own-save>Save my label weights</button>' +
      '<button type="button" class="btn btn-ghost btn-block" data-own-cancel>Cancel</button>';
    $('own-gvwr').focus({ preventScroll: true });
    $('my-own').scrollIntoView();   // the site header is stuck to the top and would cover the first box
  }
  function saveOwn() {
    if (!fresh()) return;
    var fields = ownFields(rv.ty), next = { car: carKey(rv) }, bad = null;
    Object.keys(fields).forEach(function (k) {
      var n = pounds($('own-' + k).value);
      if (n === null) bad = bad || k; else if (n) next[k] = n;
    });
    if (bad) {
      $('own-err').textContent = refused($('own-' + bad).value, fields[bad][1]);
      $('own-' + bad).focus();
      return;
    }
    if (!write({ 'myrv-own': Object.keys(next).length > 1 ? next : null })) { $('own-err').textContent = 'This browser would not save them.'; return; }
    drawSpecs();
  }
  function drawSpecs() {
    $('my-specs').outerHTML = specsHtml();
    fillPlans();
    $('my-specs-h').focus();
  }

  function saveAlt() {
    var name = $('my-alt').value;
    if (!name || !fresh()) return;
    var next = amend(rv, { alt: name === '*' ? '' : name });
    if (!next || (name !== '*' && !next.alt)) return;
    rv = next;
    write({ myrv: rv });
    loadRecalls();
  }

  function specsHtml() {
    var plans = plansForType(rv), p = planOf(rv), own = ownFor(rv, store.get('myrv-own'));
    var html = '<section class="panel" id="my-specs"><h2 id="my-specs-h" tabindex="-1">Specs</h2><div id="my-own">' + ownHtml(own, p) + '</div>';
    if (!plans.length) return html + '</section>';
    if (!p) {
      return html + '<h3>From the maker</h3><p>Pick your floorplan to keep its length, weights and tank sizes here.</p>' +
        '<div class="field"><label for="my-plan2">Floorplan</label><select id="my-plan2"></select></div>' +
        '<p><button type="button" class="btn btn-secondary" data-plan disabled>Save floorplan</button></p></section>';
    }
    /* a label weight takes the place of the maker's, so each weight has one figure in bold */
    var fields = ownFields(rv.ty), typed = Object.keys(own).map(function (k) { return fields[k][0]; });
    html += '<h3>From the maker: ' + esc(p.name) + '</h3><p>' + esc(specWarning(rv, p)) + '</p><dl class="myrv-specs">';
    p.line.cols.forEach(function (c, i) {
      if (p.cells[i] && typed.indexOf(c) < 0) html += '<div><dt>' + esc(c) + '</dt><dd>' + esc(p.cells[i]) + '</dd></div>';
    });
    html += '</dl>' + (p.doubt ? '<p class="note-sm"><b>Ask a dealer about this one:</b> ' + esc(p.doubt) + '</p>' : '') +
      '<p class="note-sm">From the maker\'s page' + (p.seen ? ' as it stood on ' + esc(p.seen) + '.' : ', an older saved copy with no date.') + '</p>';
    if (p.line.cols.indexOf('Shipping weight (lb)') >= 0) {
      html += '<p class="note-sm">' + esc(short(rv.mk)) + ' prints a shipping weight here, not a dry weight or a GVWR.</p>';
    }
    return html + row(p.src, 'This floorplan at the maker', 'Opens the maker\'s site') +
      /* no #line in this address: analytics on that page would see which RV was saved */
      row('manuals/rv-specs', 'Compare other floorplans', 'On our specs page') +
      row('tools/weight-calculator', 'Weight calculator', 'See what you can load') + '</section>';
  }
  function fillPlans() {
    if (!$('my-plan2')) return;
    fill($('my-plan2'), plansForType(rv).map(planChoice), 'Choose a floorplan');
    /* choosing only arms the button: on a keyboard one arrow key already changes the choice */
    $('my-plan2').onchange = function () { document.querySelector('[data-plan]').disabled = !this.value; };
  }

  /* ---------------- equipment: what this RV has, changed right here ---------------- */

  /* kept in view without opening the full list */
  var COMMON = 'propane ac awning steps slides toppers solar generator'.split(' ');
  function cap(id) { var t = G.SAYS[id].replace(/^an? /, ''); return t.charAt(0).toUpperCase() + t.slice(1); }
  function equipmentHtml() {
    var on = G.typeWords(rv.ty), now = G.assumed(rv), usual = G.defaults(rv), all = 0;
    function gone(q, o) { return (G.fit(on, q.when) === 0 || G.fit(on, o[2]) === 0) && now[o[0]] !== 1; }
    var groups = G.STEPS.filter(function (s) { return s.qs; }).map(function (s) {
      var rows = s.qs.map(function (q) {
        var opts = q.o.filter(function (o) { return !gone(q, o); });
        if (q.k === 'one') {
          if (!opts.length) return '';
          var none = !opts.some(function (o) { return now[o[0]] === 1; });
          return '<label class="eq-row"><span>' + esc(q.q) + '</span><select data-pick="' + q.id + '">' +
            (none ? '<option value="" selected>Not set</option>' : '') + opts.map(function (o) {
              return '<option value="' + o[0] + '"' + (now[o[0]] === 1 ? ' selected' : '') + '>' + esc(o[1]) + (usual[o[0]] === 1 ? ' (default)' : '') + '</option>';
            }).join('') + '</select></label>';
        }
        return opts.filter(function (o) {
          if (o[0] === 'toppers') return now.slides === 1;
          return COMMON.indexOf(o[0]) >= 0 || now[o[0]] === 1;
        }).map(function (o) {
          return '<label class="eq-row"><span>' + cap(o[0]) + (usual[o[0]] === 1 ? '<small>Default</small>' : '') + '</span>' +
            '<input type="checkbox" role="switch" data-has="' + o[0] + '"' + (now[o[0]] === 1 ? ' checked' : '') + '></label>';
        }).join('');
      }).join('');
      return rows && '<div class="eq"><h3>' + esc(s.name) + '</h3>' + rows + '</div>';
    }).join('');
    var list = G.STEPS.filter(function (s) { return s.qs; }).map(function (s) {
      return '<h3>' + esc(s.name) + '</h3>' + s.qs.map(function (q) {
        return q.o.map(function (o) {
          var has = now[o[0]] === 1, name = cap(o[0]);
          all++;
          return '<div class="eq-row"><span>' + name + (usual[o[0]] === 1 ? '<small>Default</small>' : '') + '</span>' +
            '<button type="button" class="eq-add" data-eq="' + o[0] + '" aria-pressed="' + has + '" aria-label="' + (has ? 'Remove ' : 'Add ') + esc(name.toLowerCase()) + '">' +
            (has ? '\u2713' : '+') + '</button></div>';
        }).join('');
      }).join('');
    }).join('');
    return '<section class="panel" id="my-gear"><h2>Equipment</h2><p>Your checklists and upkeep jobs go by this. It starts with the usual setup, so change what is different.</p>' +
      groups + '<details class="eq-all"><summary>All ' + all + ' items</summary>' + list + '</details></section>';
  }

  function saveGear(has) {
    if (!fresh()) return;
    var next = Object.assign({}, rv, { has: G.cleanHas(has) });
    var open = document.querySelector('.eq-all').open, at = document.activeElement, y = window.scrollY;
    var find = at.dataset.pick ? '[data-pick="' + at.dataset.pick + '"]' : at.dataset.has ? '[data-has="' + at.dataset.has + '"]' : '[data-eq="' + at.dataset.eq + '"]';
    if (!write({ myrv: next })) { note('This browser would not save that change.'); return; }
    rv = next;
    showHome();
    document.querySelector('.eq-all').open = open;
    window.scrollTo(0, y);
    var again = document.querySelector('#my-gear ' + find);
    if (again) again.focus({ preventScroll: true });
  }
  /* one tap on the full list */
  function tapGear(id) {
    if (!fresh()) return;
    var had = G.assumed(rv)[id] === 1, has = Object.assign({}, rv.has), q = G.IDS[id];
    if (q.k !== 'one') {
      has[id] = had ? 0 : 1;
      if (id === 'toppers' && !had) has.slides = 1;
    } else if (!had) has = G.answer(has, id, true);
    else {
      /* taking one off puts the usual choice back */
      q.o.forEach(function (o) { delete has[o[0]]; });
      has[id] = 0;
    }
    saveGear(has);
  }
  function pickGear(el) {
    if (!fresh()) return;
    var has = Object.assign({}, rv.has), id = el.dataset.has;
    if (id) {
      has[id] = el.checked ? 1 : 0;
    } else if (el.value) has = G.answer(has, el.value, true);
    else return;
    saveGear(has);
  }

  function listsHtml() {
    var on = G.tokens(rv);
    return '<section class="panel"><h2>Your checklists</h2><p>Cut down to the steps that fit this RV.</p>' +
      D.counts.filter(function (c) { return c.not.indexOf(TYPES[rv.ty][1]) < 0; }).map(function (c) {
        var all = Object.assign({}, on);
        c.today.forEach(function (t) { all[t] = 0; });
        c.on.forEach(function (t) { all[t] = 1; });
        var n = c.rules.reduce(function (sum, r) { return sum + (G.fit(all, r[0]) === 0 ? 0 : r[1]); }, 0);
        return row('checklists/' + c.id, c.label, n + ' steps');
      }).join('') + row('checklists/', 'All checklists') + '</section>';
  }

  function showHome() {
    var t = TYPES[rv.ty], log = store.get('myrv-done') || {}, u = upkeep(rv.ty, rv.has, rv), other = second();
    var model = rv.md && modelOf(rv);
    var warranty = D.warranty[rv.mk];
    var rest = u.more.reduce(function (n, g) { return n + g.jobs.length; }, 0);
    note('');
    $('my-h1').textContent = named(rv);
    $('my-lede').hidden = true;
    $('my-pick').hidden = true;
    $('my-home').hidden = false;
    $('my-home').innerHTML =
      '<div class="myrv-scene">' + (window.RVPics ? window.RVPics(t[2]) : '') +
        '<div class="myrv-bar"><b>' + esc(t[0]) + '</b><button type="button" class="btn btn-secondary btn-sm" data-change>Change</button></div></div>' +
      (other ? '<p id="my-swap"><button type="button" class="btn btn-secondary btn-block" data-swap>Switch to your ' + esc(named(other.rv)) + '</button></p>' : '') +
      '<p class="note-sm">Saved in this browser only. An iPhone may forget it after a week of browsing without a visit, so save a backup file at the end of this page.</p>' +
      '<p class="note-sm" id="my-unsaved" role="alert" hidden>This browser would not save it, so you will have to pick it again next time.</p>' +
      equipmentHtml() + listsHtml() +
      (model ? '<section class="panel"><h2>Recalls</h2><div id="my-recalls" aria-live="polite"></div></section>' + specsHtml()
        : '<section class="panel"><h2>Recalls, specs and manual</h2><p>Add the make and model to see them here.</p>' +
          '<p><button type="button" class="btn btn-secondary" data-edit="model">Add make and model</button></p>' +
          row('tools/rv-recall-lookup', 'OriginRV recall lookup', 'Look up by VIN') +
          row('manuals/', 'Manuals for your appliances', 'Converter, furnace, fridge, axles and more') + '</section>') +
      '<section class="panel"><h2>Upkeep</h2><p class="note-sm">Tap Done to see the next date. Where your owner\'s manual says something different, follow the manual.</p>' +
        jobsHtml(u.core, log) +
        (rest ? '<details class="myrv-more"><summary>More upkeep jobs</summary>' + jobsHtml(u.more, log) + '</details>' : '') +
        '<p><button type="button" class="btn btn-primary btn-block" data-ics>Add reminders to my calendar</button></p>' +
        '<p class="note-sm">Three repeating reminders. Each links back here with your RV.</p></section>' +
      (model ? '<section class="panel"><h2>Manual</h2>' +
        '<p class="note-sm">Look for ' + esc(rv.md) + ', ' + esc(rv.yr) + (model[3] ? '. Years listed: ' + esc(model[3]) : '') + '.</p>' +
        /* link text names no make or model: nothing about the RV goes into a click count */
        (D.urls[model[4]] ? row(D.urls[model[4]], 'Maker\'s manual library', 'Opens the maker\'s site')
          : '<p class="note-sm">We have not found a manual online from this maker. Ask the maker or a dealer.</p>') +
        (warranty ? row(warranty, 'Warranty', 'Opens the maker\'s site') : '') +
        row('manuals/', 'Manuals for your appliances', 'Converter, furnace, fridge, axles and more') + '</section>' : '') + keepHtml(other);
    if (!model) return;
    fillPlans();
    loadRecalls();
  }

  function savePlan() {
    if (!fresh()) return;
    var next = amend(rv, { fp: $('my-plan2').value });
    if (!next || !next.fp) return;
    rv = next;
    write({ myrv: rv });
    drawSpecs();
  }

  function fileOut(text, type, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name;
    a.click();
  }
  function download() {
    fileOut(calendar(rv, new Date()), 'text/calendar', 'my-rv-reminders.ics');
    count('myrv_calendar');
  }

  function toggleJob(b) {
    if (!fresh()) return;
    var log = store.get('myrv-done') || {}, key = b.getAttribute('data-job');
    var job = { key: key, days: +b.getAttribute('data-days') };
    if (current(job, log)) delete log[key]; else log[key] = Date.now();
    write({ 'myrv-done': log });
    var done = current(job, log);
    b.textContent = done ? 'Undo' : 'Done';
    b.setAttribute('aria-label', jobLabel(done, b.getAttribute('aria-label').replace(/^(Done|Undo): /, '')));
    b.parentNode.querySelector('[data-next]').textContent = nextText(job, log);
  }

  /* a reminder's link brings back an RV the phone forgot */
  function adopt(link) {
    rv = withEarly(link);
    if (write({ myrv: rv })) {
      flags.myrv_saved = 1;
      flags.day = flags.day || ymd(new Date());
      count('myrv_returned');
    }
  }
  function takeLink() {
    var link = window.RV_LINK ? fromLink(window.RV_LINK) : null;
    window.RV_LINK = '';
    return link;
  }
  /* a reminder opened in a tab that is already on this page changes only the part after the #, so
     the page does not start again. The script in the head has read that part by now. */
  function relink() {
    var link = takeLink();
    if (!link) return;
    fresh(true);
    if (!rv) { adopt(link); arrive(); }
    else if (forSecond(link, rv, (second() || {}).rv)) swap();
  }

  function boot() {
    var root = $('myrv');
    if (!root) return;
    flags = store.get('myrv-counted') || {};
    rv = valid(store.get('myrv'));
    /* the first RV is damaged or gone and the second is fine: show that one */
    var spare = rv ? null : second();
    if (spare) put(spare, null);
    var linked = takeLink();

    $('my-start').onclick = function () { edit('type'); };
    $('my-file').onchange = function () { loadBackup(this.files[0]); this.value = ''; };
    root.addEventListener('click', function (e) {
      /* stop the site-wide outbound counter: a maker's address names the RV */
      if (e.target.closest('a[target="_blank"]')) e.stopPropagation();
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-change')) edit('type');
      if (b.hasAttribute('data-edit')) edit(b.getAttribute('data-edit'));
      if (b.hasAttribute('data-retry')) loadRecalls();
      if (b.hasAttribute('data-ics')) download();
      if (b.hasAttribute('data-plan')) savePlan();
      if (b.hasAttribute('data-swap')) swap();
      if (b.hasAttribute('data-add')) edit('type', true);
      if (b.hasAttribute('data-backup')) saveBackup();
      if (b.hasAttribute('data-load')) $('my-file').click();
      if (b.hasAttribute('data-drop')) askDrop();
      if (b.hasAttribute('data-yes') && onYes) onYes();
      if (b.hasAttribute('data-no')) { onYes = null; $('my-ask').hidden = true; $('my-keep').querySelector('button').focus(); }
      if (b.hasAttribute('data-own')) ownForm();
      if (b.hasAttribute('data-own-save')) saveOwn();
      if (b.hasAttribute('data-own-cancel')) drawSpecs();
      if (b.hasAttribute('data-job')) toggleJob(b);
      if (b.hasAttribute('data-eq')) tapGear(b.dataset.eq);
    });
    root.addEventListener('change', function (e) { if (e.target.dataset.has || e.target.dataset.pick) pickGear(e.target); });

    root.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && /^own-/.test(e.target.id)) saveOwn();
    });

    window.addEventListener('storage', function () { fresh(true); });
    window.addEventListener('hashchange', relink);
    window.addEventListener('pageshow', function () { fresh(true); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) fresh(true); });

    if (forSecond(linked, rv, (second() || {}).rv)) put(second(), mine());
    /* a link never replaces an RV that is saved */
    if (!rv && linked) {
      adopt(linked);
    } else if (rv && flags.day && flags.day < ymd(new Date())) {
      count('myrv_returned');
    }
    var pick = fromSpecs(window.RV_PICK);
    seen = stored();
    if (rv) showHome(); else showEmpty();
    if (pick) {
      /* a specs link to the RV already saved keeps what the link does not know */
      if (rv && rv.mk === pick.mk && rv.md === pick.md) pick = { mk: rv.mk, md: rv.md, yr: rv.yr, ty: pick.ty || rv.ty, fp: pick.fp || rv.fp, has: rv.has };
      else if (rv && !rv.md && (pick.ty ? TYPES[pick.ty][1] === TYPES[rv.ty][1] : /^toy-hauler/.test(rv.ty))) {
        /* a blank pick.ty is a toy hauler line: only a saved toy hauler may fill it in */
        /* saved by type alone: adding the model keeps what was said about it */
        pick.ty = pick.ty || rv.ty; pick.has = rv.has; pick.n = rv.n;
      } else pick.ty = pick.ty || (rv && rv.md === pick.md ? rv.ty : '');
      edit('model', false, pick);
    }
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
