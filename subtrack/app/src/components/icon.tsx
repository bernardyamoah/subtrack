import { SymbolView, type SymbolViewProps } from 'expo-symbols';

type Name = Extract<SymbolViewProps['name'], object>;

/** One icon, named per platform (SF Symbol on iOS, Material Symbol on Android/web). */
export function Icon({ ios, android, size = 22, color }: { ios: Name['ios']; android: NonNullable<Name['android']>; size?: number; color: string }) {
  return <SymbolView name={{ ios, android, web: android }} size={size} tintColor={color} />;
}
