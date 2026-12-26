// The claim check, run through the real Worker against a real SQLite database,
// with the listing file, the business website and the mail service faked.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readShard } from '../workers/claim-verify.js';
import worker, { sendLiveNotices, sendDeclineNotices } from '../workers/claim-form.js';

const db = new DatabaseSync(':memory:');
const stmt = (sql, args = []) => ({
  bind: (...a) => stmt(sql, a),
  first: async () => db.prepare(sql).get(...args) || null,
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
});
const DB = { prepare: (sql) => stmt(sql), batch: async (list) => { const out = []; for (const s of list) out.push(await s.run()); return out; } };

let site = '';
let mini = false;
let mails = [];
const owner = [];
const rows = [{ n: 'Acme RV', p: '(555) 111-2222', u: 'https://www.acmerv.com/' },
  { n: 'Shared Host RV', p: '(555) 111-2222', u: 'https://shared.comcastbiz.net/' }];
globalThis.fetch = async (url, init) => {
  url = String(url);
  if (url.includes('api.resend.com')) { mails.push(JSON.parse(init.body)); return new Response('{}'); }
  if (url.includes('/assets/js/listings/')) return new Response((mini ? '' : '/* x */\n') + 'window.RV_LISTINGS_OR' + (mini ? '=' : ' = ') + JSON.stringify(rows) + ';\n');
  return new Response(site);
};
const env = { DB, RESEND_API_KEY: 'test', DESTINATION: 'o@example.com', EMAIL: { send: async (m) => owner.push(m) } };
const post = (path, body) => worker.fetch(new Request('https://w.test' + path, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), env);
const tokenIn = (mail) => /\?t=([a-f0-9]{64})/.exec(mail.text)[1];

async function claim(extra) {
  for (const t of ['claims', 'listing_record', 'claim_events']) { try { db.exec('DELETE FROM ' + t); } catch (e) { /* first run */ } }
  mails = []; owner.length = 0;
  await post('/claim', { business: 'Acme RV', state: 'OR', claimant_name: 'Pat', idem_key: 'key-' + Math.random(), kind: 'claim', ...extra });
  await post('/claim/confirm', { token: tokenIn(mails[0]) });
  const row = db.prepare('SELECT status FROM claims').get();
  const rec = db.prepare('SELECT phone, proof FROM listing_record').get();
  return { status: row.status, rec, subject: owner.at(-1).subject };
}

const cases = [
  ['domain email, new phone', '', { email: 'pat@acmerv.com', new_phone: '503 999 0000' }, 'approved', 'domain_email'],
  ['free mail printed on their site', '<a href="mailto:acme@gmail.com">x</a>', { email: 'acme@gmail.com' }, 'approved', 'published_email'],
  ['free mail, phone change', '<a href="mailto:acme@gmail.com">x</a>', { email: 'acme@gmail.com', new_phone: '503 999 0000' }, 'email_confirmed', null],
  ['stranger, site shows nothing', '', { email: 'x@gmail.com' }, 'email_confirmed', null],
  ['address only in a script', '<script>a="x@gmail.com"</script>', { email: 'x@gmail.com' }, 'email_confirmed', null],
  ['wrote a description', '', { email: 'pat@acmerv.com', new_description: 'We fix RVs.' }, 'email_confirmed', null],
  ['different website', '', { email: 'pat@acmerv.com', new_website: 'https://evil.example' }, 'email_confirmed', null],
  ['stranger on a shared host', '', { business: 'Shared Host RV', email: 'x@comcastbiz.net' }, 'email_confirmed', null],
  ['junk phone', '', { email: 'pat@acmerv.com', new_phone: 'same as listed' }, 'email_confirmed', null],
  ['address in an HTML comment', '<!-- <a href="mailto:x@gmail.com">x</a> -->', { email: 'x@gmail.com' }, 'email_confirmed', null],
  ['two free mailboxes on the site', '<a href="mailto:x@gmail.com">a</a><a href="mailto:y@gmail.com">b</a>', { email: 'x@gmail.com' }, 'email_confirmed', null],
  ['not in the directory', '', { email: 'pat@acmerv.com', business: 'Other RV' }, 'email_confirmed', null],
];
for (const [name, html, extra, status, proof] of cases) {
  site = html;
  const got = await claim(extra);
  assert.equal(got.status, status, name);
  assert.equal(got.rec ? got.rec.proof : null, proof, name);
  console.log('ok   ' + name + ' -> ' + got.subject);
}

mini = true;
let got0 = await claim({ email: 'pat@acmerv.com' });
assert.equal(got0.status, 'approved', 'minified listing file, as served live');
console.log('ok   minified listing file');
site = '<a href="mailto:info@acmerv.com">mail</a>';
let got = await claim({ email: 'x@gmail.com' });
assert.equal(got.status, 'email_confirmed');
assert.equal(mails[1].to, 'info@acmerv.com');
const second = tokenIn(mails[1]);
assert.equal((await post('/claim/confirm', { token: second })).status, 200);
assert.equal(db.prepare('SELECT status FROM claims').get().status, 'approved');
assert.equal(db.prepare('SELECT phone FROM listing_record').get().phone, null);
assert.equal((await post('/claim/confirm', { token: second })).status, 400, 'link works once');
console.log('ok   second link to the published address approves, once');

await claim({ email: 'x@gmail.com' });
db.exec("INSERT INTO listing_record (listing_key, tier, phone, proof, source_claim_id, version, updated_at) VALUES ('or:acme-rv', 'claimed', '(503) 222-3333', 'callback', 'other', 1, 1)");
await post('/claim/confirm', { token: tokenIn(mails[1]) });
assert.equal(db.prepare('SELECT phone FROM listing_record').get().phone, '(503) 222-3333', 'a late click never overwrites');
assert.equal(db.prepare('SELECT status FROM claims').get().status, 'email_confirmed');
console.log('ok   a late business click does not overwrite a newer approval');

mini = false; site = '';
await claim({ email: 'pat@acmerv.com' });
mails = [];
assert.equal(await sendLiveNotices(env), 0, 'approved but not published yet');
rows[0].own = true;
assert.equal(await sendLiveNotices(env), 1);
assert.equal(mails[0].to, 'pat@acmerv.com');
assert.equal(mails[0].reply_to, 'contact@originrv.com');
assert.equal(await sendLiveNotices(env), 0, 'only once');
console.log('ok   listing-is-live email: waits for publish, sends once');

db.exec("UPDATE claims SET status = 'rejected', decision_note = 'other', notified_at = NULL, confirmed_at = 1");
mails = [];
assert.equal(await sendDeclineNotices(env), 0, 'an ordinary reject emails nobody');
db.exec("UPDATE claims SET decision_note = 'not_rv'");
assert.equal(await sendDeclineNotices(env), 1);
assert.match(mails[0].text, /only lists RV service/);
assert.equal(mails[0].reply_to, 'contact@originrv.com');
assert.equal(await sendDeclineNotices(env), 0, 'only once');
console.log('ok   decline email: only for not_rv, sends once');

const newBiz = { kind: 'new', business: 'Tire Co', city: 'Bend', state: 'OR', email: 'a@tireco.com', claimant_name: 'Al', new_phone: '541-555-0100', type: 'mobile', idem_key: 'idem-rvonly-1' };
let res = await post('/claim', newBiz);
assert.equal(res.status, 400, 'a new business without the RV box is refused');
assert.match((await res.json()).error, /Only RV service providers/);
console.log('ok   new listing needs the RV service provider box');

assert.deepEqual(readShard("window.X=[{n:'A',d:'say \\'hi\\'',u:`https://a.co`,e:!1,r:!0,ll:[-1.5,.5],\"q\":null}];"),
  [{ n: 'A', d: "say 'hi'", u: 'https://a.co', e: false, r: true, ll: [-1.5, 0.5], q: null }]);
console.log('ok   minified listing literal');
