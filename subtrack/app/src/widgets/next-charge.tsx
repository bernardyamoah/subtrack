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
 * 2×2 "Next charge", Ink: the Home ink card in miniature. A `hero` tile, radius 24, with a `heroSoft` caption,
 * the day of the month as the big `heroInk` figure, the month and weekday beside it, and the plan's name with
 * its amount at the bottom; the amount is the one `sun` item. The brand logo sits small in the top corner.
 * Empty: a `heroInk` "+" and "No charges yet"; a tap opens the app.
 *
 * Android widgets render through Glance: no borders, no spacedBy / spaceBetween / weight, so the top / bottom
 * split is two full-size layers in a Box and gaps are Spacers.
 */
const NextCharge = (props: NextChargeProps) => {
  'widget';
  const hero = '#151517';
  const heroFill = '#26262A';
  const heroInk = '#F5F5F2';
  const heroSoft = '#A1A1A6';
  const sun = '#FFD23F';
  // "Tue 3 Nov" → Tue / 3 / Nov.
  const [weekday, day, month] = props.name ? props.when.split(' ') : ['', '+', ''];
  return (
    <Box modifiers={[fillMaxSize(), cornerRadius(24), background(hero), paddingAll(16)]}>
      <Column modifiers={[fillMaxSize()]}>
        <Text color={heroSoft} style={{ fontSize: 12 }}>
          Next charge
        </Text>
        <Row verticalAlignment="bottom">
          <Text color={heroInk} maxLines={1} style={{ fontSize: 56, fontWeight: '600' }}>
            {day}
          </Text>
          <Spacer modifiers={[width(8)]} />
          <Column modifiers={[padding(0, 0, 0, 12)]}>
            <Text color={heroInk} style={{ fontSize: 15, fontWeight: '600' }}>
              {month}
            </Text>
            <Text color={heroSoft} style={{ fontSize: 12 }}>
              {weekday}
            </Text>
          </Column>
        </Row>
      </Column>
      {props.name ? (
        <Row horizontalArrangement="end" modifiers={[fillMaxWidth()]}>
          {props.logo ? (
            <Image source={{ uri: props.logo }} contentScale="crop" contentDescription={null} modifiers={[size(32, 32), cornerRadius(9)]} />
          ) : (
            <Box contentAlignment="center" modifiers={[size(32, 32), cornerRadius(9), background(heroFill)]}>
              <Text color={heroInk} style={{ fontSize: 14, fontWeight: '600' }}>
                {props.name.charAt(0).toUpperCase()}
              </Text>
            </Box>
          )}
        </Row>
      ) : null}
      <Column verticalArrangement="bottom" modifiers={[fillMaxSize()]}>
        <Text color={heroInk} maxLines={2} style={{ fontSize: 15, fontWeight: '500' }}>
          {props.name ?? 'No charges yet'}
        </Text>
        {props.name ? (
          <Column>
            <Spacer modifiers={[height(2)]} />
            <Text color={sun} maxLines={1} style={{ fontSize: 15, fontWeight: '600' }}>
              {props.amount}
            </Text>
          </Column>
        ) : null}
      </Column>
    </Box>
  );
};

export default createWidget<NextChargeProps>('NextCharge', NextCharge, { name: null });
