import Svg, { Path } from 'react-native-svg';

import { colors } from '../theme';

const paths = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  keep: 'M7 4h10v16l-5-4-5 4z',
};

export function Icon({
  name,
  color = colors.ivory,
  filled = false,
  size = 24,
}: {
  name: keyof typeof paths;
  color?: string;
  filled?: boolean;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'}>
      <Path d={paths[name]} stroke={color} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
