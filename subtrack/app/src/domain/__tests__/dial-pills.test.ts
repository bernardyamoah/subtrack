/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dialAt, dialPills, DIAL, hits } from '../rings.ts';

test('rise and trial pills stay off every chip, their own included', () => {
  for (const days of [28, 30, 31]) {
    for (let day = 1; day <= days; day++) {
      // A crowded stretch: charges on the days either side as well.
      const chips = [-3, -2, -1, 0, 1, 2, 3]
        .map((o) => day + o)
        .filter((d) => d >= 1 && d <= days)
        .map((d, i) => ({ f: (d - 0.5) / days, size: i === 0 ? 32 : 26 }));
      const { marks } = dialPills(chips, chips.map((c) => ({ ...c, rise: true, trial: true })));
      for (const m of marks) for (const b of [m.rise, m.trial]) if (b) for (const ch of chips) assert.ok(!hits(b, dialAt(ch.f, ch.size, DIAL.orbit)), `${days}-day month, day ${day}`);
    }
  }
});

test('a lone mark keeps its pill', () => {
  const chips = [{ f: 0.5 / 30, size: 32 }];
  const { marks } = dialPills(chips, [{ ...chips[0], rise: true, trial: false }]);
  assert.ok(marks[0].rise);
});
