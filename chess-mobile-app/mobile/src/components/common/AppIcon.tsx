import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type AppIconName =
  | 'sun' | 'moon' | 'home' | 'modes' | 'puzzle' | 'trophy' | 'shop' | 'cards'
  | 'history' | 'profile' | 'settings' | 'swords' | 'people' | 'bot' | 'search'
  | 'close' | 'check' | 'clock' | 'rotate' | 'draw' | 'resign' | 'back' | 'crown'
  | 'sparkles' | 'plus' | 'shield' | 'chart' | 'logout' | 'chevron' | 'wifi' | 'heart'
  | 'coin' | 'gem';

type Props = { name: AppIconName; size?: number; color?: string; strokeWidth?: number };

export const AppIcon: React.FC<Props> = ({ name, size = 22, color = '#FFB347', strokeWidth = 1.8 }) => {
  const common = { fill: 'none', stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  let shape: React.ReactNode;
  switch (name) {
    case 'sun': shape = <><Circle cx="12" cy="12" r="4" {...common} /><Path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" {...common} /></>; break;
    case 'moon': shape = <Path d="M20.2 15.2A8.4 8.4 0 0 1 8.8 3.8 8.8 8.8 0 1 0 20.2 15.2Z" {...common} />; break;
    case 'home': shape = <><Path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" {...common} /></>; break;
    case 'modes': shape = <><Path d="M4 20 14.5 9.5M8.5 5 19 15.5M3 6l3-3 5 5-3 3zM13 16l3-3 5 5-3 3z" {...common} /><Path d="m14 4 1-2m3 5 2-1" {...common} /></>; break;
    case 'puzzle': shape = <><Path d="M4 4h6v5h4V4h6v6h-5v4h5v6h-6v-5h-4v5H4v-6h5v-4H4z" {...common} /></>; break;
    case 'trophy': shape = <><Path d="M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4" {...common} /></>; break;
    case 'shop': shape = <><Path d="M4 8h16l-1 12H5L4 8Z M3 8l2-5h14l2 5M9 12v2m6-2v2" {...common} /></>; break;
    case 'cards': shape = <><Rect x="5" y="3" width="14" height="18" rx="2" {...common} /><Path d="M9 7h6m-6 4h6m-6 4h3" {...common} /></>; break;
    case 'history': shape = <><Path d="M3 12a9 9 0 1 0 2.6-6.4L3 8m0-5v5h5m4-1v5l3 2" {...common} /></>; break;
    case 'profile': shape = <><Circle cx="12" cy="8" r="4" {...common} /><Path d="M4 21a8 8 0 0 1 16 0" {...common} /></>; break;
    case 'settings': shape = <><Circle cx="12" cy="12" r="3" {...common} /><Path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2Z" {...common} /></>; break;
    case 'swords': shape = <><Path d="m5 4 4 4m0 0 2-2-4-4H5v2Zm4 4L4 13l3 3 5-5m-2-3 9 9m0 0 2-2-4-4-2 2m4 4-4 4v-2l-2-2" {...common} /></>; break;
    case 'people': shape = <><Circle cx="9" cy="8" r="3" {...common} /><Path d="M3 20a6 6 0 0 1 12 0m1-14a3 3 0 0 1 0 6m2 2a5 5 0 0 1 3 5" {...common} /></>; break;
    case 'bot': shape = <><Rect x="4" y="7" width="16" height="13" rx="3" {...common} /><Path d="M12 3v4M8 12h.01M16 12h.01M9 16h6" {...common} /><Circle cx="12" cy="3" r="1" {...common} /></>; break;
    case 'search': shape = <><Circle cx="10.8" cy="10.8" r="6.8" {...common} /><Path d="m16 16 5 5" {...common} /></>; break;
    case 'close': shape = <Path d="m6 6 12 12M18 6 6 18" {...common} />; break;
    case 'check': shape = <Path d="m4 12 5 5L20 6" {...common} />; break;
    case 'clock': shape = <><Circle cx="12" cy="12" r="9" {...common} /><Path d="M12 7v5l3 2" {...common} /></>; break;
    case 'rotate': shape = <><Path d="M20 7v5h-5M4 17v-5h5" {...common} /><Path d="M5.6 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.4-3" {...common} /></>; break;
    case 'draw': shape = <><Path d="m8 12 3 3a2 2 0 0 0 3-1l1-1m-7-1 3-3a2 2 0 0 1 3 0l5 4a2 2 0 0 1 0 3l-3 3a2 2 0 0 1-3 0l-2-2" {...common} /><Path d="m4 10 3-3 4 4-3 3zm16 0-3-3-4 4 3 3z" {...common} /></>; break;
    case 'resign': shape = <><Path d="M5 21V4m0 1c6-4 8 4 14 0v10c-6 4-8-4-14 0" {...common} /></>; break;
    case 'back': shape = <Path d="m15 18-6-6 6-6" {...common} />; break;
    case 'crown': shape = <><Path d="m3 8 5 4 4-7 4 7 5-4-2 12H5L3 8Z" {...common} /><Circle cx="3" cy="6" r="1" {...common} /><Circle cx="12" cy="4" r="1" {...common} /><Circle cx="21" cy="6" r="1" {...common} /></>; break;
    case 'sparkles': shape = <><Path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z M19 15l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z" {...common} /></>; break;
    case 'plus': shape = <Path d="M12 5v14M5 12h14" {...common} />; break;
    case 'shield': shape = <Path d="M12 3 20 6v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-3Z" {...common} />; break;
    case 'chart': shape = <><Path d="M4 20V4m0 16h17M8 16l4-5 3 2 5-7" {...common} /></>; break;
    case 'logout': shape = <><Path d="M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" {...common} /></>; break;
    case 'chevron': shape = <Path d="m9 18 6-6-6-6" {...common} />; break;
    case 'wifi': shape = <><Path d="M3 9a14 14 0 0 1 18 0M6 12a9 9 0 0 1 12 0m-9 3a4 4 0 0 1 6 0" {...common} /><Circle cx="12" cy="19" r="1" fill={color} stroke="none" /></>; break;
    case 'heart': shape = <Path d="M20.8 8.8c0 4.5-8.8 10-8.8 10s-8.8-5.5-8.8-10A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z" {...common} />; break;
    case 'coin': shape = <><Circle cx="12" cy="12" r="9" {...common} /><Circle cx="12" cy="12" r="5.5" {...common} /><Path d="M9.5 10.2c0-1.1 1-1.8 2.5-1.8s2.5.7 2.5 1.8c0 2.8-5 1-5 3.6 0 1.1 1 1.8 2.5 1.8s2.5-.7 2.5-1.8M12 6.8v2m0 6.4v2" {...common} /></>; break;
    case 'gem': shape = <><Path d="m4 9 3-5h10l3 5-8 11L4 9Z" {...common} /><Path d="M4 9h16M7 4l5 16 5-16M8.5 9 12 4l3.5 5" {...common} /></>; break;
    default: shape = <><Path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" {...common} /><Circle cx="19" cy="19" r="2" {...common} /></>;
  }
  return <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityRole="image">{shape}</Svg>;
};
