(function () {
  'use strict';

  const {
    WORLD_W, WORLD_H, CELL, GRID_COLS, GRID_ROWS,
    ASSET_BASE, HD_ASSET_BASE, SPRITE_LIST, HD_SPRITE_LIST, AIRDROP_SKILLS, TANK_CLASSES,
    TANK_SKINS, BOSS_TEMPLATE, SURVIVAL_WAVES, AI_PRESETS, MAPS, UPGRADES,
    ACHIEVEMENTS, EMOTES, SaveManager
  } = window.GameData;
  const SoundFX = window.SoundFX;
  const Net = window.TankNetBridge;

  // ================= SPRITE LOADER =================
  const sprites = {};
  function loadSprites(onUpdate) {
    for (const name of SPRITE_LIST) {
      const img = new Image();
      img.onload = () => { sprites[name] = img; if (onUpdate) onUpdate(); };
      img.src = `${ASSET_BASE}${name}.png`;
    }
    for (const file of HD_SPRITE_LIST) {
      const key = file.replace(/\.(png|jpg|jpeg)$/i, '');
      const img = new Image();
      img.onload = () => { sprites[key] = img; if (onUpdate) onUpdate(); };
      img.src = `${HD_ASSET_BASE}${file}`;
    }
  }

  // ================= DOM REFS =================
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = WORLD_W; bgCanvas.height = WORLD_H;
  const bgCtx = bgCanvas.getContext('2d');

  const hudEl = document.getElementById('hud');
  const menuOverlay = document.getElementById('menu-overlay');
  const pauseOverlay = document.getElementById('pause-overlay');
  const overOverlay = document.getElementById('gameover-overlay');
  const airdropToast = document.getElementById('airdrop-toast');
  const combatBanner = document.getElementById('combat-banner');
  const bossBarWrap = document.getElementById('boss-bar-wrap');
  const bossNameEl = document.getElementById('boss-name');
  const bossHpText = document.getElementById('boss-hp-text');
  const bossHpFill = document.getElementById('boss-hp-fill');
  const countdownEl = document.getElementById('countdown');
  const countdownSub = document.getElementById('countdown-sub');
  const countdownMain = document.getElementById('countdown-main');
  const mobaControls = document.getElementById('moba-controls');

  const overBadge = document.getElementById('over-badge');
  const winnerTitle = document.getElementById('winner-title');
  const winnerSub = document.getElementById('winner-sub');
  const rewardBanner = document.getElementById('reward-banner');
  const statDmgEl = document.getElementById('stat-dmg');
  const statHitsEl = document.getElementById('stat-hits');
  const statCratesEl = document.getElementById('stat-crates');

  const p1NameEl = document.getElementById('p1-name');
  const p2NameEl = document.getElementById('p2-name');
  const p1ClassTag = document.getElementById('p1-class-tag');
  const p2ClassTag = document.getElementById('p2-class-tag');
  const p2HudCard = document.getElementById('p2-hud-card');
  const hp1Bar = document.getElementById('hp1-bar');
  const hp2Bar = document.getElementById('hp2-bar');
  const hp1Trail = document.getElementById('hp1-trail');
  const hp2Trail = document.getElementById('hp2-trail');
  const hp1Text = document.getElementById('hp1-text');
  const hp2Text = document.getElementById('hp2-text');
  const p1BuffEl = document.getElementById('p1-buff');
  const p2BuffEl = document.getElementById('p2-buff');
  const scoreP1El = document.getElementById('score-p1');
  const scoreP2El = document.getElementById('score-p2');
  const scoreModeEl = document.getElementById('score-mode');
  const pipsP1El = document.getElementById('pips-p1');
  const pipsP2El = document.getElementById('pips-p2');

  const lobbyCoinsEl = document.getElementById('lobby-coins');
  const hangarCoinsEl = document.getElementById('hangar-coins');
  const skinsCoinsEl = document.getElementById('skins-coins');
  const navSubSkinEl = document.getElementById('nav-sub-skin');
  const skinShopGrid = document.getElementById('skin-shop-grid');
  const lobbyStreakEl = document.getElementById('lobby-streak');
  const lobbyBtBadge = document.getElementById('lobby-bt-badge');
  const tabAiSub = document.getElementById('tab-ai-sub');
  const tabSurvSub = document.getElementById('tab-surv-sub');
  const tabEndlessSub = document.getElementById('tab-endless-sub');
  const tabPvpSub = document.getElementById('tab-pvp-sub');
  const btnAutoRandMap = document.getElementById('btn-auto-rand-map');
  const autoRandMapVal = document.getElementById('auto-rand-map-val');
  const navSubTankEl = document.getElementById('nav-sub-tank');
  const navSubMapEl = document.getElementById('nav-sub-map');
  const navSubModeEl = document.getElementById('nav-sub-mode');
  const lobbyTankRole = document.getElementById('lobby-tank-role');
  const lobbyTankName = document.getElementById('lobby-tank-name');
  const lobbyTankSp = document.getElementById('lobby-tank-sp');
  const lobbyBarHp = document.getElementById('lobby-bar-hp');
  const lobbyBarSpd = document.getElementById('lobby-bar-spd');
  const lobbyBarAtk = document.getElementById('lobby-bar-atk');

  const btnAimMode = document.getElementById('btn-aim-mode');
  const btnAutoFire = document.getElementById('btn-auto-fire');
  const btnHudToggle = document.getElementById('btn-hud-toggle');
  const btnSound = document.getElementById('btn-sound');
  const btnBgm = document.getElementById('btn-bgm');
  const menuAimToggle = document.getElementById('menu-aim-toggle');
  const menuAutofireToggle = document.getElementById('menu-autofire-toggle');
  const menuSoundToggle = document.getElementById('menu-sound-toggle');
  const menuBgmToggle = document.getElementById('menu-bgm-toggle');
  const menuAimVal = document.getElementById('menu-aim-val');
  const menuAutofireVal = document.getElementById('menu-autofire-val');
  const menuSoundVal = document.getElementById('menu-sound-val');
  const menuBgmVal = document.getElementById('menu-bgm-val');

  const btRoleHostBtn = document.getElementById('bt-role-host');
  const btRoleClientBtn = document.getElementById('bt-role-client');
  const btStatusEl = document.getElementById('bt-status');
  const hangarTabP1 = document.getElementById('hangar-tab-p1');
  const hangarTabP2 = document.getElementById('hangar-tab-p2');
  const cardRicochet = document.getElementById('card-ricochet');
  const btnUnlockRicochet = document.getElementById('btn-unlock-ricochet');

  const hudChips = {
    p1: { special: document.getElementById('p1-cd-sp'), dash: document.getElementById('p1-cd-dash'), shield: document.getElementById('p1-cd-shield') },
    p2: { special: document.getElementById('p2-cd-sp'), dash: document.getElementById('p2-cd-dash'), shield: document.getElementById('p2-cd-shield') }
  };

  // ================= STATE (Initialized from saved preferences) =================
  const savedPrefs = SaveManager.data.prefs || {};
  let mode = 'ai';          // 'ai' | 'survival' | 'pvp'
  let aiDiff = AI_PRESETS[savedPrefs.aiDiff] ? savedPrefs.aiDiff : 'normal';
  let matchFormat = savedPrefs.matchFormat === 1 ? 1 : 3;
  let selectedMapId = (savedPrefs.mapId === 'random' || MAPS[savedPrefs.mapId]) ? savedPrefs.mapId : 'random';
  let autoRandomMap = savedPrefs.autoRandomMap !== false;
  const MAP_IDS = Object.keys(MAPS);
  let activeMapId = MAPS[selectedMapId] ? selectedMapId : MAP_IDS[Math.floor(Math.random() * MAP_IDS.length)];

  function isWaveMode() { return mode === 'survival' || mode === 'endless'; }

  function rollActiveMap() {
    if (isNetClient()) return MAPS[activeMapId] || MAPS.grassland;
    const shouldRandom = selectedMapId === 'random' || (autoRandomMap && (mode === 'ai' || mode === '2v2' || isWaveMode()));
    if (shouldRandom) {
      const pool = MAP_IDS.filter(id => id !== activeMapId);
      activeMapId = pool[Math.floor(Math.random() * pool.length)] || MAP_IDS[0];
    } else {
      activeMapId = MAPS[selectedMapId] ? selectedMapId : MAP_IDS[0];
    }
    return MAPS[activeMapId];
  }

  function getWaveDef(waveIdx) {
    if (mode === 'survival') return SURVIVAL_WAVES[waveIdx - 1] || SURVIVAL_WAVES[SURVIVAL_WAVES.length - 1];
    // Endless mode: progressive infinite waves, Boss every 3rd wave!
    const hpScale = 0.62 + (waveIdx - 1) * 0.11;
    const dmgScale = 0.56 + (waveIdx - 1) * 0.06;
    const clsPool = ['striker', 'vanguard', 'titan', 'ricochet'];
    if (waveIdx % 3 === 0) {
      const bossNames = ['IRON DREADNOUGHT', 'CRIMSON OVERLORD', 'OMEGA TITAN', 'CYBER LEVIATHAN', 'APOCALYPSE PRIME'];
      const bName = bossNames[Math.floor((waveIdx / 3 - 1)) % bossNames.length] + (waveIdx > 15 ? ` MK-${Math.floor(waveIdx / 3)}` : '');
      const escortCount = waveIdx >= 9 ? 2 : (waveIdx >= 6 ? 1 : 0);
      const enemies = [];
      for (let i = 0; i < escortCount; i++) {
        enemies.push({ cls: clsPool[(waveIdx + i) % clsPool.length], hpMult: Math.min(1.1, 0.52 + waveIdx * 0.04), dmgMult: Math.min(0.95, 0.48 + waveIdx * 0.03) });
      }
      return {
        wave: waveIdx,
        title: `☠️ VÔ TẬN ĐỢT ${waveIdx} · BOSS ${bName}`,
        boss: { hp: Math.round(230 + waveIdx * 42), dmgMult: Math.min(1.45, 0.74 + waveIdx * 0.038), name: bName },
        enemies
      };
    }
    const count = Math.min(4, 1 + Math.floor((waveIdx + 1) / 2));
    const enemies = [];
    for (let i = 0; i < count; i++) {
      enemies.push({ cls: clsPool[(waveIdx + i * 2) % clsPool.length], hpMult: Math.min(1.65, hpScale), dmgMult: Math.min(1.25, dmgScale) });
    }
    return { wave: waveIdx, title: `♾️ VÔ TẬN · ĐỢT ${waveIdx} (${count} ĐỊCH)`, enemies };
  }
  let selectedTankP1 = (TANK_CLASSES[savedPrefs.tankP1] && SaveManager.isUnlocked(savedPrefs.tankP1)) ? savedPrefs.tankP1 : 'vanguard';
  let selectedTankP2 = (TANK_CLASSES[savedPrefs.tankP2] && SaveManager.isUnlocked(savedPrefs.tankP2)) ? savedPrefs.tankP2 : 'titan';
  let hangarEditingPlayer = 1;
  let aimMode = ['smart', 'auto', 'manual'].includes(savedPrefs.aimMode) ? savedPrefs.aimMode : 'smart';
  let autoFireEnabled = !!savedPrefs.autoFire;
  let hudControlsVisible = true;
  if (typeof savedPrefs.sfxEnabled === 'boolean') SoundFX.sfxEnabled = savedPrefs.sfxEnabled;
  if (savedPrefs.bgmEnabled) SoundFX.setBGM(true);

  let phase = 'menu'; // 'menu' | 'countdown' | 'playing' | 'paused' | 'round_pause' | 'over'
  let countdownTimer = 0;
  let countdownHideId = null;
  let toastHideId = null;
  let bannerHideId = null;
  let roundPauseTimer = 0;
  let gameOverLockout = 0;
  let hitstopTimer = 0;
  let shakeMag = 0;
  let elapsedTime = 0;
  let lastTime = 0;

  let roundNum = 1;
  let survivalWave = 1;
  let survivalKills = 0;
  let scores = { p1: 0, p2: 0 };
  let stats = { dmg1: 0, dmg2: 0, hits1: 0, hits2: 0, crates: 0 };

  // Input state (+ Brawl-Stars Drag-to-Aim touch state)
  const keys = new Set();
  const touchInput = { active: false, dx: 0, dy: 0, fire: false, special: false, dash: false, shield: false };
  const touchAim = { active: false, skill: null, angle: 0, releaseFire: false, releaseSpecial: false, releaseAngle: 0 };
  const mouse = { x: WORLD_W / 2, y: WORLD_H / 2, inside: false, leftDown: false, rightDown: false, lastMoveAt: -99 };

  // Entities
  let walls = [];
  let barricades = [];
  let explosiveBarrels = [];
  let boostPads = [];
  let stealthZones = [];
  let iceZones = [];
  let portals = [];
  let pickups = [];
  let bullets = [];
  let particles = [];
  let explosions = [];
  let muzzleFlashes = [];
  let treadMarks = [];
  let shockwaves = [];
  let floatingTexts = [];
  let supplyPlanes = [];
  let supplyCrates = [];
  let tanks = [];
  let airdropTimer = 8.5;
  let pickupTimer = 8.0;

  // 2D BFS Navigation Grid
  let navGrid = new Uint8Array(GRID_COLS * GRID_ROWS);
  let navDirty = true;

  function isNetClient() { return mode === 'pvp' && Net.connected && Net.role === 'client'; }
  function isNetHost()   { return mode === 'pvp' && Net.connected && Net.role === 'host'; }

  function clearCountdownTimeout() { if (countdownHideId !== null) { clearTimeout(countdownHideId); countdownHideId = null; } }

  function showAirdropToast(msg) {
    if (toastHideId !== null) clearTimeout(toastHideId);
    airdropToast.textContent = msg;
    airdropToast.classList.remove('hidden');
    toastHideId = setTimeout(() => { airdropToast.classList.add('hidden'); toastHideId = null; }, 3200);
  }

  function showCombatBanner(msg, borderColor = '#38bdf8') {
    if (bannerHideId !== null) clearTimeout(bannerHideId);
    combatBanner.textContent = msg;
    combatBanner.style.borderColor = borderColor;
    combatBanner.classList.remove('hidden');
    bannerHideId = setTimeout(() => { combatBanner.classList.add('hidden'); bannerHideId = null; }, 2200);
  }

  function tryUnlockAchievement(id) {
    const ach = SaveManager.unlockAchievement(id);
    if (!ach) return;
    SoundFX.upgrade();
    showCombatBanner(`🏆 THÀNH TỰU: ${ach.icon} ${ach.name} (+${ach.reward} Xu!)`, '#f59e0b');
    syncWalletAndUpgradesUI();
  }

  let emoteCycleIdx = 0;
  function triggerTankEmote(tank, emoji) {
    if (!tank || tank.hp <= 0) return;
    tank.emote = emoji;
    tank.emoteTimer = 2.0;
    SoundFX.playTone(620, 840, 0.08, 'sine', 0.06);
    if (isNetHost() || isNetClient()) {
      Net.sendPacket({ t: 'evt', kind: 'emote', id: tank.id, emoji });
    }
  }

  // ================= 2D GRID BFS PATHFINDING =================
  function rebuildNavGrid() {
    navGrid.fill(0);
    const pad = 34;
    const solidRects = walls.concat(barricades);
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const cx = c * CELL + CELL / 2;
        const cy = r * CELL + CELL / 2;
        if (cx < 44 || cx > WORLD_W - 44 || cy < 44 || cy > WORLD_H - 44) {
          navGrid[r * GRID_COLS + c] = 1; continue;
        }
        let blocked = false;
        for (const rect of solidRects) {
          if (cx > rect.x - pad && cx < rect.x + rect.w + pad && cy > rect.y - pad && cy < rect.y + rect.h + pad) {
            blocked = true; break;
          }
        }
        if (!blocked) {
          for (const eb of explosiveBarrels) {
            if (Math.hypot(cx - eb.x, cy - eb.y) < eb.r + 32) { blocked = true; break; }
          }
        }
        navGrid[r * GRID_COLS + c] = blocked ? 1 : 0;
      }
    }
    navDirty = false;
  }

  function findNearestWalkableCell(col, row) {
    col = Math.max(0, Math.min(GRID_COLS - 1, col));
    row = Math.max(0, Math.min(GRID_ROWS - 1, row));
    if (navGrid[row * GRID_COLS + col] === 0) return { c: col, r: row };
    for (let rad = 1; rad <= 7; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const nc = col + dc, nr = row + dr;
          if (nc >= 0 && nc < GRID_COLS && nr >= 0 && nr < GRID_ROWS && navGrid[nr * GRID_COLS + nc] === 0) {
            return { c: nc, r: nr };
          }
        }
      }
    }
    return { c: Math.floor(GRID_COLS / 2), r: Math.floor(GRID_ROWS / 2) };
  }

  function computeBFSPath(sx, sy, gx, gy) {
    if (navDirty) rebuildNavGrid();
    const start = findNearestWalkableCell(Math.floor(sx / CELL), Math.floor(sy / CELL));
    const goal = findNearestWalkableCell(Math.floor(gx / CELL), Math.floor(gy / CELL));
    const sIdx = start.r * GRID_COLS + start.c;
    const gIdx = goal.r * GRID_COLS + goal.c;
    if (sIdx === gIdx) return [{ x: gx, y: gy }];

    const total = GRID_COLS * GRID_ROWS;
    const parent = new Int32Array(total).fill(-1);
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let qHead = 0, qTail = 0;
    visited[sIdx] = 1; queue[qTail++] = sIdx;

    const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
    let found = false;
    while (qHead < qTail) {
      const cur = queue[qHead++];
      if (cur === gIdx) { found = true; break; }
      const cr = Math.floor(cur / GRID_COLS), cc = cur % GRID_COLS;
      for (const [dc, dr] of dirs) {
        const nc = cc + dc, nr = cr + dr;
        if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) continue;
        const nIdx = nr * GRID_COLS + nc;
        if (visited[nIdx] || navGrid[nIdx] === 1) continue;
        if (dc !== 0 && dr !== 0 && (navGrid[cr * GRID_COLS + nc] === 1 || navGrid[nr * GRID_COLS + cc] === 1)) continue;
        visited[nIdx] = 1; parent[nIdx] = cur; queue[qTail++] = nIdx;
      }
    }
    if (!found) return [{ x: gx, y: gy }];
    const raw = [];
    let cur = gIdx;
    while (cur !== -1 && cur !== sIdx) {
      raw.push({ x: (cur % GRID_COLS) * CELL + CELL / 2, y: Math.floor(cur / GRID_COLS) * CELL + CELL / 2 });
      cur = parent[cur];
    }
    raw.reverse();
    return raw;
  }

  function computeWallRepulsion(x, y, r) {
    let rx = 0, ry = 0;
    const margin = r + 24;
    if (x < margin) rx += (margin - x) / margin;
    if (x > WORLD_W - margin) rx -= (x - (WORLD_W - margin)) / margin;
    if (y < margin) ry += (margin - y) / margin;
    if (y > WORLD_H - margin) ry -= (y - (WORLD_H - margin)) / margin;

    const allObs = walls.concat(barricades);
    for (const rect of allObs) {
      const nx = Math.max(rect.x, Math.min(x, rect.x + rect.w));
      const ny = Math.max(rect.y, Math.min(y, rect.y + rect.h));
      const dx = x - nx, dy = y - ny;
      const d = Math.hypot(dx, dy);
      const safe = r + 22;
      if (d < safe && d > 0.001) {
        const s = (safe - d) / safe;
        rx += (dx / d) * s * 1.4;
        ry += (dy / d) * s * 1.4;
      }
    }
    return { rx, ry };
  }

  // ================= ARENA BACKGROUND (HD Seamless Web Textures) =================
  function tileBackgroundImage(targetCtx, img, tileSize, overlayRgba) {
    if (img) {
      for (let y = 0; y < WORLD_H; y += tileSize) {
        for (let x = 0; x < WORLD_W; x += tileSize) {
          targetCtx.drawImage(img, x, y, tileSize, tileSize);
        }
      }
    }
    if (overlayRgba) {
      targetCtx.fillStyle = overlayRgba;
      targetCtx.fillRect(0, 0, WORLD_W, WORLD_H);
    }
  }

  function buildArenaBackground(mapDef) {
    bgCtx.clearRect(0, 0, WORLD_W, WORLD_H);
    if (mapDef.biome === 'grass' || mapDef.biome === 'sand') {
      bgCtx.fillStyle = mapDef.biome === 'grass' ? '#365e2d' : '#b89f74';
      bgCtx.fillRect(0, 0, WORLD_W, WORLD_H);
      tileBackgroundImage(bgCtx, sprites[mapDef.biome === 'grass' ? 'ground_grass' : 'ground_sand'], 220, mapDef.biome === 'grass' ? 'rgba(6, 18, 10, 0.28)' : 'rgba(24, 16, 6, 0.16)');

      // Tactical dirt/asphalt cross-road lanes
      bgCtx.save();
      bgCtx.fillStyle = mapDef.biome === 'grass' ? 'rgba(30, 41, 59, 0.38)' : 'rgba(120, 82, 36, 0.30)';
      bgCtx.fillRect(0, WORLD_H / 2 - 46, WORLD_W, 92);
      bgCtx.fillRect(WORLD_W / 2 - 46, 0, 92, WORLD_H);
      bgCtx.strokeStyle = 'rgba(255,255,255,0.22)'; bgCtx.lineWidth = 2; bgCtx.setLineDash([16, 12]);
      bgCtx.beginPath();
      bgCtx.moveTo(0, WORLD_H / 2); bgCtx.lineTo(WORLD_W, WORLD_H / 2);
      bgCtx.moveTo(WORLD_W / 2, 0); bgCtx.lineTo(WORLD_W / 2, WORLD_H);
      bgCtx.stroke();
      bgCtx.setLineDash([]); bgCtx.restore();

      const vig = bgCtx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, 260, WORLD_W / 2, WORLD_H / 2, 980);
      vig.addColorStop(0, 'rgba(0,0,0,0.02)');
      vig.addColorStop(1, 'rgba(4,10,18,0.42)');
      bgCtx.fillStyle = vig; bgCtx.fillRect(0, 0, WORLD_W, WORLD_H);

      bgCtx.save(); bgCtx.strokeStyle = 'rgba(255,255,255,0.28)'; bgCtx.lineWidth = 3; bgCtx.setLineDash([14, 10]);
      bgCtx.beginPath(); bgCtx.arc(WORLD_W / 2, WORLD_H / 2, 155, 0, Math.PI * 2); bgCtx.stroke();
      bgCtx.setLineDash([]); bgCtx.restore();
    } else if (mapDef.biome === 'arctic') {
      bgCtx.fillStyle = '#cbd5e1';
      bgCtx.fillRect(0, 0, WORLD_W, WORLD_H);
      tileBackgroundImage(bgCtx, sprites.ground_arctic, 256, 'rgba(219, 234, 254, 0.42)');

      // Frozen runway cross lanes
      bgCtx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      bgCtx.fillRect(0, WORLD_H / 2 - 46, WORLD_W, 92);
      bgCtx.fillRect(WORLD_W / 2 - 46, 0, 92, WORLD_H);

      const vig = bgCtx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, 260, WORLD_W / 2, WORLD_H / 2, 980);
      vig.addColorStop(0, 'rgba(255,255,255,0.0)');
      vig.addColorStop(1, 'rgba(15, 23, 42, 0.34)');
      bgCtx.fillStyle = vig; bgCtx.fillRect(0, 0, WORLD_W, WORLD_H);

      bgCtx.save(); bgCtx.strokeStyle = 'rgba(14, 116, 144, 0.42)'; bgCtx.lineWidth = 3; bgCtx.setLineDash([14, 10]);
      bgCtx.beginPath(); bgCtx.arc(WORLD_W / 2, WORLD_H / 2, 165, 0, Math.PI * 2); bgCtx.stroke();
      bgCtx.setLineDash([]); bgCtx.restore();
    } else if (mapDef.biome === 'volcano') {
      bgCtx.fillStyle = '#1c1214';
      bgCtx.fillRect(0, 0, WORLD_W, WORLD_H);
      tileBackgroundImage(bgCtx, sprites.ground_volcano, 256, 'rgba(18, 9, 10, 0.62)');

      // Real HD Magma Fissure Bands using ground_lava texture clipped inside fissures!
      bgCtx.save();
      if (sprites.ground_lava) {
        const pat = bgCtx.createPattern(sprites.ground_lava, 'repeat');
        bgCtx.strokeStyle = pat;
        bgCtx.lineWidth = 22;
        bgCtx.lineCap = 'round'; bgCtx.lineJoin = 'round';
        bgCtx.beginPath();
        bgCtx.moveTo(0, 120); bgCtx.lineTo(380, 280); bgCtx.lineTo(740, 200); bgCtx.lineTo(1220, 620); bgCtx.lineTo(1600, 780);
        bgCtx.moveTo(0, 760); bgCtx.lineTo(440, 620); bgCtx.lineTo(900, 700); bgCtx.lineTo(1320, 260); bgCtx.lineTo(1600, 140);
        bgCtx.stroke();
      }
      bgCtx.strokeStyle = 'rgba(251, 146, 60, 0.45)'; bgCtx.lineWidth = 30;
      bgCtx.beginPath();
      bgCtx.moveTo(0, 120); bgCtx.lineTo(380, 280); bgCtx.lineTo(740, 200); bgCtx.lineTo(1220, 620); bgCtx.lineTo(1600, 780);
      bgCtx.moveTo(0, 760); bgCtx.lineTo(440, 620); bgCtx.lineTo(900, 700); bgCtx.lineTo(1320, 260); bgCtx.lineTo(1600, 140);
      bgCtx.stroke();

      bgCtx.strokeStyle = 'rgba(249, 115, 22, 0.38)'; bgCtx.lineWidth = 3; bgCtx.setLineDash([14, 8]);
      bgCtx.beginPath(); bgCtx.arc(WORLD_W / 2, WORLD_H / 2, 160, 0, Math.PI * 2); bgCtx.stroke();
      bgCtx.setLineDash([]); bgCtx.restore();
    } else {
      // Cyber Arena with Tatermand HD Hexagonal Sci-Fi Floor!
      bgCtx.fillStyle = '#091a24'; bgCtx.fillRect(0, 0, WORLD_W, WORLD_H);
      tileBackgroundImage(bgCtx, sprites.ground_cyber, 320, 'rgba(4, 12, 22, 0.24)');
      if (sprites.oilSpill_large) {
        bgCtx.save(); bgCtx.globalAlpha = 0.2;
        bgCtx.drawImage(sprites.oilSpill_large, 380, 320, 90, 90);
        bgCtx.drawImage(sprites.oilSpill_large, 1130, 500, 90, 90);
        bgCtx.restore();
      }
      bgCtx.save();
      bgCtx.strokeStyle = 'rgba(34, 211, 238, 0.36)'; bgCtx.lineWidth = 3; bgCtx.setLineDash([16, 10]);
      bgCtx.beginPath(); bgCtx.arc(WORLD_W / 2, WORLD_H / 2, 165, 0, Math.PI * 2); bgCtx.stroke();
      bgCtx.setLineDash([]); bgCtx.fillStyle = 'rgba(34, 211, 238, 0.05)'; bgCtx.fill();
      bgCtx.font = 'bold 14px sans-serif'; bgCtx.fillStyle = 'rgba(103, 232, 249, 0.45)'; bgCtx.textAlign = 'center';
      bgCtx.fillText('CYBER HEX ARENA', WORLD_W / 2, WORLD_H / 2 + 5);
      bgCtx.restore();
    }
    const sp = mapDef.spawns;
    bgCtx.save();
    bgCtx.strokeStyle = 'rgba(56, 189, 248, 0.55)'; bgCtx.fillStyle = 'rgba(56, 189, 248, 0.12)'; bgCtx.lineWidth = 2.5;
    bgCtx.beginPath(); bgCtx.arc(sp[0].x, sp[0].y, 44, 0, Math.PI * 2); bgCtx.fill(); bgCtx.stroke();
    bgCtx.strokeStyle = 'rgba(249, 115, 22, 0.55)'; bgCtx.fillStyle = 'rgba(249, 115, 22, 0.12)';
    bgCtx.beginPath(); bgCtx.arc(sp[1].x, sp[1].y, 44, 0, Math.PI * 2); bgCtx.fill(); bgCtx.stroke();
    bgCtx.restore();
  }

  function buildArena() {
    const mapDef = MAPS[activeMapId] || MAPS.grassland;
    walls = mapDef.walls.map(w => ({ ...w }));
    barricades = mapDef.barricades.map(b => ({ ...b, maxHp: b.hp }));
    explosiveBarrels = mapDef.explosiveBarrels.map(eb => ({ ...eb, hp: 20 }));
    boostPads = mapDef.boostPads.map(bp => ({ ...bp }));
    stealthZones = mapDef.stealthZones.map(sz => ({ ...sz }));
    iceZones = (mapDef.iceZones || []).map(iz => ({ ...iz }));
    portals = (mapDef.portals || []).map(pt => ({ ...pt }));

    pickups = []; bullets = []; particles = []; explosions = [];
    muzzleFlashes = []; treadMarks = []; shockwaves = []; floatingTexts = [];
    supplyPlanes = []; supplyCrates = [];
    pickupTimer = 8.0;
    airdropTimer = 8.5;
    navDirty = true;
    buildArenaBackground(mapDef);
    rebuildNavGrid();
  }

  function createBrain(x, y) {
    return {
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      strafeTimer: 1.8 + Math.random() * 1.4,
      lastKnownX: 150, lastKnownY: WORLD_H / 2,
      dodgeCooldown: 0, specialChargeTimer: 0, pendingSpecialAim: Math.PI,
      path: [], repathTimer: 0,
      lastCheckX: x, lastCheckY: y,
      stuckCheckTimer: 0.45, unstuckTimer: 0, unstuckDx: 0, unstuckDy: 0
    };
  }

  function createTank(id, team, x, y, angle, classId, isAI, customOverride = null) {
    const cls = TANK_CLASSES[classId] || TANK_CLASSES.vanguard;
    const skin = team === 1 ? cls.p1 : cls.p2;
    const preset = isAI ? AI_PRESETS[aiDiff] : null;

    // Apply balanced Garage upgrades to P1 only; scale enemy AI smoothly so upgraded matches stay challenging!
    const upg = SaveManager.data.upgrades;
    const upgRatio = ((upg.armor || 0) + (upg.firepower || 0) + (upg.reload || 0)) / 15;
    const applyUpgrades = (team === 1 && !isAI && mode !== 'pvp');
    const scaleEnemy = (team === 2 && isAI && mode !== 'pvp');
    const hpUpg = applyUpgrades ? (1 + upg.armor * 0.04) : (scaleEnemy ? (1 + upgRatio * 0.14) : 1);
    const dmgUpg = applyUpgrades ? (1 + upg.firepower * 0.04) : (scaleEnemy ? (1 + upgRatio * 0.12) : 1);
    const cdUpg = applyUpgrades ? Math.max(0.85, 1 - upg.reload * 0.03) : (scaleEnemy ? (1 - upgRatio * 0.08) : 1);

    const hpMult = customOverride ? (customOverride.hpMult || 1) : (preset ? preset.hpMult : 1);
    const dmgMult = customOverride ? (customOverride.dmgMult || 1) : (preset ? preset.dmgMult : 1);
    const maxHp = Math.round(cls.hp * hpMult * hpUpg);

    const eqSkin = (team === 1 && !isAI) ? SaveManager.getEquippedSkin() : null;
    const useCustomSkin = !!(eqSkin && eqSkin.id !== 'default' && eqSkin.body);

    return {
      id, team, isBoss: false,
      classId: cls.id, className: cls.name, isAI: !!isAI,
      x, y, vx: 0, vy: 0, angle, turretAngle: angle, r: cls.r,
      color: useCustomSkin ? (eqSkin.color || skin.color) : skin.color, darkColor: skin.dark,
      bodySprite: useCustomSkin ? eqSkin.body : skin.body,
      barrelSprite: useCustomSkin ? eqSkin.gun : skin.barrel,
      bulletSprite: useCustomSkin ? (eqSkin.bullet || skin.bullet) : skin.bullet,
      bodyScale: useCustomSkin ? (eqSkin.bodyScale || cls.bodyScale) : cls.bodyScale,
      barrelScale: useCustomSkin ? (eqSkin.barrelScale || cls.barrelScale) : cls.barrelScale,
      hasTracks: useCustomSkin ? (eqSkin.hasTracks !== false) : true,
      singleSprite: useCustomSkin ? !!eqSkin.singleSprite : false,
      turretPivotY: useCustomSkin ? (eqSkin.pivotY || 0.72) : 0.72,
      hp: maxHp, maxHp,
      speed: cls.speed * (preset ? preset.speedMult : 1),
      baseFireCd: cls.fireCd * (preset ? preset.fireCdMult : 1) * cdUpg,
      baseSpecialCd: cls.specialCd * (preset ? Math.max(1, preset.fireCdMult * 0.9) : 1) * cdUpg,
      baseDashCd: cls.dashCd * cdUpg, baseShieldCd: cls.shieldCd * cdUpg,
      dmg: Math.round(cls.dmg * dmgMult * dmgUpg),
      specialDmg: Math.round(cls.specialDmg * dmgMult * dmgUpg),
      specialSplash: cls.specialSplash, specialType: cls.specialType,
      bulletSpeed: cls.bulletSpeed, specialSpeed: cls.specialSpeed,
      bounces: cls.bounces || 0, specialBounces: cls.specialBounces || 0,
      trackDist: 0, recoil: 0, hitFlash: 0, smokeTimer: 0,
      fireCd: 0, specialCd: 0, dashCd: 0, dashTimer: 0, dashDx: 0, dashDy: 0,
      shieldCd: 0, shieldTimer: 0,
      inStealthZone: false, revealTimer: 0, stealth: false,
      boostTimer: 0, telegraphTimer: 0, portalCd: 0,
      emote: '', emoteTimer: 0,
      buff: null, buffTimer: 0,
      brain: isAI ? createBrain(x, y) : null
    };
  }

  function createBossTank(id, x, y, bossCfg) {
    const b = BOSS_TEMPLATE;
    const upg = SaveManager.data.upgrades;
    const upgRatio = ((upg.armor || 0) + (upg.firepower || 0) + (upg.reload || 0)) / 15;
    const bossHp = Math.round(bossCfg.hp * (1 + upgRatio * 0.10));
    const bossDmgScale = (bossCfg.dmgMult || 1) * (1 + upgRatio * 0.08);
    return {
      id, team: 2, isBoss: true, isAI: true,
      classId: 'boss', className: bossCfg.name || b.name,
      x, y, vx: 0, vy: 0, angle: Math.PI, turretAngle: Math.PI, r: b.r,
      color: b.color, darkColor: b.dark,
      bodySprite: b.body, barrelSprite: b.barrel, bulletSprite: b.bullet,
      bodyScale: b.bodyScale, barrelScale: b.barrelScale,
      hp: bossHp, maxHp: bossHp,
      speed: b.speed,
      baseFireCd: b.fireCd, baseSpecialCd: b.specialCd,
      baseDashCd: b.dashCd, baseShieldCd: b.shieldCd,
      dmg: Math.round(b.dmg * bossDmgScale),
      specialDmg: Math.round(b.specialDmg * bossDmgScale),
      specialSplash: b.specialSplash, specialType: b.specialType,
      bulletSpeed: b.bulletSpeed, specialSpeed: b.specialSpeed,
      bounces: 0, specialBounces: 0,
      trackDist: 0, recoil: 0, hitFlash: 0, smokeTimer: 0,
      fireCd: 0.8, specialCd: 2.8, dashCd: 0, dashTimer: 0, dashDx: 0, dashDy: 0,
      shieldCd: 0, shieldTimer: 0,
      inStealthZone: false, revealTimer: 0, stealth: false,
      boostTimer: 0, telegraphTimer: 0,
      buff: null, buffTimer: 0,
      portalCd: 0, emote: '', emoteTimer: 0,
      brain: createBrain(x, y)
    };
  }

  function pickAIClass() {
    const ids = Object.keys(TANK_CLASSES);
    return ids[Math.floor(Math.random() * ids.length)];
  }

  function spawnSurvivalWave(waveIdx) {
    const wDef = getWaveDef(waveIdx);
    const mapDef = rollActiveMap();
    const sp = mapDef.spawns;
    let nextId = 2;

    // Build/refresh arena for each wave (supports auto random map rotation across waves!)
    if (waveIdx === 1 || tanks.length === 0) {
      buildArena();
      tanks = [createTank(1, 1, sp[0].x, sp[0].y, sp[0].a, selectedTankP1, false)];
    } else {
      const p1 = tanks[0];
      const healPct = wDef.boss ? 0.58 : 0.42;
      const heal = Math.round(p1.maxHp * healPct);
      p1.hp = Math.min(p1.maxHp, p1.hp + heal);
      p1.fireCd = 0; p1.specialCd = 0; p1.dashCd = 0; p1.shieldCd = 0;
      p1.x = sp[0].x; p1.y = sp[0].y; p1.vx = 0; p1.vy = 0; p1.angle = sp[0].a; p1.turretAngle = sp[0].a;
      buildArena();
      tanks = [p1];
      spawnFloatingText(p1.x, p1.y - 40, `+${heal} HP · ${mapDef.name.toUpperCase()}`, '#34d399', 1.15);
    }

    let spIdx = 1;
    if (wDef.boss) {
      const bsp = sp[1];
      tanks.push(createBossTank(nextId++, bsp.x, bsp.y, wDef.boss));
      spIdx = 2;
      // Drop a helpful Medkit near center-left on Boss waves
      if (pickups.length < 3) pickups.push({ x: WORLD_W * 0.36, y: WORLD_H * 0.5, r: 16, type: 'heal', bornAt: elapsedTime });
      SoundFX.bossAlert();
    }
    for (const e of wDef.enemies) {
      const pt = sp[spIdx % sp.length];
      spIdx++;
      tanks.push(createTank(nextId++, 2, pt.x, pt.y, pt.a, e.cls, true, e));
    }

    p1NameEl.textContent = 'P1';
    p1ClassTag.textContent = tanks[0].className;
    p2HudCard.style.display = 'none';
    drawTankIconCanvas(document.getElementById('hud-p1-icon'), tanks[0].classId, 1, -Math.PI / 6, SaveManager.getEquippedSkin());

    updateScoreHUD();
    updateHUD();
    showCombatBanner(wDef.title, wDef.boss ? '#ef4444' : '#38bdf8');
  }

  function resetRound() {
    shakeMag = 0;
    hitstopTimer = 0;
    if (isWaveMode()) {
      spawnSurvivalWave(survivalWave);
      return;
    }

    const mapDef = rollActiveMap();
    buildArena();
    const sp = mapDef.spawns;

    if (mode === '2v2') {
      tanks = [
        createTank(1, 1, sp[0].x, sp[0].y, sp[0].a, selectedTankP1, false),
        createTank(3, 1, sp[2] ? sp[2].x : 180, sp[2] ? sp[2].y : 210, 0, pickAIClass(), true, { hpMult: 0.9, dmgMult: 0.8 }),
        createTank(2, 2, sp[1].x, sp[1].y, sp[1].a, pickAIClass(), true),
        createTank(4, 2, sp[3] ? sp[3].x : 1420, sp[3] ? sp[3].y : 690, Math.PI, pickAIClass(), true)
      ];
      tanks[1].isAlly = true;
      p2HudCard.style.display = 'flex';
      bossBarWrap.classList.add('hidden');
      p1NameEl.textContent = 'ĐỘI XANH (2v2)';
      p2NameEl.textContent = 'ĐỘI ĐỎ (2 AI)';
      p1ClassTag.textContent = tanks[0].className;
      p2ClassTag.textContent = '2 CHIẾN XA';
      drawTankIconCanvas(document.getElementById('hud-p1-icon'), tanks[0].classId, 1, -Math.PI / 6, SaveManager.getEquippedSkin());
      drawTankIconCanvas(document.getElementById('hud-p2-icon'), tanks[2].classId, 2);
      hp1Trail.style.width = '100%'; hp2Trail.style.width = '100%';
      p1BuffEl.classList.add('hidden'); p2BuffEl.classList.add('hidden');
      airdropToast.classList.add('hidden');
      updateScoreHUD(); updateHUD();
      return;
    }

    const p2Class = mode === 'ai' ? pickAIClass() : selectedTankP2;

    tanks = [
      createTank(1, 1, sp[0].x, sp[0].y, sp[0].a, selectedTankP1, false),
      createTank(2, 2, sp[1].x, sp[1].y, sp[1].a, p2Class, mode === 'ai')
    ];

    p2HudCard.style.display = 'flex';
    bossBarWrap.classList.add('hidden');
    p1NameEl.textContent = isNetClient() ? 'HOST (P1)' : (isNetHost() ? 'BẠN (HOST)' : 'P1');
    p2NameEl.textContent = mode === 'ai'
      ? AI_PRESETS[aiDiff].label.toUpperCase()
      : (isNetClient() ? 'BẠN (P2·BT)' : (isNetHost() ? 'KHÁCH (BT)' : 'P2'));
    p1ClassTag.textContent = tanks[0].className;
    p2ClassTag.textContent = tanks[1].className;
    drawTankIconCanvas(document.getElementById('hud-p1-icon'), tanks[0].classId, 1, -Math.PI / 6, SaveManager.getEquippedSkin());
    drawTankIconCanvas(document.getElementById('hud-p2-icon'), tanks[1].classId, 2);

    hp1Trail.style.width = '100%'; hp2Trail.style.width = '100%';
    p1BuffEl.classList.add('hidden'); p2BuffEl.classList.add('hidden');
    airdropToast.classList.add('hidden');
    updateScoreHUD();
    updateHUD();
  }

  function startNewMatch() {
    if (isNetClient()) {
      showCombatBanner('⏳ CHỜ CHỦ PHÒNG (HOST) BẮT ĐẦU TRẬN!', '#38bdf8');
      return;
    }
    clearCountdownTimeout();
    roundNum = 1;
    survivalWave = 1;
    survivalKills = 0;
    scores = { p1: 0, p2: 0 };
    stats = { dmg1: 0, dmg2: 0, hits1: 0, hits2: 0, crates: 0 };
    menuOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    overOverlay.classList.add('hidden');
    hudEl.classList.remove('hidden');

    if (isNetHost()) {
      rollActiveMap();
      Net.emitMatchStart({ map: activeMapId, fmt: matchFormat, p1Tank: selectedTankP1, p2Tank: selectedTankP2, round: 1 });
    }
    startRound();
  }

  function startRound() {
    clearCountdownTimeout();
    resetRound();
    phase = 'countdown';
    countdownTimer = 2.4;
    countdownEl.classList.remove('hidden');
    const curMap = MAPS[activeMapId] || MAPS.grassland;
    countdownSub.textContent = isWaveMode()
      ? `${getWaveDef(survivalWave).title} · ${curMap.name.toUpperCase()}`
      : (matchFormat > 1 ? `${curMap.fullName.toUpperCase()} · VÁN ${roundNum}` : curMap.fullName.toUpperCase());
    countdownMain.textContent = '3';
    SoundFX.playTone(440, 440, 0.1, 'sine', 0.08);
  }

  function openMenu(screenName = 'lobby') {
    clearCountdownTimeout();
    shakeMag = 0;
    hitstopTimer = 0;
    phase = 'menu';
    pauseOverlay.classList.add('hidden');
    overOverlay.classList.add('hidden');
    countdownEl.classList.add('hidden');
    airdropToast.classList.add('hidden');
    combatBanner.classList.add('hidden');
    bossBarWrap.classList.add('hidden');
    hudEl.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
    switchMenuScreen(screenName);
    renderMenuPreviews();
  }

  function pauseGame() {
    if (phase !== 'playing' || isNetClient() || isNetHost()) return;
    phase = 'paused';
    resetAllInputs();
    pauseOverlay.classList.remove('hidden');
  }
  function resumeGame() {
    if (phase !== 'paused') return;
    phase = 'playing';
    pauseOverlay.classList.add('hidden');
  }

  // ================= AIR-DROP CARGO PLANE =================
  function findSafeDropSpot() {
    for (let tries = 0; tries < 40; tries++) {
      const x = 360 + Math.random() * (WORLD_W - 720);
      const y = 170 + Math.random() * (WORLD_H - 340);
      if (!walls.some(w => circleRectCollide(x, y, 48, w)) &&
          !barricades.some(b => circleRectCollide(x, y, 44, b)) &&
          !explosiveBarrels.some(eb => Math.hypot(x - eb.x, y - eb.y) < 70) &&
          !supplyCrates.some(sc => Math.hypot(x - sc.x, y - sc.y) < 120)) {
        return { x, y };
      }
    }
    return { x: WORLD_W / 2, y: WORLD_H / 2 };
  }

  function launchAirdropPlane() {
    if (supplyCrates.length >= 2 || supplyPlanes.length >= 1) return;
    const spot = findSafeDropSpot();
    const skill = AIRDROP_SKILLS[Math.floor(Math.random() * AIRDROP_SKILLS.length)];
    const fromLeft = Math.random() < 0.5;
    const startX = fromLeft ? -160 : WORLD_W + 160;
    const startY = Math.max(120, Math.min(WORLD_H - 120, spot.y + (Math.random() - 0.5) * 260));
    const ang = Math.atan2(spot.y - startY, spot.x - startX);
    const speed = 520;

    supplyPlanes.push({
      x: startX, y: startY, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      angle: ang, dropX: spot.x, dropY: spot.y, skill, dropped: false
    });

    const toastText = `✈️ MÁY BAY THẢ HÒM QUÀ: ${skill.icon} ${skill.name}!`;
    showAirdropToast(toastText);
    SoundFX.airdropAlert();
    SoundFX.planePass();
    Net.emitEvent('toast', { msg: toastText });
  }

  function applyAirdropBuff(t, skill) {
    stats.crates++;
    if (t.id === 1) {
      SaveManager.data.cratesCollected++;
      SaveManager.save();
      if (SaveManager.data.cratesCollected >= 5) tryUnlockAchievement('crate_hunter');
    }
    t.buff = skill;
    t.buffTimer = skill.dur;
    spawnBurst(t.x, t.y, skill.color, 24, 210);
    shockwaves.push({ x: t.x, y: t.y, r: 8, maxR: 68, color: skill.color, life: 0.35 });
    spawnFloatingText(t.x, t.y - 40, `${skill.icon} ${skill.name}!`, skill.color, 1.2);
    SoundFX.playTone(520, 980, 0.25, 'triangle', 0.11);
    SoundFX.vibrate(30);
    Net.emitEvent('fx', { kind: 'buff', x: t.x, y: t.y, txt: `${skill.icon} ${skill.name}!`, col: skill.color });

    if (skill.id === 'fortress') {
      t.hp = Math.min(t.maxHp, t.hp + 35);
      t.shieldTimer = Math.max(t.shieldTimer, skill.dur);
      spawnFloatingText(t.x, t.y - 62, '+35 HP', '#34d399', 1.05);
    } else if (skill.id === 'overdrive') {
      t.fireCd = 0; t.specialCd = 0; t.dashCd = 0;
    }
  }

  // ================= GEOMETRY & COLLISIONS =================
  function normalizeAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  function rotateAngleTowards(cur, tar, maxD) {
    const d = normalizeAngle(tar - cur);
    return Math.abs(d) <= maxD ? tar : normalizeAngle(cur + Math.sign(d) * maxD);
  }
  function circleRectCollide(cx, cy, cr, rect) {
    const nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - nx, dy = cy - ny;
    return (dx * dx + dy * dy) < (cr * cr);
  }
  function segmentIntersectsRect(x1, y1, x2, y2, rect, pad = 0) {
    const minX = rect.x - pad, maxX = rect.x + rect.w + pad;
    const minY = rect.y - pad, maxY = rect.y + rect.h + pad;
    const dx = x2 - x1, dy = y2 - y1;
    let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, x1 - minX], [dx, maxX - x1], [-dy, y1 - minY], [dy, maxY - y1]]) {
      if (Math.abs(p) < 1e-8) { if (q < 0) return null; }
      else {
        const r = q / p;
        if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; }
        else       { if (r < t0) return null; if (r < t1) t1 = r; }
      }
    }
    return t0 <= t1 ? t0 : null;
  }
  function hasWallBlocking(x1, y1, x2, y2, pad = 4) {
    for (const w of walls) if (segmentIntersectsRect(x1, y1, x2, y2, w, pad) !== null) return true;
    return false;
  }

  function resolveTankWalls(t) {
    t.x = Math.max(t.r + 8, Math.min(WORLD_W - t.r - 8, t.x));
    t.y = Math.max(t.r + 8, Math.min(WORLD_H - t.r - 8, t.y));
    const allRects = walls.concat(barricades);
    for (const r of allRects) {
      const nx = Math.max(r.x, Math.min(t.x, r.x + r.w));
      const ny = Math.max(r.y, Math.min(t.y, r.y + r.h));
      const dx = t.x - nx, dy = t.y - ny;
      const dSq = dx * dx + dy * dy;
      if (dSq < t.r * t.r) {
        const d = Math.sqrt(dSq) || 0.001;
        t.x += (dx / d) * (t.r - d);
        t.y += (dy / d) * (t.r - d);
      }
    }
    for (const eb of explosiveBarrels) {
      const dx = t.x - eb.x, dy = t.y - eb.y;
      const d = Math.hypot(dx, dy) || 0.001;
      if (d < t.r + eb.r) {
        t.x += (dx / d) * (t.r + eb.r - d);
        t.y += (dy / d) * (t.r + eb.r - d);
      }
    }
  }

  function resolveAllTankCollisions() {
    for (let i = 0; i < tanks.length; i++) {
      for (let j = i + 1; j < tanks.length; j++) {
        const a = tanks[i], b = tanks[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = a.r + b.r;
        if (dist < minDist) {
          const ov = (minDist - dist) / 2;
          const nx = dx / dist, ny = dy / dist;
          a.x -= nx * ov; a.y -= ny * ov;
          b.x += nx * ov; b.y += ny * ov;
          resolveTankWalls(a); resolveTankWalls(b);
        }
      }
    }
  }

  // ================= EFFECTS & DAMAGE =================
  function spawnBurst(x, y, color, count = 12, speed = 180) {
    for (let i = 0; i < count; i++) {
      if (particles.length > 280) break;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.75);
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.24 + Math.random() * 0.32, maxLife: 0.56, size: 2 + Math.random() * 3.5, color });
    }
  }
  function spawnSmoke(x, y) {
    if (particles.length > 280) return;
    particles.push({
      x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 24, vy: -28 - Math.random() * 24,
      life: 0.55, maxLife: 0.55, size: 5 + Math.random() * 5,
      color: Math.random() < 0.22 ? '#f97316' : '#475569'
    });
  }
  function spawnExplosion(x, y, scale = 1, smoke = false) {
    explosions.push({ x, y, scale, smoke, age: 0, dur: 0.34, rot: Math.random() * Math.PI * 2 });
  }
  function spawnFloatingText(x, y, text, color = '#fff', scale = 1) {
    if (floatingTexts.length > 36) floatingTexts.shift();
    floatingTexts.push({ x, y, vy: -52, text, color, scale, life: 0.85, maxLife: 0.85 });
  }

  function applyDamageToTank(t, rawDmg, attackerTeam, isSpecial, hitX, hitY, color, fromBarrel = false) {
    const isFortress = t.buff && t.buff.id === 'fortress';
    const shielded = t.shieldTimer > 0;
    const mult = isFortress ? 0.2 : (shielded ? 0.25 : 1);
    const dmg = Math.max(1, Math.round(rawDmg * mult));
    const wasAlive = t.hp > 0;
    t.hp = Math.max(0, t.hp - dmg);
    t.hitFlash = 0.14;
    t.revealTimer = Math.max(t.revealTimer, 1.0);
    t.stealth = false;

    if (attackerTeam === 1) { stats.dmg1 += dmg; stats.hits1++; }
    else if (attackerTeam === 2) { stats.dmg2 += dmg; stats.hits2++; }

    if (isSpecial && !shielded) hitstopTimer = Math.max(hitstopTimer, 0.032);
    shakeMag = Math.max(shakeMag, isSpecial ? 9 : 4);
    shockwaves.push({ x: hitX, y: hitY, r: 4, maxR: isSpecial ? 52 : 26, color: shielded ? '#818cf8' : color, life: 0.24 });
    spawnBurst(hitX, hitY, shielded ? '#818cf8' : color, isSpecial ? 15 : 10, 190);
    spawnExplosion(hitX, hitY, isSpecial ? 0.85 : 0.45, false);

    const lbl = shielded ? `-${dmg} 🛡️` : `-${dmg}`;
    const txtCol = shielded ? '#c7d2fe' : (isSpecial ? '#fcd34d' : '#fca5a5');
    spawnFloatingText(t.x + (Math.random() - 0.5) * 20, t.y - 32, lbl, txtCol, isSpecial && !shielded ? 1.25 : 1.0);
    SoundFX.explosion(isSpecial);
    Net.emitEvent('fx', { kind: 'hit', x: hitX, y: hitY, txt: lbl, col: txtCol, big: isSpecial ? 1 : 0 });

    if (wasAlive && t.hp <= 0) {
      hitstopTimer = Math.max(hitstopTimer, 0.05);
      if (fromBarrel) {
        showCombatBanner('💥 NỔ THÙNG XĂNG HẠ GỤC!', '#f97316');
        Net.emitEvent('banner', { msg: '💥 NỔ THÙNG XĂNG HẠ GỤC!', col: '#f97316' });
        if (attackerTeam === 1 && t.team === 2) tryUnlockAchievement('barrel_boom');
      } else if (t.isBoss) {
        showCombatBanner('🏆 ĐÃ HẠ GỤC BOSS KHỔNG LỒ!', '#f59e0b');
        tryUnlockAchievement('boss_slayer');
      }
    }
  }

  function triggerAreaSplash(x, y, radius, maxDmg, attackerTeam, color, fromBarrel = false) {
    shockwaves.push({ x, y, r: 10, maxR: radius, color, life: 0.3 });
    spawnExplosion(x, y, radius / 62, false);
    spawnBurst(x, y, color, 18, 230);
    shakeMag = Math.max(shakeMag, 9);
    hitstopTimer = Math.max(hitstopTimer, 0.032);
    SoundFX.explosion(true);
    Net.emitEvent('fx', { kind: 'boom', x, y, rad: radius, col: color });

    for (const t of tanks) {
      if (t.hp <= 0) continue;
      if (!fromBarrel && attackerTeam !== 0 && t.team === attackerTeam) continue;
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < radius + t.r) {
        const falloff = Math.max(0.45, 1 - d / (radius + t.r + 20));
        applyDamageToTank(t, maxDmg * falloff, attackerTeam, true, t.x, t.y, color, fromBarrel);
      }
    }
    for (let k = barricades.length - 1; k >= 0; k--) {
      const bar = barricades[k];
      if (circleRectCollide(x, y, radius * 0.75, bar)) damageBarricade(bar, k, maxDmg * 0.8, bar.x + bar.w / 2, bar.y + bar.h / 2);
    }
    for (let k = explosiveBarrels.length - 1; k >= 0; k--) {
      const eb = explosiveBarrels[k];
      if (Math.hypot(eb.x - x, eb.y - y) < radius + eb.r) detonateBarrel(k, attackerTeam);
    }
  }

  function detonateBarrel(idx, attackerTeam) {
    const eb = explosiveBarrels[idx];
    if (!eb) return;
    explosiveBarrels.splice(idx, 1);
    navDirty = true;
    spawnFloatingText(eb.x, eb.y - 24, '💥 BÙM!', '#fb923c', 1.25);
    triggerAreaSplash(eb.x, eb.y, 130, 34, attackerTeam, '#fb923c', true);
  }

  function damageBarricade(bar, idx, dmg, hitX, hitY) {
    bar.hp -= dmg;
    spawnBurst(hitX, hitY, '#f59e0b', 8, 130);
    if (bar.hp <= 0) {
      spawnExplosion(bar.x + bar.w / 2, bar.y + bar.h / 2, 0.75, true);
      spawnBurst(bar.x + bar.w / 2, bar.y + bar.h / 2, '#f59e0b', 18, 210);
      SoundFX.explosion(false);
      barricades.splice(idx, 1);
      navDirty = true;
    }
  }

  // ================= WEAPONS (100% STRAIGHT-LINE PROJECTILES + RICOCHET & PIERCE) =================
  function spawnSingleProjectile(t, fireAngle, isSpecial, dmgOverride = null, splashOverride = 0, pierce = false, bounces = 0) {
    const speed = pierce ? 1040 : (isSpecial ? t.specialSpeed : t.bulletSpeed);
    const dmg = dmgOverride !== null ? dmgOverride : (isSpecial ? t.specialDmg : t.dmg);
    const r = (isSpecial || splashOverride > 0) ? (t.specialType === 'heavy' ? 11 : 8.5) : (pierce ? 7.5 : 6.5);
    const muzzleDist = t.r + 12;
    const muzzleX = t.x + Math.cos(fireAngle) * muzzleDist;
    const muzzleY = t.y + Math.sin(fireAngle) * muzzleDist;

    muzzleFlashes.push({ x: muzzleX, y: muzzleY, angle: fireAngle, big: isSpecial || splashOverride > 0 || pierce, life: 0.09, maxLife: 0.09 });

    let blockedT = null, blockedType = null, blockedBarIdx = -1;
    for (const w of walls) {
      const hitT = segmentIntersectsRect(t.x, t.y, muzzleX, muzzleY, w, r * 0.45);
      if (hitT !== null && (blockedT === null || hitT < blockedT)) { blockedT = hitT; blockedType = 'wall'; }
    }
    if (!pierce) {
      for (let k = 0; k < barricades.length; k++) {
        const hitT = segmentIntersectsRect(t.x, t.y, muzzleX, muzzleY, barricades[k], r * 0.45);
        if (hitT !== null && (blockedT === null || hitT < blockedT)) { blockedT = hitT; blockedType = 'barricade'; blockedBarIdx = k; }
      }
    }
    if (blockedT !== null) {
      const hx = t.x + (muzzleX - t.x) * blockedT, hy = t.y + (muzzleY - t.y) * blockedT;
      if (blockedType === 'barricade' && blockedBarIdx >= 0) damageBarricade(barricades[blockedBarIdx], blockedBarIdx, dmg, hx, hy);
      else spawnBurst(hx, hy, '#94a3b8', 7, 110);
      return;
    }

    bullets.push({
      ownerTeam: t.team, ownerId: t.id, x: muzzleX, y: muzzleY,
      vx: Math.cos(fireAngle) * speed, vy: Math.sin(fireAngle) * speed,
      speed, r, dmg, isSpecial: isSpecial || splashOverride > 0,
      splash: splashOverride, pierce, bounces,
      sprite: t.bulletSprite, dead: false,
      color: bounces > 0 ? '#22d3ee' : (pierce ? '#38bdf8' : (splashOverride > 0 ? '#f43f5e' : (isSpecial ? '#fbbf24' : t.color))),
      trail: [{ x: muzzleX, y: muzzleY }]
    });
    spawnBurst(muzzleX, muzzleY, pierce ? '#38bdf8' : (isSpecial ? '#fbbf24' : t.color), isSpecial ? 9 : 4, 120);
  }

  function fireWeapon(t, isSpecial, angleOverride = null) {
    const baseAngle = angleOverride !== null ? angleOverride : t.turretAngle;
    const buffId = t.buff ? t.buff.id : null;
    const cdScale = buffId === 'overdrive' ? 0.46 : 1.0;

    t.revealTimer = Math.max(t.revealTimer, 1.35);
    t.stealth = false;
    t.recoil = isSpecial ? 10 : 5.5;

    if (isSpecial) {
      t.specialCd = t.baseSpecialCd * cdScale;
      SoundFX.shot(true);
      if (t.specialType === 'fan3') {
        for (const off of [-0.16, 0, 0.16]) spawnSingleProjectile(t, baseAngle + off, true, t.specialDmg, t.specialSplash, buffId === 'pierce', t.specialBounces);
      } else if (t.specialType === 'boss_fan') {
        for (const off of [-0.38, -0.19, 0, 0.19, 0.38]) spawnSingleProjectile(t, baseAngle + off, true, t.specialDmg, t.specialSplash, false, 0);
      } else if (t.specialType === 'ricochet_burst') {
        for (const off of [-0.09, 0.09]) spawnSingleProjectile(t, baseAngle + off, true, t.specialDmg, t.specialSplash, buffId === 'pierce', t.specialBounces);
      } else {
        spawnSingleProjectile(t, baseAngle, true, t.specialDmg, t.specialSplash, buffId === 'pierce', t.specialBounces);
      }
      return;
    }

    t.fireCd = t.baseFireCd * cdScale;
    SoundFX.shot(buffId === 'nuke' || buffId === 'pierce');
    if (buffId === 'triple') {
      for (const off of [-0.15, 0, 0.15]) spawnSingleProjectile(t, baseAngle + off, false, Math.round(t.dmg * 0.82), 0, false, t.bounces);
    } else if (buffId === 'pierce') {
      spawnSingleProjectile(t, baseAngle, false, Math.round(t.dmg * 1.35), 0, true, t.bounces);
    } else if (buffId === 'nuke') {
      spawnSingleProjectile(t, baseAngle, false, Math.round(t.dmg * 1.5), 76, false, t.bounces);
    } else {
      spawnSingleProjectile(t, baseAngle, false, t.dmg, 0, false, t.bounces);
    }
  }

  function triggerDash(t, moveDx, moveDy) {
    if (t.dashCd > 0) return;
    t.dashCd = t.baseDashCd * (t.buff && t.buff.id === 'overdrive' ? 0.6 : 1);
    t.dashTimer = 0.2;
    const mag = Math.hypot(moveDx, moveDy);
    if (mag > 0.1) { t.dashDx = moveDx / mag; t.dashDy = moveDy / mag; }
    else           { t.dashDx = Math.cos(t.angle); t.dashDy = Math.sin(t.angle); }
    spawnBurst(t.x, t.y, '#10b981', 14, 160);
    SoundFX.playTone(300, 620, 0.14, 'triangle', 0.09);
  }

  function triggerShield(t) {
    if (t.shieldCd > 0) return;
    t.shieldCd = t.baseShieldCd;
    t.shieldTimer = 2.8;
    spawnBurst(t.x, t.y, '#818cf8', 14, 110);
    SoundFX.playTone(380, 560, 0.2, 'sine', 0.09);
  }

  // ================= BFS AI CONTROLLER (MULTI-ENEMY & BOSS READY) =================
  function getAIInput(ai, target, dt) {
    const preset = isWaveMode() ? AI_PRESETS.normal : AI_PRESETS[aiDiff];
    const br = ai.brain;
    br.strafeTimer -= dt;
    br.repathTimer -= dt;
    br.dodgeCooldown = Math.max(0, br.dodgeCooldown - dt);
    br.stuckCheckTimer -= dt;

    if (br.strafeTimer <= 0) {
      br.strafeDir *= -1;
      br.strafeTimer = 2.0 + Math.random() * 1.8;
    }

    if (br.stuckCheckTimer <= 0) {
      const moved = Math.hypot(ai.x - br.lastCheckX, ai.y - br.lastCheckY);
      br.lastCheckX = ai.x; br.lastCheckY = ai.y; br.stuckCheckTimer = 0.45;
      if (moved < 18) {
        const sc = findNearestWalkableCell(Math.floor(ai.x / CELL), Math.floor(ai.y / CELL));
        const ang = Math.atan2(sc.r * CELL + CELL / 2 - ai.y, sc.c * CELL + CELL / 2 - ai.x);
        br.unstuckDx = Math.cos(ang); br.unstuckDy = Math.sin(ang);
        br.unstuckTimer = 0.35; br.repathTimer = 0; br.strafeDir *= -1;
      }
    }

    const canSeeTarget = target && !target.stealth;
    if (canSeeTarget) { br.lastKnownX = target.x; br.lastKnownY = target.y; }
    const tx = canSeeTarget ? target.x : br.lastKnownX;
    const ty = canSeeTarget ? target.y : br.lastKnownY;
    const dx = tx - ai.x, dy = ty - ai.y;
    const dist = Math.hypot(dx, dy) || 1;
    const wallBlocked = hasWallBlocking(ai.x, ai.y, tx, ty, 6);

    let goalX = tx, goalY = ty, priorityObjective = false;
    if (!ai.isBoss && preset.contestCrate) {
      const landedCrate = supplyCrates.find(c => c.landed);
      if (landedCrate) { goalX = landedCrate.x; goalY = landedCrate.y; priorityObjective = true; }
    }
    if (!priorityObjective && !ai.isBoss && preset.contestCrate && pickups.length > 0) {
      for (const pk of pickups) {
        if ((pk.type === 'heal' && ai.hp / ai.maxHp < 0.55) || (pk.type === 'speed' && Math.hypot(pk.x - ai.x, pk.y - ai.y) < 250)) {
          goalX = pk.x; goalY = pk.y; priorityObjective = true; break;
        }
      }
    }
    if (!priorityObjective && !wallBlocked) {
      if (dist < (ai.isBoss ? 270 : 225)) {
        goalX = Math.max(90, Math.min(WORLD_W - 90, ai.x - (dx / dist) * 180 + (-dy / dist) * 90 * br.strafeDir));
        goalY = Math.max(90, Math.min(WORLD_H - 90, ai.y - (dy / dist) * 180 + (dx / dist) * 90 * br.strafeDir));
      } else if (dist < 420) {
        goalX = Math.max(90, Math.min(WORLD_W - 90, ai.x + (-dy / dist) * 170 * br.strafeDir));
        goalY = Math.max(90, Math.min(WORLD_H - 90, ai.y + (dx / dist) * 170 * br.strafeDir));
      }
    }

    if (br.repathTimer <= 0) {
      br.path = computeBFSPath(ai.x, ai.y, goalX, goalY);
      br.repathTimer = 0.28;
    }

    let moveDx = 0, moveDy = 0;
    if (br.unstuckTimer > 0) {
      br.unstuckTimer -= dt; moveDx = br.unstuckDx; moveDy = br.unstuckDy;
    } else {
      while (br.path.length > 1 && Math.hypot(br.path[0].x - ai.x, br.path[0].y - ai.y) < 34) br.path.shift();
      const wp = br.path[0] || { x: goalX, y: goalY };
      const wdx = wp.x - ai.x, wdy = wp.y - ai.y, wDist = Math.hypot(wdx, wdy) || 1;
      moveDx = wdx / wDist; moveDy = wdy / wDist;
      const rep = computeWallRepulsion(ai.x, ai.y, ai.r);
      moveDx += rep.rx; moveDy += rep.ry;
      const mMag = Math.hypot(moveDx, moveDy) || 1;
      moveDx /= mMag; moveDy /= mMag;
    }

    let dash = false, shield = false;
    if (!ai.isBoss && br.dodgeCooldown <= 0) {
      for (const b of bullets) {
        if (b.ownerTeam === ai.team || b.dead) continue;
        const rx = ai.x - b.x, ry = ai.y - b.y;
        if (Math.hypot(rx, ry) > 210) continue;
        const bSpd = Math.hypot(b.vx, b.vy) || 1, bvx = b.vx / bSpd, bvy = b.vy / bSpd;
        const proj = rx * bvx + ry * bvy;
        if (proj <= 0 || proj / bSpd > 0.38) continue;
        if (Math.abs(rx * (-bvy) + ry * bvx) < ai.r + b.r + 14) {
          br.dodgeCooldown = 1.2;
          if (Math.random() < preset.dodgeChance) {
            if (b.isSpecial && ai.shieldCd <= 0) shield = true;
            else if (ai.dashCd <= 0) {
              const side = (rx * (-bvy) + ry * bvx) >= 0 ? 1 : -1;
              const ddx = -bvy * side, ddy = bvx * side;
              if (!hasWallBlocking(ai.x, ai.y, ai.x + ddx * 95, ai.y + ddy * 95, ai.r)) { moveDx = ddx; moveDy = ddy; dash = true; }
            }
          }
          break;
        }
      }
    }

    let desiredAim = null, wantsFire = false, wantsSpecial = false;
    if (br.specialChargeTimer > 0) {
      br.specialChargeTimer -= dt;
      ai.telegraphTimer = br.specialChargeTimer;
      desiredAim = br.pendingSpecialAim;
      if (br.specialChargeTimer <= 0) { wantsSpecial = true; ai.telegraphTimer = 0; }
    } else if (canSeeTarget && !wallBlocked && dist < 850) {
      const leadT = Math.min(0.55, (dist / ai.bulletSpeed) * preset.leadFactor);
      desiredAim = Math.atan2((target.y + target.vy * leadT) - ai.y, (target.x + target.vx * leadT) - ai.x);
      if (Math.abs(normalizeAngle(desiredAim - ai.turretAngle)) < 0.25) {
        if (ai.specialCd <= 0 && dist < 740) {
          const td = ai.isBoss ? 0.55 : preset.telegraphDur;
          br.specialChargeTimer = td; br.pendingSpecialAim = desiredAim; ai.telegraphTimer = td;
          SoundFX.playTone(280, 480, td, 'sine', 0.05);
        } else if (ai.fireCd <= 0) wantsFire = true;
      }
    }

    return {
      dx: moveDx, dy: moveDy, fire: wantsFire, special: wantsSpecial, dash, shield,
      aiAim: desiredAim, aiAimJitter: (Math.random() - 0.5) * 2 * preset.aimError
    };
  }

  // ================= PLAYER INPUTS (WITH BRAWL-STARS DRAG-TO-AIM) =================
  function findNearestEnemy(fromTank) {
    let best = null, bestD = 1e9;
    for (const t of tanks) {
      if (t.team === fromTank.team || t.hp <= 0 || t.stealth) continue;
      const d = Math.hypot(t.x - fromTank.x, t.y - fromTank.y);
      if (d < bestD) { best = t; bestD = d; }
    }
    return best;
  }

  function getLocalPrimaryInput(myTank) {
    let dx = 0, dy = 0;
    if (keys.has('KeyA')) dx -= 1;
    if (keys.has('KeyD')) dx += 1;
    if (keys.has('KeyW')) dy -= 1;
    if (keys.has('KeyS')) dy += 1;
    if (mode !== 'pvp' || Net.connected) {
      if (keys.has('ArrowLeft')) dx -= 1;
      if (keys.has('ArrowRight')) dx += 1;
      if (keys.has('ArrowUp')) dy -= 1;
      if (keys.has('ArrowDown')) dy += 1;
    }
    if (touchInput.active) { dx += touchInput.dx; dy += touchInput.dy; }

    const enemy = myTank ? findNearestEnemy(myTank) : null;
    let autoFireTrigger = false;
    if (autoFireEnabled && myTank && enemy) {
      if (Math.hypot(enemy.x - myTank.x, enemy.y - myTank.y) < 860 && !hasWallBlocking(myTank.x, myTank.y, enemy.x, enemy.y, 4)) {
        autoFireTrigger = true;
      }
    }

    // Check Brawl-Stars drag-release aimed shot
    let aimOverride = null;
    let fireTrig = keys.has('KeyF') || keys.has('Space') || mouse.leftDown || touchInput.fire || autoFireTrigger;
    let specTrig = keys.has('KeyQ') || mouse.rightDown || touchInput.special;

    if (touchAim.releaseFire) {
      fireTrig = true; aimOverride = touchAim.releaseAngle; touchAim.releaseFire = false;
    }
    if (touchAim.releaseSpecial) {
      specTrig = true; aimOverride = touchAim.releaseAngle; touchAim.releaseSpecial = false;
    }
    if (aimOverride === null && myTank && aimMode === 'smart' && mouse.inside && (elapsedTime - mouse.lastMoveAt < 6.0)) {
      aimOverride = Math.atan2(mouse.y - myTank.y, mouse.x - myTank.x);
    }

    return {
      dx: Math.max(-1, Math.min(1, dx)), dy: Math.max(-1, Math.min(1, dy)),
      fire: fireTrig, special: specTrig,
      dash: keys.has('KeyE') || keys.has('ShiftLeft') || touchInput.dash,
      shield: keys.has('KeyR') || touchInput.shield,
      aimAngle: aimOverride
    };
  }

  function getLocalP2KeyboardInput() {
    let dx = 0, dy = 0;
    if (keys.has('ArrowLeft')) dx -= 1;
    if (keys.has('ArrowRight')) dx += 1;
    if (keys.has('ArrowUp')) dy -= 1;
    if (keys.has('ArrowDown')) dy += 1;
    return {
      dx, dy,
      fire: keys.has('KeyL') || keys.has('Enter'),
      special: keys.has('KeyK') || keys.has('ShiftRight'),
      dash: keys.has('KeyO'), shield: keys.has('KeyP'), aimAngle: null
    };
  }

  // ================= ROUND, SURVIVAL & MATCH REWARDS =================
  function finishRound(winnerId) {
    // Check combat flair banners
    if (winnerId === 1 && tanks[0]) {
      if (tanks[0].hp >= tanks[0].maxHp) { showCombatBanner('✨ CHIẾN THẮNG HOÀN HẢO!', '#38bdf8'); Net.emitEvent('banner', { msg: '✨ P1 HOÀN HẢO!', col: '#38bdf8' }); }
      else if (tanks[0].hp / tanks[0].maxHp <= 0.22) { showCombatBanner('🔥 LẬT KÈO NGOẠN MỤC!', '#f59e0b'); Net.emitEvent('banner', { msg: '🔥 LẬT KÈO NGOẠN MỤC!', col: '#f59e0b' }); }
    }

    if (winnerId === 1) scores.p1++;
    else if (winnerId === 2) scores.p2++;
    updateScoreHUD();

    const winsNeeded = Math.ceil(matchFormat / 2);
    const matchDecided = (matchFormat === 1) || scores.p1 >= winsNeeded || scores.p2 >= winsNeeded;

    if (!matchDecided) {
      phase = 'round_pause';
      roundPauseTimer = 2.1;
      countdownEl.classList.remove('hidden');
      const p2Lbl = mode === 'ai' ? 'AI' : 'P2';
      const sub = winnerId === 1 ? `P1 THẮNG VÁN ${roundNum}!` : (winnerId === 2 ? `${p2Lbl} THẮNG VÁN ${roundNum}!` : `VÁN ${roundNum} HÒA!`);
      countdownSub.textContent = sub;
      countdownMain.textContent = `${scores.p1} - ${scores.p2}`;
      SoundFX.playTone(520, 760, 0.28, 'triangle', 0.1);
      Net.emitEvent('roundPause', { sub, main: `${scores.p1} - ${scores.p2}`, s1: scores.p1, s2: scores.p2 });
      return;
    }
    endMatch(winnerId);
  }

  function endMatch(lastWinnerId, survivalCleared = false) {
    phase = 'over';
    shakeMag = 0;
    hitstopTimer = 0;
    gameOverLockout = 0.7;

    const crateBonus = Math.min(3, stats.crates) * 2;
    let earnedCoins = 3;
    let p1Won = false;
    const curMapName = (MAPS[activeMapId] || MAPS.grassland).fullName;

    if (isWaveMode()) {
      p1Won = survivalCleared;
      if (mode === 'endless') {
        earnedCoins = survivalKills * 3 + (survivalWave - 1) * 8 + crateBonus;
        if (survivalWave > (SaveManager.data.bestEndlessWave || 0)) SaveManager.data.bestEndlessWave = survivalWave;
        overBadge.textContent = `♾️ VÔ TẬN · ĐỢT ${survivalWave}`;
        overBadge.className = survivalWave >= 5 ? 'over-badge' : 'over-badge lose';
        winnerTitle.textContent = `DỪNG CHÂN TẠI ĐỢT ${survivalWave}!`;
        winnerSub.textContent = `Tiêu diệt ${survivalKills} chiến xa · Kỷ lục Vô Tận: Đợt ${SaveManager.data.bestEndlessWave}`;
      } else {
        earnedCoins = survivalKills * 4 + (survivalWave - 1) * 10 + (survivalCleared ? 55 : 0) + crateBonus;
        if (survivalWave > SaveManager.data.bestWave) SaveManager.data.bestWave = survivalWave;
        overBadge.textContent = survivalCleared ? 'TOÀN THẮNG SINH TỒN' : `DỪNG CHÂN ĐỢT ${survivalWave}`;
        overBadge.className = survivalCleared ? 'over-badge' : 'over-badge lose';
        winnerTitle.textContent = survivalCleared ? 'HẠ GỤC TOÀN BỘ BOSS!' : 'CHIẾN XA ĐÃ HY SINH!';
        winnerSub.textContent = `Tiêu diệt ${survivalKills} địch · Đạt Đợt ${survivalWave}/5 tại ${curMapName}`;
      }
    } else {
      const p2Lbl = mode === 'ai' ? AI_PRESETS[aiDiff].label.toUpperCase() : 'P2';
      p1Won = scores.p1 > scores.p2 || (scores.p1 === scores.p2 && lastWinnerId === 1);
      const isDraw = scores.p1 === scores.p2 && lastWinnerId === 0;
      const fmtMult = matchFormat > 1 ? 1.0 : 0.6;

      if (mode === 'ai' || mode === '2v2') {
        if (p1Won) {
          const base = Math.round((AI_PRESETS[aiDiff].rewardCoins + (mode === '2v2' ? 10 : 0)) * fmtMult);
          earnedCoins = base + crateBonus;
          SaveManager.data.wins++;
          SaveManager.data.streak++;
          SaveManager.data.bestStreak = Math.max(SaveManager.data.bestStreak, SaveManager.data.streak);
          tryUnlockAchievement('first_win');
          if (SaveManager.data.streak >= 3) tryUnlockAchievement('streak_3');
        } else {
          earnedCoins = 3;
          SaveManager.data.streak = 0;
        }
      } else {
        earnedCoins = p1Won ? (Math.round(18 * fmtMult) + crateBonus) : 5;
      }

      if (isDraw) { overBadge.textContent = 'HÒA'; overBadge.className = 'over-badge'; winnerTitle.textContent = 'TRẬN ĐẤU HÒA!'; }
      else if (p1Won) { overBadge.textContent = 'VICTORY'; overBadge.className = 'over-badge'; winnerTitle.textContent = 'P1 CHIẾN THẮNG!'; }
      else { overBadge.textContent = mode === 'ai' ? 'DEFEAT' : 'P2 VICTORY'; overBadge.className = 'over-badge lose'; winnerTitle.textContent = `${p2Lbl} CHIẾN THẮNG!`; }
      winnerSub.textContent = matchFormat > 1 ? `Tỉ số ${scores.p1} - ${scores.p2} tại ${curMapName}` : `Kết thúc tại ${curMapName}`;
    }

    SaveManager.addCoins(earnedCoins);
    rewardBanner.textContent = `🪙 +${earnedCoins} Xu thưởng (Tổng: ${SaveManager.data.coins} Xu)`;
    statDmgEl.textContent = `${stats.dmg1} / ${stats.dmg2}`;
    statHitsEl.textContent = `${stats.hits1} / ${stats.hits2}`;
    statCratesEl.textContent = `${stats.crates}`;
    overOverlay.classList.remove('hidden');
    SoundFX.playTone(p1Won ? 440 : 320, p1Won ? 880 : 180, 0.38, 'triangle', 0.12);

    if (isNetHost()) {
      Net.emitEvent('matchOver', {
        badge: overBadge.textContent, lose: !p1Won, title: winnerTitle.textContent,
        sub: winnerSub.textContent, s1: scores.p1, s2: scores.p2,
        dmg: statDmgEl.textContent, hits: statHitsEl.textContent, crates: stats.crates
      });
    }
    syncWalletAndUpgradesUI();
  }

  // ================= BLUETOOTH HOST SNAPSHOT & CLIENT SYNC =================
  function buildSnapshotPacket() {
    return {
      ph: phase,
      ct: Math.round(countdownTimer * 10) / 10,
      rn: roundNum,
      sc: [scores.p1, scores.p2],
      tk: tanks.map(t => [
        t.id, Math.round(t.x), Math.round(t.y),
        Math.round(t.angle * 100) / 100, Math.round(t.turretAngle * 100) / 100,
        Math.ceil(t.hp), t.maxHp,
        t.shieldTimer > 0 ? 1 : 0, t.stealth ? 1 : 0,
        t.buff ? t.buff.id : '', Math.round(t.buffTimer * 10) / 10,
        t.hitFlash > 0 ? 1 : 0, Math.round(t.recoil),
        Math.round(t.specialCd * 10) / 10, Math.round(t.dashCd * 10) / 10, Math.round(t.shieldCd * 10) / 10,
        t.boostTimer > 0 ? 1 : 0, t.dashTimer > 0 ? 1 : 0
      ]),
      bl: bullets.map(b => [Math.round(b.x), Math.round(b.y), Math.round(b.vx), Math.round(b.vy), b.r, b.isSpecial ? 1 : 0, b.color, b.sprite]),
      br: barricades.map(b => [b.x, b.y, b.w, b.h, Math.ceil(b.hp), b.maxHp, b.sprite]),
      eb: explosiveBarrels.map(e => [e.x, e.y, e.r]),
      pk: pickups.map(p => [Math.round(p.x), Math.round(p.y), p.type]),
      pl: supplyPlanes.map(p => [Math.round(p.x), Math.round(p.y), Math.round(p.angle * 100) / 100, Math.round(p.dropX), Math.round(p.dropY), p.dropped ? 1 : 0]),
      cr: supplyCrates.map(c => [Math.round(c.x), Math.round(c.y), Math.round(c.z * 100) / 100, c.landed ? 1 : 0, c.skill.id])
    };
  }

  function updateClientFromSnapshot(dt) {
    // 1. Send Client's local P2 input to Host
    const myTank = tanks[1] || null;
    const myInp = getLocalPrimaryInput(myTank);
    Net.emitLocalInput(myInp);

    // 2. Smoothly interpolate Host's latest world snapshot
    const snap = Net.latestSnapshot;
    if (!snap) return;

    phase = snap.ph === 'playing' || snap.ph === 'countdown' ? snap.ph : phase;
    scores.p1 = snap.sc[0]; scores.p2 = snap.sc[1]; roundNum = snap.rn;

    if (snap.ph === 'countdown') {
      countdownEl.classList.remove('hidden');
      countdownMain.textContent = String(Math.min(3, Math.max(1, Math.ceil(snap.ct * 1.25))));
    } else if (snap.ph === 'playing') {
      countdownEl.classList.add('hidden');
    }

    const lerpAmt = Math.min(1, dt * 18);
    if (Array.isArray(snap.tk) && tanks.length >= 2) {
      for (const row of snap.tk) {
        const t = tanks.find(tk => tk.id === row[0]);
        if (!t) continue;
        t.x += (row[1] - t.x) * lerpAmt;
        t.y += (row[2] - t.y) * lerpAmt;
        t.angle = rotateAngleTowards(t.angle, row[3], 18 * dt);
        t.turretAngle = rotateAngleTowards(t.turretAngle, row[4], 22 * dt);
        t.hp = row[5]; t.maxHp = row[6];
        t.shieldTimer = row[7] ? 1 : 0;
        t.stealth = !!row[8];
        t.buff = row[9] ? (AIRDROP_SKILLS.find(s => s.id === row[9]) || null) : null;
        t.buffTimer = row[10] || 0;
        t.hitFlash = row[11] ? 0.1 : 0;
        t.recoil = row[12] || 0;
        t.specialCd = row[13] || 0;
        t.dashCd = row[14] || 0;
        t.shieldCd = row[15] || 0;
        t.boostTimer = row[16] ? 1 : 0;
        t.dashTimer = row[17] ? 0.1 : 0;
      }
    }

    bullets = (snap.bl || []).map(b => ({
      x: b[0], y: b[1], vx: b[2], vy: b[3], r: b[4], isSpecial: !!b[5], color: b[6], sprite: b[7], trail: []
    }));
    barricades = (snap.br || []).map(b => ({ x: b[0], y: b[1], w: b[2], h: b[3], hp: b[4], maxHp: b[5], sprite: b[6] }));
    explosiveBarrels = (snap.eb || []).map(e => ({ x: e[0], y: e[1], r: e[2] }));
    pickups = (snap.pk || []).map(p => ({ x: p[0], y: p[1], type: p[2], r: 17, bornAt: 0 }));
    supplyPlanes = (snap.pl || []).map(p => ({ x: p[0], y: p[1], angle: p[2], dropX: p[3], dropY: p[4], dropped: !!p[5] }));
    supplyCrates = (snap.cr || []).map(c => ({
      x: c[0], y: c[1], z: c[2], landed: !!c[3], r: 22, swayPhase: 0,
      skill: AIRDROP_SKILLS.find(s => s.id === c[4]) || AIRDROP_SKILLS[0]
    }));

    updateEffects(dt);
    updateScoreHUD();
    updateHUD();
  }

  // Register NetBridge callbacks for Client
  Net.onStartMatch = cfg => {
    mode = 'pvp';
    activeMapId = MAPS[cfg.map] ? cfg.map : 'grassland';
    selectedMapId = activeMapId;
    matchFormat = cfg.fmt || 3;
    selectedTankP1 = cfg.p1Tank || 'vanguard';
    selectedTankP2 = cfg.p2Tank || 'titan';
    roundNum = cfg.round || 1;
    scores = { p1: 0, p2: 0 };
    menuOverlay.classList.add('hidden');
    overOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    hudEl.classList.remove('hidden');
    resetRound();
    phase = 'countdown';
    countdownEl.classList.remove('hidden');
    countdownSub.textContent = `${MAPS[selectedMapId].fullName.toUpperCase()} · BLUETOOTH 1v1`;
  };

  Net.onGameEvent = evt => {
    if (evt.kind === 'toast') { showAirdropToast(evt.msg); SoundFX.airdropAlert(); SoundFX.planePass(); }
    else if (evt.kind === 'banner') { showCombatBanner(evt.msg, evt.col || '#38bdf8'); }
    else if (evt.kind === 'emote') {
      const tk = tanks.find(x => x.id === evt.id);
      if (tk) { tk.emote = evt.emoji; tk.emoteTimer = 2.0; SoundFX.playTone(620, 840, 0.08, 'sine', 0.05); }
    }
    else if (evt.kind === 'fx') {
      if (evt.kind === 'fx' && evt.txt) spawnFloatingText(evt.x, evt.y - 26, evt.txt, evt.col || '#fff', 1.1);
      spawnBurst(evt.x, evt.y, evt.col || '#fbbf24', 14, 180);
      if (evt.rad) { spawnExplosion(evt.x, evt.y, evt.rad / 65, false); SoundFX.explosion(true); shakeMag = Math.max(shakeMag, 8); }
      else if (evt.big) { spawnExplosion(evt.x, evt.y, 0.8, false); SoundFX.explosion(true); shakeMag = Math.max(shakeMag, 6); }
      else SoundFX.explosion(false);
    }
    else if (evt.kind === 'roundPause') {
      phase = 'round_pause';
      scores.p1 = evt.s1; scores.p2 = evt.s2; updateScoreHUD();
      countdownEl.classList.remove('hidden');
      countdownSub.textContent = evt.sub; countdownMain.textContent = evt.main;
    }
    else if (evt.kind === 'matchOver') {
      phase = 'over'; gameOverLockout = 0.7;
      scores.p1 = evt.s1; scores.p2 = evt.s2; updateScoreHUD();
      overBadge.textContent = evt.badge;
      overBadge.className = evt.lose ? 'over-badge lose' : 'over-badge';
      winnerTitle.textContent = evt.title;
      winnerSub.textContent = evt.sub;
      rewardBanner.textContent = '📡 Trận Bluetooth 1v1 hoàn tất!';
      statDmgEl.textContent = evt.dmg; statHitsEl.textContent = evt.hits; statCratesEl.textContent = `${evt.crates}`;
      overOverlay.classList.remove('hidden');
    }
  };

  // ================= MAIN SIMULATION UPDATE =================
  function update(dt) {
    elapsedTime += dt;
    if (gameOverLockout > 0) gameOverLockout = Math.max(0, gameOverLockout - dt);
    if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - dt * (phase === 'playing' ? 28 : 60));

    // Client mode: rely on Host's authoritative 20Hz snapshot stream!
    if (isNetClient() && (phase === 'playing' || phase === 'countdown' || phase === 'round_pause')) {
      updateClientFromSnapshot(dt);
      return;
    }

    if (phase === 'countdown') {
      countdownTimer -= dt;
      const n = Math.ceil(countdownTimer * 1.25);
      if (countdownTimer <= 0) {
        phase = 'playing';
        countdownMain.textContent = 'CHIẾN!';
        SoundFX.playTone(660, 880, 0.24, 'sine', 0.1);
        clearCountdownTimeout();
        countdownHideId = setTimeout(() => { if (phase === 'playing') countdownEl.classList.add('hidden'); countdownHideId = null; }, 420);
      } else if (countdownMain.textContent !== String(Math.min(3, Math.max(1, n)))) {
        countdownMain.textContent = String(Math.min(3, Math.max(1, n)));
        SoundFX.playTone(440, 440, 0.1, 'sine', 0.08);
      }
      if (isNetHost()) Net.emitSnapshot(buildSnapshotPacket());
      return;
    }

    if (phase === 'round_pause') {
      roundPauseTimer -= dt;
      updateEffects(dt);
      if (roundPauseTimer <= 0) {
        if (isWaveMode()) { survivalWave++; startRound(); }
        else { roundNum++; if (isNetHost()) { rollActiveMap(); Net.emitMatchStart({ map: activeMapId, fmt: matchFormat, p1Tank: selectedTankP1, p2Tank: selectedTankP2, round: roundNum }); } startRound(); }
      }
      return;
    }

    if (phase !== 'playing') return;

    // Brief cinematic hitstop on heavy impacts
    if (hitstopTimer > 0) {
      hitstopTimer -= dt;
      if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - dt * 20);
      return;
    }

    if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - dt * 28);

    // Center pickups
    pickupTimer -= dt;
    if (pickupTimer <= 0 && pickups.length < 2) {
      pickupTimer = 9.0;
      const ang = Math.random() * Math.PI * 2, rad = 40 + Math.random() * 105;
      const px = WORLD_W / 2 + Math.cos(ang) * rad, py = WORLD_H / 2 + Math.sin(ang) * rad;
      if (!walls.some(w => circleRectCollide(px, py, 26, w)) && !barricades.some(b => circleRectCollide(px, py, 26, b))) {
        pickups.push({ x: px, y: py, type: Math.random() < 0.7 ? 'heal' : 'speed', r: 17, bornAt: elapsedTime });
      }
    }

    // Air-Drop Cargo Plane
    airdropTimer -= dt;
    if (airdropTimer <= 0) {
      airdropTimer = 14.5 + Math.random() * 4.5;
      launchAirdropPlane();
    }

    for (let i = supplyPlanes.length - 1; i >= 0; i--) {
      const pl = supplyPlanes[i];
      pl.x += pl.vx * dt; pl.y += pl.vy * dt;
      if (!pl.dropped && Math.hypot(pl.x - pl.dropX, pl.y - pl.dropY) < 42) {
        pl.dropped = true;
        supplyCrates.push({ x: pl.dropX, y: pl.dropY, z: 1.0, r: 22, skill: pl.skill, landed: false, life: 24.0, swayPhase: Math.random() * Math.PI * 2 });
        SoundFX.playTone(620, 340, 0.22, 'sine', 0.07);
      }
      if (pl.x < -300 || pl.x > WORLD_W + 300 || pl.y < -300 || pl.y > WORLD_H + 300) supplyPlanes.splice(i, 1);
    }

    for (let i = supplyCrates.length - 1; i >= 0; i--) {
      const sc = supplyCrates[i];
      if (!sc.landed) {
        sc.z = Math.max(0, sc.z - dt * 0.62);
        if (sc.z <= 0) {
          sc.landed = true;
          spawnBurst(sc.x, sc.y, sc.skill.color, 14, 130);
          shockwaves.push({ x: sc.x, y: sc.y, r: 6, maxR: 44, color: sc.skill.color, life: 0.28 });
          SoundFX.playTone(180, 90, 0.14, 'triangle', 0.09);
        }
      } else {
        sc.life -= dt;
        if (sc.life <= 0) supplyCrates.splice(i, 1);
      }
    }

    // Update all tanks
    for (let i = 0; i < tanks.length; i++) {
      const t = tanks[i];
      if (t.hp <= 0) continue;

      let inp;
      if (t.id === 1) inp = getLocalPrimaryInput(t);
      else if (t.isAI) inp = getAIInput(t, findNearestEnemy(t) || tanks[0], dt);
      else if (isNetHost()) inp = Net.remoteInput;
      else inp = getLocalP2KeyboardInput();

      t.fireCd = Math.max(0, t.fireCd - dt);
      t.specialCd = Math.max(0, t.specialCd - dt);
      t.dashCd = Math.max(0, t.dashCd - dt);
      t.shieldCd = Math.max(0, t.shieldCd - dt);
      t.shieldTimer = Math.max(0, t.shieldTimer - dt);
      t.boostTimer = Math.max(0, t.boostTimer - dt);
      t.revealTimer = Math.max(0, t.revealTimer - dt);
      t.hitFlash = Math.max(0, t.hitFlash - dt);
      t.portalCd = Math.max(0, (t.portalCd || 0) - dt);
      t.emoteTimer = Math.max(0, (t.emoteTimer || 0) - dt);
      t.recoil = Math.max(0, t.recoil - dt * 28);
      if (t.buffTimer > 0) { t.buffTimer = Math.max(0, t.buffTimer - dt); if (t.buffTimer <= 0) t.buff = null; }

      // Smoke & sparks when heavily damaged (HP < 35%)
      if (t.hp / t.maxHp < 0.35) {
        t.smokeTimer -= dt;
        if (t.smokeTimer <= 0) { t.smokeTimer = 0.09; spawnSmoke(t.x, t.y); }
      }

      t.inStealthZone = stealthZones.some(z => t.x > z.x && t.x < z.x + z.w && t.y > z.y && t.y < z.y + z.h);
      t.stealth = t.inStealthZone && t.revealTimer <= 0;

      const onIce = iceZones.some(z => t.x > z.x && t.x < z.x + z.w && t.y > z.y && t.y < z.y + z.h);

      if (boostPads.some(p => t.x > p.x && t.x < p.x + p.w && t.y > p.y && t.y < p.y + p.h)) {
        if (t.boostTimer < 0.4) { spawnFloatingText(t.x, t.y - 34, '⚡ TĂNG TỐC!', '#10b981', 0.9); SoundFX.playTone(460, 740, 0.12, 'triangle', 0.06); }
        t.boostTimer = 2.0;
      }

      const prevX = t.x, prevY = t.y;
      const overdriveSpd = (t.buff && t.buff.id === 'overdrive') ? 1.25 : 1.0;
      const maxSpd = t.speed * (t.boostTimer > 0 ? 1.4 : 1) * overdriveSpd * (onIce ? 1.12 : 1);

      if (t.dashTimer > 0) {
        t.dashTimer -= dt;
        t.vx = t.dashDx * 720; t.vy = t.dashDy * 720;
      } else {
        const mag = Math.hypot(inp.dx, inp.dy);
        const tvx = mag > 0.08 ? (inp.dx / Math.max(1, mag)) * maxSpd : 0;
        const tvy = mag > 0.08 ? (inp.dy / Math.max(1, mag)) * maxSpd : 0;
        // Slippery drift acceleration on Arctic Ice!
        const accel = Math.min(1, dt * (onIce ? 3.8 : 15));
        t.vx += (tvx - t.vx) * accel;
        t.vy += (tvy - t.vy) * accel;
        if (mag > 0.08) t.angle = rotateAngleTowards(t.angle, Math.atan2(tvy, tvx), (onIce ? 8.5 : 11.5) * dt);
      }

      t.x += t.vx * dt; t.y += t.vy * dt;
      resolveTankWalls(t);

      // Quantum Warp Portals (Volcano map)
      if (portals.length >= 2 && t.portalCd <= 0) {
        for (const pt of portals) {
          if (Math.hypot(t.x - pt.x, t.y - pt.y) < pt.r + t.r * 0.4) {
            const dst = portals.find(p => p.id === pt.targetId);
            if (dst) {
              spawnBurst(t.x, t.y, pt.color, 16, 170);
              t.x = dst.x; t.y = dst.y;
              t.portalCd = 3.2;
              resolveTankWalls(t);
              spawnBurst(t.x, t.y, dst.color, 18, 190);
              shockwaves.push({ x: dst.x, y: dst.y, r: 8, maxR: 54, color: dst.color, life: 0.3 });
              spawnFloatingText(t.x, t.y - 36, '🌀 DỊCH CHUYỂN!', dst.color, 1.0);
              SoundFX.playTone(320, 960, 0.2, 'sine', 0.09);
            }
            break;
          }
        }
      }

      t.trackDist += Math.hypot(t.x - prevX, t.y - prevY);
      if (t.trackDist >= 22) {
        t.trackDist = 0;
        if (treadMarks.length > 90) treadMarks.shift();
        treadMarks.push({ x: t.x, y: t.y, angle: t.angle, life: 4.5, maxLife: 4.5, scale: t.bodyScale });
      }

      // Turret aiming
      const nearestEnemy = findNearestEnemy(t);
      if (t.isAI) {
        const turnRate = t.isBoss ? 7.5 : AI_PRESETS[aiDiff].turnRate;
        const targetAng = (inp.aiAim !== null && inp.aiAim !== undefined) ? inp.aiAim : t.angle;
        t.turretAngle = rotateAngleTowards(t.turretAngle, targetAng, turnRate * dt);
      } else if (t.id === 1 && touchAim.active) {
        t.turretAngle = rotateAngleTowards(t.turretAngle, touchAim.angle, 22 * dt);
      } else if (typeof inp.aimAngle === 'number') {
        t.turretAngle = rotateAngleTowards(t.turretAngle, inp.aimAngle, 20 * dt);
      } else if (aimMode !== 'manual' && nearestEnemy) {
        const dist = Math.hypot(nearestEnemy.x - t.x, nearestEnemy.y - t.y);
        const leadT = Math.min(0.28, (dist / t.bulletSpeed) * 0.35);
        const ta = Math.atan2((nearestEnemy.y + nearestEnemy.vy * leadT) - t.y, (nearestEnemy.x + nearestEnemy.vx * leadT) - t.x);
        t.turretAngle = rotateAngleTowards(t.turretAngle, ta, 16 * dt);
      } else if (Math.hypot(inp.dx, inp.dy) > 0.08) {
        t.turretAngle = rotateAngleTowards(t.turretAngle, t.angle, 13 * dt);
      }

      // Collect Supply Crates
      for (let c = supplyCrates.length - 1; c >= 0; c--) {
        const sc = supplyCrates[c];
        if (!sc.landed) continue;
        if (Math.hypot(t.x - sc.x, t.y - sc.y) < t.r + sc.r + 6) {
          applyAirdropBuff(t, sc.skill);
          supplyCrates.splice(c, 1);
        }
      }

      // Collect Pickups
      for (let p = pickups.length - 1; p >= 0; p--) {
        const pk = pickups[p];
        if (Math.hypot(t.x - pk.x, t.y - pk.y) < t.r + pk.r + 4) {
          if (pk.type === 'heal') {
            const healAmt = Math.round(t.maxHp * 0.28);
            const healed = Math.min(healAmt, t.maxHp - t.hp);
            t.hp = Math.min(t.maxHp, t.hp + healAmt);
            spawnBurst(pk.x, pk.y, '#10b981', 14, 140);
            spawnFloatingText(t.x, t.y - 34, healed > 0 ? `+${Math.ceil(healed)} HP` : 'FULL HP', '#34d399', 1.05);
          } else {
            t.boostTimer = 4.2;
            spawnBurst(pk.x, pk.y, '#fbbf24', 14, 140);
            spawnFloatingText(t.x, t.y - 34, '⚡ TỐC ĐỘ!', '#fcd34d', 1.05);
          }
          SoundFX.coin();
          pickups.splice(p, 1);
        }
      }

      const fireAng = t.isAI && inp.aiAim != null ? (t.turretAngle + (inp.aiAimJitter || 0)) : (typeof inp.aimAngle === 'number' ? inp.aimAngle : null);
      if (inp.fire && t.fireCd <= 0) fireWeapon(t, false, fireAng);
      if (inp.special && t.specialCd <= 0) fireWeapon(t, true, fireAng);
      if (inp.dash) triggerDash(t, inp.dx, inp.dy);
      if (inp.shield) triggerShield(t);
    }

    resolveAllTankCollisions();

    // Substepped straight-line bullet simulation (100% straight trajectories + Ricochet bounce + Pierce)
    const maxSubstepDist = 8;
    for (const b of bullets) {
      if (b.dead) continue;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 9) b.trail.shift();

      const steps = Math.max(1, Math.ceil(Math.hypot(b.vx * dt, b.vy * dt) / maxSubstepDist));
      const subDt = dt / steps;

      for (let s = 0; s < steps; s++) {
        if (b.dead) break;
        const prevX = b.x, prevY = b.y;
        b.x += b.vx * subDt; b.y += b.vy * subDt;

        // Arena border bounce / destroy
        if (b.x < b.r || b.x > WORLD_W - b.r) {
          if (b.bounces > 0) {
            b.bounces--; b.vx = -b.vx; b.x = Math.max(b.r, Math.min(WORLD_W - b.r, b.x));
            spawnBurst(b.x, b.y, '#22d3ee', 6, 120); SoundFX.ricochet();
          } else { b.dead = true; break; }
        }
        if (b.y < b.r || b.y > WORLD_H - b.r) {
          if (b.bounces > 0) {
            b.bounces--; b.vy = -b.vy; b.y = Math.max(b.r, Math.min(WORLD_H - b.r, b.y));
            spawnBurst(b.x, b.y, '#22d3ee', 6, 120); SoundFX.ricochet();
          } else { b.dead = true; break; }
        }

        // Bullet vs Bullet
        for (const other of bullets) {
          if (other === b || other.dead || other.ownerTeam === b.ownerTeam) continue;
          if (Math.hypot(b.x - other.x, b.y - other.y) < b.r + other.r + 2.5) {
            const mx = (b.x + other.x) / 2, my = (b.y + other.y) / 2;
            shockwaves.push({ x: mx, y: my, r: 4, maxR: 34, color: '#fbbf24', life: 0.24 });
            spawnBurst(mx, my, '#fbbf24', 11, 160);
            spawnFloatingText(mx, my - 12, 'TRIỆT TIÊU!', '#fcd34d', 0.85);
            SoundFX.playTone(900, 320, 0.09, 'triangle', 0.07);
            b.dead = true; other.dead = true; break;
          }
        }
        if (b.dead) break;

        // Walls (supports Ricochet bounce!)
        let hitWall = null;
        for (const w of walls) { if (circleRectCollide(b.x, b.y, b.r, w)) { hitWall = w; break; } }
        if (hitWall) {
          if (b.bounces > 0) {
            b.bounces--;
            const hitVertical = (prevX < hitWall.x || prevX > hitWall.x + hitWall.w);
            if (hitVertical) b.vx = -b.vx; else b.vy = -b.vy;
            b.x = prevX + b.vx * subDt * 0.5;
            b.y = prevY + b.vy * subDt * 0.5;
            spawnBurst(b.x, b.y, '#22d3ee', 7, 130);
            SoundFX.ricochet();
            continue;
          }
          if (b.splash > 0) triggerAreaSplash(b.x, b.y, b.splash, b.dmg, b.ownerTeam, b.color);
          else { spawnBurst(b.x, b.y, '#94a3b8', 8, 120); shockwaves.push({ x: b.x, y: b.y, r: 3, maxR: 18, color: '#94a3b8', life: 0.16 }); }
          b.dead = true; break;
        }

        // Explosive Barrels
        let hitBarrel = false;
        for (let k = explosiveBarrels.length - 1; k >= 0; k--) {
          const eb = explosiveBarrels[k];
          if (Math.hypot(b.x - eb.x, b.y - eb.y) < eb.r + b.r + 2) { detonateBarrel(k, b.ownerTeam); b.dead = true; hitBarrel = true; break; }
        }
        if (hitBarrel) break;

        // Barricades (piercing railgun shots slice straight through barricades!)
        for (let k = barricades.length - 1; k >= 0; k--) {
          const bar = barricades[k];
          if (circleRectCollide(b.x, b.y, b.r, bar)) {
            if (b.pierce) {
              if (!b._hitBars) b._hitBars = new Set();
              if (!b._hitBars.has(bar)) {
                b._hitBars.add(bar);
                damageBarricade(bar, k, b.dmg, b.x, b.y);
              }
              continue;
            }
            if (b.splash > 0) triggerAreaSplash(b.x, b.y, b.splash, b.dmg, b.ownerTeam, b.color);
            else damageBarricade(bar, k, b.dmg, b.x, b.y);
            b.dead = true; break;
          }
        }
        if (b.dead) break;

        // Bullet Warp through Portals (1 straight warp per bullet!)
        if (!b.warped && portals.length >= 2) {
          for (const pt of portals) {
            if (Math.hypot(b.x - pt.x, b.y - pt.y) < pt.r) {
              const dst = portals.find(p => p.id === pt.targetId);
              if (dst) {
                b.warped = true;
                spawnBurst(b.x, b.y, pt.color, 6, 120);
                b.x = dst.x; b.y = dst.y;
                b.trail = [{ x: b.x, y: b.y }];
                spawnBurst(b.x, b.y, dst.color, 8, 140);
                SoundFX.ricochet();
              }
              break;
            }
          }
        }

        // Tanks
        for (const t of tanks) {
          if (t.hp <= 0 || t.team === b.ownerTeam) continue;
          const bonusHit = (b.ownerTeam === 1 && t.isAI) ? 3.5 : 0;
          if (Math.hypot(b.x - t.x, b.y - t.y) < t.r + b.r + bonusHit) {
            if (b.splash > 0) triggerAreaSplash(b.x, b.y, b.splash, b.dmg, b.ownerTeam, b.color);
            else applyDamageToTank(t, b.dmg, b.ownerTeam, b.isSpecial, b.x, b.y, b.color);
            b.dead = true; break;
          }
        }
      }
    }

    if (bullets.length > 0) bullets = bullets.filter(b => !b.dead);

    // Handle enemy deaths in Survival / Endless wave modes
    if (isWaveMode()) {
      for (let i = tanks.length - 1; i >= 1; i--) {
        if (tanks[i].hp <= 0) {
          const dead = tanks[i];
          spawnExplosion(dead.x, dead.y, dead.isBoss ? 2.2 : 1.4, false);
          spawnBurst(dead.x, dead.y, dead.color, dead.isBoss ? 48 : 28, 260);
          shakeMag = Math.max(shakeMag, dead.isBoss ? 18 : 11);
          SoundFX.explosion(true);
          survivalKills++;
          tanks.splice(i, 1);
          if (dead.isBoss) { showCombatBanner(`☠️ ĐÃ HẠ GỤC ${dead.className}!`, '#10b981'); tryUnlockAchievement('boss_slayer'); }
        }
      }
      updateEffects(dt);
      updateHUD();

      if (tanks[0].hp <= 0) {
        spawnExplosion(tanks[0].x, tanks[0].y, 1.5, false);
        endMatch(2, false);
        return;
      }
      if (tanks.length === 1) {
        if (mode === 'survival' && survivalWave >= SURVIVAL_WAVES.length) {
          endMatch(1, true);
        } else {
          phase = 'round_pause';
          roundPauseTimer = 2.2;
          countdownEl.classList.remove('hidden');
          countdownSub.textContent = mode === 'endless' ? `♾️ VƯỢT QUA ĐỢT ${survivalWave}!` : `HOÀN THÀNH ĐỢT ${survivalWave}!`;
          countdownMain.textContent = `ĐỢT ${survivalWave + 1}`;
          SoundFX.playTone(540, 820, 0.3, 'triangle', 0.11);
        }
        return;
      }
      return;
    }

    // Handle 2v2 Team Battle deaths & round finish
    if (mode === '2v2') {
      for (const tk of tanks) {
        if (tk.hp <= 0 && !tk._exploded) {
          tk._exploded = true;
          spawnExplosion(tk.x, tk.y, 1.5, false);
          spawnBurst(tk.x, tk.y, tk.color, 30, 260);
          shakeMag = Math.max(shakeMag, 12);
          SoundFX.explosion(true);
        }
      }
      updateEffects(dt);
      updateHUD();
      const t1Alive = tanks.filter(tk => tk.team === 1 && tk.hp > 0).length;
      const t2Alive = tanks.filter(tk => tk.team === 2 && tk.hp > 0).length;
      if (t1Alive === 0 || t2Alive === 0) {
        if (t1Alive === 0 && t2Alive === 0) finishRound(0);
        else finishRound(t2Alive === 0 ? 1 : 2);
      }
      return;
    }

    updateEffects(dt);
    updateHUD();

    // Host broadcasts 20Hz snapshot to Bluetooth/Online Client
    if (isNetHost()) Net.emitSnapshot(buildSnapshotPacket());

    const p1Dead = tanks[0].hp <= 0;
    const p2Dead = tanks[1] && tanks[1].hp <= 0;
    if (p1Dead || p2Dead) {
      if (p1Dead) { spawnExplosion(tanks[0].x, tanks[0].y, 1.5, false); spawnBurst(tanks[0].x, tanks[0].y, tanks[0].color, 32, 260); }
      if (p2Dead) { spawnExplosion(tanks[1].x, tanks[1].y, 1.5, false); spawnBurst(tanks[1].x, tanks[1].y, tanks[1].color, 32, 260); }
      shakeMag = 13;
      if (p1Dead && p2Dead) finishRound(0);
      else finishRound(p2Dead ? 1 : 2);
    }
  }

  function updateEffects(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.93; p.vy *= 0.93; p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = explosions.length - 1; i >= 0; i--) { explosions[i].age += dt; if (explosions[i].age >= explosions[i].dur) explosions.splice(i, 1); }
    for (let i = muzzleFlashes.length - 1; i >= 0; i--) { muzzleFlashes[i].life -= dt; if (muzzleFlashes[i].life <= 0) muzzleFlashes.splice(i, 1); }
    for (let i = treadMarks.length - 1; i >= 0; i--) { treadMarks[i].life -= dt; if (treadMarks[i].life <= 0) treadMarks.splice(i, 1); }
    for (let i = shockwaves.length - 1; i >= 0; i--) { const s = shockwaves[i]; s.r += (s.maxR - s.r) * Math.min(1, dt * 16); s.life -= dt; if (s.life <= 0) shockwaves.splice(i, 1); }
    for (let i = floatingTexts.length - 1; i >= 0; i--) { const ft = floatingTexts[i]; ft.y += ft.vy * dt; ft.vy *= 0.94; ft.life -= dt; if (ft.life <= 0) floatingTexts.splice(i, 1); }
  }

  // ================= HUD UPDATES =================
  function updateScoreHUD() {
    if (isWaveMode()) {
      scoreP1El.textContent = `☠️ ${survivalKills}`;
      scoreP2El.textContent = mode === 'endless' ? `ĐỢT ${survivalWave} · ∞` : `ĐỢT ${survivalWave}/5`;
      scoreModeEl.textContent = mode === 'endless' ? '♾️ VÔ TẬN' : 'ĐÁNH BOSS';
      pipsP1El.innerHTML = ''; pipsP2El.innerHTML = '';
      return;
    }
    scoreP1El.textContent = scores.p1;
    scoreP2El.textContent = scores.p2;
    scoreModeEl.textContent = matchFormat > 1 ? `Bo${matchFormat} · VÁN ${roundNum}` : '1 VÁN';
    const needed = Math.ceil(matchFormat / 2);
    pipsP1El.innerHTML = ''; pipsP2El.innerHTML = '';
    if (matchFormat > 1) {
      for (let i = 0; i < needed; i++) {
        const d1 = document.createElement('span'); d1.className = 'pip' + (i < scores.p1 ? ' win-p1' : ''); pipsP1El.appendChild(d1);
        const d2 = document.createElement('span'); d2.className = 'pip' + (i < scores.p2 ? ' win-p2' : ''); pipsP2El.appendChild(d2);
      }
    }
  }

  function updateSkillChip(el, label, cd, maxCd) {
    const fill = el.querySelector('.chip-fill'), txt = el.querySelector('.chip-txt');
    if (cd > 0.08) {
      el.classList.remove('ready'); el.classList.add('cooling');
      fill.style.width = `${Math.max(0, Math.min(100, ((maxCd - cd) / maxCd) * 100))}%`;
      txt.textContent = `${label} ${cd.toFixed(1)}s`;
    } else {
      el.classList.add('ready'); el.classList.remove('cooling');
      fill.style.width = '0%'; txt.textContent = label;
    }
  }

  function updateBuffBadge(el, tank) {
    if (tank && tank.buff && tank.buffTimer > 0) {
      el.classList.remove('hidden');
      el.textContent = `${tank.buff.icon} ${tank.buff.name} · ${tank.buffTimer.toFixed(1)}s`;
      el.style.borderColor = tank.buff.color;
    } else el.classList.add('hidden');
  }

  function updateHUD() {
    if (tanks.length < 1) return;
    const p1 = tanks[0];
    const p1Pct = `${Math.max(0, (p1.hp / p1.maxHp) * 100)}%`;
    hp1Bar.style.width = p1Pct; hp1Trail.style.width = p1Pct;
    hp1Text.textContent = `${Math.ceil(p1.hp)}/${p1.maxHp}`;
    updateSkillChip(hudChips.p1.special, 'Q·ĐẶC BIỆT', p1.specialCd, p1.baseSpecialCd);
    updateSkillChip(hudChips.p1.dash, 'E·LƯỚT', p1.dashCd, p1.baseDashCd);
    updateSkillChip(hudChips.p1.shield, 'R·KHIÊN', p1.shieldCd, p1.baseShieldCd);
    updateBuffBadge(p1BuffEl, p1);

    if (isWaveMode()) {
      const boss = tanks.find(tk => tk.isBoss && tk.hp > 0);
      if (boss) {
        bossBarWrap.classList.remove('hidden');
        bossNameEl.textContent = `☠️ ${boss.className}`;
        bossHpText.textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
        bossHpFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      } else {
        bossBarWrap.classList.add('hidden');
      }
      updateScoreHUD();
    } else if (mode === '2v2') {
      const enemies = tanks.filter(tk => tk.team === 2);
      const ally = tanks.find(tk => tk.isAlly);
      const curHp = enemies.reduce((s, tk) => s + Math.max(0, tk.hp), 0);
      const maxHp = enemies.reduce((s, tk) => s + tk.maxHp, 0) || 1;
      const pct = `${Math.max(0, (curHp / maxHp) * 100)}%`;
      hp2Bar.style.width = pct; hp2Trail.style.width = pct;
      hp2Text.textContent = `${Math.ceil(curHp)}/${maxHp}`;
      const enemiesAlive = enemies.filter(tk => tk.hp > 0).length;
      if (hudChips.p2.special) {
        hudChips.p2.special.textContent = `ĐỊCH: ${enemiesAlive}/${enemies.length}`;
        hudChips.p2.special.classList.toggle('ready', enemiesAlive > 0);
      }
      if (hudChips.p2.dash) {
        hudChips.p2.dash.textContent = ally && ally.hp > 0 ? `ĐỒNG ĐỘI: ${Math.ceil(ally.hp)} HP` : 'ĐỒNG ĐỘI: HẠ';
        hudChips.p2.dash.classList.toggle('ready', !!(ally && ally.hp > 0));
      }
      if (hudChips.p2.shield) {
        hudChips.p2.shield.textContent = '2v2 TEAM';
        hudChips.p2.shield.classList.add('ready');
      }
      p2BuffEl.classList.add('hidden');
    } else if (tanks[1]) {
      const p2 = tanks[1];
      const p2Pct = `${Math.max(0, (p2.hp / p2.maxHp) * 100)}%`;
      hp2Bar.style.width = p2Pct; hp2Trail.style.width = p2Pct;
      hp2Text.textContent = `${Math.ceil(p2.hp)}/${p2.maxHp}`;
      const p2Prefix = mode === 'ai' ? ['ĐẶC BIỆT', 'LƯỚT', 'KHIÊN'] : ['K·ĐẶC BIỆT', 'O·LƯỚT', 'P·KHIÊN'];
      updateSkillChip(hudChips.p2.special, p2Prefix[0], p2.specialCd, p2.baseSpecialCd);
      updateSkillChip(hudChips.p2.dash, p2Prefix[1], p2.dashCd, p2.baseDashCd);
      updateSkillChip(hudChips.p2.shield, p2Prefix[2], p2.shieldCd, p2.baseShieldCd);
      updateBuffBadge(p2BuffEl, p2);
    }

    const activeTank = isNetClient() && tanks[1] ? tanks[1] : p1;
    const cdMap = { fire: activeTank.fireCd, special: activeTank.specialCd, dash: activeTank.dashCd, shield: activeTank.shieldCd };
    document.querySelectorAll('.skill-btn').forEach(btn => {
      const sk = btn.dataset.skill, cdEl = btn.querySelector('.cd'), val = cdMap[sk] || 0;
      if (val > 0.08 && sk !== 'fire') { cdEl.textContent = val.toFixed(1); cdEl.classList.remove('hidden'); }
      else cdEl.classList.add('hidden');
    });
  }

  // ================= CANVAS RENDERING =================
  function drawTiledRectSprite(targetCtx, rect, spriteName, fallbackFill, fallbackStroke) {
    const img = spriteName ? sprites[spriteName] : null;
    if (img) {
      targetCtx.save();
      targetCtx.beginPath(); targetCtx.rect(rect.x, rect.y, rect.w, rect.h); targetCtx.clip();
      const tile = Math.min(rect.w, rect.h, 58);
      for (let y = rect.y; y < rect.y + rect.h; y += tile)
        for (let x = rect.x; x < rect.x + rect.w; x += tile) targetCtx.drawImage(img, x, y, tile, tile);
      targetCtx.restore();
      targetCtx.strokeStyle = 'rgba(0,0,0,0.45)'; targetCtx.lineWidth = 2;
      targetCtx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    } else {
      targetCtx.fillStyle = fallbackFill; targetCtx.strokeStyle = fallbackStroke; targetCtx.lineWidth = 2;
      targetCtx.fillRect(rect.x, rect.y, rect.w, rect.h); targetCtx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    }
  }

  function drawTank(t) {
    ctx.save();
    ctx.translate(t.x, t.y);
    if (t.stealth) ctx.globalAlpha = 0.36;

    // Shadow
    ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath(); ctx.ellipse(4, 6, t.r * 1.06, t.r * 0.92, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();

    // Active Air-Drop Buff aura
    if (t.buff && t.buffTimer > 0) {
      ctx.save();
      const p = 1 + Math.sin(elapsedTime * 10) * 0.08;
      ctx.strokeStyle = t.buff.color; ctx.lineWidth = 3; ctx.setLineDash([8, 5]);
      ctx.beginPath(); ctx.arc(0, 0, (t.r + 14) * p, elapsedTime * 3, elapsedTime * 3 + Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]); ctx.restore();
    }

    // Brawl-Stars Drag-to-Aim cone preview for local tank
    const isMyTank = (isNetClient() ? t.id === 2 : t.id === 1);
    if (isMyTank && touchAim.active) {
      ctx.save();
      ctx.rotate(touchAim.angle);
      const grad = ctx.createLinearGradient(t.r, 0, t.r + 300, 0);
      grad.addColorStop(0, 'rgba(251, 191, 36, 0.45)');
      grad.addColorStop(1, 'rgba(251, 191, 36, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(t.r, -6); ctx.lineTo(t.r + 300, -24); ctx.lineTo(t.r + 300, 24); ctx.lineTo(t.r, 6);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(t.r + 8, 0); ctx.lineTo(t.r + 280, 0); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Laser sight
    ctx.save();
    ctx.rotate(t.turretAngle);
    ctx.strokeStyle = t.buff ? t.buff.color : t.color;
    ctx.globalAlpha = t.stealth ? 0.12 : 0.28;
    ctx.lineWidth = 1.6; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(t.r + 12, 0); ctx.lineTo(t.r + 125, 0); ctx.stroke();
    ctx.setLineDash([]); ctx.restore();

    // CraftPix HD Exhaust Flame (on Dash or Boost)
    const exhaustImg = sprites.exhaust_fire;
    ctx.save(); ctx.rotate(t.angle + Math.PI / 2);
    if (t.dashTimer > 0 || t.boostTimer > 0 || (t.buff && t.buff.id === 'overdrive')) {
      const fScale = t.dashTimer > 0 ? 0.56 : 0.38;
      if (exhaustImg) {
        const fw = exhaustImg.width * fScale, fh = exhaustImg.height * fScale * (0.9 + Math.random() * 0.25);
        ctx.drawImage(exhaustImg, -fw / 2, t.r * 0.72, fw, fh);
      } else {
        ctx.fillStyle = '#10b981';
        ctx.beginPath(); ctx.moveTo(-9, t.r); ctx.lineTo(0, t.r + 22); ctx.lineTo(9, t.r); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();

    // CraftPix / Web HD Hull + Optional Dual Tracks + Turret (or Single Sci-Fi Hovercraft)
    const bodyImg = sprites[t.bodySprite], barrelImg = t.barrelSprite ? sprites[t.barrelSprite] : null;
    const trackFrame = sprites[Math.floor((t.trackDist || 0) / 8) % 2 === 0 ? 'track_a' : 'track_b'];
    if (t.singleSprite) {
      // Sci-Fi Hover Tank rotates smoothly toward aim direction with glowing hover halo
      ctx.save();
      ctx.rotate(t.turretAngle + Math.PI / 2);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, t.r + 3 + Math.sin(elapsedTime * 12) * 1.5, 0, Math.PI * 2); ctx.stroke();
      if (bodyImg) {
        const bw = bodyImg.width * t.bodyScale, bh = bodyImg.height * t.bodyScale;
        ctx.drawImage(bodyImg, -bw / 2, -bh / 2 + t.recoil * 0.45, bw, bh);
      }
      ctx.restore();
    } else {
      ctx.save(); ctx.rotate(t.angle + Math.PI / 2);
      if (bodyImg) {
        const bw = bodyImg.width * t.bodyScale, bh = bodyImg.height * t.bodyScale;
        if (t.hasTracks !== false && trackFrame) {
          const tw = trackFrame.width * t.bodyScale * 0.92, th = trackFrame.height * t.bodyScale * 0.88;
          ctx.drawImage(trackFrame, -bw * 0.41 - tw / 2, -th / 2, tw, th);
          ctx.drawImage(trackFrame,  bw * 0.41 - tw / 2, -th / 2, tw, th);
        }
        ctx.drawImage(bodyImg, -bw / 2, -bh / 2, bw, bh);
      } else {
        ctx.fillStyle = t.darkColor; ctx.strokeStyle = t.color; ctx.lineWidth = 2;
        ctx.fillRect(-t.r, -t.r, t.r * 2, t.r * 2); ctx.strokeRect(-t.r, -t.r, t.r * 2, t.r * 2);
      }
      ctx.restore();

      // Rotating Turret
      ctx.save(); ctx.rotate(t.turretAngle + Math.PI / 2);
      const recoilY = t.recoil;
      const pivY = t.turretPivotY || 0.72;
      if (barrelImg) {
        const tw = barrelImg.width * t.barrelScale, th = barrelImg.height * t.barrelScale;
        ctx.drawImage(barrelImg, -tw / 2, -th * pivY + recoilY, tw, th);
      } else {
        ctx.fillStyle = '#1e293b'; ctx.strokeStyle = t.color; ctx.lineWidth = 2;
        ctx.fillRect(-5, -34 + recoilY, 10, 34); ctx.strokeRect(-5, -34 + recoilY, 10, 34);
      }
      ctx.restore();
    }

    // Hit flash, Telegraph, Stealth, Shield
    if (t.hitFlash > 0) {
      ctx.save(); ctx.globalAlpha = 0.6; ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, t.r + 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    if (t.telegraphTimer > 0) {
      const pulse = 1 + Math.sin(elapsedTime * 35) * 0.14;
      ctx.save(); ctx.globalAlpha = 0.92; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(Math.cos(t.turretAngle) * (t.r + 14), Math.sin(t.turretAngle) * (t.r + 14), 12 * pulse, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if (t.stealth) {
      ctx.globalAlpha = 0.72; ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(0, 0, t.r + 7, elapsedTime * 2, elapsedTime * 2 + Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    if (t.shieldTimer > 0) {
      ctx.globalAlpha = 1; ctx.strokeStyle = '#818cf8'; ctx.fillStyle = 'rgba(129, 140, 248, 0.18)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, t.r + 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha = 0.85; ctx.strokeStyle = t.color; ctx.lineWidth = t.isBoss ? 2.6 : 1.8;
    ctx.beginPath(); ctx.arc(0, 0, t.r + 4, 0, Math.PI * 2); ctx.stroke();

    // Mini overhead HP bar for Survival/Endless enemies & 2v2 AI tanks
    if ((isWaveMode() && t.team === 2 && !t.isBoss) || (mode === '2v2' && t.id !== 1)) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(-22, -t.r - 14, 44, 5);
      ctx.fillStyle = t.team === 1 ? '#10b981' : '#ef4444';
      ctx.fillRect(-22, -t.r - 14, 44 * Math.max(0, t.hp / t.maxHp), 5);
      if (t.isAlly) {
        ctx.font = 'bold 9px sans-serif'; ctx.fillStyle = '#6ee7b7'; ctx.textAlign = 'center';
        ctx.fillText('ĐỒNG ĐỘI', 0, -t.r - 18);
      }
    }

    // Speech-bubble Emote reaction above tank!
    if (t.emote && t.emoteTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, t.emoteTimer * 2);
      const bob = Math.sin(elapsedTime * 10) * 3;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = t.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -t.r - 32 + bob, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = '19px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(t.emote, 0, -t.r - 25 + bob);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCargoPlane(pl) {
    if (!pl.dropped) {
      ctx.save();
      const pulse = 1 + Math.sin(elapsedTime * 10) * 0.12;
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)'; ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(pl.dropX, pl.dropY, 34 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = 'bold 11px sans-serif'; ctx.fillStyle = '#fef08a'; ctx.textAlign = 'center';
      ctx.fillText('DROP ZONE', pl.dropX, pl.dropY + 4); ctx.restore();
    }
    const pFrame = 1 + (Math.floor(elapsedTime * 18) % 3);
    const planeImg = sprites[`plane_b17_${pFrame}`] || sprites.plane_b17_1;
    // Altitude ground shadow
    ctx.save(); ctx.translate(pl.x + 56, pl.y + 68); ctx.rotate(pl.angle + Math.PI / 2);
    if (planeImg) {
      ctx.globalAlpha = 0.28; ctx.filter = 'brightness(0)';
      ctx.drawImage(planeImg, -84, -84, 168, 168);
      ctx.filter = 'none';
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(0, 0, 14, 56, 0, 0, Math.PI * 2); ctx.ellipse(0, 6, 68, 14, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Unlucky Studio CC0 B-17 4-Engine Stealth Bomber!
    ctx.save(); ctx.translate(pl.x, pl.y); ctx.rotate(pl.angle + Math.PI / 2);
    if (planeImg) {
      ctx.drawImage(planeImg, -92, -92, 184, 184);
    } else {
      ctx.fillStyle = '#334155'; ctx.fillRect(-10, -50, 20, 100); ctx.fillRect(-65, -10, 130, 20);
    }
    ctx.restore();
  }

  function drawSupplyCrate(sc) {
    const sway = sc.landed ? 0 : Math.sin(elapsedTime * 6 + sc.swayPhase) * 14 * sc.z;
    const drawX = sc.x + sway, drawY = sc.y - sc.z * 76, scale = 1 + sc.z * 0.55;
    ctx.save();
    if (!sc.landed) {
      ctx.strokeStyle = sc.skill.color; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(sc.x, sc.y, 26, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath(); ctx.ellipse(sc.x, sc.y + 4, 22 * (1 - sc.z * 0.35), 14 * (1 - sc.z * 0.35), 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.save(); ctx.translate(drawX, drawY); ctx.scale(scale, scale);
    if (sc.landed) {
      const pulse = 1 + Math.sin(elapsedTime * 6) * 0.14;
      ctx.strokeStyle = sc.skill.color; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.78;
      ctx.beginPath(); ctx.arc(0, 0, 28 * pulse, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#1e293b'; ctx.strokeStyle = sc.skill.color; ctx.lineWidth = 2.8;
    ctx.fillRect(-19, -19, 38, 38); ctx.strokeRect(-19, -19, 38, 38);
    ctx.fillStyle = sc.skill.color;
    ctx.fillRect(-19, -19, 9, 4); ctx.fillRect(10, -19, 9, 4); ctx.fillRect(-19, 15, 9, 4); ctx.fillRect(10, 15, 9, 4);
    ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(sc.skill.icon, 0, 6);
    if (!sc.landed) {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-14, -18); ctx.lineTo(-28, -42); ctx.moveTo(14, -18); ctx.lineTo(28, -42); ctx.moveTo(0, -18); ctx.lineTo(0, -46); ctx.stroke();
      ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = sc.skill.color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, -38, 30, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      ctx.font = '900 11px sans-serif'; ctx.strokeStyle = 'rgba(4,10,20,0.92)'; ctx.lineWidth = 3;
      ctx.strokeText(sc.skill.short, 0, 32); ctx.fillStyle = sc.skill.color; ctx.fillText(sc.skill.short, 0, 32);
    }
    ctx.restore();
  }

  function render() {
    ctx.save();
    if (shakeMag > 0.2) ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
    ctx.drawImage(bgCanvas, 0, 0);

    const trackImg = sprites.tire_track || sprites.tracksDouble;
    for (const tm of treadMarks) {
      ctx.save(); ctx.translate(tm.x, tm.y); ctx.rotate(tm.angle + Math.PI / 2);
      ctx.globalAlpha = Math.min(0.26, (tm.life / tm.maxLife) * 0.30);
      if (trackImg) { const w = 36, h = 24; ctx.drawImage(trackImg, -w / 2, -h / 2, w, h); }
      ctx.restore();
    }

    // Slippery Arctic Ice Patches (Real HD Glossy Ice Texture)
    const iceTex = sprites.ground_ice;
    for (const iz of iceZones) {
      ctx.save();
      ctx.beginPath(); ctx.rect(iz.x, iz.y, iz.w, iz.h); ctx.clip();
      if (iceTex) {
        ctx.globalAlpha = 0.72;
        for (let y = iz.y; y < iz.y + iz.h; y += 160)
          for (let x = iz.x; x < iz.x + iz.w; x += 160)
            ctx.drawImage(iceTex, x, y, 160, 160);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.fillRect(iz.x, iz.y, iz.w, iz.h);
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)'; ctx.lineWidth = 2.5;
      ctx.strokeRect(iz.x, iz.y, iz.w, iz.h);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.92)'; ctx.strokeStyle = 'rgba(12, 74, 110, 0.85)'; ctx.lineWidth = 3;
      ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.strokeText('❄️ BĂNG TRƠN', iz.x + iz.w / 2, iz.y + iz.h / 2 + 4);
      ctx.fillText('❄️ BĂNG TRƠN', iz.x + iz.w / 2, iz.y + iz.h / 2 + 4);
      ctx.restore();
    }

    // Linked Quantum Warp Portals (VividReality 5-frame 3D Stone Rune Teleporter!)
    const portalImg = sprites.portal_sheet;
    for (const pt of portals) {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.shadowColor = pt.color; ctx.shadowBlur = 18;
      if (portalImg) {
        const fw = portalImg.width, fh = portalImg.height / 5; // 5 stacked frames (160x80 each)
        const frameIdx = 1 + (Math.floor(elapsedTime * 7) % 4);
        const drawW = pt.r * 2.8, drawH = drawW * (fh / fw);
        ctx.drawImage(portalImg, 0, frameIdx * fh, fw, fh, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.strokeStyle = pt.color; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.72;
        ctx.beginPath(); ctx.ellipse(0, 0, pt.r + 6, (pt.r + 6) * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(8, 13, 23, 0.75)';
        ctx.beginPath(); ctx.arc(0, 0, pt.r + 4, 0, Math.PI * 2); ctx.fill();
        ctx.rotate(elapsedTime * 3.5);
        ctx.strokeStyle = pt.color; ctx.lineWidth = 3.5; ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.arc(0, 0, pt.r, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
      ctx.save();
      ctx.fillStyle = pt.color; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3;
      ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.strokeText('🌀 WARP', pt.x, pt.y + pt.r + 18);
      ctx.fillText('🌀 WARP', pt.x, pt.y + pt.r + 18);
      ctx.restore();
    }

    for (const p of boostPads) {
      ctx.save();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.22)'; ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2;
      ctx.fillRect(p.x, p.y, p.w, p.h); ctx.strokeRect(p.x, p.y, p.w, p.h);
      const pulse = (elapsedTime * 38) % 24, dir = p.dir || 1;
      ctx.strokeStyle = '#6ee7b7'; ctx.lineWidth = 2.6;
      for (let i = 0; i < 3; i++) {
        const span = p.w - 24, offset = (i * 22 + pulse) % span;
        const cx = dir > 0 ? (p.x + 12 + offset) : (p.x + p.w - 12 - offset), cy = p.y + p.h / 2;
        ctx.beginPath(); ctx.moveTo(cx - 5 * dir, cy - 8); ctx.lineTo(cx + 4 * dir, cy); ctx.lineTo(cx - 5 * dir, cy + 8); ctx.stroke();
      }
      ctx.fillStyle = '#a7f3d0'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('BOOST', p.x + p.w / 2, p.y - 5); ctx.restore();
    }

    for (const z of stealthZones) {
      ctx.save();
      ctx.fillStyle = z.treeStyle === 'holo' ? 'rgba(129,140,248,0.14)' : 'rgba(16,185,129,0.12)';
      ctx.strokeStyle = z.treeStyle === 'holo' ? 'rgba(165,180,252,0.45)' : 'rgba(110,231,183,0.4)';
      ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.fillRect(z.x, z.y, z.w, z.h); ctx.strokeRect(z.x, z.y, z.w, z.h); ctx.setLineDash([]);
      if (z.treeStyle === 'holo') { ctx.fillStyle = 'rgba(199,210,254,0.65)'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('STEALTH', z.x + z.w / 2, z.y + z.h / 2 + 4); }
      ctx.restore();
    }

    for (const w of walls) drawTiledRectSprite(ctx, w, w.sprite, '#1e293b', '#475569');
    for (const bar of barricades) {
      const ratio = Math.max(0, bar.hp / bar.maxHp);
      drawTiledRectSprite(ctx, bar, bar.sprite, `rgba(245,158,11,${0.25 + ratio * 0.4})`, '#f59e0b');
      if (ratio < 1) {
        const bw = Math.max(36, bar.w), bx = bar.x + (bar.w - bw) / 2, by = bar.y - 9;
        ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(bx, by, bw, 5);
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(bx, by, bw * ratio, 5);
      }
    }

    const redBarrelImg = sprites.barrelRed_top;
    for (const eb of explosiveBarrels) {
      ctx.save();
      const pulse = 1 + Math.sin(elapsedTime * 5) * 0.06;
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(eb.x, eb.y, eb.r * pulse + 4, 0, Math.PI * 2); ctx.stroke();
      if (redBarrelImg) ctx.drawImage(redBarrelImg, eb.x - eb.r, eb.y - eb.r, eb.r * 2, eb.r * 2);
      else { ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(eb.x, eb.y, eb.r, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }

    for (const pk of pickups) {
      const pulseR = pk.r + Math.sin(elapsedTime * 5 + pk.bornAt) * 2.2;
      ctx.save();
      ctx.strokeStyle = pk.type === 'heal' ? 'rgba(16,185,129,0.6)' : 'rgba(245,158,11,0.6)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(pk.x, pk.y, pulseR + 5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = pk.type === 'heal' ? '#10b981' : '#f59e0b';
      ctx.beginPath(); ctx.arc(pk.x, pk.y, pulseR, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#06101b'; ctx.font = '900 16px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(pk.type === 'heal' ? '+' : '⚡', pk.x, pk.y + 6); ctx.restore();
    }

    for (const sc of supplyCrates) if (sc.landed) drawSupplyCrate(sc);

    for (const b of bullets) {
      if (b.trail && b.trail.length > 1) {
        ctx.strokeStyle = b.color; ctx.lineWidth = b.r * 0.95; ctx.globalAlpha = 0.38;
        ctx.beginPath(); ctx.moveTo(b.trail[0].x, b.trail[0].y);
        for (const pt of b.trail) ctx.lineTo(pt.x, pt.y);
        ctx.stroke(); ctx.globalAlpha = 1;
      }
      const bImg = sprites[b.sprite];
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);
      if (b.isSpecial || b.pierce || b.bounces > 0) { ctx.shadowColor = b.color; ctx.shadowBlur = 12; }
      if (bImg) {
        const sc = (b.isSpecial || b.pierce) ? 0.72 : 0.52;
        ctx.drawImage(bImg, -(bImg.width * sc) / 2, -(bImg.height * sc) / 2, bImg.width * sc, bImg.height * sc);
      } else { ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }

    for (const t of tanks) if (t.hp > 0) drawTank(t);
    for (const mf of muzzleFlashes) {
      const img = sprites[mf.big ? 'flash_b' : 'flash_a'];
      ctx.save(); ctx.translate(mf.x, mf.y); ctx.rotate(mf.angle + Math.PI / 2); ctx.globalAlpha = mf.life / mf.maxLife;
      if (img) { const sc = mf.big ? 0.68 : 0.48; ctx.drawImage(img, -(img.width * sc) / 2, -(img.height * sc) * 0.85, img.width * sc, img.height * sc); }
      ctx.restore();
    }

    for (const z of stealthZones) {
      if (z.treeStyle === 'holo') continue;
      const bigTree = sprites[z.treeStyle === 'green' ? 'treeGreen_large' : 'treeBrown_large'];
      const smTree = sprites[z.treeStyle === 'green' ? 'treeGreen_small' : 'treeBrown_small'];
      ctx.save();
      const occupied = tanks.some(t => t.inStealthZone && t.x > z.x && t.x < z.x + z.w && t.y > z.y && t.y < z.y + z.h);
      ctx.globalAlpha = occupied ? 0.52 : 0.88;
      if (bigTree) { ctx.drawImage(bigTree, z.x + 6, z.y + 4, 86, 86); ctx.drawImage(bigTree, z.x + z.w - 86, z.y + z.h - 86, 82, 82); }
      if (smTree)  { ctx.drawImage(smTree, z.x + z.w - 64, z.y + 10, 56, 56); ctx.drawImage(smTree, z.x + 12, z.y + z.h - 62, 56, 56); }
      ctx.globalAlpha = 0.85; ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 3;
      ctx.strokeText('ẨN NẤP', z.x + z.w / 2, z.y + z.h - 6); ctx.fillText('ẨN NẤP', z.x + z.w / 2, z.y + z.h - 6);
      ctx.restore();
    }

    for (const sc of supplyCrates) if (!sc.landed) drawSupplyCrate(sc);
    for (const pl of supplyPlanes) drawCargoPlane(pl);

    for (const ex of explosions) {
      let img;
      if (ex.smoke) {
        const frame = Math.min(5, Math.max(1, Math.ceil((ex.age / ex.dur) * 5)));
        img = sprites['explosionSmoke' + frame];
      } else {
        const frame = Math.min(8, Math.max(0, Math.floor((ex.age / ex.dur) * 9)));
        img = sprites['exp_' + frame];
      }
      if (img) { ctx.save(); ctx.translate(ex.x, ex.y); ctx.rotate(ex.rot); const sz = img.width * ex.scale * 0.92; ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz); ctx.restore(); }
    }
    for (const s of shockwaves) {
      ctx.strokeStyle = s.color; ctx.globalAlpha = Math.max(0, s.life * 3.5); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }
    for (const p of particles) {
      ctx.fillStyle = p.color; ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const ft of floatingTexts) {
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
      ctx.font = `900 ${Math.round(16 * ft.scale)}px sans-serif`; ctx.textAlign = 'center';
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(4,10,20,0.9)';
      ctx.strokeText(ft.text, ft.x, ft.y); ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y); ctx.restore();
    }

    if (phase === 'playing' && aimMode === 'smart' && mouse.inside && (elapsedTime - mouse.lastMoveAt < 6.0)) {
      ctx.save(); ctx.translate(mouse.x, mouse.y);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-19, 0); ctx.lineTo(-9, 0); ctx.moveTo(9, 0); ctx.lineTo(19, 0); ctx.moveTo(0, -19); ctx.lineTo(0, -9); ctx.moveTo(0, 9); ctx.lineTo(0, 19); ctx.stroke();
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }

  // ================= MENU, HANGAR, UPGRADES & BLUETOOTH UI =================
  function switchMenuScreen(name) {
    document.querySelectorAll('.screen').forEach(sc => sc.classList.toggle('active', sc.id === `screen-${name}`));
    syncLobbySummary();
    syncWalletAndUpgradesUI();
  }

  function syncWalletAndUpgradesUI() {
    const d = SaveManager.data;
    lobbyCoinsEl.textContent = `🪙 ${d.coins} Xu`;
    hangarCoinsEl.textContent = `🪙 ${d.coins} Xu`;
    if (skinsCoinsEl) skinsCoinsEl.textContent = `🪙 ${d.coins} Xu`;
    lobbyStreakEl.textContent = `🔥 Chuỗi thắng: ${d.streak}`;
    tabSurvSub.textContent = d.bestWave > 0 ? `Kỷ lục: Đợt ${d.bestWave}/5` : '5 Đợt + 2 Boss';
    if (tabEndlessSub) tabEndlessSub.textContent = (d.bestEndlessWave || 0) > 0 ? `Kỷ lục: Đợt ${d.bestEndlessWave}` : 'Sóng ∞ · Boss';
    renderSkinShopUI();

    // Ricochet unlock status
    const ricoUnlocked = SaveManager.isUnlocked('ricochet');
    cardRicochet.classList.toggle('locked', !ricoUnlocked);
    btnUnlockRicochet.classList.toggle('hidden', ricoUnlocked);
    btnUnlockRicochet.textContent = `🔓 Mở khóa · ${TANK_CLASSES.ricochet.cost} Xu`;

    for (const id of ['armor', 'firepower', 'reload']) {
      const lv = d.upgrades[id] || 0;
      const max = UPGRADES[id].maxLv;
      const cost = SaveManager.getUpgradeCost(id);
      document.getElementById(`upg-lv-${id}`).textContent = `Cấp ${lv} / ${max}`;
      const btn = document.getElementById(`upg-btn-${id}`);
      if (lv >= max) { btn.textContent = 'MAX ✓'; btn.disabled = true; }
      else { btn.textContent = `🪙 ${cost}`; btn.disabled = d.coins < cost; }
    }

    const achRow = document.getElementById('ach-strip');
    if (achRow) {
      achRow.innerHTML = ACHIEVEMENTS.map(a => {
        const done = (d.achievements || []).includes(a.id);
        return `<span style="padding:3px 8px;border-radius:999px;font-size:10.5px;font-weight:700;border:1px solid ${done ? 'rgba(245,158,11,0.75)' : 'rgba(148,163,184,0.2)'};background:${done ? 'rgba(245,158,11,0.16)' : 'rgba(15,23,42,0.5)'};color:${done ? '#fde68a' : '#64748b'};">${a.icon} ${a.name} ${done ? '✓' : `(+${a.reward})`}</span>`;
      }).join('');
    }
  }

  function renderSkinShopUI() {
    if (!skinShopGrid) return;
    const d = SaveManager.data;
    const eq = SaveManager.getEquippedSkin();
    if (navSubSkinEl) navSubSkinEl.textContent = `${eq.name} · ${d.ownedSkins.length}/${TANK_SKINS.length}`;
    skinShopGrid.innerHTML = TANK_SKINS.map(sk => {
      const owned = SaveManager.hasSkin(sk.id);
      const isEq = eq.id === sk.id;
      const canBuy = d.coins >= sk.cost;
      const btnCls = isEq ? 'active' : (owned ? 'equip' : 'buy');
      const btnTxt = isEq ? '✓ ĐANG TRANG BỊ' : (owned ? 'TRANG BỊ' : `🪙 MUA · ${sk.cost} Xu`);
      return `<div class="skin-card ${isEq ? 'equipped' : ''}">
        <span class="skin-rarity" style="color:${sk.rarityCol}">${sk.rarity}</span>
        <div class="skin-preview-box"><canvas id="skin-prev-${sk.id}" width="78" height="78"></canvas></div>
        <div class="skin-name">${sk.name}</div>
        <div class="skin-src">${sk.source}</div>
        <button class="skin-action-btn ${btnCls}" data-skin-id="${sk.id}" ${(!owned && !canBuy) ? 'disabled' : ''}>${btnTxt}</button>
      </div>`;
    }).join('');
    skinShopGrid.querySelectorAll('[data-skin-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.skinId;
        if (SaveManager.hasSkin(sid)) {
          SaveManager.equipSkin(sid);
          SoundFX.coin();
        } else if (SaveManager.buySkin(sid)) {
          SoundFX.upgrade();
        }
        syncWalletAndUpgradesUI();
        syncLobbySummary();
        renderMenuPreviews();
      });
    });
    for (const sk of TANK_SKINS) {
      drawTankIconCanvas(document.getElementById(`skin-prev-${sk.id}`), selectedTankP1, 1, -Math.PI / 6, sk);
    }
  }

  function syncLobbySummary() {
    const cls = TANK_CLASSES[selectedTankP1];
    const eqSkin = SaveManager.getEquippedSkin();
    const mapLabel = selectedMapId === 'random' ? '🎲 Ngẫu Nhiên' : (autoRandomMap ? `🎲 Auto (${MAPS[selectedMapId].name})` : MAPS[selectedMapId].name);
    const fmtLbl = matchFormat > 1 ? `Bo${matchFormat}` : '1 Ván';
    tabAiSub.textContent = `${AI_PRESETS[aiDiff].label} · ${fmtLbl}`;
    tabPvpSub.textContent = Net.connected ? `BT: ${Net.role.toUpperCase()} (${Net.rttMs}ms)` : `${TANK_CLASSES[selectedTankP1].name} vs ${TANK_CLASSES[selectedTankP2].name}`;

    navSubTankEl.textContent = mode === 'pvp' ? `${cls.name} / ${TANK_CLASSES[selectedTankP2].name}` : cls.name;
    if (navSubSkinEl) navSubSkinEl.textContent = `${eqSkin.name} · ${(SaveManager.data.ownedSkins || []).length}/${TANK_SKINS.length}`;
    navSubMapEl.textContent = mapLabel;
    if (btnAutoRandMap && autoRandMapVal) {
      btnAutoRandMap.classList.toggle('on', autoRandomMap || selectedMapId === 'random');
      autoRandMapVal.textContent = (autoRandomMap || selectedMapId === 'random') ? 'BẬT' : 'TẮT';
    }
    navSubModeEl.textContent = Net.connected ? `BT ${Net.role.toUpperCase()}` : AI_PRESETS[aiDiff].label;

    lobbyTankRole.textContent = eqSkin.id !== 'default' ? `CHIẾN XA P1 · SKIN ${eqSkin.name.toUpperCase()}` : `CHIẾN XA P1 · ${cls.role.toUpperCase()}`;
    lobbyTankName.textContent = cls.name;
    lobbyTankSp.textContent = `★ ${cls.spDesc}`;
    lobbyBarHp.style.width = `${cls.bars.hp}%`;
    lobbyBarSpd.style.width = `${cls.bars.spd}%`;
    lobbyBarAtk.style.width = `${cls.bars.atk}%`;
    drawTankIconCanvas(document.getElementById('lobby-tank-canvas'), selectedTankP1, 1, -Math.PI / 5, eqSkin);
  }

  function syncHangarSelectionUI() {
    const activeId = hangarEditingPlayer === 1 ? selectedTankP1 : selectedTankP2;
    hangarTabP1.classList.toggle('active', hangarEditingPlayer === 1);
    hangarTabP2.classList.toggle('active', hangarEditingPlayer === 2);
    document.querySelectorAll('#tank-selector .tank-card').forEach(c => {
      c.classList.toggle('selected', c.dataset.tank === activeId);
    });
    renderMenuPreviews();
  }

  function drawTankIconCanvas(cv, classId, playerId, rot = -Math.PI / 6, skinOverride = null) {
    if (!cv) return;
    const c = cv.getContext('2d'), w = cv.width, h = cv.height;
    c.clearRect(0, 0, w, h);
    const cls = TANK_CLASSES[classId] || TANK_CLASSES.vanguard;
    const baseSkin = playerId === 1 ? cls.p1 : cls.p2;
    const useSk = skinOverride && skinOverride.id !== 'default' && skinOverride.body;
    const bodyImg = sprites[useSk ? skinOverride.body : baseSkin.body];
    const barrelImg = useSk ? (skinOverride.gun ? sprites[skinOverride.gun] : null) : sprites[baseSkin.barrel];
    const trackImg = sprites.track_a;
    const hasTracks = useSk ? (skinOverride.hasTracks !== false) : true;
    const pivY = useSk ? (skinOverride.pivotY || 0.72) : 0.72;
    const bSc = useSk ? (skinOverride.bodyScale || cls.bodyScale) : cls.bodyScale;
    const gSc = useSk ? (skinOverride.barrelScale || cls.barrelScale) : cls.barrelScale;

    c.save(); c.translate(w / 2, h / 2 + 2); c.rotate(rot);
    const scale = (w / 72) * bSc * 0.84;
    if (bodyImg) {
      const bw = bodyImg.width * scale, bh = bodyImg.height * scale;
      if (hasTracks && trackImg) {
        const tw = trackImg.width * scale * 0.92, th = trackImg.height * scale * 0.88;
        c.drawImage(trackImg, -bw * 0.41 - tw / 2, -th / 2, tw, th);
        c.drawImage(trackImg,  bw * 0.41 - tw / 2, -th / 2, tw, th);
      }
      c.drawImage(bodyImg, -bw / 2, -bh / 2, bw, bh);
    } else { c.fillStyle = baseSkin.dark; c.strokeStyle = baseSkin.color; c.lineWidth = 2; c.fillRect(-14, -18, 28, 36); c.strokeRect(-14, -18, 28, 36); }
    if (barrelImg) {
      const bScale = (w / 72) * gSc * 0.84;
      const tw = barrelImg.width * bScale, th = barrelImg.height * bScale;
      c.drawImage(barrelImg, -tw / 2, -th * pivY, tw, th);
    }
    c.restore();
  }

  function drawMapThumb(cv, mapId) {
    if (!cv) return;
    const c = cv.getContext('2d'), mapDef = MAPS[mapId];
    const sx = cv.width / WORLD_W, sy = cv.height / WORLD_H;
    const bgMap = { grass: '#3d8b41', sand: '#c8ab73', cyber: '#0b1324', arctic: '#bfdbfe', volcano: '#231418' };
    c.fillStyle = bgMap[mapDef.biome] || '#0b1324';
    c.fillRect(0, 0, cv.width, cv.height);
    const texMap = { grass: 'ground_grass', sand: 'ground_sand', cyber: 'ground_cyber', arctic: 'ground_arctic', volcano: 'ground_volcano' };
    const bgTex = sprites[texMap[mapDef.biome]];
    if (bgTex) {
      c.drawImage(bgTex, 0, 0, cv.width, cv.height);
      if (mapDef.biome === 'volcano') { c.fillStyle = 'rgba(18, 9, 10, 0.55)'; c.fillRect(0, 0, cv.width, cv.height); }
      else if (mapDef.biome === 'grass') { c.fillStyle = 'rgba(6, 18, 10, 0.25)'; c.fillRect(0, 0, cv.width, cv.height); }
    }
    if (mapDef.biome === 'grass' || mapDef.biome === 'sand') {
      c.fillStyle = mapDef.biome === 'grass' ? 'rgba(30,41,59,0.5)' : 'rgba(120,82,36,0.4)';
      c.fillRect(0, cv.height * 0.44, cv.width, cv.height * 0.12);
      c.fillRect(cv.width * 0.46, 0, cv.width * 0.08, cv.height);
    } else if (mapDef.biome === 'arctic' && mapDef.iceZones) {
      c.fillStyle = 'rgba(34,211,238,0.55)';
      for (const iz of mapDef.iceZones) c.fillRect(iz.x * sx, iz.y * sy, iz.w * sx, iz.h * sy);
    } else if (mapDef.biome === 'volcano' && mapDef.portals) {
      c.strokeStyle = 'rgba(249,115,22,0.75)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, 12); c.lineTo(cv.width, cv.height - 12); c.moveTo(0, cv.height - 12); c.lineTo(cv.width, 12); c.stroke();
      for (const pt of mapDef.portals) {
        c.fillStyle = pt.color; c.beginPath(); c.arc(pt.x * sx, pt.y * sy, 5, 0, Math.PI * 2); c.fill();
      }
    } else {
      c.strokeStyle = 'rgba(34,211,238,0.55)'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(cv.width / 2, cv.height / 2, 20, 0, Math.PI * 2); c.stroke();
    }
    c.fillStyle = mapDef.biome === 'cyber' ? 'rgba(129,140,248,0.45)' : 'rgba(22,101,52,0.75)';
    for (const z of mapDef.stealthZones) c.fillRect(z.x * sx, z.y * sy, z.w * sx, z.h * sy);
    c.fillStyle = '#334155'; for (const w of mapDef.walls) c.fillRect(w.x * sx, w.y * sy, w.w * sx, w.h * sy);
    c.fillStyle = '#f59e0b'; for (const b of mapDef.barricades) c.fillRect(b.x * sx, b.y * sy, b.w * sx, b.h * sy);
    c.fillStyle = '#ef4444'; for (const eb of mapDef.explosiveBarrels) { c.beginPath(); c.arc(eb.x * sx, eb.y * sy, 3, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#38bdf8'; c.beginPath(); c.arc(mapDef.spawns[0].x * sx, mapDef.spawns[0].y * sy, 4.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f97316'; c.beginPath(); c.arc(mapDef.spawns[1].x * sx, mapDef.spawns[1].y * sy, 4.5, 0, Math.PI * 2); c.fill();
  }

  function renderMenuPreviews() {
    for (const id of Object.keys(TANK_CLASSES)) {
      drawTankIconCanvas(document.getElementById(`preview-${id}`), id, hangarEditingPlayer);
    }
    for (const id of Object.keys(MAPS)) drawMapThumb(document.getElementById(`thumb-${id}`), id);
    const randCv = document.getElementById('thumb-random');
    if (randCv) {
      const c = randCv.getContext('2d'), w = randCv.width, h = randCv.height;
      const g = c.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#0f172a'); g.addColorStop(0.5, '#1e1b4b'); g.addColorStop(1, '#082f49');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      const texKeys = ['ground_grass', 'ground_sand', 'ground_cyber', 'ground_arctic', 'ground_volcano'];
      const sliceW = w / texKeys.length;
      texKeys.forEach((k, idx) => {
        if (sprites[k]) { c.save(); c.globalAlpha = 0.55; c.drawImage(sprites[k], idx * sliceW, 0, sliceW, h); c.restore(); }
      });
      c.fillStyle = 'rgba(7,12,22,0.45)'; c.fillRect(0, 0, w, h);
      c.font = '900 34px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#38bdf8';
      c.fillText('🎲 ?', w / 2, h / 2 + 12);
    }
    renderSkinShopUI();
    syncLobbySummary();
    if (tanks.length >= 1) drawTankIconCanvas(document.getElementById('hud-p1-icon'), tanks[0].classId, 1, -Math.PI / 6, SaveManager.getEquippedSkin());
    const enemyIconTank = mode === '2v2' ? tanks[2] : tanks[1];
    if (enemyIconTank && !isWaveMode()) drawTankIconCanvas(document.getElementById('hud-p2-icon'), enemyIconTank.classId, 2);
  }

  function loop(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.05, (ts - lastTime) / 1000);
    lastTime = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // ================= INPUT & BRAWL-STARS TOUCH LISTENERS =================
  const joyZone = document.getElementById('joystick-zone');
  const joyKnob = document.getElementById('joystick-knob');
  let joyPointerId = null;

  function resetAllInputs() {
    keys.clear();
    mouse.leftDown = false; mouse.rightDown = false;
    touchInput.active = false; touchInput.dx = 0; touchInput.dy = 0;
    touchInput.fire = false; touchInput.special = false; touchInput.dash = false; touchInput.shield = false;
    touchAim.active = false; touchAim.skill = null;
    joyPointerId = null;
    joyKnob.style.transform = 'translate(0px, 0px)';
  }
  window.addEventListener('blur', resetAllInputs);
  document.addEventListener('visibilitychange', () => { if (document.hidden) resetAllInputs(); });

  function updateMouseCoords(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * WORLD_W;
    mouse.y = ((e.clientY - rect.top) / rect.height) * WORLD_H;
  }
  canvas.addEventListener('mousemove', e => { updateMouseCoords(e); mouse.inside = true; mouse.lastMoveAt = elapsedTime; });
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; mouse.leftDown = false; mouse.rightDown = false; });
  canvas.addEventListener('mousedown', e => {
    if (phase !== 'playing') return;
    updateMouseCoords(e); mouse.inside = true; mouse.lastMoveAt = elapsedTime;
    mobaControls.classList.add('kbd-fade');
    if (e.button === 0) mouse.leftDown = true;
    if (e.button === 2) mouse.rightDown = true;
  });
  window.addEventListener('mouseup', e => { if (e.button === 0) mouse.leftDown = false; if (e.button === 2) mouse.rightDown = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  window.addEventListener('keydown', e => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    mobaControls.classList.add('kbd-fade'); mobaControls.classList.remove('idle');

    if (e.code === 'Escape' && !e.repeat) {
      if (phase === 'playing') pauseGame();
      else if (phase === 'paused') resumeGame();
      else if (phase === 'menu') switchMenuScreen('lobby');
      return;
    }
    if (phase === 'playing' && !e.repeat && ['Digit1','Digit2','Digit3','Digit4'].includes(e.code)) {
      const idx = Number(e.code.replace('Digit', '')) - 1;
      const myT = isNetClient() && tanks[1] ? tanks[1] : tanks[0];
      if (EMOTES[idx]) triggerTankEmote(myT, EMOTES[idx]);
    }
    if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
      if (phase === 'menu' && document.getElementById('screen-lobby').classList.contains('active')) startNewMatch();
      else if (phase === 'over' && gameOverLockout <= 0) startNewMatch();
    }
  });
  window.addEventListener('keyup', e => keys.delete(e.code));

  // Virtual Joystick
  function updateJoystick(cx0, cy0) {
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2, maxR = rect.width / 2 - 22;
    let dx = cx0 - cx, dy = cy0 - cy, d = Math.hypot(dx, dy);
    if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    touchInput.dx = dx / maxR; touchInput.dy = dy / maxR;
  }
  joyZone.addEventListener('pointerdown', e => {
    e.preventDefault(); joyPointerId = e.pointerId; joyZone.setPointerCapture(e.pointerId);
    touchInput.active = true; mobaControls.classList.remove('idle', 'kbd-fade');
    updateJoystick(e.clientX, e.clientY);
  });
  joyZone.addEventListener('pointermove', e => { if (e.pointerId === joyPointerId) updateJoystick(e.clientX, e.clientY); });
  function resetJoystick(e) {
    if (e.pointerId !== joyPointerId) return;
    joyPointerId = null; touchInput.active = false; touchInput.dx = 0; touchInput.dy = 0;
    joyKnob.style.transform = 'translate(0px, 0px)'; mobaControls.classList.add('idle');
  }
  joyZone.addEventListener('pointerup', resetJoystick);
  joyZone.addEventListener('pointercancel', resetJoystick);

  // Skill Buttons with Brawl-Stars Drag-to-Aim on Fire & Special
  document.querySelectorAll('.skill-btn').forEach(btn => {
    const sk = btn.dataset.skill;
    const isAimable = (sk === 'fire' || sk === 'special');
    let activePid = null, startX = 0, startY = 0, dragged = false;

    btn.addEventListener('pointerdown', e => {
      e.preventDefault(); activePid = e.pointerId; startX = e.clientX; startY = e.clientY; dragged = false;
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      mobaControls.classList.remove('idle', 'kbd-fade');
      if (!isAimable) touchInput[sk] = true;
    });
    btn.addEventListener('pointermove', e => {
      if (!isAimable || e.pointerId !== activePid) return;
      const dx = e.clientX - startX, dy = e.clientY - startY;
      if (Math.hypot(dx, dy) > 14) {
        dragged = true;
        btn.classList.add('aiming');
        touchAim.active = true; touchAim.skill = sk; touchAim.angle = Math.atan2(dy, dx);
      }
    });
    const off = e => {
      if (activePid !== null && e.pointerId !== activePid) return;
      activePid = null;
      btn.classList.remove('aiming');
      if (isAimable) {
        if (dragged) {
          if (sk === 'fire') { touchAim.releaseFire = true; touchAim.releaseAngle = touchAim.angle; }
          else               { touchAim.releaseSpecial = true; touchAim.releaseAngle = touchAim.angle; }
        } else {
          // Quick tap fires with Smart Auto-Aim!
          touchInput[sk] = true;
          setTimeout(() => { touchInput[sk] = false; }, 90);
        }
        touchAim.active = false; touchAim.skill = null;
      } else {
        touchInput[sk] = false;
      }
    };
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
  });

  // ================= UI EVENT WIRING =================
  document.querySelectorAll('[data-goto]').forEach(el => el.addEventListener('click', () => switchMenuScreen(el.dataset.goto)));

  const pvpQuickTip = document.getElementById('pvp-quick-tip');
  document.querySelectorAll('.mode-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      mode = tab.dataset.mode;
      document.querySelectorAll('.mode-tab').forEach(t => t.classList.toggle('selected', t === tab));
      if (pvpQuickTip) pvpQuickTip.style.display = mode === 'pvp' ? 'block' : 'none';
      syncLobbySummary();
    });
  });

  hangarTabP1.addEventListener('click', () => { hangarEditingPlayer = 1; syncHangarSelectionUI(); });
  hangarTabP2.addEventListener('click', () => { hangarEditingPlayer = 2; syncHangarSelectionUI(); });

  btnUnlockRicochet.addEventListener('click', e => {
    e.stopPropagation();
    if (SaveManager.unlockTank('ricochet')) {
      SoundFX.upgrade();
      if (hangarEditingPlayer === 1) selectedTankP1 = 'ricochet'; else selectedTankP2 = 'ricochet';
      syncWalletAndUpgradesUI();
      syncHangarSelectionUI();
    } else {
      SoundFX.playTone(180, 120, 0.16, 'sawtooth', 0.08);
      showCombatBanner('🪙 CHƯA ĐỦ 100 XU ĐỂ MỞ KHÓA!', '#f59e0b');
    }
  });

  document.querySelectorAll('#tank-selector .tank-card').forEach(card => {
    card.addEventListener('click', () => {
      const id = card.dataset.tank;
      if (!SaveManager.isUnlocked(id)) {
        SoundFX.playTone(180, 120, 0.14, 'sawtooth', 0.08);
        return;
      }
      if (hangarEditingPlayer === 1) { selectedTankP1 = id; SaveManager.setPref('tankP1', id); }
      else { selectedTankP2 = id; SaveManager.setPref('tankP2', id); }
      syncHangarSelectionUI();
    });
  });

  document.querySelectorAll('[data-upg]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (SaveManager.buyUpgrade(btn.dataset.upg)) {
        SoundFX.upgrade();
        syncWalletAndUpgradesUI();
      }
    });
  });

  document.querySelectorAll('[data-map]').forEach(card => {
    card.addEventListener('click', () => {
      selectedMapId = card.dataset.map;
      autoRandomMap = (selectedMapId === 'random');
      SaveManager.setPref('mapId', selectedMapId);
      SaveManager.setPref('autoRandomMap', autoRandomMap);
      document.querySelectorAll('[data-map]').forEach(c => c.classList.toggle('selected', c === card));
      rollActiveMap(); buildArena(); syncLobbySummary();
    });
  });

  if (btnAutoRandMap) {
    btnAutoRandMap.addEventListener('click', () => {
      autoRandomMap = !autoRandomMap;
      if (autoRandomMap && selectedMapId !== 'random') selectedMapId = 'random';
      else if (!autoRandomMap && selectedMapId === 'random') selectedMapId = activeMapId || 'grassland';
      SaveManager.setPref('autoRandomMap', autoRandomMap);
      SaveManager.setPref('mapId', selectedMapId);
      document.querySelectorAll('[data-map]').forEach(c => c.classList.toggle('selected', c.dataset.map === selectedMapId));
      syncLobbySummary();
    });
  }

  document.querySelectorAll('[data-diff]').forEach(btn => {
    btn.addEventListener('click', () => {
      aiDiff = btn.dataset.diff;
      SaveManager.setPref('aiDiff', aiDiff);
      document.querySelectorAll('[data-diff]').forEach(b => b.classList.toggle('selected', b === btn));
      syncLobbySummary();
    });
  });

  document.querySelectorAll('[data-format]').forEach(btn => {
    btn.addEventListener('click', () => {
      matchFormat = Number(btn.dataset.format);
      SaveManager.setPref('matchFormat', matchFormat);
      document.querySelectorAll('[data-format]').forEach(b => b.classList.toggle('selected', b === btn));
      syncLobbySummary();
    });
  });

  function syncSettingsUI() {
    const aimMap = {
      smart: { hud: 'Ngắm: Thông minh', val: 'Thông minh', on: true },
      auto:  { hud: 'Ngắm: Tự động',    val: 'Tự động',    on: true },
      manual:{ hud: 'Ngắm: Hướng chạy', val: 'Hướng chạy', on: false }
    }[aimMode];
    btnAimMode.textContent = aimMap.hud; btnAimMode.classList.toggle('active', aimMap.on);
    menuAimVal.textContent = aimMap.val; menuAimToggle.classList.toggle('on', aimMap.on);

    btnAutoFire.textContent = autoFireEnabled ? 'Tự bắn: BẬT' : 'Tự bắn: TẮT';
    btnAutoFire.classList.toggle('active', autoFireEnabled);
    menuAutofireVal.textContent = autoFireEnabled ? 'BẬT' : 'TẮT';
    menuAutofireToggle.classList.toggle('on', autoFireEnabled);

    btnSound.textContent = SoundFX.sfxEnabled ? '🔊' : '🔇';
    menuSoundVal.textContent = SoundFX.sfxEnabled ? 'BẬT' : 'TẮT';
    menuSoundToggle.classList.toggle('on', SoundFX.sfxEnabled);

    btnBgm.classList.toggle('active', SoundFX.bgmEnabled);
    menuBgmVal.textContent = SoundFX.bgmEnabled ? 'BẬT' : 'TẮT';
    menuBgmToggle.classList.toggle('on', SoundFX.bgmEnabled);
  }

  function cycleAim() { aimMode = aimMode === 'smart' ? 'auto' : (aimMode === 'auto' ? 'manual' : 'smart'); SaveManager.setPref('aimMode', aimMode); syncSettingsUI(); }
  function toggleAutoFire() { autoFireEnabled = !autoFireEnabled; SaveManager.setPref('autoFire', autoFireEnabled); syncSettingsUI(); }
  function toggleSound() { SoundFX.sfxEnabled = !SoundFX.sfxEnabled; SaveManager.setPref('sfxEnabled', SoundFX.sfxEnabled); syncSettingsUI(); }
  function toggleBgm() { SoundFX.setBGM(!SoundFX.bgmEnabled); SaveManager.setPref('bgmEnabled', SoundFX.bgmEnabled); syncSettingsUI(); }

  // Fullscreen & Web-only APK Download link
  function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen();
      else document.exitFullscreen();
    } catch (_) {}
  }
  const btnFs = document.getElementById('btn-fullscreen');
  const btnHudFs = document.getElementById('btn-hud-fs');
  const btnDlApk = document.getElementById('btn-dl-apk');
  if (btnFs) btnFs.addEventListener('click', toggleFullscreen);
  if (btnHudFs) btnHudFs.addEventListener('click', toggleFullscreen);
  if (Net.hasNativeAndroidBT() || (window.AndroidTankOTA && typeof window.AndroidTankOTA.checkAndUpdate === 'function')) {
    if (btnDlApk) btnDlApk.style.display = 'none';
    if (btnFs) btnFs.style.display = 'none';
    if (btnHudFs) btnHudFs.style.display = 'none';
  }

  // Online 1v1 Room Code (WebRTC P2P) wiring
  const onlineRoomInput = document.getElementById('online-room-input');
  const onlineStatusEl = document.getElementById('online-status-line');
  const btnOnlineCopy = document.getElementById('btn-online-copy');
  const btnOnlineHost = document.getElementById('btn-online-host');
  const btnOnlineJoin = document.getElementById('btn-online-join');

  function selectPvpModeUI() {
    mode = 'pvp';
    document.querySelectorAll('.mode-tab').forEach(t => t.classList.toggle('selected', t.dataset.mode === 'pvp'));
    if (pvpQuickTip) pvpQuickTip.style.display = 'block';
    syncLobbySummary();
  }

  if (btnOnlineHost) {
    btnOnlineHost.addEventListener('click', async () => {
      selectPvpModeUI();
      onlineStatusEl.innerHTML = '<b>Online P2P:</b> Đang khởi tạo phòng...';
      const res = await Net.hostOnlineRoom(msg => { onlineStatusEl.innerHTML = `<b>Online P2P:</b> ${msg}`; });
      if (res.ok) {
        onlineRoomInput.value = res.code;
        btnOnlineCopy.style.display = 'inline-block';
        onlineStatusEl.innerHTML = `<b>Phòng ${res.code} đã sẵn sàng!</b> Gửi mã <b>${res.code}</b> cho bạn bè rồi quay về Sảnh bấm <b>VÀO TRẬN NGAY</b> khi họ vào.`;
      } else {
        onlineStatusEl.innerHTML = `<b>Online P2P:</b> ${res.msg}`;
      }
    });
  }
  if (btnOnlineJoin) {
    btnOnlineJoin.addEventListener('click', async () => {
      selectPvpModeUI();
      const code = onlineRoomInput ? onlineRoomInput.value : '';
      onlineStatusEl.innerHTML = '<b>Online P2P:</b> Đang kết nối phòng...';
      const res = await Net.joinOnlineRoom(code, msg => { onlineStatusEl.innerHTML = `<b>Online P2P:</b> ${msg}`; });
      onlineStatusEl.innerHTML = `<b>Online P2P:</b> ${res.msg}`;
    });
  }
  if (btnOnlineCopy) {
    btnOnlineCopy.addEventListener('click', () => {
      const code = Net.roomCode || (onlineRoomInput && onlineRoomInput.value) || '';
      if (!code) return;
      try { navigator.clipboard.writeText(code); } catch (_) {}
      onlineStatusEl.innerHTML = `<b>Online P2P:</b> Đã copy mã phòng <b>${code}</b>! Gửi cho bạn bè để cùng vào đấu 1v1.`;
    });
  }

  btnAimMode.addEventListener('click', cycleAim); menuAimToggle.addEventListener('click', cycleAim);
  btnAutoFire.addEventListener('click', toggleAutoFire); menuAutofireToggle.addEventListener('click', toggleAutoFire);
  btnSound.addEventListener('click', toggleSound); menuSoundToggle.addEventListener('click', toggleSound);
  btnBgm.addEventListener('click', toggleBgm); menuBgmToggle.addEventListener('click', toggleBgm);

  // Bluetooth Multiplayer Panel Events
  Net.onStatusChange = st => {
    btRoleHostBtn.classList.toggle('selected', st.role === 'host');
    btRoleClientBtn.classList.toggle('selected', st.role === 'client');
    if (st.connected) {
      const rttTxt = st.rttMs > 0 ? ` · ${st.rttMs}ms` : '';
      lobbyBtBadge.textContent = `📡 BT: ${st.role.toUpperCase()}${rttTxt}`;
      btStatusEl.innerHTML = `<b>Đã kết nối (${st.transport.toUpperCase()}):</b> Vai trò <b>${st.role.toUpperCase()}</b> · Đối thủ: <b>${st.peerName || 'Đang chờ'}</b>${rttTxt}`;
    } else {
      lobbyBtBadge.textContent = '📡 BT: Chưa nối';
      btStatusEl.innerHTML = '<b>Trạng thái:</b> Chưa kết nối. Hỗ trợ Web Bluetooth BLE UART, Capacitor Android Bluetooth SPP (<code>window.TankNetBridge</code>), hoặc test ngay bằng 2 Tab!';
    }
    syncLobbySummary();
  };

  btRoleHostBtn.addEventListener('click', () => Net.setRole('host'));
  btRoleClientBtn.addEventListener('click', () => Net.setRole('client'));
  const btDeviceListEl = document.getElementById('bt-device-list');
  document.getElementById('btn-bt-scan').addEventListener('click', async () => {
    btDeviceListEl.innerHTML = '';
    if (Net.hasNativeAndroidBT()) {
      mode = 'pvp';
      document.querySelectorAll('.mode-tab').forEach(t => t.classList.toggle('selected', t.dataset.mode === 'pvp'));
      syncLobbySummary();
      if (Net.role === 'host') {
        const res = Net.startAndroidHost();
        btStatusEl.innerHTML = `<b>Bluetooth Android (Host):</b> ${res.msg}`;
      } else {
        const list = Net.getAndroidPairedDevices();
        if (!list.length) {
          btStatusEl.innerHTML = '<b>Bluetooth Android (Client):</b> Chưa thấy thiết bị nào đã ghép đôi. Hãy bật Bluetooth & ghép đôi 2 điện thoại trong Cài đặt Android trước, rồi bấm lại nút này!';
          return;
        }
        btStatusEl.innerHTML = '<b>Bluetooth Android (Client):</b> Chọn điện thoại Chủ phòng (Host) bên trên để kết nối:';
        for (const dev of list) {
          const b = document.createElement('button');
          b.className = 'bt-btn';
          b.textContent = `📱 ${dev.name || 'Thiết bị'} (${dev.address.slice(-5)})`;
          b.addEventListener('click', () => {
            const r = Net.connectAndroidDevice(dev.address, dev.name);
            btStatusEl.innerHTML = `<b>Bluetooth Android:</b> ${r.msg}`;
          });
          btDeviceListEl.appendChild(b);
        }
      }
      return;
    }

    btStatusEl.innerHTML = '<b>Bluetooth:</b> Đang mở danh sách thiết bị BLE...';
    const res = await Net.connectWebBluetooth();
    if (!res.ok) btStatusEl.innerHTML = `<b>Bluetooth:</b> ${res.msg}`;
    else { mode = 'pvp'; document.querySelectorAll('.mode-tab').forEach(t => t.classList.toggle('selected', t.dataset.mode === 'pvp')); syncLobbySummary(); }
  });
  const btnBtTab = document.getElementById('btn-bt-tab');
  // Hide desktop-only 2-Tab simulator inside the Production Android APK
  if (btnBtTab && Net.hasNativeAndroidBT()) {
    btnBtTab.style.display = 'none';
  }
  btnBtTab.addEventListener('click', () => {
    const res = Net.connectTabBridge(Net.role);
    mode = 'pvp';
    document.querySelectorAll('.mode-tab').forEach(t => t.classList.toggle('selected', t.dataset.mode === 'pvp'));
    btStatusEl.innerHTML = `<b>Bluetooth Bridge (2-Tab Test):</b> ${res.msg}`;
    syncLobbySummary();
  });
  document.getElementById('btn-bt-disconnect').addEventListener('click', () => Net.disconnect());

  const btnEmote = document.getElementById('btn-emote');
  if (btnEmote) {
    btnEmote.addEventListener('click', () => {
      const myT = isNetClient() && tanks[1] ? tanks[1] : tanks[0];
      triggerTankEmote(myT, EMOTES[emoteCycleIdx % EMOTES.length]);
      emoteCycleIdx++;
    });
  }

  document.getElementById('btn-start').addEventListener('click', startNewMatch);
  document.getElementById('btn-rematch').addEventListener('click', startNewMatch);
  document.getElementById('btn-over-menu').addEventListener('click', () => openMenu('lobby'));
  document.getElementById('btn-pause').addEventListener('click', pauseGame);
  document.getElementById('btn-resume').addEventListener('click', resumeGame);
  document.getElementById('btn-pause-restart').addEventListener('click', startNewMatch);
  document.getElementById('btn-pause-lobby').addEventListener('click', () => openMenu('lobby'));
  document.getElementById('btn-dismiss-landscape').addEventListener('click', () => document.getElementById('landscape-hint').classList.add('dismissed'));

  btnHudToggle.addEventListener('click', () => {
    hudControlsVisible = !hudControlsVisible;
    mobaControls.classList.toggle('hidden', !hudControlsVisible);
    btnHudToggle.textContent = hudControlsVisible ? 'Ẩn nút' : 'Hiện nút';
  });

  // ================= BOOT =================
  document.querySelectorAll('[data-map]').forEach(c => c.classList.toggle('selected', c.dataset.map === selectedMapId));
  document.querySelectorAll('[data-diff]').forEach(b => b.classList.toggle('selected', b.dataset.diff === aiDiff));
  document.querySelectorAll('[data-format]').forEach(b => b.classList.toggle('selected', Number(b.dataset.format) === matchFormat));
  syncSettingsUI();
  syncWalletAndUpgradesUI();
  syncHangarSelectionUI();
  resetRound();
  renderMenuPreviews();
  loadSprites(() => { buildArenaBackground(MAPS[activeMapId] || MAPS.grassland); renderMenuPreviews(); });
  requestAnimationFrame(loop);
})();
