import { Box, CircularProgressIndicator, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxHeight, fillMaxSize, fillMaxWidth, height, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

/** monthLeftSnapshot()'s strings; `logo` is a file URI in expo-widgets' `widgetsDirectory`, as for Next charge. */
export type MonthLeftProps = { left: string; month: string; progress: number; tomorrow?: { name: string; amount: string; logo?: string }; safe?: string };

/**
 * "Left this month", light: Home's ring in miniature. A white tile, radius 24, with a violet ring filled by the
 * share of this month's charges already paid, and inside it what's left to pay ("GH₵" small over the figure,
 * "left in Dec" under). The 2×2 is the ring alone; the 4×2 adds tomorrow's charge and Safe today on the right.
 * Glance has no Geist, so the type is the system font.
 *
 * Glance has no borders, spacedBy, spaceBetween or weight: gaps are Spacers, and the figure sits on a centred
 * layer over the ring. Sized for the 110dp minimum: an 84dp ring in 10dp padding; on a narrow 4×2 the
 * right column ellipsizes the plan and wraps Safe today onto two lines. Each layout is serialised on its own (no closures), so the colours and the ring repeat.
 */
const MonthLeftSmall = (props: MonthLeftProps) => {
  'widget';
  const surface = '#FFFFFF';
  const ink = '#1A1A1A';
  const soft = '#6B6B70';
  const violet = '#998EFF';
  const track = '#ECECEF';
  // The figure gets its own line; the currency sits small above it so a 5-digit amount fits inside the ring.
  const [symbol, ...rest] = props.left.split(' ');
  const figure = rest.join(' ');
  return (
    <Box contentAlignment="center" modifiers={[fillMaxSize(), cornerRadius(24), background(surface), paddingAll(10)]}>
      <Box contentAlignment="center" modifiers={[size(84, 84)]}>
        <CircularProgressIndicator progress={props.progress} color={violet} trackColor={track} modifiers={[size(84, 84)]} />
        <Column horizontalAlignment="center">
          <Text color={soft} style={{ fontSize: 11, fontWeight: '500' }}>
            {symbol}
          </Text>
          <Text color={ink} maxLines={1} style={{ fontSize: figure.length > 5 ? 15 : 20, fontWeight: '600' }}>
            {figure}
          </Text>
          <Text color={soft} maxLines={1} style={{ fontSize: 11 }}>
            {`left in ${props.month}`}
          </Text>
        </Column>
      </Box>
    </Box>
  );
};

const MonthLeftMedium = (props: MonthLeftProps) => {
  'widget';
  const surface = '#FFFFFF';
  const ink = '#1A1A1A';
  const soft = '#6B6B70';
  const violet = '#998EFF';
  const track = '#ECECEF';
  const [symbol, ...rest] = props.left.split(' ');
  const figure = rest.join(' ');
  const t = props.tomorrow;
  return (
    <Row verticalAlignment="center" modifiers={[fillMaxSize(), cornerRadius(24), background(surface), paddingAll(10)]}>
      <Box contentAlignment="center" modifiers={[size(84, 84)]}>
        <CircularProgressIndicator progress={props.progress} color={violet} trackColor={track} modifiers={[size(84, 84)]} />
        <Column horizontalAlignment="center">
          <Text color={soft} style={{ fontSize: 11, fontWeight: '500' }}>
            {symbol}
          </Text>
          <Text color={ink} maxLines={1} style={{ fontSize: figure.length > 5 ? 15 : 20, fontWeight: '600' }}>
            {figure}
          </Text>
          <Text color={soft} maxLines={1} style={{ fontSize: 11 }}>
            {`left in ${props.month}`}
          </Text>
        </Column>
      </Box>
      <Spacer modifiers={[width(12)]} />
      <Column verticalArrangement="center" modifiers={[fillMaxWidth(), fillMaxHeight()]}>
        <Text color={soft} maxLines={1} style={{ fontSize: 11 }}>
          Tomorrow
        </Text>
        <Spacer modifiers={[height(4)]} />
        {t ? (
          <Row verticalAlignment="center">
            {t.logo ? (
              <Image source={{ uri: t.logo }} contentScale="crop" contentDescription={null} modifiers={[size(26, 26), cornerRadius(8)]} />
            ) : (
              <Box contentAlignment="center" modifiers={[size(26, 26), cornerRadius(8), background(track)]}>
                <Text color={ink} style={{ fontSize: 13, fontWeight: '600' }}>
                  {t.name.charAt(0).toUpperCase()}
                </Text>
              </Box>
            )}
            <Spacer modifiers={[width(8)]} />
            <Column>
              <Text color={ink} maxLines={1} style={{ fontSize: 13, fontWeight: '600' }}>
                {t.name}
              </Text>
              <Text color={ink} maxLines={1} style={{ fontSize: 12 }}>
                {t.amount}
              </Text>
            </Column>
          </Row>
        ) : (
          <Text color={ink} maxLines={1} style={{ fontSize: 13, fontWeight: '600' }}>
            Nothing due
          </Text>
        )}
        {props.safe && (
          <Column>
            <Spacer modifiers={[height(6)]} />
            <Text color={ink} maxLines={2} style={{ fontSize: 12, fontWeight: '500' }}>
              {props.safe}
            </Text>
          </Column>
        )}
      </Column>
    </Row>
  );
};

const empty: MonthLeftProps = { left: 'GH₵ 0', month: '', progress: 0 };
export const MonthLeftSmallWidget = createWidget<MonthLeftProps>('MonthLeftSmall', MonthLeftSmall, empty);
export const MonthLeftMediumWidget = createWidget<MonthLeftProps>('MonthLeftMedium', MonthLeftMedium, empty);
