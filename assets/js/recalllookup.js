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
 * the tool tries each until one answers. _data/recalls.json holds that map, and
 * scripts/test-recall-lookup.js holds this file and that one to the same facts.
 *
 * CANADA. Transport Canada publishes recalls as a search form and an Atom feed and sends no
 * cross-origin header at all, so a browser cannot query it. Those records are fetched on a schedule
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
      lookupNote: 'Winnebago states on its own page that it does not cover towables, and does not cover the chassis.' }
  ];

  var CAVEAT = {
    modelIsNotVin: 'This is a list for a make, a model and a year. A recall covers a range of VINs, and the only way to know whether yours is inside that range is to check the VIN with the maker. Treat this as a screen, not as a clearance.',
    motorhome: 'This VIN belongs to the chassis, so the recalls below are the chassis maker\u2019s. The coach builder files its own campaigns against the coach make, and those are found by pressing Start over and searching by year, make and model rather than by this VIN.',
    towable: 'This VIN is the trailer\u2019s own, assigned by the maker that built it, so the recalls below are the ones filed against your unit\u2019s make and model.'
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

  /* WHAT KIND OF HAZARD THIS IS, read out of the record's own words.
   *
   * WHY IT IS WORTH DOING. A list of twenty campaigns in the order NHTSA returns them is not something a
   * person can act on; the question they actually have is "is any of this a fire, or a brake". NHTSA does
   * not publish a hazard type, but it publishes the component and a consequence sentence, and both say
   * plainly what the failure is. These are the same tags RvCrunch derives from the same text, and the
   * patterns are the ones that site publishes.
   *
   * WHAT IT IS NOT. It is a reading of the text, not a classification by the agency, and it can be wrong at
   * the edges: a summary that says "the bracket may crack, and a cracked bracket could increase the risk
   * of a crash" gets both tags, which is correct, while a summary that mentions fire only to say there is
   * none would be tagged anyway. The tag is a sorting aid and the page says so; the campaign text is
   * always shown underneath it. */
  var TAGS = [
    { id: 'fire', label: 'Fire risk',
      re: /\bfire\b|\bflames?\b|\bburn|\bignit|\boverheat|\bsmoke\b|\bthermal event/i },
    { id: 'crash', label: 'Crash risk',
      re: /\bcrash|\bcollision|\brollover|\bloss of control|\bcontrol of the vehicle/i },
    { id: 'injury', label: 'Injury',
      re: /\binjur|\bdeath\b|\bdeath(s)?\b|\bserious harm|\bfatal/i },
    { id: 'brake', label: 'Brakes',
      re: /\bbrake|\bcaliper|\bdrum\b|\bsurge\b/i },
    { id: 'axle', label: 'Axle and suspension',
      re: /\baxle|\bsuspension|\bspring\b|\bhub\b|\bwheel|\bshackle|\bequalizer\b|\bU-?bolt/i },
    { id: 'tire', label: 'Tires',
      re: /\btires?\b|\btread\b|\bsidewall/i },
    { id: 'propane', label: 'Propane',
      re: /\bpropane|\bLP[- ]?gas|\bLPG\b|\bgas leak|\bregulator\b|\bcooktop|\bfurnace\b/i },
    { id: 'electrical', label: 'Electrical',
      re: /\belectrical|\bshort circuit|\bwires?\b|\bwiring|\bharness|\bbattery|\bconverter|\binverter|\bsolar\b|\b12[- ]?volt|\bcircuit breaker/i },
    { id: 'co', label: 'Carbon monoxide',
      re: /\bcarbon monoxide|\bCO (?:alarm|detector|poisoning)/i },
    { id: 'structure', label: 'Structure',
      re: /\bcrack|\bfracture|\bdetach|\bseparat|\bstructural|\bcollapse|\bweld\b|\bdeform/i },
    { id: 'slide', label: 'Slide-outs',
      re: /\bslide[- ]?outs?\b|\bslide room|\bSchwintek\b/i },
    { id: 'water', label: 'Water and plumbing',
      re: /\bwater (?:leak|line|heater|tank|pump)|\bplumbing|\bPEX\b|\bfreshwater\b|\bplumb/i },
    { id: 'hitch', label: 'Hitch and coupler',
      re: /\bhitch|\bcoupler|\bweight.distribut|\btongue weight|\bW\.?D\.? hitch/i },
    { id: 'rating', label: 'Weight rating and labels',
      re: /\bweight rating|\bGVWR\b|\bGAWR\b|\bpayload\b|\bplacard|\bcertification label|\bcompliance label/i }
  ];

  /* The tags a campaign carries, from its component and its own sentences. Component is read too because
   * NHTSA files it in a structured taxonomy, e.g. "EQUIPMENT:RECREATIONAL VEHICLE/TRAILER:LPG SYSTEMS". */
  function tagsFor(c) {
    var f = (typeof c === 'string') ? { component: '', summary: '', consequence: c } : formatCampaign(c);
    var hay = [f.component, f.summary, f.consequence].join(' ');
    var out = [];
    for (var i = 0; i < TAGS.length; i++) {
      if (TAGS[i].re.test(hay)) out.push(TAGS[i].id);
    }
    return out;
  }

  function tagLabel(id) {
    for (var i = 0; i < TAGS.length; i++) if (TAGS[i].id === id) return TAGS[i].label;
    return id;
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

  /* ---------------- rendering ---------------- */

  /* Plain text, never a pill. On this site a rounded tinted pill reads as a button, so a tag that is not
   * clickable must not wear one. The filter controls below are buttons and do. */
  function tagLine(ids) {
    var out = [];
    for (var i = 0; i < ids.length; i++) out.push(tagLabel(ids[i]));
    return out.join(', ');
  }

  function campaignHtml(c) {
    var f = formatCampaign(c);
    var tags = tagsFor(c);
    /* An id per campaign, so one recall is a linkable address: /tools/rv-recall-lookup#c-21V685000.
     * That is the honest version of a page per recall, on a static site, without publishing thousands of
     * thin pages that all say the same four fields. */
    var h = '<div class="panel" id="c-' + esc(f.campaign) + '" data-tags="' + esc(tags.join(' ')) + '">';
    if (tags.length) h += '<p class="note-sm mb-10">' + esc(tagLine(tags)) + '</p>';
    h += '<h3>' + esc(f.component || 'Recall') + '</h3>';
    h += '<p class="body-15">' + esc(f.summary) + '</p>';
    if (f.consequence) h += '<p class="body-15"><b>Risk</b>: ' + esc(f.consequence) + '</p>';
    if (f.remedy) h += '<p class="body-15"><b>Remedy</b>: ' + esc(f.remedy) + '</p>';
    h += '<p class="note-sm">Campaign <b>' + esc(f.campaign) + '</b>'
       + (f.date ? ', filed ' + esc(f.date) : '')
       + (f.manufacturer ? ', ' + esc(f.manufacturer) : '') + '. '
       + '<a class="link" href="' + esc(NHTSA + '/recalls') + '" target="_blank" rel="noopener">'
       + 'NHTSA recalls</a>, where the campaign number finds the full report.</p>';
    h += '</div>';
    return h;
  }

  function makerLookupHtml(m) {
    if (!m || !m.lookup) return '';
    return '<p class="note-sm">' + esc(m.name) + ' runs its own lookup: '
         + '<a class="link" href="' + esc(m.lookup) + '" target="_blank" rel="noopener">'
         + esc(m.name) + ' recall lookup</a>. ' + esc(m.lookupNote || '') + '</p>';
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
    h += '<p class="note-sm">Transport Canada publishes no query interface and sends no '
       + 'cross-origin header, so this page cannot ask it the way it asks NHTSA. '
       + '<a class="link" href="' + esc(tcUrl) + '" target="_blank" rel="noopener">Search the '
       + 'Transport Canada database</a> yourself by make, model or year.</p>';
    return h;
  }

  /* render(state) -> HTML. States the page actually reaches:
   *   {step:'vin'}                 the entry point
   *   {step:'result', ...}         a decoded VIN with campaigns
   *   {step:'error', message}      something failed, said plainly
   */
  function render(state) {
    state = state || { step: 'vin' };

    if (state.step === 'error') {
      return '<div class="panel panel-24"><h2 class="form-legend">That did not work</h2>'
           + '<p class="body-15">' + esc(state.message) + '</p>'
           + '<p class="note-sm">The two services this asks are federal and free, and one of them '
           + 'is occasionally slow. Trying again usually settles it.</p>'
           + '<p class="tool-save"><button class="btn btn-secondary btn-sm" type="button" '
           + 'data-rl="reset">Start over</button></p></div>';
    }

    if (state.step === 'result') {
      var h = '<div class="panel panel-24">';
      var who = [state.decoded.make, state.decoded.model, state.decoded.year]
        .filter(function (x) { return !!x; }).join(' ');
      h += '<h2 class="form-legend">' + esc(who || 'Your unit') + '</h2>';
      if (state.decoded.kind === 'chassis') {
        h += '<p class="body-15"><b>' + esc(state.decoded.make) + ' '
           + esc(state.decoded.model) + '</b> is the chassis'
           + (state.decoded.vinType ? ', decoded by the federal VIN service as ' + esc(state.decoded.vinType) : '')
           + '.</p>';
        h += '<p class="body-15">' + esc(CAVEAT.motorhome) + '</p>';
      } else if (state.decoded.kind === 'towable') {
        h += '<p class="body-15">' + esc(CAVEAT.towable) + '</p>';
      }
      if (state.decoded.kind === 'search' && !state.campaigns.length) {
        h += '<p class="body-15"><b>No recalls came back for that name as typed.</b></p>';
      } else h += '<p class="body-15"><b>' + String(state.campaigns.length) + '</b> '
         + (state.campaigns.length === 1 ? 'recall is' : 'recalls are')
         + ' filed against this make, model and year'
         + (state.askedAs ? ' (asked as ' + esc(state.askedAs) + ')' : '') + '.</p>';
      h += makerLookupHtml(state.maker);
      h += '<p class="note-sm">' + esc(CAVEAT.modelIsNotVin) + '</p>';
      h += '<p class="tool-save"><button class="btn btn-secondary btn-sm" type="button" '
         + 'data-rl="reset">Start over</button></p></div>';

      /* A RECALL IS DEALER WORK, AND THE READER MAY NOT HAVE A DEALER (quick wins #17,
         2026-10-16). NHTSA's own guidance is to contact your local dealership. The fix is
         usually free (49 USC 30120(g) sets the age limits); the directory is where a reader with no local dealer, or a unit
         that cannot be driven, finds somebody. Shown only when there are campaigns: a CTA on
         an empty result would be selling a service rather than answering a question. */
      if (state.campaigns.length) {
        h += '<div class="panel panel-24"><h3>Getting the work done</h3>'
           + '<p class="body-15">A recall is repaired by a dealer, and the fix is usually free to '
           + 'the owner. Federal law does not require a free repair if the first buyer bought the '
           + 'vehicle or replacement equipment more than 15 calendar years before the recall notice '
           + '(5 for tires). Get a safety recall fixed either way. If the dealer you would use is '
           + 'far away, or the unit cannot be driven there, <a class="link" href="/directory/">the RV service '
           + 'directory</a> lists mobile technicians and service centers by state.</p></div>';
      }

      /* The hazard summary. Four campaigns in NHTSA's order is not something a reader can act on; the
       * question is which one is the fire. The buttons are also the filter, and they hide campaigns
       * rather than re-rendering, so nothing is lost by looking. */
      if (state.campaigns.length) {
        var counts = {}, order = [], k, j;
        for (k = 0; k < state.campaigns.length; k++) {
          var t = tagsFor(state.campaigns[k]);
          for (j = 0; j < t.length; j++) {
            if (!counts[t[j]]) { counts[t[j]] = 0; order.push(t[j]); }
            counts[t[j]]++;
          }
        }
        if (order.length) {
          h += '<div class="panel panel-24"><h3>What kinds of hazard these are</h3>';
          h += '<p class="note-sm mb-10">Read out of each record\u2019s own text rather than classified '
             + 'by NHTSA, so it is a sorting aid and not a verdict. Pick one to show only those.</p>'
             + '<div class="flex gap sp-10 flex-wrap">';
          for (j = 0; j < order.length; j++) {
            h += '<button class="btn btn-secondary btn-sm" type="button" data-rl="filter" '
               + 'aria-pressed="false" data-rl-tag="' + esc(order[j]) + '">'
               + esc(tagLabel(order[j])) + ' (' + counts[order[j]] + ')</button>';
          }
          /* Show-all starts pressed because that is the state the list is in when it renders. */
          h += '<button class="btn btn-secondary btn-sm" type="button" data-rl="filter" '
             + 'aria-pressed="true" data-rl-tag="">Show all ' + state.campaigns.length + '</button>';
          h += '</div></div>';
        }
      }

      if (!state.campaigns.length) {
        h += '<div class="panel"><p class="body-15">'
           + (state.decoded.kind === 'search'
              ? 'A misspelling or a floorplan number gives the same empty answer. Press Start over, check the spelling against your title and leave off the floorplan number. The suggestions are not always complete.'
              : 'No campaigns came back for that combination. The maker may file under a slightly different model name, so try the year, make and model search.')
           + ' This is not a clearance.</p></div>';
      }
      for (var i = 0; i < state.campaigns.length; i++) h += campaignHtml(state.campaigns[i]);

      if (state.complaints && state.complaints.length) {
        h += '<div class="panel"><h3>Owner complaints on file</h3>'
           + '<p class="body-15">' + String(state.complaints.length)
           + ' complaints against this make, model and year. A complaint is an owner\u2019s report and '
           + 'not a finding, but a cluster of them is what a recall is sometimes made of.</p></div>';
      }
      return h;
    }

    /* step 'vin' */
    return '<div class="panel panel-24">'
         + '<h2 class="form-legend">What is your VIN?</h2>'
         + '<div class="field">'
         + '<label for="rl-vin">Your VIN, all 17 characters<span class="req">*</span></label>'
         + '<input id="rl-vin" name="rl-vin" type="text" maxlength="17" autocomplete="off" '
         + 'spellcheck="false" placeholder="1FDXE4FS0KDC00000" '
         + 'aria-describedby="rl-vin-help rl-result">'
         + '<p id="rl-vin-help" class="muted"><b>How to get it:</b> it is on the sticker in the '
         + 'driver\u2019s door jamb on a motorhome, on the front of the trailer frame near the tongue '
         + 'on a towable, and on the certification label carrying the weight ratings in both cases. '
         + 'It is 17 characters and never contains the letters I, O or Q. It is decoded by the '
         + 'federal VIN service, and nothing is sent anywhere except to that service and to NHTSA.'
         + '</p></div>'
         + '<button class="btn btn-primary" type="button" data-rl="decode">Look it up</button>'
         + '</div>' + modelFormHtml();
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

  /* Ask under each spelling the maker uses and stop at the first that answers with anything. */
  /* Asks each name the maker files under until one has recalls. A request that fails is
     remembered and thrown if nothing else answers with recalls: an unanswered question is
     not "no recalls". */
  function tryAliases(aliases, model, year) {
    var i = 0, failed = null;
    function complaints(make) {
      return getJson(complaintUrl(make, model, year))
        .then(function (d) { return (d && d.results) || []; })
        .catch(function () { return []; });
    }
    function next() {
      if (i >= aliases.length) {
        if (failed) return Promise.reject(failed);
        if (!aliases.length) return Promise.resolve({ campaigns: [], complaints: [], askedAs: null });
        return complaints(aliases[0]).then(function (c) {
          return { campaigns: [], complaints: c, askedAs: null };
        });
      }
      var make = aliases[i++];
      return getJson(recallUrl(make, model, year)).then(function (d) {
        var campaigns = (d && d.results) || [];
        if (!campaigns.length) return next();
        return complaints(make).then(function (c) {
          return { campaigns: campaigns, complaints: c, askedAs: make };
        });
      }, function (e) { failed = e; return next(); });
    }
    return next();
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

  function modelFormHtml() {
    return '<div class="panel panel-24">'
      + '<h2 class="form-legend">Or search by year, make and model</h2>'
      + '<p class="muted">Use this for the coach on a motorhome, or when you do not have the VIN. '
      + 'The model year is on your registration or title, and the make and model are usually on those too.</p>'
      + '<div class="field"><label for="rl-year">Model year</label>'
      + '<input id="rl-year" type="text" inputmode="numeric" maxlength="4" placeholder="2021"></div>'
      + '<div class="field"><label for="rl-make">Make</label>'
      + '<input id="rl-make" type="text" list="rl-makes" autocomplete="off" placeholder="Winnebago">'
      + '<datalist id="rl-makes">' + MAKERS.map(function (m) {
          return '<option value="' + esc(m.name) + '"></option>';
        }).join('') + '</datalist></div>'
      + '<div class="field"><label for="rl-model">Model</label>'
      + '<input id="rl-model" type="text" list="rl-models" autocomplete="off" placeholder="View">'
      + '<datalist id="rl-models"></datalist>'
      + '<p class="muted">Once the year and make are filled in, this box suggests some of the models '
      + 'NHTSA has recalls filed under.</p></div>'
      + '<p id="rl-search-msg" class="body-15" role="alert"></p>'
      + '<button class="btn btn-primary" type="button" data-rl="search">Search recalls</button>'
      + '</div>';
  }

  function boot() {
    var out = document.getElementById('rl-result');
    if (!out) return;
    var vinInput = document.getElementById('rl-vin');
    var busy = false;

    function showError(message) { out.innerHTML = render({ step: 'error', message: message }); }

    /* THE RESULT IS AN ADDRESS. A lookup that cannot be linked is a lookup somebody has to repeat, and a
     * recall is exactly the thing people send to each other. So the VIN goes in the query string once the
     * answer is on screen, and arriving with ?vin= runs the lookup without anybody typing. The VIN is the
     * reader's own and it is already public on the front of their trailer; it goes nowhere except to the
     * two federal services either way. */
    function setUrl(vin) {
      if (typeof history === 'undefined' || !history.replaceState) return;
      try {
        var u = location.pathname + (vin ? '#vin=' + encodeURIComponent(vin) : '');
        history.replaceState(null, '', u);
      } catch (e) { /* a file:// page cannot rewrite its URL; nothing breaks if it cannot */ }
    }

    /* Sent before setUrl() puts the VIN in the address. Never add the VIN, make or model here. */
    function trackResult() {
      if (window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'rv-recall-lookup', page: location.pathname });
    }

    function params() {
      var q = (typeof location !== 'undefined') ? (location.hash.indexOf('#vin=') === 0 ? '?' + location.hash.slice(1) : location.search) || '' : '';
      var out = {};
      q.replace(/^\?/, '').split('&').forEach(function (pair) {
        if (!pair) return;
        var i = pair.indexOf('=');
        var k = i < 0 ? pair : pair.slice(0, i);
        var v = i < 0 ? '' : decodeURIComponent(pair.slice(i + 1).replace(/\+/g, ' '));
        out[decodeURIComponent(k)] = v;
      });
      return out;
    }

    function field(id) {
      var el = document.getElementById(id);
      return el ? String(el.value || '').trim() : '';
    }

    function search() {
      if (busy) return;
      var year = field('rl-year'), make = field('rl-make'), model = field('rl-model');
      if (!/^(19|20)\d\d$/.test(year) || !make || !model) {
        var msg = document.getElementById('rl-search-msg');
        if (msg) msg.textContent = 'Enter a four-digit model year, a make and a model.';
        return;
      }
      busy = true;
      out.innerHTML = '<div class="panel panel-24"><p class="body-15">Asking NHTSA.</p></div>';
      var typed = namesTyped(make);
      tryAliases(typed.aliases, model, year).then(function (res) {
        busy = false;
        out.innerHTML = render({
          step: 'result',
          decoded: { make: make, model: model, year: year, kind: 'search' },
          maker: typed.maker,
          campaigns: res.campaigns,
          complaints: res.complaints,
          askedAs: res.askedAs
        });
        trackResult();
        setUrl('');
      }).catch(function (e) {
        busy = false;
        showError('The lookup failed: ' + (e && e.message ? e.message : String(e)) + '.');
      });
    }

    out.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || !e.target.id) return;
      if (e.target.id === 'rl-vin') { e.preventDefault(); decode(e.target.value); }
      else if (/^rl-(year|make|model)$/.test(e.target.id)) { e.preventDefault(); search(); }
    });

    out.addEventListener('change', function (e) {
      if (e.target.id !== 'rl-year' && e.target.id !== 'rl-make') return;
      var year = field('rl-year'), make = field('rl-make');
      var stale = document.getElementById('rl-models');
      if (stale) stale.innerHTML = '';
      if (!/^(19|20)\d\d$/.test(year) || !make) return;
      modelsFor(make, year).then(function (models) {
        var list = document.getElementById('rl-models');
        if (!list || field('rl-year') !== year || field('rl-make') !== make) return;
        list.innerHTML = models.map(function (m) {
          return '<option value="' + esc(m) + '"></option>';
        }).join('');
      });
    });

    function decode(vinArg) {
      if (busy) return;
      var vin = vinArg ? String(vinArg).trim().toUpperCase()
                       : (vinInput ? String(vinInput.value || '').trim().toUpperCase() : '');
      if (!vin) { showError('Enter your VIN first.'); return; }
      if (!vinLooksSane(vin)) {
        showError('A VIN is 17 characters and never contains the letters I, O or Q. That one is '
                  + String(vin.length) + ' characters.');
        return;
      }
      busy = true;
      out.innerHTML = '<div class="panel panel-24"><p class="body-15">Decoding ' + esc(vin)
                    + ' and asking NHTSA.</p></div>';
      getJson(decodeUrl(vin)).then(function (d) {
        var row = (d && d.Results && d.Results[0]) || {};
        var b = branch(row);
        var year = String(row.ModelYear || '').trim();
        var model = b.model;
        if (!model || !year) {
          busy = false;
          showError('The federal decoder returned no model or model year for that VIN, so there is '
                    + 'nothing to look a recall up under. Press Start over and search by year, make and model.');
          return;
        }
        var maker = resolveMake(b.make);
        var aliases = aliasesFor(b.make);
        return tryAliases(aliases, model, year).then(function (res) {
          busy = false;
          out.innerHTML = render({
            step: 'result',
            decoded: { make: b.make, model: model, year: year, kind: b.kind,
                       vinType: String(row.VehicleType || '') + (row.BodyClass ? ', ' + row.BodyClass : ''), vin: vin },
            maker: maker,
            campaigns: res.campaigns,
            complaints: res.complaints,
            askedAs: res.askedAs
          });
          trackResult();
          setUrl(vin);
        });
      }).catch(function (e) {
        busy = false;
        showError('The lookup failed: ' + (e && e.message ? e.message : String(e)) + '.');
      });
    }

    out.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-rl]') : null;
      if (!b) return;
      var what = b.getAttribute('data-rl');
      if (what === 'reset') {
        out.innerHTML = render({ step: 'vin' });
        vinInput = document.getElementById('rl-vin');
        setUrl('');
        return;
      }
      if (what === 'decode') { decode(); return; }
      if (what === 'search') { search(); return; }
      if (what === 'filter') {
        /* Hide rather than re-render: the reader keeps their place, and the "show all" button is the
         * same control with an empty tag. */
        var want = b.getAttribute('data-rl-tag') || '';
        var panels = out.querySelectorAll('[data-tags]');
        for (var i = 0; i < panels.length; i++) {
          var has = (' ' + (panels[i].getAttribute('data-tags') || '') + ' ').indexOf(' ' + want + ' ') !== -1;
          panels[i].style.display = (!want || has) ? '' : 'none';
        }
        var buttons = out.querySelectorAll('button[data-rl="filter"]');
        for (var k = 0; k < buttons.length; k++) {
          var on = buttons[k] === b;
          buttons[k].setAttribute('aria-pressed', on ? 'true' : 'false');
        }
      }
    });

    /* The Canada block is static on the page, so it is filled once, from the snapshot. */
    var ca = document.getElementById('rl-canada');
    if (ca) {
      ca.innerHTML = canadaHtml(window.RV_CA_RECALLS || [],
        'https://wwwapps.tc.gc.ca/Saf-Sec-Sur/7/VRDB-BDRV/search-recherche/menu.aspx?lang=eng');
    }

    out.innerHTML = render({ step: 'vin' });
    vinInput = document.getElementById('rl-vin');

    /* Arriving with ?vin= runs the lookup, so a link to a result is a result. */
    var p = params();
    if (p.vin && vinLooksSane(p.vin)) {
      if (vinInput) vinInput.value = p.vin.toUpperCase();
      decode(p.vin);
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
      tagsFor: tagsFor, tagLabel: tagLabel, tagLine: tagLine, campaignHtml: campaignHtml,
      vinLooksSane: vinLooksSane, render: render, canadaHtml: canadaHtml,
      MAKERS: MAKERS, TAGS: TAGS, CAVEAT: CAVEAT
    };
  }
})();
