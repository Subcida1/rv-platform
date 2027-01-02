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

  /* The digits that can be a date: the last group only. Jan 1, 2027: a plant code such as U2LL used to
     lend its digit to a three-digit 1990s date, so "U2LL LMLR 424" read as week 24 of 2024, in green.
     A date typed in two halves ("35 11") still counts. */
  function dateDigits(raw) {
    var text = String(raw == null ? '' : raw).trim();
    var halves = /(?:^|[^\da-z])(\d\d)[^\da-z]+(\d\d)[^\da-z]*$/i.exec(text);
    if (halves) return halves[1] + halves[2];
    /* "35/2023" has the year written in full. Its last four digits are the year, not a date, so every digit
       goes back and the page asks for the code as it is on the tire. */
    var fullYear = /(?:^|[^\da-z])(\d{1,2})[^\da-z]+((?:19|20)\d\d)[^\da-z]*$/i.exec(text);
    if (fullYear) return fullYear[1] + fullYear[2];
    var last = /(\d+)[^\da-z]*$/i.exec(text);
    return last ? last[1] : '';
  }

  /* Decode four digits into a week and a year. Returns null when the input cannot be
   * four digits, because the honest answer to bad input is to say so. The raw string is
   * kept intact first: "0308" must never pass through parseInt or Number, or the leading
   * zero is lost and it looks like a three-digit pre-2000 code. */
  function decode(raw) {
    var s = dateDigits(raw);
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
       years in service (the DOT date when the in-service date is unknown). Carlisle, for trailer
       tires: consider replacing after three years, replace after five in all cases (Dec 31, 2026). */
    if (wholeYears < 5) return { value: 'Under 5 years', cls: '',
      note: 'On a trailer, Carlisle says to consider replacing the tires after three years. Check tread, cracks and bulges before each trip.' };
    if (wholeYears < WINDOW_LOW) return { value: 'Inspect or replace', cls: 'warn',
      note: 'On a trailer, Carlisle says to replace the tires after five years in all cases. On a motorhome, Michelin says to have a tire specialist inspect them at least once a year from five years in service.' };
    if (wholeYears < WINDOW_HIGH) return { value: 'Replace soon', cls: 'warn',
      note: 'Goodyear: replace RV tires six years after they went into service, or six years from this date if you do not know when. Michelin allows ten. On a trailer, Carlisle says to replace the tires after five years in all cases. Go by your own tire maker.' };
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
      'Goodyear\'s ' + WINDOW_LOW + ' years for RV tires, and Michelin\'s ' + WINDOW_HIGH + ' years. On a trailer, Carlisle says replace at 5.';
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

  /* The age on a line, colored by the makers' limits: 5 to 6 inspect yearly, 6 to 10 replace soon, 10 on replace now. */
  function ageBar(age) {
    var span = 13, x = age === null ? 0 : Math.min(age, span) / span * 100;
    var zone = function (years, words) { return '<i style="width:' + (years / span * 100).toFixed(2) + '%">' + words + '</i>'; };
    return '<div class="vz-age">' + (age === null ? '' : '<div class="p" style="left:' + x.toFixed(1) + '%;--sh:' + (x < 8 ? '-10%' : x > 90 ? '-90%' : '-50%') + '"><b>Your tire</b></div>') +
      '<div class="z">' + zone(5, 'Check each trip') + zone(1, '') + zone(4, 'Replace soon') + zone(3, 'Replace now') + '</div>' +
      '<div class="n">' + [0, 5, 6, 10].map(function (y) { return '<span style="left:' + (y ? (y / span * 100).toFixed(1) : 1) + '%">' + y + '</span>'; }).join('') + '<span class="yr">years</span></div></div>' +
      '<p class="note-sm">Yellow, year 5: Michelin says have a tire specialist inspect it every year. Year 6: Goodyear\'s limit for RV tires. Year 10: Michelin\'s limit. On a trailer, Carlisle says to replace the tires after five years. Cracks or bulges mean replace it at any age.</p>';
  }

  function paint(raw, now) {
    var V = window.RVViz, host = document.getElementById('dot-result'), wall = document.getElementById('dot-wall'), read = document.getElementById('dot-read');
    if (!host) return;
    var r = resultFor(raw, now), digits = r.decoded ? r.decoded.digits : '';
    if (wall) wall.innerHTML = V.sidewall('dot-arc', 'DOT&#160;U2LL&#160;LMLR&#160;<tspan class="yl">' + (digits.slice(0, 2) || 'WW') + '</tspan><tspan class="bl">' + (digits.slice(2) || 'YY') + '</tspan>');

    if (r.state !== 'ok') {
      var typed = dateDigits(raw), msg, more = '';
      if (r.state === 'future') { msg = 'That reads as ' + r.year + ', which has not happened yet'; more = 'Check the four digits.'; }
      else if (typed.length === 0) { msg = 'Type the last four digits'; more = 'The age appears here as you type.'; }
      else if (typed.length < 4) { msg = 'Four digits needed'; more = 'Only three on the tire? It was made before 2000. Replace it before you drive on it.'; }
      else if (typed.length > 4) { msg = 'Type only the last four digits'; more = 'They are the last group on the code.'; }
      else { msg = 'That does not read as a date code'; more = 'The first two digits are the week, 01 to 53. The last two are the year.'; }
      host.innerHTML = V.top('Tire age', 'Not yet', '', true) + V.say('', msg, more) + ageBar(null);
      if (read) read.innerHTML = '';
      V.done('', msg);
      paintHow(null);
      return;
    }

    host.innerHTML = V.top(r.whole < 1 ? 'Your tire is' : 'Your tire is about', r.whole < 1 ? 'Under 1' : r.whole, r.whole <= 1 ? 'year old' : 'years old') +
      V.say(r.win.cls || 'ok', r.win.value, r.win.note + ' Made the ' + r.weekWord + ' week of ' + r.decoded.year + '.') + ageBar(r.age);
    if (read) read.innerHTML = '<div>Week<b>' + r.decoded.week + '</b>Around ' + new Date(r.decoded.year, 0, 1 + (r.decoded.week - 1) * 7).toLocaleString('en-US', { month: 'long' }) + '</div>' +
      '<div>Year<b>' + r.decoded.year + '</b>From the last two</div>';
    V.done(r.win.cls || 'ok', ageWords(r.whole) + ' old', r.win.value);
    V.track('tire-date-code');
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
