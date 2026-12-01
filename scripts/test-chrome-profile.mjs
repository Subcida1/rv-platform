/* Chrome profile sweep test. The sweep exists to clean up after stages that DIED: it runs in
   ci.sh's EXIT/INT/TERM trap and in the crontab every six minutes. It must never do the
   opposite and kill a stage that is still running. On 2026-11-29 it did, and every browser
   stage of a live gate became a socket death with no verdict -- which reads exactly like a page
   defect and cost a 30-minute wait before anyone read it. The rules are pinned here: which leaf
   names an owner, and what counts as "in use".

   This reads the leaf formats out of the stage scripts rather than restating them, so a stage
   that changes its profile name in a way the sweep cannot parse fails HERE, not six hours later
   in someone else's gate. */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ownerPidOf, profileInUse, sweepOrphanProfiles, chromeBrowserProcesses, singletonInUse, sandboxTmp } from './lib/chrome-profile.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; }
  else { failed++; console.log('FAIL: ' + name); }
}

// ---------------------------------------------------------------- 1. leaf -> owner pid
// Every browser stage that ci.sh runs names its owner in the profile leaf.
const STAGES = ['check-link-visibility.mjs', 'check-alignment.mjs', 'check-a11y.mjs',
  'check-word-spacing.mjs', 'check-heading-space.mjs', 'check-diagram-fit.mjs'];
const ME = 4242;
for (const stage of STAGES) {
  const src = fs.readFileSync(path.join(ROOT, 'scripts', stage), 'utf8');
  const m = /const PROFILE_LEAF = `([^`]+)`/.exec(src);
  check(`${stage}: declares a PROFILE_LEAF`, !!m);
  if (!m) continue;
  let leaf = m[1].replace('${process.pid}', String(ME));
  check(`${stage}: the leaf names the pid in a form the sweep can read (${leaf})`,
    ownerPidOf(leaf) === ME);
  // check-heading-space appends its CDP port: cdp-heading-<pid>-<port>. Reading the LAST
  // number as the pid made the sweep kill a live heading stage; this is that case.
  if (/\$\{cdpPort\}|\$\{CDP\}/.test(src)) {
    const withPort = `${leaf}-9222`;
    check(`${stage}: a trailing port does not shadow the pid (${withPort})`,
      ownerPidOf(withPort) === ME);
  }
}

// The one-shot audit scripts use fixed leaves with no pid: no owner to ask about.
for (const leaf of ['cdp-audit', 'cdp-mobile', 'cdp-colour', 'cdp-balance', 'cdp-render2']) {
  check(`${leaf}: no pid is named`, ownerPidOf(leaf) === null);
}
check('a non-cdp name is not a profile', ownerPidOf('chrome-layout') === null);

// ---------------------------------------------------------------- 2. in use, or abandoned
const dirs = [];
function mkdir(leaf, ageMin = 0) {
  const dir = `/tmp/${leaf}`;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'f'), 'x');
  if (ageMin) {
    const t = new Date(Date.now() - ageMin * 60 * 1000);
    fs.utimesSync(dir, t, t);
    fs.utimesSync(path.join(dir, 'f'), t, t);
  }
  dirs.push(dir);
  return dir;
}
try {
  const live = mkdir(`cdp-test-live-${process.pid}`);
  check('a fresh profile whose owner is alive is IN USE', profileInUse(live) === true);

  const dead = mkdir('cdp-test-dead-999999');
  check('a fresh profile whose owner is gone is an ORPHAN', profileInUse(dead) === false);

  const stale = mkdir(`cdp-test-stale-${process.pid}`, 30);
  check('a profile untouched for 30 min is an ORPHAN even with a live-looking pid',
    profileInUse(stale) === false);

  // holdersOf deliberately excludes the calling process -- the sweep must not kill itself --
  // so a real holder has to be a separate process for this to mean anything.
  const held = mkdir('cdp-test-held');
  const holder = spawn(process.execPath,
    ['-e', `require('fs').openSync(${JSON.stringify(path.join(held, 'f'))}, 'r'); setTimeout(() => {}, 20000);`],
    { stdio: 'ignore' });
  const settle = async (want) => {
    for (let i = 0; i < 24; i++) {
      if (profileInUse(held, { pid: null }) === want) return true;
      await new Promise((r) => setTimeout(r, 250));
    }
    return false;
  };
  check('a pid-less profile a live process is holding is IN USE', await settle(true));
  check('...and the sweep leaves that one alone too',
    sweepOrphanProfiles({ quiet: true }).skipped.includes('cdp-test-held'));
  holder.kill('SIGKILL');
  await new Promise((r) => holder.on('exit', r));
  check('once the holder is gone the leftover is an ORPHAN (no 15-minute wait)',
    await settle(false));

  const loose = mkdir('cdp-test-loose');
  check('a pid-less profile nobody holds is an ORPHAN',
    profileInUse(loose, { pid: null, holders: [] }) === false);

  // ------------------------------------------------------------ 3. the sweep, end to end
  const live2 = mkdir(`cdp-test-sweep-${process.pid}`);
  const dead2 = mkdir('cdp-test-sweep-999999');
  const r = sweepOrphanProfiles({ quiet: true });
  check('the sweep leaves the live run alone', fs.existsSync(live2));
  check('...and says so', r.skipped.includes(path.basename(live2)));
  check('the sweep reaps the leftover', !fs.existsSync(dead2));
  check('...and says so', r.removed.some((d) => d.endsWith('cdp-test-sweep-999999')));
  // ------------------------------------------- 4. a live Chrome's handoff state (2026-11-30)
  // The singleton dir in the flatpak sandbox tmp is how a RUNNING Chrome is found: a later launch
  // connects to its socket and hands the window over. The sweep deleted it anyway, because its
  // liveness test asked lsof and lsof cannot see inside the sandbox -- `lsof -t +D <dir>` returned
  // nothing for a browser that was provably alive with its entry on disk. Every PWA icon then
  // became a second browser that lost the profile lock and died in ~3.5s. These pin the
  // replacement rule: the browser PROCESS is the proof, and an entry older than every running
  // browser is still a leftover.
  const procs = chromeBrowserProcesses();
  check('a "browser" is never a crashpad handler or a --type= child', procs.every((p) => {
    let cmd = '';
    try { cmd = fs.readFileSync(`/proc/${p.pid}/cmdline`, 'utf8').replace(/\0/g, ' '); } catch { return true; }
    return !cmd.includes('crashpad_handler') && !cmd.includes('--type=');
  }));

  const sbTmp = sandboxTmp();
  if (sbTmp) {
    const sbEntry = path.join(sbTmp, `com.google.Chrome.sweeptest-${process.pid}`);
    dirs.push(sbEntry);
    fs.rmSync(sbEntry, { recursive: true, force: true });
    fs.mkdirSync(sbEntry, { recursive: true });
    fs.symlinkSync('13979973955896913778', path.join(sbEntry, 'SingletonCookie'));
    fs.writeFileSync(path.join(sbEntry, 'SingletonSocket'), '');
    const entryMtime = fs.statSync(sbEntry).mtimeMs;

    // The rule, with the process list injected so the verdict cannot depend on this machine.
    check('an entry written at launch, by a browser already running, is IN USE',
      singletonInUse(sbEntry, [{ pid: 1, startedMs: entryMtime - 5000 }]) === true);
    check('an entry older than every running browser is NOT in use',
      singletonInUse(sbEntry, [{ pid: 1, startedMs: entryMtime + 60 * 60 * 1000 }]) === false);
    check('no browser running at all: NOT in use', singletonInUse(sbEntry, []) === false);
    check('an unreadable entry is left alone',
      singletonInUse(path.join(sbTmp, `nothing-here-${process.pid}`), []) === true);

    // End to end. Only meaningful with a real browser up, so say which case ran.
    if (procs.length) {
      sweepOrphanProfiles({ quiet: true });
      check('the sweep leaves a live browser\'s singleton entry alone', fs.existsSync(sbEntry));
    } else {
      console.log('note: no flatpak chrome running -- the live-entry sweep check was skipped');
    }
    // Age the probe OLDER THAN EVERY LIVE BROWSER, not merely an hour. The sweep's rule is
    // "an entry older than every running browser is a leftover" (see singletonInUse): aging it
    // a flat 1h only makes it reapable when no browser on the box has been up for more than an
    // hour. On a machine with a long-lived browser -- the exact handoff case the code supports --
    // a 1h-old probe is still "newer than a running browser" and is correctly left alone, which
    // reported a healthy sweep as broken. Anchor the age to the process list instead.
    const oldestStart = procs.length ? Math.min(...procs.map((p) => p.startedMs)) : Date.now();
    const old = new Date(oldestStart - 60 * 60 * 1000);
    fs.utimesSync(sbEntry, old, old);
    sweepOrphanProfiles({ quiet: true });
    check('the sweep still reaps a leftover singleton entry', !fs.existsSync(sbEntry));
  }
} finally {
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true });
}

console.log(`chrome profile sweep test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
