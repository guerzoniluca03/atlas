import type { AttributedIncident } from './eventAttribution';

const categories = ['Conflict', 'Energy', 'Sanctions', 'Maritime'] as const;
type Payload = { reports: AttributedIncident[]; stale: boolean };

/** Keep successful streams visible even when another provider request fails. */
export async function loadReportStreams(signal: AbortSignal, request: typeof fetch = fetch) {
  const results = await Promise.allSettled(categories.map(async category => {
    const response = await request('/api/reports?category=' + category, { signal });
    if (!response.ok) throw new Error('Reports unavailable');
    const payload = await response.json() as Payload;
    if (!Array.isArray(payload.reports)) throw new Error('Invalid reports response');
    return payload;
  }));
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  const reports: AttributedIncident[] = [];
  const unavailable: string[] = [];
  let stale = false;
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      reports.push(...result.value.reports);
      stale ||= result.value.stale;
    } else {
      unavailable.push(categories[index]);
    }
  });
  const messages: string[] = [];
  if (unavailable.length === categories.length) messages.push('Reports unavailable. No unverified data will be substituted.');
  else if (unavailable.length) messages.push('Reports unavailable for: ' + unavailable.join(', ') + '. Other streams remain visible.');
  if (stale) messages.push('Some reports are cached and may be outdated.');
  return { reports: reports.map((report, index) => ({ ...report, id: index + 10000 })), status: messages.join(' ') };
}
