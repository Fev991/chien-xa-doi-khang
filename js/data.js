(function (global) {
  'use strict';

  const WORLD_W = 1600;
  const WORLD_H = 900;
  const CELL = 40;
  const GRID_COLS = Math.ceil(WORLD_W / CELL);
  const GRID_ROWS = Math.ceil(WORLD_H / CELL);

  const ASSET_BASE = './assets/kenney/';
  const HD_ASSET_BASE = './assets/hd/';
  const SPRITE_LIST = [
    'explosionSmoke1', 'explosionSmoke2', 'explosionSmoke3', 'explosionSmoke4', 'explosionSmoke5',
    'crateMetal', 'crateWood', 'barricadeMetal', 'barricadeWood',
    'sandbagBrown', 'sandbagBeige',
    'treeGreen_large', 'treeGreen_small', 'treeBrown_large', 'treeBrown_small',
    'barrelRed_top', 'barrelRust_top', 'oilSpill_large', 'tracksDouble'
  ];
  const HD_SPRITE_LIST = [
    'hull_vanguard_p1.png', 'gun_vanguard_p1.png', 'hull_vanguard_p2.png', 'gun_vanguard_p2.png',
    'hull_striker_p1.png', 'gun_striker_p1.png', 'hull_striker_p2.png', 'gun_striker_p2.png',
    'hull_titan_p1.png', 'gun_titan_p1.png', 'hull_titan_p2.png', 'gun_titan_p2.png',
    'hull_ricochet_p1.png', 'gun_ricochet_p1.png', 'hull_ricochet_p2.png', 'gun_ricochet_p2.png',
    'hull_boss.png', 'gun_boss.png',
    'skin_crimson_hull.png', 'skin_crimson_gun.png',
    'skin_phantom_hull.png', 'skin_phantom_gun.png',
    'skin_reaper_hull.png', 'skin_reaper_gun.png',
    'skin_jugger_hull.png', 'skin_jugger_gun.png',
    'skin_tiger_hull.png', 'skin_tiger_gun.png',
    'skin_e100_hull.png', 'skin_e100_gun.png',
    'skin_kv2_hull.png', 'skin_kv2_gun.png',
    'skin_panzer_hull.png', 'skin_panzer_gun.png',
    'skin_hover_hull.png',
    'track_a.png', 'track_b.png',
    'shell_light.png', 'shell_medium.png', 'shell_heavy.png', 'shell_sniper.png', 'shell_plasma.png', 'shell_grenade.png',
    'flash_a.png', 'flash_b.png', 'exhaust_fire.png', 'tire_track.png',
    'exp_0.png', 'exp_1.png', 'exp_2.png', 'exp_3.png', 'exp_4.png', 'exp_5.png', 'exp_6.png', 'exp_7.png', 'exp_8.png',
    'plane_b17_1.png', 'plane_b17_2.png', 'plane_b17_3.png',
    'portal_sheet.png',
    'ground_grass.jpg', 'ground_sand.jpg', 'ground_cyber.jpg', 'ground_arctic.jpg', 'ground_ice.jpg', 'ground_volcano.jpg', 'ground_lava.jpg',
    'wall_brick.jpg', 'wall_concrete.jpg', 'wall_cyber.jpg', 'wall_obsidian.jpg'
  ];

  // 5 Special Air-Drop Power-Ups (100% straight-line skill projectiles — fair to dodge!)
  const AIRDROP_SKILLS = [
    { id: 'triple',    icon: '🔥', name: 'ĐẠN 3 TIA',         short: '3 TIA',      dur: 9.0, color: '#fb923c' },
    { id: 'overdrive', icon: '⚡', name: 'LIÊN THANH MAX',    short: 'SIÊU TỐC',   dur: 8.5, color: '#facc15' },
    { id: 'pierce',    icon: '💠', name: 'ĐẠN XUYÊN TỐC ĐỘ',  short: 'XUYÊN TỐC',  dur: 9.0, color: '#38bdf8' },
    { id: 'fortress',  icon: '🛡️', name: 'PHÁO ĐÀI BẤT TỬ',   short: 'SIÊU KHIÊN', dur: 6.0, color: '#818cf8' },
    { id: 'nuke',      icon: '💥', name: 'ĐẠN NỔ XUYÊN GIÁP', short: 'ĐẠN NỔ',     dur: 8.0, color: '#f43f5e' }
  ];

  // 4 Distinct Tank Classes (Vanguard, Striker, Titan, Ricochet)
  const TANK_CLASSES = {
    vanguard: {
      id: 'vanguard', name: 'VANGUARD', role: 'Cân bằng', cost: 0,
      spDesc: 'Đạn Plasma tốc độ cao, nổ lan 82px',
      bars: { hp: 74, spd: 76, atk: 75 },
      hp: 115, speed: 280, r: 25,
      fireCd: 0.34, specialCd: 4.2, dashCd: 2.8, shieldCd: 6.5,
      dmg: 13, specialDmg: 28, specialSplash: 82, specialType: 'plasma',
      bulletSpeed: 690, specialSpeed: 850, bounces: 0, specialBounces: 0,
      bodyScale: 0.40, barrelScale: 0.40,
      p1: { body: 'hull_vanguard_p1', barrel: 'gun_vanguard_p1', bullet: 'shell_medium', color: '#38bdf8', dark: '#0369a1' },
      p2: { body: 'hull_vanguard_p2', barrel: 'gun_vanguard_p2', bullet: 'shell_medium', color: '#f97316', dark: '#9a3412' }
    },
    striker: {
      id: 'striker', name: 'STRIKER', role: 'Cơ động', cost: 0,
      spDesc: 'Xả chùm 3 đạn quạt, cơ động né đạn',
      bars: { hp: 60, spd: 96, atk: 72 },
      hp: 98, speed: 332, r: 23,
      fireCd: 0.24, specialCd: 3.8, dashCd: 2.3, shieldCd: 6.5,
      dmg: 10, specialDmg: 15, specialSplash: 48, specialType: 'fan3',
      bulletSpeed: 745, specialSpeed: 790, bounces: 0, specialBounces: 0,
      bodyScale: 0.37, barrelScale: 0.38,
      p1: { body: 'hull_striker_p1', barrel: 'gun_striker_p1', bullet: 'shell_sniper', color: '#10b981', dark: '#047857' },
      p2: { body: 'hull_striker_p2', barrel: 'gun_striker_p2', bullet: 'shell_light',  color: '#f59e0b', dark: '#b45309' }
    },
    titan: {
      id: 'titan', name: 'TITAN', role: 'Hạng nặng', cost: 0,
      spDesc: 'Pháo 2 nòng công phá hạng nặng nổ 112px',
      bars: { hp: 100, spd: 62, atk: 98 },
      hp: 150, speed: 240, r: 28,
      fireCd: 0.48, specialCd: 4.8, dashCd: 3.4, shieldCd: 6.0,
      dmg: 20, specialDmg: 38, specialSplash: 112, specialType: 'heavy',
      bulletSpeed: 645, specialSpeed: 765, bounces: 0, specialBounces: 0,
      bodyScale: 0.45, barrelScale: 0.44,
      p1: { body: 'hull_titan_p1', barrel: 'gun_titan_p1', bullet: 'shell_heavy',   color: '#4ade80', dark: '#166534' },
      p2: { body: 'hull_titan_p2', barrel: 'gun_titan_p2', bullet: 'shell_grenade', color: '#ef4444', dark: '#7f1d1d' }
    },
    ricochet: {
      id: 'ricochet', name: 'RICOCHET', role: 'Bắn nảy', cost: 250,
      spDesc: 'Đạn Plasma nảy tường 2 lần + Siêu tia 4 lần!',
      bars: { hp: 68, spd: 86, atk: 88 },
      hp: 105, speed: 302, r: 24,
      fireCd: 0.36, specialCd: 4.0, dashCd: 2.6, shieldCd: 6.5,
      dmg: 15, specialDmg: 26, specialSplash: 56, specialType: 'ricochet_burst',
      bulletSpeed: 790, specialSpeed: 910, bounces: 2, specialBounces: 4,
      bodyScale: 0.39, barrelScale: 0.39,
      p1: { body: 'hull_ricochet_p1', barrel: 'gun_ricochet_p1', bullet: 'shell_plasma', color: '#22d3ee', dark: '#155e75' },
      p2: { body: 'hull_ricochet_p2', barrel: 'gun_ricochet_p2', bullet: 'shell_plasma', color: '#fb7185', dark: '#9f1239' }
    }
  };

  // Giant Boss Tank Template (for Survival Wave 3 & 5 + Endless Boss waves)
  const BOSS_TEMPLATE = {
    id: 'boss', name: 'DREADNOUGHT BOSS', r: 42,
    speed: 162, fireCd: 1.00, specialCd: 4.7, dashCd: 6.2, shieldCd: 9.2,
    dmg: 14, specialDmg: 17, specialSplash: 60, specialType: 'boss_fan',
    bulletSpeed: 570, specialSpeed: 625,
    bodyScale: 0.56, barrelScale: 0.54,
    body: 'hull_boss', barrel: 'gun_boss', bullet: 'shell_grenade',
    color: '#ef4444', dark: '#7f1d1d'
  };

  // Survival Waves (1P vs 5 Waves & 2 Bosses — balanced sweet spot!)
  const SURVIVAL_WAVES = [
    { wave: 1, title: 'ĐỢT 1 · TRINH SÁT',    enemies: [{ cls: 'striker', hpMult: 0.65, dmgMult: 0.56 }] },
    { wave: 2, title: 'ĐỢT 2 · GỌNG KÌM',     enemies: [{ cls: 'vanguard', hpMult: 0.62, dmgMult: 0.56 }, { cls: 'striker', hpMult: 0.58, dmgMult: 0.54 }] },
    { wave: 3, title: '⚠️ ĐỢT 3 · BOSS HẠNG NẶNG', boss: { hp: 270, dmgMult: 0.78, name: 'IRON DREADNOUGHT' }, enemies: [] },
    { wave: 4, title: 'ĐỢT 4 · BIỆT ĐỘI TINH NHUỆ', enemies: [{ cls: 'ricochet', hpMult: 0.72, dmgMult: 0.65 }, { cls: 'titan', hpMult: 0.70, dmgMult: 0.65 }] },
    { wave: 5, title: '☠️ ĐỢT 5 · SIÊU BOSS TỐI THƯỢNG', boss: { hp: 380, dmgMult: 0.90, name: 'OMEGA TITAN' }, enemies: [{ cls: 'striker', hpMult: 0.58, dmgMult: 0.54 }] }
  ];

  // Fair & Balanced AI Presets
  const AI_PRESETS = {
    easy:   { label: 'AI Dễ',     hpMult: 0.80, dmgMult: 0.72, speedMult: 0.78, fireCdMult: 1.65, aimError: 0.24, dodgeChance: 0.12, contestCrate: false, leadFactor: 0.0,  turnRate: 7.4,  telegraphDur: 0.42, rewardCoins: 12 },
    normal: { label: 'AI Thường', hpMult: 0.96, dmgMult: 0.90, speedMult: 0.90, fireCdMult: 1.24, aimError: 0.12, dodgeChance: 0.28, contestCrate: true,  leadFactor: 0.18, turnRate: 10.2, telegraphDur: 0.30, rewardCoins: 25 },
    hard:   { label: 'AI Khó',    hpMult: 1.15, dmgMult: 1.08, speedMult: 1.00, fireCdMult: 0.98, aimError: 0.04, dodgeChance: 0.56, contestCrate: true,  leadFactor: 0.48, turnRate: 14.0, telegraphDur: 0.20, rewardCoins: 45 }
  };

  // 3 Arena Maps
  const MAPS = {
    grassland: {
      id: 'grassland', name: 'Thảo Nguyên', fullName: 'Thảo Nguyên Chiến Trận', biome: 'grass',
      spawns: [{ x: 150, y: 450, a: 0 }, { x: 1450, y: 450, a: Math.PI }, { x: 1440, y: 210, a: Math.PI }, { x: 1440, y: 690, a: Math.PI }],
      walls: [
        { x: 320, y: 170, w: 64, h: 168, sprite: 'wall_brick' },
        { x: 320, y: 562, w: 64, h: 168, sprite: 'wall_brick' },
        { x: 1216, y: 170, w: 64, h: 168, sprite: 'wall_brick' },
        { x: 1216, y: 562, w: 64, h: 168, sprite: 'wall_brick' },
        { x: 704, y: 120, w: 192, h: 56, sprite: 'wall_brick' },
        { x: 704, y: 724, w: 192, h: 56, sprite: 'wall_brick' }
      ],
      barricades: [
        { x: 520, y: 396, w: 52, h: 108, hp: 55, sprite: 'crateWood' },
        { x: 1028, y: 396, w: 52, h: 108, hp: 55, sprite: 'crateWood' },
        { x: 748, y: 274, w: 104, h: 40, hp: 45, sprite: 'sandbagBrown' },
        { x: 748, y: 586, w: 104, h: 40, hp: 45, sprite: 'sandbagBrown' }
      ],
      explosiveBarrels: [
        { x: 640, y: 310, r: 22 }, { x: 960, y: 590, r: 22 },
        { x: 640, y: 590, r: 22 }, { x: 960, y: 310, r: 22 }
      ],
      boostPads: [
        { x: 540, y: 150, w: 88, h: 46, dir: 1 },
        { x: 972, y: 704, w: 88, h: 46, dir: -1 }
      ],
      stealthZones: [
        { x: 440, y: 650, w: 150, h: 140, treeStyle: 'green' },
        { x: 1010, y: 110, w: 150, h: 140, treeStyle: 'green' }
      ]
    },
    desert: {
      id: 'desert', name: 'Hẻm Sa Mạc', fullName: 'Hẻm Núi Sa Mạc', biome: 'sand',
      spawns: [{ x: 150, y: 450, a: 0 }, { x: 1450, y: 450, a: Math.PI }, { x: 1420, y: 190, a: Math.PI }, { x: 1420, y: 710, a: Math.PI }],
      walls: [
        { x: 350, y: 260, w: 72, h: 144, sprite: 'wall_concrete' },
        { x: 1178, y: 496, w: 72, h: 144, sprite: 'wall_concrete' },
        { x: 600, y: 110, w: 144, h: 64, sprite: 'wall_concrete' },
        { x: 856, y: 726, w: 144, h: 64, sprite: 'wall_concrete' },
        { x: 600, y: 600, w: 64, h: 130, sprite: 'wall_concrete' },
        { x: 936, y: 170, w: 64, h: 130, sprite: 'wall_concrete' }
      ],
      barricades: [
        { x: 480, y: 480, w: 96, h: 42, hp: 55, sprite: 'sandbagBeige' },
        { x: 1024, y: 378, w: 96, h: 42, hp: 55, sprite: 'sandbagBeige' },
        { x: 774, y: 388, w: 52, h: 124, hp: 65, sprite: 'barricadeMetal' }
      ],
      explosiveBarrels: [
        { x: 470, y: 220, r: 22 }, { x: 1130, y: 680, r: 22 },
        { x: 800, y: 220, r: 22 }, { x: 800, y: 680, r: 22 }
      ],
      boostPads: [
        { x: 240, y: 680, w: 88, h: 46, dir: 1 },
        { x: 1272, y: 174, w: 88, h: 46, dir: -1 }
      ],
      stealthZones: [
        { x: 250, y: 110, w: 150, h: 130, treeStyle: 'brown' },
        { x: 1200, y: 660, w: 150, h: 130, treeStyle: 'brown' }
      ]
    },
    cyber: {
      id: 'cyber', name: 'Cyber Neon', fullName: 'Đấu Trường Cyber', biome: 'cyber',
      spawns: [{ x: 150, y: 450, a: 0 }, { x: 1450, y: 450, a: Math.PI }, { x: 1440, y: 200, a: Math.PI }, { x: 1440, y: 700, a: Math.PI }],
      walls: [
        { x: 290, y: 165, w: 60, h: 170, sprite: 'wall_cyber' },
        { x: 290, y: 565, w: 60, h: 170, sprite: 'wall_cyber' },
        { x: 1250, y: 165, w: 60, h: 170, sprite: 'wall_cyber' },
        { x: 1250, y: 565, w: 60, h: 170, sprite: 'wall_cyber' },
        { x: 690, y: 110, w: 220, h: 46, sprite: 'wall_cyber' },
        { x: 690, y: 744, w: 220, h: 46, sprite: 'wall_cyber' }
      ],
      barricades: [
        { x: 485, y: 398, w: 40, h: 104, hp: 55, sprite: 'barricadeMetal' },
        { x: 1075, y: 398, w: 40, h: 104, hp: 55, sprite: 'barricadeMetal' },
        { x: 756, y: 232, w: 88, h: 32, hp: 45, sprite: 'barricadeMetal' },
        { x: 756, y: 636, w: 88, h: 32, hp: 45, sprite: 'barricadeMetal' }
      ],
      explosiveBarrels: [
        { x: 580, y: 450, r: 22 }, { x: 1020, y: 450, r: 22 }
      ],
      boostPads: [
        { x: 560, y: 185, w: 88, h: 46, dir: 1 },
        { x: 952, y: 669, w: 88, h: 46, dir: -1 }
      ],
      stealthZones: [
        { x: 420, y: 640, w: 140, h: 135, treeStyle: 'holo' },
        { x: 1040, y: 125, w: 140, h: 135, treeStyle: 'holo' }
      ]
    },
    arctic: {
      id: 'arctic', name: 'Bắc Cực Băng', fullName: 'Bắc Cực Băng Giá', biome: 'arctic',
      spawns: [{ x: 150, y: 450, a: 0 }, { x: 1450, y: 450, a: Math.PI }, { x: 180, y: 210, a: 0 }, { x: 1420, y: 690, a: Math.PI }],
      walls: [
        { x: 340, y: 150, w: 66, h: 160, sprite: 'wall_concrete' },
        { x: 340, y: 590, w: 66, h: 160, sprite: 'wall_concrete' },
        { x: 1194, y: 150, w: 66, h: 160, sprite: 'wall_concrete' },
        { x: 1194, y: 590, w: 66, h: 160, sprite: 'wall_concrete' },
        { x: 740, y: 390, w: 120, h: 120, sprite: 'wall_concrete' }
      ],
      barricades: [
        { x: 540, y: 230, w: 96, h: 38, hp: 50, sprite: 'barricadeMetal' },
        { x: 964, y: 632, w: 96, h: 38, hp: 50, sprite: 'barricadeMetal' },
        { x: 540, y: 632, w: 96, h: 38, hp: 50, sprite: 'barricadeMetal' },
        { x: 964, y: 230, w: 96, h: 38, hp: 50, sprite: 'barricadeMetal' }
      ],
      explosiveBarrels: [
        { x: 650, y: 450, r: 22 }, { x: 950, y: 450, r: 22 },
        { x: 800, y: 180, r: 22 }, { x: 800, y: 720, r: 22 }
      ],
      boostPads: [
        { x: 756, y: 80, w: 88, h: 46, dir: 1 },
        { x: 756, y: 774, w: 88, h: 46, dir: -1 }
      ],
      stealthZones: [
        { x: 170, y: 650, w: 135, h: 130, treeStyle: 'green' },
        { x: 1295, y: 120, w: 135, h: 130, treeStyle: 'green' }
      ],
      iceZones: [
        { x: 470, y: 320, w: 220, h: 260 },
        { x: 910, y: 320, w: 220, h: 260 }
      ]
    },
    volcano: {
      id: 'volcano', name: 'Pháo Đài Nham', fullName: 'Pháo Đài Dung Nham', biome: 'volcano',
      spawns: [{ x: 150, y: 450, a: 0 }, { x: 1450, y: 450, a: Math.PI }, { x: 170, y: 690, a: 0 }, { x: 1430, y: 210, a: Math.PI }],
      walls: [
        { x: 320, y: 340, w: 62, h: 220, sprite: 'wall_obsidian' },
        { x: 1218, y: 340, w: 62, h: 220, sprite: 'wall_obsidian' },
        { x: 640, y: 120, w: 110, h: 52, sprite: 'wall_obsidian' },
        { x: 850, y: 120, w: 110, h: 52, sprite: 'wall_obsidian' },
        { x: 640, y: 728, w: 110, h: 52, sprite: 'wall_obsidian' },
        { x: 850, y: 728, w: 110, h: 52, sprite: 'wall_obsidian' }
      ],
      barricades: [
        { x: 560, y: 396, w: 46, h: 108, hp: 55, sprite: 'barricadeMetal' },
        { x: 994, y: 396, w: 46, h: 108, hp: 55, sprite: 'barricadeMetal' },
        { x: 750, y: 280, w: 100, h: 36, hp: 50, sprite: 'barricadeMetal' },
        { x: 750, y: 584, w: 100, h: 36, hp: 50, sprite: 'barricadeMetal' }
      ],
      explosiveBarrels: [
        { x: 470, y: 240, r: 22 }, { x: 1130, y: 660, r: 22 },
        { x: 470, y: 660, r: 22 }, { x: 1130, y: 240, r: 22 }
      ],
      boostPads: [
        { x: 756, y: 427, w: 88, h: 46, dir: 1 }
      ],
      stealthZones: [
        { x: 420, y: 100, w: 140, h: 115, treeStyle: 'holo' },
        { x: 1040, y: 685, w: 140, h: 115, treeStyle: 'holo' }
      ],
      portals: [
        { id: 'A', x: 230, y: 160, r: 30, targetId: 'B', color: '#38bdf8' },
        { id: 'B', x: 1370, y: 740, r: 30, targetId: 'A', color: '#f97316' }
      ]
    }
  };

  // Achievements / Milestones with automatic Coin Rewards
  const ACHIEVEMENTS = [
    { id: 'first_win',    icon: '🥇', name: 'Chiến Thắng Đầu Tiên', reward: 20 },
    { id: 'crate_hunter', icon: '✈️', name: 'Thợ Săn Hòm Quà (5 hòm)', reward: 30 },
    { id: 'barrel_boom',  icon: '💥', name: 'Chuyên Gia Chất Nổ', reward: 40 },
    { id: 'boss_slayer',  icon: '☠️', name: 'Sát Thủ Boss Khổng Lồ', reward: 60 },
    { id: 'streak_3',     icon: '🔥', name: 'Chuỗi Thắng 3 Trận', reward: 45 }
  ];

  const EMOTES = ['😎', '🔥', '😂', '👍'];

  // 10 Curated HD Tank Skins collected from CraftPix, Bleed's Game Art, Looneybits & OpenGameArt
  const TANK_SKINS = [
    { id: 'default', name: 'Mặc Định', rarity: 'Cơ bản', rarityCol: '#94a3b8', source: 'CraftPix HD', cost: 0, body: null, gun: null, hasTracks: true },
    { id: 'crimson_guard', name: 'Huyết Long Đỏ', rarity: 'Hiếm', rarityCol: '#38bdf8', source: 'CraftPix HD', cost: 180, body: 'skin_crimson_hull', gun: 'skin_crimson_gun', bullet: 'shell_heavy', color: '#f43f5e', hasTracks: true, bodyScale: 0.42, barrelScale: 0.40, pivotY: 0.72 },
    { id: 'cyber_phantom', name: 'Bóng Ma Cyber', rarity: 'Hiếm', rarityCol: '#38bdf8', source: 'CraftPix HD', cost: 220, body: 'skin_phantom_hull', gun: 'skin_phantom_gun', bullet: 'shell_plasma', color: '#2dd4bf', hasTracks: true, bodyScale: 0.42, barrelScale: 0.40, pivotY: 0.72 },
    { id: 'panzer_ace', name: 'Panzer IV Chiến Binh', rarity: 'Hiếm', rarityCol: '#38bdf8', source: 'WW2 Vector HD', cost: 260, body: 'skin_panzer_hull', gun: 'skin_panzer_gun', bullet: 'shell_sniper', color: '#84cc16', hasTracks: false, bodyScale: 0.42, barrelScale: 0.44, pivotY: 0.79 },
    { id: 'olive_reaper', name: 'Thần Chết Rừng Xanh', rarity: 'Hiếm', rarityCol: '#38bdf8', source: 'CraftPix HD', cost: 300, body: 'skin_reaper_hull', gun: 'skin_reaper_gun', bullet: 'shell_medium', color: '#a3e635', hasTracks: true, bodyScale: 0.42, barrelScale: 0.40, pivotY: 0.72 },
    { id: 'desert_tiger', name: 'Mãnh Hổ Tiger-II', rarity: 'Sử thi', rarityCol: '#c084fc', source: 'Bleed WW2 HD', cost: 420, body: 'skin_tiger_hull', gun: 'skin_tiger_gun', bullet: 'shell_heavy', color: '#fbbf24', hasTracks: false, bodyScale: 0.44, barrelScale: 0.46, pivotY: 0.78 },
    { id: 'soviet_kv2', name: 'Pháo Đài KV-2', rarity: 'Sử thi', rarityCol: '#c084fc', source: 'Bleed WW2 HD', cost: 480, body: 'skin_kv2_hull', gun: 'skin_kv2_gun', bullet: 'shell_grenade', color: '#cbd5e1', hasTracks: false, bodyScale: 0.44, barrelScale: 0.44, pivotY: 0.74 },
    { id: 'arctic_e100', name: 'Siêu Tăng Bắc Cực E-100', rarity: 'Sử thi', rarityCol: '#c084fc', source: 'Bleed WW2 HD', cost: 550, body: 'skin_e100_hull', gun: 'skin_e100_gun', bullet: 'shell_sniper', color: '#7dd3fc', hasTracks: false, bodyScale: 0.44, barrelScale: 0.44, pivotY: 0.74 },
    { id: 'twin_juggernaut', name: 'Song Nòng Thép', rarity: 'Huyền thoại', rarityCol: '#f59e0b', source: 'CraftPix HD', cost: 750, body: 'skin_jugger_hull', gun: 'skin_jugger_gun', bullet: 'shell_heavy', color: '#38bdf8', hasTracks: true, bodyScale: 0.44, barrelScale: 0.44, pivotY: 0.72 },
    { id: 'neon_hover', name: 'Chiến Xa Bay Sci-Fi', rarity: 'Huyền thoại', rarityCol: '#f59e0b', source: 'Sci-Fi Hover', cost: 990, body: 'skin_hover_hull', gun: null, bullet: 'shell_plasma', color: '#22d3ee', hasTracks: false, singleSprite: true, bodyScale: 0.45 }
  ];

  // Garage Upgrades (saved via localStorage, applied in Solo / Survival)
  const UPGRADES = {
    armor:    { id: 'armor',    name: 'Giáp Hợp Kim',  desc: '+4% Máu tối đa / cấp', maxLv: 5, baseCost: 60, stepCost: 65 },
    firepower:{ id: 'firepower',name: 'Nòng Xung Lực', desc: '+4% Sát thương / cấp', maxLv: 5, baseCost: 70, stepCost: 75 },
    reload:   { id: 'reload',   name: 'Nạp Đạn Nhanh', desc: '-3% Hồi chiêu / cấp',  maxLv: 5, baseCost: 70, stepCost: 75 }
  };

  // Persistent SaveManager (localStorage)
  const SAVE_KEY = 'cyber_tank_arena_save_v2';
  const DEFAULT_SAVE = {
    coins: 25, // Modest starter coins — earn more by winning matches & Boss Survival!
    wins: 0,
    streak: 0,
    bestStreak: 0,
    bestWave: 0,
    bestEndlessWave: 0,
    cratesCollected: 0,
    unlockedTanks: ['vanguard', 'striker', 'titan'],
    ownedSkins: ['default'],
    equippedSkin: 'default',
    achievements: [],
    upgrades: { armor: 0, firepower: 0, reload: 0 },
    prefs: {
      tankP1: 'vanguard',
      tankP2: 'titan',
      mapId: 'random',
      autoRandomMap: true,
      aiDiff: 'normal',
      matchFormat: 3,
      aimMode: 'smart',
      autoFire: false,
      sfxEnabled: true,
      bgmEnabled: false
    }
  };

  const SaveManager = {
    data: JSON.parse(JSON.stringify(DEFAULT_SAVE)),
    load() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          this.data = Object.assign(JSON.parse(JSON.stringify(DEFAULT_SAVE)), parsed);
          this.data.upgrades = Object.assign({ armor: 0, firepower: 0, reload: 0 }, parsed.upgrades || {});
          this.data.prefs = Object.assign(JSON.parse(JSON.stringify(DEFAULT_SAVE.prefs)), parsed.prefs || {});
          if (!Array.isArray(this.data.unlockedTanks)) this.data.unlockedTanks = ['vanguard', 'striker', 'titan'];
          if (!Array.isArray(this.data.ownedSkins)) this.data.ownedSkins = ['default'];
          if (!this.data.ownedSkins.includes('default')) this.data.ownedSkins.unshift('default');
          if (!this.data.equippedSkin) this.data.equippedSkin = 'default';
          if (!Array.isArray(this.data.achievements)) this.data.achievements = [];
        }
      } catch (_) {}
      return this.data;
    },
    hasSkin(id) {
      return id === 'default' || (Array.isArray(this.data.ownedSkins) && this.data.ownedSkins.includes(id));
    },
    getEquippedSkin() {
      const id = this.data.equippedSkin || 'default';
      return TANK_SKINS.find(s => s.id === id) || TANK_SKINS[0];
    },
    buySkin(id) {
      const sk = TANK_SKINS.find(s => s.id === id);
      if (!sk) return false;
      if (this.hasSkin(id)) { this.equipSkin(id); return true; }
      if (this.data.coins < sk.cost) return false;
      this.data.coins -= sk.cost;
      this.data.ownedSkins.push(id);
      this.data.equippedSkin = id;
      this.save();
      return true;
    },
    equipSkin(id) {
      if (!this.hasSkin(id)) return false;
      this.data.equippedSkin = id;
      this.save();
      return true;
    },
    unlockAchievement(id) {
      if (!Array.isArray(this.data.achievements)) this.data.achievements = [];
      if (this.data.achievements.includes(id)) return null;
      const ach = ACHIEVEMENTS.find(a => a.id === id);
      if (!ach) return null;
      this.data.achievements.push(id);
      this.data.coins += ach.reward;
      this.save();
      return ach;
    },
    setPref(key, val) {
      if (!this.data.prefs) this.data.prefs = Object.assign({}, DEFAULT_SAVE.prefs);
      this.data.prefs[key] = val;
      this.save();
    },
    save() {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (_) {}
    },
    addCoins(n) {
      this.data.coins = Math.max(0, Math.round(this.data.coins + n));
      this.save();
    },
    isUnlocked(tankId) {
      return this.data.unlockedTanks.includes(tankId) || (TANK_CLASSES[tankId] && TANK_CLASSES[tankId].cost === 0);
    },
    unlockTank(tankId) {
      const cls = TANK_CLASSES[tankId];
      if (!cls || this.isUnlocked(tankId)) return true;
      if (this.data.coins < cls.cost) return false;
      this.data.coins -= cls.cost;
      this.data.unlockedTanks.push(tankId);
      this.save();
      return true;
    },
    getUpgradeCost(id) {
      const u = UPGRADES[id];
      const lv = this.data.upgrades[id] || 0;
      return u.baseCost + lv * u.stepCost;
    },
    buyUpgrade(id) {
      const u = UPGRADES[id];
      const lv = this.data.upgrades[id] || 0;
      if (!u || lv >= u.maxLv) return false;
      const cost = this.getUpgradeCost(id);
      if (this.data.coins < cost) return false;
      this.data.coins -= cost;
      this.data.upgrades[id] = lv + 1;
      this.save();
      return true;
    }
  };
  SaveManager.load();

  global.GameData = {
    WORLD_W, WORLD_H, CELL, GRID_COLS, GRID_ROWS,
    ASSET_BASE, HD_ASSET_BASE, SPRITE_LIST, HD_SPRITE_LIST, AIRDROP_SKILLS, TANK_CLASSES,
    TANK_SKINS, BOSS_TEMPLATE, SURVIVAL_WAVES, AI_PRESETS, MAPS, UPGRADES,
    ACHIEVEMENTS, EMOTES, SaveManager
  };
})(window);
