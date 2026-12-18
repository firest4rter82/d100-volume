// Regression (Honey Glow, Dec 8): campaign batch 4 was still "running" when the job was closed as "done" at 15:13,
// so the batch was never restarted. A job must stay open while a step runs, and a killed step must restart, not be skipped.
import assert from 'node:assert/strict';
import { finishState, staleRunning, staleMsFor, STALE_MS, RENDER_LEASE_MS, STALE_SLACK_MS } from '../src/job-finish.js';

const t0 = Date.parse('2026-12-08T15:09:06Z');
const task = (key, status, started) => ({ key, status, started_at: started ? new Date(started).toISOString() : null });
const job = (tasks) => ({ tasks });

// t448u: the stale limit is per step now (lease + slack): a campaign render step is stale after 150 s + 30 s, a heavy / unknown step after 240 s + 30 s.
const CAMP = staleMsFor('camp_render_4');
assert.equal(CAMP, RENDER_LEASE_MS + STALE_SLACK_MS, 'campaign render steps use the render lease');
assert.ok(CAMP < STALE_MS, 'a render step is flagged stale sooner than a heavy step');

// 1. Honey Glow: batch 4 started 15:09 and is still running (not yet stale). The job must NOT close.
const atFinish = job([task('camp_render_3', 'done', t0 - 2000), task('camp_render_4', 'running', t0)]);
assert.equal(finishState(atFinish, t0 + CAMP - 1000), 'waiting', 'a running step keeps the job open');

// 2. The same step is now past the lease: it is stale, so it must be restarted (not reported as finished).
assert.equal(finishState(atFinish, t0 + CAMP + 1), 'stale', 'a killed step is flagged for restart');
assert.equal(staleRunning(atFinish, t0 + CAMP + 1).length, 1);
// a heavy step with no per-step lease is still given the long limit
assert.equal(finishState(job([task('mystery_step', 'running', t0)]), t0 + STALE_MS - 1000), 'waiting');
assert.equal(finishState(job([task('mystery_step', 'running', t0)]), t0 + STALE_MS + 1), 'stale');

// 3. Nothing pending or running: the job is done.
assert.equal(finishState(job([task('a', 'done', t0), task('b', 'skipped', t0)]), t0), 'done');

// 4. A pending step always keeps the job running.
assert.equal(finishState(job([task('a', 'done', t0), task('b', 'pending')]), t0), 'running');

// 5. A job already closed as "done" with a stale running step is reopened by runNext (staleRunning is the trigger).
const closed = job([task('camp_render_4', 'running', t0)]);
assert.equal(staleRunning(closed, t0 + CAMP + 1).length, 1, 'closed job with a killed step is reopened');
assert.equal(staleRunning(closed, t0 + 60e3).length, 0, 'a step that is only just running does not reopen a closed job');

console.log('test-job-finish: ok');
