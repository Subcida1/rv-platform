// Checking a confirmed claim without phoning anybody. Three answers:
//   approve       the email proves it: it is on the listed website's domain, or it is
//                 an address printed on that website
//   ask_business  send a second link to the address the business itself publishes
//   manual        leave it for a person (yes or no)
// Nothing here publishes. An approved claim still waits for the next site build.
// The listed website comes from OUR directory data, never from the claimant.

const MAX_PAGE = 600000;

export const digits = (s) => String(s || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

export function hostOf(url) {
  try {
    return new URL(String(url)).hostname.toLowerCase().replace(/^www\./, '');
  } catch (e) {
    return '';
  }
}

// EXACT host only. A parent domain proves nothing on a shared host (x.comcastbiz.net).
const sameSite = (domain, host) => !!domain && domain === host;

// Chains: one mailbox domain, many branches. A new phone from one of these needs a person.
const CHAINS = new Set(['rv.campingworld.com', 'campingworld.com', 'bluecompassrv.com', 'campersinn.com', 'midwestcampers.com']);

export function tidyPhone(s) {
  const d = digits(s);
  return /^[2-9]\d{9}$/.test(d) && /^[\d\s().+-]+$/.test(String(s)) ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : '';
}

export function publishedEmails(html, host, freemail) {
  const found = [];
  const add = (raw) => {
    const e = String(raw).trim().toLowerCase().replace(/^mailto:/, '');
    const m = /^[a-z0-9._+-]+@([a-z0-9.-]+\.[a-z]{2,})$/.exec(e);
    if (!m || found.indexOf(e) >= 0) return;
    // the business's own domain, or a free mailbox. Never a web designer or a tracker.
    if (sameSite(m[1], host) || freemail.has(m[1])) found.push(e);
  };
  // only visible mail links: not ones inside comments, scripts or styles
  const visible = String(html).replace(/<!--[\s\S]*?(-->|$)/g, '').replace(/<(script|style)\b[\s\S]*?(<\/\1\s*>|$)/gi, '');
  for (const m of visible.matchAll(/href\s*=\s*["']mailto:([^"'?]+)/gi)) {
    let v = m[1].replace(/&#64;/g, '@');
    try { v = decodeURIComponent(v); } catch (e) { /* keep as written */ }
    add(v);
  }
  return pickPublished(found, host);
}

// Own-domain addresses first. Two or more different free mailboxes on one site means we
// cannot tell the business's from a designer's, so none of them counts.
export function pickPublished(list, host) {
  const own = list.filter((e) => e.split('@')[1] === host);
  const free = list.filter((e) => e.split('@')[1] !== host);
  return free.length === 1 ? own.concat(free) : own;
}

export function decide(f) {
  const manual = (reason) => ({ action: 'manual', reason });
  if (f.claim.kind === 'new') return manual('new business, not in the directory yet');
  if (!f.listing) return manual('no listing matches that name');
  if (f.alreadyClaimed) return manual('this listing is already claimed');
  if (f.rivals) return manual('someone else is claiming this listing too');
  if (f.claim.new_desc) return manual('they wrote a description, which needs reading');
  const host = hostOf(f.listing.u);
  if (!host || f.isPlatform(host) || f.freemail.has(host)) return manual('the listing has no website of its own');
  if (f.claim.new_website && hostOf(/^https?:/i.test(f.claim.new_website) ? f.claim.new_website : 'https://' + f.claim.new_website) !== host) {
    return manual('they want a different website');
  }
  const domain = f.claim.email_domain;
  const typed = String(f.claim.new_phone || '').trim();
  const phoneChange = !!typed && digits(typed) !== digits(f.listing.p);
  if (phoneChange && !tidyPhone(typed)) return manual('the new phone number does not look like one');
  if (!f.freemail.has(domain) && sameSite(domain, host)) {
    if (phoneChange && (f.sharedHost || CHAINS.has(host))) return manual('phone change at a business with several locations');
    return { action: 'approve', proof: 'domain_email', phone: phoneChange ? tidyPhone(typed) : null };
  }
  if (phoneChange) return manual('phone change from an address that is not on their domain');
  const email = String(f.claim.email).trim().toLowerCase();
  if (f.published.indexOf(email) >= 0) return { action: 'approve', proof: 'published_email' };
  if (f.published.length) return { action: 'ask_business', to: f.published[0] };
  return manual('their website shows no email address to check against');
}

async function fetchText(url, host) {
  const r = await fetch(url, {
    headers: { 'User-Agent': 'OriginRV-claim-check' },
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok || (r.url && !sameSite(host, hostOf(r.url)))) return '';
  return (await r.text()).slice(0, MAX_PAGE);
}

// The live listing file is MINIFIED by the publish step: single or backtick quotes,
// bare keys, !0 and !1. It is not JSON, and a Worker may not eval, so read the literal.
export function readShard(text) {
  const start = /=\s*\[/.exec(text);
  if (!start) throw new Error('listing file not understood');
  let i = start.index + start[0].length - 1;
  const fail = () => { throw new Error('listing file not understood at ' + i); };
  const skip = () => { const m = /^(\s+|\/\*[\s\S]*?\*\/)+/.exec(text.slice(i, i + 400)); if (m) i += m[0].length; };
  const ESC = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0', '\n': '' };
  function str() {
    const q = text[i++];
    let out = '';
    while (i < text.length && text[i] !== q) {
      let c = text[i++];
      if (c === '\\') {
        c = text[i++];
        if (c === 'u' || c === 'x') {
          const m = c === 'x' ? /^[0-9a-fA-F]{2}/.exec(text.slice(i, i + 2))
            : /^(\{[0-9a-fA-F]+\}|[0-9a-fA-F]{4})/.exec(text.slice(i, i + 10));
          if (!m) fail();
          i += m[0].length;
          c = String.fromCodePoint(parseInt(m[0].replace(/[{}]/g, ''), 16));
        } else if (c in ESC) c = ESC[c];
      }
      out += c;
    }
    if (text[i++] !== q) fail();
    return out;
  }
  function value() {
    skip();
    const c = text[i];
    if (c === '"' || c === "'" || c === '`') return str();
    if (c === '[' || c === '{') {
      const end = c === '[' ? ']' : '}';
      const out = c === '[' ? [] : {};
      i++;
      for (skip(); text[i] !== end; skip()) {
        if (c === '[') out.push(value());
        else {
          let key;
          if (text[i] === '"' || text[i] === "'") key = str();
          else { const m = /^[A-Za-z_$][\w$]*/.exec(text.slice(i, i + 60)); if (!m) fail(); key = m[0]; i += key.length; }
          skip();
          if (text[i++] !== ':') fail();
          out[key] = value();
        }
        skip();
        if (text[i] === ',') i++;
        else if (text[i] !== end) fail();
      }
      i++;
      return out;
    }
    const m = /^(!0|!1|true|false|null|-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?)/.exec(text.slice(i, i + 40));
    if (!m) fail();
    i += m[0].length;
    if (m[0] === '!0' || m[0] === 'true') return true;
    if (m[0] === '!1' || m[0] === 'false') return false;
    return m[0] === 'null' ? null : Number(m[0]);
  }
  return value();
}

export async function findListing(base, listingKey, slug) {
  const [st, name] = listingKey.split(':');
  const r = await fetch(base + '/assets/js/listings/listings-' + st + '.js', { signal: AbortSignal.timeout(8000) });
  if (!r.ok) return null;
  const text = await r.text();
  const rows = readShard(text);
  const row = rows.find((x) => slug(x.n) === name);
  if (!row) return null;
  const host = hostOf(row.u);
  return { ...row, sharedHost: !!host && rows.filter((x) => hostOf(x.u) === host).length > 1 };
}

export async function sitePublishedEmails(url, freemail) {
  const host = hostOf(url);
  if (!host) return [];
  const pages = [url];
  for (const path of ['/contact', '/contact-us']) pages.push(new URL(path, url).href);
  const all = [];
  for (const page of pages) {
    try {
      for (const e of publishedEmails(await fetchText(page, host), host, freemail)) {
        if (all.indexOf(e) < 0) all.push(e);
      }
    } catch (e) { /* a page that will not load has published nothing */ }
  }
  return pickPublished(all, host);
}
