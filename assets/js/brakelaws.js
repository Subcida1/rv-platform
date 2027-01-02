/* State trailer brake laws.
 *
 * WHAT THIS ANSWERS. One question, for one state: at what weight does a trailer have to have
 * brakes, and what does that state's own code say about it. The answer is never a national
 * number. The 3,000 pound figure people repeat is a federal exception written for commercial
 * vehicles (49 CFR 393.42), and the states do not cluster around it: one requires brakes at
 * 1,500 pounds, one measures unladen weight instead of gross, one triggers on speed rather
 * than weight at all, and two set no weight threshold whatsoever.
 *
 * WHY IT IS BUILT AS A LOOKUP AND NOT A TABLE ALONE. A reader wants their own state, and a
 * fifty-row table makes them find it. The picker answers for one state at a time and the full
 * table stays underneath for anyone comparing.
 *
 * WHAT IT DELIBERATELY DOES NOT DO. It does not print a threshold for a state whose code has
 * not been read. A state with no verified entry says so and says why, because a guessed limit
 * is the one failure this tool cannot afford: a reader who trusts a number that is too high
 * tows without brakes. _data/state-brake-laws.json is the record, every row carries the
 * section it came from, and scripts/test-state-brake-laws.js holds this file, that one and the
 * page to the same facts.
 */
(function () {
  'use strict';

  var DATA = window.RV_BRAKE_LAWS || null;
  if (!DATA) return;

  var byCode = {};
  DATA.states.forEach(function (s) { byCode[s.code] = s; });
  var nameOf = {};
  DATA.allStates.forEach(function (pair) { nameOf[pair[0]] = pair[1]; });

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* The threshold line, in the shape the state itself uses. A state that words it as an
     exception reads backwards from one that states a requirement, and the page says which
     it is rather than flattening them into one voice. */
  function thresholdLine(s) {
    if (s.threshold === null) return 'No weight threshold';
    return s.threshold;
  }

  /* The picture of the weight line. Every state is drawn on the same 0 to 12,000 lb scale so two
     states can be compared by eye. A threshold with two figures gets one bar for each, because
     they measure different weights. It adds no rule of its own: the words come from the record. */
  var SCALE_MAX = 12000;
  function scale(s) {
    var t = String(s.drawn || s.threshold || ''), re = /([\d,]+)\s*lb([^,]*)/g, m, out = '';
    while ((m = re.exec(t))) {
      var w = parseInt(m[1].replace(/,/g, ''), 10), x = Math.min(100, w / SCALE_MAX * 100);
      var basis = m[2].trim(), lead = /over\s*$/.test(t.slice(0, m.index)) ? 'Over ' : '';
      var label = lead + m[1] + ' lb' + (basis ? ' ' + basis : '');
      out += '<div class="bl-scale" role="img" aria-label="Brakes required from the ' +
        esc(label) + ' line up, on a scale of 0 to 12,000 lb"><i style="left:' + x + '%"></i><u style="left:' + x + '%"' +
        (x < 30 ? ' class="l"' : x > 70 ? ' class="r"' : '') + '><span>' + esc(label.charAt(0).toUpperCase() + label.slice(1)) + '</span></u></div>';
    }
    if (out) {
      var also = t.match(/,\s*or (heavier[^,]*)$/);
      return '<div class="bl-fig">' + out + '<div class="bl-x"><span>0 lb</span><span>12,000 lb</span></div>' +
        '<div class="bl-key"><span class="req">Brakes required, see conditions' + (also ? ' (also if ' + esc(also[1]) + ')' : '') +
        '</span><span>Below the line, read the conditions</span></div>' +
        (s.figNote ? '<p>' + esc(s.figNote) + '</p>' : '') + '</div>';
    }
    if (s.shape === 'speed') {
      var mph = String(s.appliesTo).match(/(\d+)\s*mph/);
      if (mph) return '<div class="bl-speed"><svg class="bl-sign" viewBox="0 0 56 56" role="img" aria-label="' + mph[1] + ' mph sign">' +
        '<rect x="6" y="2" width="44" height="52" rx="6" fill="#fff" stroke="#0f172a" stroke-width="3"/>' +
        '<text x="28" y="33" font-size="24" fill="#0f172a">' + mph[1] + '</text><text x="28" y="47" font-size="11" fill="#0f172a">MPH</text></svg>' +
        'Above this speed: safety chains or brakes</div>';
    }
    return '<div class="bl-fig"><p>No weight line in the state\'s code. Brakes can still be required, so read the rule below.</p><div class="bl-scale none" role="img" aria-label="No weight line"></div>' +
      '<div class="bl-x"><span>0 lb</span><span>12,000 lb</span></div></div>';
  }

  /* THE SHAPE OF THE RULE, which is the page's actual finding: the states do not agree on the
     threshold and they do not agree on how to write it. Some state a requirement, some state an
     exception that reads backwards, one triggers on speed, one puts it in an inspection standard,
     and several set no weight threshold at all. It is rendered as a sentence rather than a badge,
     because on this site a rounded tinted pill reads as a button and this is a label. */
  var SHAPE = {
    requirement: 'This state writes it as a requirement: a trailer at or above that weight must have brakes.',
    exception: 'This state writes it as an exception, which reads backwards from a requirement: a trailer at or below that weight is exempt, and the exemption usually carries a condition.',
    performance: 'This state sets no trailer weight threshold at all. The rule is a stopping standard instead.',
    none: 'This state sets no trailer weight threshold in its own code.',
    speed: 'This state writes it as a speed rule: what a trailer without brakes may do depends on how fast it is towed.',
    inspection: 'This state puts the threshold in its inspection standard rather than in an equipment mandate, so what a trailer fails is its inspection.',
  };

  /* ROUTE MODE (quick wins #17, 2026-10-16). The single-state answer is for one state; a reader
     towing from Oregon to Arizona crosses several, and the question becomes which rule binds along
     the way. The route lists each state's own threshold in order and names the lowest weight figure
     on it, with the caveat that the states measure differently (gross, unladen, GVWR), so the
     numbers are not directly comparable. */
  var route = [];

  function lowestWeight(s) {
    if (!s) return null;
    if (typeof s.lowest === 'number') return s.lowest;   // Wisconsin: an RV trailer needs brakes at any weight
    if (!s.threshold) return null;
    var m = String(s.drawn || s.threshold).match(/([\d,]+)\s*lb/);
    return m ? parseInt(m[1].replace(/,/g, ''), 10) : null;
  }

  function renderRoute() {
    var host = document.getElementById('bl-route-result');
    if (!host) return;
    if (!route.length) {
      host.innerHTML = '<p class="note-sm">Add the states you will tow through, in order, and each ' +
        'one\u2019s rule appears here with the lowest weight figure on the route named.</p>';
      return;
    }
    var out = '<div class="panel panel-24"><h3>' + String(route.length) +
      (route.length === 1 ? ' state' : ' states') + ' on this route</h3>';
    out += '<div class="table-scroll"><table class="man-table"><thead><tr><th>In order</th>' +
      '<th>State</th><th>Threshold</th><th>The section</th></tr></thead><tbody>';
    var lowest = null, lowestState = null, unread = [];
    for (var i = 0; i < route.length; i++) {
      var s = byCode[route[i]];
      /* A state with no entry keeps its row and says so. It used to drop out of the table without a word,
         and the lowest figure read as if every state had been counted. */
      if (!s) {
        unread.push(nameOf[route[i]] || route[i]);
        out += '<tr><td>' + String(i + 1) + '</td><td>' + esc(nameOf[route[i]] || route[i]) + '</td><td colspan="2">Not covered yet. Check its own code before you go.</td></tr>';
        continue;
      }
      out += '<tr><td>' + String(i + 1) + '</td><td>' + esc(s.name) + '</td><td>' +
        esc(thresholdLine(s)) + (s.figNote ? '<br><small>' + esc(s.figNote) + '</small>' : '') + '</td><td><a href="' + esc(s.url) + '" target="_blank" ' +
        'rel="noopener">' + esc(s.section) + '</a></td></tr>';
      var w = lowestWeight(s);
      if (w !== null && (lowest === null || w < lowest)) { lowest = w; lowestState = s; }
    }
    out += '</tbody></table></div>';
    if (lowestState) {
      out += '<p class="note-sm mb-10">The lowest weight figure on this route is <b>' +
        esc(lowestState.name) + '</b> at ' + esc(String(lowestState.drawn || lowestState.threshold).replace(/^Any /, 'any ')) + '. The states measure ' +
        'differently (gross weight, unladen weight, GVWR), so compare the rows rather than the ' +
        'numbers: a trailer that trips one state\u2019s unladen rule can sit under another\u2019s ' +
        'gross-weight one.</p>';
    }
    if (unread.length) {
      out += '<p class="note-sm mb-10"><b>' + esc(unread.join(' and ')) + '</b> ' + (unread.length === 1 ? 'is' : 'are') +
        ' not counted here, and could need brakes at a lower weight.</p>';
    }
    out += '</div>';
    host.innerHTML = out;
    if (window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'state-trailer-brake-laws', page: location.pathname });
  }

  function render(code) {
    var host = document.getElementById('bl-result');
    if (!host) return;
    var s = byCode[code];
    if (!s) {
      host.innerHTML = '<div class="panel panel-24"><h2 class="form-legend">Not covered yet</h2>' +
        '<p class="note-sm mb-10">This state has no verified entry in the table yet. It is not that ' +
        'the state has no rule; it is that the rule has not been read from the state\'s own code and ' +
        'checked, and this page does not print a threshold it cannot show you the source of.</p></div>';
      return;
    }
    var out = '<div class="panel panel-24">';
    out += '<h2 class="form-legend">' + esc(s.name) + '</h2>';
    out += '<div class="bl-answer"><b>' + esc(thresholdLine(s)) + '</b>' +
           '<span>' + esc(s.appliesTo) + '</span></div>';
    out += scale(s);
    if (SHAPE[s.shape]) out += '<p class="note-sm mb-10">' + esc(SHAPE[s.shape]) + '</p>';
    if (s.extra) out += '<p class="note-sm mb-10">' + esc(s.extra) + '</p>';
    out += '<p class="note-sm mb-10"><b>' + esc(s.section) + '</b></p>';
    /* A row whose quote could not be read from the state's own site says so rather than
       showing a paraphrase in quotation marks. California's code site refuses automated
       reads, and a fake quote is worse than a missing one. */
    if (s.quote) out += '<blockquote class="bl-quote">' + esc(s.quote) + '</blockquote>';
    else if (s.quoteNote) out += '<p class="note-sm mb-10">' + esc(s.quoteNote) + '</p>';
    /* THREE STATES ARE QUOTED FROM A STATE AGENCY RATHER THAN THE CODE ITSELF, because their
       code hosts are JavaScript applications, anti-bot walled, or publish a PDF that does not
       extract. The threshold is still the state's own, and the row says which page it came
       from rather than letting the reader assume it is the statute's wording. */
    if (s.sourceNote) out += '<p class="note-sm mb-10">' + esc(s.sourceNote) + '</p>';
    if (s.breakaway) {
      out += '<p class="note-sm mb-10"><b>Breakaway.</b> ' + esc(s.breakaway);
      /* A row can cite two sections, and where it does the breakaway clause gets its own link
         rather than being left to the reader to find in the same document. */
      if (s.breakawayUrl) out += ' <a href="' + esc(s.breakawayUrl) + '" target="_blank" rel="noopener">Read it</a>';
      out += '</p>';
    } else {
      out += '<p class="note-sm mb-10"><b>Breakaway.</b> This state\'s brake section carries no ' +
             'breakaway requirement of its own.</p>';
    }
    out += '<p class="note-sm"><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' +
           'Read the section at the state\'s own site</a></p>';
    out += '</div>';
    host.innerHTML = out;
    if (window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'state-trailer-brake-laws', page: location.pathname });
  }

  function init() {
    var pick = document.getElementById('bl-state');
    if (pick) {
      /* EVERY STATE IS OFFERED, and the ones with no verified entry say so when picked. Hiding
         them would leave a reader in an uncovered state wondering whether the tool had simply
         not listed them; a state that answers "not read yet" is more useful than a gap. */
      pick.innerHTML = '<option value="">Choose a state</option>' +
        DATA.allStates.map(function (pair) {
          return '<option value="' + pair[0] + '">' + esc(pair[1]) +
                 (byCode[pair[0]] ? '' : ' (not covered yet)') + '</option>';
        }).join('');
      pick.addEventListener('change', function () { render(pick.value); });
      if (pick.value) render(pick.value);
    }
    var addSel = document.getElementById('bl-add');
    var addBtn = document.getElementById('bl-add-btn');
    var chips = document.getElementById('bl-route');
    if (addSel && addBtn && chips) {
      addSel.innerHTML = '<option value="">Choose a state</option>' +
        DATA.allStates.map(function (pair) {
          return '<option value="' + pair[0] + '">' + esc(pair[1]) +
                 (byCode[pair[0]] ? '' : ' (not covered yet)') + '</option>';
        }).join('');
      var paintChips = function () {
        chips.innerHTML = route.map(function (code) {
          var s = byCode[code];
          var name = s ? s.name : nameOf[code] || code;
          return '<span class="bl-chip">' + esc(name) + ' <button type="button" data-bl-rm="' +
            esc(code) + '" aria-label="Remove ' + esc(name) + '">x</button></span>';
        }).join('');
      };
      addBtn.addEventListener('click', function () {
        if (addSel.value && route.indexOf(addSel.value) === -1) {
          route.push(addSel.value);
          paintChips();
          renderRoute();
        }
      });
      chips.addEventListener('click', function (e) {
        var b = e && e.target && e.target.closest ? e.target.closest('button[data-bl-rm]') : null;
        if (!b) return;
        var code = b.getAttribute('data-bl-rm');
        route = route.filter(function (c) { return c !== code; });
        paintChips();
        renderRoute();
      });
      renderRoute();
    }
    var host = document.getElementById('bl-table');
    if (host) {
      var rows = DATA.states.slice().sort(function (a, b) { return a.name < b.name ? -1 : 1; });
      /* THE SECTION IS THE SOURCE, so it is a link to the state's own site rather than a
         citation the reader has to go and search for. */
      host.innerHTML = rows.map(function (s) {
        return '<tr><td>' + esc(s.name) + '</td><td>' + esc(thresholdLine(s)) + '</td><td>' +
               esc(s.appliesTo) + '</td><td><a href="' + esc(s.url) + '" target="_blank" ' +
               'rel="noopener">' + esc(s.section) + '</a></td></tr>';
      }).join('');
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
