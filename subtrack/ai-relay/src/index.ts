// subtrack's AI relay. The app sends the names of places it couldn't file, each with a rough
// pattern ("4 payments, about monthly, usually GHS 50-100, paid by MoMo"; never exact amounts,
// dates, texts or people), and the categories to choose from; this asks Jev (TypeSafe) to pick
// one per place and returns the pick with its confidence. The API key stays here.

interface Env {
  TYPESAFE_API_KEY: string;
}

type Category = { id: string; label: string };
type Place = { name: string; hint?: string };
type Ask = { places: Place[]; categories: Category[] };

const API = 'https://api.typesafe.ai/v1/systemone';
const MAX_PLACES = 60;
const MAX_CATEGORIES = 24;
// Statement names are short capitals, digits and a little punctuation; anything else is refused.
const PLACE = /^[A-Za-z0-9 &'.,*\/-]{1,60}$/;
const CATEGORY = /^[a-z0-9-]{1,32}$/;
// The pattern is a short line of words and rough figures.
const HINT = /^[A-Za-z0-9 ,.\-]{0,90}$/;

const STATE =
  'Merchant names exactly as they appear on payment alerts from MTN MoMo, Telecel Cash and Ghanaian banks ' +
  '(all capitals, sometimes cut short or with branch names). Payments to people are already handled elsewhere.';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

function valid(body: unknown): body is Ask {
  const b = body as Ask;
  return (
    !!b &&
    Array.isArray(b.places) &&
    Array.isArray(b.categories) &&
    b.places.length > 0 &&
    b.places.length <= MAX_PLACES &&
    b.categories.length > 1 &&
    b.categories.length <= MAX_CATEGORIES &&
    b.places.every((p) => p && typeof p.name === 'string' && PLACE.test(p.name) && (p.hint === undefined || (typeof p.hint === 'string' && HINT.test(p.hint)))) &&
    b.categories.every((c) => c && typeof c.id === 'string' && CATEGORY.test(c.id) && typeof c.label === 'string' && c.label.length <= 40)
  );
}

// --- /plans: could this be a subscription? ------------------------------------------------
// Texts: a merchant name and its rough pattern. Emails: the sender's name and the subject line
// (never the body). Each gets one yes/no question; the answer is the chance it's a plan.

type Item = { name: string; hint?: string };
type PlansAsk = { kind: 'text' | 'email'; items: Item[] };
// A subject line is free text: printable, short, no markup.
const SUBJECT = /^[^\u0000-\u001f<>]{0,120}$/;

function validPlans(body: unknown): body is PlansAsk {
  const b = body as PlansAsk;
  if (!b || (b.kind !== 'text' && b.kind !== 'email') || !Array.isArray(b.items) || !b.items.length || b.items.length > MAX_PLACES) return false;
  return b.items.every((x) => x && typeof x.name === 'string' && (b.kind === 'text' ? PLACE.test(x.name) : SUBJECT.test(x.name) && x.name.length > 0) && (x.hint === undefined || (typeof x.hint === 'string' && (b.kind === 'text' ? HINT : SUBJECT).test(x.hint))));
}

const PLAN_STATE = {
  text: STATE,
  email: 'Senders and subject lines of emails from a person in Ghana that look like receipts or bills.',
};

function plansQuestions(b: PlansAsk) {
  return Object.fromEntries(
    b.items.map((x, i) => [
      `p${i}`,
      {
        type: 'noul',
        instructions:
          b.kind === 'text'
            ? `Are repeat payments to "${x.name}" for a subscription, membership or other plan that renews (not a shop, restaurant, transport, person or one-off purchase)?${x.hint ? ` Pattern: ${x.hint}.` : ''}`
            : `Is the email from "${x.name}" with the subject "${x.hint ?? ''}" a receipt or bill for a subscription, membership or plan that renews (not an order, a ride, a promotion or a one-off purchase)?`,
      },
    ]),
  );
}

async function ask(env: Env, state: string, questions: Record<string, unknown>) {
  const res = await fetch(API, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.TYPESAFE_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'jev-latest', state, questions }),
  });
  if (!res.ok) return { error: res.status };
  return (await res.json()) as { answers: Record<string, { choice?: string; confidence?: number; noul?: number }> };
}

const upstream = (status: number) => json({ error: 'upstream', status }, status === 429 || status === 529 ? 503 : 502);

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method !== 'POST' || (url.pathname !== '/sort' && url.pathname !== '/plans')) return json({ error: 'not found' }, 404);
    if (!env.TYPESAFE_API_KEY) return json({ error: 'not configured' }, 503);

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return json({ error: 'bad json' }, 400);
    }

    if (url.pathname === '/plans') {
      if (!validPlans(body)) return json({ error: 'bad request' }, 400);
      const out = await ask(env, PLAN_STATE[body.kind], plansQuestions(body));
      if ('error' in out) return upstream(out.error as number);
      return json({ answers: body.items.map((x, i) => ({ name: x.name, yes: typeof out.answers?.[`p${i}`]?.noul === 'number' ? out.answers[`p${i}`].noul : null })) });
    }

    if (!valid(body)) return json({ error: 'bad request' }, 400);
    const criteria = Object.fromEntries(body.categories.map((c) => [c.id, c.label]));
    // One question per place, all in one request: the state is sent once, so it's cheap and quick.
    const questions = Object.fromEntries(
      body.places.map((p, i) => [`p${i}`, { type: 'choice', instructions: `Which spending category are payments to "${p.name}" most likely in?${p.hint ? ` Pattern: ${p.hint}.` : ''}`, criteria }]),
    );
    const out = await ask(env, STATE, questions);
    if ('error' in out) return upstream(out.error as number);
    const picks = body.places.map((p, i) => {
      const a = out.answers?.[`p${i}`];
      return { place: p.name, category: a?.choice ?? null, confidence: typeof a?.confidence === 'number' ? a.confidence : 0 };
    });
    return json({ picks });
  },
};
