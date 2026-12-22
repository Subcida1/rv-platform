/* RV tire date code decoder.
 *
 * WHAT THIS READS, AND WHERE THE RULE COMES FROM. A tire's DOT Tire Identification
 * Number ends in four digits: two for the week and two for the year. NHTSA states it
 * directly, and the wording is quoted on the page rather than paraphrased:
 *   "The last four digits of the TIN indicate the week and year the tire was made. If
 *    the TIN reads 0308 it was made in the third week of 2008."
 * https://www.nhtsa.gov/vehicle-safety/tires
 *
 * WHAT IT DELIBERATELY DOES NOT DO. It does not guess a century beyond the one the format
 * implies or judge the tire's condition: it cannot see storage, sun, load or damage. Since
 * Dec 18, 2026 it does place the age against the two tire makers' published age limits the
 * page names (Michelin: inspect yearly from five, replace at ten; Goodyear: RV tires at six),
 * because a seven-year-old trailer tire reading "Inside it" next to a guide that says replace
 * at six was the softer, wrong answer.
 *
 * THE CENTURY IS NOT ENCODED. A four-digit code only exists on tires built from 2000, so
 * the last two digits are read as 20xx, which is exactly what the regulator's own 0308 =
 * 2008 example does. The page says so rather than pretending the century is in the number.
 */
(function () {
  var WEEK_WORDS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh',
    'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth',
    'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth',
    'twenty-first', 'twenty-second', 'twenty-third', 'twenty-fourth', 'twenty-fifth',
    'twenty-sixth', 'twenty-seventh', 'twenty-eighth', 'twenty-ninth', 'thirtieth',
    'thirty-first', 'thirty-second', 'thirty-third', 'thirty-fourth', 'thirty-fifth',
    'thirty-sixth', 'thirty-seventh', 'thirty-eighth', 'thirty-ninth', 'fortieth',
    'forty-first', 'forty-second', 'forty-third', 'forty-fourth', 'forty-fifth',
    'forty-sixth', 'forty-seventh', 'forty-eighth', 'forty-ninth', 'fiftieth',
    'fifty-first', 'fifty-second', 'fifty-third'];

  // The window NHTSA quotes: "Some vehicle and tire manufacturers recommend replacing tires
  // that are six to 10 years old, regardless of treadwear." Used only to place the age, never
  // to pass a judgement, and the age is classified on the whole years the page displays.
  var WINDOW_LOW = 6;
  var WINDOW_HIGH = 10;

  function ordinalWeek(n) {
    return WEEK_WORDS[n] || ('week ' + n);
  }

  /* Decode four digits into a week and a year. Returns null when the input cannot be
   * four digits, because the honest answer to bad input is to say so. The raw string is
   * kept intact first: "0308" must never pass through parseInt or Number, or the leading
   * zero is lost and it looks like a three-digit pre-2000 code. */
  function decode(raw) {
    var text = String(raw == null ? '' : raw).trim();
    /* A whole code copied off the sidewall starts DOT, and its plant code can hold digits:
       the date is the four digits at the very end. */
    var whole = /^DOT\b.*?(\d{4})$/i.exec(text);
    var s = whole ? whole[1] : text.replace(/\D/g, '');
    if (s.length !== 4) return null;
    var week = parseInt(s.slice(0, 2), 10);
    var yy = parseInt(s.slice(2, 4), 10);
    if (!(week >= 1 && week <= 53)) return null;
    var year = 2000 + yy;
    return { week: week, year: year, digits: s };
  }

  /* Whole years old, from the week the tire was made. Takes `now` so the result never
   * depends on the clock of whoever calls it, which is what keeps the test stable. */
  function ageInYears(decoded, now) {
    var made = new Date(decoded.year, 0, 1 + (decoded.week - 1) * 7);
    var ms = (now || new Date()).getTime() - made.getTime();
    return ms / (365.2425 * 24 * 3600 * 1000);
  }

  function ageWords(whole) {
    if (whole < 1) return 'under a year';
    if (whole === 1) return 'about 1 year';
    return 'about ' + whole + ' years';
  }

  /* Place the display age against the quoted window. Classified on the WHOLE number the
    page shows, not the raw decimal: if the row said "about 10 years" while the class was
    chosen from 10.4, the page would contradict itself. So "about 10 years" reads "inside
    it", which is consistent with the word "about". Returns null when there is no window to
    place the age against. */
  function windowFor(wholeYears) {
    /* Dec 18, 2026: the row used to stop at NHTSA's window, so a seven-year-old trailer tire
       read "Inside it" while the site's own tire guide says Goodyear replaces RV tires at six.
       The row now says what the two tire makers on this page publish: Michelin inspects yearly
       from five years and replaces at ten from the DOT date; Goodyear replaces RV tires at six
       years in service (the DOT date when the in-service date is unknown). */
    if (wholeYears < 5) return { value: 'Under 5 years', cls: '',
      note: 'No maker age limit yet. Check tread, cracks and bulges before each trip.' };
    if (wholeYears < WINDOW_LOW) return { value: 'Inspect yearly', cls: 'warn',
      note: 'Michelin: once tires have been in service five years, have a tire specialist inspect them at least once a year.' };
    if (wholeYears < WINDOW_HIGH) return { value: 'Replace soon', cls: 'warn',
      note: 'Goodyear: replace RV tires six years after they went into service, or six years from this date if you do not know when. Michelin allows ten. Go by your own tire maker.' };
    return { value: 'Replace now', cls: 'bad',
      note: 'Ten years or more from the DOT date. Michelin says replace it even if it looks serviceable and has tread left. Replace it before you drive on it.' };
  }

  /* The two derived sentences for the folded "How this is figured", from the same result
    object the rows read, so the prose cannot drift from the answer. No NHTSA quote here:
    the verbatim quote lives in the page prose, once. */
  function explain(decoded, age) {
    if (!decoded) return ['', ''];
    var yy = decoded.digits.slice(2, 4);
    var s1 = 'The first two digits are the week and the last two are the year, so ' + decoded.digits +
      ' reads as week ' + decoded.week + ' of ' + decoded.year + '. A four-digit code is read as 2000 or ' +
      'later, so ' + yy + ' becomes ' + decoded.year + '.';
    var s2 = 'Age is today minus that week of ' + decoded.year + ', which is ' + ageWords(age.whole) +
      '. The tool then places that age against the tire makers\' limits on this page: inspect yearly from 5 years, ' +
      'Goodyear\'s ' + WINDOW_LOW + ' years for RV tires, and Michelin\'s ' + WINDOW_HIGH + ' years.';
    return [s1, s2];
  }

  /* One result object the rows, the idle text and the explanation all read from. Pure. */
  function resultFor(raw, now) {
    var decoded = decode(raw);
    if (!decoded) return { state: 'nodigits', decoded: null };
    var age = ageInYears(decoded, now);
    var whole = Math.floor(age);
    if (whole < 0) return { state: 'future', decoded: decoded, year: decoded.year };
    return { state: 'ok', decoded: decoded, age: age, whole: whole,
      weekWord: ordinalWeek(decoded.week), win: windowFor(whole) };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      decode: decode, render: render, ageInYears: ageInYears,
      windowFor: windowFor, explain: explain, resultFor: resultFor,
      WINDOW_LOW: WINDOW_LOW, WINDOW_HIGH: WINDOW_HIGH
    };
  }

  /* ------------------------------------------------------------------ browser wiring */

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // The headline the answer panel shows: the same sentence shape the tool has always used.
  function headline(r) {
    return 'Made in the ' + r.weekWord + ' week of ' + r.decoded.year;
  }

  // Back-compat with the old pure render(): still exported above, still returns the sentence.
  function render(decoded, now) {
    if (!decoded) return '';
    var whole = Math.floor(ageInYears(decoded, now));
    return headline({ weekWord: ordinalWeek(decoded.week), decoded: decoded }) +
      ', which makes it ' + ageWords(whole) + ' old.';
  }

  function paint(raw, now) {
    var host = document.getElementById('dot-result');
    if (!host) return;
    var r = resultFor(raw, now);

    if (r.state === 'nodigits') {
      var trimmed = String(raw == null ? '' : raw).replace(/\D/g, '');
      var msg;
      if (trimmed.length === 0) msg = 'Type the last four digits of the code and the date appears here.';
      else if (trimmed.length < 4) msg = 'Four digits needed. Most codes have four. If yours has only three, see the note under the box.';
      else msg = 'That does not read as a date code. The first two digits are the week and the last two are the year.';
      host.innerHTML = '<div class="w-idle">' + esc(msg) +
        (trimmed.length === 0 ? '<br><span>It reads as you type. No button.</span>' : '') + '</div>';
      paintHow(null);
      return;
    }
    if (r.state === 'future') {
      host.innerHTML = '<div class="w-idle">That reads as ' + esc(r.year) +
        ', which has not happened yet. Check the four digits.</div>';
      paintHow(null);
      return;
    }

    var rows = '';
    rows += '<div class="w-total"><span>Made in</span><b>' + esc(String(r.decoded.year)) +
      '</b><small>The ' + esc(r.weekWord) + ' week of ' + esc(String(r.decoded.year)) + '</small></div>';

    rows += '<div class="v-row"><div class="v-dot"></div><div class="v-txt"><b>Age</b>' +
      '<span>From the week it was made to today.</span></div>' +
      '<div class="v-val">' + esc(ageWords(r.whole)) + '</div></div>';

    rows += '<div class="v-row ' + r.win.cls + '"><div class="v-dot"></div><div class="v-txt">' +
      '<b>What tire makers say</b><span>' + esc(r.win.note) + '</span></div>' +
      '<div class="v-val">' + esc(r.win.value) + '</div></div>';

    rows += '<div class="w-disclaimer">This reads the date and nothing else. It does not judge the tire: tread depth, ' +
      'cracking, bulges, repairs and how it was stored all matter as much as the number, and none of them are in four ' +
      'digits. The age limits are Goodyear&#8217;s and Michelin&#8217;s, quoted in &#8220;What the age is for&#8221; below.</div>' +
      '<p class="note-sm">See <a href="/guides/rv-tire-replacement">when to replace RV tires</a>, or <a href="/directory/">find a tire shop</a>.</p>';

    host.innerHTML = rows;
    if (window.RV && window.RV.track) window.RV.track('tool_result', { tool: 'tire-date-code', page: location.pathname });
    paintHow(r);
  }

  function paintHow(r) {
    var how = document.getElementById('dot-how');
    var p1 = document.getElementById('dot-how-1');
    var p2 = document.getElementById('dot-how-2');
    if (!p1 || !p2) return;
    if (!r || r.state !== 'ok') {
      p1.textContent = ''; p2.textContent = '';
      if (how) how.hidden = true;
      return;
    }
    var lines = explain(r.decoded, r);
    p1.textContent = lines[0];
    p2.textContent = lines[1];
    if (how) how.hidden = false;
  }

  function run() {
    var input = document.getElementById('dot-code');
    if (!input) return;
    paint(input.value, new Date());
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function () {
      var input = document.getElementById('dot-code');
      if (!input) return;
      input.addEventListener('input', run);
      run();
    });
  }
})();
