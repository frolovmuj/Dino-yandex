import { authorSection as section } from './sections.ts';

export const DESERT_LAYOUT = [
  section('D1', 1, 'steering, wind, first drop', [{ z: 40, kind: 'slalom' }, { z: 100, kind: 'slalom', wind: -2.2 }, { z: 180, kind: 'drop', side: -1 }], 1),
  section('D2', 2, 'braking before rotating barriers', [{ z: 45, kind: 'slalom', side: -1 }, { z: 110, kind: 'rotor' }, { z: 185, kind: 'rotor', side: -1 }], 1.4),
  section('D3', 2, 'changing banks', [{ z: 45, kind: 'drop' }, { z: 110, kind: 'drop', side: -1 }, { z: 185, kind: 'slalom', wind: 2.6 }], 1.8),
  section('D4', 3, 'opposite rotating pairs', [{ z: 45, kind: 'pair' }, { z: 115, kind: 'slalom' }, { z: 190, kind: 'pair', phase: 0.6 }], 2),
  section('D5', 2, 'S turns and short impulses', [{ z: 42, kind: 'slalom', side: -1 }, { z: 110, kind: 'slalom' }, { z: 182, kind: 'drop', side: -1 }], 2.3),
  section('D6', 3, 'counterthrust near a drop', [{ z: 45, kind: 'slalom' }, { z: 115, kind: 'drop', wind: 3.1 }, { z: 190, kind: 'rotor', side: -1 }], 2.7),
  section('D7', 3, 'two pairs and braking space', [{ z: 45, kind: 'pair' }, { z: 110, kind: 'pair', phase: 0.8 }, { z: 187, kind: 'slalom' }], 3),
  section('D8', 3, 'trajectory changes and fire reserve', [{ z: 45, kind: 'drop', side: -1, wind: -3.2 }, { z: 110, kind: 'slalom' }, { z: 190, kind: 'pair', phase: 0.4 }], 3.3),
  section('D9', 4, 'slalom, wind and timed finale', [{ z: 42, kind: 'slalom' }, { z: 115, kind: 'drop', wind: 4.2 }, { z: 194, kind: 'pair', phase: 0.55 }], 3.7),
];
