import { Box, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxHeight, fillMaxSize, fillMaxWidth, height, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

/** `logo`: a file URI in expo-widgets' `widgetsDirectory`, as for Next charge; rows without one show the initial. */
export type ThisMonthProps = { total: string; count: string; upcoming: { day: string; name: string; amount: string; logo?: string }[] };

/**
 * 4×2 "This month", Ink: the Home ink card in miniature. A `hero` tile, radius 24: on the left a `heroSoft`
 * caption and the monthly total as the big `heroInk` figure, with the count under it; past a `heroFill`
 * divider, the next three charges as logo, name, day and amount. Yellow is rationed: the first charge's
 * amount is the one `sun` item. Empty: the total reads 0 and the list says "All clear".
 *
 * Glance has no borders, spacedBy, spaceBetween or weight: gaps are Spacers, and each row puts its amount on
 * a right-aligned layer over the logo and name.
 */
const ThisMonth = (props: ThisMonthProps) => {
  'widget';
  const hero = '#151517';
  const heroFill = '#26262A';
  const heroInk = '#F5F5F2';
  const heroSoft = '#A1A1A6';
  const sun = '#FFD23F';
  // The figure gets its own line; the currency sits small above it so a 5-digit total fits.
  const [symbol, ...rest] = props.total.split(' ');
  const figure = rest.join(' ');
  return (
    <Row modifiers={[fillMaxSize(), cornerRadius(24), background(hero), paddingAll(16)]}>
      <Box modifiers={[width(136), fillMaxHeight()]}>
        <Text color={heroSoft} style={{ fontSize: 12 }}>
          This month
        </Text>
        <Column verticalArrangement="bottom" modifiers={[fillMaxSize()]}>
          <Text color={heroSoft} style={{ fontSize: 13, fontWeight: '500' }}>
            {symbol}
          </Text>
          <Text color={heroInk} maxLines={1} style={{ fontSize: figure.length > 5 ? 32 : 40, fontWeight: '600' }}>
            {figure}
          </Text>
          <Spacer modifiers={[height(2)]} />
          <Text color={heroSoft} maxLines={1} style={{ fontSize: 12 }}>
            {props.count}
          </Text>
        </Column>
      </Box>
      <Spacer modifiers={[width(12)]} />
      <Box modifiers={[width(1), fillMaxHeight(), background(heroFill)]} />
      <Spacer modifiers={[width(14)]} />
      <Column modifiers={[fillMaxWidth(), fillMaxHeight()]}>
        {props.upcoming.length === 0 ? (
          <Column verticalArrangement="center" modifiers={[fillMaxSize()]}>
            <Text color={heroInk} style={{ fontSize: 15, fontWeight: '600' }}>
              All clear
            </Text>
          </Column>
        ) : (
          props.upcoming.map((u, i) => (
            <Column key={u.name + u.day} modifiers={[fillMaxWidth()]}>
              {i > 0 && <Spacer modifiers={[height(6)]} />}
              <Box modifiers={[fillMaxWidth(), height(34)]}>
                <Row verticalAlignment="center" modifiers={[fillMaxHeight()]}>
                  {u.logo ? (
                    <Image source={{ uri: u.logo }} contentScale="crop" contentDescription={null} modifiers={[size(30, 30), cornerRadius(9)]} />
                  ) : (
                    <Box contentAlignment="center" modifiers={[size(30, 30), cornerRadius(9), background(heroFill)]}>
                      <Text color={heroInk} style={{ fontSize: 13, fontWeight: '600' }}>
                        {u.name.charAt(0).toUpperCase()}
                      </Text>
                    </Box>
                  )}
                  <Spacer modifiers={[width(10)]} />
                  <Column>
                    <Text color={heroInk} maxLines={1} modifiers={[width(92)]} style={{ fontSize: 13, fontWeight: '500' }}>
                      {u.name}
                    </Text>
                    <Text color={heroSoft} maxLines={1} style={{ fontSize: 11 }}>
                      {u.day}
                    </Text>
                  </Column>
                </Row>
                <Row horizontalArrangement="end" verticalAlignment="center" modifiers={[fillMaxSize()]}>
                  <Text color={i === 0 ? sun : heroInk} maxLines={1} style={{ fontSize: 13, fontWeight: '600' }}>
                    {u.amount}
                  </Text>
                </Row>
              </Box>
            </Column>
          ))
        )}
      </Column>
    </Row>
  );
};

export default createWidget<ThisMonthProps>('ThisMonth', ThisMonth, { total: 'GH₵ 0', count: 'Nothing tracked', upcoming: [] });
