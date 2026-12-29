import Svg, { Path } from 'react-native-svg';

import { colors } from '../theme';

const paths = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
  plan: 'M4 4h16v16H4zM4 11h5M12 11h1.5M13.5 4v7M13.5 15v5M13.5 14h6.5',
  contents: 'M5 7h14M5 12h14M5 17h9',
  keep: 'M7 4h10v16l-5-4-5 4z',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8.5 5v14M15.5 5v14',
  note: 'M5 5h14v11h-8l-4 4v-4H5zM8.5 9h7M8.5 12h4.5',
  mic: 'M12 3.5a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-5 0V6A2.5 2.5 0 0 1 12 3.5zM6 11a6 6 0 0 0 12 0M12 17v3.5M9 20.5h6',
  sound: 'M4 10v4h3l5 4V6l-5 4zM15.5 9.5a3.6 3.6 0 0 1 0 5M18 7a7.2 7.2 0 0 1 0 10',
  music: 'M9.5 17.5V6.5l9-2v11M9.5 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM18.5 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  musicOff: 'M9.5 17.5V6.5l9-2v11M9.5 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM18.5 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM4 4l16 16',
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
