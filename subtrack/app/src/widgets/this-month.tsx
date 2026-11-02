import { Box, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxHeight, fillMaxSize, fillMaxWidth, height, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

/** `logo`: a file URI in expo-widgets' `widgetsDirectory`, as for Next charge; rows without one show the initial. */
export type ThisMonthProps = { total: string; count: string; upcoming: { day: string; name: string; amount: string; logo?: string }[] };

/**
 * 4×2 "This month" (see the Widgets & Reminders board). A dark ink poster: the monthly total in huge
 * sun type is the one loud element; past a hairline divider, the next three charges: logo, name, day.
 * Empty: the total reads 0 and the list says "All clear".
 *
 * Glance has no borders, spacedBy, spaceBetween or weight: the hairline is a brown box with a 2dp
 * inset, gaps are Spacers, and each row puts its amount on a right-aligned layer over the logo and name.
 */
const ThisMonth = (props: ThisMonthProps) => {
  'widget';
  const ink = '#1E1712';
  const ring = '#3A2F27';
  const cream = '#FFF4E0';
  const creamSoft = '#FFF4E099';
  const creamFaint = '#FFF4E066';
  const sun = '#FFD23F';
  // The loud number gets its own line; the currency sits small above it so a 5-digit total fits.
  const [symbol, ...rest] = props.total.split(' ');
  const figure = rest.join(' ');
  return (
    <Box modifiers={[fillMaxSize(), cornerRadius(26), background(ring), paddingAll(2)]}>
      <Row modifiers={[fillMaxSize(), cornerRadius(24), background(ink), paddingAll(14)]}>
        <Box modifiers={[width(140), fillMaxHeight()]}>
          <Text color={creamFaint} style={{ fontSize: 10, fontWeight: '700', letterSpacing: 1.2 }}>
            THIS MONTH
          </Text>
          <Column verticalArrangement="bottom" modifiers={[fillMaxSize()]}>
            <Text color={creamSoft} style={{ fontSize: 13, fontWeight: '700' }}>
              {symbol}
            </Text>
            <Text color={sun} maxLines={1} style={{ fontSize: figure.length > 5 ? 36 : 46, fontWeight: '700' }}>
              {figure}
            </Text>
            <Spacer modifiers={[height(2)]} />
            <Text color={creamSoft} maxLines={1} style={{ fontSize: 11 }}>
              {props.count}
            </Text>
          </Column>
        </Box>
        <Spacer modifiers={[width(12)]} />
        <Box modifiers={[width(1), fillMaxHeight(), background(ring)]} />
        <Spacer modifiers={[width(14)]} />
        <Column modifiers={[fillMaxWidth(), fillMaxHeight()]}>
          <Text color={creamFaint} style={{ fontSize: 10, fontWeight: '700', letterSpacing: 1.2 }}>
            COMING UP
          </Text>
          <Spacer modifiers={[height(10)]} />
          {props.upcoming.length === 0 ? (
            <Column>
              <Text color={cream} style={{ fontSize: 16, fontWeight: '700' }}>
                All clear
              </Text>
              <Spacer modifiers={[height(4)]} />
              <Text color={creamSoft} style={{ fontSize: 12 }}>
                Tap to add a subscription
              </Text>
            </Column>
          ) : (
            props.upcoming.map((u, i) => (
              <Column key={u.name + u.day} modifiers={[fillMaxWidth()]}>
                {i > 0 && <Spacer modifiers={[height(5)]} />}
                <Box modifiers={[fillMaxWidth(), height(32)]}>
                  <Row verticalAlignment="center" modifiers={[fillMaxHeight()]}>
                    {u.logo ? (
                      <Image source={{ uri: u.logo }} contentScale="crop" contentDescription={null} modifiers={[size(30, 30), cornerRadius(9)]} />
                    ) : (
                      <Box contentAlignment="center" modifiers={[size(30, 30), cornerRadius(9), background(ring)]}>
                        <Text color={cream} style={{ fontSize: 13, fontWeight: '700' }}>
                          {u.name.charAt(0).toUpperCase()}
                        </Text>
                      </Box>
                    )}
                    <Spacer modifiers={[width(10)]} />
                    <Column>
                      <Text color={cream} maxLines={1} modifiers={[width(92)]} style={{ fontSize: 13, fontWeight: '700' }}>
                        {u.name}
                      </Text>
                      <Text color={creamSoft} maxLines={1} style={{ fontSize: 10 }}>
                        {u.day}
                      </Text>
                    </Column>
                  </Row>
                  <Row horizontalArrangement="end" verticalAlignment="center" modifiers={[fillMaxSize()]}>
                    <Text color={creamSoft} maxLines={1} style={{ fontSize: 13, fontWeight: '700' }}>
                      {u.amount}
                    </Text>
                  </Row>
                </Box>
              </Column>
            ))
          )}
        </Column>
      </Row>
    </Box>
  );
};

export default createWidget<ThisMonthProps>('ThisMonth', ThisMonth, { total: 'GH₵ 0', count: 'Nothing tracked', upcoming: [] });
