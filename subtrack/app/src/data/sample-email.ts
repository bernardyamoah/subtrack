import type { Email } from '@/domain/email-parser';

// A believable Gmail for the web preview: receipts for plans the texts don't show (paid by a
// card with no alerts), one the texts already found (Netflix, to show it counts once), and the
// emails the reader must pass over. Generated, not real.

const receipt = (from: string, subject: string, body: string, date: string): Email => ({ from, subject, body, receivedAt: `${date}T07:00:00.000Z` });

export function sampleMail(): Email[] {
  const out: Email[] = [];
  for (const m of ['2026-08', '2026-09', '2026-10']) {
    out.push(receipt('Notion <team@makenotion.notion.so>', 'Your Notion Plus receipt', 'Notion Plus (monthly)\nAmount paid $10.00', `${m}-06`));
    out.push(receipt('Netflix <info@account.netflix.com>', 'Your payment receipt', 'Standard plan\nTotal GH₵ 140.00', `${m}-05`));
  }
  for (const m of ['2026-09', '2026-10']) out.push(receipt('Perplexity <billing@perplexity.ai>', 'Receipt for Perplexity Pro', 'Perplexity Pro\nTotal $20.00', `${m}-19`));
  out.push(
    receipt('Duolingo <no-reply@duolingo.com>', 'Your Super Duolingo receipt', 'Super Duolingo · 12 months\nTotal: GHS 480.00', '2026-10-15'),
    receipt('Bolt <receipts@bolt.eu>', 'Your Bolt ride receipt', 'Ride to Osu\nTotal GHS 42.00', '2026-10-03'),
    receipt('Spotify <no-reply@spotify.com>', 'Your refund is on its way', 'We refunded $5.99', '2026-09-28'),
    receipt('Canva <marketing@canva.com>', '50% off Canva Pro this week', 'Save GHS 660 on your first year', '2026-10-09'),
    receipt('Ama Owusu <ama.owusu@gmail.com>', 'Paid you back for lunch', 'Sent GHS 50 on MoMo, thanks!', '2026-10-21'),
  );
  return out.sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
}
