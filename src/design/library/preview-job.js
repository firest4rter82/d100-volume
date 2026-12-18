// Preview-only "dashboard job" mode: runs the dashboard Generate task list (gen-state taskList) with the design library
// engine, keeping the job record and every output in KV design-lib:pjob:<id>:* only. Production D1 is read (prospect row,
// incl. its campaign calendar) and never written. Lets the owner see an end-to-end run (pop-up + welcome + 15 campaigns) and the
// measured model cost per stage before deploying / flipping the flag.
import { taskList, jobSummary } from '../../gen-state.js';
import { getProspect } from '../../db.js';
import { putImage } from '../../images.js';
import { libraryTaskKind, runLibraryPipelineTask } from './pipeline-lib.js';

const TTL = { expirationTtl: 86400 * 7 };
const PK = (id, part) => `design-lib:pjob:${id}:${part}`;

async function loadP(env, job) {
  if (job.preview_brand) {
    const p = await env.KV.get(`design-lib:preview-brand:${job.preview_brand}`, { type: 'json' });
    if (p) { p._preview_brand = job.preview_brand; if (job.campaigns) p.campaigns = job.campaigns; }
    return p;
  }
  return getProspect(env, job.prospect_id);
}

export async function createPreviewJob(env, b) {
  const id = Math.random().toString(36).slice(2, 10);
  const job = {
    id, preview: true, status: 'running', started_at: new Date().toISOString(), prospect_id: b.prospect_id || null,
    preview_brand: b.preview_brand ? String(b.preview_brand).toLowerCase() : null, campaigns: Array.isArray(b.campaigns) ? b.campaigns : null,
    tasks: taskList(15).map((t) => ({ ...t, status: t.stage === 'scrape' || t.stage === 'note' || t.key === 'popup_copy' || t.key === 'calendar' ? 'reused' : t.status })),
    cost_by_task: {}, library: { runs: {} }, design_engine: 'design library', samples: { popup: [], welcome: [] }, campaign_samples: {},
  };
  await env.KV.put(PK(id, 'job'), JSON.stringify(job), TTL);
  return job;
}

export async function stepPreviewJob(env, id, origin) {
  const job = await env.KV.get(PK(id, 'job'), { type: 'json' });
  if (!job) return { error: 'preview job not found' };
  const task = job.tasks.find((t) => t.status === 'pending');
  if (!task) { job.status = 'done'; job.finished_at = job.finished_at || new Date().toISOString(); await env.KV.put(PK(id, 'job'), JSON.stringify(job), TTL); return { job, ran: false }; }
  const p = await loadP(env, job);
  if (!p) { job.status = 'error'; job.error = 'prospect not found'; await env.KV.put(PK(id, 'job'), JSON.stringify(job), TTL); return { job }; }
  const t0 = Date.now();
  task.status = 'running';
  try {
    const kind = libraryTaskKind(task);
    if (kind === 'skip' || !kind) { task.status = 'skipped'; task.note = 'Design library on: copy and section plan come from the library planner.'; }
    else {
      const lib = await runLibraryPipelineTask(env, task, job, p, origin, { store: false });
      if (lib && lib.skipped) { task.status = 'skipped'; task.note = lib.note; }
      else {
        for (const [slot, buf] of Object.entries(lib.buffers || {})) {
          if (slot.startsWith('package-')) continue;
          const u = await putImage(env, buf, 'image/png');
          const [k, n] = slot.split('-'); const i = +n - 1;
          if (k === 'campaign') job.campaign_samples[i] = u; else { job.samples[k] = job.samples[k] || []; job.samples[k][i] = u; }
        }
        if (lib.package) {
          job.samples.package = { ...(job.samples.package || {}) };
          for (const [k, buf] of Object.entries(lib.buffers || {})) {
            if (!k.startsWith('package-')) continue;
            job.samples.package[k.slice('package-'.length)] = await putImage(env, buf, 'image/png');
          }
        }
        task.status = 'done'; task.note = lib.note;
      }
    }
  } catch (e) { task.status = 'error'; task.error = String(e && e.message || e).slice(0, 300); job.status = 'error'; job.error = `${task.label}: ${task.error}`; }
  task.ms = Date.now() - t0;
  // wall-clock per stage (sum of its tasks) for the timing report
  job.timing_ms = { ...(job.timing_ms || {}) };
  job.timing_ms[task.stage] = (job.timing_ms[task.stage] || 0) + task.ms;
  for (const [part, r] of Object.entries((job.library && job.library.runs) || {})) if (r && r.timing_ms) job.timing_ms['library_' + part] = r.timing_ms;
  if (job.status === 'running' && !job.tasks.some((t) => t.status === 'pending')) { job.status = 'done'; job.finished_at = new Date().toISOString(); }
  await env.KV.put(PK(id, 'job'), JSON.stringify(job), TTL);
  return { job, ran: true, task: task.key };
}

export function previewJobSummary(job, p) {
  const fake = { ...(p || {}), samples: job.samples, campaigns: ((p && p.campaigns) || []).map((c, i) => ({ ...c, sample: job.campaign_samples[i] || null })) };
  const s = jobSummary({ ...job, tasks: job.tasks.map((t) => (t.status === 'reused' ? { ...t, status: 'done' } : t)) }, fake);
  return { ...s, preview: true, reused_stages: job.tasks.filter((t) => t.status === 'reused').map((t) => t.key), samples: job.samples, campaign_samples: job.campaign_samples, library: job.library };
}
