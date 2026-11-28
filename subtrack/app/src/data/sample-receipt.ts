import type { PaymentSource } from '@/domain/types';

// Web preview only: what on-device OCR (ML Kit, phone only) would return for the demo receipt.
export const SAMPLE_RECEIPT = {
  title: 'Duolingo receipt · 14 Oct',
  text: `Duolingo
Receipt for your subscription
Super Duolingo · Individual
Billing date: 14 Oct 2026
Total charged: GHS 85.00 per month
Paid with Visa ending 4471
Next billing date: 14 Nov 2026`,
};

/** Bernard's cards by last four digits: lets "Visa ending 4471" become "Ecobank card". */
export const cardsByLast4: Record<string, PaymentSource> = { '4471': 'ecobank', '2290': 'stanbic', '1186': 'gcb' };
