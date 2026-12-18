// Regression (Honey Glow, Dec 8): the dashboard's "Regen" button uses the design library only when the job summary says
// library is on. The summary dropped that flag, so every Regen click fell back to the old generator and did nothing.
import assert from 'node:assert/strict';
import { jobSummary } from '../src/gen-state.js';

const tasks = [{ key: 'scrape', stage: 'scrape', label: 'Read their website', status: 'done', started_at: null }];
const base = { id: 'abc', status: 'done', tasks, cost: 0 };

const withLibrary = jobSummary({ ...base, library: { runs: {} } }, {});
assert.equal(withLibrary.library, true, 'a library job says library: true to the dashboard');

const without = jobSummary({ ...base }, {});
assert.equal(without.library, false, 'a job without a library run says library: false');

console.log('test-job-summary-library: ok');
