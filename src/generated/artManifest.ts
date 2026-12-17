// このファイルは scripts/gen-art-manifest.js が作ります。手で書き換えないでください（npm run art）。
/* eslint-disable */
export interface ArtAsset {
  source: number;
  w: number;
  h: number;
}

export const ART: Record<string, ArtAsset> = {
  'Characters/Boss/boss_angry': { source: require('../../assets/art/Characters/Boss/boss_angry.png'), w: 183, h: 301 },
  'Characters/Boss/boss_crying': { source: require('../../assets/art/Characters/Boss/boss_crying.png'), w: 229, h: 311 },
  'Characters/Boss/boss_shocked': { source: require('../../assets/art/Characters/Boss/boss_shocked.png'), w: 182, h: 301 },
  'Characters/Boss/boss_smile': { source: require('../../assets/art/Characters/Boss/boss_smile.png'), w: 194, h: 307 },
  'Characters/Client/client_phone_attack': { source: require('../../assets/art/Characters/Client/client_phone_attack.png'), w: 175, h: 278 },
  'Characters/Client/client_phone_smile': { source: require('../../assets/art/Characters/Client/client_phone_smile.png'), w: 164, h: 274 },
  'Characters/Coworker/coworker_betrayal': { source: require('../../assets/art/Characters/Coworker/coworker_betrayal.png'), w: 186, h: 276 },
  'Characters/Coworker/coworker_gasp': { source: require('../../assets/art/Characters/Coworker/coworker_gasp.png'), w: 179, h: 282 },
  'Characters/DepartmentManager/manager_paper_attack': { source: require('../../assets/art/Characters/DepartmentManager/manager_paper_attack.png'), w: 188, h: 277 },
  'Characters/DepartmentManager/manager_shout': { source: require('../../assets/art/Characters/DepartmentManager/manager_shout.png'), w: 195, h: 284 },
  'Characters/ExhaustedBoss/exhausted_boss_crying': { source: require('../../assets/art/Characters/ExhaustedBoss/exhausted_boss_crying.png'), w: 191, h: 279 },
  'Characters/ExhaustedBoss/exhausted_boss_despair': { source: require('../../assets/art/Characters/ExhaustedBoss/exhausted_boss_despair.png'), w: 194, h: 272 },
  'Characters/Extra/chicken_costume': { source: require('../../assets/art/Characters/Extra/chicken_costume.png'), w: 171, h: 254 },
  'Characters/Extra/executive_thinking': { source: require('../../assets/art/Characters/Extra/executive_thinking.png'), w: 166, h: 247 },
  'Characters/Extra/headband_salesman': { source: require('../../assets/art/Characters/Extra/headband_salesman.png'), w: 191, h: 247 },
  'Characters/Extra/hr_thumbs_up': { source: require('../../assets/art/Characters/Extra/hr_thumbs_up.png'), w: 194, h: 249 },
  'Characters/President/president_shout': { source: require('../../assets/art/Characters/President/president_shout.png'), w: 195, h: 302 },
  'Characters/President/president_stern': { source: require('../../assets/art/Characters/President/president_stern.png'), w: 188, h: 295 },
  'Effects/Background/building_sky': { source: require('../../assets/art/Effects/Background/building_sky.png'), w: 172, h: 240 },
  'Effects/Background/hero_resolve': { source: require('../../assets/art/Effects/Background/hero_resolve.jpg'), w: 900, h: 961 },
  'Effects/Background/office_papers': { source: require('../../assets/art/Effects/Background/office_papers.png'), w: 170, h: 240 },
  'Effects/Impact/impact_burst': { source: require('../../assets/art/Effects/Impact/impact_burst.png'), w: 512, h: 512 },
  'UI/Items/alarm_clock': { source: require('../../assets/art/UI/Items/alarm_clock.png'), w: 142, h: 195 },
  'UI/Items/overtime_papers': { source: require('../../assets/art/UI/Items/overtime_papers.png'), w: 126, h: 183 },
  'UI/Stamps/no_leave_stamp': { source: require('../../assets/art/UI/Stamps/no_leave_stamp.png'), w: 129, h: 188 },
};
