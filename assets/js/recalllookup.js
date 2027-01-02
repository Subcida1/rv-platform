/* RV recall lookup.
 *
 * WHAT THIS DOES. A recall notice arrives, or an owner wonders whether one covers their unit, and
 * there is no single place to ask. NHTSA holds the data but its public recall endpoint takes a make,
 * a model and a year and not a VIN, and it is United States only. So this decodes the VIN first,
 * then asks. Two federal services do the work and both are called live from this page:
 *   - vPIC (vpic.nhtsa.dot.gov/api) decodes the VIN. Its responses are CORS-open.
 *   - the NHTSA recall API (api.nhtsa.gov) returns the campaigns and complaints. Also CORS-open.
 *
 * THE ONE FACT THIS EXISTS TO GET RIGHT. A motorhome's VIN belongs to the CHASSIS, not the coach.
 * A Winnebago on a Ford E-450 decodes as a FORD with a body class of "Incomplete - Cutaway", and
 * the recalls attached to that VIN are Ford's. The coach builder's campaigns are filed under the
 * coach maker and are reached by make and model instead. Every consumer-side decoder I read either
 * misses this or glosses it, and it is the difference between a useful answer and a false all-clear.
 *
 * WHAT IT DELIBERATELY DOES NOT DO. It does not tell anyone their unit is clear. A campaign list is
 * built from make, model and year; a recall covers a range of VINs, and only the maker can say
 * whether a particular VIN is inside it. The page says that in plain words rather than implying a
 * verdict, and it hands over the maker's own lookup whenever we know it.
 *
 * AND ONE THING ABOUT NHTSA's OWN SPELLINGS. One maker files recalls under several make strings:
 * Jayco appears as JAYCO, JAYCO FIFTH WHEEL and JAYCO TRAVEL TRAILER. Asking under only the first
 * silently misses campaigns, so the make map below lists every spelling a maker actually uses and
 * the tool asks all of them. _data/recalls.json holds that map, and
 * scripts/test-recall-lookup.js holds this file and that one to the same facts.
 *
 * CANADA. Transport Canada has a search form, an Atom feed and an API, and sends no cross-origin
 * header, so a browser cannot query it. Those records are fetched on a schedule
 * into assets/js/recalls-ca.js instead and read from there; if that file is missing the section
 * degrades to a link rather than pretending there is no Canadian data.
 */
(function () {
  'use strict';

  var NHTSA = 'https://api.nhtsa.gov';
  var VPIC = 'https://vpic.nhtsa.dot.gov/api/vehicles';

  /* The maker map, mirrored from _data/recalls.json. `nhtsa` lists the strings NHTSA actually
   * returns for that maker, several for several of them, and `lookup` is the maker's own recall
   * tool where one was verified. */
  var MAKERS = [
    { id: 'airstream', name: 'Airstream', nhtsa: ['AIRSTREAM'] },
    { id: 'alliance', name: 'Alliance RV', nhtsa: ['ALLIANCE RV'] },
    { id: 'american-coach', name: 'American Coach', nhtsa: ['AMERICAN COACH'] },
    { id: 'bigfoot', name: 'Bigfoot', nhtsa: ['BIGFOOT'] },
    { id: 'brinkley', name: 'Brinkley RV', nhtsa: ['BRINKLEY RV'],
      lookup: 'https://www.brinkleyrv.com/service-campaigns/',
      lookupNote: 'Brinkley separates a Recall from a Customer Satisfaction Campaign and a Technical Service Bulletin.' },
    { id: 'coach-house', name: 'Coach House', nhtsa: ['COACH HOUSE'] },
    { id: 'coachmen', name: 'Coachmen', nhtsa: ['COACHMEN'] },
    { id: 'crossroads', name: 'CrossRoads', nhtsa: ['CROSSROADS'] },
    { id: 'cruiser', name: 'Cruiser RV', nhtsa: ['CRUISER', 'CRUISER RV'] },
    { id: 'drv', name: 'DRV', nhtsa: ['DRV'] },
    { id: 'dutchmen', name: 'Dutchmen', nhtsa: ['DUTCHMEN'] },
    { id: 'ember', name: 'Ember RV', nhtsa: ['EMBER RV', 'EMBER'] },
    { id: 'entegra', name: 'Entegra Coach', nhtsa: ['ENTEGRA'] },
    { id: 'escape', name: 'Escape Trailer', nhtsa: ['ESCAPE RV', 'ESCAPE'] },
    { id: 'fleetwood', name: 'Fleetwood', nhtsa: ['FLEETWOOD'] },
    { id: 'forest-river', name: 'Forest River', nhtsa: ['FOREST RIVER', 'FOREST RIVER BUS'],
      lookup: 'https://forestriverinc.com/recall-search',
      lookupNote: 'Forest River states on its own page that a motorized unit must also be checked at the chassis maker.' },
    { id: 'grand-design', name: 'Grand Design', nhtsa: ['GRAND DESIGN'],
      lookup: 'https://www.granddesignrv.com/owners/recalls',
      lookupNote: 'Grand Design publishes a page per campaign, in both the United States and Canadian versions.' },
    { id: 'gulf-stream', name: 'Gulf Stream', nhtsa: ['GULF STREAM'] },
    { id: 'heartland', name: 'Heartland', nhtsa: ['HEARTLAND', 'ALTEC HEARTLAND'] },
    { id: 'highland-ridge', name: 'Highland Ridge', nhtsa: ['HIGHLAND RIDGE', 'HIGHLAND RIDGE TT'] },
    { id: 'host', name: 'Host Campers', nhtsa: ['HOST CAMPERS'] },
    { id: 'intech', name: 'inTech RV', nhtsa: ['INTECH RV', 'INTECH'] },
    { id: 'jayco', name: 'Jayco', nhtsa: ['JAYCO', 'JAYCO FIFTH WHEEL', 'JAYCO TRAVEL TRAILER'] },
    { id: 'keystone', name: 'Keystone RV', nhtsa: ['KEYSTONE', 'KEYSTONE COACHWORKS'],
      lookup: 'https://recalls.keystonerv.com/', lookupNote: 'Keystone looks a unit up by VIN.' },
    { id: 'kz', name: 'KZ RV', nhtsa: ['KZRV', 'KZ-RV', 'K-Z'] },
    { id: 'lance', name: 'Lance Campers', nhtsa: ['LANCE', 'LANCE CAMPER'] },
    { id: 'midwest', name: 'Midwest Automotive Designs', nhtsa: ['MIDWEST AUTOMOTIVE DESIGNS', 'MIDWEST AUTOMOTIVE DESIGN'] },
    { id: 'monaco', name: 'Monaco', nhtsa: ['MONACO', 'MONACO COACH'] },
    { id: 'newmar', name: 'Newmar', nhtsa: ['NEWMAR'],
      lookup: 'https://www.newmarcorp.com/owners/safety-recalls',
      lookupNote: 'Newmar looks a unit up by VIN or by its six-digit coach number.' },
    { id: 'nucamp', name: 'nuCamp RV', nhtsa: ['NUCAMP RV', 'NUCAMP'] },
    { id: 'nexus', name: 'Nexus RV', nhtsa: ['NEXUS RV', 'NEXUS'] },
    { id: 'oliver', name: 'Oliver Travel Trailers', nhtsa: ['OLIVER TRAVEL TRAILERS'] },
    { id: 'open-range', name: 'Open Range', nhtsa: ['OPEN RANGE'] },
    { id: 'outdoors-rv', name: 'Outdoors RV', nhtsa: ['OUTDOORS RV'] },
    { id: 'palomino', name: 'Palomino', nhtsa: ['PALOMINO'] },
    { id: 'pleasure-way', name: 'Pleasure-Way', nhtsa: ['PLEASURE-WAY', 'PLEASURE WAY'] },
    { id: 'prime-time', name: 'Prime Time', nhtsa: ['PRIME TIME'] },
    { id: 'renegade', name: 'Renegade RV', nhtsa: ['RENEGADE RV'] },
    { id: 'shasta', name: 'Shasta', nhtsa: ['SHASTA'] },
    { id: 'starcraft', name: 'Starcraft', nhtsa: ['STARCRAFT RV TT'] },
    { id: 'sunset-park', name: 'Sunset Park RV', nhtsa: ['SUNSET PARK & RV'] },
    { id: 'taxa', name: 'TAXA Outdoors', nhtsa: ['TAXA'] },
    { id: 'thor', name: 'Thor Motor Coach', nhtsa: ['THOR MOTOR COACH', 'THOR'],
      lookup: 'https://www.thormotorcoach.com/vin-lookup', lookupNote: 'Thor Motor Coach looks a unit up by its 17-digit VIN.' },
    { id: 'tiffin', name: 'Tiffin', nhtsa: ['TIFFIN'],
      lookup: 'https://tiffinmotorhomes.com/recall-lookup/', lookupNote: 'Tiffin runs its own recall lookup.' },
    { id: 'triple-e', name: 'Triple E', nhtsa: ['TRIPLE E RV', 'TRIPLE E'] },
    { id: 'leisure-travel', name: 'Leisure Travel Vans', nhtsa: ['LEISURE TRAVEL VANS', 'LEISURE', 'TRIPLE E', 'TRIPLE E RV'] },
    { id: 'viking', name: 'Viking', nhtsa: ['VIKING TRAVEL TRAILERS'] },
    { id: 'winnebago', name: 'Winnebago', nhtsa: ['WINNEBAGO'],
      lookup: 'https://www.winnebago.com/owners/recall-vin-lookup',
      lookupNote: 'Winnebago states on its own page that it does not cover towables, and does not cover the chassis.' },
    { id: 'blue-bird', name: 'Blue Bird', nhtsa: ['BLUE BIRD'] },
    { id: 'ic-bus', name: 'IC Bus', nhtsa: ['IC BUS'] },
    { id: 'thomas-built', name: 'Thomas Built Buses', nhtsa: ['THOMAS BUILT BUSES', 'THOMAS BUILT', 'THOMAS'] }
  ];

  var CAVEAT = {
    modelIsNotVin: 'Recalls apply to certain VINs only, so check your VIN to know if yours is included.',
    noneFound: 'A recall may be filed under another name, so check your VIN.',
    motorhome: 'Your VIN belongs to the chassis, so these are the chassis maker\u2019s recalls. The coach, the house part, is filed separately under the RV maker.'
  };

  /* ---------------- pure helpers, so the test can walk them ---------------- */

  /* Upper-case, strip everything that is not a letter or a digit. */
  function norm(s) {
    return String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  /* The make a reader typed -> the map entry, or null. Tries the canonical name, the id, every
   * NHTSA spelling, then a containment match so "Grand Design RV" finds "Grand Design". */
  function resolveMake(text) {
    var t = norm(text);
    if (!t) return null;
    var i, j, m;
    for (i = 0; i < MAKERS.length; i++) {
      m = MAKERS[i];
      if (norm(m.name) === t || norm(m.id) === t) return m;
      for (j = 0; j < m.nhtsa.length; j++) if (norm(m.nhtsa[j]) === t) return m;
    }
    for (i = 0; i < MAKERS.length; i++) {
      m = MAKERS[i];
      for (j = 0; j < m.nhtsa.length; j++) {
        var a = norm(m.nhtsa[j]);
        if (a.indexOf(t) === 0 || t.indexOf(a) === 0) return m;
      }
    }
    return null;
  }

  /* The make strings to try, in order. A known maker gets every spelling it uses; an unknown one
   * gets what the reader typed, upper-cased, because NHTSA may still hold it. */
  function aliasesFor(text) {
    var m = resolveMake(text);
    if (m) return m.nhtsa.slice();
    var t = String(text == null ? '' : text).trim().toUpperCase();
    return t ? [t] : [];
  }

  /* A decoded vPIC record -> what kind of vehicle this is, and who to ask.
   *   towable  - the VIN is the RV maker's own, so ask under the decoded make
   *   chassis  - an incomplete vehicle or a cutaway: the VIN is the chassis, the coach is elsewhere
   *   vehicle  - a complete vehicle (a van conversion keeps its van VIN, for instance) */
  function branch(d) {
    d = d || {};
    var vt = String(d.VehicleType || '').toUpperCase();
    var bc = String(d.BodyClass || '').toUpperCase();
    var make = String(d.Make || '').trim();
    var model = String(d.Model || '').trim();
    if (vt.indexOf('TRAILER') !== -1) return { kind: 'towable', make: make, model: model };
    if (vt.indexOf('INCOMPLETE') !== -1 || bc.indexOf('INCOMPLETE') !== -1
        || bc.indexOf('CUTAWAY') !== -1 || bc.indexOf('CHASSIS') !== -1) {
      return { kind: 'chassis', make: make, model: model };
    }
    return { kind: 'vehicle', make: make, model: model };
  }

  function enc(s) { return encodeURIComponent(String(s == null ? '' : s)); }

  function recallUrl(make, model, year) {
    return NHTSA + '/recalls/recallsByVehicle?make=' + enc(make)
         + '&model=' + enc(model) + '&modelYear=' + enc(year);
  }
  function complaintUrl(make, model, year) {
    return NHTSA + '/complaints/complaintsByVehicle?make=' + enc(make)
         + '&model=' + enc(model) + '&modelYear=' + enc(year);
  }
  function modelsUrl(make, year) {
    return NHTSA + '/products/vehicle/models?modelYear=' + enc(year)
         + '&make=' + enc(make) + '&issueType=r';
  }
  function makesUrl(year) {
    return NHTSA + '/products/vehicle/makes?modelYear=' + enc(year) + '&issueType=r';
  }
  function decodeUrl(vin) { return VPIC + '/DecodeVinValues/' + enc(vin) + '?format=json'; }

  /* A campaign record -> the six things worth showing, and nothing invented. */
  function formatCampaign(c) {
    c = c || {};
    return {
      campaign: String(c.NHTSACampaignNumber || '').trim(),
      component: String(c.Component || '').trim(),
      summary: String(c.Summary || '').trim(),
      consequence: String(c.Consequence || '').trim(),
      remedy: String(c.Remedy || '').trim(),
      date: String(c.ReportReceivedDate || '').trim(),
      manufacturer: String(c.Manufacturer || '').trim()
    };
  }

  /* WHAT KIND OF HAZARD THIS IS, read out of the record's own words. NHTSA publishes no hazard type,
     so this is a sorting aid and the campaign's own text is always shown. Worst first. */
  var TAGS = [
    { id: 'fire', label: 'fire risk',
      re: /\bfire\b|\bflames?\b|\bburn|\bignit|\boverheat|\bsmoke\b|\bthermal event|\bexplo/i },
    { id: 'poison', label: 'carbon monoxide or shock risk',
      re: /\bcarbon monoxide|\basphyxia|\belectric(al)? shock|\belectrocut/i },
    { id: 'crash', label: 'crash risk',
      re: /\bcrash|\bcollision|\brollover|\bloss of control|\bcontrol of the vehicle/i },
    { id: 'injury', label: 'injury risk',
      re: /\binjur|\bdeaths?\b|\bserious harm|\bfatal/i }
  ];

  /* every hazard a campaign's words name, as indexes into TAGS */
  function hazards(c) {
    var f = formatCampaign(c);
    var hay = [f.component, f.summary, f.consequence].join(' ');
    var out = [];
    for (var i = 0; i < TAGS.length; i++) if (TAGS[i].re.test(hay)) out.push(i);
    return out;
  }
  function rank(c) {
    var h = hazards(c);
    return h.length ? h[0] : TAGS.length;
  }

  /* NHTSA sends DD/MM/YYYY. */
  function niceDate(s) {
    var m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s || '');
    if (!m) return s || '';
    return 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m[2] - 1] + ' ' + Number(m[1]) + ', ' + m[3];
  }

  /* "EQUIPMENT:RECREATIONAL VEHICLE/TRAILER:LPG SYSTEMS" -> "Propane system" */
  function partName(component) {
    var t = String(component || '').split(':').pop().trim().toLowerCase();
    if (!t) return 'Recall';
    if (t === 'lpg systems') return 'Propane system';
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  /* NHTSA model names are all capitals. A word with a digit in it is a code and stays. */
  function titleCase(s) {
    return String(s || '').toLowerCase().replace(/\S+/g, function (w) {
      return /\d/.test(w) || w.length < 3 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1);
    });
  }

  /* A VIN is 17 characters of letters and digits, and I, O and Q are never used. */
  function vinLooksSane(vin) {
    var v = String(vin == null ? '' : vin).trim().toUpperCase();
    return /^[A-HJ-NPR-Z0-9]{17}$/.test(v);
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* What a reader typed -> { vin } or { year, maker, make, model }. */
  function parseQuery(text) {
    var t = String(text == null ? '' : text).trim().replace(/\s+/g, ' ');
    var bare = t.replace(/[ -]/g, '');
    var years = t.split(' ').filter(function (w) { return /^(19|20)\d\d$/.test(w); });
    if (bare.length === 17 && /^[A-Z0-9]+$/i.test(bare) && /\d/.test(bare) && !years.length
        && !(t.indexOf(' ') !== -1 && /[IOQ]/i.test(bare))) {
      return { vin: bare.toUpperCase() };
    }
    /* two year-like words and neither first ("Lance 1995 2020"): do not guess */
    if (years.length > 1 && !/^(19|20)\d\d /.test(t)) return { year: '', maker: null, make: '', model: '', twoYears: true };
    var y = /(^| )((19|20)\d\d)( |$)/.exec(t);
    var year = y ? y[2] : '';
    var words = (y ? t.slice(0, y.index) + ' ' + t.slice(y.index + y[0].length) : t)
      .split(' ').filter(Boolean);
    for (var n = words.length; n > 0; n--) {
      var found = namesTyped(words.slice(0, n).join(' '));
      if (found.maker) {
        return { year: year, maker: found.maker, make: found.maker.name, model: words.slice(n).join(' ') };
      }
    }
    return { year: year, maker: null, make: words[0] || '', model: words.slice(1).join(' ') };
  }

  /* The names that fit what is typed so far, from [make, model] rows. Every typed word must start a
     word of the name, or the whole model name must already be typed, so a floorplan number after
     it ("Passport 2890 RL") still finds Passport. Longest full match first. */
  function matchModels(text, rows) {
    var typed = String(text || '').toUpperCase().split(/\s+/).map(norm)
      .filter(function (w) { return w && !/^(19|20)\d\d$/.test(w) && w !== 'RV'; });
    if (!typed.length) return [];
    var line = ' ' + typed.join(' ') + ' ';
    function words(s) { return s.toUpperCase().split(/\s+/).map(norm).filter(Boolean); }
    var out = [];
    (rows || []).forEach(function (r) {
      var model = words(r[1]), all = words(r[0]).concat(model);
      var whole = line.indexOf(' ' + model.join(' ') + ' ') !== -1
        && (typed.indexOf(words(r[0])[0]) !== -1 || model.join('').length > 3);
      var starts = typed.every(function (t) {
        return all.some(function (w) { return w.indexOf(t) === 0; });
      });
      if (!whole && !starts) return;
      var made = typed.indexOf(words(r[0])[0]) !== -1;
      out.push({ make: r[0], model: r[1], score: (whole ? 1000 + model.join('').length : 0) + (made ? 500 : 0) });
    });
    return out.sort(function (a, b) { return b.score - a.score; });
  }

  /* A recall may be filed under a shorter name than the one typed: "Passport 2890 RL" under
     Passport, "Cougar Half-Ton" under Cougar. Every pair is followed by its shorter model names,
     marked with a third item, and all of them are asked. */
  function withShorter(pairs) {
    var out = pairs.slice(), seen = {};
    pairs.forEach(function (p) { seen[p[0] + '|' + norm(p[1])] = 1; });
    pairs.forEach(function (p) {
      var words = String(p[1]).split(' ').filter(Boolean);
      for (var n = words.length - 1; n > 0; n--) {
        var part = words.slice(0, n).join(' '), k = p[0] + '|' + norm(part);
        if (!seen[k]) { seen[k] = 1; out.push([p[0], part, true]); }
      }
    });
    return out;
  }

  /* ---------------- rendering ---------------- */

  function icon(id) {
    var d = { poison: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>', fire: '<path d="M12 3c1 4 6 5 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 1 1 2 2 3 1-2 1-5 1-8z"/>',
      crash: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.1"/>',
      injury: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>' }[id]
      || '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.1"/>';
    return '<svg class="rc-ic rc-' + (id || 'other') + '" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  }

  function campaignHtml(c) {
    var f = formatCampaign(c);
    var tag = TAGS[rank(c)];
    /* An id per campaign, so one recall is a linkable address. */
    var h = '<article class="panel rc-card" id="c-' + esc(f.campaign) + '">';
    h += '<div class="rc-head">' + icon(tag && tag.id) + '<h3>' + esc(partName(f.component)) + '</h3></div>';
    if (f.summary) h += '<h4>What is wrong</h4><p>' + esc(f.summary) + '</p>';
    if (f.consequence) h += '<h4>What can happen</h4><p>' + esc(f.consequence) + '</p>';
    if (f.remedy) h += '<h4>The fix</h4><p>' + esc(f.remedy) + '</p>';
    h += '<p class="note-sm">Campaign <b>' + esc(f.campaign) + '</b>'
       + (f.date ? ', filed ' + esc(niceDate(f.date)) : '') + '. '
       + '<a class="link" href="https://www.nhtsa.gov/recalls?nhtsaId=' + esc(enc(f.campaign))
       + '" target="_blank" rel="noopener">Read the federal report</a></p>';
    return h + '</article>';
  }

  function canadaHtml(records, tcUrl) {
    var h = '<h2>Canada</h2>';
    h += '<p>Canada runs its own system, and it is worth checking even on a unit bought in the '
       + 'United States, because a model sold in both countries can be recalled in one and not the '
       + 'other. Transport Canada carries one thing NHTSA does not: the motor vehicle safety '
       + 'standard the recall is filed against.</p>';
    if (records && records.length) {
      h += '<div class="panel"><h3>Recent Canadian RV recalls</h3>';
      h += '<ul>';
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        h += '<li>' + esc(r.title) + ' '
           + (r.date ? '(' + esc(r.date) + ') ' : '')
           + '<a class="link" href="' + esc(r.url) + '" target="_blank" rel="noopener">record</a></li>';
      }
      h += '</ul>';
      h += '<p class="note-sm">A snapshot of Transport Canada\u2019s feed, taken when this site was '
         + 'last built. The feed itself is the live version.</p></div>';
    }
    h += '<p class="note-sm">Transport Canada does not let a web page ask its database directly, '
       + 'the way this page asks NHTSA. '
       + '<a class="link" href="' + esc(tcUrl) + '" target="_blank" rel="noopener">Search the '
       + 'Transport Canada database</a> yourself by make, model or year.</p>';
    return h;
  }

  function vinCheckHtml(m) {
    function a(cls, url, label) {
      return '<a class="' + cls + '" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(label) + '</a>';
    }
    var nhtsa = 'https://www.nhtsa.gov/recalls';
    if (!m || !m.lookup) return '<p class="tool-save">' + a('btn btn-primary', nhtsa, 'Check my VIN with NHTSA') + '</p>';
    var own = m.id !== 'winnebago';
    return '<p class="tool-save">'
      + a('btn btn-primary', own ? m.lookup : nhtsa, 'Check my VIN with ' + (own ? m.name : 'NHTSA')) + '</p>'
      + '<p class="body-15">Also check ' + a('link', own ? nhtsa : m.lookup,
          own ? 'NHTSA\u2019s VIN lookup' : 'Winnebago\u2019s lookup, for motorhomes') + '.</p>'
      + (m.lookupNote ? '<p class="note-sm">' + esc(m.lookupNote) + '</p>' : '');
  }

  function twoChecksHtml(year) {
    return '<div class="panel panel-24"><h3>A motorhome needs two checks</h3>'
      + '<svg class="rc-rv" viewBox="0 0 320 130" role="img" aria-label="The house is one maker, the chassis under it is another">'
      + '<path class="rc-house" d="M20 80V58l28-30h40V12h212v68z"/><path class="rc-chassis" d="M14 90h292v12H14z"/>'
      + '<circle cx="68" cy="108" r="17"/><circle cx="246" cy="108" r="17"/></svg>'
      + '<p>' + esc(CAVEAT.motorhome) + '</p>'
      + '<p class="tool-save"><button class="btn btn-primary" type="button" data-rl="coach" data-year="'
      + esc(year) + '">Now check the coach</button></p></div>';
  }

  /* The line under the box, and all a screen reader announces. Zero is never "clear". */
  function statusLine(state) {
    var n = state.campaigns.length;
    return (n ? n + (n === 1 ? ' recall found.' : ' recalls found.')
              : 'No recalls came back. This does not mean yours is clear.')
      + (state.partial ? ' This list may be incomplete.' : '')
      + (state.flagged ? ' The VIN was flagged, so check it.' : '')
      + ' See below.';
  }

  /* render(state) -> HTML: {step:'result', ...} or {step:'error', message}. */
  function render(state) {
    if (!state || state.step === 'idle') return '';

    if (state.step === 'error') {
      return '<div class="panel panel-24" role="alert"><h2 class="rc-h">That did not work</h2>'
           + '<p class="body-15">' + esc(state.message) + '</p></div>';
    }

    if (state.step === 'appliance') {
      return '<div class="panel panel-24" role="alert"><h2 class="rc-h">This lookup checks RVs, not appliances</h2>'
           + '<p class="body-15">Norcold 1200, 1201, 1210 and 1211 refrigerators, and some Dometic refrigerators, have fire recalls. '
           + '<a class="link" href="/guides/rv-refrigerator-not-cooling#why-an-absorption-rv-fridge-must-stay-level">See which ones</a> before you run yours. '
           + 'For any other appliance, search its name on <a class="link" href="https://www.nhtsa.gov/recalls" target="_blank" rel="noopener">NHTSA</a> '
           + 'and with the Consumer Product Safety Commission.</p></div>';
    }

    var d = state.decoded, list = state.campaigns, n = list.length, i;
    var who = [d.year, d.make, d.model].filter(function (x) { return !!x; }).join(' ');
    var h = d.kind === 'chassis' ? twoChecksHtml(d.year) : '';

    h += '<div class="panel panel-24 rc-sum"><h2 class="rc-h">' + esc(who || 'Your RV')
       + (d.kind === 'chassis' ? ' chassis' : '') + '</h2>';
    if (d.shorter && d.shorter.length) h += '<p class="note-sm">Includes recalls filed under ' + esc(d.shorter.join(' and '))
      + ', a shorter name than the one you typed.</p>';
    h += n ? '<p class="rc-count"><b>' + n + '</b> ' + (n === 1 ? 'recall' : 'recalls') + ' filed</p>'
           : '<p class="rc-count">No recalls came back for that ' + (d.kind === 'search' ? 'name as typed' : 'VIN\u2019s make and model') + '.</p>';
    if (state.flagged) h += '<div class="rc-warn">The federal decoder flagged this VIN. Check every character before you trust this list.</div>';
    if (state.partial) h += '<div class="rc-warn"><b>This list may be incomplete.</b> Part of the search did not answer. Try again.</div>';
    var counts = TAGS.map(function () { return 0; });
    for (i = 0; i < n; i++) hazards(list[i]).forEach(function (k) { counts[k]++; });
    for (i = 0; i < TAGS.length; i++) {
      if (counts[i]) h += '<p class="rc-head">' + icon(TAGS[i].id) + '<b>' + counts[i] + ' with ' + TAGS[i].label + '</b></p>';
    }
    if (!n) {
      h += '<p class="body-15">' + (d.kind === 'search'
          ? 'A misspelled name gives the same empty answer, so check the spelling against your title.'
          : 'The maker may file under a slightly different model name, so try your year, make and model in the box above.')
        + '</p>';
    }
    /* NHTSA's own "do not drive" and "park outside" flags, worded as My RV words them. */
    var must = '';
    if (list.some(function (c) { return c.parkIt === true; })) must += ' Do not drive or tow it until the maker confirms your VIN is not included, or the repair is done.';
    if (list.some(function (c) { return c.parkOutSide === true; })) must += ' Park it outside, away from buildings, until the maker confirms your VIN is not included, or the repair is done.';
    if (must) h += '<div class="rc-warn" role="alert"><b>A recall here carries a federal warning.</b>' + must + '</div>';
    h += '<div class="rc-warn"><b>This does not mean yours is ' + (n ? 'included' : 'clear') + '.</b> '
       + esc(n ? CAVEAT.modelIsNotVin : CAVEAT.noneFound) + '</div>';
    h += vinCheckHtml(state.maker);
    if (state.complaints && state.complaints.length) {
      h += '<p class="note-sm">' + state.complaints.length + ' owner complaints are also on file. '
         + 'A complaint is an owner\u2019s report, not a finding.</p>';
    }
    h += '</div>';
    if (!n) return h;

    h += '<h2>Worst first</h2><p class="note-sm">Sorted by us from the words in each report.</p>';
    var sorted = list.slice().sort(function (a, b) { return rank(a) - rank(b); });
    for (i = 0; i < n; i++) h += campaignHtml(sorted[i]);

    /* A RECALL IS DEALER WORK, AND THE READER MAY NOT HAVE A DEALER (quick wins #17, 2026-10-16).
       49 USC 30120(g) sets the age limits on the free repair. Only shown when there are recalls. */
    h += '<div class="panel panel-24"><h3>What to do</h3><ol>'
       + '<li>Read the federal report for anything you must not do until it is fixed, such as driving it or using an appliance, and follow it.</li>'
       + '<li>Check your VIN with the maker.</li>'
       + '<li>Call a dealer and give them the campaign number.</li>'
       + '<li>Get it fixed. A recall is repaired by a dealer, and the fix is usually free to the owner. '
       + 'It may not be if the first buyer bought it more than 15 calendar years before the recall notice (5 for tires).</li></ol>'
       + '<p class="body-15">No dealer nearby, or it cannot be driven there? <a class="link" href="/directory/">The RV service '
       + 'directory</a> lists mobile technicians and service centers by state.</p></div>';
    return h;
  }

  /* ---------------- the network half, browser only ---------------- */

  function getJson(url) {
    return fetch(url, { headers: { Accept: 'application/json' } }).then(function (r) {
      if (r.ok) return r.json();
      /* NHTSA answers "nothing filed" with HTTP 400 and an empty result list. */
      if (r.status === 400) {
        return r.json().then(function (d) {
          if (d && d.results && !d.results.length) return d;
          throw new Error('HTTP 400');
        });
      }
      throw new Error('HTTP ' + r.status);
    });
  }

  /* Asks EVERY [make, model] pair and merges by campaign number. Stopping at the first that answers
     misses recalls filed under a maker's other names. If some requests fail, `partial` is set; if they
     fail and nothing came back, that is an error, never "no recalls". */
  function askAll(pairs, year) {
    var failed = null;
    function list(url) {
      return getJson(url).then(function (d) { return (d && d.results) || []; });
    }
    return Promise.all(pairs.map(function (p) {
      return list(recallUrl(p[0], p[1], year)).catch(function (e) { failed = e; return []; });
    })).then(function (lists) {
      /* typed names come first in `pairs`, so anything new after them came from a shorter name */
      var seen = {}, campaigns = [], shorter = [];
      lists.forEach(function (l, i) {
        l.forEach(function (c) {
          if (seen[c.NHTSACampaignNumber]) return;
          seen[c.NHTSACampaignNumber] = 1; campaigns.push(c);
          if (pairs[i][2] && shorter.indexOf(pairs[i][1]) === -1) shorter.push(pairs[i][1]);
        });
      });
      if (failed && !campaigns.length) throw failed;
      return Promise.all(pairs.map(function (p) {
        return list(complaintUrl(p[0], p[1], year)).catch(function () { return []; });
      })).then(function (c) {
        var had = {};
        return { campaigns: campaigns, partial: !!failed, shorter: shorter,
          complaints: c.reduce(function (a, b) { return a.concat(b); }, []).filter(function (x) {
            if (!x.odiNumber) return true;
            if (had[x.odiNumber]) return false;
            return (had[x.odiNumber] = true);
          }) };
      });
    });
  }

  /* An unknown maker may be two or three words ("Holiday Rambler"), so every split is asked. */
  function pairsFor(q) {
    if (q.maker) return q.maker.nhtsa.map(function (a) { return [a, q.model]; });
    var words = (q.make + ' ' + q.model).split(' '), pairs = [];
    for (var n = 1; n < words.length && n <= 3; n++) {
      pairs.push([words.slice(0, n).join(' ').toUpperCase(), words.slice(n).join(' ')]);
    }
    return pairs;
  }

  /* The names NHTSA files this make's recalls under, for one model year. */
  function modelsFor(make, year) {
    return Promise.all(aliasesFor(make).map(function (a) {
      return getJson(modelsUrl(a, year)).then(function (d) {
        return ((d && d.results) || []).map(function (r) { return r.model; });
      }).catch(function () { return []; });
    })).then(function (lists) {
      var seen = {};
      lists.forEach(function (l) { l.forEach(function (m) { if (m) seen[m] = 1; }); });
      return Object.keys(seen).sort();
    });
  }

  /* What a reader typed: only a whole name counts, so "Coach" is not Coach House. */
  function namesTyped(text) {
    var m = resolveMake(text), t = norm(text);
    if (m && (norm(m.name) === t || norm(m.id) === t || m.nhtsa.some(function (a) { return norm(a) === t; }))) {
      return { maker: m, aliases: m.nhtsa.slice() };
    }
    return { maker: null, aliases: [String(text).trim().toUpperCase()] };
  }

  /* Appliance makers. NHTSA's vehicle list answers "nothing" for them, which reads as an all-clear. */
  var APPLIANCE = /\b(norcold|dometic)/i;

  function boot() {
    var out = document.getElementById('rl-result');
    var input = document.getElementById('rl-q');
    if (!out || !input) return;
    var drop = document.getElementById('rl-list');
    var hint = document.getElementById('rl-hint');
    var clear = document.getElementById('rl-clear');
    var run = 0, typing = 0, options = [], active = -1, models = {};

    function showError(message) { out.innerHTML = render({ step: 'error', message: message }); }
    function working() { out.innerHTML = '<div class="panel panel-24"><p class="body-15">Asking NHTSA.</p></div>'; }
    function failed(mine) {
      return function (e) {
        if (mine === run) showError('The lookup failed: ' + (e && e.message ? e.message : String(e))
          + '. The federal services are sometimes slow, so try again.');
      };
    }

    /* THE RESULT IS AN ADDRESS. A VIN goes after # so it can be shared and is never sent to us. */
    function setUrl(vin) {
      if (typeof history === 'undefined' || !history.replaceState) return;
      try {
        history.replaceState(null, '', location.pathname + (vin ? '#vin=' + encodeURIComponent(vin) : ''));
      } catch (e) { /* a file:// page cannot rewrite its URL */ }
    }

    /* Sent before setUrl() puts the VIN in the address. Never add the VIN, make or model here. */
    function trackResult() {
      if (window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'rv-recall-lookup', page: location.pathname });
    }

    function show(state, vin) {
      out.innerHTML = render(state);
      var n = state.campaigns.length;
      hint.textContent = statusLine(state);
      trackResult();
      setUrl(vin);
    }

    function search(q) {
      var mine = ++run;
      working();
      askAll(withShorter(pairsFor(q)), q.year).then(function (res) {
        if (mine !== run) return;
        show({ step: 'result',
          decoded: { make: q.maker ? q.maker.name : titleCase(q.make), model: titleCase(q.model), year: q.year, kind: 'search',
            shorter: res.shorter.map(titleCase) },
          maker: q.maker, campaigns: res.campaigns, complaints: res.complaints, partial: res.partial }, '');
      }).catch(failed(mine));
    }

    function decode(vin) {
      var mine = ++run; /* first, so a bad VIN also cancels a search still running */
      if (!vinLooksSane(vin)) {
        showError('A VIN never contains the letters I, O or Q. Check for a 1 or a 0.');
        return;
      }
      working();
      getJson(decodeUrl(vin)).then(function (d) {
        var row = (d && d.Results && d.Results[0]) || {};
        var b = branch(row);
        var year = String(row.ModelYear || '').trim();
        if (mine !== run) return;
        if (!b.model || !year) {
          showError('The federal decoder returned no model or model year for that VIN. Type your year, make and model in the box above instead.');
          return;
        }
        var maker = resolveMake(b.make);
        var pairs = aliasesFor(b.make).map(function (a) { return [a, b.model]; });
        return askAll(pairs, year).then(function (res) {
          if (mine !== run) return;
          show({ step: 'result',
            decoded: { make: maker ? maker.name : titleCase(b.make), model: titleCase(b.model), year: year, kind: b.kind },
            maker: maker, campaigns: res.campaigns, complaints: res.complaints, partial: res.partial,
            flagged: String(row.ErrorCode || '0') !== '0' }, vin);
        });
      }).catch(failed(mine));
    }

    function close() {
      options = []; active = -1;
      drop.hidden = true; drop.innerHTML = '';
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }

    function open(list) {
      options = list.slice(0, 8); active = -1;
      if (!options.length) { close(); return; }
      drop.innerHTML = options.map(function (o, i) {
        return '<div class="srch-opt" role="option" aria-selected="false" id="rl-opt-' + i + '" data-i="' + i + '">' + esc(o.label) + '</div>';
      }).join('');
      drop.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      input.removeAttribute('aria-activedescendant');
    }

    function highlight(i) {
      var els = drop.querySelectorAll('.srch-opt');
      if (!els.length) return;
      active = (i + els.length) % els.length;
      for (var k = 0; k < els.length; k++) els[k].setAttribute('aria-selected', k === active ? 'true' : 'false');
      input.setAttribute('aria-activedescendant', els[active].id);
      els[active].scrollIntoView({ block: 'nearest' });
    }

    function suggest() {
      var mine = ++typing, text = input.value, q = parseQuery(text);
      active = -1; /* typing drops the highlight, so Enter searches what was typed */
      var lit = drop.querySelector('[aria-selected="true"]');
      if (lit) lit.setAttribute('aria-selected', 'false');
      input.removeAttribute('aria-activedescendant');
      clear.hidden = !text;
      hint.textContent = '';
      if (q.twoYears) { close(); hint.textContent = 'Put the model year first, like 2020 Lance 1995.'; return; }
      if (q.vin) { close(); hint.textContent = 'That is a VIN. Press Search.'; return; }
      var bare = text.trim();
      if (bare.length > 7 && bare.indexOf(' ') === -1 && /\d/.test(bare) && /[a-z]/i.test(bare)) {
        close(); hint.textContent = 'VIN: ' + bare.length + ' of 17 characters.'; return;
      }
      if (!q.make) { close(); if (q.year) hint.textContent = 'Now type the make or model.'; return; }
      var year = q.year ? q.year + ' ' : '';
      var ours = matchModels(text, window.RV_MODELS).map(function (r) {
        var full = year + r.make + ' ' + r.model;
        var maker = resolveMake(r.make) || { name: r.make, nhtsa: [r.make.toUpperCase()] };
        return { label: full, fill: full + (q.year ? '' : ' '), needYear: !q.year,
          q: q.year ? { year: q.year, maker: maker, make: maker.name, model: r.model } : null };
      });
      var want = norm(q.make + q.model);
      var makes = MAKERS.filter(function (m) { return !q.model && norm(m.name).indexOf(want) === 0; })
        .map(function (m) { return { label: year + m.name, fill: year + m.name + ' ' }; });
      open(makes.slice(0, 2).concat(ours));
      if (!q.year || !q.maker) return;
      var key = q.year + ' ' + q.make;
      if (!models[key]) models[key] = modelsFor(q.make, q.year);
      models[key].then(function (list) {
        if (!list.length) delete models[key]; /* a failed fetch is asked again */
        if (mine !== typing || active >= 0) return;
        var have = norm(q.model);
        var filed = list.filter(function (m) {
          return norm(m).indexOf(have) !== -1 || (have.indexOf(norm(m)) === 0 && norm(m).length > 2);
        }).map(function (m) {
          var full = year + q.make + ' ' + titleCase(m);
          return { label: full, fill: full, q: { year: q.year, maker: q.maker, make: q.make, model: m } };
        });
        var seen = {};
        filed.forEach(function (o) { seen[norm(o.q.model)] = 1; });
        var rest = ours.filter(function (o) { return !(o.q.maker.id === q.maker.id && seen[norm(o.q.model)]); });
        /* filed names first; typed past a name, the longest is the closest */
        if (have) filed.sort(function (a, b) { return b.q.model.length - a.q.model.length; });
        open(filed.concat(rest));
      });
    }

    function pick(o) {
      input.value = o.fill;
      clear.hidden = false;
      close();
      if (o.q) { ++typing; input.blur(); search(o.q); return; }
      input.focus();
      if (o.needYear) { ++typing; hint.textContent = 'Add the model year, like 2021.'; return; }
      suggest();
      if (!parseQuery(o.fill).year) hint.textContent = 'Add the model year, like 2021.';
    }

    function submit() {
      var q = parseQuery(input.value);
      ++typing; close(); hint.textContent = '';
      if (q.vin) { input.blur(); decode(q.vin); return; }
      if (APPLIANCE.test(input.value)) { ++run; input.blur(); out.innerHTML = render({ step: 'appliance' }); return; }
      if (q.twoYears) { hint.textContent = 'Put the model year first, like 2020 Lance 1995.'; return; }
      if (!q.year || !q.make || !q.model) {
        hint.textContent = 'Type a model year, a make and a model, like 2021 Jayco Eagle. Or all 17 characters of your VIN.';
        return;
      }
      input.blur();
      search(q);
    }

    input.addEventListener('input', suggest);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        highlight(active < 0 && e.key === 'ArrowUp' ? -1 : active + (e.key === 'ArrowDown' ? 1 : -1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (active >= 0) pick(options[active]); else submit();
      } else if (e.key === 'Escape') close();
    });
    input.addEventListener('blur', close);
    /* mousedown, so the box does not lose focus before the choice registers */
    drop.addEventListener('mousedown', function (e) { e.preventDefault(); });
    drop.addEventListener('click', function (e) {
      var o = e.target.closest('.srch-opt');
      if (o) pick(options[Number(o.getAttribute('data-i'))]);
    });
    clear.addEventListener('click', function () {
      input.value = ''; ++run; out.innerHTML = ''; setUrl('');
      input.focus(); suggest();
    });
    document.getElementById('rl-go').addEventListener('click', submit);
    out.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-rl="coach"]');
      if (!b) return;
      input.value = b.getAttribute('data-year') + ' ';
      input.focus();
      input.scrollIntoView({ block: 'center' });
      suggest();
    });

    /* The Canada block is static on the page, so it is filled once, from the snapshot. */
    var ca = document.getElementById('rl-canada');
    if (ca) {
      ca.innerHTML = canadaHtml(window.RV_CA_RECALLS || [],
        'https://wwwapps.tc.gc.ca/Saf-Sec-Sur/7/VRDB-BDRV/search-recherche/menu.aspx?lang=eng');
    }

    /* Arriving with #vin= (or an older ?vin=) runs the lookup. */
    var m = /vin=([A-Za-z0-9]+)/.exec(location.hash || location.search);
    if (m && vinLooksSane(m[1])) {
      input.value = m[1].toUpperCase();
      clear.hidden = false;
      decode(input.value);
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', boot);
  }
  /* My RV (/my-rv) reuses the lookup itself. */
  if (typeof window !== 'undefined') {
    window.RVRecall = { resolveMake: resolveMake, aliasesFor: aliasesFor, getJson: getJson,
      recallUrl: recallUrl, modelsFor: modelsFor, formatCampaign: formatCampaign };
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      getJson: getJson, modelsFor: modelsFor,
      resolveMake: resolveMake, aliasesFor: aliasesFor, branch: branch,
      recallUrl: recallUrl, complaintUrl: complaintUrl, modelsUrl: modelsUrl,
      makesUrl: makesUrl, decodeUrl: decodeUrl, formatCampaign: formatCampaign,
      rank: rank, statusLine: statusLine, askAll: askAll, pairsFor: pairsFor, niceDate: niceDate, partName: partName, parseQuery: parseQuery, campaignHtml: campaignHtml,
      vinLooksSane: vinLooksSane, render: render, canadaHtml: canadaHtml,
      matchModels: matchModels, withShorter: withShorter,
      MAKERS: MAKERS, TAGS: TAGS, CAVEAT: CAVEAT
    };
  }
})();
