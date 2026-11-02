import { Image } from 'expo-image';
import { View } from 'react-native';

/** One pose per mood, so the coin reacts to the moment instead of waving at everything. */
const poses = {
  wave: require('@/assets/images/mascot.png'), // hello: Home empty, welcome
  celebrate: require('@/assets/images/mascot-celebrating.png'), // something good: all caught up, cancelled
  searching: require('@/assets/images/mascot-looking.png'), // looking: scan found nothing yet
  sleepy: require('@/assets/images/mascot-dozing.png'), // quiet: free day, no notifications
  sad: require('@/assets/images/mascot-worried.png'), // something's gone
};
export type MascotState = keyof typeof poses;

/**
 * One size scale for the coin, picked by the space the empty state fills (see "Sizes" on the
 * Mascot States board; the same rule as Carbon, Salesforce Lightning and SAP Fiori):
 * sm 64 sits inline in a row beside text, md 120 fills an empty section of a busier screen,
 * lg 160 is for when the whole screen is the empty state.
 */
export const mascotSizes = { sm: 64, md: 120, lg: 160 } as const;
export type MascotSize = keyof typeof mascotSizes;

/**
 * The coin mascot. Used only in calm or happy moments (empty states, all caught up,
 * celebrations), never on busy screens. Always still and upright, and laid out in the
 * flow (no negative margins), so it never overlaps a card or tile.
 */
export function Mascot({ state = 'wave', size }: { state?: MascotState; size: MascotSize }) {
  const px = mascotSizes[size];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={poses[state]} style={{ width: px, height: px }} contentFit="contain" />
    </View>
  );
}
