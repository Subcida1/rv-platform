/* RV toilet water valve finder.
 *
 * WHAT THIS DOES, AND WHY IT IS NOT A LOOKUP. A person is standing in front of a toilet
 * with a failed water valve and no model number. Dometic's own route to the number is a
 * label "on the toilet base under the water valve", and Thetford's is a data tag on the
 * back or the base. Both assume a tag that has survived, which is the assumption this
 * tool is built to do without. So it asks the questions the makers themselves ask: how
 * you flush it, whether the bowl is glazed ceramic or plastic, and whether a pump runs.
 *
 * WHAT IT DELIBERATELY DOES NOT DO. It does not guess, and it does not print a number it
 * cannot name a maker's document for. _data/toilet-valves.json is the
 * record and scripts/test-toilet-valve.js holds this file, that one and the page to the
 * same facts.
 */
(function () {
  'use strict';

  /* The facts each answer can land on. */
  var FAMILIES = {
    'dometic-300-400-gravity': {
      pics: ['dometic-base', 'dometic-valve'],
      label: 'dometic-label',
      maker: 'Dometic',
      name: 'Dometic 300, 310, 320 and 400 series gravity toilets',
      part: '385311641',
      partName: 'Water valve kit',
      models: '300, 301, 310, 311, 320, 321, 400, 401, 410, 411, 420, 421',
      valvePlace: 'on the base, above the model label',
      sourceTitle: 'Dometic 310 toilet instruction manual',
      sourceUrl: 'https://media.dometic.com/externalassets/dometic-310-rv-toilet_62809.pdf',
      sourceNote: 'Dometic names 385311641 as the water valve kit for the 310. The 400 series page lists the same kit as its spare valve.'
    },
    'dometic-traveler-vacuflush': {
      pics: ['dometic-pedal'],
      label: 'dometic-label-vf',
      maker: 'Dometic',
      name: 'Dometic and SeaLand Traveler, Traveler Lite, EcoVac and VacuFlush toilets',
      part: '385314349',
      partName: 'Water valve kit',
      models: 'Traveler 510+ and 511+, Traveler Lite 110, 111 and 210, 2010 and 2011, 711-M28, EcoVac 146 to 149, and VacuFlush 506+, 548+ and 5006',
      valvePlace: 'behind the cover on the foot pedal',
      sourceTitle: 'Dometic parts list, VacuFlush 5006',
      sourceUrl: 'https://environmentalmarine.com/content/pdfs/5006.pdf',
      sourceNote: 'Dometic\u2019s own parts lists for every model above name 385314349 as the water valve kit (older SeaLand lists print it as 314349). All of them are linked under Sources below.',
      routeTitle: 'Dometic support',
      routeUrl: 'https://www.dometic.com/en-us/support',
      routeNote: 'Model not on that list? Check the number on your model label with Dometic before you order.'
    },
    'thetford-aqua-magic-v-vi': {
      pics: ['thetford-module'],
      label: 'thetford-tag',
      maker: 'Thetford',
      name: 'Thetford Aqua-Magic V and VI',
      part: '31705',
      partName: 'Water module kit',
      models: 'Aqua-Magic V and Aqua-Magic VI',
      valvePlace: 'on the water module, joined to the flush lever arm by a link',
      sourceTitle: 'Thetford Aqua Magic V, VI Water Module Kit',
      sourceUrl: 'https://www.thetford.com/app/uploads/2024/10/31715C_SK_AM5AM6Bravura_water-module-31705.pdf',
      sourceNote: 'Thetford\u2019s own install sheet for the water module kit that covers the Aqua-Magic V and VI, and lists what the kit contains.'
    },
    'thetford-residence-style-ii': {
      pics: ['thetford-pedal-off'],
      label: 'thetford-tag',
      maker: 'Thetford',
      name: 'Thetford Aqua-Magic Residence and Style II',
      part: '42049',
      partName: 'Water valve kit',
      models: 'Aqua-Magic Residence and Aqua-Magic Style II',
      valvePlace: 'under the pedal, with the pedal pulled off',
      sourceTitle: 'Thetford Aqua-Magic Residence, Style II Water Valve Kit',
      sourceUrl: 'https://www.thetford.com/app/uploads/2024/10/42109%5FSK%5FWaterValve%5FStyleII%5FRes%5F42049C-1.pdf',
      sourceNote: 'Thetford\u2019s own install sheet for the valve kit that covers the Residence and the Style II, and shows the pedal coming off first.'
    },
    /* Added Dec 26, 2026. Without these two, a Style Plus, Style Lite or Bravura owner was handed the
       kit for a different toilet. Numbers read from Thetford's own parts lists. */
    'thetford-style-plus-lite': {
      pics: ['thetford-drive-arm'],
      label: 'thetford-tag',
      maker: 'Thetford',
      name: 'Thetford Aqua-Magic Style Plus and Style Lite',
      part: '34100',
      partName: 'Water valve with drive arm',
      models: 'Aqua-Magic Style Plus and Aqua-Magic Style Lite',
      valvePlace: null,
      sourceTitle: 'Thetford Aqua-Magic Style Plus parts list',
      sourceUrl: 'https://www.thetford.com/app/uploads/2024/10/PL_AMStylePlus_RevE_11042025.pdf',
      sourceNote: 'Thetford\u2019s parts lists for the Style Plus and the Style Lite both give 34100.'
    },
    'thetford-bravura': {
      label: 'thetford-tag',
      maker: 'Thetford',
      name: 'Thetford Aqua-Magic Bravura',
      part: '31113',
      partName: 'Water module assembly',
      models: 'Aqua-Magic Bravura',
      valvePlace: null,
      sourceTitle: 'Thetford Bravura parts list',
      sourceUrl: 'https://www.thetford.com/app/uploads/2024/10/PL_Bravura_RevE_11042025.pdf',
      sourceNote: 'Thetford marks this part as limited availability.'
    }
  };

  /* Drawings, made for this site from the makers’ documents each caption links. */
  var PICS = {
    'dometic-base': [300, 'Side view of a Dometic toilet: water valve on the base beside the flush pedal, water line screwed into it, model label below the valve', 'Dometic 300, 310 and 320: valve on the base, model label under it. Drawn from the <a class="link" href="https://media.dometic.com/externalassets/dometic-300_9108765624_78798.pdf" target="_blank" rel="noopener">300 series manual</a>.'],
    'dometic-valve': [240, 'A Dometic 300 series water valve: plastic, a threaded inlet and a round freeze damage indicator window', 'The 300, 310 and 320 valve. White stress marks in the window mean it froze.'],
    'dometic-pedal': [300, 'Flush pedal with its side cover pulled off, showing the water valve held in by two screws', 'Traveler and VacuFlush kind: the valve is inside the foot pedal, behind a cover. Drawn from the <a class="link" href="https://media.dometic.com/externalassets/dometic-vacuflush-5006-_9108554828_64827.pdf" target="_blank" rel="noopener">VacuFlush 5000 manual</a>; other models may differ in shape.'],
    'dometic-label': [184, 'Dometic model label showing Model, PNC, Item and Serial numbers with barcodes', 'Dometic&#39;s sample label. The numbers are made up; yours will differ.'],
    'dometic-label-vf': [184, 'Dometic model label showing Model, PNC, Item and Serial numbers with barcodes', 'Dometic&#39;s sample label from the 300 series manual; the numbers are made up. On tall VacuFlush models the label is on the base, under the pedestal cover (<a class="link" href="https://media.dometic.com/externalassets/dometic-vacuflush-5006-_9108554828_64827.pdf" target="_blank" rel="noopener">VacuFlush 5000 manual</a>).', 'dometic-label'],
    'thetford-module': [300, 'Thetford Aqua-Magic V and VI water module standing upright, supply line screwed into the bottom and a link rod running to the lever arm', 'Aqua-Magic V and VI water module, drawn from the <a class="link" href="https://www.thetford.com/app/uploads/2024/10/31715C_SK_AM5AM6Bravura_water-module-31705.pdf" target="_blank" rel="noopener">kit sheet</a>.'],
    'thetford-pedal-off': [284, 'Thetford Residence or Style II with the pedal removed, showing the round water valve cartridge and its retainer tab, the waste ball drive arm and the return spring', 'Residence and Style II with the pedal off, drawn from the <a class="link" href="https://www.thetford.com/app/uploads/2024/10/42109%5FSK%5FWaterValve%5FStyleII%5FRes%5F42049C-1.pdf" target="_blank" rel="noopener">kit sheet</a>.'],
    'thetford-drive-arm': [214, 'Thetford Style Plus and Style Lite water valve with its drive arm', 'The shape of 34100, from the <a class="link" href="https://www.thetford.com/app/uploads/2024/10/PL_AMStylePlus_RevE_11042025.pdf" target="_blank" rel="noopener">Style Plus parts list</a>.'],
    'thetford-tag': [262, 'A toilet marked with the two places a Thetford data tag can be: on the back, or on some models on the base', 'Where <a class="link" href="https://www.thetford.com/us/faq/where-can-i-locate-the-serial-number-for-my-toilet/" target="_blank" rel="noopener">Thetford says the data tag is</a>. It can be a tight fit to reach. The toilet shape here is generic.']
  };

  function pics(ids) {
    return '<div class="tv-pics">' + ids.map(function (id) {
      var p = PICS[id];
      return '<figure class="tv-pic"><img src="assets/img/toilet-valve/' + (p[3] || id) + '.svg" width="360" height="' + p[0]
        + '" alt="' + p[1] + '"><figcaption>' + p[2] + '</figcaption></figure>';
    }).join('') + '</div>';
  }

  /* The questions, in the order a person can answer them. `key` is the answer slot. */
  var QUESTIONS = {
    flush: {
      legend: 'How do you flush it?',
      hint: 'Most RV toilets have a foot pedal.',
      options: [
        ['foot', 'A foot pedal'],
        ['hand', 'A hand lever on the side'],
        ['electric', 'A switch or button on the wall']
      ]
    },
    brand: {
      legend: 'Which maker?',
      hint: 'Dometic also sold these as SeaLand. If you cannot find a name anywhere, answer Not sure and you get where to look.',
      options: [
        ['dometic', 'Dometic, or SeaLand'],
        ['thetford', 'Thetford'],
        ['unsure', 'Not sure']
      ]
    },
    dometic_valve: {
      legend: 'Where does the water line go in?',
      hint: 'Follow the water line to the toilet. The 300 and 400 series have the valve on the base. The Traveler, SeaLand, EcoVac and VacuFlush have it at the foot pedal, behind a cover that pulls off. The two valves do not swap.',
      options: [
        ['base', 'Into the base, above the model label'],
        ['pedal', 'Into the foot pedal, behind its cover'],
        ['unsure', 'Not sure']
      ]
    },
    thetford_bowl: {
      legend: 'Is the bowl glazed ceramic or plastic?',
      hint: 'This is the question Thetford asks too. A glazed ceramic bowl is cold to the touch and rings like a household toilet. A plastic bowl is warm and dull sounding.',
      options: [
        ['ceramic', 'Glazed ceramic, cold and shiny'],
        ['plastic', 'Plastic, warm and dull sounding']
      ]
    }
  };

  function family(id) {
    return { result: 'family', family: id };
  }

  /* identify(answers) -> { ask } | { result, ... }. Pure, so the test can walk it. */
  function identify(a) {
    a = a || {};
    /* Non-pedal/non-lever answers can come from the owner's My RV equipment picks. None of
       them take a valve from this mechanical-valve finder, and none get a guessed part. */
    if (a.flush === 'composting') return { result: 'no-flush-valve', kind: 'composting' };
    if (a.flush === 'cassette') return { result: 'no-flush-valve', kind: 'cassette' };
    if (a.flush === 'notoilet') return { result: 'no-flush-valve', kind: 'notoilet' };
    if (!a.flush) return { ask: 'flush' };
    if (a.flush === 'electric') return { result: 'electric' };
    if (!a.brand) return { ask: 'brand' };
    if (a.brand === 'unsure') return { result: 'brand-unknown' };

    if (a.flush === 'hand') {
      /* The 300, 310, 320 and 400 series are all foot pedal, which the manuals state, so a
       * hand lever is not one of them. Thetford's hand lever is the Aqua-Magic V. */
      return a.brand === 'thetford' ? family('thetford-aqua-magic-v-vi')
                                    : { result: 'dometic-hand' };
    }

    if (a.brand === 'thetford') {
      if (!a.thetford_bowl) return { ask: 'thetford_bowl' };
      /* The bowl narrows it down and the data tag decides. Every kit it could be is shown, because
       * the outside of the toilet does not separate them. */
      if (a.thetford_bowl === 'ceramic') return { result: 'several', families: ['thetford-residence-style-ii', 'thetford-style-plus-lite'] };
      return { result: 'several', families: ['thetford-aqua-magic-v-vi', 'thetford-residence-style-ii', 'thetford-bravura'] };
    }

    /* Not "does a pump run": the Traveler and Traveler Lite have no pump and still take the pedal valve
     * (Dometic's parts lists, read 2026-12-25). Where the valve sits is what separates the two kits. */
    if (!a.dometic_valve) return { ask: 'dometic_valve' };
    if (a.dometic_valve === 'pedal') return family('dometic-traveler-vacuflush');
    if (a.dometic_valve === 'unsure') return { result: 'several', families: ['dometic-300-400-gravity', 'dometic-traveler-vacuflush'] };
    return family('dometic-300-400-gravity');
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function familyHtml(id) {
    var f = FAMILIES[id];
    var rows = '';
    rows += '<div class="w-total"><span>Part number</span><b>' + esc(f.part) + '</b><small>' + esc(f.maker) + ' ' + esc(f.partName.toLowerCase()) + '</small></div>';
    rows += '<p class="body-15"><b>' + esc(f.maker) + '</b>. ' + esc(f.name) + '.</p>';
    rows += '<p class="body-15"><b>Fits</b>: ' + esc(f.models) + '.</p>';
    rows += f.pics ? pics(f.pics) : '';
    if (f.valvePlace) rows += '<p class="body-15"><b>The valve sits</b> ' + esc(f.valvePlace) + '.</p>';
    rows += '<p class="note-sm">Source: <a class="link" href="' + esc(f.sourceUrl)
          + '" target="_blank" rel="noopener">' + esc(f.sourceTitle) + '</a>. '
          + esc(f.sourceNote) + '</p>';
    if (f.routeUrl) {
      rows += '<p class="note-sm">' + esc(f.routeNote) + ' <a class="link" href="'
            + esc(f.routeUrl) + '" target="_blank" rel="noopener">'
            + esc(f.routeTitle) + '</a>.</p>';
    }
    return rows;
  }

  function render(out) {
    if (out.ask) {
      var q = QUESTIONS[out.ask];
      var h = '<div class="panel panel-24">';
      h += '<h2 class="form-legend">' + esc(q.legend) + '</h2>';
      h += '<p class="note-sm mb-10">' + esc(q.hint) + '</p>';
      if (out.ask === 'dometic_valve') h += pics(['dometic-base', 'dometic-pedal']);
      h += '<div class="flex gap sp-10 flex-wrap">';
      for (var i = 0; i < q.options.length; i++) {
        h += '<button class="btn btn-secondary" type="button" data-tv="' + esc(out.ask)
           + '" data-tv-value="' + esc(q.options[i][0]) + '">' + esc(q.options[i][1]) + '</button>';
      }
      h += '</div></div>';
      return h;
    }

    if (out.result === 'family') {
      return '<div class="panel panel-24">' + familyHtml(out.family)
           + '<h3>Where the model number is</h3>' + pics([FAMILIES[out.family].label])
           + '<p class="tool-save"><button class="btn btn-secondary btn-sm" type="button" data-tv="reset">Start over</button></p>'
           + '</div>';
    }

    if (out.result === 'dometic-hand') {
      return '<div class="panel panel-24"><p class="body-15"><b>This tool has no part number for a hand-lever Dometic.</b> '
        + 'The Dometic families it covers flush with a foot pedal.</p>'
        + '<p class="body-15">Read the model label on the toilet base and ask '
        + '<a class="link" href="https://www.dometic.com/en-us/support" target="_blank" rel="noopener">Dometic support</a> for the valve that fits it.</p>'
        + '<p class="tool-save"><button class="btn btn-secondary btn-sm" type="button" data-tv="reset">Start over</button></p></div>';
    }

    if (out.result === 'several') {
      var t = '<div class="panel panel-24">';
      var dom = FAMILIES[out.families[0]].maker === 'Dometic';
      t += dom ? '<p class="body-15">These are the two Dometic kits we cover, and they do not swap. The model number decides. Dometic puts its label on the toilet base. If your model is not listed under either one, neither is your kit.</p>'
        : '<p class="body-15">These are the kits we cover for this kind of Thetford, and the parts do not swap. The model name on the data tag decides, so read it before you order. If the tag names another model, such as the Aurora or the Aqua-Magic IV, none of these is your kit.</p>';
      out.families.forEach(function (id) { t += familyHtml(id); });
      t += '<h3>Where the model number is</h3>' + pics([FAMILIES[out.families[0]].label]);
      if (!dom) t += '<p class="note-sm">The tag names the model. <a class="link" href="https://www.thetford.com/us/faq/where-can-i-locate-the-serial-number-for-my-toilet/" target="_blank" rel="noopener">Thetford, where the serial number is</a>.</p>';
      t += '<p class="tool-save"><button class="btn btn-secondary btn-sm" type="button" data-tv="reset">Start over</button></p>';
      t += '</div>';
      return t;
    }

    if (out.result === 'no-flush-valve') {
      var msg = '';
      if (out.kind === 'composting') {
        msg = '<p class="body-15"><b>A composting toilet has no flush water valve.</b> It uses no water to flush, so there is no water valve in the supply line to replace.</p><p class="note-sm">Follow the toilet\'s own manual for any seal or waste-gate parts. This finder does not name a part for composting models.</p>';
      } else if (out.kind === 'cassette') {
        msg = '<p class="body-15"><b>This finder does not cover cassette toilets.</b> It covers standard Dometic and Thetford toilets with foot pedals or hand levers.</p><p class="body-15">Cassette fill and flush valves depend on the exact model. Read the model tag on the toilet and look up that model\'s parts sheet rather than ordering a pedal-toilet valve.</p>';
      } else {
        msg = '<p class="body-15"><b>Your My RV profile lists no toilet on this RV,</b> so there is no toilet valve to match.</p>';
      }
      return '<div class="panel panel-24">' + msg
        + '<p class="tool-save"><button class="btn btn-secondary" type="button" data-tv="reset">Answer for a different toilet</button></p></div>';
    }

    if (out.result === 'electric') {
      return '<div class="panel panel-24">'
           + '<p class="body-15">An electric flush toilet is a macerator, Dometic MasterFlush or Thetford Tecma, and it carries an electrically operated water valve wired to its control board. That valve is a different part from the mechanical one in a pedal toilet, and this tool stops at the mechanical valve.</p>'
           + '<p class="note-sm">Dometic describes the electric valve in its MasterFlush manual. <a class="link" href="https://media.dometic.com/externalassets/dometic-masterflush-8743-macerator-toilet_64820.pdf" target="_blank" rel="noopener">Dometic 8700 Series MasterFlush installation manual</a>.</p>'
           + '<p class="tool-save"><button class="btn btn-secondary btn-sm" type="button" data-tv="reset">Start over</button></p>'
           + '</div>';
    }

    /* brand-unknown */
    return '<div class="panel panel-24">'
         + '<p class="body-15">Both makers stamp the model on the toilet, and neither mark is easy to find. Dometic puts its label on the base, under the water valve. Thetford puts a data tag on the back of the toilet, and on some models on the base.</p>'
         + pics(['dometic-label', 'thetford-tag'])
         + '<p class="body-15">The other tell is the waste gate, and both names are the makers\u2019 own. A Dometic gravity toilet closes with a flush ball that rotates as the pedal goes down. The Thetford Aqua-Magic V and VI close with a blade that slides across. So a blade points to Thetford, but a ball can be either maker: the Thetford Style Plus and Style Lite use one too.</p>'
         + '<p class="tool-save"><button class="btn btn-secondary btn-sm" type="button" data-tv="reset">Start over</button></p>'
         + '</div>';
  }

  /* ---- wiring, only in a browser ---------------------------------------- */
  function boot() {
    var out = document.getElementById('tv-result');
    if (!out) return;
    var answers = {};
    var myrvHandle = null;

    function draw() {
      out.innerHTML = render(identify(answers));
    }

    out.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-tv]') : null;
      if (!b) return;
      var key = b.getAttribute('data-tv');
      if (key === 'reset') { answers = {}; draw(); if (myrvHandle) myrvHandle.markManual(); return; }
      answers[key] = b.getAttribute('data-tv-value');
      /* Going back to the flush question clears the answers that hang off it. */
      if (key === 'flush') { delete answers.brand; delete answers.dometic_valve;
                             delete answers.thetford_bowl; }
      if (key === 'brand') { delete answers.dometic_valve; delete answers.thetford_bowl; }
      draw();
      if (myrvHandle) myrvHandle.markManual();
      if (!identify(answers).ask && window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'rv-toilet-valve', page: location.pathname });
      out.scrollIntoView({ block: 'nearest' });
    });

    draw();
    if (window.RVToolMyRV && window.RVToolMyRV.attach) {
      myrvHandle = window.RVToolMyRV.attach({
        kind: 'toilet',
        before: out,
        onApply: function (auto) {
          answers = auto && auto.flush ? { flush: auto.flush } : {};
          draw();
        }
      });
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', boot);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { identify: identify, render: render, FAMILIES: FAMILIES, QUESTIONS: QUESTIONS };
  }
})();
