import test from 'node:test';
import assert from 'node:assert/strict';
import { loadReportStreams } from '../src/lib/loadReportStreams.ts';

const report = { id: 1, title: 'Ukraine report', evidence: [{ url: 'https://example.org/report' }] };
test('a failed category preserves successful reports and source links', async () => {
  const result = await loadReportStreams(new AbortController().signal, async url =>
    url.endsWith('Energy') ? new Response('', { status: 503 }) :
    Response.json({ reports: [report], stale: url.endsWith('Maritime') }));
  assert.equal(result.reports.length, 3);
  assert.equal(new Set(result.reports.map(r => r.id)).size, 3);
  assert.equal(result.reports[0].evidence[0].url, report.evidence[0].url);
  assert.match(result.status, /Energy/);
  assert.match(result.status, /cached/);
});
test('all failed streams stay empty with an explicit unavailable message', async () => {
  const result = await loadReportStreams(new AbortController().signal, async () => { throw new Error('Provider down'); });
  assert.deepEqual(result.reports, []);
  assert.match(result.status, /^Reports unavailable\./);
});
test('healthy empty streams are not reported as failed', async () => {
  const result = await loadReportStreams(new AbortController().signal, async () => Response.json({ reports: [], stale: false }));
  assert.deepEqual(result, { reports: [], status: '' });
});
test('invalid JSON payload affects only its stream', async () => {
  const result = await loadReportStreams(new AbortController().signal, async url =>
    Response.json(url.endsWith('Conflict') ? {} : { reports: [report], stale: false }));
  assert.equal(result.reports.length, 3);
  assert.match(result.status, /Conflict/);
});
test('aborted loads never return results to the page', async () => {
  const controller = new AbortController();
  await assert.rejects(loadReportStreams(controller.signal, async () => {
    controller.abort();
    return Response.json({ reports: [report], stale: false });
  }), { name: 'AbortError' });
});
