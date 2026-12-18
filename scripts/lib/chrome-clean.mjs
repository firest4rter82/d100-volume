// Test / render helper: every local headless Chrome run gets a throwaway HOME (so Chrome's own temporary profile,
// ~/.config/google-chrome-headless/scoped_dir*, lands inside it and is deleted when Chrome exits). Passing --user-data-dir
// makes this box's headless Chrome hang on --dump-dom, so the profile is isolated through HOME instead.
// Chrome also drops /tmp/scoped_dir* (extension install scratch) and /tmp/com.google.Chrome.* files; the ones this run
// created are removed afterwards. Also removes a test's own temp dir when asked.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as cp from 'node:child_process';

export function rmTree(dir) { if (dir) { try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } catch (e) { } } }

const TMP = os.tmpdir();
const LEFTOVER = /^(scoped_dir|\.?com\.google\.Chrome\.)/;
function snapshot() { try { return new Set(fs.readdirSync(TMP).filter((n) => LEFTOVER.test(n))); } catch (e) { return new Set(); } }
function sweepNew(before, since) {
  let names = [];
  try { names = fs.readdirSync(TMP).filter((n) => LEFTOVER.test(n) && !before.has(n)); } catch (e) { return; }
  for (const n of names) {
    const p = path.join(TMP, n);
    try {
      const st = fs.lstatSync(p);
      if (st.uid !== process.getuid?.() && process.getuid) continue;
      if (st.mtimeMs < since - 2000) continue;
      // never touch a dir another live Chrome still has open
      if (inUse(p)) continue;
      fs.rmSync(p, { recursive: true, force: true, maxRetries: 3 });
    } catch (e) { }
  }
}
function inUse(p) {
  try {
    for (const pid of fs.readdirSync('/proc')) {
      if (!/^\d+$/.test(pid) || Number(pid) === process.pid) continue;
      let fds = [];
      try { fds = fs.readdirSync('/proc/' + pid + '/fd'); } catch (e) { continue; }
      for (const fd of fds) { try { if (fs.readlinkSync('/proc/' + pid + '/fd/' + fd).startsWith(p)) return true; } catch (e) { } }
    }
  } catch (e) { }
  return false;
}

function home() { return fs.mkdtempSync(path.join(TMP, 'chrome-home-')); }
function envFor(opts, dir) {
  const base = (opts && opts.env) || process.env;
  return { ...base, HOME: dir, XDG_CONFIG_HOME: path.join(dir, '.config'), XDG_CACHE_HOME: path.join(dir, '.cache') };
}
const stripProfile = (args) => args.filter((a) => !String(a).startsWith('--user-data-dir'));

export function chromeSpawnSync(bin, args, opts = {}) {
  const dir = home(); const before = snapshot(); const since = Date.now();
  try { return cp.spawnSync(bin, stripProfile(args), { ...opts, env: envFor(opts, dir) }); }
  finally { rmTree(dir); sweepNew(before, since); }
}
export function chromeExecFileSync(bin, args, opts = {}) {
  const dir = home(); const before = snapshot(); const since = Date.now();
  try { return cp.execFileSync(bin, stripProfile(args), { ...opts, env: envFor(opts, dir) }); }
  catch (e) { e.profile_cleaned = true; throw e; }
  finally { rmTree(dir); sweepNew(before, since); }
}
