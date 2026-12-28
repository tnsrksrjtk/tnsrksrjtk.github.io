/* 동구 아케이드 — 게임 22: ⚾ 동구 홈런 더비 (64강 토너먼트 · 3아웃 공수교대 · 주자 진루 · 5점 선취제) [hr2]
   타자 홈런 더비 · 투수의 마구(직구·커브·슬라이더·포크볼·체인지업) 읽기 · 코스 조준 · 풀스윙
   - 실제 주자(베이스 러너) 진루: 1루타 1루 · 2루타 2루 · 3루타 3루 · 홈런은 타자+모든 주자 홈인(만루홈런 4점!)
   - 홈을 밟을 때마다 1점 — 3아웃 전까지 공격, 5점을 먼저 채우면 즉시 라운드 승리 → 승리 세리머니
   - 3아웃이 되면 게임오버가 아니라 공수교대: 마구 스트라이크의 투구 시스템(당점 패드·구종·코스 조준·파워·
     ① 제구력 → ② 스피드 2단계 게이지·투구 물리)으로 상대 AI 타자를 상대하는 투수(수비) 모드!
     수비에서도 3아웃을 잡으면 다시 타자(공격) 모드로 교체. 베이스(주자)·아웃은 공수교대 때마다 초기화
   - 내 점수(나 0/5)와 상대 AI 점수(상대 0/5) 경쟁 — 내가 5점 선착 = 다음 라운드, 상대가 5점 선착 = 탈락/재도전
   - 관중 반응: 안타·3루타 = 가볍게 뛰며 팔 들어 환호 + 환호성 · 홈런 = 열광(파도·양손·불꽃·조명·컨페티) + 큰 환호성
     · 투수 삼진 = 관중 환호 + 삼진 환호성 · 상대 AI의 안타·홈런 = 관중 숙연(아쉬움 탄식)
   - 64강 → 32강 → 16강 → 8강 → 4강 → 결승 토너먼트, 라운드가 오를수록 상대 투수 구속·변화구·상대 타자 능력이 강해진다
   - 타자는 단일 연결 리그(골반→몸통→어깨→팔꿈치→손→배트, 골반→무릎→발목)로 스윙해 몸이 끊기지 않는다 (수비 타격 장면도 동일 리그)
   - 결승 승리 시 트로피 우승 축하 화면, 패배 시 아쉬움 모션과 재도전 버튼 */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  var W = 900, H = 560;
  var TAU = Math.PI * 2;
  var BEST_KEY = 'best_homerun';
  var TARGET_SCORE = 5;         // 라운드 승리 목표 득점 (홈인 1점 × 5점 선취 — 나·상대 공통)
  var MAX_OUTS = 3;             // 3아웃 = 공수교대 (공격 3아웃 → 수비, 수비 3아웃 → 공격)

  /* ── 64강 토너먼트 라운드 ─────────────────────────────
     6라운드: 64강 → 32강 → 16강 → 8강 → 4강 → 결승.
     라운드가 오를수록 상대 투수의 구속이 오르고, 변화구 종류(구종 풀)가 늘어난다. */
  var ROUND_NAMES = ['64강', '32강', '16강', '8강', '4강', '결승'];
  var ROUND_TAGS = ['R64', 'R32', 'R16', 'R8', 'R4', 'FINAL'];
  var ROUNDS = [
    { opp: '상록 유니콘스', pitcher: '강민재', style: '신인 투수 · 직구 위주', pool: ['fastball', 'fastball', 'fastball', 'changeup'] },
    { opp: '청솔 타이거즈', pitcher: '박태윤', style: '2년차 · 커브를 장착', pool: ['fastball', 'fastball', 'fastball', 'changeup', 'curve'] },
    { opp: '은하 스톰', pitcher: '이도현', style: '중견 투수 · 슬라이더 장착', pool: ['fastball', 'fastball', 'changeup', 'curve', 'slider', 'slider'] },
    { opp: '화강 바이퍼스', pitcher: '최시우', style: '관록 · 포크볼과 슬라이더', pool: ['fastball', 'fastball', 'changeup', 'curve', 'slider', 'slider', 'fork'] },
    { opp: '흑룡 이글스', pitcher: '정우찬', style: '구속 155km 에이스', pool: ['fastball', 'fastball', 'fastball', 'changeup', 'curve', 'slider', 'slider', 'fork', 'fork'] },
    { opp: '전설 드래곤즈', pitcher: '강현우', style: '모든 구종을 다루는 최강 투수', pool: ['fastball', 'fastball', 'changeup', 'curve', 'slider', 'slider', 'fork', 'fork', 'changeup'] }
  ];
  function roundCfg(r) {
    var idx = clamp(r, 0, ROUNDS.length - 1);
    var def = ROUNDS[idx];
    return {
      round: idx, name: ROUND_NAMES[idx], tag: ROUND_TAGS[idx], opp: def.opp, pitcher: def.pitcher, style: def.style, pool: def.pool,
      kmhBonus: idx * 2.2,
      speedK: Math.max(0.44, Math.pow(0.955, idx)),
      breakMult: 1 + idx * 0.11,
      windup: Math.max(0.5, 0.8 - idx * 0.045),
      inZone: Math.min(0.96, 0.84 + idx * 0.02),
      final: idx >= ROUNDS.length - 1
    };
  }

  /* ── 구장 좌표 (포수 눈높이 시점) ───────────
     카메라가 포수 눈높이에 앉는다 — 마운드(450, 297) 너머의 투수와 날아오는 공,
     바로 앞 타자의 호쾌한 스윙이 한눈에 들어온다. 포수 뒷모습은 물러나고 홈플레이트(450, 502)는 눈 앞 */
  var WALL_Y = 150, WALL_B = 164;
  var WARN_Y = 181;                                    // 워닝트랙(담장 앞 흙 길) 경계 흰 선
  var ZONE = { x0: 412, x1: 488, y0: 332, y1: 426 };   // 76×94 — 더 아담하고 콤팩트한 스트라이크 존
  var ZCX = 450, ZCY = 379;
  var PLATE = { x: 450, y: 502 };
  var RELEASE = { x: 450, y: 254 };
  var MITT = { x: 508, y: 536 };                      // 화면 아래 오른쪽에 아주 낮게 물러난 포수 미트
  var MOUND = { x: 450, y: 297, rx: 50, ry: 12 };
  /* 내야 베이스 — 1·3루는 파울라인 위, 2루는 마운드 뒤 */
  var B1 = { x: 618, y: 362 }, B3 = { x: 282, y: 362 }, B2 = { x: 450, y: 252 };
  var HOME_DIRT = { x: 450, y: 524, rx: 198, ry: 60 };  // 홈 주변 흙 원(타석·포수석 포함)
  var ONDECK = { x: 168, y: 436, rx: 58, ry: 17 };      // 온덱 서클(3루 쪽 파울 지역)
  var BAT_S = 1.44;            // 타자 크기 배율 (키 ~148 → ~213px — 근육질 파워 히터)
  var PITCHER_S = 0.72;       // 먼 마운드 위 투수 크기 배율
  var RET_R = 11;            // 스윗스팟 원 반지름 (존 축소에 비례)
  var CONTACT_D = 29;        // 스윗스팟 중심과 공 중심의 최대 타격 거리
  var CONTACT_MS = 210;      // 타이밍 최대 오차(ms)
  var PERFECT_D = 7;         // PERFECT 판정 반경(px)
  var HR_Q = 0.66;           // 홈런 판정 q 임계값 (스윗스팟 원 안 + 타이밍이면 홈런이 시원하게 터지도록 조정)

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function easeOut(k) { k = clamp(k, 0, 1); return 1 - Math.pow(1 - k, 3); }
  function qb(a, c, b, t) { var u = 1 - t; return u * u * a + 2 * u * t * c + t * t * b; }
  function fmtMult(m) { return 'x' + (Math.round(m * 100) / 100); }
  function rr(c, x, y, w, h, r) {
    var q = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + q, y);
    c.arcTo(x + w, y, x + w, y + h, q);
    c.arcTo(x + w, y + h, x, y + h, q);
    c.arcTo(x, y + h, x, y, q);
    c.arcTo(x, y, x + w, y, q);
    c.closePath();
  }

  var MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  var SANS = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

  /* ── 구종 (실밥 회전 방향 spinAng · 회전 속도 · 휘어짐/낙차) ─────────
     spinAng: drawSeams에서 실밥이 흘러가는 화면 방향(회전한 프레임의 +y)
       0     = 아래로 (톱스핀)
       PI    = 위로   (백스핀)
       -PI/2 = 오른쪽으로
       +0.85 = 왼쪽 아래로
     breakX/breakY: 타자 앞(플레이트)에서 늦게 꺾이는 양(px, +x 오른쪽 · +y 아래) */
  var PITCH_ORDER = ['fastball', 'curve', 'slider', 'fork', 'changeup'];
  var PITCHES = {
    fastball: { id: 'fastball', name: '직구', color: '#ff5f6d', kmh: [147, 155], breakX: 0, breakY: -4.5, pow: 2.3, spinAng: Math.PI, spinSpd: 2.6, seamGap: 1.12,
      seam: '백스핀 · 실밥이 위로', desc: '빠르고 곧게! 살짝 떠오르는 듯한 포심' },
    curve: { id: 'curve', name: '커브', color: '#5aa9ff', kmh: [120, 130], breakX: -3, breakY: 27, pow: 2.5, spinAng: 0, spinSpd: 2.1, seamGap: 1.0,
      seam: '톱스핀 · 실밥이 아래로', desc: '높게 오다가 아래로 크게 휘며 떨어져요' },
    slider: { id: 'slider', name: '슬라이더', color: '#ffb23d', kmh: [132, 141], breakX: 22, breakY: 6, pow: 2.4, spinAng: -Math.PI / 2, spinSpd: 2.8, seamGap: 0.9,
      seam: '가로 회전 · 실밥이 오른쪽으로', desc: '빠르게 오른쪽으로 미끄러지며 떨어져요' },
    fork: { id: 'fork', name: '포크볼', color: '#c48bff', kmh: [129, 138], breakX: -1, breakY: 33, pow: 3.1, spinAng: 0, spinSpd: 3.6, seamGap: 0.66,
      seam: '빠른 톱스핀 · 홈 앞에서 뚝', desc: '직구처럼 오다가 홈 앞에서 뚝 떨어져요' },
    changeup: { id: 'changeup', name: '체인지업', color: '#56d98a', kmh: [124, 134], breakX: -11, breakY: 11.5, pow: 2.2, spinAng: 0.85, spinSpd: 1.3, seamGap: 1.38,
      seam: '느린 회전 · 왼쪽 아래로', desc: '느려서 타이밍을 뺏고 왼쪽으로 흐르며 떨어져요' }
  };

  /* ── 타격 판정 ─────────────────────────────────────────────
     errMs: 스윙한 순간과 공이 플레이트를 통과하는 순간의 차(ms, +면 늦음)
     d: 스윗스팟 중심 ↔ 공 중심 거리(px)
     q(0..1) = 타이밍 점수 50% + 코스 점수 50%.
       PERFECT 또는 q ≥ 0.66 → 홈런(타자+모든 주자 홈인)
       q ≥ 0.58 → 3루타(3루) · q ≥ 0.46 → 2루타(2루) · q ≥ 0.34 → 1루타(1루)
       q ≥ 0.24 → 약한 타구(땅볼 아웃 또는 파울) · 그 아래 → 빗맞은 파울, 접촉 자체를 못하면 헛스윙 */
  function judgeSwing(errMs, d) {
    var absErr = Math.abs(errMs);
    if (d > CONTACT_D || absErr > CONTACT_MS) {
      return { kind: 'miss', contact: false, errMs: errMs, d: d };
    }
    var tScore = clamp(1 - absErr / 260, 0, 1);
    var pScore = clamp(1 - d / CONTACT_D, 0, 1);
    var q = tScore * 0.5 + pScore * 0.5;
    var perfect = (d <= PERFECT_D && absErr <= 65);
    if (perfect || q >= HR_Q) {
      var dist = Math.round(clamp(118 + 28 * ((q - HR_Q) / (1 - HR_Q)), 116, 148) + rand(-3, 3));
      if (perfect) dist = Math.max(dist, 132);
      return { kind: 'hr', contact: true, grade: perfect ? 'PERFECT' : 'GREAT', dist: clamp(dist, 112, 152), q: q, errMs: errMs, d: d };
    }
    if (q >= 0.58) return { kind: 'triple', contact: true, grade: 'GREAT', q: q, errMs: errMs, d: d };
    if (q >= 0.46) return { kind: 'double', contact: true, grade: 'GOOD', q: q, errMs: errMs, d: d };
    if (q >= 0.34) return { kind: 'single', contact: true, grade: 'OK', q: q, errMs: errMs, d: d };
    if (q >= 0.24) {
      var foul = (absErr > 120) || (errMs < -90);
      return { kind: foul ? 'foul' : 'ground', contact: true, grade: 'WEAK', q: q, errMs: errMs, d: d };
    }
    return { kind: 'foul', contact: true, grade: 'MISS-HIT', q: q, errMs: errMs, d: d };
  }

  /* 타격 결과별 주자 진루 칸: 1루타 1루 · 2루타 2루 · 3루타 3루 · 홈런은 타자·주자 모두 홈인 */
  var HIT_ADV = { single: 1, double: 2, triple: 3, hr: 4 };
  var HIT_LABEL = { single: '1루타', double: '2루타', triple: '3루타', hr: '홈런' };
  var CONF_COLS = ['#ffd23d', '#ff5c6d', '#67e8f9', '#c084fc', '#7dff9a', '#fff6c4', '#ff9f1c', '#5aa9ff'];

  /* ════════════════════════════════════════════════════════════
     공수교대 — 투수(수비) 모드: 구 '마구 스트라이크'의 투구 물리·구종·조준·2단계 게이지 병합
     - 당점 패드(회전: 좌 커브·우 슬라이더·아래 포크볼·위 체인지업·중앙 포심 직구·대각 끝 ⚡번개 마구)
     - ① 제구력 게이지(중앙 기준선 = 완벽 제구) → ② 스피드 게이지(왼쪽 느리게 ↔ 오른쪽 빠르게) → 투구
     - 상대 AI 타자(makeBatter/judgePitch)가 헛스윙·루킹 삼진·볼넷·범타·안타·홈런으로 승부
     좌표는 이 무대(900×560)의 ZONE·RELEASE를 그대로 쓰고, 변화 폭만 무대 비율에 맞게 축소(PT_BREAK_K) */
  var PT_GAUGE = {
    SWEEP_T: 0.61, SWEEP_STEP: 0.03, SWEEP_MIN: 0.42, SPEED_STEP_MUL: 0.94, BOLT_MUL: 0.90,
    PERFECT: 0.075, GOOD: 0.28, WILD: 0.58, MAX_DEV: 15,
    SPEED_W_MAX: 1.05, SPEED_W_MIN: 0.70
  };
  var PT_BREAK_K = 0.60;   // 마구 스트라이크(960×600·존 65×70) 대비 이 무대(존 76×94·릴리스→홈 거리 짧음)에 맞춘 변화 폭 배율
  var PT_CORNER = 10.6;
  var PT_PITCHES = {
    fastball: { id: 'fastball', name: '포심 직구', color: '#ff9a5a', accent: '#fff3d0', fx: 'flame', baseT: 0.50, baseKmh: 156, late: 1.6,
      desc: '강속구! 거의 직진(살짝 뜸) — 가운데로 몰리면 장타 위험!' },
    slider: { id: 'slider', name: '슬라이더', color: '#ffe14d', accent: '#fffbe0', fx: 'blade', baseT: 0.60, baseKmh: 139, late: 2.7,
      desc: '오른쪽으로 크게 휘었다가 날카롭게 떨어지는 변화구.' },
    curve: { id: 'curve', name: '커브', color: '#5aa8ff', accent: '#d6f0ff', fx: 'arc', baseT: 0.78, baseKmh: 121, late: 3.1,
      desc: '왼쪽으로 크게 휘며 홈 앞에서 뚝 떨어지는 느린 변화구.' },
    fork: { id: 'fork', name: '포크볼', color: '#7dffa8', accent: '#e4ffec', fx: 'dive', baseT: 0.64, baseKmh: 131, late: 5.8,
      desc: '홈 앞에서 뚝 떨어지는 급강하 드롭볼 — 떨어지면 볼 위험!' },
    changeup: { id: 'changeup', name: '체인지업', color: '#ff9ad5', accent: '#ffe6f6', fx: 'fade', baseT: 0.74, baseKmh: 127, late: 2.6,
      desc: '느려서 타이밍을 빼앗는 완급구 — 살짝 떨어지며 흐른다.' }
  };
  var PT_ARCH = [
    { id: 'balanced', name: '균형형', desc: '무난한 타자 — 코너 변화구로 승부하세요.', eye: 0, contact: 0, power: 0, firstSwing: 0 },
    { id: 'power', name: '파워히터', desc: '가운데 직구·높은 공에 강해요! 변화구로 코너를 찌르세요.', eye: -0.05, contact: -0.05, power: 0.15, firstSwing: 0.03 },
    { id: 'contact', name: '교타자', desc: '공에 잘 맞혀요. 변화구와 코너 승부가 약점이에요.', eye: 0.0, contact: 0.11, power: -0.10, firstSwing: 0 },
    { id: 'eye', name: '선구안형', desc: '볼을 잘 골라요. 존 안 코너로 변화구를 던지세요.', eye: 0.15, contact: 0.02, power: -0.05, firstSwing: -0.05 },
    { id: 'first', name: '초구 공략형', desc: '첫 공부터 노려요. 초구 변화구·코너로 빼앗으세요.', eye: -0.04, contact: 0.02, power: 0.04, firstSwing: 0.15 },
    { id: 'chase', name: '변화구 약점형', desc: '변화구에 헛스윙이 많아요. 완급 조절로 삼진을 잡으세요.', eye: -0.07, contact: -0.04, power: 0.0, firstSwing: 0.02 }
  ];
  function ptClassifyPitch(spin) {
    var sx = spin.x, sy = spin.y;
    var mag = Math.sqrt(sx * sx + sy * sy);
    if (mag < 0.25) return 'fastball';
    if (Math.abs(sx) >= Math.abs(sy)) return sx > 0 ? 'slider' : 'curve';
    return sy > 0 ? 'fork' : 'changeup';
  }
  function ptPitchModel(spin, power) {
    var type = ptClassifyPitch(spin);
    var def = PT_PITCHES[type];
    var sx = spin.x, sy = spin.y;
    var bx = sx * 96;
    var vert = 0;
    if (sy > 0) vert += sy * 122; else vert += (-sy) * 52;
    if (sx > 0) vert += sx * 24; else if (sx < 0) vert += (-sx) * 48;
    var by = -10 + vert;
    var mag = Math.sqrt(sx * sx + sy * sy);
    var diag = Math.min(Math.abs(sx), Math.abs(sy));
    var bolt = (type !== 'fastball' && mag >= 0.90 && diag >= 0.42);
    if (bolt) { bx *= 1.12; by = -10 + (by + 10) * 1.12; }
    var rawBx = clamp(bx * 1.18, -158, 158);
    var rawBy = clamp(-10 + (by + 10) * 1.18, -34, 168);
    var pw = clamp(power, 20, 100);
    var T = def.baseT * (1.45 - 0.45 * (pw / 100));
    var kmh = Math.round(def.baseKmh * (0.78 + 0.22 * (pw / 100)));
    return {
      type: type, def: def, name: def.name, color: def.color, accent: def.accent || '#ffffff', fxStyle: def.fx || 'line',
      sx: sx, sy: sy, bx: clamp(rawBx * PT_BREAK_K, -100, 100), by: clamp(rawBy * PT_BREAK_K, -22, 86),
      jbx: rawBx, jby: rawBy, late: def.late, bolt: bolt, T: T, kmh: kmh, power: pw
    };
  }
  function ptBallPosAt(m, aim, u) {
    u = clamp(u, 0, 1);
    var e = Math.pow(u, m.late) - u;
    return {
      x: RELEASE.x + (aim.x - RELEASE.x) * u + m.bx * e,
      y: RELEASE.y + (aim.y - RELEASE.y) * u + m.by * e,
      r: 3.4 + 6.2 * Math.pow(u, 1.5)
    };
  }
  function ptGrade(p) {
    var e = Math.abs(p);
    if (e <= PT_GAUGE.PERFECT) return 'perfect';
    if (e <= PT_GAUGE.GOOD) return 'good';
    if (e < PT_GAUGE.WILD) return 'shake';
    return 'wild';
  }
  function ptGradeText(grade, live) {
    if (grade === 'perfect') return live ? '지금! 완벽 제구 구간!' : '완벽 제구!';
    if (grade === 'good') return live ? '양호 — 조금만 더!' : '양호';
    if (grade === 'shake') return live ? '흔들림 주의!' : '흔들림';
    return live ? '실투 위험!' : '실투!';
  }
  function ptGradeColor(grade) {
    return grade === 'perfect' ? '#9fffc4' : (grade === 'good' ? '#ffe27a' : (grade === 'shake' ? '#ffb15a' : '#ff8a8a'));
  }
  /* 실투 위치 (존 한가운데 몰림 또는 존 밖) */
  function ptWildSpot(kind, rnd) {
    rnd = rnd || Math.random;
    var zw = ZONE.x1 - ZONE.x0, zh = ZONE.y1 - ZONE.y0;
    if (kind === 'middle') return { x: ZCX + (rnd() - 0.5) * zw * 0.30, y: ZCY - 4 + (rnd() - 0.5) * zh * 0.26 };
    var side = Math.floor(rnd() * 3), dist = 10 + rnd() * 16;
    if (side === 0) return { x: ZONE.x0 - dist, y: ZONE.y0 + rnd() * zh };
    if (side === 1) return { x: ZONE.x1 + dist, y: ZONE.y0 + rnd() * zh };
    return { x: ZONE.x0 + rnd() * zw, y: ZONE.y1 + dist };
  }
  /* ① 제구력 게이지 오차(p: -1..+1, 0=중앙) → 제구 보정·변화 위력 배율 (마구 스트라이크와 동일 규칙) */
  function ptApplyControlGauge(p, rnd) {
    rnd = rnd || Math.random;
    var e = Math.abs(p), grade = ptGrade(p);
    var out = { p: p, err: e, grade: grade, dx: 0, dy: 0, wild: null, absFinal: null, breakMul: 1, msg: '', sub: '' };
    if (grade === 'perfect') { out.msg = '🎯 완벽 제구!'; out.sub = '제구 100% · 변화 각도 100%'; return out; }
    var kg = (PT_GAUGE.GOOD - PT_GAUGE.PERFECT) / (PT_GAUGE.WILD - PT_GAUGE.PERFECT);
    var k = clamp((e - PT_GAUGE.PERFECT) / (PT_GAUGE.WILD - PT_GAUGE.PERFECT), 0, 1);
    if (grade === 'good') {
      var u1 = k / kg;
      out.dx = p * 9 * u1; out.dy = 3 * u1; out.breakMul = 1 - 0.06 * u1;
      out.msg = '제구 성공'; out.sub = '살짝 흔들렸지만 괜찮아요';
      return out;
    }
    if (grade === 'shake') {
      var u2 = clamp((k - kg) / (1 - kg), 0, 1);
      out.dx = p * (9 + (PT_GAUGE.MAX_DEV - 9) * u2); out.dy = 3 + 3 * u2; out.breakMul = 0.94 - 0.30 * u2;
      out.msg = '⚠️ 제구 흔들림!'; out.sub = '제구가 흔들려 변화도 약해져요';
      return out;
    }
    out.wild = rnd() < 0.5 ? 'middle' : 'outside';
    out.breakMul = 0.50;
    out.absFinal = ptWildSpot(out.wild, rnd);
    if (out.wild === 'middle') { out.msg = '⚠️ 실투! 가운데 몰림!'; out.sub = '한가운데로 몰렸어요 — 장타 위험!'; }
    else { out.msg = '⚠️ 제구 흔들림!'; out.sub = '공이 존 밖으로 크게 빠졌어요!'; }
    return out;
  }
  /* ② 스피드 게이지(p: -1=왼쪽 느리게 .. +1=오른쪽 빠르게) → 구속·변화 위력 배율 */
  function ptApplySpeedGauge(p, baseKmh) {
    var v = clamp((clamp(p, -1, 1) + 1) / 2, 0, 1);
    var ratio = PT_GAUGE.SPEED_W_MIN + (PT_GAUGE.SPEED_W_MAX - PT_GAUGE.SPEED_W_MIN) * v;
    return {
      p: p, v: v, ratio: ratio,
      kmh: Math.round((baseKmh || 130) * ratio),
      speedMul: 1 / ratio,
      breakMul: 0.78 + 0.28 * v
    };
  }
  /* 두 게이지 결과를 합쳐 최종 투구 모델에 반영하고 상대 AI 타자 승부까지 미리 판정 */
  function ptFinalizePitch(m, g, count, batter, rnd) {
    rnd = rnd || Math.random;
    var ctrl = g.ctrlResult, spd = g.speedResult;
    var wild = ctrl.wild || null, grade = g.ctrlGrade;
    var breakMul = ctrl.breakMul * spd.breakMul;
    var fx = m.aim0.x + ctrl.dx, fy = m.aim0.y + ctrl.dy;
    if (wild) { var w = ctrl.absFinal || ptWildSpot(wild, rnd); fx = w.x; fy = w.y; }
    m.aim = { x: clamp(fx, ZONE.x0 - 34, ZONE.x1 + 34), y: clamp(fy, ZONE.y0 - 24, ZONE.y1 + 38) };
    m.kmh = Math.max(80, spd.kmh);
    m.T = m.baseT * spd.speedMul;
    m.bx = m.baseBx * breakMul; m.by = m.baseBy * breakMul;
    m.jbx = m.jbxBase * breakMul; m.jby = m.jbyBase * breakMul;
    m.breakMul = breakMul; m.speedRatio = spd.ratio; m.wild = wild;
    m.gaugeErr = g.pCtrl; m.gaugeGrade = grade; m.speedP = g.pSpeed;
    m.res = ptJudgePitch(m, m.aim, count, batter, rnd);
    return { grade: grade, wild: wild, breakMul: breakMul, fx: fx, fy: fy };
  }
  function ptStageSkill(stage) {
    var s = Math.max(0, stage - 1);
    return {
      eye: clamp(0.28 + 0.070 * s, 0.28, 0.93),
      contact: clamp(0.30 + 0.065 * s, 0.30, 0.90),
      power: clamp(0.22 + 0.060 * s, 0.22, 0.88)
    };
  }
  function ptMakeBatter(stage, num, r) {
    r = r || Math.random;
    var sk = ptStageSkill(stage), idx;
    if (stage <= 1) idx = r() < 0.5 ? 0 : (r() < 0.5 ? 1 : 2);
    else idx = Math.floor(r() * PT_ARCH.length);
    if (idx < 0 || idx >= PT_ARCH.length) idx = 0;
    var a = PT_ARCH[idx];
    return {
      num: num, id: a.id, arch: a.name, desc: a.desc,
      eye: clamp(sk.eye + a.eye, 0.05, 0.95),
      contact: clamp(sk.contact + a.contact, 0.05, 0.95),
      power: clamp(sk.power + a.power, 0.05, 0.95),
      firstSwing: a.firstSwing
    };
  }
  /* ── 승부 판정 엔진 (순수 함수) — 결과: called · ball · swingmiss · foul · out · hit · homerun ── */
  function ptJudgePitch(m, aim, count, batter, rng) {
    rng = rng || Math.random;
    var fx = aim.x, fy = aim.y;
    var dxOut = Math.max(0, ZONE.x0 - fx, fx - ZONE.x1);
    var dyOut = Math.max(0, ZONE.y0 - fy, fy - ZONE.y1);
    var outDist = Math.sqrt(dxOut * dxOut + dyOut * dyOut);
    var inZone = outDist <= 0.5;
    var edge = inZone ? Math.min(fx - ZONE.x0, ZONE.x1 - fx, fy - ZONE.y0, ZONE.y1 - fy) : 0;
    var corner = inZone && edge <= PT_CORNER;
    var centerFrac = clamp((edge - PT_CORNER) / 26, 0, 1);
    var D = 0;
    D += ({ fastball: 0, slider: 0.20, curve: 0.32, fork: 0.36, changeup: 0.42 })[m.type] || 0;
    D += Math.min(0.22, (Math.abs(m.jbx) + Math.max(0, m.jby)) / 400);
    D += (inZone ? (1 - centerFrac) : 1) * 0.14;
    if (m.type === 'fastball') D -= centerFrac * 0.22;
    if (m.speedRatio) {
      D += clamp((0.86 - m.speedRatio) * 1.1, 0, 0.22);
      D += clamp((m.speedRatio - 0.95) * 1.2, 0, 0.12);
    }
    D = clamp(D, 0, 1);
    var pSwing, distNorm;
    if (inZone) {
      pSwing = 0.94 - 0.30 * D - 0.10 * (batter.eye - 0.5);
      if (count.strikes === 0) pSwing += batter.firstSwing;
      if (count.strikes === 2) pSwing += 0.08;
      pSwing = clamp(pSwing, 0.30, 0.98);
    } else {
      distNorm = Math.min(1.6, outDist / 24);
      pSwing = (1 - batter.eye) * (count.strikes === 2 ? 0.62 : 0.20) * Math.exp(-1.6 * distNorm);
      if (count.strikes === 0) pSwing += batter.firstSwing * 0.3 * Math.exp(-1.4 * distNorm);
      pSwing = clamp(pSwing, 0, 0.55);
    }
    var base = {
      final: { x: fx, y: fy }, inZone: inZone, outDist: outDist, edge: edge, corner: corner,
      centerFrac: centerFrac, deception: D, pSwing: pSwing, wild: m.wild || null, gaugeErr: m.gaugeErr, gaugeGrade: m.gaugeGrade || null
    };
    if (rng() >= pSwing) {
      base.swing = false;
      base.outcome = inZone ? 'called' : 'ball';
      return base;
    }
    base.swing = true;
    var pContact;
    if (inZone) {
      pContact = clamp(0.90 - 0.62 * D - 0.22 * batter.contact, 0.10, 0.93);
    } else {
      distNorm = Math.min(1.5, outDist / 24);
      pContact = clamp(0.42 - 0.24 * D - 0.16 * distNorm - 0.10 * batter.contact, 0.04, 0.42);
    }
    base.pContact = pContact;
    if (rng() >= pContact) { base.outcome = 'swingmiss'; base.contact = false; return base; }
    base.contact = true;
    var solid;
    if (inZone) {
      solid = 0.02 + 0.30 * centerFrac * (0.6 + batter.power) + 0.20 * batter.power - 0.55 * D +
        (m.type === 'fastball' ? 0.10 : 0) + (m.kmh >= 140 ? 0.05 : 0);
      if (m.wild === 'middle') solid += 0.14;
    } else {
      solid = 0.10 * batter.power - 0.20 * D;
    }
    solid = clamp(solid, 0, 0.90);
    base.solid = solid;
    if (rng() < solid) {
      var hrP = clamp(0.10 + 0.45 * batter.power + 0.15 * centerFrac - 0.25 * D +
        (m.kmh >= 140 ? 0.05 : 0) - (inZone ? 0 : 0.25) + (m.wild === 'middle' ? 0.16 : 0), 0.02, 0.90);
      base.hrP = hrP;
      base.outcome = rng() < hrP ? 'homerun' : 'hit';
      base.hard = true;
      return base;
    }
    var foulP = inZone ? clamp(0.48 + 0.30 * D - 0.15 * batter.contact + (count.strikes === 2 ? 0.08 : 0), 0.2, 0.85) : 0.74;
    base.foulP = foulP;
    if (rng() < foulP) { base.outcome = 'foul'; return base; }
    var bloopP = clamp(0.05 + 0.10 * batter.contact, 0.03, 0.18);
    base.outcome = rng() < bloopP ? 'hit' : 'out';
    base.hard = false;
    return base;
  }

  /* ════════════════════════════════════════════════════════════
     관중 환호성 (Web Audio 합성 · 외부 오디오 파일 없음)
     - DGSound 설정(음소거·볼륨)을 그대로 따름: 음소거/볼륨 0이면 소리를 만들지 않는다
     - AudioContext는 DGSound가 감싼 생성자를 쓰므로 Esc 공통 일시정지(suspend)에도 자동으로 함께 멈춘다
     - hit(안타 환호) · homerun(홈런 열광) · strikeout(투수 삼진 환호) · gloom(상대 안타·홈런 아쉬움) */
  var CrowdFX = (function () {
    var actx = null, master = null, noiseBuf = null, last = '', plays = 0, attempts = 0;
    function gainMul() {
      var ds = window.DGSound;
      if (ds && typeof ds.getSettings === 'function') {
        var s = ds.getSettings();
        if (!s || s.mute || !(s.vol > 0)) return 0;
        return Math.pow(s.vol, 1.5) * 0.9;
      }
      return 0.6;
    }
    function ensure() {
      if (actx) return actx;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        actx = new AC();
        master = actx.createGain();
        master.gain.value = gainMul();
        master.connect(actx.destination);
      } catch (e) { actx = null; master = null; }
      return actx;
    }
    function getNoise(c) {
      if (noiseBuf) return noiseBuf;
      var len = Math.floor(c.sampleRate * 2.5);
      var buf = c.createBuffer(1, len, c.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      noiseBuf = buf;
      return buf;
    }
    function noiseSweep(c, t0, dur, f0, f1, q, peak, type, holdFrac) {
      var src = c.createBufferSource(); src.buffer = getNoise(c); src.loop = true;
      var flt = c.createBiquadFilter(); flt.type = type || 'bandpass'; flt.Q.value = q || 0.8;
      flt.frequency.setValueAtTime(Math.max(40, f0), t0);
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur * (holdFrac || 0.55));
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + Math.min(0.12, dur * 0.2));
      g.gain.setValueAtTime(Math.max(0.0002, peak), t0 + dur * (holdFrac || 0.55));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(flt); flt.connect(g); g.connect(master);
      src.start(t0); src.stop(t0 + dur + 0.05);
    }
    function voice(c, t0, dur, f0, f1, type, peak, lowpass) {
      var o = c.createOscillator(); o.type = type || 'sawtooth';
      o.frequency.setValueAtTime(Math.max(30, f0), t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur * 0.5);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, f0 * 0.94), t0 + dur);
      var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lowpass || 1500; lp.Q.value = 0.7;
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + 0.09);
      g.gain.setValueAtTime(Math.max(0.0002, peak), t0 + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(lp); lp.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.05);
    }
    function boom(c, t0, peak) {
      var o = c.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(95, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + 0.42);
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak || 0.4), t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
      o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 0.6);
    }
    function play(kind) {
      last = kind; attempts++;
      var gm = gainMul();
      if (gm <= 0) return false;                 // 음소거·볼륨 0 → 아무 소리도 만들지 않는다
      var c = ensure(); if (!c) return false;
      try { if (c.state === 'suspended') c.resume(); } catch (e) {}
      try { master.gain.setValueAtTime(gm, c.currentTime); } catch (e) {}
      plays++;
      var t = c.currentTime + 0.01;
      try {
        if (kind === 'hit') {                    // 안타·2루타·3루타: 가볍고 밝은 관중 환호
          noiseSweep(c, t, 0.95, 520, 1250, 0.7, 0.34, 'bandpass', 0.45);
          noiseSweep(c, t + 0.03, 0.8, 1900, 2600, 1.4, 0.08, 'bandpass', 0.4);
          voice(c, t + 0.02, 0.8, 310, 440, 'sawtooth', 0.06, 1500);
          voice(c, t + 0.08, 0.75, 392, 523, 'sawtooth', 0.05, 1700);
        } else if (kind === 'homerun') {         // 홈런: 길고 풍성한 관중 열광 함성
          noiseSweep(c, t, 2.5, 420, 1500, 0.6, 0.5, 'bandpass', 0.4);
          noiseSweep(c, t + 0.05, 2.2, 2100, 3200, 1.0, 0.16, 'bandpass', 0.4);
          voice(c, t, 2.1, 262, 392, 'sawtooth', 0.07, 1600);
          voice(c, t + 0.06, 2.0, 330, 494, 'sawtooth', 0.06, 1800);
          voice(c, t + 0.12, 1.9, 392, 587, 'sawtooth', 0.055, 2000);
          voice(c, t + 0.18, 1.8, 523, 784, 'triangle', 0.05, 2400);
          boom(c, t, 0.5);
        } else if (kind === 'strikeout') {       // 투수 삼진: 짧고 신나는 환호 + 'K' 타격음
          noiseSweep(c, t, 1.25, 650, 1400, 0.75, 0.36, 'bandpass', 0.4);
          voice(c, t + 0.02, 1.0, 392, 587, 'sawtooth', 0.06, 1700);
          voice(c, t + 0.07, 0.95, 494, 740, 'triangle', 0.05, 2200);
          voice(c, t, 0.16, 1400, 700, 'triangle', 0.1, 3000);
        } else if (kind === 'gloom') {           // 상대 AI 안타·홈런: 아쉬움 탄식
          noiseSweep(c, t, 1.5, 380, 140, 0.7, 0.22, 'lowpass', 0.3);
          voice(c, t, 1.3, 190, 128, 'sawtooth', 0.08, 600);
          voice(c, t + 0.08, 1.2, 160, 110, 'triangle', 0.06, 500);
        }
      } catch (e) { return false; }
      return true;
    }
    function close() {
      try { if (actx && actx.close) actx.close(); } catch (e) {}
      actx = null; master = null; noiseBuf = null;
    }
    return { play: play, close: close, last: function () { return last; }, plays: function () { return plays; }, attempts: function () { return attempts; } };
  })();

  /* ── 공 스프라이트 (실밥 회전 포함) ─────────────────────── */
  function ballSprite(c, x, y, r, def, phase) {
    c.save();
    c.beginPath(); c.arc(x, y, r, 0, TAU);
    var g = c.createRadialGradient(x - r * 0.35, y - r * 0.38, r * 0.12, x, y, r * 1.02);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.72, '#f7f5ee'); g.addColorStop(1, '#c9c2b0');
    c.fillStyle = g; c.fill();
    c.lineWidth = Math.max(1, r * 0.09); c.strokeStyle = 'rgba(18,24,60,.5)'; c.stroke();
    if (r < 4) { c.restore(); return; }
    /* 실밥: 회전 방향(def.spinAng)으로 흘러가는 붉은 실밥 */
    c.save();
    c.beginPath(); c.arc(x, y, r * 0.97, 0, TAU); c.clip();
    var ang = def ? def.spinAng : 0;
    c.translate(x, y); c.rotate(ang);
    c.strokeStyle = '#d62d40'; c.lineCap = 'round'; c.lineWidth = Math.max(1.1, r * 0.13);
    var spacing = r * 0.94 * (def && def.seamGap ? def.seamGap : 1);
    var off = ((phase * spacing) % spacing + spacing) % spacing;
    for (var yy = -r * 1.35 + off - spacing; yy < r * 1.4; yy += spacing) {
      c.beginPath();
      c.moveTo(-r * 1.05, yy);
      c.quadraticCurveTo(0, yy + r * 0.30, r * 1.05, yy);
      c.stroke();
      c.beginPath();
      c.moveTo(-r * 1.05, yy + spacing * 0.5);
      c.quadraticCurveTo(0, yy + spacing * 0.5 - r * 0.30, r * 1.05, yy + spacing * 0.5);
      c.stroke();
      if (r > 9) {
        c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = Math.max(0.8, r * 0.05);
        c.beginPath(); c.moveTo(-r * 1.05, yy - 1.6); c.quadraticCurveTo(0, yy + r * 0.30 - 1.6, r * 1.05, yy - 1.6); c.stroke();
        c.strokeStyle = '#d62d40'; c.lineWidth = Math.max(1.1, r * 0.13);
      }
    }
    c.restore();
    /* 하이라이트 */
    c.beginPath(); c.ellipse(x - r * 0.34, y - r * 0.4, r * 0.26, r * 0.16, -0.6, 0, TAU);
    c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
    c.restore();
  }

  /* ── 관중 (미리 고정 배치) ─────────────────────────────── */
  var CROWD = (function () {
    var cols = ['#ffffff', '#ffe27a', '#ff7a8a', '#7cc4ea', '#c9a6ff', '#8fe5c0', '#ffb46b', '#e8ecff'];
    var arr = [], seed = 20261219;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    for (var row = 0; row < 6; row++) {
      var y = 66 + row * 14.2;
      var step = 13.5 + row * 0.9;
      for (var x = 6 + (row % 2) * 6; x < W - 4; x += step) {
        arr.push({ x: x + (rnd() - 0.5) * 5, y: y + (rnd() - 0.5) * 4 + row * 0.5, r: 2.5 + rnd() * 1.1, c: cols[Math.floor(rnd() * cols.length)], ph: rnd() * TAU });
      }
    }
    return arr;
  })();

  /* ── 스타일 (게임 전용 CSS 주입) ─────────────────────────── */
  var CSS = [
    '.theme-homerun{background:radial-gradient(circle at 50% 42%, #fff3c2 0%, #ffb13d 40%, #c2410c 100%)}',
    '.hr-root{width:100%;display:flex;flex-direction:column;align-items:center;gap:12px}',
    '.hr-stage-wrap{position:relative;width:100%;max-width:900px;aspect-ratio:900/560;border-radius:14px;overflow:hidden;border:4px solid #0c1240;box-shadow:0 0 0 2px rgba(140,170,255,.35),0 16px 32px rgba(0,0,0,.45);background:#070b16;touch-action:none}',
    '.hr-canvas{width:100%;height:100%;display:block;touch-action:none;cursor:crosshair;user-select:none;-webkit-user-select:none}',
    '.hr-stage-wrap .result-overlay{border-radius:12px}',
    '.hr-banner{position:absolute;left:0;right:0;top:15%;z-index:7;text-align:center;pointer-events:none;padding:0 8px;opacity:0;transition:opacity .14s ease}',
    '.hr-banner.show{opacity:1}',
    '.hr-banner .b1{display:block;font-family:var(--mono);font-weight:900;font-size:clamp(22px,4.2vw,40px);letter-spacing:.04em;line-height:1.15;color:#fff;text-shadow:0 0 18px rgba(34,227,255,.8),0 4px 0 rgba(8,12,40,.6)}',
    '.hr-banner .b2{display:inline-block;margin-top:5px;font-weight:900;font-size:clamp(12.5px,2.2vw,18px);line-height:1.3;color:#ffe27a;background:rgba(8,12,40,.78);border:2px solid rgba(255,226,122,.5);border-radius:999px;padding:3px 12px}',
    '.hr-banner.hit .b1{color:#d6ffe9;text-shadow:0 0 18px rgba(52,245,165,.85),0 4px 0 rgba(0,30,20,.55)}',
    '.hr-banner.hr .b1{color:#fff8c9;font-size:clamp(30px,6.4vw,60px);text-shadow:0 0 26px rgba(255,150,40,.95),0 0 55px rgba(255,60,90,.75),0 5px 0 rgba(70,12,0,.7);animation:hrPop .46s cubic-bezier(.2,1.7,.4,1)}',
    '.hr-banner.hr .b2{color:#fff;border-color:#ffb13d;background:linear-gradient(180deg,#ff9f1c,#e8365d)}',
    '.hr-banner.triple .b1{color:#ffe0a8;text-shadow:0 0 22px rgba(255,150,40,.92),0 4px 0 rgba(60,24,0,.62);animation:hrPop .4s cubic-bezier(.2,1.7,.4,1)}',
    '.hr-banner.triple .b2{color:#fff;border-color:#ffb13d;background:linear-gradient(180deg,#ff9f1c,#c2410c)}',
    '.hr-banner.double .b1{color:#c9ffd9;text-shadow:0 0 20px rgba(52,245,165,.9),0 4px 0 rgba(0,30,20,.55);animation:hrPop .4s cubic-bezier(.2,1.7,.4,1)}',
    '.hr-banner.double .b2{color:#d6ffe9;border-color:#34f5a5;background:rgba(8,40,28,.82)}',
    '.hr-banner.single .b1{color:#d6f1ff;text-shadow:0 0 18px rgba(90,190,255,.88),0 4px 0 rgba(0,24,50,.55);animation:hrPop .36s cubic-bezier(.2,1.7,.4,1)}',
    '.hr-banner.win .b1{color:#fff2a8;font-size:clamp(28px,5.6vw,52px);text-shadow:0 0 26px rgba(255,190,50,.95),0 0 52px rgba(255,90,60,.7),0 5px 0 rgba(60,20,0,.7);animation:hrPop .5s cubic-bezier(.2,1.7,.4,1)}',
    '.hr-banner.win .b2{color:#1c1226;border-color:#fff0c0;background:linear-gradient(180deg,#ffe88f,#ffc83d)}',
    '.hr-prog{height:10px;border-radius:999px;background:rgba(8,12,40,.72);overflow:hidden;border:1.5px solid rgba(255,226,122,.4)}',
    '.hr-prog i{display:block;height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,#ffe27a,#ff9f1c);transition:width .28s ease}',
    '.result-overlay.hr-cele{background:rgba(14,20,66,.72)}',
    '.hr-banner.clear .b1{color:#a9ffdc;text-shadow:0 0 22px rgba(52,245,165,.9),0 4px 0 rgba(0,32,20,.55)}',
    '.hr-banner.miss .b1{color:#ffd7de;text-shadow:0 0 18px rgba(255,60,90,.8),0 4px 0 rgba(40,0,8,.6)}',
    '@keyframes hrPop{0%{transform:scale(.35);opacity:0}60%{transform:scale(1.14);opacity:1}100%{transform:scale(1)}}',
    '.hr-controls{width:100%;max-width:900px;display:flex;flex-direction:column;gap:8px;align-items:stretch}',
    '.hr-pitchbox{display:flex;flex-direction:column;gap:6px;background:rgba(255,255,255,.07);border:2px solid rgba(140,170,255,.32);border-radius:12px;padding:8px 10px}',
    '.hr-pitchhead{display:flex;align-items:center;gap:10px}',
    '.hr-hintball{width:52px;height:52px;flex:0 0 auto;border-radius:50%;background:#0c1240;box-shadow:0 0 0 2px rgba(160,190,255,.4),inset 0 0 12px rgba(0,0,0,.6)}',
    '.hr-pmeta{min-width:0;display:flex;flex-direction:column;line-height:1.25}',
    '.hr-plbl{font-size:10px;font-weight:800;letter-spacing:.06em;color:#9fb0e6;font-family:var(--mono)}',
    '.hr-pname{font-size:20px;font-weight:900;color:#ffe27a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.hr-pdesc{font-size:11.5px;font-weight:700;color:#c9d4ff;line-height:1.4}',
    '.hr-goalrow{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;font-weight:800;color:#b9c6f2}',
    '.hr-goalrow span{flex:0 0 auto;white-space:nowrap}',
    '.hr-goalrow b{font-family:var(--mono);font-size:13px;color:#fff;white-space:nowrap}',
    '.hr-goalrow b.hr-wrap{font-family:inherit;font-size:12px;white-space:normal;text-align:right;line-height:1.3;overflow-wrap:anywhere}',
    '.hr-swing{min-height:54px;font-size:17px;font-weight:900;border-radius:999px;letter-spacing:.01em}',
    '.hr-swing .kbd{background:rgba(20,20,40,.22);border-color:rgba(30,20,0,.35);color:#2a1c00;font-size:11px}',
    '.hr-swing.ready{box-shadow:0 0 0 3px rgba(255,226,122,.75),0 4px 0 #9a5600,inset 0 1px 0 rgba(255,255,255,.6)}',
    '.hr-batpanel{display:flex;flex-direction:column;gap:7px}',
    '.hr-pitchpanel{display:flex;flex-direction:column;gap:6px}',
    '.hr-spinhead{display:flex;flex-direction:column;gap:1px;align-items:center;text-align:center}',
    '.hr-plbl2{font-size:10.5px;font-weight:900;color:#c8d4ff;letter-spacing:.03em;font-family:var(--mono)}',
    '.hr-plbl2 small{font-weight:700;color:#8fa2da;font-size:9.5px}',
    '.hr-spininfo{font-size:11.5px;font-weight:800;color:#ffe27a;min-height:16px;line-height:1.4;word-break:keep-all;text-align:center}',
    '.hr-spinrow{display:flex;justify-content:center}',
    '.hr-spin{width:132px;height:132px;display:block;touch-action:none;cursor:pointer;border-radius:50%}',
    '.hr-spinlegend{font-size:9.5px;font-weight:700;color:#a9b8ec;text-align:center;line-height:1.35}',
    '.hr-pchip{padding:5px 8px;border-radius:10px;background:rgba(24,34,90,.85);border:1.5px solid rgba(255,226,122,.42);font-size:12px;font-weight:900;color:#fff;text-align:center;line-height:1.4;word-break:keep-all}',
    '.hr-powwrap{display:flex;flex-direction:column;gap:3px}',
    '.hr-pow{width:100%;height:28px;accent-color:#ffc83d;cursor:pointer}',
    '.hr-pbtns{display:flex;gap:6px}',
    '.hr-shoot{flex:2 1 0;min-height:46px;border-radius:12px;font-size:13.5px;white-space:nowrap}',
    '.hr-shoot.gauge-on{background:linear-gradient(180deg,#ffe27a,#ff9f1c)!important;color:#3a1c00!important;box-shadow:0 0 0 3px rgba(255,226,122,.6),0 4px 0 #9a5600!important;animation:hrGaugePulse .42s ease-in-out infinite alternate}',
    '@keyframes hrGaugePulse{from{transform:scale(1)}to{transform:scale(1.04)}}',
    '.hr-resetspin{flex:1 1 0;min-height:46px;border-radius:12px;font-size:11px;padding:6px 4px;white-space:nowrap}',
    '.hr-scout{padding:6px 8px;border-radius:10px;background:rgba(24,34,90,.85);border:1.5px solid rgba(125,243,255,.3);font-size:11px;font-weight:800;color:#cfe0ff;text-align:left;line-height:1.45;word-break:keep-all}',
    '.hr-scout b{color:#ffb15a}',
    '.hr-count{padding:5px 8px;border-radius:10px;background:rgba(24,34,90,.85);border:1.5px solid rgba(125,243,255,.3);font-size:11.5px;font-weight:900;color:#fff;text-align:center;font-family:var(--mono)}',
    '.hr-newbtn{min-height:44px;font-size:13px;border-radius:999px}',
    '.hr-legend{width:100%;max-width:900px;display:flex;flex-direction:column;gap:4px;background:rgba(9,15,45,.55);border:2px solid rgba(140,170,255,.3);border-radius:14px;padding:8px 10px;box-shadow:inset 0 1px 0 rgba(160,200,255,.16)}',
    '.hr-legend h4{margin:0 0 2px;font-size:12px;font-weight:900;color:#ffe27a;display:flex;align-items:center;justify-content:space-between;gap:6px}',
    '.hr-legend h4 small{font-size:9.5px;font-weight:800;color:#9fb0e6}',
    '.hr-legrow{display:flex;align-items:center;gap:7px;padding:3px 5px;border-radius:8px;border:1.5px solid transparent;background:rgba(255,255,255,.05);transition:background .12s ease,border-color .12s ease}',
    '.hr-legrow.on{background:rgba(255,226,122,.17);border-color:rgba(255,226,122,.65)}',
    '.hr-legseam{width:26px;height:26px;flex:0 0 auto;display:block;border-radius:50%}',
    '.hr-legrow b{flex:0 0 auto;min-width:54px;font-size:12px;font-weight:900;color:#fff;white-space:nowrap}',
    '.hr-legrow span{min-width:0;font-size:10.5px;font-weight:700;line-height:1.3;color:#c3cef5}',
    '.hr-hint{margin:0;font-size:12.5px;color:#d5defa;text-align:center;line-height:1.7;max-width:900px}',
    '.hr-hint b{color:#ffe27a}',
    '@media (max-width:859px){',
    '.hr-root{gap:8px}',
    '.hr-pname{font-size:17px}',
    '.hr-swing{min-height:52px;font-size:16px}',
    '.hr-spin{width:116px;height:116px}',
    '.hr-shoot{min-height:48px;font-size:15px}',
    '.hr-legend{padding:7px 8px}',
    '.hr-legrow span{font-size:10px}',
    '.hr-banner{top:11%}',
    '}',
    '@media (min-width:860px){',
    'body.in-game #game-view:has(.hr-root){--game-w:calc((100dvh - 190px) * 1.6071 + clamp(250px,22vw,340px) + 14px)}',
    'body.in-game .hr-root{display:grid;grid-template-columns:minmax(0,1fr) clamp(250px,22vw,340px);grid-template-rows:auto auto auto auto auto auto;align-content:start;align-items:start;gap:9px 14px;width:100%;max-width:none;margin:0}',
    'body.in-game .hr-stage-wrap{grid-column:1;grid-row:1 / span 8;margin:0 auto;max-width:min(100%,calc((100dvh - 190px) * 1.6071))}',
    'body.in-game .hr-controls{grid-column:2;grid-row:1;max-width:none;width:100%;background:rgba(9,15,45,.55);border:2px solid rgba(140,170,255,.3);border-radius:14px;padding:9px 10px;box-shadow:inset 0 1px 0 rgba(160,200,255,.16);gap:7px}',
    'body.in-game .hr-legend{grid-column:2;grid-row:2;max-width:none;width:100%}',
    'body.in-game .hr-hint{grid-column:2;grid-row:3;max-width:none;width:100%;text-align:left;font-size:11.5px;line-height:1.55;background:rgba(255,255,255,.06);border:1px dashed rgba(160,190,255,.4);border-radius:12px;padding:7px 10px;margin:0}',
    'body.in-game .hr-root > #game-guide.one-line{grid-column:2;grid-row:4;max-width:none;width:100%;margin:0;padding:7px 10px;background:rgba(9,15,45,.55);border:1.5px dashed rgba(160,190,255,.42);border-radius:12px;box-shadow:none;color:#dbe4ff;font-size:11.5px;font-weight:800;line-height:1.5;display:flex;align-items:center;justify-content:flex-start;text-align:left;gap:6px}',
    'body.in-game .hr-pitchbox{padding:7px 8px}',
    '}',
    '#game-view:fullscreen .hr-stage-wrap,body.game-zoomed .hr-stage-wrap{max-width:min(100%,max(230px,calc((100dvh - 190px) * 1.6071)))}',
    '@media (max-width:859px) and (orientation:landscape){',
    '#game-view:fullscreen .hr-stage-wrap,body.game-zoomed .hr-stage-wrap{max-width:min(100%,max(220px,calc((100dvh - 150px) * 1.6071)))}',
    '}'
  ].join('');

  function ensureStyle() {
    if (typeof document === 'undefined' || document.getElementById('hr-style')) return;
    var s = document.createElement('style');
    s.id = 'hr-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  ensureStyle();

  /* ════════════════════════════════════════════════════════ */
  Arcade.register({
    id: 'homerun',
    title: '동구 홈런 더비',
    emoji: '⚾',
    theme: 'homerun',
    tags: ['스포츠', '타격', '타이밍'],
    desc: '안타로 주자를 내보내고 홈런으로 쓸어 담아라! 3아웃이면 게임오버가 아니라 공수교대 — 투수(수비) 모드에서는 당점·파워·2단계 게이지로 삼진을 잡는다. 나와 상대 AI 중 5점을 먼저 채우는 쪽이 승리, 64강→32강→16강→8강→4강→결승 우승까지!',
    bestKey: BEST_KEY,
    formatBest: function (v) { return v === null || v === undefined ? '-' : Arcade.fmtNumber(v) + '점'; },
    controls: '공격: 마우스·터치·←→↑↓로 스윗스팟 조준 · 클릭·Space로 풀스윙 / 수비: 존 클릭·←→↑↓ 조준 · 당점 패드·파워 설정 · Space로 ① 제구력 → ② 스피드 게이지',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>⚾ 동구 홈런 더비</h1>' +
              '<p class="sub">마구를 읽고 스윗스팟에 맞춰 풀스윙! 3아웃이면 투수로 교체돼 직접 투구로 상대 타자를 잡아요 — 나와 상대 5점 선취 대결, 64강부터 결승 우승 도전!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">나</span><span class="val" id="hr-score">0/5</span></div>' +
              '<div class="pill"><span class="lbl">상대</span><span class="val" id="hr-oppscore">0/5</span></div>' +
              '<div class="pill"><span class="lbl">공수</span><span class="val" id="hr-mode">공격</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="hr-best">-</span></div>' +
              '<div class="pill"><span class="lbl">라운드</span><span class="val" id="hr-stage">🏆 64강</span></div>' +
              '<div class="pill"><span class="lbl">주자</span><span class="val" id="hr-runners">없음</span></div>' +
              '<div class="pill"><span class="lbl">아웃</span><span class="val" id="hr-outs">0/3</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="hr-root">' +
            '<div class="hr-stage-wrap">' +
              '<canvas class="hr-canvas" id="hr-canvas" width="900" height="560" role="img" aria-label="동구 홈런 더비 게임 화면 — 투수가 던진 공을 스윗스팟으로 겨냥해 풀스윙"></canvas>' +
              '<div class="hr-banner" id="hr-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="hr-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="hr-ovtitle">게임 종료!</h3>' +
                '<p id="hr-ovsub"></p>' +
                '<div class="big" id="hr-ovscore">0점</div>' +
                '<div class="new-record" id="hr-newrec" hidden>🏆 신기록!</div>' +
                '<div class="ov-actions">' +
                  '<button class="btn primary" type="button" id="hr-retry">다시 도전</button>' +
                  '<button class="btn hr-newbtn" type="button" id="hr-over2" hidden>64강부터 다시</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="hr-controls">' +
              '<div class="hr-batpanel" id="hr-batpanel">' +
                '<div class="hr-pitchbox">' +
                  '<div class="hr-pitchhead">' +
                    '<canvas class="hr-hintball" id="hr-hintball" width="104" height="104" aria-hidden="true"></canvas>' +
                    '<div class="hr-pmeta">' +
                      '<span class="hr-plbl">이번 공 · 구종</span>' +
                      '<b class="hr-pname" id="hr-pname">준비 중…</b>' +
                      '<small class="hr-pdesc" id="hr-pdesc">투수가 와인드업을 시작합니다</small>' +
                    '</div>' +
                  '</div>' +
                  '<div class="hr-goalrow"><span>🎯 5점 선취</span><b id="hr-goal">0 / 5점</b></div>' +
                  '<div class="hr-prog"><i id="hr-progbar"></i></div>' +
                  '<div class="hr-goalrow"><span>🆚 상대</span><b id="hr-opp" class="hr-wrap">상록 유니콘스</b></div>' +
                  '<div class="hr-goalrow"><span>💰 누적 점수</span><b id="hr-total">0점</b></div>' +
                '</div>' +
                '<button class="btn primary hr-swing" type="button" id="hr-swing">⚾ 풀스윙! <span class="kbd">Space</span></button>' +
              '</div>' +
              '<div class="hr-pitchpanel" id="hr-pitchpanel" style="display:none">' +
                '<div class="hr-spinhead">' +
                  '<span class="hr-plbl2">🎯 당점 패드 <small>공을 쥐는 지점(회전)</small></span>' +
                  '<span class="hr-spininfo" id="hr-spininfo">중앙 · 포심 직구</span>' +
                '</div>' +
                '<div class="hr-spinrow">' +
                  '<div style="display:flex;flex-direction:column;align-items:center;gap:3px">' +
                    '<canvas class="hr-spin" id="hr-spin" width="264" height="264" role="img" aria-label="야구공 당점(그립 회전) 조절 패드"></canvas>' +
                    '<span class="hr-spinlegend">위 체인지업 · 아래 포크볼 · 좌 커브 · 우 슬라이더 · 대각선 끝 ⚡번개 마무</span>' +
                  '</div>' +
                '</div>' +
                '<div class="hr-pchip" id="hr-pchip">● 포심 직구 · 142km/h · 직진</div>' +
                '<div class="hr-powwrap">' +
                  '<label class="hr-plbl2" for="hr-power">파워 <span id="hr-powval">60%</span></label>' +
                  '<input class="hr-pow" id="hr-power" type="range" min="20" max="100" step="5" value="60" />' +
                '</div>' +
                '<div class="hr-pbtns">' +
                  '<button class="btn primary hr-shoot" type="button" id="hr-shoot">⚾ 투구! <span class="kbd">Space</span></button>' +
                  '<button class="btn hr-resetspin" type="button" id="hr-reset-spin">당점 초기화</button>' +
                '</div>' +
                '<div class="hr-scout" id="hr-scout">🕵️ 상대 타자</div>' +
                '<div class="hr-count" id="hr-count">B 0 · S 0 · 아웃 0/3</div>' +
              '</div>' +
              '<button class="btn hr-newbtn" type="button" id="hr-new">🔄 처음부터 다시</button>' +
            '</div>' +
            '<div class="hr-legend" id="hr-legend" aria-label="구종 안내">' +
              '<h4>구종 읽기 <small>실밥 회전 방향으로 구질을 읽어요</small></h4>' +
            '</div>' +
            '<p class="hr-hint">🖱️ <b>공격(타자)</b>: 마우스·터치·<span class="kbd">←→↑↓</span>로 <b>스윗스팟 원</b>을 움직여 코스를 겨냥하고, 공이 원에 들어오는 순간 <b>클릭·<span class="kbd">Space</span></b>로 풀스윙! · <b>수비(투수)</b>: 존을 클릭·<span class="kbd">←→↑↓</span>로 조준하고 <b>당점 패드·파워</b>를 정한 뒤 <b>Space</b>로 <b>① 제구력 → ② 스피드 게이지</b>를 차례로 맞춰 투구! · <b>3아웃이면 공수교대</b>, <b>나·상대 5점 선취</b> 대결! 🏆 64강 → 32강 → 16강 → 8강 → 4강 → 결승</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('hr-canvas');
      var ctx = canvas.getContext('2d');
      var scoreEl = $('hr-score');
      var bestEl = $('hr-best');
      var stageEl = $('hr-stage');
      var runnersEl = $('hr-runners');
      var outsEl = $('hr-outs');
      var goalEl = $('hr-goal');
      var progBar = $('hr-progbar');
      var oppEl = $('hr-opp');
      var totalEl = $('hr-total');
      var pNameEl = $('hr-pname');
      var pDescEl = $('hr-pdesc');
      var bannerEl = $('hr-banner');
      var overlay = $('hr-overlay');
      var ovTitle = $('hr-ovtitle');
      var ovSub = $('hr-ovsub');
      var ovScore = $('hr-ovscore');
      var newRecEl = $('hr-newrec');
      var retryBtn = $('hr-retry');
      var over2Btn = $('hr-over2');
      var swingBtn = $('hr-swing');
      var newBtn = $('hr-new');
      var legendEl = $('hr-legend');
      var hintCv = $('hr-hintball');
      var hintCtx = hintCv.getContext('2d');
      var oppScoreEl = $('hr-oppscore');
      var modeEl = $('hr-mode');
      var batPanel = $('hr-batpanel');
      var pitchPanel = $('hr-pitchpanel');
      var spinCv = $('hr-spin');
      var spinCtx = spinCv.getContext('2d');
      var spinInfoEl = $('hr-spininfo');
      var pChipEl = $('hr-pchip');
      var powEl = $('hr-power');
      var powValEl = $('hr-powval');
      var shootBtn = $('hr-shoot');
      var resetSpinBtn = $('hr-reset-spin');
      var scoutEl = $('hr-scout');
      var countEl = $('hr-count');
      var hintEl = root.querySelector('.hr-hint');

      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var HD = 2;
      hintCv.width = 52 * HD; hintCv.height = 52 * HD;
      hintCtx.setTransform(HD, 0, 0, HD, 0, 0);
      spinCv.width = 132 * HD; spinCv.height = 132 * HD;
      spinCtx.setTransform(HD, 0, 0, HD, 0, 0);

      /* ── 구종 도감 (오른쪽 패널) ── */
      var legendRows = {};
      PITCH_ORDER.forEach(function (id) {
        var def = PITCHES[id];
        var row = document.createElement('div');
        row.className = 'hr-legrow';
        row.setAttribute('data-pitch', id);
        var cv = document.createElement('canvas');
        cv.className = 'hr-legseam';
        cv.width = 26 * HD; cv.height = 26 * HD;
        var cc = cv.getContext('2d');
        cc.setTransform(HD, 0, 0, HD, 0, 0);
        var bn = document.createElement('b');
        bn.textContent = def.name;
        bn.style.color = def.color;
        var sp = document.createElement('span');
        sp.textContent = def.seam + ' · ' + def.desc;
        row.appendChild(cv); row.appendChild(bn); row.appendChild(sp);
        legendEl.appendChild(row);
        legendRows[id] = { row: row, ctx: cc, def: def };
      });

      /* ── 상태 ─────────────────────────────────────────── */
      var storedBest = Arcade.storage.get(BEST_KEY, null);
      var best = (storedBest === null || storedBest === undefined) ? null : Number(storedBest) || 0;
      var bestBefore = best || 0;

      var phase = 'ready';         // 공격: ready | windup | flight | result | ceremony | roundbreak | lose | over | win
                                   // 수비: pswap | paim | pgauge | pwindup | pflight | presult
      var phaseT = 0;
      var time = 0;
      var round = 0, roundScore = 0, oppScore = 0, totalScore = 0, totalHr = 0, totalHits = 0;
      var mode = 'bat';            // 'bat' = 공격(타자) · 'pitch' = 수비(투수)
      var outs = 0, pitchesRound = 0;
      var bases = [false, false, false];   // 1루·2루·3루 주자 점유 (공수 공통)
      var runnerAnims = [];                // 주자 진루 애니메이션
      var windupDur = 0.8;
      var pitch = null;
      var result = null;
      var reticle = { x: ZCX, y: ZCY };
      var swing = { active: false, t: 0 };
      var hitBall = null;
      var popups = [];
      var parts = [];
      var fireworks = [];
      var confetti = [];           // 라운드 승리 세리머니 컨페티
      var batFlip = null;          // 세리머니 배트 플립(공중으로 던진 배트)
      var celebT = 0, sadT = 0, celebFwN = 0, fwTimer = 0;
      var overlayAction = 'retry';
      var crowdJumpT = 0;
      var crowd = { mood: 'idle', t: 0, dur: 0 };   // 관중 반응: idle | cheer(안타·삼진) | wild(홈런 열광) | gloom(상대 안타·홈런 아쉬움)
      var shake = 0;
      var flash = 0;
      var slowT = 0;             // 홈런 타구 순간의 짧은 슬로모션(손맛)
      var punch = 0;             // 타격 순간 줌 펀치 (0..1, 빠르게 감쇠)
      var punchX = 450, punchY = 379;
      var shock = null;          // 타격 충격파 링
      var lastTs = 0;
      var raf = 0;
      var destroyed = false;
      var ac = new AbortController();

      /* ── 수비(투수) 모드 상태 ───────────────────────────── */
      var PS = {
        aim: { x: ZCX, y: ZCY }, power: 60, spin: { x: 0, y: 0 },
        pitch: null, gauge: null, t: 0, balls: 0, strikes: 0,
        batter: null, batterNum: 0,
        result: null, ball: null, trail: [], timer: 0, swingDone: false, newBatter: false, lastOutcome: ''
      };

      /* ── HUD · 패널 ───────────────────────────────────── */
      function baseLabel() {
        if (bases[0] && bases[1] && bases[2]) return '만루!';
        var arr = [];
        if (bases[0]) arr.push('1');
        if (bases[1]) arr.push('2');
        if (bases[2]) arr.push('3');
        return arr.length ? arr.join('·') + '루' : '없음';
      }
      function updateHud() {
        var cfg = roundCfg(round);
        scoreEl.textContent = roundScore + '/' + TARGET_SCORE;
        if (oppScoreEl) {
          oppScoreEl.textContent = oppScore + '/' + TARGET_SCORE;
          oppScoreEl.style.color = oppScore >= TARGET_SCORE ? '#ff8a9a' : '';
        }
        if (modeEl) {
          modeEl.textContent = mode === 'pitch' ? '수비' : '공격';
          modeEl.style.color = mode === 'pitch' ? '#9fe8ff' : '#ffe27a';
        }
        bestEl.textContent = (best === null || best === undefined) ? '-' : Arcade.fmtNumber(best);
        stageEl.textContent = '🏆 ' + cfg.name;
        if (runnersEl) {
          runnersEl.textContent = baseLabel();
          runnersEl.style.color = (bases[0] || bases[1] || bases[2]) ? '#ffe27a' : '';
        }
        outsEl.textContent = outs + '/' + MAX_OUTS;
        outsEl.classList.toggle('low', outs >= MAX_OUTS - 1);
        goalEl.textContent = '나 ' + roundScore + ' · 상대 ' + oppScore;
        goalEl.style.color = roundScore >= TARGET_SCORE ? '#7dffb0' : '';
        progBar.style.width = Math.min(100, roundScore / TARGET_SCORE * 100) + '%';
        oppEl.textContent = cfg.opp + ' · ' + cfg.pitcher;
        totalEl.textContent = Arcade.fmtNumber(totalScore) + '점';
        if (countEl) {
          countEl.textContent = 'B ' + PS.balls + ' · S ' + PS.strikes + ' · 아웃 ' + outs + '/' + MAX_OUTS;
        }
        swingBtn.classList.toggle('ready', mode === 'bat' && phase === 'flight' && !!pitch && !pitch.swung);
      }

      function setPitchPanel(p) {
        if (p) {
          pNameEl.textContent = p.def.name;
          pNameEl.style.color = p.def.color;
          pDescEl.textContent = p.kmh + 'km/h · ' + p.def.desc;
        } else {
          pNameEl.textContent = '준비 중…';
          pNameEl.style.color = '';
          pDescEl.textContent = '투수가 와인드업을 시작합니다';
        }
        for (var id in legendRows) {
          legendRows[id].row.classList.toggle('on', !!(p && p.def.id === id));
        }
      }

      /* ── 공수 모드 UI 전환 · 투수 패널 · 관중 반응 도우미 ── */
      function applyModeUI() {
        var pm = mode === 'pitch';
        batPanel.style.display = pm ? 'none' : '';
        pitchPanel.style.display = pm ? '' : 'none';
        if (legendEl) legendEl.style.display = pm ? 'none' : '';
        if (hintEl) hintEl.style.display = pm ? 'none' : '';
        var rootEl = root.querySelector('.hr-root');
        if (rootEl) rootEl.classList.toggle('mode-pitch', pm);
      }
      function updateSpinUi() {
        var type = ptClassifyPitch(PS.spin);
        var def = PT_PITCHES[type];
        var mag = Math.sqrt(PS.spin.x * PS.spin.x + PS.spin.y * PS.spin.y);
        var where;
        if (mag < 0.25) where = '중앙';
        else if (Math.abs(PS.spin.x) >= Math.abs(PS.spin.y)) where = PS.spin.x > 0 ? '오른쪽' : '왼쪽';
        else where = PS.spin.y > 0 ? '아래' : '위';
        spinInfoEl.textContent = where + ' · ' + def.name + (ptPitchModel(PS.spin, PS.power).bolt ? ' · ⚡번개 마구' : '');
        spinInfoEl.style.color = def.color;
        updatePitchChip();
      }
      function updatePitchChip(mOverride) {
        var m = mOverride || ptPitchModel(PS.spin, PS.power);
        var trace = m.type === 'fastball' ? '직진' : (m.type === 'slider' ? '오른쪽으로 휘어짐' : (m.type === 'curve' ? '왼쪽으로 크게 휘어짐' : (m.type === 'fork' ? '홈 앞 급강하' : '느린 완급구')));
        pChipEl.textContent = (m.bolt ? '⚡번개 마구 ' : '● ') + m.name + ' · ' + m.kmh + 'km/h · ' + trace + ' · 파워 ' + PS.power + '%';
        pChipEl.style.color = m.color;
      }
      function updateScoutUi() {
        if (!scoutEl) return;
        var b = PS.batter;
        if (!b) { scoutEl.textContent = '🕵️ 상대 타자'; return; }
        scoutEl.innerHTML = '';
        var t = document.createElement('span');
        t.textContent = '🕵️ 상대 타자 #' + b.num + ' · ';
        var bt = document.createElement('b'); bt.textContent = b.arch;
        var d = document.createElement('span'); d.textContent = ' — ' + b.desc;
        scoutEl.appendChild(t); scoutEl.appendChild(bt); scoutEl.appendChild(d);
      }
      function updateShootBtn() {
        if (phase === 'pgauge' && PS.gauge) {
          shootBtn.innerHTML = (PS.gauge.step === 1 ? '① 제구력! ' : '② 스피드! ') + '<span class="kbd">Space</span>';
          shootBtn.classList.add('gauge-on');
        } else {
          shootBtn.innerHTML = '⚾ 투구! <span class="kbd">Space</span>';
          shootBtn.classList.remove('gauge-on');
        }
      }
      function drawSpinPad() {
        var c = spinCtx;
        c.clearRect(0, 0, 132, 132);
        var cx = 66, cy = 66, R = 60;
        var bg = c.createRadialGradient(cx, cy - 4, 8, cx, cy, R + 4);
        bg.addColorStop(0, 'rgba(30,44,110,.95)'); bg.addColorStop(1, 'rgba(10,16,48,.97)');
        c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fillStyle = bg; c.fill();
        c.strokeStyle = 'rgba(140,170,255,.55)'; c.lineWidth = 2; c.stroke();
        c.save(); c.beginPath(); c.arc(cx, cy, R - 3, 0, TAU); c.clip();
        c.fillStyle = 'rgba(255,154,213,.26)'; c.beginPath(); c.arc(cx, cy - R, R * 0.62, 0, TAU); c.fill();
        c.fillStyle = 'rgba(125,255,168,.24)'; c.beginPath(); c.arc(cx, cy + R, R * 0.62, 0, TAU); c.fill();
        c.fillStyle = 'rgba(90,168,255,.26)'; c.beginPath(); c.arc(cx - R, cy, R * 0.62, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,225,77,.26)'; c.beginPath(); c.arc(cx + R, cy, R * 0.62, 0, TAU); c.fill();
        c.restore();
        c.strokeStyle = 'rgba(190,214,255,.28)'; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(cx - R + 6, cy); c.lineTo(cx + R - 6, cy); c.stroke();
        c.beginPath(); c.moveTo(cx, cy - R + 6); c.lineTo(cx, cy + R - 6); c.stroke();
        c.setLineDash([3, 4]);
        c.beginPath(); c.arc(cx, cy, R * 0.25, 0, TAU); c.strokeStyle = 'rgba(255,255,255,.5)'; c.stroke();
        c.setLineDash([]);
        c.font = '900 8.5px ' + SANS; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = 'rgba(255,220,240,.85)'; c.fillText('체인지업', cx, cy - R + 13);
        c.fillStyle = 'rgba(190,255,210,.9)'; c.fillText('포크볼', cx, cy + R - 13);
        c.fillStyle = 'rgba(190,225,255,.9)'; c.fillText('커브', cx - R + 16, cy);
        c.fillStyle = 'rgba(255,245,180,.9)'; c.fillText('슬라이더', cx + R - 20, cy);
        c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText('⚡', cx - R * 0.74, cy - R * 0.74);
        c.fillText('⚡', cx + R * 0.74, cy - R * 0.74);
        c.fillText('⚡', cx - R * 0.74, cy + R * 0.74);
        c.fillText('⚡', cx + R * 0.74, cy + R * 0.74);
        var hx = cx + clamp(PS.spin.x, -1, 1) * (R - 14), hy = cy + clamp(PS.spin.y, -1, 1) * (R - 14);
        c.save();
        c.shadowColor = 'rgba(255,235,150,.9)'; c.shadowBlur = 8;
        ballSprite(c, hx, hy, 12, PITCHES.fastball, time * 2.2);
        c.restore();
        c.strokeStyle = '#ffe27a'; c.lineWidth = 2;
        c.beginPath(); c.arc(hx, hy, 13.5, 0, TAU); c.stroke();
      }
      function setSpinFromPoint(x, y) {
        var cx = 66, cy = 66, R = 46;
        var dx = (x - cx) / R, dy = (y - cy) / R;
        var mag = Math.sqrt(dx * dx + dy * dy);
        if (mag > 1) { dx /= mag; dy /= mag; }
        if (mag < 0.22) { dx = 0; dy = 0; }
        PS.spin.x = dx; PS.spin.y = dy;
        updateSpinUi(); drawSpinPad();
      }
      function spinFromEvent(e) {
        var rect = spinCv.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        setSpinFromPoint((e.clientX - rect.left) * (132 / rect.width), (e.clientY - rect.top) * (132 / rect.height));
      }
      function setPower(v) {
        PS.power = clamp(Math.round(v / 5) * 5, 20, 100);
        if (powEl) powEl.value = String(PS.power);
        if (powValEl) powValEl.textContent = PS.power + '%';
        updateSpinUi();
      }
      function crowdReact(mood, dur) {
        crowd.mood = mood;
        crowd.t = 0;
        crowd.dur = dur || (mood === 'wild' ? 3.0 : mood === 'cheer' ? 1.6 : 2.0);
        if (mood === 'cheer') crowdJumpT = Math.max(crowdJumpT, (dur || 1.6) * 0.9);
        if (mood === 'wild') crowdJumpT = Math.max(crowdJumpT, (dur || 3.0) * 0.85);
      }
      function confettiShower(n) {
        for (var i = 0; i < n; i++) confetti.push(makeConfetti(rand(0, W), rand(-H * 0.35, 60), rand(-90, 90), rand(30, 120)));
      }
      function pGaugeSweep() {
        var stage = Math.max(1, round + 1);
        var sweep = Math.max(PT_GAUGE.SWEEP_MIN, PT_GAUGE.SWEEP_T - PT_GAUGE.SWEEP_STEP * (stage - 1));
        if (PS.gauge && PS.gauge.step === 2) sweep *= PT_GAUGE.SPEED_STEP_MUL;
        if (PS.pitch && PS.pitch.bolt) sweep *= PT_GAUGE.BOLT_MUL;
        return sweep;
      }
      function pGaugePos() {
        var sweep = pGaugeSweep();
        var t = Math.max(0, PS.t || 0);
        var k = (t / sweep) % 2;
        return k < 1 ? -1 + 2 * k : 1 - 2 * (k - 1);
      }

      /* ── 배너 ─────────────────────────────────────────── */
      function showBanner(html, cls) {
        bannerEl.innerHTML = html;
        bannerEl.className = 'hr-banner show' + (cls ? ' ' + cls : '');
      }
      function hideBanner() {
        bannerEl.className = 'hr-banner';
        bannerEl.innerHTML = '';
      }

      /* ── 피치 생성 ────────────────────────────────────── */
      function makePitch() {
        var cfg = roundCfg(round);
        var id = cfg.pool[Math.floor(Math.random() * cfg.pool.length)];
        var def = PITCHES[id];
        var kmh = Math.round(rand(def.kmh[0], def.kmh[1]) + cfg.kmhBonus);
        var T = Math.max(0.45, (0.93 - (kmh - 120) * 0.0072) * cfg.speedK);
        var bm = cfg.breakMult;
        var B = { x: def.breakX * bm * rand(0.9, 1.1), y: def.breakY * bm * rand(0.9, 1.1) };
        var P;
        var inZone = Math.random() < cfg.inZone;
        if (inZone) {
          /* 존 76×94 비율에 맞춘 코스 배분 (가장자리 여유 12·14px) */
          var bx0 = ZONE.x0 + 12, bx1 = ZONE.x1 - 12, by0 = ZONE.y0 + 14, by1 = ZONE.y1 - 14;
          var mx = (bx0 + bx1) / 2, my = (by0 + by1) / 2;
          if (id === 'fastball') P = { x: rand(bx0, bx1), y: rand(by0, my + 4) };
          else if (id === 'curve') P = { x: rand(bx0, bx1), y: rand(my - 3, by1) };
          else if (id === 'slider') P = { x: rand(mx + 2, bx1), y: rand(by0 + 5, by1) };
          else if (id === 'fork') P = { x: rand(bx0 + 4, bx1 - 4), y: rand(my, by1) };
          else P = { x: rand(bx0, mx), y: rand(by0 + 6, by1) };
        } else {
          var side = Math.floor(Math.random() * 3);
          if (side === 0) P = { x: ZONE.x0 - rand(4, 11), y: rand(ZONE.y0 + 15, ZONE.y1 - 15) };
          else if (side === 1) P = { x: ZONE.x1 + rand(4, 11), y: rand(ZONE.y0 + 15, ZONE.y1 - 15) };
          else P = { x: rand(ZONE.x0 + 18, ZONE.x1 - 18), y: ZONE.y1 + rand(5, 11) };
        }
        return { def: def, kmh: kmh, T: T, B: B, P: P, inZone: inZone, flightT: 0, swung: false, hit: false, spinPhase: Math.random() * 6 };
      }

      function pitchPos(p, ft) {
        var t = clamp(ft / p.T, 0, 1);
        var A = Math.pow(t, 1.15);
        var F = Math.pow(t, p.def.pow || 2.5);
        var x = RELEASE.x + (p.P.x - RELEASE.x - p.B.x) * A + p.B.x * F;
        var y = RELEASE.y + (p.P.y - RELEASE.y - p.B.y) * A + p.B.y * F;
        /* 원근: 먼 마운드에서 작게 출발 → 홈플레이트 앞에서 묵직하게 커진다 */
        var r = 3.4 + 6.2 * Math.pow(t, 1.5);
        return { x: x, y: y, r: r, t: t };
      }
      /* 포수 미트(포수 눈높이 카메라): 화면 아래 오른쪽 끝에 아주 낮게 물러나,
         들어오는 공의 코스를 따라 살짝 움직이며 공을 받아 준다 */
      function catcherMitt(p) {
        var px = p && p.P ? p.P.x : 450, py = p && p.P ? p.P.y : 379;
        return {
          x: clamp(MITT.x + (px - 450) * 0.42, 488, 532),
          y: clamp(MITT.y + (py - 379) * 0.14, 526, 544)
        };
      }
      function pitchDrawPos(p, ft) {
        if (ft <= p.T) return pitchPos(p, ft);
        var k = clamp((ft - p.T) / 0.14, 0, 1);
        var m = catcherMitt(p);
        return { x: lerp(p.P.x, m.x, k), y: lerp(p.P.y, m.y, k), r: 9.6 + 2.0 * k, t: 1 };
      }

      /* ── 게임 진행 ────────────────────────────────────── */
      function startGame() {
        overlay.classList.remove('show');
        overlay.classList.remove('hr-cele');
        hideBanner();
        round = 0; roundScore = 0; oppScore = 0; totalScore = 0; totalHr = 0; totalHits = 0;
        bestBefore = (best === null || best === undefined) ? 0 : best;
        result = null; hitBall = null; pitch = null; swing.active = false; swing.t = 0; batFlip = null;
        popups.length = 0; parts.length = 0; fireworks.length = 0; confetti.length = 0;
        crowdJumpT = 0; crowd.mood = 'idle'; crowd.t = 0; crowd.dur = 0; shake = 0; flash = 0; slowT = 0; punch = 0; shock = null; celebT = 0; sadT = 0;
        bases = [false, false, false]; runnerAnims.length = 0;
        reticle.x = ZCX; reticle.y = ZCY;
        mode = 'bat';
        PS.aim.x = ZCX; PS.aim.y = ZCY; PS.power = 60; PS.spin.x = 0; PS.spin.y = 0;
        PS.pitch = null; PS.gauge = null; PS.t = 0; PS.balls = 0; PS.strikes = 0; PS.batter = null; PS.batterNum = 0;
        PS.result = null; PS.ball = null; PS.trail.length = 0; PS.timer = 0; PS.newBatter = false;
        if (powEl) powEl.value = '60';
        if (powValEl) powValEl.textContent = '60%';
        applyModeUI();
        updateSpinUi();
        startRound(0);
      }

      function startRound(n) {
        round = n; roundScore = 0; oppScore = 0; outs = 0; bases = [false, false, false]; runnerAnims.length = 0; pitchesRound = 0;
        phase = 'ready'; phaseT = 0; celebT = 0; sadT = 0; celebFwN = 0;
        mode = 'bat';
        result = null; hitBall = null; pitch = null; batFlip = null;
        PS.pitch = null; PS.gauge = null; PS.t = 0; PS.balls = 0; PS.strikes = 0; PS.result = null; PS.ball = null; PS.trail.length = 0; PS.timer = 0; PS.newBatter = false;
        PS.batter = ptMakeBatter(n + 1, 1, Math.random); PS.batterNum = 1;
        popups.length = 0; parts.length = 0; fireworks.length = 0; confetti.length = 0;
        crowd.mood = 'idle'; crowd.t = 0; crowd.dur = 0; crowdJumpT = 0;
        overlay.classList.remove('show');
        overlay.classList.remove('hr-cele');
        hideBanner();
        applyModeUI();
        updateHud();
        setPitchPanel(null);
        updateShootBtn(); updateScoutUi();
        var cfg = roundCfg(n);
        showBanner('<span class="b1">🏆 ' + cfg.name + ' 시작!</span><span class="b2">상대 ' + cfg.opp + ' · 3아웃이면 공수교대 — 5점 선취 승리!</span>', '');
        SND.play('start');
      }

      function startWindup() {
        hideBanner();
        pitch = makePitch();
        result = null; hitBall = null;
        swing.active = false; swing.t = 0;
        pitchesRound++;
        windupDur = roundCfg(round).windup;
        phase = 'windup'; phaseT = 0;
        setPitchPanel(pitch);
        updateHud();
        SND.play('ui');
      }

      function ballInZone(P) {
        return P.x >= ZONE.x0 && P.x <= ZONE.x1 && P.y >= ZONE.y0 && P.y <= ZONE.y1;
      }

      function doSwing() {
        if (phase !== 'flight' || !pitch || pitch.swung) return;
        pitch.swung = true;
        swing.active = true; swing.t = 0;
        SND.play('slash');
        /* 타이밍: 공이 플레이트를 통과하는 순간(pitch.T)과의 차(ms)
           코스: 스윙하는 순간 스윗스팟 원의 중심과 날아오는 공 중심의 거리(px) */
        var errMs = (pitch.flightT - pitch.T) * 1000;
        var bp = pitchDrawPos(pitch, pitch.flightT);
        var d = Math.sqrt((reticle.x - bp.x) * (reticle.x - bp.x) + (reticle.y - bp.y) * (reticle.y - bp.y));
        var out = judgeSwing(errMs, d);
        resolveOutcome(out);
      }

      function resolveTaken() {
        var out = ballInZone(pitch.P)
          ? { kind: 'strike', contact: false, taken: true }
          : { kind: 'ball', contact: false, taken: true };
        resolveOutcome(out);
      }

      function startHitBall(out) {
        var x0 = reticle.x, y0 = reticle.y;
        if (out.kind === 'hr') {
          hitBall = { kind: 'hr', t: 0, dur: 1.4, x0: x0, y0: y0, cx: clamp(450 + (x0 - 450) * 1.15, 110, 790), cy: -34, x1: clamp(450 + (x0 - 450) * 2.3 + rand(-46, 46), 120, 780), y1: -90, r0: 10.5, r1: 4.0, fw: false };
        } else if (out.kind === 'triple') {
          /* 3루타: 좌·우 중견수 키를 넘기는 라인드라이브 → 펜스까지 굴러간다 */
          var goLeft = x0 < 450;
          hitBall = { kind: 'triple', t: 0, dur: 1.05, x0: x0, y0: y0, cx: (x0 + (goLeft ? 260 : 640)) / 2, cy: 190, x1: goLeft ? rand(120, 170) : rand(730, 780), y1: 236, r0: 9.6, r1: 5.8 };
        } else if (out.kind === 'double') {
          hitBall = { kind: 'double', t: 0, dur: 0.95, x0: x0, y0: y0, cx: (x0 + (x0 < 450 ? 210 : 690)) / 2, cy: 140, x1: x0 < 450 ? rand(190, 260) : rand(640, 710), y1: 255, r0: 9.6, r1: 6.5 };
        } else if (out.kind === 'single') {
          hitBall = { kind: 'single', t: 0, dur: 0.7, x0: x0, y0: y0, cx: (x0 + (x0 < 450 ? 270 : 630)) / 2, cy: 220, x1: x0 < 450 ? rand(235, 305) : rand(595, 665), y1: 312, r0: 9.6, r1: 7.5 };
        } else if (out.kind === 'ground') {
          hitBall = { kind: 'ground', t: 0, dur: 0.55, x0: x0, y0: y0, cx: (x0 + (x0 < 450 ? 395 : 505)) / 2, cy: 430, x1: x0 < 450 ? rand(372, 420) : rand(480, 528), y1: 468, r0: 9.6, r1: 10 };
        } else {
          hitBall = { kind: 'foul', t: 0, dur: 0.8, x0: x0, y0: y0, cx: x0 < 450 ? 260 : 640, cy: 110, x1: x0 < 450 ? rand(40, 130) : rand(770, 860), y1: rand(230, 320), r0: 9.6, r1: 8 };
        }
      }

      /* ── 주자 진루: 모든 주자·타자가 HIT_ADV칸 진루, 홈(node 4)을 밟으면 1점 ──
         node: 0=홈 · 1=1루 · 2=2루 · 3=3루 · 4=홈(홈인) */
      function advanceRunners(kind) {
        var adv = HIT_ADV[kind] || 0;
        var runs = 0, moves = [];
        var nb = [false, false, false];
        for (var i = 2; i >= 0; i--) {
          if (!bases[i]) continue;
          var toNode = (i + 1) + adv;
          if (toNode >= 4) { runs++; moves.push({ fromNode: i + 1, toNode: 4, batter: false }); }
          else { nb[toNode - 1] = true; moves.push({ fromNode: i + 1, toNode: toNode, batter: false }); }
        }
        if (kind === 'hr') { runs++; moves.push({ fromNode: 0, toNode: 4, batter: true }); }
        else { var bn = clamp(adv, 1, 3); nb[bn - 1] = true; moves.push({ fromNode: 0, toNode: bn, batter: true }); }
        bases = nb;
        return { runs: runs, moves: moves };
      }
      function startRunnerAnims(moves, kind) {
        runnerAnims.length = 0;
        if (!moves.length) return;
        var baseDur = kind === 'hr' ? 0.92 : kind === 'triple' ? 0.9 : kind === 'double' ? 0.8 : 0.68;
        for (var i = 0; i < moves.length; i++) {
          var m = moves[i];
          runnerAnims.push({ fromNode: m.fromNode, toNode: m.toNode, batter: m.batter, t: 0,
            delay: m.batter ? 0.04 : (m.toNode === 4 ? 0.02 : 0.06),
            dur: baseDur * (m.toNode === 4 ? 1.0 : 0.84) });
        }
      }

      function resolveOutcome(out) {
        result = out;
        result.shown = false;
        if (out.contact) {
          pitch.hit = true;
          startHitBall(out);
          var gain = 0;
          if (out.kind === 'ground') {
            outs++;
          } else if (HIT_ADV[out.kind]) {
            var adv = advanceRunners(out.kind);
            gain = adv.runs;
            out.moves = adv.moves;
            roundScore += gain;
            totalScore += gain;
            totalHits++;
            if (out.kind === 'hr') totalHr++;
            startRunnerAnims(adv.moves, out.kind);
          }
          out.points = gain;
          out.dur = out.kind === 'hr' ? 2.4 : out.kind === 'triple' ? 1.55 : out.kind === 'double' ? 1.35 : 1.2;
          out.showAt = 0;
          contactFx(out);
          result.shown = true;
          applyBanner();
          playResultSound(out);
          /* ── 관중 반응: 안타·2·3루타 = 환호 / 홈런 = 열광 (상대 AI 타격·실점은 수비 모드에서 따로 처리) ── */
          if (out.kind === 'hr') {
            crowdReact('wild', 3.0);
            CrowdFX.play('homerun');
            confettiShower(54);
          } else if (HIT_ADV[out.kind]) {
            crowdReact('cheer', out.kind === 'triple' ? 1.9 : 1.5);
            CrowdFX.play('hit');
            confettiShower(out.kind === 'triple' ? 24 : 14);
          }
        } else if (out.kind === 'miss') {
          outs++;
          out.showAt = 0.16; out.dur = 1.05;
        } else if (out.kind === 'strike') {
          outs++;
          out.showAt = 0.16; out.dur = 1.05;
        } else {
          out.showAt = 0.12; out.dur = 0.95;
        }
        if (totalScore > (best === null ? 0 : best)) {
          best = totalScore;
          Arcade.storage.set(BEST_KEY, best);
        }
        phase = 'result'; phaseT = 0;
        updateHud();
      }

      function runWord(runs) {
        return runs >= 4 ? '만루 홈런!!' : runs === 3 ? '스리런 홈런!!' : runs === 2 ? '투런 홈런!' : '솔로 홈런!';
      }
      function applyBanner() {
        var r = result;
        if (!r) return;
        var sub = roundScore >= TARGET_SCORE ? '🎯 5점 선착! 라운드 승리!' : roundScore + ' / ' + TARGET_SCORE + '점';
        if (r.kind === 'hr') {
          showBanner('<span class="b1">+' + r.points + '점 ' + runWord(r.points) + '</span><span class="b2">비거리 ' + r.dist + 'm! · ' + sub + '</span>', 'hr');
        } else if (r.kind === 'triple' || r.kind === 'double' || r.kind === 'single') {
          var outTxt = r.kind === 'single' ? '타자 1루 출루' : r.kind === 'double' ? '타자 2루 출루' : '타자 3루 출루';
          var b2 = r.points > 0 ? '주자 홈인 +' + r.points + '점! · ' + sub : outTxt + ' · ' + sub;
          showBanner('<span class="b1">' + (r.points > 0 ? '+' + r.points + '점 ' : '') + HIT_LABEL[r.kind] + '!</span><span class="b2">' + b2 + '</span>', r.kind);
        } else if (r.kind === 'ground') {
          showBanner('<span class="b1">땅볼 아웃</span><span class="b2">아웃 +1</span>', 'miss');
        } else if (r.kind === 'foul') {
          showBanner('<span class="b1">파울!</span><span class="b2">아웃 카운트는 그대로</span>', '');
        } else if (r.kind === 'miss') {
          showBanner('<span class="b1">헛스윙!</span><span class="b2">아웃 +1</span>', 'miss');
        } else if (r.kind === 'strike') {
          showBanner('<span class="b1">스트라이크!</span><span class="b2">지켜봤어요 · 아웃 +1</span>', 'miss');
        } else if (r.kind === 'ball') {
          showBanner('<span class="b1">볼!</span><span class="b2">존을 벗어났어요</span>', '');
        }
      }

      function playResultSound(r) {
        if (r.kind === 'hr') { SND.play('clack'); SND.play('fanfare'); }
        else if (r.kind === 'triple' || r.kind === 'double' || r.kind === 'single') { SND.play('clack'); SND.play('correct'); }
        else if (r.kind === 'ground') { SND.play('bounce'); SND.play('wrong'); }
        else if (r.kind === 'foul') { SND.play('clack'); SND.play('bounce'); }
        else if (r.kind === 'miss' || r.kind === 'strike') { SND.play('wrong'); }
        else if (r.kind === 'ball') { SND.play('pickup'); }
      }

      function contactFx(out) {
        var px = reticle.x, py = reticle.y;
        var isHr = out.kind === 'hr';
        shake = isHr ? 0.40 : out.kind === 'triple' ? 0.32 : 0.22;
        flash = isHr ? 0.36 : out.kind === 'triple' ? 0.26 : 0.14;
        punch = isHr ? 1 : out.kind === 'triple' ? 0.8 : 0.55; punchX = px; punchY = py;
        shock = { x: px, y: py, t: 0, dur: isHr ? 0.42 : 0.28, hr: isHr };
        if (isHr) slowT = 0.11;
        var cols = isHr ? ['#fff', '#ffe27a', '#ffb13d', '#ff6a3d'] : out.kind === 'triple' ? ['#fff', '#ffd08a', '#ffb13d', '#fff3c4'] : ['#fff', '#ffe27a', '#bfe6ff'];
        addBurst(px, py, isHr ? 28 : out.kind === 'triple' ? 22 : 14, cols, 90, isHr ? 420 : out.kind === 'triple' ? 340 : 240, 0.55, 260);
        if (out.grade === 'PERFECT') addPopup(px, py - 40, 'PERFECT!', '#ffe27a', 30, false);
        else if (isHr) addPopup(px, py - 40, 'GREAT!', '#ffe27a', 26, false);
        if (out.points > 0) {
          /* 타격 순간 캔버스에 크게 뜨는 득점 이펙트: +1점 1루타! / +2점 투런 홈런! / +4점 만루 홈런!! */
          var col = isHr ? '#fff3c4' : out.kind === 'triple' ? '#ffd08a' : out.kind === 'double' ? '#a9ffcf' : '#d6f1ff';
          var label = '+' + out.points + '점 ' + (isHr ? runWord(out.points) : HIT_LABEL[out.kind] + '!');
          addPopup(px, py - 96, label, col, isHr ? 46 : 34, true);
        } else if (HIT_ADV[out.kind]) {
          addPopup(px, py - 90, HIT_LABEL[out.kind] + ' 진루!', '#d6f1ff', 32, true);
        }
      }

      function afterResult() {
        hideBanner();
        if (roundScore >= TARGET_SCORE) { roundClear(); return; }
        if (outs >= MAX_OUTS) { switchSides('pitch'); return; }
        startWindup();
      }

      /* ── 라운드 승리 → 세리머니 ───────────────────────── */
      function roundClear() {
        phase = 'ceremony'; phaseT = 0; celebT = 0; celebFwN = 0; fwTimer = 0.9;
        result = null; hitBall = null; pitch = null; swing.active = false; swing.t = 0;
        bases = [false, false, false]; runnerAnims.length = 0;
        setPitchPanel(null);
        pNameEl.textContent = '🏆 승리!'; pNameEl.style.color = '#ffe27a';
        pDescEl.textContent = '세리머니 타임! 배트 플립과 함께 양팔을 번쩍!';
        crowdReact('wild', 4.2);
        CrowdFX.play('homerun');
        celebrateStart();
        var cfg = roundCfg(round);
        if (cfg.final) {
          showBanner('<span class="b1">🏆 결승 승리!!</span><span class="b2">나 ' + roundScore + ' : ' + oppScore + ' 상대 — 우승이다!</span>', 'win');
        } else {
          showBanner('<span class="b1">🏆 ' + cfg.name + ' 승리!</span><span class="b2">나 ' + roundScore + ' : ' + oppScore + ' 상대 — 5점 선취! 승리 세리머니!</span>', 'win');
        }
        SND.play('fanfare');
        SND.play('evolve');
        updateHud();
      }

      function makeConfetti(x, y, vx, vy, color) {
        return { x: x, y: y, vx: vx, vy: vy, rot: rand(0, TAU), vr: rand(-9, 9), w: rand(5, 10), h: rand(8, 15),
          color: color || CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], life: 0, max: rand(2.8, 4.4), sway: rand(1.4, 3.2), ph: rand(0, TAU) };
      }
      function spawnConfettiPiece() {
        confetti.push(makeConfetti(rand(0, W), -14, rand(-30, 30), rand(20, 70)));
      }
      function celebrateStart() {
        crowdJumpT = 5.0; flash = Math.max(flash, 0.4); shake = Math.max(shake, 0.25);
        for (var i = 0; i < 150; i++) {
          confetti.push(makeConfetti(rand(0, W), rand(-H * 0.7, 80), rand(-150, 150), rand(10, 100)));
        }
        /* 손에서 공중으로 높이 띄우는 배트 플립 */
        batFlip = { t: 0, x: 368, y: 352, vx: rand(-30, 30), vy: -350, rot: rand(-0.4, 0.4), vr: rand(9, 13) };
        spawnFirework(rand(120, 780), rand(40, 150), CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], 0);
        spawnFirework(rand(120, 780), rand(40, 150), CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], 0.22);
        SND.play('boom');
      }

      function showRoundOverlay() {
        var cfg = roundCfg(round);
        overlay.classList.add('show');
        overlay.classList.add('hr-cele');
        over2Btn.hidden = true;
        if (cfg.final) {
          phase = 'win'; phaseT = 0; fwTimer = 0.5;
          var rec = totalScore > bestBefore;
          ovTitle.textContent = '🏆 우승!! 전설을 꺾었다!';
          ovSub.textContent = '64강 → 32강 → 16강 → 8강 → 4강 → 결승 제패! · ' + cfg.opp + ' ' + cfg.pitcher + ' 격파 · 홈런 ' + totalHr + '개';
          ovScore.textContent = '누적 ' + Arcade.fmtNumber(totalScore) + '점';
          newRecEl.hidden = !rec;
          if (rec) newRecEl.textContent = '🏆 신기록! 이전 최고 ' + Arcade.fmtNumber(bestBefore) + '점';
          retryBtn.textContent = '🔄 64강부터 다시 도전';
          overlayAction = 'restart';
          SND.play('fanfare');
        } else {
          phase = 'roundbreak'; phaseT = 0; fwTimer = 1.2;
          var next = roundCfg(round + 1);
          ovTitle.textContent = '🏆 ' + cfg.name + ' 승리!';
          ovSub.textContent = '나 ' + roundScore + '점 : 상대 ' + oppScore + '점 선취! 다음 상대는 ' + next.name + ' · ' + next.opp + '(' + next.pitcher + ' — ' + next.style + ')';
          ovScore.textContent = (round + 1) + ' / ' + ROUND_NAMES.length + ' 라운드 돌파';
          newRecEl.hidden = true;
          retryBtn.textContent = '▶ 다음 라운드 · ' + next.name;
          overlayAction = 'next';
        }
      }

      /* ── 라운드 패배 → 아쉬움 모션 + 재도전 ───────────── */
      function roundLose() {
        phase = 'lose'; phaseT = 0; sadT = 0;
        result = null; hitBall = null; pitch = null; swing.active = false; swing.t = 0;
        bases = [false, false, false]; runnerAnims.length = 0;
        hideBanner();
        swingBtn.classList.remove('ready');
        crowdReact('gloom', 2.6);
        CrowdFX.play('gloom');
        SND.play('gameover');
        updateHud();
      }

      function showLoseOverlay() {
        phase = 'over'; phaseT = 0;
        var cfg = roundCfg(round);
        overlay.classList.add('show');
        overlay.classList.remove('hr-cele');
        ovTitle.textContent = '😢 ' + cfg.name + ' 탈락…';
        ovSub.textContent = '아깝다! 상대가 먼저 5점 선착 — 나 ' + roundScore + '점 : 상대 ' + oppScore + '점 · ' + cfg.opp + ' ' + cfg.pitcher + '에게 막혔다';
        ovScore.textContent = '나 ' + Arcade.fmtNumber(roundScore) + ' : ' + Arcade.fmtNumber(oppScore) + ' 상대';
        newRecEl.hidden = true;
        retryBtn.textContent = '🔄 ' + cfg.name + ' 재도전';
        over2Btn.hidden = false;
        over2Btn.textContent = '⏮ 64강부터 다시';
        overlayAction = 'retry';
        setPitchPanel(null);
      }

      /* ════════════════════════════════════════════════════════
         공수교대 — 수비(투수) 모드 진행 (구 마구 스트라이크 병합)
         상대 AI 타자를 상대해 3아웃을 잡으면 다시 타자(공격) 모드로 교체
         ════════════════════════════════════════════════════════ */
      function newPitchBatter() {
        PS.batterNum++;
        PS.batter = ptMakeBatter(round + 1, PS.batterNum, Math.random);
        PS.balls = 0; PS.strikes = 0;
        updateScoutUi();
      }
      function addOppRuns(n) {
        if (!n) return;
        oppScore += n;
        updateHud();
      }
      /* 볼넷: 타자 1루 출루 + 밀려나는 주자 연쇄 진루 */
      function advanceWalk() {
        var moves = [], runs = 0, nb = bases.slice();
        if (bases[0]) {
          if (bases[1]) {
            if (bases[2]) { runs++; moves.push({ fromNode: 3, toNode: 4, batter: false }); }
            nb[2] = true; moves.push({ fromNode: 2, toNode: 3, batter: false });
          } else { nb[1] = true; moves.push({ fromNode: 1, toNode: 2, batter: false }); }
        }
        nb[0] = true; moves.push({ fromNode: 0, toNode: 1, batter: true });
        bases = nb;
        return { runs: runs, moves: moves };
      }

      /* 공수교대: 베이스(주자)·아웃(0/3)을 초기화하고 모드를 바꾼다 */
      function switchSides(next) {
        mode = next;
        outs = 0; bases = [false, false, false]; runnerAnims.length = 0;
        pitch = null; hitBall = null; result = null; swing.active = false; swing.t = 0;
        PS.pitch = null; PS.gauge = null; PS.t = 0; PS.balls = 0; PS.strikes = 0; PS.result = null; PS.ball = null; PS.trail.length = 0; PS.timer = 0; PS.newBatter = false; PS.lastOutcome = '';
        popups.length = 0; parts.length = 0;
        hideBanner();
        applyModeUI();
        updateHud();
        setPitchPanel(null);
        updateShootBtn();
        if (next === 'pitch') {
          phase = 'pswap'; phaseT = 0;
          if (!PS.batter) { PS.batter = ptMakeBatter(round + 1, 1, Math.random); PS.batterNum = 1; }
          updateScoutUi(); updateSpinUi();
          showBanner('<span class="b1">🔄 공수교대!</span><span class="b2">이제 우리가 수비(투수)! 3아웃을 잡으면 다시 공격 — 나 ' + roundScore + ' : ' + oppScore + ' 상대</span>', '');
          SND.play('ui');
        } else {
          phase = 'ready'; phaseT = 0;
          showBanner('<span class="b1">🔄 공수교대!</span><span class="b2">다시 공격(타자)! 나 ' + roundScore + ' : ' + oppScore + ' 상대 — 5점 선착!</span>', '');
          SND.play('ui');
        }
      }

      function startPitchAtBat() {
        hideBanner();
        PS.pitch = null; PS.gauge = null; PS.t = 0; PS.ball = null; PS.trail.length = 0; PS.result = null;
        phase = 'paim'; phaseT = 0;
        swing.active = false; swing.t = 0; hitBall = null; result = null;
        updateShootBtn();
        updatePitchChip(); updateScoutUi(); updateHud();
      }

      /* 투구 시작: 조준 완료 → ① 제구력 게이지 등장(바늘 왕복 시작) */
      function pShoot() {
        if (phase !== 'paim') return;
        var m = ptPitchModel(PS.spin, PS.power);
        m.aim0 = { x: PS.aim.x, y: PS.aim.y };
        m.baseKmh = m.kmh; m.baseT = m.T; m.baseBx = m.bx; m.baseBy = m.by; m.jbxBase = m.jbx; m.jbyBase = m.jby;
        PS.pitch = m;
        PS.gauge = { step: 1, pCtrl: null, ctrlGrade: null, ctrlWild: null, ctrlResult: null, pSpeed: null, speedResult: null };
        phase = 'pgauge'; phaseT = 0; PS.t = 0;
        PS.trail.length = 0; PS.ball = null;
        hideBanner();
        updateShootBtn(); updateHud();
        SND.play('ui');
      }

      /* 게이지 멈춤(2단계): ① 제구력 확정 → ② 스피드로 이어가고, ② 확정 즉시 투구 */
      function pAdvanceGauge() {
        if (phase !== 'pgauge' || !PS.pitch || !PS.gauge) return;
        var m = PS.pitch, g = PS.gauge;
        var p = pGaugePos();
        if (g.step === 1) {
          var c = ptApplyControlGauge(p, Math.random);
          g.pCtrl = p; g.ctrlGrade = c.grade; g.ctrlWild = c.wild; g.ctrlResult = c;
          g.step = 2; PS.t = 0;
          updateShootBtn();
          addPopup(450, 296, '① 제구력 ' + ptGradeText(c.grade, false), ptGradeColor(c.grade), 18, false);
          SND.play(c.grade === 'perfect' ? 'correct' : (c.wild ? 'wrong' : 'select'));
          updateHud();
          return;
        }
        var sres = ptApplySpeedGauge(p, m.baseKmh);
        g.pSpeed = p; g.speedResult = sres;
        var fin = ptFinalizePitch(m, g, { balls: PS.balls, strikes: PS.strikes }, PS.batter, Math.random);
        g.grade = fin.grade; g.wild = fin.wild;
        var fx = fin.fx, fy = fin.fy;
        phase = 'pwindup'; phaseT = 0; windupDur = 0.62;
        PS.trail.length = 0; PS.ball = null; PS.swingDone = false;
        updateShootBtn();
        updatePitchChip(m);
        var grade = fin.grade, wild = fin.wild;
        if (wild === 'middle') {
          addPopup(ZCX, ZONE.y0 - 14, '⚠️ 실투! 가운데 몰림!', '#ff6b7a', 18, true);
          SND.play('wrong');
        } else if (wild === 'outside') {
          addPopup(clamp(fx, 80, W - 80), clamp(fy, 70, 470), '⚠️ 실투! 존 밖!', '#ff8a5a', 17, false);
          SND.play('wrong');
        } else if (grade === 'perfect') {
          addPopup(clamp(fx, 70, W - 70), Math.max(80, fy - 30), '🎯 완벽 제구! ' + m.kmh + 'km/h', '#7dffa8', 18, true);
          SND.play('correct');
        } else if (grade === 'good') {
          addPopup(clamp(fx, 70, W - 70), Math.max(80, fy - 30), '제구 성공', '#cde7ff', 15, false);
        } else if (grade === 'shake') {
          addPopup(clamp(fx, 70, W - 70), Math.max(80, fy - 30), '⚠️ 흔들림!', '#ffb15a', 17, false);
          SND.play('bounce');
        }
        updateHud();
        SND.play('whoosh');
      }

      function pOnPlate() {
        var m = PS.pitch, res = m.res;
        var fx = res.final.x, fy = res.final.y;
        PS.ball = { x: fx, y: fy, r: 9.6 };
        PS.t = m.T;
        phase = 'presult'; phaseT = 0;
        pApplyOutcome(res);
      }

      /* 상대 AI 타자 승부 결과 적용 — 상대 안타·홈런이면 관중 숙연 + 아쉬움 탄식, 삼진이면 관중 환호 + 삼진 환호성 */
      function pApplyOutcome(res) {
        var out = res.outcome;
        var fx = res.final.x, fy = res.final.y;
        var px = clamp(fx, 90, W - 90), py = Math.max(80, fy - 34);
        reticle.x = clamp(fx, ZONE.x0, ZONE.x1); reticle.y = clamp(fy, ZONE.y0, ZONE.y1);
        PS.lastOutcome = out;
        PS.result = null;
        PS.timer = 1.2;
        var bannerCls = '', b1 = '', b2 = '';
        if (out === 'called' || out === 'swingmiss') {
          PS.strikes++;
          if (PS.strikes >= 3) {
            outs++;
            var label = out === 'called' ? '루킹 삼진!' : '헛스윙 삼진!';
            b1 = 'STRIKE OUT! ' + label; b2 = '삼진! 아웃 +1 · 관중 환호!'; bannerCls = 'clear';
            addPopup(px, py, 'K!', '#ffd24d', 36, true);
            addPopup(px, py - 42, label, '#ffe27a', 18, false);
            addBurst(fx, fy, 24, ['#ffffff', '#ffe27a', '#9fe8ff', '#ffd24d'], 80, 300, 0.55, 200);
            confettiShower(24);
            crowdReact('cheer', 1.8);
            CrowdFX.play('strikeout');
            SND.play('combo');
            PS.balls = 0; PS.strikes = 0; PS.newBatter = true; PS.timer = 1.8;
            PS.result = { kind: 'strikeout', contact: false, points: 0, dur: 1.8, shown: true };
          } else {
            b1 = out === 'called' ? '스트라이크!' : '헛스윙!';
            b2 = (out === 'called' ? '루킹 스트라이크' : '방망이가 헛돌았다') + ' · B ' + PS.balls + ' · S ' + PS.strikes;
            addPopup(px, py, out === 'called' ? 'STRIKE' : 'SWING!', out === 'called' ? '#ffd24d' : '#ff8a9a', 20, false);
            SND.play(out === 'called' ? 'correct' : 'slash');
            PS.timer = 1.05;
            PS.result = { kind: out, contact: false, points: 0, dur: 1.05, shown: true };
          }
        } else if (out === 'ball') {
          PS.balls++;
          if (PS.balls >= 4) {
            var w = advanceWalk();
            PS.result = { kind: 'walk', contact: false, points: w.runs, dur: 1.65, shown: true };
            if (w.moves.length) startRunnerAnims(w.moves, 'walk');
            addOppRuns(w.runs);
            b1 = '볼넷!';
            b2 = w.runs > 0 ? ('밀어내기 실점 +' + w.runs + ' · 상대 ' + oppScore + ' / 5') : ('타자 1루 출루 · 상대 ' + oppScore + ' / 5');
            bannerCls = 'miss';
            addPopup(px, py, 'BALL 4', '#bfe0ff', 20, false);
            SND.play('bounce');
            PS.balls = 0; PS.strikes = 0; PS.newBatter = true; PS.timer = 1.7;
          } else {
            b1 = '볼!'; b2 = '카운트 B ' + PS.balls + ' · S ' + PS.strikes + ' · 상대 ' + oppScore + ' / 5';
            addPopup(px, py, 'BALL', '#bfe0ff', 19, false);
            SND.play('bounce');
            PS.timer = 1.0;
            PS.result = { kind: 'ball', contact: false, points: 0, dur: 1.0, shown: true };
          }
        } else if (out === 'foul') {
          if (PS.strikes < 2) PS.strikes++;
          b1 = '파울!'; b2 = '스트라이크 +1 · B ' + PS.balls + ' · S ' + PS.strikes;
          addPopup(px, py, 'FOUL', '#ffd7de', 18, false);
          SND.play('clack');
          PS.timer = 1.2;
          PS.result = { kind: 'foul', contact: true, points: 0, dur: 1.2, shown: true };
          startHitBall({ kind: 'foul' });
        } else if (out === 'out') {
          outs++;
          b1 = '범타 아웃!'; b2 = '아웃 +1 · 나 ' + roundScore + ' : ' + oppScore + ' 상대';
          addPopup(px, py, 'OUT!', '#7dffa8', 22, true);
          SND.play('pocket');
          PS.balls = 0; PS.strikes = 0; PS.newBatter = true; PS.timer = 1.5;
          PS.result = { kind: 'out', contact: true, points: 0, dur: 1.5, shown: true };
          startHitBall({ kind: 'ground' });
        } else if (out === 'hit') {
          var kind = (res.hard && Math.random() < 0.3) ? 'double' : 'single';
          var adv = advanceRunners(kind);
          PS.result = { kind: kind, contact: true, points: adv.runs, moves: adv.moves, dur: 1.85, shown: true };
          startRunnerAnims(adv.moves, kind);
          startHitBall({ kind: kind });
          addOppRuns(adv.runs);
          b1 = HIT_LABEL[kind] + ' 허용!';
          b2 = adv.runs > 0 ? ('실점 +' + adv.runs + ' · 상대 ' + oppScore + ' / 5') : ('주자 진루 · 상대 ' + oppScore + ' / 5');
          bannerCls = 'miss';
          addPopup(px, py, '상대 ' + HIT_LABEL[kind], '#ffb15a', 24, true);
          crowdReact('gloom', 2.0);
          CrowdFX.play('gloom');
          SND.play('clack'); SND.play('wrong');
          PS.balls = 0; PS.strikes = 0; PS.newBatter = true; PS.timer = 1.9;
        } else if (out === 'homerun') {
          var advh = advanceRunners('hr');
          PS.result = { kind: 'hr', contact: true, points: advh.runs, moves: advh.moves, dur: 2.3, shown: true };
          startRunnerAnims(advh.moves, 'hr');
          startHitBall({ kind: 'hr' });
          addOppRuns(advh.runs);
          b1 = '😱 상대 홈런! 실점 +' + advh.runs;
          b2 = '상대 ' + oppScore + ' / 5' + (oppScore >= TARGET_SCORE ? ' — 탈락 위기!' : '');
          bannerCls = 'miss';
          addPopup(px, py, '상대 홈런!', '#ff8a9a', 28, true);
          crowdReact('gloom', 2.4);
          CrowdFX.play('gloom');
          SND.play('clack'); SND.play('wrong');
          PS.balls = 0; PS.strikes = 0; PS.newBatter = true; PS.timer = 2.35;
        }
        showBanner('<span class="b1">' + b1 + '</span><span class="b2">' + b2 + '</span>', bannerCls);
        updateHud();
      }

      function pAfterResult() {
        hideBanner();
        if (oppScore >= TARGET_SCORE) { roundLose(); return; }
        if (outs >= MAX_OUTS) { switchSides('bat'); return; }
        if (PS.newBatter) { PS.newBatter = false; newPitchBatter(); }
        startPitchAtBat();
      }

      /* 수비 모드 시간 진행 */
      function stepPitch(dt) {
        var i;
        for (i = PS.trail.length - 1; i >= 0; i--) {
          PS.trail[i].life -= dt * 1.6;
          if (PS.trail[i].life <= 0) PS.trail.splice(i, 1);
        }
        if (phase === 'lose') {
          phaseT += dt; sadT += dt;
          if (phaseT >= 1.1) showLoseOverlay();
          return;
        }
        if (phase === 'over') return;
        if (phase === 'pswap') {
          phaseT += dt;
          if (phaseT >= 1.25) startPitchAtBat();
        } else if (phase === 'paim') {
          phaseT += dt;
        } else if (phase === 'pgauge') {
          phaseT += dt; PS.t += dt;
        } else if (phase === 'pwindup') {
          phaseT += dt;
          if (phaseT >= windupDur) {
            phase = 'pflight'; phaseT = 0; PS.t = 0; PS.trail.length = 0; PS.swingDone = false;
            swing.active = false; swing.t = 0;
            SND.play('whoosh');
          }
        } else if (phase === 'pflight') {
          phaseT += dt; PS.t += dt;
          var m = PS.pitch;
          if (!m) { startPitchAtBat(); return; }
          /* 상대 AI 타자 스윙 타이밍 — 변화구는 꺾이기 전에 방망이가 먼저 지나가도록 살짝 이르게 (헛스윙) */
          var swingLead = 0.19 + (m.type === 'fastball' ? 0 : (m.type === 'slider' ? 0.025 : 0.045));
          if (m.speedRatio) swingLead = clamp(swingLead + (m.speedRatio < 0.85 ? (0.85 - m.speedRatio) * 0.42 : -(m.speedRatio - 0.85) * 0.16), 0.05, 0.34);
          if (m.res.swing && !PS.swingDone && PS.t >= Math.max(0, m.T - swingLead)) {
            PS.swingDone = true; swing.active = true; swing.t = 0;
            SND.play('slash');
          }
          var u = clamp(PS.t / m.T, 0, 1);
          var bp = ptBallPosAt(m, m.aim, u);
          PS.ball = bp;
          var tl = PS.trail.length ? PS.trail[PS.trail.length - 1] : null;
          if (!tl || Math.abs(tl.x - bp.x) + Math.abs(tl.y - bp.y) >= 2.5) {
            PS.trail.push({ x: bp.x, y: bp.y, r: bp.r, life: 1 });
            if (PS.trail.length > 40) PS.trail.shift();
          }
          if (u >= 1) pOnPlate();
        } else if (phase === 'presult') {
          phaseT += dt;
          if (hitBall) hitBall.t += dt;
          if (phaseT >= PS.timer) pAfterResult();
        }
      }

      /* ── 입자 · 팝업 · 불꽃놀이 ───────────────────────── */
      function addPopup(x, y, text, color, size, big) {
        popups.push({ x: x, y: y, text: text, color: color || '#fff', size: size || 22, life: 0, dur: big ? 1.5 : 1.05, big: !!big });
      }
      function addBurst(x, y, n, colors, spMin, spMax, life, gravity) {
        for (var i = 0; i < n; i++) {
          var a = Math.random() * TAU, sp = rand(spMin, spMax);
          parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: life * rand(0.6, 1), max: life, color: colors[Math.floor(Math.random() * colors.length)], r: rand(1.6, 3.4), g: gravity });
        }
      }
      function spawnFirework(x, y, color, delay) {
        var sparks = [];
        for (var i = 0; i < 24; i++) {
          sparks.push({ a: (i / 24) * TAU + rand(-0.12, 0.12), sp: rand(28, 80), r: rand(1.5, 2.8) });
        }
        fireworks.push({ x: x, y: y, t: -(delay || 0), dur: rand(0.95, 1.35), color: color, sparks: sparks, core: rand(9, 15) });
      }
      function spawnHomeRunFireworks() {
        crowdJumpT = 2.4; flash = Math.max(flash, 0.45); shake = Math.max(shake, 0.28);
        var cols = ['#ffd23d', '#ff5c6d', '#67e8f9', '#c084fc', '#7dff9a', '#fff6c4'];
        for (var i = 0; i < 4; i++) {
          spawnFirework(rand(110, 790), rand(24, 150), cols[Math.floor(Math.random() * cols.length)], i * 0.13);
        }
        SND.play('boom');
      }

      /* ── 그리기 ───────────────────────────────────────── */
      function drawSky() {
        var g = ctx.createLinearGradient(0, 0, 0, WALL_Y);
        g.addColorStop(0, '#070d2c'); g.addColorStop(0.55, '#22357e'); g.addColorStop(1, '#5d64c4');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        for (var i = 0; i < 26; i++) {
          var sx = (i * 173.3 + 31) % W, sy = 4 + (i * 37.7) % 44;
          var tw = 0.5 + 0.5 * Math.sin(time * 2 + i * 1.7);
          ctx.globalAlpha = 0.18 + 0.5 * tw * (1 - sy / 90);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx, sy, 2, 2);
        }
        ctx.globalAlpha = 1;
      }

      function drawLightTower(x, y) {
        ctx.strokeStyle = '#2b3670'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x, 60); ctx.lineTo(x, y + 16); ctx.stroke();
        ctx.fillStyle = '#1a2352'; rr(ctx, x - 24, y - 4, 48, 22, 5); ctx.fill();
        var wildK = (crowd.mood === 'wild' && crowdEnv() > 0) ? crowdEnv() : 0;
        for (var c = 0; c < 3; c++) {
          for (var r = 0; r < 2; r++) {
            var lx = x - 15 + c * 15, ly = y + 2 + r * 9;
            var strob = wildK > 0 ? (0.55 + 0.75 * Math.abs(Math.sin(time * 21 + c * 1.9 + r * 2.3))) : 1;   // 홈런 열광: 조명탑 스트로브
            var glow = (0.75 + 0.25 * Math.sin(time * 3 + c + r)) * strob;
            var gr = 12 + 4 * wildK;
            var gg = ctx.createRadialGradient(lx, ly, 1, lx, ly, gr);
            gg.addColorStop(0, 'rgba(255,250,210,' + clamp(0.85 * glow, 0, 1) + ')');
            gg.addColorStop(1, 'rgba(255,240,180,0)');
            ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(lx, ly, gr, 0, TAU); ctx.fill();
            ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(lx, ly, 2.8, 0, TAU); ctx.fill();
          }
        }
      }

      function drawScoreboard() {
        var x = 344, y = 4, w = 212, h = 49;
        ctx.fillStyle = '#070c26'; rr(ctx, x, y, w, h, 7); ctx.fill();
        ctx.strokeStyle = '#ffcf3d'; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe27a'; ctx.font = '900 15px ' + MONO;
        ctx.fillText('DONG-GU PARK', x + w / 2, y + 13);
        ctx.fillStyle = '#8fc7ff'; ctx.font = '800 8px ' + MONO;
        ctx.fillText('HOME RUN DERBY', x + w / 2, y + 25);
        ctx.fillStyle = '#fff'; ctx.font = '900 11px ' + MONO;
        ctx.fillText(roundCfg(round).tag + '  ·  나 ' + roundScore + ' : ' + oppScore + ' 상대', x + w / 2, y + 38);
      }

      /* ── 관중 반응 연출 ────────────────────────────────────
         idle: 잔잔히 / cheer(안타·삼진): 가볍게 뛰며 양팔 들어 환호 /
         wild(홈런): 크게 점프·파도타기·양손 흔들기·조명 스트로브·카메라 플래시 /
         gloom(상대 AI 안타·홈런): 숙연히 내려앉아 시무룩 */
      function crowdEnv() {
        if (!crowd.dur || crowd.mood === 'idle') return 0;
        return clamp(Math.min(crowd.t / 0.12, (crowd.dur - crowd.t) / 0.4), 0, 1);
      }
      function drawCrowd() {
        var mood = crowd.mood, env = crowdEnv();
        var i;
        for (i = 0; i < CROWD.length; i++) {
          var c = CROWD[i];
          var jy = 0, armK = 0, sway = 0, bodyK = 0;
          if (mood === 'wild' && env > 0) {
            var wave = 0.5 + 0.5 * Math.sin(time * 7.5 - c.x * 0.026);          // 왼쪽→오른쪽 파도타기
            jy = (3 + wave * 7) * Math.abs(Math.sin(time * 12.5 + c.ph)) * env;
            armK = (0.85 + 0.25 * Math.sin(time * 15 + c.ph * 2)) * env;
            sway = Math.sin(time * 9 + c.ph) * 1.2;
            bodyK = env;
          } else if (mood === 'cheer' && env > 0) {
            jy = Math.abs(Math.sin(time * 10 + c.ph)) * 3.4 * env;
            armK = (0.7 + 0.2 * Math.sin(time * 13 + c.ph)) * env;
            sway = Math.sin(time * 11 + c.ph) * 0.6;
            bodyK = env;
          } else if (mood === 'gloom' && env > 0) {
            sway = Math.sin(time * 1.8 + c.ph) * 0.9;
            var sink = 2.2 * env;
            ctx.globalAlpha = 0.80;
            ctx.fillStyle = '#1b2456';
            ctx.beginPath(); ctx.arc(c.x + sway, c.y + sink, c.r, 0, TAU); ctx.fill();
            ctx.globalAlpha = 0.55;
            ctx.fillStyle = c.c;
            ctx.beginPath(); ctx.arc(c.x + sway, c.y + sink, c.r * 0.55, 0, TAU); ctx.fill();
            ctx.globalAlpha = 1;
            continue;
          } else if (crowdJumpT > 0) {
            jy = Math.abs(Math.sin(time * 11 + c.ph)) * 5.0;
          }
          var hx = c.x + sway, hy = c.y - jy;
          if (armK > 0.05 && (i % 3) !== 0) {
            /* 양팔 짧게 들어 흔들기 (V자) — 줄무늬 없이 잔잔하게 */
            var al = c.r + 1.0 + (mood === 'wild' ? 3.4 : 2.0) * armK;
            var aw = Math.sin(time * (mood === 'wild' ? 13 : 11) + c.ph * 3) * (mood === 'wild' ? 1.6 : 1.0) * armK;
            var axL = hx - c.r - 1.2 - 1.2 * armK + aw * 0.5;
            var axR = hx + c.r + 1.2 + 1.2 * armK - aw * 0.5;
            var ay = hy - al;
            ctx.globalAlpha = 0.9;
            ctx.lineCap = 'round';
            ctx.strokeStyle = c.c; ctx.lineWidth = 1.7;
            ctx.beginPath(); ctx.moveTo(hx - c.r * 0.72, hy - c.r * 0.15); ctx.lineTo(axL, ay); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(hx + c.r * 0.72, hy - c.r * 0.15); ctx.lineTo(axR, ay); ctx.stroke();
            ctx.fillStyle = '#fff6d8';
            ctx.beginPath(); ctx.arc(axL, ay, 1.3, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.arc(axR, ay, 1.3, 0, TAU); ctx.fill();
          }
          /* 머리 */
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = c.c;
          ctx.beginPath(); ctx.arc(hx, hy, c.r, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(36,30,60,.35)';
          ctx.beginPath(); ctx.arc(hx, hy - c.r * 0.25, c.r * 0.62, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
        }
        ctx.globalAlpha = 1;
        /* 열광·환호 때 스탠드를 쓸고 가는 조명 스위프 */
        if ((mood === 'wild' || mood === 'cheer') && env > 0) {
          var sx = ((time * (mood === 'wild' ? 520 : 340)) % (W + 320)) - 160;
          var lg = ctx.createLinearGradient(sx - 150, 0, sx + 150, 0);
          var la = (mood === 'wild' ? 0.34 : 0.20) * env;
          lg.addColorStop(0, 'rgba(255,244,200,0)');
          lg.addColorStop(0.5, 'rgba(255,244,200,' + la.toFixed(3) + ')');
          lg.addColorStop(1, 'rgba(255,244,200,0)');
          ctx.save();
          ctx.beginPath(); ctx.rect(0, 56, W, WALL_Y - 56); ctx.clip();
          ctx.fillStyle = lg; ctx.fillRect(0, 56, W, WALL_Y - 56);
          ctx.restore();
        }
        /* 열광 홈런: 관중석 위로 반짝이는 카메라 플래시 */
        if (mood === 'wild' && env > 0) {
          for (var k = 0; k < 14; k++) {
            var tw = Math.sin(time * 23 + k * 2.7);
            if (tw > 0.86) {
              var fx2 = ((k * 137.5 + 53) % (W - 20)) + 10, fy2 = 62 + ((k * 53) % 78);
              ctx.fillStyle = 'rgba(255,255,240,' + ((tw - 0.86) / 0.14).toFixed(3) + ')';
              ctx.beginPath(); ctx.arc(fx2, fy2, 3.4, 0, TAU); ctx.fill();
            }
          }
        }
      }

      function drawStadium() {
        /* 스탠드 (낮은 카메라 — 담장 위로 관중석이 낮게 깔린다) */
        ctx.fillStyle = '#0d1340'; ctx.fillRect(0, 56, W, WALL_Y - 56);
        var sg = ctx.createLinearGradient(0, 56, 0, WALL_Y);
        sg.addColorStop(0, 'rgba(70,92,200,.55)'); sg.addColorStop(1, 'rgba(18,24,78,.08)');
        ctx.fillStyle = sg; ctx.fillRect(0, 56, W, WALL_Y - 56);
        /* 관중 (안타·홈런·삼진 반응 포함) */
        drawCrowd();
        /* 난간 */
        ctx.fillStyle = '#3f56b8'; ctx.fillRect(0, 52, W, 4);
        /* 스코어보드 · 조명탑 */
        drawScoreboard();
        drawLightTower(92, 16);
        drawLightTower(W - 92, 16);
        /* 외야 담장 */
        var wg = ctx.createLinearGradient(0, WALL_Y, 0, WALL_B);
        wg.addColorStop(0, '#155a3e'); wg.addColorStop(1, '#0d3f2c');
        ctx.fillStyle = wg; ctx.fillRect(0, WALL_Y, W, WALL_B - WALL_Y);
        ctx.fillStyle = '#ffe27a'; ctx.fillRect(0, WALL_Y, W, 2.5);
        ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.font = '900 9px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('DONG-GU PARK  ★  HOME RUN DERBY  ★  DONG-GU PARK  ★  HOME RUN DERBY', W / 2, WALL_Y + 8);
        ctx.fillStyle = '#8fe5c0'; ctx.font = '800 8px ' + MONO;
        ctx.fillText('95m', 86, WALL_Y + 8); ctx.fillText('120m', W - 86, WALL_Y + 8);
        /* 파울 폴 */
        ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(30, WALL_Y); ctx.lineTo(30, 88); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W - 30, WALL_Y); ctx.lineTo(W - 30, 88); ctx.stroke();
      }

      /* ── 흙길·분필선 도우미 ── */
      function dirtStrip(x1, y1, x2, y2, w1, w2) {
        var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy) || 1;
        var nx = -dy / L, ny = dx / L;
        ctx.beginPath();
        ctx.moveTo(x1 + nx * w1, y1 + ny * w1);
        ctx.lineTo(x2 + nx * w2, y2 + ny * w2);
        ctx.lineTo(x2 - nx * w2, y2 - ny * w2);
        ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
        ctx.closePath(); ctx.fill();
      }
      function chalkLine(x1, y1, x2, y2, w1, w2, alpha) {
        /* 흰 석회선: 홈 쪽은 굵고 먼 쪽은 가늘어지는 원근 사다리꼴 */
        var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy) || 1;
        var nx = -dy / L, ny = dx / L;
        ctx.beginPath();
        ctx.moveTo(x1 + nx * w1, y1 + ny * w1);
        ctx.lineTo(x2 + nx * w2, y2 + ny * w2);
        ctx.lineTo(x2 - nx * w2, y2 - ny * w2);
        ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,' + (alpha == null ? 0.92 : alpha) + ')';
        ctx.fill();
      }
      function fieldFanStripes(vpx, vpy, nFan, lightA, darkA) {
        /* 소실점에서 부채꼴로 뻗는 잔디 깎기 줄무늬 (이미 clip 된 상태에서 호출) */
        for (var i = 0; i < nFan; i++) {
          var a0 = -0.10 + (i / nFan) * (Math.PI + 0.20);
          var a1 = -0.10 + ((i + 1) / nFan) * (Math.PI + 0.20);
          ctx.beginPath(); ctx.moveTo(vpx, vpy); ctx.arc(vpx, vpy, 840, a0, a1); ctx.closePath();
          ctx.fillStyle = (i % 2 === 0) ? 'rgba(255,255,255,' + lightA + ')' : 'rgba(0,34,16,' + darkA + ')';
          ctx.fill();
        }
      }

      function drawField() {
        var i;
        /* ── 잔디 밑판 ── */
        var g = ctx.createLinearGradient(0, WALL_B, 0, H);
        g.addColorStop(0, '#1c7c46'); g.addColorStop(0.45, '#279955'); g.addColorStop(1, '#2ea25c');
        ctx.fillStyle = g; ctx.fillRect(0, WALL_B, W, H - WALL_B);
        /* 파울 지역은 살짝 어둡게 → 페어 지역이 또렷하게 */
        ctx.fillStyle = 'rgba(6,26,20,.17)';
        ctx.beginPath();
        ctx.moveTo(0, WALL_B); ctx.lineTo(30, WALL_Y); ctx.lineTo(PLATE.x, PLATE.y);
        ctx.lineTo(W - 30, WALL_Y); ctx.lineTo(W, WALL_B); ctx.lineTo(W, H); ctx.lineTo(0, H);
        ctx.closePath(); ctx.fill();

        /* ── 잔디 깎기 줄무늬: 소실점(450, 118)에서 홈 쪽으로 부채꼴로 뻗는 사선 잔디결 ── */
        var vpx = 450, vpy = 118, nFan = 14;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(30, WALL_Y); ctx.lineTo(W - 30, WALL_Y);
        ctx.lineTo(PLATE.x + 3, PLATE.y - 2); ctx.lineTo(PLATE.x - 3, PLATE.y - 2);
        ctx.closePath(); ctx.clip();
        fieldFanStripes(vpx, vpy, nFan, 0.085, 0.11);
        ctx.restore();

        /* ── 워닝트랙: 담장 앞 흙 길 + 경계 흰 선 ── */
        var wt = ctx.createLinearGradient(0, WALL_B, 0, WARN_Y);
        wt.addColorStop(0, '#a87a4e'); wt.addColorStop(1, '#c69463');
        ctx.fillStyle = wt; ctx.fillRect(0, WALL_B, W, WARN_Y - WALL_B);
        ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(0, WARN_Y - 1, W, 2.3);
        ctx.fillStyle = 'rgba(50,28,10,.30)'; ctx.fillRect(0, WARN_Y + 1.3, W, 2.2);

        /* ── 내야 잔디 다이아몬드 (홈–1루–2루–3루) ── */
        var ig = ctx.createLinearGradient(0, B2.y, 0, PLATE.y);
        ig.addColorStop(0, '#319f5d'); ig.addColorStop(1, '#3aae69');
        ctx.fillStyle = ig;
        ctx.beginPath(); ctx.moveTo(PLATE.x, PLATE.y - 4); ctx.lineTo(B1.x, B1.y); ctx.lineTo(B2.x, B2.y); ctx.lineTo(B3.x, B3.y); ctx.closePath(); ctx.fill();
        ctx.save();
        ctx.beginPath(); ctx.moveTo(PLATE.x, PLATE.y - 4); ctx.lineTo(B1.x, B1.y); ctx.lineTo(B2.x, B2.y); ctx.lineTo(B3.x, B3.y); ctx.closePath(); ctx.clip();
        fieldFanStripes(vpx, vpy, nFan, 0.075, 0.10);
        ctx.restore();

        /* ── 베이스패스 흙길 (홈→1루·3루, 1·3루→2루) + 베이스 흙 자리 ── */
        var dg = ctx.createLinearGradient(0, B2.y, 0, H);
        dg.addColorStop(0, '#cf9a62'); dg.addColorStop(0.45, '#bd8149'); dg.addColorStop(1, '#a76b39');
        ctx.fillStyle = dg;
        dirtStrip(452, 505, B1.x, B1.y, 15, 7.5);
        dirtStrip(448, 505, B3.x, B3.y, 15, 7.5);
        dirtStrip(B1.x, B1.y, B2.x, B2.y, 7.5, 4.2);
        dirtStrip(B3.x, B3.y, B2.x, B2.y, 7.5, 4.2);
        ctx.beginPath(); ctx.ellipse(B1.x, B1.y, 31, 9.5, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(B3.x, B3.y, 31, 9.5, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(B2.x, B2.y, 15, 5, 0, 0, TAU); ctx.fill();

        /* ── 홈 주변 흙 원 (타석·포수석을 감싸는 큰 타원) + 흙 경계선 ── */
        var hg = ctx.createRadialGradient(HOME_DIRT.x, HOME_DIRT.y - 14, 20, HOME_DIRT.x, HOME_DIRT.y, HOME_DIRT.rx);
        hg.addColorStop(0, '#d39b61'); hg.addColorStop(0.55, '#bd8049'); hg.addColorStop(1, '#9c6234');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.ellipse(HOME_DIRT.x, HOME_DIRT.y, HOME_DIRT.rx, HOME_DIRT.ry, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,234,200,.42)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(HOME_DIRT.x, HOME_DIRT.y - 0.8, HOME_DIRT.rx - 1.4, HOME_DIRT.ry - 1.4, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(86,48,16,.58)'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.ellipse(HOME_DIRT.x, HOME_DIRT.y, HOME_DIRT.rx, HOME_DIRT.ry, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(120,70,30,.16)'; ctx.lineWidth = 2;
        for (i = 0; i < 3; i++) {
          ctx.beginPath(); ctx.ellipse(HOME_DIRT.x, HOME_DIRT.y + 8, 70 + i * 44, 20 + i * 13, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
        }

        /* ── 베이스(흰 베이스 백) ── */
        drawBase(B1.x, B1.y, 7); drawBase(B3.x, B3.y, 7); drawBase(B2.x, B2.y, 4.4);

        /* ── 1·3루 파울라인: 선명한 흰 석회선 (홈 → 파울 폴) ── */
        chalkLine(PLATE.x - 3, PLATE.y - 6, 32, WALL_Y + 1, 3.6, 1.9, 0.30);
        chalkLine(PLATE.x + 3, PLATE.y - 6, W - 32, WALL_Y + 1, 3.6, 1.9, 0.30);
        chalkLine(PLATE.x - 3, PLATE.y - 6, 31, WALL_Y + 1, 2.5, 1.25, 0.95);
        chalkLine(PLATE.x + 3, PLATE.y - 6, W - 31, WALL_Y + 1, 2.5, 1.25, 0.95);

        /* ── 온덱 서클 (3루 쪽 파울 지역) ── */
        ctx.save();
        var og = ctx.createRadialGradient(ONDECK.x - 12, ONDECK.y - 4, 4, ONDECK.x, ONDECK.y, ONDECK.rx);
        og.addColorStop(0, '#d49c63'); og.addColorStop(1, '#a56b3a');
        ctx.fillStyle = og;
        ctx.beginPath(); ctx.ellipse(ONDECK.x, ONDECK.y, ONDECK.rx, ONDECK.ry, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(ONDECK.x, ONDECK.y, ONDECK.rx, ONDECK.ry, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(ONDECK.x, ONDECK.y, ONDECK.rx - 11, ONDECK.ry - 4, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.font = '900 8px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('ON DECK', ONDECK.x, ONDECK.y + 0.5);
        ctx.restore();

        /* ── 타석 박스(좌·우) · 포수석 박스: 흰 분필 라인 ── */
        ctx.save();
        ctx.lineJoin = 'round';
        var boxes = [
          [[320, 458], [424, 452], [430, 526], [298, 530]],      // 우타자 박스(화면 왼쪽)
          [[476, 452], [580, 458], [602, 530], [470, 526]],      // 좌타자 박스(화면 오른쪽)
          [[398, 534], [502, 534], [516, 558], [384, 558]]       // 포수석 박스(홈 뒤)
        ];
        for (i = 0; i < boxes.length; i++) {
          var bx3 = boxes[i];
          ctx.beginPath(); ctx.moveTo(bx3[0][0], bx3[0][1]);
          for (var k = 1; k < 4; k++) ctx.lineTo(bx3[k][0], bx3[k][1]);
          ctx.closePath();
          ctx.strokeStyle = 'rgba(50,28,10,.35)'; ctx.lineWidth = 4.4; ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,.93)'; ctx.lineWidth = 2.2; ctx.stroke();
        }
        ctx.restore();

        /* ── 홈 플레이트 ── */
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(PLATE.x - 16, PLATE.y - 6); ctx.lineTo(PLATE.x + 16, PLATE.y - 6);
        ctx.lineTo(PLATE.x + 16, PLATE.y + 2); ctx.lineTo(PLATE.x, PLATE.y + 12); ctx.lineTo(PLATE.x - 16, PLATE.y + 2);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(20,26,60,.55)'; ctx.lineWidth = 1.6; ctx.stroke();

        /* ── 마운드 (멀리 — 흙 경계선 또렷하게) ── */
        ctx.fillStyle = 'rgba(0,0,0,.20)';
        ctx.beginPath(); ctx.ellipse(MOUND.x, MOUND.y + 3, MOUND.rx + 3, MOUND.ry + 2, 0, 0, TAU); ctx.fill();
        var mg2 = ctx.createRadialGradient(MOUND.x, MOUND.y - 4, 4, MOUND.x, MOUND.y, MOUND.rx);
        mg2.addColorStop(0, '#e0ad74'); mg2.addColorStop(1, '#b97c46');
        ctx.fillStyle = mg2;
        ctx.beginPath(); ctx.ellipse(MOUND.x, MOUND.y, MOUND.rx, MOUND.ry, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,234,200,.42)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(MOUND.x, MOUND.y - 0.8, MOUND.rx - 1.4, MOUND.ry - 1.2, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(86,48,16,.58)'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(MOUND.x, MOUND.y, MOUND.rx, MOUND.ry, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(438, MOUND.y - 5, 24, 3);
        ctx.fillStyle = 'rgba(120,70,30,.55)'; ctx.fillRect(438, MOUND.y - 2.2, 24, 1.2);
      }
      function drawBase(x, y, s) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#fff'; ctx.fillRect(-s, -s * 0.55, s * 2, s * 1.1);
        ctx.strokeStyle = 'rgba(20,26,60,.35)'; ctx.lineWidth = 1.3; ctx.strokeRect(-s, -s * 0.55, s * 2, s * 1.1);
        ctx.restore();
      }


      /* ── 주자(베이스 러너) 그리기 ─────────────────────────
         1루·2루·3루 베이스 위에 주자 토큰을 세우고, 안타·홈런 때는
         홈 → 1루 → 2루 → 3루 → 홈 베이스패스를 따라 달리게 한다. */
      var BASE_NODE_XY = [{ x: 450, y: 484 }, { x: B1.x, y: B1.y }, { x: B2.x, y: B2.y }, { x: B3.x, y: B3.y }, { x: 450, y: 484 }];
      function nodeXY(node) { var n = BASE_NODE_XY[clamp(node, 0, 4)]; return { x: n.x, y: n.y }; }
      function basePathPos(fromNode, toNode, p) {
        var pts = [nodeXY(fromNode)];
        for (var n = fromNode + 1; n <= toNode; n++) pts.push(nodeXY(n));
        var lens = [], total = 0, i;
        for (i = 0; i < pts.length - 1; i++) {
          var d = Math.sqrt(Math.pow(pts[i + 1].x - pts[i].x, 2) + Math.pow(pts[i + 1].y - pts[i].y, 2));
          lens.push(d); total += d;
        }
        var target = clamp(p, 0, 1) * total, acc = 0;
        for (i = 0; i < lens.length; i++) {
          if (target <= acc + lens[i] || i === lens.length - 1) {
            var k = lens[i] ? clamp((target - acc) / lens[i], 0, 1) : 1;
            return { x: lerp(pts[i].x, pts[i + 1].x, k), y: lerp(pts[i].y, pts[i + 1].y, k) };
          }
          acc += lens[i];
        }
        return pts[pts.length - 1];
      }
      function runnerScale(y) { return clamp(1.14 - (430 - y) * 0.0018, 0.74, 1.15); }
      function drawRunnerToken(x, y, s, running) {
        ctx.save();
        ctx.translate(x, y); ctx.scale(s, s);
        var ph = time * 15 + x * 0.07;
        var stride = running ? Math.sin(ph) * 5.2 : 0;
        var bob = running ? Math.abs(Math.sin(ph)) * 4.2 : Math.sin(time * 2.4 + x * 0.04) * 0.7;
        ctx.fillStyle = 'rgba(0,0,0,.34)';
        ctx.beginPath(); ctx.ellipse(0, 1, 13.5, 4.4, 0, 0, TAU); ctx.fill();
        ctx.translate(0, -bob);
        /* 다리(파란 양말) + 클리트 */
        ctx.strokeStyle = '#2c41ad'; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-4.2, -13); ctx.lineTo(-5 - stride, -1.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(4.2, -13); ctx.lineTo(5 + stride, -1.5); ctx.stroke();
        ctx.fillStyle = '#141b48';
        ctx.beginPath(); ctx.ellipse(-5 - stride, 0.2, 4.8, 2.2, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(5 + stride, 0.2, 4.8, 2.2, 0, 0, TAU); ctx.fill();
        /* 팔 */
        ctx.strokeStyle = '#f1efe8'; ctx.lineWidth = 4.8;
        ctx.beginPath(); ctx.moveTo(-9.5, -28); ctx.lineTo(-13 - stride * 0.5, -17 - bob * 0.3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(9.5, -28); ctx.lineTo(13 + stride * 0.5, -17 - bob * 0.3); ctx.stroke();
        /* 유니폼 몸통 */
        var jg = ctx.createLinearGradient(-11, -34, 11, -10);
        jg.addColorStop(0, '#ffffff'); jg.addColorStop(1, '#d6d4cc');
        ctx.fillStyle = jg;
        rr(ctx, -10, -33, 20, 22, 6.5); ctx.fill();
        ctx.strokeStyle = 'rgba(24,32,80,.5)'; ctx.lineWidth = 1.3; ctx.stroke();
        ctx.fillStyle = '#c8283c'; ctx.font = '900 11px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('7', 0, -22);
        /* 머리 + 헬멧 + 챙 */
        ctx.fillStyle = '#f2bd8a'; ctx.beginPath(); ctx.arc(0, -38, 5.8, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(104,54,20,.45)'; ctx.lineWidth = 1.1; ctx.stroke();
        ctx.fillStyle = '#2745b4'; ctx.beginPath(); ctx.arc(0, -39.4, 7.4, Math.PI * 0.95, Math.PI * 2.05); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1d3396';
        ctx.beginPath(); ctx.ellipse(5.2, -39, 5.6, 2.4, -0.12, 0, TAU); ctx.fill();
        ctx.restore();
      }
      function drawRunners(far) {
        var i;
        if (!runnerAnims.length) {
          for (i = 0; i < 3; i++) {
            if (!bases[i]) continue;
            var p = nodeXY(i + 1);
            if ((p.y < 300) !== far) continue;
            drawRunnerToken(p.x, p.y - 4, runnerScale(p.y), false);
          }
          return;
        }
        for (i = 0; i < runnerAnims.length; i++) {
          var r = runnerAnims[i];
          var k = clamp((r.t - r.delay) / r.dur, 0, 1);
          if (k <= 0) {
            if (r.batter) continue;
            var sp = nodeXY(r.fromNode);
            if ((sp.y < 300) !== far) continue;
            drawRunnerToken(sp.x, sp.y - 4, runnerScale(sp.y), false);
            continue;
          }
          if (k >= 1) {
            if (r.toNode >= 4) continue;
            var dp = nodeXY(r.toNode);
            if ((dp.y < 300) !== far) continue;
            drawRunnerToken(dp.x, dp.y - 4, runnerScale(dp.y), false);
            continue;
          }
          var pos = basePathPos(r.fromNode, r.toNode, k);
          if ((pos.y < 300) !== far) continue;
          var alpha = r.toNode === 4 && k > 0.82 ? (1 - k) / 0.18 : 1;
          ctx.save(); ctx.globalAlpha = clamp(alpha, 0, 1);
          drawRunnerToken(pos.x, pos.y - 5, runnerScale(pos.y), true);
          ctx.restore();
        }
      }

      /* ── 인체 그리기 도우미: 매끄러운 가변 두께 팔·다리 (연속 곡선 + 원통 명암) ── */
      function taper(x1, y1, x2, y2, r1, r2, fill) {
        var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy);
        var steps = Math.max(2, Math.min(14, Math.ceil(L / Math.max(1, Math.min(r1, r2) * 0.8))));
        ctx.fillStyle = fill;
        for (var i = 0; i <= steps; i++) {
          var t = i / steps;
          ctx.beginPath();
          ctx.arc(x1 + dx * t, y1 + dy * t, r1 + (r2 - r1) * t, 0, TAU);
          ctx.fill();
        }
      }
      function hrLimbPath(pts, rad, steps) {
        steps = steps || 10;
        var n = pts.length, P = [], R = [], i, j;
        for (i = 0; i < n - 1; i++) {
          var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
          for (j = 0; j < steps; j++) {
            var t = j / steps, t2 = t * t, t3 = t2 * t;
            P.push({
              x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
              y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
            });
            R.push(rad[i] + (rad[i + 1] - rad[i]) * t);
          }
        }
        P.push({ x: pts[n - 1].x, y: pts[n - 1].y }); R.push(rad[n - 1]);
        var Lp = [], Rp = [];
        for (i = 0; i < P.length; i++) {
          var a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
          var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
          var nx = -dy / d, ny = dx / d;
          Lp.push({ x: P[i].x + nx * R[i], y: P[i].y + ny * R[i] });
          Rp.push({ x: P[i].x - nx * R[i], y: P[i].y - ny * R[i] });
        }
        var e = P.length - 1;
        var aL0 = Math.atan2(Lp[0].y - P[0].y, Lp[0].x - P[0].x);
        var aR0 = Math.atan2(Rp[0].y - P[0].y, Rp[0].x - P[0].x);
        var aLe = Math.atan2(Lp[e].y - P[e].y, Lp[e].x - P[e].x);
        var aRe = Math.atan2(Rp[e].y - P[e].y, Rp[e].x - P[e].x);
        ctx.beginPath();
        ctx.moveTo(Lp[0].x, Lp[0].y);
        for (i = 1; i <= e; i++) ctx.lineTo(Lp[i].x, Lp[i].y);
        ctx.arc(P[e].x, P[e].y, R[e], aLe, aRe, true);
        for (i = e - 1; i >= 0; i--) ctx.lineTo(Rp[i].x, Rp[i].y);
        ctx.arc(P[0].x, P[0].y, R[0], aR0, aL0, true);
        ctx.closePath();
      }
      function hrLimb(pts, rad, light, base, dark, outline, ow, steps) {
        hrLimbPath(pts, rad, steps);
        var p0 = pts[0], p1 = pts[pts.length - 1];
        var dx = p1.x - p0.x, dy = p1.y - p0.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var nx = -dy / d, ny = dx / d;
        if (ny > 0.15) { nx = -nx; ny = -ny; }
        var mx = (p0.x + p1.x) / 2, my = (p0.y + p1.y) / 2;
        var rmax = 0;
        for (var q = 0; q < rad.length; q++) rmax = Math.max(rmax, rad[q]);
        var g = ctx.createLinearGradient(mx + nx * rmax, my + ny * rmax, mx - nx * rmax, my - ny * rmax);
        g.addColorStop(0, light); g.addColorStop(0.45, base); g.addColorStop(1, dark);
        ctx.fillStyle = g; ctx.fill();
        if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = ow || 1.5; ctx.stroke(); }
      }

      /* ── 포수 눈높이 카메라: 하단 중앙을 가리던 포수 뒷모습은 사라지고,
         화면 아래 오른쪽 끝에 아주 낮고 반투명하게 물러난 포수 미트만 공을 받아 준다 ── */
      function drawCatcherMitt() {
        var m = (pitch && (phase === 'flight' || phase === 'result')) ? catcherMitt(pitch) : catcherMitt(null);
        var bob = Math.sin(time * 1.9) * 1.5;
        var my = m.y + bob;
        ctx.save();
        ctx.globalAlpha = 0.60;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        /* 아래 화면 밖에서 올라오는 소매 끝 */
        hrLimb([{ x: m.x + 52, y: H + 40 }, { x: m.x + 34, y: my + 30 }, { x: m.x + 20, y: my + 14 }],
          [30, 25, 19], '#314db4', '#22398f', '#101a4e', 'rgba(8,14,48,.5)', 2, 6);
        /* 손목 보호대 */
        hrLimb([{ x: m.x + 25, y: my + 19 }, { x: m.x + 13, y: my + 9 }], [16.5, 14.5], '#ffffff', '#dfe6ff', '#9aa6cc', 'rgba(30,40,90,.4)', 1.4, 4);
        /* 미트 (가죽 · 포켓 · 웰팅) */
        var mg = ctx.createRadialGradient(m.x - 12, my - 12, 4, m.x, my, 46);
        mg.addColorStop(0, '#cf8a4a'); mg.addColorStop(0.62, '#9a622e'); mg.addColorStop(1, '#5f3512');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.ellipse(m.x, my, 34, 30, -0.28, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(40,22,6,.85)'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = 'rgba(52,28,10,.85)';
        ctx.beginPath(); ctx.ellipse(m.x + 1, my + 2, 18, 14, -0.28, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,170,.75)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(m.x, my - 2, 25, Math.PI * 1.12, Math.PI * 1.9); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(m.x + 6, my - 27); ctx.lineTo(m.x + 18, my - 33); ctx.stroke();
        ctx.strokeStyle = 'rgba(63,34,8,.55)'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(m.x - 20, my + 4); ctx.lineTo(m.x - 6, my + 14); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(m.x - 12, my + 15); ctx.lineTo(m.x + 2, my + 23); ctx.stroke();
        ctx.restore();
      }

      /* ── 먼 마운드 위 투수: 진짜 야구 선수 비율(7.5등신)·유니폼·와인드업 → 팔로우 스루 ── */
      function pitcherArmHand(w, follow) {
        /* 화면 좌표 기준 손 위치. 오른손잡이 투수 — 던지는 팔은 보는 쪽 왼편 */
        if (follow) {
          var kf = easeOut(clamp(phaseT / 0.32, 0, 1));
          return { x: lerp(RELEASE.x, 468, kf), y: lerp(RELEASE.y + 2, 292, kf) };
        }
        if (w < 0.22) return { x: 445, y: 243 };                                                                  // 세트 포즈 (글러브 앞쪽)
        if (w < 0.5) { var k1 = easeOut((w - 0.22) / 0.28); return { x: lerp(445, 437, k1), y: lerp(243, 255, k1) }; }   // 레그킥: 팔 내리며 뒤로
        if (w < 0.78) { var k2 = easeOut((w - 0.5) / 0.28); return { x: lerp(437, 435, k2), y: lerp(255, 218, k2) }; }  // 팔을 위로 크게 들며 코킹
        var k3 = (w - 0.78) / 0.22;
        return { x: lerp(435, RELEASE.x, k3 * k3), y: lerp(218, RELEASE.y + 2, k3 * k3) };                        // 앞으로 채며 릴리스
      }

      function drawPitcher() {
        var cx = MOUND.x, feet = MOUND.y + 1, s = PITCHER_S;
        var w = 1, follow = false;
        if (mode === 'pitch') {
          /* 수비(투수) 모드: 우리 투수가 와인드업 → 릴리스 → 팔로우 스루 */
          if (phase === 'pwindup') { w = clamp(phaseT / windupDur, 0, 1); }
          else if (phase === 'pflight' || phase === 'presult') { follow = true; }
          else { w = 0; }
        } else {
          if (phase === 'windup') { w = clamp(phaseT / windupDur, 0, 1); }
          else if (phase === 'flight' || phase === 'result' || phase === 'ceremony' || phase === 'roundbreak' || phase === 'win' || phase === 'lose') { follow = true; }
          else { w = 0; }
          if (phase === 'over' || phase === 'lose') { w = 0; }
        }

        function X(lx) { return cx + lx * s; }
        function Y(ly) { return feet + ly * s; }

        var SKIN = '#f0c193', SKIN_D = 'rgba(150,84,40,.30)', SKIN_H = 'rgba(255,234,204,.55)';
        var JER = '#3154cc'; var JER_D = 'rgba(8,14,60,.45)';
        var PANTS = '#eef1f8', PANTS_D = 'rgba(40,52,110,.30)';

        /* 그림자 */
        ctx.fillStyle = 'rgba(0,0,0,.28)';
        ctx.beginPath(); ctx.ellipse(cx + 1, feet + 1, 29 * s, 7 * s, 0, 0, TAU); ctx.fill();

        var kicking = (!follow && (phase === 'windup' || phase === 'pwindup'));
        var lift = kicking ? Math.sin(clamp(w / 0.58, 0, 1) * Math.PI) : 0;         // 레그킥(다리 들어올림)
        var strideK = kicking ? clamp((w - 0.5) / 0.42, 0, 1) : (follow ? 1 : 0);   // 스트라이드(앞다리 착지)
        var lean = follow ? clamp(phaseT / 0.3, 0, 1) * 5 : (kicking ? (w < 0.45 ? -w * 5 : (w - 0.45) * 10) : 0);
        var bodyDx = (lean * 0.35) * s;
        var idle = Math.sin(time * 1.9) * 0.5 * s;

        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';

        /* ── 뒷다리 (축발, 보는 쪽 왼쪽) ── */
        var bhx = -5.5, bhy = -50, bkx = -7.5, bky = -26, bfx = -8.5, bfy = -3;
        taper(X(bhx) + bodyDx * 0.4, Y(bhy), X(bkx), Y(bky) + idle, 6.2 * s, 5.0 * s, PANTS);
        taper(X(bkx), Y(bky) + idle, X(bfx), Y(bfy), 4.9 * s, 4.1 * s, '#e6eaf4');
        taper(X(bkx) + 2.6 * s, Y(bky) + idle, X(bfx) + 2.2 * s, Y(bfy), 2.8 * s, 2.3 * s, PANTS_D);
        /* 파란 양말 + 흰 줄 */
        taper(X(bfx), Y(-15), X(bfx), Y(-4.5), 3.5 * s, 3.2 * s, '#22378f');
        taper(X(bfx), Y(-12.6), X(bfx), Y(-11.2), 3.6 * s, 3.6 * s, '#f2f5ff');
        /* 클리트 */
        ctx.fillStyle = '#161e4c';
        ctx.beginPath(); ctx.ellipse(X(bfx) - 1.2 * s, Y(-1.8), 7.4 * s, 3.3 * s, -0.06, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e9eeff';
        ctx.fillRect(X(bfx) - 6.8 * s, Y(-3.3), 10 * s, 1.3 * s);
        ctx.fillStyle = 'rgba(255,255,255,.20)';
        ctx.beginPath(); ctx.ellipse(X(bfx) - 3.2 * s, Y(-2.6), 3.0 * s, 1.0 * s, -0.1, 0, TAU); ctx.fill();

        /* ── 앞다리 (보는 쪽 오른쪽) — 레그킥 → 스트라이드 착지 ── */
        var fhx = 5.5, fhy = -50;
        if (lift > 0.04 && strideK < 0.15) {
          var kx2 = 8 + lift * 15, ky2 = -34 - lift * 16;
          taper(X(fhx), Y(fhy), X(kx2), Y(ky2), 6.3 * s, 5.2 * s, '#f5f7fc');
          taper(X(kx2), Y(ky2), X(kx2 + lift * 5), Y(ky2 + 16 + (1 - lift) * 7), 5.0 * s, 4.0 * s, PANTS);
          taper(X(kx2), Y(ky2 + 8), X(kx2 + lift * 5), Y(ky2 + 15 + (1 - lift) * 6), 3.4 * s, 3.1 * s, '#22378f');
          ctx.fillStyle = '#161e4c';
          ctx.beginPath(); ctx.ellipse(X(kx2 + lift * 6), Y(ky2 + 19 + (1 - lift) * 7), 7.2 * s, 3.2 * s, 0.25, 0, TAU); ctx.fill();
        } else {
          var fprog = easeOut(strideK);
          var fx2 = lerp(9, 21, fprog), fkx = lerp(6.5, 15.5, fprog);
          taper(X(fhx), Y(fhy), X(fkx), Y(-26), 6.3 * s, 5.1 * s, '#f5f7fc');
          taper(X(fkx), Y(-26), X(fx2), Y(-3), 5.0 * s, 4.1 * s, PANTS);
          taper(X(fkx) + 2.6 * s, Y(-26), X(fx2) + 2.2 * s, Y(-3), 2.8 * s, 2.3 * s, PANTS_D);
          taper(X(fx2), Y(-15), X(fx2), Y(-4.5), 3.5 * s, 3.2 * s, '#22378f');
          taper(X(fx2), Y(-12.6), X(fx2), Y(-11.2), 3.6 * s, 3.6 * s, '#f2f5ff');
          ctx.fillStyle = '#161e4c';
          ctx.beginPath(); ctx.ellipse(X(fx2) + 1.4 * s, Y(-1.8), 7.6 * s, 3.4 * s, 0.05, 0, TAU); ctx.fill();
          ctx.fillStyle = '#e9eeff';
          ctx.fillRect(X(fx2) - 4 * s, Y(-3.3), 10 * s, 1.3 * s);
        }

        /* ── 몸통: 파란 유니폼 + 핀스트라이프 + 가슴 마크 (허리 기준으로 회전) ── */
        ctx.save();
        ctx.translate(cx + bodyDx, feet);
        ctx.rotate((lean * 0.9 + (kicking && w < 0.5 ? -w * 3 : 0)) * 0.012);
        ctx.translate(0, -52 * s + idle * 0.5);

        /* 바지 허리·엉덩이 */
        ctx.fillStyle = '#f0f3fa';
        rr(ctx, -11.5 * s, -3 * s, 23 * s, 13 * s, 5 * s); ctx.fill();
        ctx.fillStyle = PANTS_D;
        rr(ctx, 5.2 * s, -3 * s, 6.3 * s, 13 * s, 4 * s); ctx.fill();
        /* 벨트 */
        ctx.fillStyle = '#141b48'; ctx.fillRect(-11.5 * s, -5.5 * s, 23 * s, 3.6 * s);
        ctx.fillStyle = '#ffd24d'; ctx.fillRect(-1.8 * s, -5.5 * s, 3.6 * s, 3.6 * s);

        /* 저지 상체 (어깨 → 허리로 좁아지는 핏) */
        var jg = ctx.createLinearGradient(-15 * s, 0, 15 * s, 0);
        jg.addColorStop(0, '#223fa8'); jg.addColorStop(0.42, '#3a62e0'); jg.addColorStop(1, '#1d368f');
        ctx.fillStyle = jg;
        ctx.beginPath();
        ctx.moveTo(-10.2 * s, -5 * s);
        ctx.quadraticCurveTo(-12 * s, -22 * s, -15.6 * s, -33 * s);
        ctx.quadraticCurveTo(-16.5 * s, -40 * s, -11 * s, -41.5 * s);
        ctx.quadraticCurveTo(0, -44 * s, 11 * s, -41.5 * s);
        ctx.quadraticCurveTo(16.5 * s, -40 * s, 15.6 * s, -33 * s);
        ctx.quadraticCurveTo(12 * s, -22 * s, 10.2 * s, -5 * s);
        ctx.closePath(); ctx.fill();
        /* 핀스트라이프 */
        ctx.save(); ctx.clip();
        ctx.strokeStyle = 'rgba(235,242,255,.42)'; ctx.lineWidth = Math.max(0.7, 0.85 * s);
        for (var v = -4; v <= 4; v++) {
          ctx.beginPath(); ctx.moveTo(v * 3.4 * s, -44 * s); ctx.lineTo(v * 2.7 * s, -3 * s); ctx.stroke();
        }
        /* 옆구리 음영 · 가슴 광택 */
        ctx.fillStyle = 'rgba(8,14,60,.28)';
        ctx.beginPath(); ctx.moveTo(8 * s, -40 * s); ctx.lineTo(17 * s, -33 * s); ctx.lineTo(11 * s, -4 * s); ctx.lineTo(6 * s, -4 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(150,180,255,.20)';
        ctx.beginPath(); ctx.moveTo(-9 * s, -38 * s); ctx.lineTo(-3 * s, -42 * s); ctx.lineTo(-2 * s, -6 * s); ctx.lineTo(-8 * s, -6 * s); ctx.closePath(); ctx.fill();
        ctx.restore();
        /* 칼라 + 단추 라인 */
        ctx.strokeStyle = '#ffd24d'; ctx.lineWidth = Math.max(1, 1.2 * s);
        ctx.beginPath(); ctx.moveTo(-5.5 * s, -42 * s); ctx.quadraticCurveTo(0, -36 * s, 5.5 * s, -42 * s); ctx.stroke();
        ctx.strokeStyle = 'rgba(10,16,60,.45)'; ctx.lineWidth = Math.max(0.7, 0.6 * s);
        ctx.beginPath(); ctx.moveTo(0, -37 * s); ctx.lineTo(0, -5 * s); ctx.stroke();
        /* 가슴 팀 마크 · 등번호 */
        ctx.fillStyle = 'rgba(255,255,255,.92)';
        ctx.font = '900 ' + (8.6 * s).toFixed(1) + 'px ' + MONO;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('DG', 0, -21 * s);
        ctx.fillStyle = '#ffd24d'; ctx.fillRect(-4.2 * s, -17.6 * s, 8.4 * s, 1.5 * s);
        ctx.restore();

        /* ── 글러브 팔 (보는 쪽 오른편) — 가슴 앞쪽으로 접어 글러브를 낀다 ── */
        var gSh = { x: X(12.5) + bodyDx, y: Y(-88) };
        var gEl = { x: X(19.5) + bodyDx + lift * 3, y: Y(-72) - lift * 2 };
        var gHd = { x: X(16) + bodyDx + lift * 4, y: Y(-63) - lift * 3 };
        if (follow) { gHd.x = X(13) + bodyDx; gHd.y = Y(-58); gEl.x = X(20) + bodyDx; gEl.y = Y(-70); }
        taper(gSh.x, gSh.y, gEl.x, gEl.y, 4.4 * s, 3.7 * s, JER);
        taper(gEl.x, gEl.y, gHd.x, gHd.y, 3.2 * s, 2.8 * s, SKIN);
        taper(gEl.x + 1.6 * s, gEl.y, gHd.x + 1.4 * s, gHd.y, 1.6 * s, 1.3 * s, SKIN_D);
        taper(lerp(gEl.x, gHd.x, 0.82), lerp(gEl.y, gHd.y, 0.82), lerp(gEl.x, gHd.x, 0.95), lerp(gEl.y, gHd.y, 0.95), 3.0 * s, 3.0 * s, '#e8edff');
        /* 글러브 (가죽 미트 + 손가락 칸 + 웰팅) */
        var gg = ctx.createRadialGradient(gHd.x - 1 * s, gHd.y - 2 * s, 0.5, gHd.x, gHd.y, 8.5 * s);
        gg.addColorStop(0, '#c98749'); gg.addColorStop(1, '#75411a');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.ellipse(gHd.x + 1.5 * s, gHd.y + 1 * s, 7.4 * s, 8.8 * s, 0.16, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#3f2208'; ctx.lineWidth = Math.max(0.8, 1.2 * s); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,224,174,.78)'; ctx.lineWidth = Math.max(0.6, 0.8 * s);
        ctx.beginPath(); ctx.moveTo(gHd.x - 1.5 * s, gHd.y - 4 * s); ctx.lineTo(gHd.x + 5 * s, gHd.y - 2.5 * s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gHd.x - 1 * s, gHd.y + 0.5 * s); ctx.lineTo(gHd.x + 6 * s, gHd.y + 1.5 * s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gHd.x - 0.5 * s, gHd.y + 5 * s); ctx.lineTo(gHd.x + 5 * s, gHd.y + 5.5 * s); ctx.stroke();

        /* ── 던지는 팔 (보는 쪽 왼편) ── */
        var hand = pitcherArmHand(w, follow);
        var tSh = { x: X(-12.5) + bodyDx, y: Y(-88) };
        var mxp = (tSh.x + hand.x) / 2, myp = (tSh.y + hand.y) / 2;
        var dxa = hand.x - tSh.x, dya = hand.y - tSh.y, dlen = Math.sqrt(dxa * dxa + dya * dya) || 1;
        var nx = -dya / dlen, ny = dxa / dlen;
        var bend = (follow ? 5 : 8) * s * (w > 0.5 && w < 0.82 && !follow ? -1 : 1);
        var elbow = { x: mxp + nx * bend, y: myp + ny * bend };
        taper(tSh.x, tSh.y, elbow.x, elbow.y, 4.5 * s, 3.8 * s, JER);       // 소매
        taper(elbow.x, elbow.y, hand.x, hand.y, 3.2 * s, 2.6 * s, SKIN);    // 팔뚝
        taper(elbow.x - 1.5 * s, elbow.y, hand.x - 1.2 * s, hand.y, 1.5 * s, 1.2 * s, SKIN_D);
        /* 소매 띠 */
        taper(lerp(elbow.x, tSh.x, 0.10), lerp(elbow.y, tSh.y, 0.10), lerp(elbow.x, tSh.x, 0.22), lerp(elbow.y, tSh.y, 0.22), 4.1 * s, 4.1 * s, '#ffd24d');
        /* 손 */
        ctx.fillStyle = SKIN;
        ctx.beginPath(); ctx.arc(hand.x, hand.y, 3.6 * s, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(20,26,60,.4)'; ctx.lineWidth = Math.max(0.6, 0.8 * s); ctx.stroke();

        /* ── 머리 + 모자 (7.5등신 비율: 머리를 살짝 작고 각지게) ── */
        var hdx = X(0) + bodyDx + lean * 0.15 * s, hdy = Y(-108) + idle;
        /* 목 (몸통 위로 살짝 길게 그어 머리와 칼라를 잇는다) */
        taper(hdx, hdy + 4, hdx, Y(-84), 3.2 * s, 4.3 * s, '#dcaa78');
        ctx.save();
        ctx.translate(hdx, hdy);
        ctx.scale(0.8, 0.8);
        /* 목(안쪽) */
        taper(0, 9 * s, 0, 4 * s, 3.6 * s, 3.9 * s, '#e0ae7e');
        /* 귀 */
        ctx.fillStyle = '#eab582';
        ctx.beginPath(); ctx.ellipse(-7.2 * s, 1.5 * s, 1.8 * s, 2.8 * s, 0.1, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(7.2 * s, 1.5 * s, 1.8 * s, 2.8 * s, -0.1, 0, TAU); ctx.fill();
        /* 얼굴 (턱선 있는 형태 + 명암) */
        var fg = ctx.createLinearGradient(-7 * s, -6 * s, 6 * s, 8 * s);
        fg.addColorStop(0, '#f6cfa4'); fg.addColorStop(0.55, '#eec091'); fg.addColorStop(1, '#d9a273');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-6.6 * s, -3 * s);
        ctx.quadraticCurveTo(-6.9 * s, 4 * s, -3.6 * s, 7.2 * s);
        ctx.quadraticCurveTo(0, 9.2 * s, 3.6 * s, 7.2 * s);
        ctx.quadraticCurveTo(6.9 * s, 4 * s, 6.6 * s, -3 * s);
        ctx.quadraticCurveTo(6.6 * s, -8.4 * s, 0, -8.6 * s);
        ctx.quadraticCurveTo(-6.6 * s, -8.4 * s, -6.6 * s, -3 * s);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(60,36,20,.35)'; ctx.lineWidth = Math.max(0.5, 0.5 * s); ctx.stroke();
        /* 눈·눈썹·코·입 */
        ctx.fillStyle = '#1c2444';
        ctx.beginPath(); ctx.ellipse(-2.7 * s, 0.6 * s, 1.05 * s, 0.8 * s, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(2.7 * s, 0.6 * s, 1.05 * s, 0.8 * s, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = Math.max(0.6, 0.7 * s);
        ctx.beginPath(); ctx.moveTo(-4.2 * s, -1.6 * s); ctx.lineTo(-1.4 * s, -2.1 * s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(4.2 * s, -1.6 * s); ctx.lineTo(1.4 * s, -2.1 * s); ctx.stroke();
        ctx.strokeStyle = 'rgba(120,72,40,.6)'; ctx.lineWidth = Math.max(0.5, 0.55 * s);
        ctx.beginPath(); ctx.moveTo(0, 1.3 * s); ctx.lineTo(-0.5 * s, 4 * s); ctx.lineTo(0.8 * s, 4.2 * s); ctx.stroke();
        ctx.strokeStyle = '#7a4032'; ctx.lineWidth = Math.max(0.6, 0.7 * s);
        ctx.beginPath(); ctx.moveTo(-2 * s, 6.3 * s); ctx.quadraticCurveTo(0, 7.1 * s, 2 * s, 6.3 * s); ctx.stroke();
        /* 옆머리·구레나룻 */
        ctx.fillStyle = '#2a2016';
        ctx.beginPath(); ctx.moveTo(-6.4 * s, -4.5 * s); ctx.quadraticCurveTo(-5.6 * s, -1 * s, -6.2 * s, 0.8 * s); ctx.lineTo(-7 * s, -3 * s); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(6.4 * s, -4.5 * s); ctx.quadraticCurveTo(5.6 * s, -1 * s, 6.2 * s, 0.8 * s); ctx.lineTo(7 * s, -3 * s); ctx.closePath(); ctx.fill();
        /* 모자 (크라운 + 패널 + 챙 + 로고) */
        var cg2 = ctx.createLinearGradient(-8 * s, -14 * s, 5 * s, 0);
        cg2.addColorStop(0, '#3f66e4'); cg2.addColorStop(1, '#16296f');
        ctx.fillStyle = cg2;
        ctx.beginPath();
        ctx.moveTo(-7.4 * s, -3.6 * s);
        ctx.quadraticCurveTo(-8.4 * s, -12.6 * s, 0, -13.4 * s);
        ctx.quadraticCurveTo(8.4 * s, -12.6 * s, 7.4 * s, -3.6 * s);
        ctx.quadraticCurveTo(0, -5.8 * s, -7.4 * s, -3.6 * s);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(8,12,44,.5)'; ctx.lineWidth = Math.max(0.6, 0.6 * s); ctx.stroke();
        ctx.strokeStyle = 'rgba(8,12,44,.4)';
        ctx.beginPath(); ctx.moveTo(0, -13.2 * s); ctx.lineTo(0, -5 * s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -13.2 * s); ctx.quadraticCurveTo(-3.6 * s, -10 * s, -4.4 * s, -4.8 * s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -13.2 * s); ctx.quadraticCurveTo(3.6 * s, -10 * s, 4.4 * s, -4.8 * s); ctx.stroke();
        /* 챙 (정면으로 살짝 내려온 곡선) */
        var bg2 = ctx.createLinearGradient(0, -5.5 * s, 0, 0.5 * s);
        bg2.addColorStop(0, '#22389e'); bg2.addColorStop(1, '#0e1850');
        ctx.fillStyle = bg2;
        ctx.beginPath();
        ctx.moveTo(-8.4 * s, -4.8 * s);
        ctx.quadraticCurveTo(0, 0.8 * s, 8.4 * s, -4.8 * s);
        ctx.quadraticCurveTo(0, -2.4 * s, -8.4 * s, -4.8 * s);
        ctx.closePath(); ctx.fill();
        /* 로고 */
        ctx.fillStyle = '#ffd24d';
        ctx.beginPath(); ctx.arc(0, -8.4 * s, 1.7 * s, 0, TAU); ctx.fill();
        /* 광택 */
        ctx.fillStyle = 'rgba(255,255,255,.28)';
        ctx.beginPath(); ctx.ellipse(-3.4 * s, -9.6 * s, 2.6 * s, 0.9 * s, -0.45, 0, TAU); ctx.fill();
        ctx.restore();

        /* 와인드업 중 손에 든 공 (실밥 회전 힌트) */
        if (phase === 'windup' && w > 0.12 && pitch) {
          ballSprite(ctx, hand.x - 2 * s, hand.y - 4 * s, 4.2 * s, pitch.def, time * pitch.def.spinSpd);
        } else if (mode === 'pitch' && phase === 'pwindup' && w > 0.12 && PS.pitch) {
          var pdef = PITCHES[PS.pitch.type] || PITCHES.fastball;
          ballSprite(ctx, hand.x - 2 * s, hand.y - 4 * s, 4.2 * s, pdef, time * (pdef.spinSpd || 2.6));
        }
        ctx.restore();
      }

      function drawStrikeZone() {
        ctx.save();
        var zw = ZONE.x1 - ZONE.x0, zh = ZONE.y1 - ZONE.y0;
        var zg = ctx.createLinearGradient(0, ZONE.y0, 0, ZONE.y1);
        zg.addColorStop(0, 'rgba(10,20,60,.10)'); zg.addColorStop(1, 'rgba(10,20,60,.30)');
        ctx.fillStyle = zg;
        ctx.fillRect(ZONE.x0, ZONE.y0, zw, zh);
        ctx.strokeStyle = 'rgba(160,200,255,.20)'; ctx.lineWidth = 1.2;
        for (var i = 1; i < 3; i++) {
          var gx = ZONE.x0 + i * zw / 3;
          ctx.beginPath(); ctx.moveTo(gx, ZONE.y0); ctx.lineTo(gx, ZONE.y1); ctx.stroke();
          var gy = ZONE.y0 + i * zh / 3;
          ctx.beginPath(); ctx.moveTo(ZONE.x0, gy); ctx.lineTo(ZONE.x1, gy); ctx.stroke();
        }
        ctx.shadowColor = 'rgba(90,200,255,.9)'; ctx.shadowBlur = 9;
        ctx.strokeStyle = '#c4e9ff'; ctx.lineWidth = 2.4;
        ctx.strokeRect(ZONE.x0, ZONE.y0, zw, zh);
        ctx.shadowBlur = 0;
        /* 모서리 금장 브래킷 */
        ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
        var c = 11;
        var corners = [[ZONE.x0, ZONE.y0, 1, 1], [ZONE.x1, ZONE.y0, -1, 1], [ZONE.x0, ZONE.y1, 1, -1], [ZONE.x1, ZONE.y1, -1, -1]];
        for (var k = 0; k < corners.length; k++) {
          var q = corners[k];
          ctx.beginPath(); ctx.moveTo(q[0] + q[2] * c, q[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0], q[1] + q[3] * c); ctx.stroke();
        }
        ctx.font = '800 9px ' + MONO; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,10,34,.9)'; ctx.lineJoin = 'round';
        ctx.strokeText('STRIKE ZONE', ZONE.x0 + 2, ZONE.y0 - 5);
        ctx.fillStyle = '#d7f1ff';
        ctx.fillText('STRIKE ZONE', ZONE.x0 + 2, ZONE.y0 - 5);
        ctx.restore();
      }

      /* ── 타석 타자: 근육질 파워 히터 (오른손 타자 · 왼쪽 타석 · 뒷모습 3/4 시점) ──
         포수 눈높이 카메라 바로 앞, 큰 키(~213px). 어깨·이두·전완·허벅지가 벌어진 파워 체형.
         준비: 배트를 뒤어깨 위로 크게 코킹 → 스윙: 아래에서 위로 걷어올리는 어퍼컷 풀스윙
         (허리·몸통 회전 + 앞발 디딤 + 뒷발 피벗 + 큰 배트 블러) */
      /* ── 타자: 단일 연결 리그(Connected Rig) ─────────────────
         골반(허리 피벗) → 몸통 → 어깨 → 팔꿈치(IK) → 손 → 배트,
         골반 → 고관절 → 무릎(IK) → 발목 → 클리트가 한 몸으로 이어져
         스윙 중에도 상체·하체·팔·배트가 절대 끊기지 않는다.
         타임라인: 테이크백(코킹) → 가속 다운스윙 → 임팩트 히트스톱 → 팔로우스루 */
      var POSE = {
        batAng:   [[0, -2.08], [0.16, -2.44], [0.62, -6.63], [1, -7.88]],
        handX:    [[0, 11], [0.16, 2], [0.62, 40], [1, 45]],
        handY:    [[0, -105], [0.16, -110], [0.62, -103], [1, -133]],
        pelvisX:  [[0, 0], [0.16, -3], [0.62, 6], [1, 8]],
        pelvisY:  [[0, -64], [0.16, -66.5], [0.62, -62.5], [1, -64]],
        hipAng:   [[0, 0], [0.16, -0.07], [0.62, 0.15], [1, 0.25]],
        torsoAng: [[0, -0.02], [0.16, -0.08], [0.62, 0.10], [1, 0.22]],
        shK:      [[0, 1], [0.16, 0.95], [0.62, 0.82], [1, 0.70]],
        shShift:  [[0, 0], [0.16, -3], [0.62, 9], [1, 14]],
        ankBX:    [[0, -27], [0.16, -30], [0.62, -27], [1, -22]],
        ankBY:    [[0, -8], [0.16, -10], [0.62, -8], [1, -9]],
        ankFX:    [[0, 24], [0.16, 22], [0.34, 33], [0.62, 35], [1, 35]],
        ankFY:    [[0, -8], [0.16, -8], [0.34, -13], [0.62, -7], [1, -7]],
        headTilt: [[0, 0], [0.16, 0.05], [0.62, -0.12], [1, -0.06]]
      };
      function keyPose(keys, s) {
        if (s <= keys[0][0]) return keys[0][1];
        for (var i = 0; i < keys.length - 1; i++) {
          var a = keys[i], b = keys[i + 1];
          if (s <= b[0]) {
            var u = (s - a[0]) / ((b[0] - a[0]) || 1);
            u = u * u * (3 - 2 * u);
            return a[1] + (b[1] - a[1]) * u;
          }
        }
        return keys[keys.length - 1][1];
      }
      /* swing.t(0..1 선형) → 자세 진행 s(0..1): 테이크백 → 가속 → 임팩트 히트스톱 → 팔로우스루 */
      function swingPoseS() {
        var r = clamp(swing.t, 0, 1);
        var K = [[0, 0], [0.14, 0.16], [0.48, 0.62], [0.64, 0.66], [1, 1]];
        for (var i = 0; i < K.length - 1; i++) {
          if (r <= K[i + 1][0]) {
            var u = (r - K[i][0]) / ((K[i + 1][0] - K[i][0]) || 1);
            if (i === 1) u = u * u;
            else if (i === 0) u = u * u * (3 - 2 * u);
            else if (i === 3) u = 1 - (1 - u) * (1 - u);
            return K[i][1] + (K[i + 1][1] - K[i][1]) * u;
          }
        }
        return 1;
      }
      function rot2(x, y, a) { var c = Math.cos(a), sn = Math.sin(a); return { x: x * c - y * sn, y: x * sn + y * c }; }
      /* 2본 IK: A(어깨·고관절)에서 B(손·발목)까지 링크 길이를 지켜 관절을 잇는다.
         prefer: 'low'(아래로 처진 해) · 'left' · 'right'. 링크 길이를 넘으면 끝점을 당겨(tip) 절대 끊기지 않는다. */
      function ik2(ax, ay, bx, by, l1, l2, prefer) {
        var dx = bx - ax, dy = by - ay;
        var d = Math.sqrt(dx * dx + dy * dy) || 0.001;
        var dd = clamp(d, Math.abs(l1 - l2) + 0.4, l1 + l2 - 0.3);
        var ux = dx / d, uy = dy / d;
        var ex = ax + ux * dd, ey = ay + uy * dd;
        var a = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd);
        var h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
        var mx = ax + ux * a, my = ay + uy * a;
        var p1 = { x: mx - uy * h, y: my + ux * h };
        var p2 = { x: mx + uy * h, y: my - ux * h };
        var j;
        if (prefer === 'low') j = (p1.y >= p2.y) ? p1 : p2;
        else if (prefer === 'left') j = (p1.x <= p2.x) ? p1 : p2;
        else j = (p1.x >= p2.x) ? p1 : p2;
        return { x: j.x, y: j.y, ex: ex, ey: ey };
      }

      function drawBatter() {
        var rdx = reticle.x - ZCX, rdy = reticle.y - ZCY;
        var celeb = (phase === 'ceremony' || phase === 'roundbreak' || phase === 'win');
        var sad = (phase === 'lose' || phase === 'over');
        var st = clamp(swing.t, 0, 1);
        var swinging = !celeb && !sad && (swing.active || (result && result.contact && st > 0));
        var s = swinging ? swingPoseS() : 0;
        var idle = Math.sin(time * 2.3) * 1.0;
        var wag = Math.sin(time * 3.1) * 0.05;
        var bx0 = 338 + rdx * 0.035, by0 = 530;
        var jump = 0;
        if (celeb) {
          idle = 0; wag = 0;
          jump = Math.abs(Math.sin(celebT * 8.2)) * 20 * clamp(celebT / 0.2, 0, 1);
        } else if (sad) {
          idle = 0; wag = 0;
        }

        var SKIN = '#f2bd8a', SKIN_L = '#ffd8ab', SKIN_D = '#c98753';
        var UNI_D = '#b9bcc9', PSTRIPE = 'rgba(200,32,52,.72)';
        var RED = '#c8283c', NAVY = '#141c4a';

        /* ── 자세 파라미터 (스윙 진행 s 기준) ── */
        var px = keyPose(POSE.pelvisX, s);
        var py = keyPose(POSE.pelvisY, s) + (swinging ? 0 : Math.sin(time * 2.3) * 0.5);
        var hipAng = keyPose(POSE.hipAng, s) + (swinging ? 0 : Math.sin(time * 1.7) * 0.012);
        var torsoAng = keyPose(POSE.torsoAng, s);
        var shK = keyPose(POSE.shK, s);
        var shShift = keyPose(POSE.shShift, s);
        var handX = keyPose(POSE.handX, s) + (swinging ? 0 : idle * 0.25 + rdx * 0.012);
        var handY = keyPose(POSE.handY, s) + (swinging ? 0 : rdy * 0.016 + wag * 8);
        var ang = keyPose(POSE.batAng, s) + (swinging ? 0 : wag * 1.6 + rdy * 0.002);
        var headTilt = keyPose(POSE.headTilt, s);
        if (sad) { handX = 15; handY = -74 + Math.sin(sadT * 2.2) * 1.2; ang = 1.08 + Math.sin(sadT * 2.2) * 0.03; torsoAng = 0.07; hipAng = 0; py = -63; px = 0; shK = 0.94; shShift = 2; headTilt = 0.30; }
        if (celeb) { torsoAng = -0.03; shK = 1; shShift = 0; px = 0; py = -64; hipAng = 0; headTilt = -0.16 + Math.sin(celebT * 8.2) * 0.06; }

        var P = { x: px, y: py };
        function torsoPt(lx, ly) { var r = rot2(lx, ly, torsoAng); return { x: P.x + r.x, y: P.y + r.y }; }
        /* 골반 → 고관절 */
        var hlr = rot2(-12.5, -1, hipAng), hrr = rot2(12.5, -1, hipAng);
        var HL = { x: P.x + hlr.x, y: P.y + hlr.y };
        var HR = { x: P.x + hrr.x, y: P.y + hrr.y };
        /* 발목(앞발은 스윙 중 앞으로 내디딤) */
        var AB = { x: keyPose(POSE.ankBX, s), y: keyPose(POSE.ankBY, s) };
        var AF = { x: keyPose(POSE.ankFX, s), y: keyPose(POSE.ankFY, s) };
        var legB = ik2(HL.x, HL.y, AB.x, AB.y, 31, 31.5, 'left');
        var legF = ik2(HR.x, HR.y, AF.x, AF.y, 31, 31.5, 'right');
        /* 어깨 관절 (몸통 변환점) */
        var SL = torsoPt(shShift - 23 * shK, -43.5);
        var SR = torsoPt(shShift + 23 * shK, -43.5);
        var hand = { x: handX, y: handY };

        ctx.save();
        ctx.translate(bx0, by0 - jump);
        ctx.scale(BAT_S, BAT_S);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';

        /* 그림자 (점프해도 땅에 그대로) */
        var shS = clamp(1 - jump / 80, 0.55, 1);
        ctx.fillStyle = 'rgba(0,0,0,.30)';
        ctx.beginPath(); ctx.ellipse(2, 2 + jump / BAT_S, 44 * shS, 9 * shS, 0, 0, TAU); ctx.fill();

        /* ── 다리: 클리트 → 종아리(양말) → 허벅지(바지) — 골반 고관절에 정확히 붙는다 ── */
        function drawLeg(hip, ik, dark, isBack) {
          var knee = { x: ik.x, y: ik.y }, ankle = { x: ik.ex, y: ik.ey };
          /* 클리트 */
          ctx.save();
          ctx.translate(ankle.x, ankle.y);
          if (isBack && swinging) ctx.rotate(-keyPose(POSE.hipAng, s) * 0.9);
          ctx.fillStyle = '#141b48';
          ctx.beginPath();
          ctx.moveTo(-13, 0); ctx.quadraticCurveTo(-16, 5, -5, 7); ctx.lineTo(14, 8); ctx.quadraticCurveTo(20, 5, 14, 1); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#0b1030'; ctx.fillRect(-12.5, 6.2, 26, 2.4);
          ctx.fillStyle = '#e9eeff'; for (var q = 0; q < 3; q++) ctx.fillRect(-6.5 + q * 6.8, 2.6, 3.2, 1.6);
          ctx.restore();
          /* 종아리(긴 파란 양말) */
          hrLimb([knee, { x: (knee.x + ankle.x) / 2 + (isBack ? -1.6 : 1.6), y: (knee.y + ankle.y) / 2 }, ankle],
            [8.2, 7.6, 4.8], dark ? '#3548b4' : '#3f55c6', dark ? '#243698' : '#2c41ad', dark ? '#131d5e' : '#141e62', 'rgba(8,12,44,.6)', 1.3, 8);
          /* 양말 흰 줄 */
          hrLimb([{ x: knee.x + (ankle.x - knee.x) * 0.16, y: knee.y + (ankle.y - knee.y) * 0.16 }, { x: knee.x + (ankle.x - knee.x) * 0.3, y: knee.y + (ankle.y - knee.y) * 0.3 }],
            [7.5, 7.1], '#eef1ff', '#dfe4f5', '#a8b2d0', null, 0, 4);
          /* 허벅지(흰 바지) */
          hrLimb([hip, { x: (hip.x + knee.x) / 2 + (isBack ? -2.2 : 2.2), y: (hip.y + knee.y) / 2 }, knee],
            [12.2, 13.0, 9.0], dark ? '#e4e8f2' : '#ffffff', dark ? '#e9edf7' : '#f6f5f0', dark ? '#a9b0c8' : '#c2c6d4', 'rgba(28,36,86,.55)', 1.5, 8);
          /* 바지 옆 핀스트라이프 */
          taper(hip.x + (isBack ? -8.5 : 8.5), hip.y + 6, knee.x + (isBack ? -6 : 6), knee.y - 4, 1.5, 1.2, PSTRIPE);
          /* 무릎 보호대 힌트 */
          ctx.fillStyle = 'rgba(18,24,64,.16)';
          ctx.beginPath(); ctx.ellipse(knee.x, knee.y + 1, 7.0, 5.0, isBack ? -0.08 : 0.08, 0, TAU); ctx.fill();
        }
        drawLeg(HL, legB, true, true);
        drawLeg(HR, legF, false, false);

        /* ── 골반·허리 (다리 위를 덮어 고관절 이음매를 감춘다) ── */
        ctx.save();
        ctx.translate(P.x, P.y); ctx.rotate(hipAng);
        ctx.fillStyle = '#f7f5ef'; rr(ctx, -18, -9, 36, 25, 9); ctx.fill();
        ctx.fillStyle = UNI_D; rr(ctx, 3, -8, 14, 23, 6); ctx.fill();
        ctx.strokeStyle = 'rgba(30,38,92,.28)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-12, -5); ctx.quadraticCurveTo(-13, 5, -11.5, 12); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(11, -5); ctx.quadraticCurveTo(13, 5, 12, 12); ctx.stroke();
        ctx.fillStyle = NAVY; ctx.fillRect(-18.5, -13.5, 37, 6.5);
        ctx.fillStyle = '#ffd24d'; ctx.fillRect(-3.6, -14, 7.2, 7.4);
        ctx.fillStyle = '#141b48'; ctx.fillRect(-1.7, -12.2, 3.4, 3.4);
        ctx.strokeStyle = 'rgba(24,32,80,.5)'; ctx.lineWidth = 1.4; rr(ctx, -18, -9, 36, 25, 9); ctx.stroke();
        ctx.restore();

        /* ── 몸통(저지) + 어깨: 골반 위에서 하나의 변환으로 함께 회전 ── */
        ctx.save();
        ctx.translate(P.x, P.y); ctx.rotate(torsoAng);
        var topY = -53.5;
        var slx = shShift - 25.5 * shK, srx = shShift + 25.5 * shK;
        var jg = ctx.createLinearGradient(slx, topY, srx, -6);
        jg.addColorStop(0, '#ecebe4'); jg.addColorStop(0.42, '#ffffff'); jg.addColorStop(1, '#dcdad2');
        ctx.fillStyle = jg;
        ctx.beginPath();
        ctx.moveTo(-15.5, -6);
        ctx.quadraticCurveTo(-19.5, -24, slx + 1.5, topY + 5);
        ctx.quadraticCurveTo(slx + 3, topY - 7, shShift - 12 * shK, topY - 9.5);
        ctx.quadraticCurveTo(shShift, topY - 12.5, shShift + 12 * shK, topY - 9.5);
        ctx.quadraticCurveTo(srx - 3, topY - 7, srx - 1.5, topY + 5);
        ctx.quadraticCurveTo(19.5, -24, 15.5, -6);
        ctx.closePath(); ctx.fill();
        /* 핀스트라이프 · 등 근육 음영 */
        ctx.save(); ctx.clip();
        ctx.strokeStyle = PSTRIPE; ctx.lineWidth = 1.6;
        for (var v = -5; v <= 5; v++) {
          ctx.beginPath();
          ctx.moveTo(shShift + v * 4.6 * shK, topY - 9);
          ctx.quadraticCurveTo(shShift + v * 4.2 * shK, -26, v * 3.5, -4);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(24,34,90,.16)';
        ctx.beginPath(); ctx.moveTo(shShift - 3, topY - 2); ctx.quadraticCurveTo(shShift - 1, -25, shShift - 2, -6); ctx.lineTo(shShift + 2, -6); ctx.quadraticCurveTo(shShift + 1, -25, shShift + 3, topY - 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(24,34,90,.13)';
        ctx.beginPath(); ctx.moveTo(shShift + 13 * shK, topY - 4); ctx.quadraticCurveTo(shShift + 22 * shK, -12, shShift + 16 * shK, -32); ctx.quadraticCurveTo(shShift + 11 * shK, -22, shShift + 9 * shK, topY - 5); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(shShift - 13 * shK, topY - 4); ctx.quadraticCurveTo(shShift - 22 * shK, -12, shShift - 16 * shK, -32); ctx.quadraticCurveTo(shShift - 11 * shK, -22, shShift - 9 * shK, topY - 5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        ctx.beginPath(); ctx.ellipse(shShift - 15 * shK, topY + 1, 8.5 * shK, 4, -0.35, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(shShift + 15 * shK, topY + 1, 8.5 * shK, 4, 0.35, 0, TAU); ctx.fill();
        /* 등번호 7 */
        ctx.fillStyle = RED; ctx.font = '900 25px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.strokeStyle = 'rgba(255,255,255,.88)'; ctx.lineWidth = 2.6; ctx.strokeText('7', shShift * 0.6 + 0.5, -27);
        ctx.fillText('7', shShift * 0.6 + 0.5, -27);
        ctx.restore();
        /* 외곽선 */
        ctx.strokeStyle = 'rgba(24,32,80,.42)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-15.5, -6); ctx.quadraticCurveTo(-19.5, -24, slx + 1.5, topY + 5); ctx.quadraticCurveTo(slx + 3, topY - 7, shShift - 12 * shK, topY - 9.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(15.5, -6); ctx.quadraticCurveTo(19.5, -24, srx - 1.5, topY + 5); ctx.quadraticCurveTo(srx - 3, topY - 7, shShift + 12 * shK, topY - 9.5); ctx.stroke();
        /* 칼라 (V넥 뒷목) */
        ctx.fillStyle = RED;
        ctx.beginPath(); ctx.ellipse(shShift, topY - 9.5, 9.5, 3.8, 0, 0, Math.PI); ctx.fill();
        /* 어깨(삼각근·소매) — 몸통 변환 안에서 어깨 관절 자리에 그려 팔과 이어진다 */
        for (var sd = 0; sd < 2; sd++) {
          var sx0 = shShift + (sd ? 23 : -23) * shK, sy0 = -43.5;
          var sg = ctx.createRadialGradient(sx0 - 3, sy0 - 4, 1, sx0, sy0, 12);
          sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.55, '#eeece6'); sg.addColorStop(1, '#b6bac9');
          ctx.fillStyle = sg;
          ctx.beginPath(); ctx.ellipse(sx0, sy0, 10.4, 9.6, sd ? 0.3 : -0.3, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(24,32,80,.45)'; ctx.lineWidth = 1.4; ctx.stroke();
          ctx.strokeStyle = RED; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.arc(sx0, sy0, 7.4, sd ? 0.35 : Math.PI - 0.9, sd ? Math.PI - 0.35 : 0.9); ctx.stroke();
        }
        ctx.restore();

        /* ── 목 + 머리 + 헬멧 (몸통 위에 붙어 함께 움직임) ── */
        var hp = torsoPt(shShift * 0.8 + 1.5, -62);
        var hx = hp.x + (swinging ? s * 2.5 : 0), hy = hp.y + (swinging ? 0 : idle * 0.3) + (sad ? 5 : 0);
        var nk = torsoPt(shShift * 0.8 + 0.5, -49);
        hrLimb([{ x: hx - 1.0, y: hy + 5 }, { x: nk.x, y: nk.y }], [6.4, 7.2], '#f5c391', '#e5ae79', '#b97a45', 'rgba(104,54,20,.5)', 1.3, 6);
        ctx.save(); ctx.translate(hx, hy);
        ctx.rotate(headTilt);
        /* 얼굴 옆선 (오른쪽 프로필) */
        ctx.fillStyle = SKIN;
        ctx.beginPath();
        ctx.moveTo(1, -12.5);
        ctx.quadraticCurveTo(10.5, -11, 11.8, -2.6);
        ctx.quadraticCurveTo(13.4, 1.2, 12.2, 3.8);
        ctx.quadraticCurveTo(11.5, 5.6, 10.2, 6.9);
        ctx.quadraticCurveTo(10.6, 10.2, 8.0, 12.6);
        ctx.quadraticCurveTo(2.2, 14.6, -4.6, 12.2);
        ctx.quadraticCurveTo(-12.2, 8.8, -11.6, -1.2);
        ctx.quadraticCurveTo(-11, -12, 1, -12.5);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(104,54,20,.45)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = 'rgba(150,84,40,.30)';
        ctx.beginPath(); ctx.moveTo(-4.5, 12.2); ctx.quadraticCurveTo(3.4, 14.4, 8.0, 12.6); ctx.quadraticCurveTo(4.2, 10, -4.5, 10.4); ctx.closePath(); ctx.fill();
        /* 눈·눈썹·입 */
        ctx.fillStyle = '#1c2444';
        if (celeb) { ctx.beginPath(); ctx.arc(8.0, 0.6, 1.6, Math.PI, 0); ctx.fill(); }
        else { ctx.beginPath(); ctx.ellipse(8.0, 0.6, 1.35, sad ? 0.6 : 1.0, 0, 0, TAU); ctx.fill(); }
        ctx.strokeStyle = '#2f2a1e'; ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.moveTo(10.6, -2.6 + (celeb ? -1.2 : sad ? 1.4 : 0)); ctx.lineTo(5.8, -3.0 - (celeb ? 0.8 : 0)); ctx.stroke();
        if (celeb) {
          /* 환호하는 활짝 웃는 입 */
          ctx.fillStyle = '#5a1f22';
          ctx.beginPath(); ctx.ellipse(8.2, 8.2, 3.0, 2.4, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#7a4032'; ctx.lineWidth = 1.2; ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.ellipse(8.2, 7.2, 2.2, 0.7, 0, 0, TAU); ctx.fill();
        } else if (sad) {
          ctx.strokeStyle = '#7a4032'; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(10.0, 9.0); ctx.quadraticCurveTo(7.6, 7.4, 5.4, 8.6); ctx.stroke();
        } else {
          ctx.strokeStyle = '#7a4032'; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(9.8, 7.6); ctx.quadraticCurveTo(7.4, 8.4, 5.6, 7.4); ctx.stroke();
        }
        /* 헬멧 (뒤통수 돔 + 귀덮개 + 챙) */
        var hd = ctx.createLinearGradient(-14, -17, 10, 5);
        hd.addColorStop(0, '#3f66e4'); hd.addColorStop(0.55, '#2745b4'); hd.addColorStop(1, '#14297a');
        ctx.fillStyle = hd;
        ctx.beginPath();
        ctx.moveTo(-12.4, 2.6);
        ctx.quadraticCurveTo(-14.8, -13.2, -1.6, -17.0);
        ctx.quadraticCurveTo(11.4, -18.6, 14.6, -7.2);
        ctx.quadraticCurveTo(15.8, -1.4, 11.8, -0.4);
        ctx.lineTo(9.6, -5.6);
        ctx.quadraticCurveTo(3.8, -11.4, -3.6, -7.4);
        ctx.quadraticCurveTo(-7.2, -0.2, -6.4, 10.4);
        ctx.quadraticCurveTo(-10.2, 9.4, -12.4, 2.6);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(8,12,44,.55)'; ctx.lineWidth = 1.4; ctx.stroke();
        /* 귀(헬멧 귀덮개 아래) + 귀덮개 통풍 구멍 */
        ctx.fillStyle = '#e2a878'; ctx.strokeStyle = 'rgba(104,54,20,.5)'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.ellipse(-7.4, 2.6, 2.3, 3.4, 0.12, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(8,12,44,.55)';
        ctx.beginPath(); ctx.ellipse(-7.6, 2.4, 1.05, 1.7, 0.12, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(8,12,44,.42)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-1.2, -16.4); ctx.quadraticCurveTo(-5.4, -8.8, -5.0, 0.4); ctx.stroke();
        var bg3 = ctx.createLinearGradient(8, -7, 26, -2);
        bg3.addColorStop(0, '#1d3396'); bg3.addColorStop(1, '#0d1a56');
        ctx.fillStyle = bg3;
        ctx.beginPath();
        ctx.moveTo(9.6, -7.8);
        ctx.quadraticCurveTo(21.6, -8.0, 26, -2.6);
        ctx.quadraticCurveTo(20.6, -3.9, 13, -2.6);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.34)';
        ctx.beginPath(); ctx.ellipse(-2.8, -12.6, 6.8, 2.5, -0.42, 0, TAU); ctx.fill();
        ctx.restore();

        /* ── 팔: 어깨(몸통 변환점) → 팔꿈치(IK) → 손 (두 팔이 같은 손에서 만난다) ── */
        function arm(sh, hd, dark) {
          var ik = ik2(sh.x, sh.y, hd.x, hd.y, 25, 27, 'low');
          var el = { x: ik.x, y: ik.y }, tip = { x: ik.ex, y: ik.ey };
          var mx1 = (sh.x + el.x) / 2, my1 = (sh.y + el.y) / 2;
          var ux = el.x - sh.x, uy = el.y - sh.y, ul = Math.sqrt(ux * ux + uy * uy) || 1;
          var px1 = -uy / ul, py1 = ux / ul;
          hrLimb([sh, { x: mx1 + px1 * 2.4, y: my1 + py1 * 2.4 }, el],
            [8.0, 9.2, 6.4], dark ? '#e7b27e' : SKIN_L, dark ? SKIN : '#f4c493', dark ? '#b3743f' : SKIN_D, 'rgba(104,54,20,.62)', 1.5, 8);
          var vx = tip.x - el.x, vy = tip.y - el.y, vl = Math.sqrt(vx * vx + vy * vy) || 1;
          var px2 = -vy / vl, py2 = vx / vl;
          hrLimb([el, { x: (el.x + tip.x) / 2 + px2 * 1.9, y: (el.y + tip.y) / 2 + py2 * 1.9 }, { x: tip.x - vx / vl * 2.5, y: tip.y - vy / vl * 2.5 }],
            [6.4, 8.4, 5.4], dark ? '#e7b27e' : SKIN_L, dark ? SKIN : '#f2bf8e', dark ? '#a86a36' : SKIN_D, 'rgba(104,54,20,.62)', 1.5, 8);
          ctx.strokeStyle = dark ? 'rgba(255,225,190,.35)' : 'rgba(255,238,214,.7)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(mx1 + px1 * 2 - ux / ul * 3, my1 + py1 * 2 - uy / ul * 3); ctx.lineTo(mx1 + px1 * 2 + ux / ul * 2, my1 + py1 * 2 + uy / ul * 2); ctx.stroke();
        }
        function fist(hd, dark) {
          ctx.fillStyle = dark ? '#e7b27e' : '#f7ca9a';
          ctx.beginPath(); ctx.arc(hd.x, hd.y, 7.8, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(104,54,20,.62)'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.strokeStyle = 'rgba(104,54,20,.45)'; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.arc(hd.x, hd.y - 1.6, 4.4, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(hd.x - 2.6, hd.y - 0.4); ctx.lineTo(hd.x + 2.6, hd.y - 0.4); ctx.stroke();
        }

        if (celeb) {
          /* 세리머니: 두 팔을 하늘로 번쩍 든 주먹 환호 — 점프 박자에 맞춰 펌핑 */
          var pump = Math.abs(Math.sin(celebT * 8.2)) * 8;
          var wave = Math.sin(celebT * 4.1) * 5;
          var handL = { x: SL.x - 6 - wave, y: SL.y - 46 - pump };
          var handR = { x: SR.x + 6 + wave, y: SR.y - 46 - pump };
          arm(SL, handL, true);
          arm(SR, handR, false);
          fist(handL, true);
          fist(handR, false);
          /* 반짝임 별: 양 주먹 주변 */
          for (var st2 = 0; st2 < 2; st2++) {
            var fh = st2 ? handR : handL;
            var tw2 = 0.5 + 0.5 * Math.sin(celebT * 11 + st2 * 2.1);
            ctx.save();
            ctx.globalAlpha = 0.45 + 0.55 * tw2;
            ctx.fillStyle = '#fff6c4';
            ctx.translate(fh.x + (st2 ? 12 : -12), fh.y - 12 - tw2 * 4);
            for (var q2 = 0; q2 < 8; q2++) {
              var a2 = (q2 / 8) * TAU, rd2 = q2 % 2 === 0 ? 8 * tw2 + 3 : 2.6;
              if (q2 === 0) ctx.moveTo(Math.cos(a2) * rd2, Math.sin(a2) * rd2);
              else ctx.lineTo(Math.cos(a2) * rd2, Math.sin(a2) * rd2);
            }
            ctx.closePath(); ctx.fill();
            ctx.restore();
          }
        } else {
          /* 뒷팔(왼쪽 어깨)을 먼저 → 배트 → 앞팔 → 장갑 순서로 겹쳐 그려 팔·손·배트가 한 덩어리로 보인다 */
          arm(SL, hand, true);

          /* 배트 스윙 궤적 트레일: 배트가 실제로 쓸고 지나간 자리를 따라 흐려지며 남는다 */
          if (swinging && st > 0.04 && st < 0.97) {
            ctx.save();
            ctx.lineCap = 'round';
            for (var k = 7; k >= 1; k--) {
              var sp = s - k * 0.035;
              if (sp < 0.12) continue;
              var thx = keyPose(POSE.handX, sp), thy = keyPose(POSE.handY, sp), tang = keyPose(POSE.batAng, sp);
              var al = (1 - k / 8) * 0.40;
              ctx.strokeStyle = (k <= 2 ? 'rgba(255,246,210,' : 'rgba(255,196,96,') + al.toFixed(3) + ')';
              ctx.lineWidth = 7.0 * (1 - k / 9);
              ctx.beginPath();
              ctx.moveTo(thx + Math.cos(tang) * 92 * 0.55, thy + Math.sin(tang) * 92 * 0.55);
              ctx.lineTo(thx + Math.cos(tang) * 92, thy + Math.sin(tang) * 92);
              ctx.stroke();
            }
            ctx.restore();
          }

          /* ── 배트 (나무 배럴 — 노브 → 손잡이 → 테이퍼 → 굵은 배럴 → 끝동) ── */
          var batLen = 92;
          function cat(k) { return { x: hand.x + Math.cos(ang) * batLen * k, y: hand.y + Math.sin(ang) * batLen * k }; }
          var knob = { x: hand.x - Math.cos(ang) * 8.5, y: hand.y - Math.sin(ang) * 8.5 };
          var k2 = cat(0.30), k3 = cat(0.90), k4 = cat(1.0);
          ctx.strokeStyle = '#1d234c'; ctx.lineWidth = 6.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(knob.x, knob.y); ctx.lineTo(k2.x, k2.y); ctx.stroke();
          ctx.fillStyle = '#11162f'; ctx.beginPath(); ctx.arc(knob.x, knob.y, 4.4, 0, TAU); ctx.fill();
          hrLimb([k2, { x: (k2.x + k3.x) / 2, y: (k2.y + k3.y) / 2 }, k3], [4.4, 5.9, 6.8], '#f0c47c', '#d29a52', '#9a6428', 'rgba(70,38,10,.55)', 1.4, 6);
          ctx.strokeStyle = 'rgba(255,248,220,.7)'; ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(k2.x + Math.cos(ang) * 10 - Math.sin(ang) * 2.6, k2.y + Math.sin(ang) * 10 + Math.cos(ang) * 2.6 - 1.2);
          ctx.lineTo(k3.x - Math.cos(ang) * 4 - Math.sin(ang) * 2.8, k3.y - Math.sin(ang) * 4 + Math.cos(ang) * 2.8 - 1.4);
          ctx.stroke();
          ctx.fillStyle = '#7c4c1c'; ctx.beginPath(); ctx.arc(k4.x, k4.y, 5.4, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(255,220,170,.45)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(k4.x, k4.y, 5.4, -2.2, -0.4); ctx.stroke();

          /* 앞팔(오른쪽 어깨) — 손잡이 위로 겹쳐 쥐는 앞손 */
          arm(SR, hand, false);

          /* 손목 밴드 + 타격 장갑 (두 손 겹쳐 쥔 모습) */
          ctx.fillStyle = RED;
          ctx.beginPath(); ctx.arc(hand.x - Math.cos(ang) * 6.4, hand.y - Math.sin(ang) * 6.4, 5.4, 0, TAU); ctx.fill();
          ctx.fillStyle = '#f6f3ec';
          ctx.beginPath(); ctx.arc(hand.x, hand.y, 6.0, 0, TAU); ctx.fill();
          ctx.strokeStyle = RED; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = 'rgba(30,36,80,.30)';
          ctx.beginPath(); ctx.arc(hand.x + 2, hand.y + 2.2, 2.2, 0, TAU); ctx.fill();
          ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(hand.x - 2.4, hand.y + 1.6, 2.1, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(30,36,80,.35)'; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(hand.x + 1.5, hand.y - 4.6); ctx.lineTo(hand.x + 4.2, hand.y - 2.4); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(hand.x + 3.4, hand.y + 0.4); ctx.lineTo(hand.x + 5.6, hand.y + 1.4); ctx.stroke();
        }

        ctx.restore();
      }

      function drawReticle() {
        if (mode !== 'bat') return;
        if (phase === 'over' || phase === 'lose' || phase === 'ceremony' || phase === 'roundbreak' || phase === 'win') return;
        var x = reticle.x, y = reticle.y;
        var pulse = 0.5 + 0.5 * Math.sin(time * 6);
        ctx.save();
        ctx.shadowColor = 'rgba(255,220,90,.95)'; ctx.shadowBlur = 7 + pulse * 5;
        ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(x, y, RET_R, 0, TAU); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255,255,255,.78)'; ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]); ctx.lineDashOffset = -time * 20;
        ctx.beginPath(); ctx.arc(x, y, RET_R - 4, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        /* 십자선 */
        ctx.strokeStyle = 'rgba(255,244,190,.95)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - RET_R + 5, y); ctx.lineTo(x + RET_R - 5, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y - RET_R + 5); ctx.lineTo(x, y + RET_R - 5); ctx.stroke();
        ctx.fillStyle = '#fff7c9';
        ctx.beginPath(); ctx.arc(x, y, 2.0, 0, TAU); ctx.fill();
        /* 라벨 */
        ctx.fillStyle = '#ffe27a'; ctx.font = '800 8.5px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillText('SWEET SPOT', x, y - RET_R - 5);
        ctx.restore();
      }

      function drawPitchBall() {
        if (!pitch || pitch.hit) return;
        if (phase !== 'flight' && phase !== 'result') return;
        var ft = pitch.flightT;
        if (ft <= pitch.T) {
          for (var k = 4; k >= 1; k--) {
            var tt = ft - k * 0.035;
            if (tt <= 0) continue;
            var pp = pitchPos(pitch, tt);
            ctx.globalAlpha = 0.22 * (1 - k / 5);
            ctx.fillStyle = pitch.def.color;
            ctx.beginPath(); ctx.arc(pp.x, pp.y, pp.r * (0.72 + 0.05 * k), 0, TAU); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        var pos = pitchDrawPos(pitch, ft);
        ballSprite(ctx, pos.x, pos.y, pos.r, pitch.def, pitch.spinPhase);
      }

      function drawHitBall() {
        if (!hitBall) return;
        var t = clamp(hitBall.t / hitBall.dur, 0, 1);
        if (hitBall.kind === 'hr' && t >= 1) return;
        var e = hitBall.kind === 'hr' ? t : easeOut(t);
        var x = qb(hitBall.x0, hitBall.cx, hitBall.x1, e);
        var y = qb(hitBall.y0, hitBall.cy, hitBall.y1, e);
        var r = lerp(hitBall.r0, hitBall.r1, e);
        if (hitBall.kind === 'hr' || hitBall.kind === 'double' || hitBall.kind === 'single') {
          for (var k = 1; k <= 5; k++) {
            var e2 = clamp(e - k * 0.035, 0, 1);
            var tx = qb(hitBall.x0, hitBall.cx, hitBall.x1, e2), ty = qb(hitBall.y0, hitBall.cy, hitBall.y1, e2);
            var tr = lerp(hitBall.r0, hitBall.r1, e2) * (1 - k * 0.12);
            ctx.globalAlpha = 0.34 - k * 0.055;
            ctx.fillStyle = hitBall.kind === 'hr' ? '#ffe27a' : '#ffffff';
            ctx.beginPath(); ctx.arc(tx, ty, Math.max(1, tr), 0, TAU); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        ballSprite(ctx, x, y, r, PITCHES.fastball, time * 4);
        if (hitBall.kind === 'hr') {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          var gg = ctx.createRadialGradient(x, y, 1, x, y, r * 2.6);
          gg.addColorStop(0, 'rgba(255,230,150,.55)'); gg.addColorStop(1, 'rgba(255,180,60,0)');
          ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, TAU); ctx.fill();
          ctx.restore();
        }
      }

      function drawHintChip() {
        if (!pitch) return;
        var k = 0;
        if (phase === 'windup') k = 1;
        else if (phase === 'flight' && phaseT < 0.22) k = 1 - phaseT / 0.22;
        if (k <= 0) return;
        var def = pitch.def;
        var x = 566, y = 202;
        ctx.save();
        ctx.globalAlpha = clamp(k, 0, 1);
        ctx.fillStyle = 'rgba(8,12,40,.86)';
        rr(ctx, x - 72, y - 23, 148, 46, 14); ctx.fill();
        ctx.strokeStyle = def.color; ctx.lineWidth = 2.5; ctx.stroke();
        /* 말풍선 꼬리 (먼 마운드 위 투수를 가리킨다) */
        ctx.beginPath(); ctx.moveTo(x - 72, y - 4); ctx.lineTo(x - 90, y + 4); ctx.lineTo(x - 72, y + 10); ctx.closePath();
        ctx.fillStyle = 'rgba(8,12,40,.86)'; ctx.fill();
        ballSprite(ctx, x - 48, y, 15, def, time * def.spinSpd);
        ctx.fillStyle = def.color; ctx.font = '900 21px ' + SANS; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(def.name, x - 26, y + 1);
        ctx.fillStyle = 'rgba(220,232,255,.75)'; ctx.font = '800 10px ' + MONO;
        ctx.fillText('구종 힌트', x + 30, y - 11);
        ctx.restore();
      }

      function drawFireworks() {
        for (var i = 0; i < fireworks.length; i++) {
          var f = fireworks[i];
          if (f.t < 0) continue;
          var k = clamp(f.t / f.dur, 0, 1);
          var R = 1 - Math.pow(1 - k, 2.2);
          var alpha = k < 0.72 ? 1 : (1 - k) / 0.28;
          ctx.save();
          ctx.globalAlpha = clamp(alpha, 0, 1);
          if (k < 0.3) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(0.5, f.core * (1 - k * 2.6)), 0, TAU); ctx.fill();
          }
          ctx.shadowColor = f.color; ctx.shadowBlur = 10;
          ctx.strokeStyle = f.color; ctx.lineCap = 'round';
          for (var j = 0; j < f.sparks.length; j++) {
            var s = f.sparks[j];
            var d = s.sp * R;
            var px = f.x + Math.cos(s.a) * d, py = f.y + Math.sin(s.a) * d + 26 * k * k;
            var px2 = f.x + Math.cos(s.a) * d * 0.84, py2 = f.y + Math.sin(s.a) * d * 0.84 + 26 * k * k;
            ctx.lineWidth = s.r;
            ctx.beginPath(); ctx.moveTo(px2, py2); ctx.lineTo(px, py); ctx.stroke();
          }
          ctx.restore();
        }
      }

      function drawParts() {
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i];
          var a = clamp(1 - p.life / p.max, 0, 1);
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + a * 0.5), 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      function drawPopups() {
        for (var i = 0; i < popups.length; i++) {
          var p = popups[i];
          var k = p.life / p.dur;
          var a = k < 0.10 ? k / 0.10 : 1 - Math.pow(clamp((k - 0.58) / 0.42, 0, 1), 2);
          var sc = 1;
          if (p.big) {
            /* 크게 튀어오르는 팝 효과: 0.3 → 1.22 → 1.0 */
            sc = p.life < 0.18 ? 0.3 + 0.92 * easeOut(p.life / 0.18) : 1.22 - 0.22 * clamp((p.life - 0.18) / 0.14, 0, 1);
          }
          ctx.save();
          ctx.globalAlpha = clamp(a, 0, 1);
          ctx.translate(p.x, p.y - k * (p.big ? 26 : 34));
          ctx.scale(sc, sc);
          ctx.font = '900 ' + p.size + 'px ' + SANS;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineJoin = 'round';
          ctx.lineWidth = p.big ? 9 : 5; ctx.strokeStyle = 'rgba(8,12,40,.9)';
          if (p.big) { ctx.shadowColor = p.color; ctx.shadowBlur = 20; }
          ctx.strokeText(p.text, 0, 0);
          ctx.shadowBlur = 0;
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, 0, 0);
          ctx.restore();
        }
      }

      function drawCanvasInfo() {
        /* 왼쪽 위: 라운드·공수 배지 + 나/상대 5점 진행 바 + 아웃(수비 중엔 B·S 카운트) / 오른쪽 위: 주자 미니 다이아몬드 */
        ctx.save();
        var cfg = roundCfg(round);
        ctx.fillStyle = 'rgba(8,12,40,.80)';
        rr(ctx, 12, 10, 266, 52, 11); ctx.fill();
        ctx.strokeStyle = 'rgba(255,226,122,.65)'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = mode === 'pitch' ? '#9fe8ff' : '#ffe27a'; ctx.font = '900 14px ' + SANS;
        ctx.fillText('🏆 ' + cfg.name + (mode === 'pitch' ? ' · 수비' : ' · 공격'), 22, 23);
        ctx.textAlign = 'right';
        ctx.fillStyle = roundScore >= TARGET_SCORE ? '#7dffb0' : '#ffffff'; ctx.font = '900 13px ' + MONO;
        ctx.fillText('나 ' + roundScore, 190, 23);
        ctx.fillStyle = oppScore >= TARGET_SCORE ? '#ff8a9a' : '#ffc9d2'; ctx.font = '900 13px ' + MONO;
        ctx.fillText('상대 ' + oppScore, 266, 23);
        var barX = 22, barW = 246;
        ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(ctx, barX, 35, barW, 5, 2.5); ctx.fill();
        rr(ctx, barX, 44, barW, 5, 2.5); ctx.fill();
        var pk = clamp(roundScore / TARGET_SCORE, 0, 1);
        if (pk > 0) {
          var pg = ctx.createLinearGradient(barX, 0, barX + barW * pk, 0);
          pg.addColorStop(0, '#ffe27a'); pg.addColorStop(1, pk >= 1 ? '#7dffb0' : '#ff9f1c');
          ctx.fillStyle = pg; rr(ctx, barX, 35, Math.max(4, barW * pk), 5, 2.5); ctx.fill();
        }
        var ok2 = clamp(oppScore / TARGET_SCORE, 0, 1);
        if (ok2 > 0) {
          var og = ctx.createLinearGradient(barX, 0, barX + barW * ok2, 0);
          og.addColorStop(0, '#ff9a8a'); og.addColorStop(1, ok2 >= 1 ? '#ff5c7a' : '#ff5c6d');
          ctx.fillStyle = og; rr(ctx, barX, 44, Math.max(4, barW * ok2), 5, 2.5); ctx.fill();
        }
        /* 아웃(기회) 표시: 3개 중 몇 아웃인지 — 수비 모드에서는 B·S 카운트까지 */
        if (phase !== 'win' && phase !== 'roundbreak' && phase !== 'ceremony' && phase !== 'lose' && phase !== 'over') {
          var bw2 = mode === 'pitch' ? 244 : 128;
          ctx.fillStyle = 'rgba(8,12,40,.80)';
          rr(ctx, 12, 68, bw2, 28, 9); ctx.fill();
          ctx.strokeStyle = outs >= MAX_OUTS - 1 ? 'rgba(255,90,110,.8)' : 'rgba(160,190,255,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
          for (var o = 0; o < MAX_OUTS; o++) {
            ctx.fillStyle = o < outs ? '#ff5c6d' : 'rgba(255,255,255,.22)';
            ctx.beginPath(); ctx.arc(28 + o * 19, 82, 6.5, 0, TAU); ctx.fill();
          }
          ctx.fillStyle = '#dbe4ff'; ctx.font = '900 12px ' + SANS; ctx.textAlign = 'left';
          ctx.fillText('아웃', 86, 82);
          if (mode === 'pitch') {
            ctx.strokeStyle = 'rgba(160,190,255,.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(124, 73); ctx.lineTo(124, 91); ctx.stroke();
            ctx.fillStyle = '#ffd24d'; ctx.font = '900 12px ' + SANS; ctx.fillText('B', 133, 82);
            for (var bb = 0; bb < 3; bb++) {
              ctx.beginPath(); ctx.arc(151 + bb * 15, 82, 5.2, 0, TAU);
              if (bb < PS.balls) { ctx.fillStyle = '#ffd24d'; ctx.fill(); } else { ctx.strokeStyle = 'rgba(255,226,122,.7)'; ctx.lineWidth = 1.6; ctx.stroke(); }
            }
            ctx.fillStyle = '#ff8a9a'; ctx.font = '900 12px ' + SANS; ctx.fillText('S', 198, 82);
            for (var ss = 0; ss < 2; ss++) {
              ctx.beginPath(); ctx.arc(215 + ss * 15, 82, 5.2, 0, TAU);
              if (ss < PS.strikes) { ctx.fillStyle = '#ff5c7a'; ctx.fill(); } else { ctx.strokeStyle = 'rgba(255,140,160,.7)'; ctx.lineWidth = 1.6; ctx.stroke(); }
            }
          }
        }
        /* 오른쪽 위: 주자 미니 베이스 다이아몬드 (1루·2루·3루 점유가 한눈에) */
        var hx0 = W - 154, hy0 = 10, hw = 142, hh = 92;
        ctx.fillStyle = 'rgba(8,12,40,.80)';
        rr(ctx, hx0, hy0, hw, hh, 11); ctx.fill();
        ctx.strokeStyle = (bases[0] || bases[1] || bases[2]) ? 'rgba(255,226,122,.85)' : 'rgba(160,190,255,.5)'; ctx.lineWidth = 1.7; ctx.stroke();
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe27a'; ctx.font = '900 12px ' + SANS;
        ctx.fillText('주자', hx0 + 12, hy0 + 17);
        var bl = baseLabel();
        ctx.textAlign = 'right';
        ctx.fillStyle = bl === '없음' ? 'rgba(200,214,255,.75)' : (bl === '만루!' ? '#ffd23d' : '#ffffff');
        ctx.font = '900 13px ' + SANS;
        ctx.fillText(bl === '없음' ? '주자 없음' : bl, hx0 + hw - 11, hy0 + 17);
        /* 다이아몬드: 오른쪽=1루, 위=2루, 왼쪽=3루, 아래=홈 */
        var dcx = hx0 + hw / 2, dcy = hy0 + 56, ds = 24;
        var dpts = [{ x: dcx + ds, y: dcy }, { x: dcx, y: dcy - ds * 0.82 }, { x: dcx - ds, y: dcy }, { x: dcx, y: dcy + ds * 0.82 }];
        ctx.strokeStyle = 'rgba(190,214,255,.55)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(dpts[3].x, dpts[3].y); ctx.lineTo(dpts[0].x, dpts[0].y); ctx.lineTo(dpts[1].x, dpts[1].y); ctx.lineTo(dpts[2].x, dpts[2].y); ctx.closePath(); ctx.stroke();
        for (var dq = 0; dq < 4; dq++) {
          var on = dq < 3 && bases[dq];
          ctx.save();
          ctx.translate(dpts[dq].x, dpts[dq].y); ctx.rotate(Math.PI / 4);
          var bs = dq === 3 ? 4.4 : 6.6;
          if (on) { ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 10; }
          ctx.fillStyle = on ? '#ffe14a' : (dq === 3 ? 'rgba(255,255,255,.78)' : 'rgba(255,255,255,.20)');
          ctx.fillRect(-bs, -bs, bs * 2, bs * 2);
          ctx.shadowBlur = 0;
          ctx.strokeStyle = on ? '#fff8c9' : 'rgba(200,220,255,.55)'; ctx.lineWidth = 1.4;
          ctx.strokeRect(-bs, -bs, bs * 2, bs * 2);
          ctx.restore();
        }
        ctx.restore();
      }

      /* ── 세리머니 컨페티 · 배트 플립 · 결승 트로피 ────────── */
      function drawConfetti() {
        for (var i = 0; i < confetti.length; i++) {
          var c = confetti[i];
          var a = c.life > c.max - 0.5 ? clamp((c.max - c.life) / 0.5, 0, 1) : 1;
          ctx.save();
          ctx.globalAlpha = a * 0.95;
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.w / 2, -c.h / 2, c.w, Math.max(2, c.h * Math.abs(Math.cos(c.rot * 1.7 + c.ph))));
          ctx.restore();
        }
      }
      function drawBatFlip() {
        if (!batFlip) return;
        var b = batFlip;
        var alpha = b.t > 1.25 ? clamp((1.9 - b.t) / 0.65, 0, 1) : 1;
        if (alpha <= 0) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        /* 공중으로 높이 띄운 나무 배트 (손잡이 −46 → 배럴 +52) */
        ctx.fillStyle = '#1d234c';
        rr(ctx, -46, -4.5, 40, 9, 4.5); ctx.fill();
        var g = ctx.createLinearGradient(0, -9, 0, 9);
        g.addColorStop(0, '#f0c47c'); g.addColorStop(0.5, '#d29a52'); g.addColorStop(1, '#9a6428');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(-10, -5.5); ctx.quadraticCurveTo(22, -10, 50, -9); ctx.quadraticCurveTo(58, 0, 50, 9); ctx.quadraticCurveTo(22, 10, -10, 5.5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(70,38,10,.55)'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = 'rgba(255,248,220,.7)'; rr(ctx, 8, -6.5, 30, 2.4, 1.2); ctx.fill();
        ctx.fillStyle = '#7c4c1c'; ctx.beginPath(); ctx.arc(52, 0, 4.2, 0, TAU); ctx.fill();
        /* 회전 잔상 */
        ctx.strokeStyle = 'rgba(255,240,190,.32)'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, 58, b.rot + 2.0, b.rot + 2.9); ctx.stroke();
        ctx.restore();
      }
      function drawTrophy() {
        /* 결승 승리: 황금 트로피 + 반짝임 (세리머니 중 결승이면 잠시 뒤 등장) */
        var isFinal = round >= ROUND_NAMES.length - 1;
        if (!isFinal) return;
        var showT = phase === 'win' ? 1 : (phase === 'ceremony' || phase === 'roundbreak') ? clamp((celebT - 0.5) / 0.4, 0, 1) : 0;
        if (showT <= 0) return;
        var tx = 520, ty = 222 - Math.sin(time * 2.4) * 6, sc = 1.3 * showT;
        ctx.save();
        ctx.translate(tx, ty); ctx.scale(sc, sc);
        ctx.shadowColor = 'rgba(255,210,80,.95)'; ctx.shadowBlur = 26;
        var tg = ctx.createLinearGradient(-34, -60, 34, 60);
        tg.addColorStop(0, '#fff3a8'); tg.addColorStop(0.45, '#ffd23d'); tg.addColorStop(1, '#c9860a');
        /* 컵 */
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(-30, -54); ctx.lineTo(30, -54);
        ctx.quadraticCurveTo(30, -6, 8, 4); ctx.lineTo(-8, 4);
        ctx.quadraticCurveTo(-30, -6, -30, -54); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(120,70,0,.55)'; ctx.lineWidth = 2; ctx.stroke();
        /* 양쪽 손잡이 */
        ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(-30, -36, 16, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
        ctx.beginPath(); ctx.arc(30, -36, 16, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
        /* 기둥·받침 */
        ctx.fillStyle = tg;
        rr(ctx, -7, 4, 14, 16, 3); ctx.fill();
        rr(ctx, -17, 18, 34, 8, 3); ctx.fill();
        rr(ctx, -25, 26, 50, 10, 4); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#7a4a00'; ctx.font = '900 27px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('1', 0, -28);
        /* 별 반짝임 */
        for (var i = 0; i < 5; i++) {
          var a = time * 2.2 + i * 1.256, rr2 = 60 + 8 * Math.sin(time * 3 + i);
          var sx = Math.cos(a) * rr2, sy = Math.sin(a * 1.3) * 46 - 22;
          var tw = 0.5 + 0.5 * Math.sin(time * 7 + i * 2);
          ctx.globalAlpha = showT * (0.4 + 0.6 * tw);
          ctx.fillStyle = '#fff6c4';
          ctx.beginPath();
          for (var q = 0; q < 8; q++) {
            var ang2 = (q / 8) * TAU, rad = q % 2 === 0 ? 6 * tw + 2.5 : 2;
            if (q === 0) ctx.moveTo(sx + Math.cos(ang2) * rad, sy + Math.sin(ang2) * rad);
            else ctx.lineTo(sx + Math.cos(ang2) * rad, sy + Math.sin(ang2) * rad);
          }
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }

      function drawShock() {
        if (!shock) return;
        var k = clamp(shock.t / shock.dur, 0, 1);
        var R = 14 + k * (shock.hr ? 120 : 72);
        ctx.save();
        ctx.globalAlpha = (1 - k) * (shock.hr ? 0.9 : 0.6);
        ctx.strokeStyle = shock.hr ? '#fff4c4' : '#ffffff'; ctx.lineWidth = (shock.hr ? 6.5 : 4) * (1 - k * 0.7);
        ctx.beginPath(); ctx.arc(shock.x, shock.y, R, 0, TAU); ctx.stroke();
        if (shock.hr) {
          ctx.strokeStyle = 'rgba(255,170,60,.9)'; ctx.lineWidth = 3.4 * (1 - k);
          ctx.beginPath(); ctx.arc(shock.x, shock.y, R * 0.72, 0, TAU); ctx.stroke();
          /* 별 모양 섬광 */
          ctx.fillStyle = 'rgba(255,250,220,' + (0.85 * (1 - k)) + ')';
          var spikes = 10, r1 = 26 * (0.5 + k), r0 = 9 * (0.5 + k * 0.4);
          ctx.beginPath();
          for (var q = 0; q < spikes * 2; q++) {
            var a = (q / (spikes * 2)) * TAU + 0.2, rr2 = (q % 2 === 0) ? r1 : r0;
            if (q === 0) ctx.moveTo(shock.x + Math.cos(a) * rr2, shock.y + Math.sin(a) * rr2);
            else ctx.lineTo(shock.x + Math.cos(a) * rr2, shock.y + Math.sin(a) * rr2);
          }
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }

      /* ── 수비(투수) 모드 그리기: 조준·예상 궤적·2단계 게이지·비행 공 ── */
      function drawPitchAim() {
        if (mode !== 'pitch' || (phase !== 'paim' && phase !== 'pgauge')) return;
        var m = (phase === 'pgauge' && PS.pitch) ? PS.pitch : ptPitchModel(PS.spin, PS.power);
        var ax = PS.aim.x, ay = PS.aim.y;
        var dxOut = Math.max(0, ZONE.x0 - ax, ax - ZONE.x1);
        var dyOut = Math.max(0, ZONE.y0 - ay, ay - ZONE.y1);
        var outDist = Math.sqrt(dxOut * dxOut + dyOut * dyOut);
        var inZone = outDist <= 0.5;
        var edgeIn = inZone ? Math.min(ax - ZONE.x0, ZONE.x1 - ax, ay - ZONE.y0, ZONE.y1 - ay) : 0;
        var corner = inZone && edgeIn <= PT_CORNER;
        ctx.save();
        /* 타자가 처음 읽는 직선 연장선 — 변화구가 그 선에서 얼마나 꺾여 꽂히는지 */
        if (Math.sqrt(m.bx * m.bx + m.by * m.by) >= 8) {
          var gex = ax - m.bx, gey = ay - m.by;
          ctx.save();
          ctx.globalAlpha = phase === 'pgauge' ? 0.22 : 0.34;
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 6]);
          ctx.lineDashOffset = -((time * 40) % 9);
          ctx.beginPath(); ctx.moveTo(RELEASE.x, RELEASE.y); ctx.lineTo(gex, gey); ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = phase === 'pgauge' ? 0.34 : 0.55;
          ctx.beginPath(); ctx.arc(gex, gey, 3.4, 0, TAU); ctx.stroke();
          ctx.restore();
        }
        /* 예상 궤적 곡선 (구종 색) */
        if (phase === 'paim') {
          ctx.save();
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = m.color; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          if (m.bolt) { ctx.shadowColor = m.color; ctx.shadowBlur = 10; }
          ctx.beginPath();
          for (var q = 0; q <= 26; q++) {
            var pp = ptBallPosAt(m, { x: ax, y: ay }, q / 26);
            if (q === 0) ctx.moveTo(pp.x, pp.y); else ctx.lineTo(pp.x, pp.y);
          }
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.restore();
        }
        /* 예상 도착점 마커 + 판정 태그 */
        var okCol = inZone ? '#7dffa8' : '#ff8a5a';
        if (corner) okCol = '#ffd24d';
        var pr = 4.4 + Math.sin(time * 5) * 0.6;
        ctx.strokeStyle = okCol; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(ax, ay, pr, 0, TAU); ctx.stroke();
        ctx.fillStyle = okCol;
        ctx.beginPath(); ctx.arc(ax, ay, 1.8, 0, TAU); ctx.fill();
        ctx.font = '900 8.5px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var tag = !inZone ? '볼!' : (corner ? '코너!' : '스트라이크');
        var tw = ctx.measureText(tag).width + 10;
        var tyy = ay - 15; if (tyy < ZONE.y0 - 12) tyy = ay + 17;
        ctx.fillStyle = 'rgba(8,14,44,.82)';
        rr(ctx, ax - tw / 2, tyy - 8, tw, 16, 8); ctx.fill();
        ctx.strokeStyle = okCol; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = okCol; ctx.fillText(tag, ax, tyy + 0.5);
        /* 조준 십자선 */
        ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.arc(ax, ay, 6.4, 0, TAU); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ax - 11, ay); ctx.lineTo(ax - 4, ay); ctx.moveTo(ax + 4, ay); ctx.lineTo(ax + 11, ay);
        ctx.moveTo(ax, ay - 11); ctx.lineTo(ax, ay - 4); ctx.moveTo(ax, ay + 4); ctx.lineTo(ax, ay + 11);
        ctx.stroke();
        /* 조준 중 하단 안내 칩 */
        if (phase === 'paim') {
          var hint = (m.bolt ? '⚡번개 마구 ' : '') + m.name + ' · ' + m.kmh + 'km/h · 파워 ' + PS.power + '% — 존을 클릭해 조준, Space·투구 버튼으로 게이지 시작!';
          ctx.font = '900 11px ' + SANS;
          var hw = ctx.measureText(hint).width + 24;
          ctx.fillStyle = 'rgba(8,14,44,.86)';
          rr(ctx, W / 2 - hw / 2, H - 36, hw, 24, 12); ctx.fill();
          ctx.strokeStyle = 'rgba(255,226,122,.6)'; ctx.lineWidth = 1.3; ctx.stroke();
          ctx.fillStyle = '#ffe27a'; ctx.fillText(hint, W / 2, H - 23.5);
        }
        ctx.restore();
      }

      /* 2단계 왕복 게이지 (① 제구력 → ② 스피드) — 컴팩트 패널 */
      function drawPitchGauge() {
        if (mode !== 'pitch' || phase !== 'pgauge' || !PS.gauge) return;
        var g = PS.gauge, step = g.step;
        var gx0 = 226, gw = 448, gh = 20, cx = gx0 + gw / 2;
        var py = 390, ph = 162;
        function xFor(q) { return cx + q * (gw / 2 - 10); }
        function track(kind, gy, p, modeK, grade) {
          var active = modeK === 'active', locked = modeK === 'locked';
          var dim = active ? 1 : (locked ? 0.72 : 0.32);
          ctx.save();
          ctx.fillStyle = 'rgba(255,255,255,' + (active ? 0.15 : 0.08) + ')';
          rr(ctx, gx0, gy, gw, gh, gh / 2); ctx.fill();
          ctx.save(); rr(ctx, gx0, gy, gw, gh, gh / 2); ctx.clip();
          if (kind === 'ctrl') {
            ctx.globalAlpha = dim;
            ctx.fillStyle = 'rgba(255,80,96,.60)';
            ctx.fillRect(gx0, gy, xFor(-PT_GAUGE.WILD) - gx0, gh);
            ctx.fillRect(xFor(PT_GAUGE.WILD), gy, gx0 + gw - xFor(PT_GAUGE.WILD), gh);
            ctx.fillStyle = 'rgba(255,206,80,.50)';
            ctx.fillRect(xFor(-PT_GAUGE.GOOD), gy, xFor(PT_GAUGE.GOOD) - xFor(-PT_GAUGE.GOOD), gh);
            var sg = ctx.createLinearGradient(0, gy, 0, gy + gh);
            sg.addColorStop(0, 'rgba(170,255,205,.98)'); sg.addColorStop(1, 'rgba(60,235,150,.98)');
            ctx.fillStyle = sg;
            ctx.fillRect(xFor(-PT_GAUGE.PERFECT), gy, xFor(PT_GAUGE.PERFECT) - xFor(-PT_GAUGE.PERFECT), gh);
            ctx.globalAlpha = 1;
          } else {
            ctx.globalAlpha = active ? 1 : (locked ? 0.85 : 0.30);
            var pgd = ctx.createLinearGradient(gx0, 0, gx0 + gw, 0);
            pgd.addColorStop(0, '#2f7cf6'); pgd.addColorStop(0.34, '#36d3ff');
            pgd.addColorStop(0.56, '#ffe14d'); pgd.addColorStop(0.80, '#ff9f1c'); pgd.addColorStop(1, '#ff3d54');
            ctx.fillStyle = pgd; ctx.fillRect(gx0, gy, gw, gh);
            ctx.globalAlpha = 1;
          }
          ctx.restore();
          if (active || locked) {
            var pulse = active ? 0.5 + 0.5 * Math.sin(time * 10) : 0;
            ctx.save();
            ctx.shadowColor = kind === 'ctrl' ? 'rgba(160,255,190,.95)' : 'rgba(255,255,255,.9)';
            ctx.shadowBlur = active ? 7 + pulse * 6 : 0;
            ctx.strokeStyle = kind === 'ctrl' ? '#f2ffb8' : 'rgba(255,255,255,.85)';
            ctx.lineWidth = active ? 3.2 : 2.2; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(cx, gy - (active ? 5 : 3)); ctx.lineTo(cx, gy + gh + (active ? 5 : 3)); ctx.stroke();
            ctx.restore();
          }
          if (modeK === 'wait') return;
          var nx = xFor(clamp(p, -1, 1));
          var nCol = locked ? ptGradeColor(grade) : '#fff7c9';
          ctx.save();
          ctx.shadowColor = locked ? ptGradeColor(grade) : 'rgba(255,238,150,.95)';
          ctx.shadowBlur = active ? 9 : 5;
          ctx.fillStyle = nCol;
          rr(ctx, nx - 2.6, gy - 5, 5.2, gh + 10, 2.6); ctx.fill();
          ctx.restore();
          ctx.fillStyle = locked ? ptGradeColor(grade) : '#ffe27a';
          ctx.strokeStyle = 'rgba(8,14,44,.8)'; ctx.lineWidth = 1.2;
          var triY = gy - (locked ? 5 : 9);
          ctx.beginPath(); ctx.moveTo(nx, gy - 3); ctx.lineTo(nx - 5.5, triY); ctx.lineTo(nx + 5.5, triY); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        var p1 = (step === 1) ? pGaugePos() : (g.pCtrl != null ? g.pCtrl : 0);
        var p2 = (step === 2) ? pGaugePos() : 0;
        var liveCtrl = ptGrade(p1);
        var ctrlLocked = g.ctrlGrade || liveCtrl;
        var m = PS.pitch;
        var liveRatio = PT_GAUGE.SPEED_W_MIN + (PT_GAUGE.SPEED_W_MAX - PT_GAUGE.SPEED_W_MIN) * clamp((p2 + 1) / 2, 0, 1);
        var liveKmh = m ? Math.round(m.baseKmh * liveRatio) : 0;
        var pctOf = function (r) { return Math.round(r * 100) + '%'; };
        ctx.save();
        ctx.fillStyle = 'rgba(8,14,44,.94)';
        rr(ctx, gx0 - 18, py, gw + 36, ph, 14); ctx.fill();
        ctx.strokeStyle = step === 1 ? 'rgba(125,243,255,.95)' : 'rgba(255,200,90,.95)';
        ctx.lineWidth = 2.2; ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '900 14px ' + SANS;
        ctx.fillStyle = step === 1 ? '#9fe8ff' : '#ffe27a';
        ctx.fillText(step === 1 ? '① 제구력 — 중앙 기준선에 맞춰 Space / 클릭!' : '② 스피드 — 원하는 구속에서 Space / 클릭!', cx, py + 15);
        ctx.font = '900 11.5px ' + SANS;
        if (step === 1) {
          ctx.fillStyle = ptGradeColor(liveCtrl);
          ctx.fillText(ptGradeText(liveCtrl, true), cx, py + 33);
        } else {
          ctx.fillStyle = '#cfe0ff';
          ctx.fillText('✓ 제구력 ' + ptGradeText(ctrlLocked, false) + '  ·  지금 구속 ' + liveKmh + 'km/h (' + pctOf(liveRatio) + ')', cx, py + 33);
        }
        ctx.font = '900 12.5px ' + SANS; ctx.textAlign = 'left';
        ctx.fillStyle = step === 1 ? '#9fe8ff' : 'rgba(160,200,235,.75)';
        ctx.fillText('① 제구력', gx0, py + 52);
        ctx.textAlign = 'right';
        if (step === 1) { ctx.fillStyle = '#ffe27a'; ctx.font = '800 11px ' + SANS; ctx.fillText('중앙 = 완벽 제구', gx0 + gw, py + 52); }
        else { ctx.fillStyle = ptGradeColor(ctrlLocked); ctx.font = '900 12px ' + SANS; ctx.fillText('✓ ' + ptGradeText(ctrlLocked, false), gx0 + gw, py + 52); }
        track('ctrl', py + 60, p1, step === 1 ? 'active' : 'locked', ctrlLocked);
        ctx.font = '900 9.5px ' + SANS; ctx.textAlign = 'left';
        ctx.fillStyle = step === 1 ? '#ff9aa6' : 'rgba(255,154,166,.6)';
        ctx.fillText('실투', gx0 + 4, py + 90);
        ctx.textAlign = 'right'; ctx.fillText('실투', gx0 + gw - 4, py + 90);
        ctx.textAlign = 'center'; ctx.fillStyle = step === 1 ? '#9fffc4' : 'rgba(159,255,196,.6)';
        ctx.fillText('완벽 제구', cx, py + 90);
        ctx.font = '900 12.5px ' + SANS; ctx.textAlign = 'left';
        ctx.fillStyle = step === 2 ? '#ffe27a' : 'rgba(255,226,122,.55)';
        ctx.fillText('② 스피드', gx0, py + 108);
        ctx.textAlign = 'right';
        if (step === 1) { ctx.fillStyle = 'rgba(200,212,255,.6)'; ctx.font = '800 11px ' + SANS; ctx.fillText('제구력 확정 후 시작', gx0 + gw, py + 108); }
        else { ctx.fillStyle = '#ffe27a'; ctx.font = '900 12px ' + SANS; ctx.fillText(liveKmh + ' km/h (' + pctOf(liveRatio) + ')', gx0 + gw, py + 108); }
        track('speed', py + 116, p2, step === 2 ? 'active' : 'wait', 'good');
        ctx.font = '900 9.5px ' + SANS; ctx.textAlign = 'left';
        ctx.fillStyle = step === 2 ? '#7cc4ff' : 'rgba(124,196,255,.55)';
        ctx.fillText('🐢 느리게', gx0 + 4, py + 146);
        ctx.textAlign = 'right'; ctx.fillStyle = step === 2 ? '#ff9a8a' : 'rgba(255,154,138,.55)';
        ctx.fillText('빠르게 🐇', gx0 + gw - 4, py + 146);
        ctx.textAlign = 'center'; ctx.fillStyle = step === 2 ? '#fff2b8' : 'rgba(255,242,184,.55)';
        ctx.fillText('완급 조절', cx, py + 146);
        ctx.restore();
      }

      function drawPitchBallHR() {
        if (mode !== 'pitch') return;
        if (phase !== 'pflight' && phase !== 'presult') return;
        var m = PS.pitch; if (!m) return;
        /* 궤적 잔상 */
        if (PS.trail.length > 1) {
          ctx.save();
          ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          for (var i = 1; i < PS.trail.length; i++) {
            var a = PS.trail[i - 1], b = PS.trail[i];
            ctx.globalAlpha = clamp(b.life, 0, 1) * 0.55;
            ctx.strokeStyle = m.color; ctx.lineWidth = Math.max(1.5, b.r * 1.3);
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
          ctx.restore();
        }
        if (!PS.ball) return;
        if (PS.result && PS.result.contact) return;   // 타자가 맞히면 drawHitBall이 그린다
        var hdef = PITCHES[m.type] || PITCHES.fastball;
        ballSprite(ctx, PS.ball.x, PS.ball.y, PS.ball.r, hdef, time * ((hdef.spinSpd || 2.5) * 3.2));
      }

      function draw() {
        ctx.save();
        if (punch > 0) {
          var z = 1 + 0.055 * punch * punch;
          ctx.translate(punchX, punchY); ctx.scale(z, z); ctx.translate(-punchX, -punchY);
        }
        if (shake > 0) {
          var s = shake;
          ctx.translate((Math.random() - 0.5) * s * 22, (Math.random() - 0.5) * s * 22);
        }
        drawSky();
        drawStadium();
        drawFireworks();
        drawField();
        drawRunners(true);
        drawPitcher();
        drawStrikeZone();
        drawRunners(false);
        drawBatter();
        drawBatFlip();
        drawTrophy();
        if (mode === 'pitch') {
          drawPitchAim();
          drawPitchBallHR();
          drawHitBall();
          drawShock();
          drawCatcherMitt();
          drawPitchGauge();
        } else {
          drawPitchBall();
          drawHitBall();
          drawShock();
          drawCatcherMitt();
          drawReticle();
          drawHintChip();
        }
        drawConfetti();
        drawParts();
        drawPopups();
        drawCanvasInfo();
        /* 타격 순간 번쩍임 */
        if (flash > 0) {
          ctx.fillStyle = 'rgba(255,250,220,' + (flash * 0.9) + ')';
          ctx.fillRect(0, 0, W, H);
        }
        ctx.restore();
      }

      /* ── 미니 공 캔버스 (구종 힌트 · 도감 실밥 애니메이션) ── */
      function drawMiniBalls() {
        hintCtx.clearRect(0, 0, 52, 52);
        var def = (mode === 'bat' && pitch && phase !== 'over' && phase !== 'lose' && phase !== 'ceremony' && phase !== 'roundbreak' && phase !== 'win') ? (phase === 'ready' ? null : pitch.def) : null;
        if (def) ballSprite(hintCtx, 26, 26, 21, def, time * def.spinSpd);
        else { hintCtx.globalAlpha = 0.5; ballSprite(hintCtx, 26, 26, 21, PITCHES.fastball, time * 0.7); hintCtx.globalAlpha = 1; }
        for (var id in legendRows) {
          var L = legendRows[id];
          L.ctx.clearRect(0, 0, 26, 26);
          ballSprite(L.ctx, 13, 13, 11.5, L.def, time * L.def.spinSpd);
        }
      }

      /* ── 시간 진행 ────────────────────────────────────── */
      function step(dt) {
        time += dt;
        if (crowdJumpT > 0) crowdJumpT = Math.max(0, crowdJumpT - dt);
        if (crowd.dur > 0) {
          crowd.t += dt;
          if (crowd.t >= crowd.dur) { crowd.mood = 'idle'; crowd.t = 0; crowd.dur = 0; }
        }
        if (shake > 0) shake = Math.max(0, shake - dt);
        if (flash > 0) flash = Math.max(0, flash - dt);
        if (punch > 0) punch = Math.max(0, punch - dt / 0.22);
        if (shock) { shock.t += dt; if (shock.t >= shock.dur) shock = null; }
        if (swing.active) {
          swing.t = Math.min(1, swing.t + dt / 0.34);
          if (swing.t >= 1) swing.active = false;
        }
        var i;
        for (i = popups.length - 1; i >= 0; i--) {
          popups[i].life += dt;
          if (popups[i].life >= popups[i].dur) popups.splice(i, 1);
        }
        for (i = parts.length - 1; i >= 0; i--) {
          var p = parts[i];
          p.life += dt;
          if (p.life >= p.max) { parts.splice(i, 1); continue; }
          p.vy += p.g * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
        }
        for (i = fireworks.length - 1; i >= 0; i--) {
          fireworks[i].t += dt;
          if (fireworks[i].t >= fireworks[i].dur) fireworks.splice(i, 1);
        }
        for (i = confetti.length - 1; i >= 0; i--) {
          var cf = confetti[i];
          cf.life += dt;
          if (cf.life >= cf.max || cf.y > H + 30) { confetti.splice(i, 1); continue; }
          cf.vy += 95 * dt; cf.vx *= (1 - 0.6 * dt);
          cf.x += (cf.vx + Math.sin(cf.life * cf.sway + cf.ph) * 34) * dt;
          cf.y += cf.vy * dt;
          cf.rot += cf.vr * dt;
        }
        if (batFlip) {
          batFlip.t += dt; batFlip.vy += 560 * dt;
          batFlip.x += batFlip.vx * dt; batFlip.y += batFlip.vy * dt; batFlip.rot += batFlip.vr * dt;
          if (batFlip.t > 1.9) batFlip = null;
        }
        if (runnerAnims.length) {
          var animDone = true;
          for (i = 0; i < runnerAnims.length; i++) {
            runnerAnims[i].t += dt * (slowT > 0 ? 0.35 : 1);
            if (runnerAnims[i].t < runnerAnims[i].delay + runnerAnims[i].dur + 0.16) animDone = false;
          }
          if (animDone) runnerAnims.length = 0;
        }

        if (mode === 'pitch') { stepPitch(dt); return; }

        if (phase === 'ready') {
          phaseT += dt;
          if (phaseT >= 0.95) startWindup();
        } else if (phase === 'windup') {
          phaseT += dt;
          if (phaseT >= windupDur) {
            phase = 'flight'; phaseT = 0;
            pitch.flightT = 0;
            setPitchPanel(pitch);
            SND.play('whoosh');
            updateHud();
          }
        } else if (phase === 'flight') {
          phaseT += dt;
          pitch.flightT += dt;
          pitch.spinPhase += dt * pitch.def.spinSpd;
          if (!pitch.swung && pitch.flightT >= pitch.T + 0.05) resolveTaken();
        } else if (phase === 'result') {
          var slowK = slowT > 0 ? 0.28 : 1;
          if (slowT > 0) slowT = Math.max(0, slowT - dt);
          var dtR = dt * slowK;
          phaseT += dtR;
          if (pitch && !pitch.hit) pitch.flightT += dtR;
          if (hitBall) {
            hitBall.t += dtR;
            if (hitBall.kind === 'hr' && !hitBall.fw && hitBall.t >= hitBall.dur * 0.42) {
              hitBall.fw = true;
              spawnHomeRunFireworks();
            }
          }
          if (result && result.points > 0 && !result.runFx && phaseT >= 0.46) {
            result.runFx = true;
            addPopup(450, 462, '+' + result.points + '점 홈인!', '#7dffb0', 28, true);
            addBurst(450, 474, 16, ['#ffffff', '#ffe27a', '#7dffb0'], 70, 260, 0.55, 220);
            SND.play('correct');
          }
          if (result && !result.shown && phaseT >= result.showAt) {
            result.shown = true;
            applyBanner();
            playResultSound(result);
            SND.play('ui');
          }
          if (phaseT >= result.dur) afterResult();
        } else if (phase === 'ceremony') {
          /* 라운드 승리 세리머니: 배트 플립 → 양팔 번쩍 환호·점프 → 컨페티·불꽃놀이 */
          phaseT += dt; celebT += dt;
          if (Math.random() < dt * 16) spawnConfettiPiece();
          if (celebFwN === 0 && phaseT >= 0.85) {
            celebFwN = 1;
            spawnFirework(rand(120, 780), rand(40, 150), CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], 0);
            spawnFirework(rand(120, 780), rand(40, 150), CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], 0.12);
            SND.play('boom');
          }
          if (celebFwN === 1 && phaseT >= 1.75) {
            celebFwN = 2;
            spawnFirework(rand(120, 780), rand(40, 150), CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], 0);
            spawnFirework(rand(120, 780), rand(40, 150), CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], 0.14);
          }
          if (phaseT >= 2.6) showRoundOverlay();
        } else if (phase === 'roundbreak' || phase === 'win') {
          /* 오버레이 뒤로도 환호·컨페티·불꽃놀이가 계속된다 */
          phaseT += dt; celebT += dt;
          if (Math.random() < dt * 9) spawnConfettiPiece();
          fwTimer -= dt;
          if (fwTimer <= 0) {
            fwTimer = 0.9;
            spawnFirework(rand(120, 780), rand(40, 150), CONF_COLS[Math.floor(Math.random() * CONF_COLS.length)], 0);
          }
        } else if (phase === 'lose') {
          phaseT += dt; sadT += dt;
          if (phaseT >= 1.1) showLoseOverlay();
        }
      }

      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        step(dt);
        draw();
        drawMiniBalls();
        if (mode === 'pitch') drawSpinPad();
        raf = window.requestAnimationFrame(frame);
      }

      /* ── 입력 ─────────────────────────────────────────── */
      function canvasPoint(e) {
        var rect = canvas.getBoundingClientRect();
        return { x: (e.clientX - rect.left) * (W / rect.width), y: (e.clientY - rect.top) * (H / rect.height) };
      }
      function moveReticleTo(x, y) {
        reticle.x = clamp(x, ZONE.x0, ZONE.x1);
        reticle.y = clamp(y, ZONE.y0, ZONE.y1);
      }
      function movePitchAimTo(x, y) {
        PS.aim.x = clamp(x, ZONE.x0 - 12, ZONE.x1 + 12);
        PS.aim.y = clamp(y, ZONE.y0 - 8, ZONE.y1 + 14);
      }
      var pitchDrag = null;
      var spinDragId = null;

      /* Space·Enter 공통 동작: 공격이면 스윙, 수비면 게이지 시작/멈춤 */
      function primaryAction() {
        if (mode === 'bat') { doSwing(); return; }
        if (phase === 'paim') { pShoot(); return; }
        if (phase === 'pgauge') { pAdvanceGauge(); return; }
      }

      canvas.addEventListener('pointermove', function (e) {
        if (mode === 'pitch') {
          if (phase !== 'paim') return;
          if (e.pointerType !== 'mouse' && !(e.buttons & 1)) return;
          var pp = canvasPoint(e);
          if (pitchDrag && pitchDrag.id === e.pointerId) { movePitchAimTo(pp.x, pp.y); }
          else if (e.pointerType === 'mouse' && pp.x >= ZONE.x0 - 26 && pp.x <= ZONE.x1 + 26 && pp.y >= ZONE.y0 - 26 && pp.y <= ZONE.y1 + 26) movePitchAimTo(pp.x, pp.y);
          return;
        }
        if (e.pointerType !== 'mouse' && !(e.buttons & 1)) return;
        var p = canvasPoint(e);
        moveReticleTo(p.x, p.y);
      }, { signal: ac.signal });

      canvas.addEventListener('pointerdown', function (e) {
        var p = canvasPoint(e);
        if (mode === 'pitch') {
          e.preventDefault();
          if (phase === 'pgauge') { pAdvanceGauge(); return; }
          if (phase === 'paim') {
            movePitchAimTo(p.x, p.y);
            pitchDrag = { id: e.pointerId };
            try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
            SND.play('select');
          }
          return;
        }
        if (e.pointerType === 'mouse') {
          if (e.button === 0) { e.preventDefault(); doSwing(); }
        } else {
          e.preventDefault();
          moveReticleTo(p.x, p.y);
          try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        }
      }, { signal: ac.signal });

      canvas.addEventListener('pointerup', function (e) {
        if (pitchDrag && pitchDrag.id === e.pointerId) pitchDrag = null;
        if (e.pointerType !== 'mouse') {
          try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
        }
      }, { signal: ac.signal });
      canvas.addEventListener('pointercancel', function (e) {
        if (pitchDrag && pitchDrag.id === e.pointerId) pitchDrag = null;
      }, { signal: ac.signal });
      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });

      canvas.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false, signal: ac.signal });

      swingBtn.addEventListener('click', function () {
        if (mode === 'bat') doSwing();
        if (swingBtn.blur) swingBtn.blur();
      }, { signal: ac.signal });

      shootBtn.addEventListener('click', function () {
        if (mode === 'pitch') {
          if (phase === 'paim') pShoot();
          else if (phase === 'pgauge') pAdvanceGauge();
        }
        if (shootBtn.blur) shootBtn.blur();
      }, { signal: ac.signal });

      resetSpinBtn.addEventListener('click', function () {
        PS.spin.x = 0; PS.spin.y = 0;
        updateSpinUi(); drawSpinPad();
        SND.play('select');
        if (resetSpinBtn.blur) resetSpinBtn.blur();
      }, { signal: ac.signal });

      powEl.addEventListener('input', function () {
        setPower(Number(powEl.value));
      }, { signal: ac.signal });

      spinCv.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        spinDragId = e.pointerId;
        try { spinCv.setPointerCapture(e.pointerId); } catch (err) {}
        spinFromEvent(e);
        SND.play('select');
      }, { signal: ac.signal });
      spinCv.addEventListener('pointermove', function (e) {
        if (spinDragId !== e.pointerId) return;
        e.preventDefault();
        spinFromEvent(e);
      }, { signal: ac.signal });
      spinCv.addEventListener('pointerup', function (e) {
        if (spinDragId === e.pointerId) spinDragId = null;
        try { spinCv.releasePointerCapture(e.pointerId); } catch (err) {}
      }, { signal: ac.signal });
      spinCv.addEventListener('pointercancel', function () {
        spinDragId = null;
      }, { signal: ac.signal });
      spinCv.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });

      newBtn.addEventListener('click', function () {
        startGame();
        if (newBtn.blur) newBtn.blur();
      }, { signal: ac.signal });

      retryBtn.addEventListener('click', function () {
        if (overlayAction === 'next') {
          startRound(round + 1);
        } else if (overlayAction === 'restart') {
          startGame();
        } else {
          /* 패배: 같은 라운드 재도전 (누적 점수는 유지) */
          var keepTotal = totalScore;
          startRound(round);
          totalScore = keepTotal;
          updateHud();
        }
        if (retryBtn.blur) retryBtn.blur();
      }, { signal: ac.signal });

      over2Btn.addEventListener('click', function () {
        startGame();
        if (over2Btn.blur) over2Btn.blur();
      }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (!document.body.contains(canvas)) return;
        var k = e.key;
        if (mode === 'pitch') {
          var stp = 6;
          if (k === 'ArrowLeft' || k === 'a' || k === 'A') { movePitchAimTo(PS.aim.x - stp, PS.aim.y); e.preventDefault(); }
          else if (k === 'ArrowRight' || k === 'd' || k === 'D') { movePitchAimTo(PS.aim.x + stp, PS.aim.y); e.preventDefault(); }
          else if (k === 'ArrowUp' || k === 'w' || k === 'W') { movePitchAimTo(PS.aim.x, PS.aim.y - stp); e.preventDefault(); }
          else if (k === 'ArrowDown' || k === 's' || k === 'S') { movePitchAimTo(PS.aim.x, PS.aim.y + stp); e.preventDefault(); }
          else if (k === ' ' || k === 'Enter') { primaryAction(); e.preventDefault(); }
          return;
        }
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { reticle.x = clamp(reticle.x - 8, ZONE.x0, ZONE.x1); e.preventDefault(); }
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') { reticle.x = clamp(reticle.x + 8, ZONE.x0, ZONE.x1); e.preventDefault(); }
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') { reticle.y = clamp(reticle.y - 8, ZONE.y0, ZONE.y1); e.preventDefault(); }
        else if (k === 'ArrowDown' || k === 's' || k === 'S') { reticle.y = clamp(reticle.y + 8, ZONE.y0, ZONE.y1); e.preventDefault(); }
        else if (k === ' ' || k === 'Enter') { doSwing(); e.preventDefault(); }
      }, { signal: ac.signal });

      /* ── 시작 ─────────────────────────────────────────── */
      updateHud();
      setPitchPanel(null);
      startGame();
      raf = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          if (raf) window.cancelAnimationFrame(raf);
          try { ac.abort(); } catch (e) {}
          try { CrowdFX.close(); } catch (e) {}
        }
      };
    }
  });
})();
