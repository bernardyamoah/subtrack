import type { Subscription } from '@/domain/types';

/** Each category's name and chart colour (Insights donut, results stacks). */
export const categoryLabels: Record<Subscription['category'], { label: string; color: string }> = {
  streaming: { label: 'Streaming', color: '#FF5A36' },
  internet: { label: 'Internet', color: '#5BC0EB' },
  'ai-work': { label: 'AI & work', color: '#3DDC97' },
  health: { label: 'Health', color: '#FF9EC7' },
  music: { label: 'Music', color: '#FFD23F' },
  cloud: { label: 'Cloud', color: '#8B5CF6' },
  other: { label: 'Other', color: '#B8AFA4' },
};
