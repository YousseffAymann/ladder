import { createElement } from 'react';
import { Target, Crown, Swords, Flame, Croissant, Wind, Snowflake, RotateCcw, Hourglass, Gem, Mountain, Trophy } from 'lucide-react';

const ICONS = { opener: Target, reign: Crown, coup: Swords, streak: Flame, bagel: Croissant, sweep: Wind, breaker: Snowflake, comeback: RotateCcw, decider: Hourglass, haul: Gem, summit: Mountain, iron: Trophy };

export default function MedalIcon({ id, size = 32 }) {
  return createElement(ICONS[id], { style: { width: size, height: size } });
}
