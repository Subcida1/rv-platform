/* Where a flatpak Chrome actually puts --user-data-dir, and how to delete it.
 *
 * THE BUG THIS EXISTS FOR (2026-10-04). check-a11y.mjs and check-diagram-fit.mjs
 * both ran this, verbatim:
 *
 *     const PROFILE = `/tmp/cdp-a11y-${process.pid}`;
 *     fs.rmSync(PROFILE, { recursive: true, force: true });   // cleanup, on exit
 *
 * and both leaked every profile they ever made. Flatpak gives the app a PRIVATE
 * /tmp, so `--user-data-dir=/tmp/cdp-a11y-1234` is written to
 *
 *     $XDG_RUNTIME_DIR/.flatpak/com.google.Chrome/tmp/cdp-a11y-1234
 *
 * on the host, while `rmSync('/tmp/cdp-a11y-1234')` deletes the host path --
 * which Chrome never touched. `force: true` swallowed the difference, so the
 * cleanup reported success every time and removed nothing.
 *
 * Measured that evening: 28 stale profiles, 1.6 GB, in a 1.6 GB tmpfs, and the
 * XDG runtime dir at 100%. The symptom is not "some profiles left behind" --
 * it is that NOTHING FLATPAK CAN START, with the error
 *
 *     error: fallocate: No space left on device
 *
 * which reads as "the disk is full" while `df -h /` shows 178 GB free. The one
 * number that would have named it is `df -h $XDG_RUNTIME_DIR`.
 *
 * So the rule: the string handed to Chrome is the sandbox's view, the path
 * handed to rmSync has to be the host's, and they are not the same string.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** The host directory that a flatpak app sees as /tmp. null when unset. */
export function sandboxTmp(appId = 'com.google.Chrome') {
  const rt = process.env.XDG_RUNTIME_DIR || defaultRuntimeDir();
  if (!rt) return null;
  const p = path.join(rt, '.flatpak', appId, 'tmp');
  return fs.existsSync(p) ? p : null;
}

/** XDG_RUNTIME_DIR's conventional value when a minimal environment (cron) omits it.
 *  Without this the sweep cleans host /tmp and misses the directory flatpak Chrome actually
 *  writes to -- the exact place the 1.6 GB of orphaned profiles lived. Cron's environment has
 *  no XDG_RUNTIME_DIR, so falling back to /run/user/<uid> is the difference between the sweep
 *  working under cron and the sweep being blind under cron. */
export function defaultRuntimeDir() {
  if (process.env.XDG_RUNTIME_DIR) return process.env.XDG_RUNTIME_DIR;
  if (typeof process.getuid === 'function' && fs.existsSync(`/run/user/${process.getuid()}`))
    return `/run/user/${process.getuid()}`;
  return null;
}

/** Every host path a `--user-data-dir=/tmp/<leaf>` actually writes to. */
export function profileOnDisk(leaf) {
  const out = [path.join('/tmp', leaf)];
  const sb = sandboxTmp();
  if (sb) out.push(path.join(sb, leaf));
  return out;
}

/** Delete a profile by the same leaf name that was passed to Chrome. */
export function removeProfile(leaf) {
  for (const p of profileOnDisk(leaf)) fs.rmSync(p, { recursive: true, force: true });
}

/**
 * How full the runtime tmpfs is, 0..1. Worth printing when it is high: it is
 * the only number that explains "No space left on device" on a machine with a
 * nearly empty disk.
 */
export function runtimeFullness() {
  const rt = defaultRuntimeDir();
  if (!rt) return null;
  try {
    const s = fs.statfsSync(rt);
    return 1 - s.bavail / s.blocks;
  } catch { return null; }
}

/** Say it out loud when the runtime dir is close to the ceiling. */
export function warnIfRuntimeFull(where = 'headless Chrome') {
  const f = runtimeFullness();
  if (f === null || f < 0.85) return;
  console.error(`warning: $XDG_RUNTIME_DIR is ${(f * 100).toFixed(0)}% full. `
    + `${where} will fail with "fallocate: No space left on device" while df shows a nearly empty disk.\n`
    + `         inspect: du -sh $XDG_RUNTIME_DIR/.flatpak/*/tmp/* | sort -rh | head`);
}

/* THE TEARDOWN IS NOT ENOUGH ON ITS OWN (2026-11-26).

 * Every browser check deletes its own profile in a cleanup() wired to process.on('exit'),
 * and that works while the check runs to completion. It does NOT survive the two ways a
 * gate actually dies:

 *   1. SIGKILL/SIGTERM. process.on('exit') does not fire for a signal. cron's flock, a
 *      container stop, or a cancelled run kills node outright and cleanup() never runs.

 *   2. The reparented sandbox. The check spawns `flatpak run com.google.Chrome`, which
 *      becomes the process-group leader; the real Chrome runs inside bubblewrap and is
 *      reparented to `systemd --user`, OUTSIDE that group. `process.kill(-pid)` reaches
 *      flatpak and misses bwrap + /app/extra/chrome, which keep the profile dir open. The
 *      rmSync then fails on a busy tree and `force: true` swallows it.

 * Both leave a live headless Chrome holding a `cdp-*` profile that survives every later
 * cleanup -- measured on 2026-11-25: four such orphans, 1.1 GB, in a 1.6 GB tmpfs. The
 * per-check fix cannot see this; only a sweep that runs AFTER the stage, from outside it,
 * can. So the gate calls sweepOrphanProfiles() once at the end, in the same shell that
 * would otherwise exit -- it finds any process still holding a cdp-* profile and removes
 * every cdp-* profile left behind, regardless of which stage died and how.
 */
const CDP_LEAF = /(?:^|[\\/])cdp-[A-Za-z0-9._-]+/;

/** Every cdp-* profile dir currently on disk, host /tmp and the flatpak sandbox alike. */
export function orphanProfileDirs() {
  const out = [];
  const dirs = [path.join('/tmp')];
  const sb = sandboxTmp();
  if (sb) dirs.push(sb);
  for (const d of dirs) {
    let entries = [];
    try { entries = fs.readdirSync(d); } catch { continue; }
    for (const e of entries) if (e.startsWith('cdp-')) out.push(path.join(d, e));
  }
  return out;
}

/* A SWEEP THAT KILLS THE LIVE RUN IT IS MEANT TO CLEAN UP AFTER (2026-11-29).

 * The sweep reaped every process holding a cdp-* profile, live or orphan. The crontab runs it
 * every 6 minutes OUTSIDE /tmp/rvci.lock:

 *     (every 6 min) node scripts/lib/chrome-profile.mjs --sweep; flock -n /tmp/rvci.lock bash scripts/ci.sh

 * so it fired in the MIDDLE of a gate, killed that gate's stage Chrome, and the stage died with
 * `Detected unsettled top-level await` and exit 13 -- a red gate that names no site defect and
 * reads exactly like a page defect. Measured that evening: two solo stage runs died 1s and 2s
 * after a cron tick, and an instrumented third run logged `sweeps=2 lsof=2` at 06:36:01 and was
 * dead by 06:36:03. The gate was a coin flip on whether a tick landed inside it.

 * THE FIX IS HERE, NOT IN THE CRONTAB. Two things tell a live run from a leftover: the leaves of
 * the browser stages embed the owning pid (`cdp-linkvis-<pid>`, `cdp-align-<pid>`, ...), and a
 * Chrome writes to its profile constantly, so a fresh mtime means someone is using it. Kill only
 * what is provably abandoned; leaving a live run alone costs one 6-minute tick, which the next
 * one picks up. Do NOT "fix" this by making the sweep kill holders again: an abandoned profile
 * is still reaped on the next tick, because its stage pid is gone by then.
 */
const STALE_AFTER_MS = 15 * 60 * 1000;

/** The process a `cdp-<stage>-<pid>` leaf names, or null when the leaf carries no pid (the
 *  one-shot audit scripts use fixed names like /tmp/cdp-audit). The pid is the FIRST
 *  hyphen-preceded number in the leaf, not the last: check-heading-space appends its CDP port
 *  (`cdp-heading-<pid>-<port>`), and reading the trailing number as a pid made the sweep kill a
 *  live heading stage -- observed, not hypothetical. Two digits minimum, so the digit in a stage
 *  name (`cdp-render2`) is not mistaken for one. A leaf this cannot parse is treated as pid-less,
 *  which is safe: a live run still holds files in its profile, so the holders test protects it. */
export function ownerPidOf(leaf) {
  const m = /-(\d{2,})/.exec(leaf);
  return m ? Number(m[1]) : null;
}

function pidAlive(pid) {
  try { process.kill(pid, 0); return true; } catch { return false; }
}

/** How long since anything touched this profile. Infinity when it cannot be stat'd. */
export function profileAgeMs(dir) {
  try { return Date.now() - fs.statSync(dir).mtimeMs; } catch { return Infinity; }
}

/** True when a cdp-* profile belongs to a run that is still going, so the sweep must not touch
 *  it. Two proofs, cheapest first: a leaf naming a live pid (`cdp-linkvis-1234`), or, for a
 *  pid-less leaf (`cdp-audit`), somebody actually holding a file in the profile. Age is the
 *  backstop -- anything untouched for STALE_AFTER_MS is abandoned whatever its leaf says.
 *  `opts.pid` / `opts.holders` are what the caller already worked out; omit them and this
 *  works them out itself. */
export function profileInUse(dir, opts = {}) {
  if (profileAgeMs(dir) > STALE_AFTER_MS) return false;
  const pid = opts.pid !== undefined ? opts.pid : ownerPidOf(path.basename(dir));
  if (pid !== null) return pidAlive(pid);
  const holders = opts.holders || holdersOf(dir);
  return holders.length > 0;
}

/** PIDs holding any open file inside `dir`, via `lsof +D`. Precise: argv is never consulted.
 *  `fuser <dir>` does NOT work here -- it matches only the directory inode, and a chrome child
 *  holds files *inside* the profile, not the dir itself. `lsof +D` walks the tree and names
 *  every holder, which is what a sweep has to kill. */
function holdersOf(dir) {
  try {
    const out = execFileSync('lsof', ['-t', '+D', dir], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return [...new Set((out.match(/\d+/g) || []).map(Number))].filter((p) => p !== process.pid);
  } catch (e) {
    const txt = String(e.stdout || '');
    return [...new Set((txt.match(/\d+/g) || []).map(Number))].filter((p) => p !== process.pid);
  }
}

/** SIGKILL whatever holds an ABANDONED cdp-* profile open, then delete it, then remove stale
 *  flatpak socket files. A profile a live run is still using is left alone (profileInUse). */
export function sweepOrphanProfiles({ quiet = false } = {}) {
  const killed = [];
  const removed = [];
  const skipped = [];
  for (const dir of orphanProfileDirs()) {
    const leaf = path.basename(dir);
    // NEVER TOUCH A PROFILE A RUN IS STILL USING. The pid leaf is checked first, so a live
    // stage costs no lsof pass at all -- just a stat and a signal-0.
    if (profileInUse(dir, { pid: ownerPidOf(leaf) })) { skipped.push(leaf); continue; }
    // Nobody owns it. lsof finds the exact processes with a file open in the profile, INCLUDING
    // the chrome children whose argv never carried --user-data-dir. No argv pattern, so it
    // cannot kill a caller that merely names a profile, and cannot miss a child a leaf match would.
    for (const p of holdersOf(dir)) {
      try { process.kill(p, 'SIGKILL'); killed.push(p); } catch {}
    }
    try { fs.rmSync(dir, { recursive: true, force: true }); removed.push(dir); } catch {}
  }
  const sockets = sweepStaleSockets();
  if (!quiet && (killed.length || removed.length || sockets || skipped.length))
    console.error(`swept ${killed.length} orphan chrome process(es)` +
      (removed.length ? `, removed ${removed.length} cdp-* profile dir(s)` : '') +
      (sockets ? `, cleared ${sockets} stale flatpak socket file(s)` : '') +
      (skipped.length ? `, left ${skipped.length} profile(s) a live run is using` : ''));
  return { killed, removed, sockets, skipped };
}

/* THE SWEEP DELETED A LIVE CHROME'S HANDOFF STATE, EVERY SIX MINUTES (2026-11-30).

 * What this function cleans is not junk: it is how a RUNNING flatpak Chrome is found. Each launch
 * writes `com.google.Chrome.<ID>/` into the sandbox tmp holding SingletonCookie and
 * SingletonSocket. A later launch -- every PWA icon in the app launcher, every `--app-id` window --
 * looks for that directory, connects to the socket, and hands the new window to the browser that is
 * already running. Delete it and the running browser is invisible: the next PWA launch starts a
 * SECOND browser, which cannot take the profile the first one holds, and dies in ~3.5 seconds.

 * Measured that evening. Desktop Chrome (pid 5418) came up at 21:35:49 holding the profile; the
 * 6-minute cron tick fired at 21:36:01 and the singleton dir was gone; the Qwen PWA click at
 * 21:36:10 died with

 *     app-flatpak-com.google.Chrome-<id>.scope: Consumed ... over 3.511s wall clock time
 *     Unable to open the password store database
 *     Failed to open UKM database: 0 database is locked

 * and the window blinked out. Every PWA did that for as long as Chrome stayed open. The cron tick
 * was breaking them, not the launchers: the desktop is untouched, and re-clicking after a restart
 * worked only until the next tick.

 * WHY THE OLD LIVENESS TEST COULD NOT SEE IT. It asked lsof. For a sandboxed Chrome, lsof is blind
 * -- on a browser that was provably alive, with its own singleton dir on disk:

 *     lsof -t +D <dir>                 -> (nothing)
 *     lsof -t    <dir>                 -> (nothing)
 *     lsof -t    <dir>/SingletonSocket -> (nothing)
 *     lsof       <dir>                 -> (nothing, and "stat: Operation not permitted" elsewhere)

 * No /proc/<pid>/fd entry names the socket either: the sandboxed browser's descriptors are not
 * visible to host tools. So "no holder" proved nothing and the entry was deleted -- a live
 * instance's own state, the one thing the comment above this function forbids.

 * The proof that IS visible is the browser process itself: its argv holds /app/extra/chrome and no
 * --type= (zygotes, gpu, utility and crashpad children all carry --type=). An entry belongs to a
 * live browser when that browser STARTED no later than the entry was written, because the dir is
 * written at launch. An entry older than every running browser belongs to a launch that is gone and
 * is still reaped. Do not "simplify" this to "delete whenever argv mentions Chrome": entries
 * accumulate with each launch, and reaping the leftovers is why this function exists.
 */
const SINGLETON_SLACK_MS = 2 * 60 * 1000;

/** Live flatpak Chrome BROWSER processes, as { pid, startedMs }. Helpers are excluded: every
 *  zygote, gpu-process, utility, network and crashpad child carries `--type=`, and only the browser
 *  owns the singleton state a new launch has to find. `etimes` (elapsed seconds) avoids parsing
 *  /proc/<pid>/stat clock ticks, whose HZ is not portable. */
export function chromeBrowserProcesses() {
  let out = '';
  try {
    out = execFileSync('ps', ['-eo', 'pid=,etimes=,args='],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch { return []; }
  const now = Date.now();
  const procs = [];
  for (const line of out.split('\n')) {
    const m = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line);
    if (!m) continue;
    const args = m[3];
    // The browser binary, not its neighbours: `chrome_crashpad_handler` also starts with
    // /app/extra/chrome and carries no --type=, so the trailing boundary is what keeps it out.
    if (!/(^|\s)\/app\/extra\/chrome(\s|$)/.test(args) && !args.includes('/app/bin/chrome')) continue;
    if (args.includes('--type=')) continue;
    procs.push({ pid: Number(m[1]), startedMs: now - Number(m[2]) * 1000 });
  }
  return procs;
}

/** True when a singleton entry is the live handoff state of a browser that is still running. The
 *  dir is written at launch, so its owner started at or before the dir's mtime; SLACK absorbs the
 *  seconds between exec and that write, and an owner rewrites SingletonCookie when it accepts a
 *  handoff, which only moves mtime later. An entry older than every running browser belongs to a
 *  launch that is gone. Anything unreadable is treated as in use, so a permission surprise can
 *  never delete a live instance's state. */
export function singletonInUse(entry, procs = chromeBrowserProcesses()) {
  let mtimeMs;
  try { mtimeMs = fs.statSync(entry).mtimeMs; } catch { return true; }
  return procs.some((p) => p.startedMs <= mtimeMs + SINGLETON_SLACK_MS);
}

/** Flatpak Chrome leaves one singleton dir (`com.google.Chrome.<ID>`) per launch, holding only
 *  SingletonCookie/SingletonLock symlinks, plus one socket file per launch, in its sandbox tmp.
 *  Nothing else removes them: measured 2026-11-26, 308 dirs plus ~570 files and 57 MB, dating
 *  back a day. They are not a cdp- profile, so the profile sweep above never sees them. Remove
 *  ONLY entries nothing is using -- a live instance's own dir and socket must stay, and a running
 *  desktop Chrome's must stay too, which is the whole point of singletonInUse(). Returns how many
 *  were removed. */
export function sweepStaleSockets() {
  const sb = sandboxTmp();
  if (!sb) return 0;
  let entries = [];
  try { entries = fs.readdirSync(sb); } catch { return 0; }
  const procs = chromeBrowserProcesses();   // one ps for the whole sweep
  let n = 0;
  for (const e of entries) {
    if (!e.startsWith('com.google.Chrome.') && !e.startsWith('.com.google.Chrome.')) continue;
    const full = path.join(sb, e);
    // A running browser's handoff state, first proof. lsof below is the second, and it is the
    // weaker one on this box -- it cannot see inside the sandbox at all.
    if (singletonInUse(full, procs)) continue;
    const held = holdersOf(full);           // lsof +D walks a dir; for a file it names the holder
    // For a bare file, holdersOf's +D flag is wrong, so check directly too.
    let live = held.length > 0;
    if (!live) {
      try {
        const out = execFileSync('lsof', ['-t', full], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
        live = out.trim().length > 0;
      } catch { /* nothing holds it -- removable */ }
    }
    if (live) continue;                     // a live chrome owns it; leave it alone
    // Never remove anything substantial: a real profile has content. These singleton dirs hold
    // only the Singleton* symlinks, so cap the whole thing at a few KB as a second guard beyond
    // the liveness check -- if it is bigger, it is not ours to delete.
    try {
      const st = fs.lstatSync(full);
      if (st.isDirectory()) {
        const inner = fs.readdirSync(full);
        if (inner.length > 8 || inner.some((f) => !/^Singleton/.test(f))) continue;
      }
    } catch { continue; }
    try { fs.rmSync(full, { recursive: true, force: true }); n += 1; } catch {}
  }
  return n;
}

// Runnable as a CLI so ci.sh can sweep without importing:  node scripts/lib/chrome-profile.mjs --sweep
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
    && process.argv.includes('--sweep')) {
  const { killed, removed, sockets, skipped } = sweepOrphanProfiles();
  if (!killed.length && !removed.length && !sockets)
    console.log(skipped.length
      ? `no orphan chrome profiles to sweep (${skipped.length} left alone: a live run is using them)`
      : 'no orphan chrome profiles to sweep');
  process.exit(0);
}
