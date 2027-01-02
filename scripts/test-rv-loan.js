/* RV loan calculator test. vm sandbox with DOM stub. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; }
  else { failed++; console.log('FAIL: ' + name); }
}

const elements = {};
function makeEl(id) {
  const listeners = {};
  return {
    id, value: '', innerHTML: '',
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    fire(ev) { (listeners[ev] || []).forEach(fn => fn()); },
  };
}
['l-price', 'l-down', 'l-rate', 'l-term', 'l-terms', 'l-result'].forEach(id => { elements[id] = makeEl(id); });
elements['l-term'].value = '60';

const sandbox = { window: {}, console };
sandbox.document = {
  getElementById: id => elements[id] || null,
  querySelectorAll: () => [],
};
vm.createContext(sandbox);
const code = fs.readFileSync(path.join(ROOT, 'assets/js/viz.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'assets/js/rvloan.js'), 'utf8');
vm.runInContext(code, sandbox);

const RV = sandbox.window.RVLoan;
check('test hooks exported', !!RV && typeof RV.payment === 'function');

// Bankrate worked example: $50,000 at 7.99% for 60 months -> $1,013.58/mo
let r = RV.compute(50000, 0, 7.99, 60);
check('Bankrate example: monthly ~$1,013.58', Math.abs(r.monthly - 1013.58) < 0.01);
// Bankrate: 10-yr -> $606.37/mo, interest $22,764.86
r = RV.compute(50000, 0, 7.99, 120);
check('Bankrate 10yr: monthly ~$606.37', Math.abs(r.monthly - 606.37) < 0.01);
check('Bankrate 10yr: interest ~$22,764.86', Math.abs(r.interest - 22764.86) < 1);

// Investopedia worked example: $30,000 at 3% for 4 years -> $664.03/mo
r = RV.compute(30000, 0, 3, 48);
check('Investopedia example: $664.03/mo', Math.abs(r.monthly - 664.03) < 0.01);

// down payment reduces principal
r = RV.compute(45000, 9000, 9.99, 60);
check('down payment reduces principal', r.principal === 36000);

// zero APR edge case: 12000 at 0% for 24 months = 500/mo
r = RV.compute(12000, 0, 0, 24);
check('zero APR: 12000/24 = 500', Math.abs(r.monthly - 500) < 1e-9);
check('zero APR: no interest', Math.abs(r.interest) < 1e-9);

// live render
elements['l-price'].value = '50000';
elements['l-rate'].value = '7.99';
elements['l-price'].fire('input');
const html = elements['l-result'].innerHTML;
check('renders monthly payment total', html.indexOf('$1,013.58') !== -1);
check('renders total interest', html.indexOf('of that is interest') !== -1);
check('renders the whole cost', html.indexOf('costs you $60,815') !== -1);
check('renders not-a-loan-offer disclaimer', html.indexOf('Not a loan offer') !== -1);

// term change recomputes
elements['l-term'].value = '240';
elements['l-term'].fire('change');
check('term change recomputes (20yr)', elements['l-result'].innerHTML.indexOf('20') !== -1);

// down covers price -> no loan needed
elements['l-down'].value = '50000';
elements['l-down'].fire('input');
check('down covers price shows no-loan message', elements['l-result'].innerHTML.indexOf('No loan needed') !== -1);

// every term is drawn side by side, and exactly one is chosen
elements['l-down'].value = '9000'; elements['l-price'].value = '45000'; elements['l-rate'].value = '7.68'; elements['l-term'].value = '120';
elements['l-price'].fire('input');
const bars = elements['l-terms'].innerHTML;
check('all nine terms are offered', (bars.match(/data-set="l-term"/g) || []).length === 9);
check('one term is pressed, the one in use', (bars.match(/aria-pressed="true"/g) || []).length === 1 && /data-v="120" aria-pressed="true"/.test(bars));
check('the bar and the answer agree', bars.indexOf('<b>$431</b><small>10 yr') !== -1 && elements['l-result'].innerHTML.indexOf('$430.72') !== -1);
check('the whole cost is down payment plus payments', elements['l-result'].innerHTML.indexOf('costs you $60,686') !== -1);

// the three credit score buttons still carry the rates the page's table gives
const page = fs.readFileSync(path.join(ROOT, 'tools/rv-loan.html'), 'utf8');
['7.50', '7.68', '7.77'].forEach(r => check('rate button ' + r, page.indexOf('data-set="l-rate" data-v="' + r + '"') !== -1));
check('the opening loan is labeled an example', /id="vz-ex"[^>]*>Example/.test(page));

// an entry the tool cannot use is named, not ignored
[['l-price', '-100', 'RV price has to be'], ['l-down', 'abc', 'Down payment has to be'], ['l-rate', '-2', 'APR has to be']].forEach(c => {
  elements['l-price'].value = '40000'; elements['l-down'].value = ''; elements['l-rate'].value = '7';
  elements[c[0]].value = c[1]; elements[c[0]].fire('input');
  check('bad entry named: ' + c[0], elements['l-result'].innerHTML.indexOf(c[2]) !== -1);
});

/* Jan 1, 2027: 45k read as $45, 20% down as $20, and a huge rate printed $NaN. */
const loan = (p, d, a) => { elements['l-price'].value = p; elements['l-down'].value = d; elements['l-rate'].value = a; elements['l-term'].value = '120'; elements['l-price'].fire('input'); return elements['l-result'].innerHTML; };
check('45k is 45,000', loan('45k', '9k', '7.68').indexOf('$430.72') !== -1);
check('20% down is a share of the price', loan('45000', '20%', '7.68').indexOf('$430.72') !== -1);
['7 3/4', '50000', '101'].forEach(a => { const h = loan('45000', '9000', a); check('a rate of ' + a + ' is asked about', /Check the rate/.test(h) && !/NaN/.test(h)); });
check('no NaN at the highest rate it takes', !/NaN/.test(loan('45000', '0', '100') + elements['l-terms'].innerHTML));

console.log(`rv-loan test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
