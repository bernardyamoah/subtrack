import { Box, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, padding, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

/**
 * Everything is formatted in the app: the widget runtime can't reach app code, only these strings.
 * `logo` is a file URI to the brand's artwork copied into expo-widgets' `widgetsDirectory`; without
 * one the corner shows the plan's initial.
 */
export type NextChargeProps = { name: string; amount: string; when: string; logo?: string } | { name: null };

/**
 * 2×2 "Next charge" (see the Widgets & Reminders board). A dark ink poster: the day of the month in
 * huge sun type is the one loud element, the month and weekday sit beside it, and the plan's name and
 * amount anchor the bottom; the brand logo sits small in the top corner. Empty: a sun "+" with ADD A PLAN, and a tap opens the app.
 *
 * Android widgets render through Glance: no borders, no spacedBy / spaceBetween / weight. The warm
 * hairline is a brown box with a 2dp inset, and the top / bottom split is two full-size layers in a Box.
 */
const NextCharge = (props: NextChargeProps) => {
  'widget';
  const ink = '#1E1712';
  const ring = '#3A2F27';
  const cream = '#FFF4E0';
  const creamSoft = '#FFF4E099';
  const creamFaint = '#FFF4E066';
  const sun = '#FFD23F';
  // "Tue 3 Nov" → TUE / 3 / NOV.
  const [weekday, day, month] = props.name ? props.when.toUpperCase().split(' ') : ['A PLAN', '+', 'ADD'];
  return (
    <Box modifiers={[fillMaxSize(), cornerRadius(26), background(ring), paddingAll(2)]}>
      <Box modifiers={[fillMaxSize(), cornerRadius(24), background(ink), paddingAll(14)]}>
        <Column modifiers={[fillMaxSize()]}>
          <Text color={creamFaint} style={{ fontSize: 10, fontWeight: '700', letterSpacing: 1.2 }}>
            NEXT UP
          </Text>
          <Row verticalAlignment="bottom">
            <Text color={sun} maxLines={1} style={{ fontSize: 72, fontWeight: '700' }}>
              {day}
            </Text>
            <Spacer modifiers={[width(8)]} />
            <Column modifiers={[padding(0, 0, 0, 14)]}>
              <Text color={cream} style={{ fontSize: 15, fontWeight: '700', letterSpacing: 1 }}>
                {month}
              </Text>
              <Text color={creamSoft} style={{ fontSize: 11, fontWeight: '700', letterSpacing: 1 }}>
                {weekday}
              </Text>
            </Column>
          </Row>
        </Column>
        {props.name ? (
          <Row horizontalArrangement="end" modifiers={[fillMaxWidth()]}>
            {props.logo ? (
              <Image source={{ uri: props.logo }} contentScale="crop" contentDescription={null} modifiers={[size(34, 34), cornerRadius(10)]} />
            ) : (
              <Box contentAlignment="center" modifiers={[size(34, 34), cornerRadius(10), background(ring)]}>
                <Text color={cream} style={{ fontSize: 15, fontWeight: '700' }}>
                  {props.name.charAt(0).toUpperCase()}
                </Text>
              </Box>
            )}
          </Row>
        ) : null}
        <Column verticalArrangement="bottom" modifiers={[fillMaxSize()]}>
          <Text color={cream} maxLines={2} style={{ fontSize: props.name ? 16 : 15, fontWeight: '700' }}>
            {props.name ?? 'No charges yet'}
          </Text>
          <Spacer modifiers={[height(3)]} />
          {props.name ? (
            <Text color={sun} maxLines={1} style={{ fontSize: 14, fontWeight: '700' }}>
              {props.amount}
            </Text>
          ) : (
            <Text color={creamSoft} style={{ fontSize: 12 }}>
              Tap to add one
            </Text>
          )}
        </Column>
      </Box>
    </Box>
  );
};

export default createWidget<NextChargeProps>('NextCharge', NextCharge, { name: null });
