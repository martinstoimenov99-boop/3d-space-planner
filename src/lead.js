// Emails a quote request through Web3Forms (the service the teevko.com forms use).
import { CONFIG } from './config.js';

const label = (list, id) => list.find((f) => f.id === id)?.label || id;

/** "2 × Silver (standard), Dark charcoal felt, Oak desk" per distinct booth finish. */
export function describePods(items) {
  const P = CONFIG.pod, counts = new Map();
  for (const { finish: f } of items.filter((i) => i.type === 'pod')) {
    const text = [label(P.exteriorFinishes, f.exterior), label(P.feltFinishes, f.felt), `${label(P.woodFinishes, f.wood)} desk`, ...(f.ledStrip ? ['video LED strips'] : [])].join(', ');
    counts.set(text, (counts.get(text) || 0) + 1);
  }
  return [...counts].map(([t, n]) => `${n} × ${t}`).join('\n') || 'No booth in the layout';
}

/** Resolves only when Web3Forms confirms it accepted the request; throws otherwise. */
export async function sendLead(lead) {
  const key = CONFIG.cta.web3formsKey;
  if (!key) throw new Error('VITE_WEB3FORMS_KEY is not set');
  const res = await fetch('https://api.web3forms.com/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      access_key: key,
      subject: `New 3D planner quote request: ${lead.company || lead.name}`,
      from_name: 'Teevko 3D planner',
      replyto: lead.email,
      ...lead,
    }),
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success !== true) throw new Error(`Web3Forms answered ${res.status}`);
}
