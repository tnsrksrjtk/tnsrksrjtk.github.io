/* 동구 아케이드 — 게임 19: 3구 당구 (3쿠션 · 쿠션 출발 2점 · 당점 · 물리 엔진) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };

  var W = 680, H = 420;
  var L = 42, T = 52, R = 638, B = 368;
  var RAD = 11.5;
  var DT = 0.004;
  var DEFAULT_TARGET = 10;        // 2026-12-19: 목표 점수제 (10 / 20 / 30점)
  var SCORE_STEP = 1;             // 일반 쓰리쿠션 성공 1회 = +1점
  var BANK_BONUS = 2;             // 첫 적구를 맞히기 전에 쿠션을 먼저 맞히고(쿠션 출발) 성공 = +2점
  var MISS_PENALTY = 0;           // 2026-12-22: 3구는 미스 감점 없음 — 공 1개만 맞힘·쿠션 3회 미만·못 맞힘 모두 0점, 이닝만 교대
  var TARGET_OPTIONS = [10, 20, 30];
  var BEST_KEY = 'best_billiards3';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ── 물리 엔진 (공-공 원-원 탄성 충돌 · 쿠션 반사 · 마찰 · 캐롬 스핀) ──
     2026-12-19: 속도 반비례 쿠션 회전 · 적구 충돌 후 스핀 잔존 · 밀어치기/끌어치기 강화
       · 실제 당구 물리: 왼쪽 당점(spinX<0)=시계 회전(위에서 볼 때 왼쪽→오른쪽)은 쿠션에서 진행 방향 왼쪽으로 꺾인다(오른쪽 쿠션에서는 러닝이라 반사각이 더 길게 뻗는다).
       · 오른쪽 당점(spinX>0)=반시계 회전(오른쪽→왼쪽)은 쿠션에서 진행 방향 오른쪽으로 꺾인다(왼쪽 쿠션에서 러닝).
       · 살살(느리게) 칠수록 쿠션 회전이 크게 먹고, 세게 치면 직진성이 강해 덜 꺾인다. */
  var CUSHION_BOUNCE = 0.90;      // 쿠션 수직 반발 계수 (2026-12-19: 풀파워로 두 바퀴 이상 호쾌하게 — 0.84→0.90)
  var CUSHION_TANGENT = 0.97;     // 쿠션 접선(마찰) 유지 (0.95→0.97)
  var SPIN_REF_SPEED = 1180;      // 이 속도에서 회전 효과 1.0배 (느릴수록 강하게! — 2026-12-20 샷 속도 하향에 맞춰 1900→1180)
  var SPIN_MIN_FACTOR = 0.28;     // 세게 칠 때 최소 배율 (직진성)
  var SPIN_MAX_FACTOR = 1.75;     // 살살 칠 때 최대 배율
  var CUSHION_SPIN_MAX = 0.86;    // 당점 100% 회전이 기준 속도에서 꺾는 각도(rad, 약 49°)
  var CUSHION_SPIN_CAP = 1.05;    // 쿠션 회전 꺾임 최대 각도(rad, 약 60°)
  var CUSHION_SPIN_KEEP = 0.82;   // 쿠션 1회 후 사이드 스핀 잔존
  var CUSHION_FD_KEEP = 0.88;     // 쿠션 1회 후 상하 스핀 잔존
  var CUSHION_TOP_K = 0.16;       // 밀어치기/끌어치기가 쿠션 반발 속도에 주는 영향
  var HIT_SPIN_KEEP_X = 0.92;     // 적구 충돌 후 사이드 스핀 잔존
  var HIT_SPIN_KEEP_Y = 0.5;      // 적구 충돌 후 상하 스핀 잔존
  var FOLLOW_DRAW_K = 0.62;       // 밀어치기(+)/끌어치기(−) 충돌 후 가속 비율
  var SWERVE_MAX = 0.023;         // 자유 주행 중 사이드 스핀 커브(rad/s, 기준 속도) — 상향된 속도에서도 휘는 정도는 그대로
  /* 2026-12-20: 최대 샷 파워 적정 수준으로 하향 — 풀파워로도 과하게 날아가지 않고 적당히 힘 있게(100% = 2640px/s, 65% ≈ 1481px/s, 50% = 1090px/s).
     파워² 항을 더해 낮은 파워는 잔잔하게, 풀파워 상단은 확 세게(2026-12-19 풀파워 4240px/s → 2026-12-20 2640px/s). */
  var SHOT_BASE_SPEED = 240;
  var SHOT_SPEED_PER_POWER = 10;
  var SHOT_SPEED_QUAD = 0.14;
  function shotSpeed(pw) { return SHOT_BASE_SPEED + pw * SHOT_SPEED_PER_POWER + pw * pw * SHOT_SPEED_QUAD; }
  var DRAG_RATE = 0.55;           // 구름 마찰(1/s) — 2026-12-19: 0.82→0.55로 낮춰 풀파워가 훨씬 멀리 굴러간다
  var STOP_SPEED2 = 400;          // 정지 판정(20px/s)² — 낮은 마찰에서도 끝자락 미끄러짐(수 초)을 줄여 샷이 시원하게 끝난다
  var SUBSTEP_MAX_MOVE = 4;       // 한 서브스텝 최대 이동(px) — 고속에서도 '살짝 맞히기'를 놓치지 않게 잘게 나눈다

  function cushionEvent(b, nx, ny, ev, idx) {
    if (idx !== 0) return;
    var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (!ev.silent && sp > 45) SND.play('cushion');
    ev.cushions++;
    if (sp <= 1) return;
    // 속도 반비례 쿠션 회전: 살살 칠수록(느린 공일수록) 크게 꺾이고, 세게 치면 직진성이 강해 덜 꺾인다
    var speedFactor = clamp(SPIN_REF_SPEED / Math.max(sp / CUSHION_BOUNCE, 60), SPIN_MIN_FACTOR, SPIN_MAX_FACTOR);
    if (Math.abs(b.spinX) > 0.015) {
      var cut = clamp(b.spinX * CUSHION_SPIN_MAX * speedFactor, -CUSHION_SPIN_CAP, CUSHION_SPIN_CAP);
      // 실제 당구 물리: 왼쪽 당점(spinX<0, 시계 회전)은 진행 방향 왼쪽으로, 오른쪽 당점(spinX>0, 반시계 회전)은 진행 방향 오른쪽으로 꺾인다.
      //  · 그래서 왼쪽 당점이 오른쪽 쿠션에서 러닝(반사각이 더 길어짐), 오른쪽 당점이 왼쪽 쿠션에서 러닝이 된다.
      //  · 쿠션 안쪽 법선(nx,ny) 기준 각도로 계산해서, 아무리 세게 꺾여도 쿠션으로 다시 파고들지 않게(수직 성분 유지) 막는다.
      var phi0 = Math.atan2(b.vy, b.vx), phin = Math.atan2(ny, nx);
      var delta = phi0 - phin;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      delta -= cut;
      var lim = 1.34;   // 쿠션 수직 성분 약 13° 이상 남김
      if (delta > lim) delta = lim; else if (delta < -lim) delta = -lim;
      var ang2 = phin + delta;
      b.vx = Math.cos(ang2) * sp;
      b.vy = Math.sin(ang2) * sp;
    }
    // 상단 당점(밀어치기)=쿠션에서 더 살아 나감 · 하단 당점(끌어치기)=죽어 나감
    if (Math.abs(b.spinY) > 0.015) {
      var boost = 1 + clamp(b.spinY, -1, 1) * CUSHION_TOP_K * Math.min(1.4, speedFactor);
      if (boost < 0.5) boost = 0.5;
      b.vx *= boost; b.vy *= boost;
    }
    b.spinX *= CUSHION_SPIN_KEEP;
    b.spinY *= CUSHION_FD_KEEP;
  }

  function ballHit(bs, i, j, ev) {
    if (i !== 0 && j !== 0) return;
    var other = i === 0 ? j : i;
    var id = bs[other].id;
    if (id === 'yellow' && !ev.hitY) ev.hitY = true;
    else if (id === 'red' && !ev.hitR) ev.hitR = true;
    else return;
    // 2026-12-19: 첫 번째 적구를 맞히기 전까지 수구가 친 쿠션 횟수(1회 이상이면 '쿠션 출발' = 2점!)
    if (ev.firstHitCushions === undefined || ev.firstHitCushions < 0) ev.firstHitCushions = ev.cushions;
    if (ev.hitY && ev.hitR && ev.secondCushions < 0) {
      ev.secondCushions = ev.cushions;
      ev.scored = ev.cushions >= 3;
    }
  }

  function physicsSub(bs, dt, ev) {
    var i, j, b;
    var decay = Math.exp(-DRAG_RATE * dt);
    for (i = 0; i < bs.length; i++) {
      b = bs[i];
      var sp2 = b.vx * b.vx + b.vy * b.vy;
      if (sp2 < STOP_SPEED2) { b.vx = 0; b.vy = 0; continue; }
      // 사이드 스핀 커브: 왼쪽 당점(spinX<0)은 진행 방향 왼쪽으로, 오른쪽 당점(spinX>0)은 오른쪽으로 아주 약하게 휜다(실제 스워브 방향).
      //  · 속도의 반비례로 커져서 살살 칠수록 더 휘고, 세게 치면 거의 직진한다(조준선을 해치지 않을 정도).
      if (i === 0 && b.spinX && sp2 > 2500) {
        var sp = Math.sqrt(sp2);
        var sf = clamp(SPIN_REF_SPEED / sp, 0.35, 1.6);
        var px = -b.vy / sp, py = b.vx / sp;
        var rate = b.spinX * SWERVE_MAX * sf;
        b.vx += px * rate * sp * dt;
        b.vy += py * rate * sp * dt;
      }
      b.vx *= decay; b.vy *= decay;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < L + RAD) { b.x = L + RAD; b.vx = -b.vx * CUSHION_BOUNCE; b.vy *= CUSHION_TANGENT; cushionEvent(b, 1, 0, ev, i); }
      else if (b.x > R - RAD) { b.x = R - RAD; b.vx = -b.vx * CUSHION_BOUNCE; b.vy *= CUSHION_TANGENT; cushionEvent(b, -1, 0, ev, i); }
      if (b.y < T + RAD) { b.y = T + RAD; b.vy = -b.vy * CUSHION_BOUNCE; b.vx *= CUSHION_TANGENT; cushionEvent(b, 0, 1, ev, i); }
      else if (b.y > B - RAD) { b.y = B - RAD; b.vy = -b.vy * CUSHION_BOUNCE; b.vx *= CUSHION_TANGENT; cushionEvent(b, 0, -1, ev, i); }
    }
    for (i = 0; i < bs.length; i++) {
      for (j = i + 1; j < bs.length; j++) {
        var a = bs[i], c = bs[j];
        var dx = c.x - a.x, dy = c.y - a.y;
        var d2 = dx * dx + dy * dy;
        var min = RAD * 2;
        if (d2 >= min * min || d2 === 0) continue;
        var d = Math.sqrt(d2);
        var nx = dx / d, ny = dy / d;
        var overlap = min - d;
        a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
        c.x += nx * overlap / 2; c.y += ny * overlap / 2;
        var rvn = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
        if (rvn <= 0) continue;
        var cueIdx = i === 0 ? 0 : (j === 0 ? 0 : -1);
        var preVx = 0, preVy = 0, preSp = 0;
        if (cueIdx >= 0) {
          preVx = bs[0].vx; preVy = bs[0].vy;
          preSp = Math.sqrt(preVx * preVx + preVy * preVy);
        }
        var imp = (1 + 0.96) * rvn / 2;
        a.vx -= imp * nx; a.vy -= imp * ny;
        c.vx += imp * nx; c.vy += imp * ny;
        ballHit(bs, i, j, ev);
        if (!ev.silent && rvn > 70) SND.play('clack');   // 공끼리 딱!
        // 2026-12-19: 상단 당점=밀어치기(Follow) / 하단 당점=끌어치기(Draw) — 적구 충돌 뒤에도 회전이 살아 있다
        //  · 수구 → 적구 방향(법선)을 따라 밀거나 끌어오고, 남은 상하 스핀의 절반은 다음 충돌·쿠션으로 이어진다
        if (cueIdx >= 0) {
          var cueB = bs[0];
          var cnx = i === 0 ? nx : -nx, cny = i === 0 ? ny : -ny;
          var preN = preVx * cnx + preVy * cny;
          if (preSp > 40 && Math.abs(cueB.spinY) > 0.02) {
            var pushN = Math.max(preN, preSp * 0.35);
            var mag = pushN * cueB.spinY * FOLLOW_DRAW_K;
            cueB.vx += cnx * mag; cueB.vy += cny * mag;
            var nsp = Math.sqrt(cueB.vx * cueB.vx + cueB.vy * cueB.vy);
            if (nsp > preSp) { cueB.vx *= preSp / nsp; cueB.vy *= preSp / nsp; }
          }
          // 사이드 스핀은 거의 그대로, 상하 스핀은 절반쯤 남아 다음 쿠션·2적구에서 꺾여 들어간다
          cueB.spinX *= HIT_SPIN_KEEP_X;
          cueB.spinY *= HIT_SPIN_KEEP_Y;
        }
      }
    }
  }

  function physicsStep(bs, dt, ev) {
    // 2026-12-19: 풀파워 고속 구간에서도 공을 살짝 스치는 얇은 맞힘을 놓치지 않도록 속도에 비례해 잘게 나눠 계산
    var mx = 0;
    for (var k = 0; k < bs.length; k++) {
      var s2 = bs[k].vx * bs[k].vx + bs[k].vy * bs[k].vy;
      if (s2 > mx) mx = s2;
    }
    var n = Math.ceil(Math.sqrt(mx) * dt / SUBSTEP_MAX_MOVE);
    if (n <= 1) { physicsSub(bs, dt, ev); return; }
    var sub = dt / n;
    for (var k2 = 0; k2 < n; k2++) physicsSub(bs, sub, ev);
  }

  function moving(bs) {
    for (var i = 0; i < bs.length; i++) {
      if (bs[i].vx * bs[i].vx + bs[i].vy * bs[i].vy > STOP_SPEED2) return true;
    }
    return false;
  }

  /* ── 공 회전(스핀) 비주얼: 구 표면의 점 3개를 3D 쿼터니언으로 굴려서 그린다 ──
     · 실제 당구와 같이 왼쪽 당점(spinX<0)이면 화면에서 시계 방향(왼쪽→오른쪽), 오른쪽 당점(spinX>0)이면 반시계 방향(오른쪽→왼쪽)으로 점이 빙글빙글 돈다.
     · 굴러갈 때는 진행 방향으로 굴러가는(탑스핀/백스핀 포함) 모습이 함께 보인다. */
  var BALL_DOTS = [
    [0.90, 0, 0.44],
    [-0.45, 0.7794, 0.44],
    [-0.45, -0.7794, 0.44]
  ];
  function quatFromZ(theta) {
    return [Math.cos(theta / 2), 0, 0, Math.sin(theta / 2)];
  }
  function rotateBallQuat(b, wx, wy, wz, dt) {
    var q = b.q;
    if (!q) { q = b.q = [1, 0, 0, 0]; }
    var hx = wx * dt * 0.5, hy = wy * dt * 0.5, hz = wz * dt * 0.5;
    var qw = q[0], qx = q[1], qy = q[2], qz = q[3];
    var nw = -hx * qx - hy * qy - hz * qz;
    var nx = qw * hx + hy * qz - hz * qy;
    var ny = qw * hy + hz * qx - hx * qz;
    var nz = qw * hz + hx * qy - hy * qx;
    qw += nw; qx += nx; qy += ny; qz += nz;
    var m = Math.sqrt(qw * qw + qx * qx + qy * qy + qz * qz) || 1;
    q[0] = qw / m; q[1] = qx / m; q[2] = qy / m; q[3] = qz / m;
  }
  function spinVisualStep(bs, dt) {
    if (dt <= 0) return;
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      var sp2 = b.vx * b.vx + b.vy * b.vy;
      var wx = 0, wy = 0, wz = 0;
      if (sp2 > 4) {
        var sp = Math.sqrt(sp2);
        var roll = sp * 0.02;                 // 굴러가는 회전(화면에서 보기 좋게 속도 비례)
        if (b.spinY) roll += b.spinY * 16;    // 밀어치기=더 앞으로 굴러감 · 끌어치기=역회전
        wx = (b.vy / sp) * roll;              // (x 오른쪽 · y 화면 아래 · z 공 위쪽) 기준 굴림축
        wy = (b.vx / sp) * roll;
      }
      if (b.spinX) wz = b.spinX * 10.5;       // 왼쪽 당점(−) = 화면 위에서 시계 방향(왼쪽→오른쪽), 오른쪽 당점(+) = 반시계 (또렷하게 보이는 속도)
      if (wx || wy || wz) rotateBallQuat(b, wx, wy, wz, dt);
    }
  }

  Arcade.register({
    id: 'billiards3',
    title: '3구 당구',
    emoji: '🎱',
    theme: 'billiards',
    tags: ['당구', '스포츠'],
    desc: '3쿠션 정통 규칙! 목표 10·20·30점 · 쓰리쿠션 성공 +1점(쿠션을 먼저 맞히고 성공하면 +2점!) · 미스는 감점 없이 0점(이닝 교대). 당점(회전)과 파워, AI 대전까지.',
    bestKey: BEST_KEY,
    formatBest: function (v) {
      if (v === null || v === undefined) return '-';
      return '하이런 ' + Arcade.fmtNumber(v);
    },
    controls: '마우스로 조준(또는 ◀▶ 정밀 조준·Q/E) · 큐대를 뒤로 당겼다 놓아 샷 · 방향키/WASD 당점 · 당점 패드 클릭/드래그',
    mount: function (root) {
      root.innerHTML =
        '<style>' +
          /* 2026-12-21: 모바일 정밀 조준 버튼 · 큰 당점 패드 */
          '.b3-aimbtns{display:flex;gap:8px;align-items:center;justify-content:center}' +
          '.b3-aimbtn{flex:1 1 0;min-height:46px;border-radius:12px;font-size:14px;font-weight:900}' +
          '.b3-aimlbl{flex:0 0 auto;font-size:10.5px;font-weight:900;color:#c8d4ff;font-family:var(--mono);letter-spacing:.01em;text-align:center;line-height:1.3}' +
          '@media (max-width:420px){.b3-spin{width:104px !important;height:104px !important}.b3-power{height:36px}.b3-spininfo{font-size:13px}.b3-aimbtn{min-height:48px;font-size:14.5px}}' +
        '</style>' +
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🎱 3구 당구</h1>' +
              '<p class="sub">3쿠션 정통 규칙 · 목표 10·20·30점 · 쓰리쿠션 성공 +1점(쿠션 출발 +2점) · 미스 0점(이닝 교대)!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">내 점수</span><span class="val" id="b3-score">0</span></div>' +
              '<div class="pill"><span class="lbl">AI 점수</span><span class="val" id="b3-aiscore">-</span></div>' +
              '<div class="pill"><span class="lbl">이닝</span><span class="val" id="b3-inn">1</span></div>' +
              '<div class="pill"><span class="lbl">하이런</span><span class="val" id="b3-high">0</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="b3-root">' +
            '<div class="b3-stage-wrap">' +
              '<canvas class="b3-canvas" id="b3-canvas" width="' + W + '" height="' + H + '" role="img" aria-label="3구 당구 게임 화면"></canvas>' +
              '<div class="ac-banner" id="b3-banner" aria-live="polite"></div>' +
              '<div class="result-overlay" id="b3-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="b3-ovtitle"></h3>' +
                '<p id="b3-ovsub"></p>' +
                '<div class="new-record" id="b3-newrec" hidden></div>' +
                '<div class="ov-actions"><button class="btn primary" type="button" id="b3-retry">다시 도전</button></div>' +
              '</div>' +
            '</div>' +
            '<div class="b3-controls">' +
              '<div class="b3-aimrow">' +
                '<div class="b3-spinwrap">' +
                  '<canvas class="b3-spin" id="b3-spin" width="92" height="92" aria-label="당점 조절"></canvas>' +
                  '<span class="b3-lbl">당점</span>' +
                '</div>' +
                '<div class="b3-powerwrap">' +
                  '<label class="b3-lbl" for="b3-power">파워 <span id="b3-powval">65%</span></label>' +
                  '<input class="b3-power" id="b3-power" type="range" min="10" max="100" step="5" value="65" />' +
                  '<span class="b3-spininfo" id="b3-spininfo">무회전 (중앙)</span>' +
                '</div>' +
              '</div>' +
              '<div class="b3-aimbtns" role="group" aria-label="조준 미세 조절">' +
                '<button class="btn b3-aimbtn" type="button" id="b3-aimleft" aria-label="조준 왼쪽으로 미세 조절">◀ 조준</button>' +
                '<span class="b3-aimlbl" title="꾹 누르면 연속으로 움직여요">미세<br />조정</span>' +
                '<button class="btn b3-aimbtn" type="button" id="b3-aimright" aria-label="조준 오른쪽으로 미세 조절">조준 ▶</button>' +
              '</div>' +
              '<div class="b3-modes b3-diffrow" id="b3-diff">' +
                '<span class="b3-lbl">AI 난이도</span>' +
                '<button class="btn b3-dif" type="button" data-diff="easy">초급</button>' +
                '<button class="btn b3-dif is-active" type="button" data-diff="mid">중급</button>' +
                '<button class="btn b3-dif" type="button" data-diff="hard">고급</button>' +
              '</div>' +
              '<div class="b3-modes b3-targetrow" id="b3-targets">' +
                '<span class="b3-lbl">목표 점수</span>' +
                '<button class="btn b3-tg is-active" type="button" data-tg="10">10점</button>' +
                '<button class="btn b3-tg" type="button" data-tg="20">20점</button>' +
                '<button class="btn b3-tg" type="button" data-tg="30">30점</button>' +
              '</div>' +
              '<p class="b3-rule" id="b3-rule">목표 10점 · 성공 +1점(쿠션 출발 +2점) · 실패/미스 0점(이닝 교대) · 마무리 샷은 쿠션 필수!</p>' +
              '<div class="b3-modes" id="b3-modes">' +
                '<button class="btn b3-opt is-active" type="button" data-mode="solo">혼자 도전</button>' +
                '<button class="btn b3-opt" type="button" data-mode="ai">AI 대전</button>' +
                '<button class="btn" type="button" id="b3-new">🔄 새 게임</button>' +
              '</div>' +
            '</div>' +
            '<p class="b3-hint">당점 가운데 클릭 = <b>무회전</b> · 살살 칠수록 쿠션에서 회전이 크게 꺾여요 · 쿠션 3회 이상 후 두 적구를 맞히면 <b>+1점</b>(첫 적구 전에 쿠션을 먼저 맞히면 <b>쿠션 출발 +2점</b>) · 못 맞히거나 쿠션 3회 미만이면 <b>0점</b>(이닝 교대)</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var canvas = $('b3-canvas');
      var ctx = canvas.getContext('2d');
      var spinCanvas = $('b3-spin');
      var sctx = spinCanvas.getContext('2d');
      var scoreEl = $('b3-score');
      var aiScoreEl = $('b3-aiscore');
      var innEl = $('b3-inn');
      var highEl = $('b3-high');
      var bannerEl = $('b3-banner');
      var overlay = $('b3-overlay');
      var ovTitle = $('b3-ovtitle');
      var ovSub = $('b3-ovsub');
      var newRecEl = $('b3-newrec');
      var retryBtn = $('b3-retry');
      var powerEl = $('b3-power');
      var powValEl = $('b3-powval');
      var spinInfoEl = $('b3-spininfo');
      var modesEl = $('b3-modes');
      var newBtn = $('b3-new');
      var diffEl = $('b3-diff');
      var targetsEl = $('b3-targets');
      var ruleEl = $('b3-rule');
      var aimLeftBtn = $('b3-aimleft');
      var aimRightBtn = $('b3-aimright');

      var balls = [];
      var mode = 'solo';
      var targetScore = DEFAULT_TARGET;   // 목표 점수 (선택)
      var aiDiff = 'mid';                 // AI 난이도: easy | mid | hard
      var phase = 'aim'; // aim | rolling | ai | over
      var turn = 'player';
      var scoreP = 0, scoreA = 0, innings = 1, run = 0, highRun = 0;
      var bestBefore = 0, best = 0;
      var aimAngle = 0;
      var power = 65;
      var spin = { x: 0, y: 0 };
      var shot = null;
      var drag = null;   // 2026-12-19: 마우스/터치로 큐대를 뒤로 당겼다 놓아 치는 드래그 샷
      var strike = null; // 2026-12-19: Carom Billiard 스타일 큐대 전진→임팩트 모션
      var over = false;
      var acc = 0;
      var lastTs = 0;
      var raf = 0;
      var bannerTimer = 0;
      var aiTimer = 0;
      var destroyed = false;
      var ac = new AbortController();

      var storedBest = Arcade.storage.get(BEST_KEY, null);
      best = (storedBest === null || storedBest === undefined) ? 0 : Number(storedBest) || 0;

      function resetBalls() {
        balls = [
          { id: 'cue', x: 150, y: 230, vx: 0, vy: 0, spinX: 0, spinY: 0, q: [1, 0, 0, 0] },
          { id: 'yellow', x: 470, y: 165, vx: 0, vy: 0, spinX: 0, spinY: 0, q: quatFromZ(1.1) },
          { id: 'red', x: 470, y: 255, vx: 0, vy: 0, spinX: 0, spinY: 0, q: quatFromZ(2.3) }
        ];
      }

      function cloneBalls() {
        return balls.map(function (b) {
          return { id: b.id, x: b.x, y: b.y, vx: 0, vy: 0, spinX: 0, spinY: 0 };
        });
      }

      function simulateShot(angle, pw) {
        var bs = cloneBalls();
        var speed = shotSpeed(pw);
        bs[0].vx = Math.cos(angle) * speed;
        bs[0].vy = Math.sin(angle) * speed;
        var ev = { cushions: 0, hitY: false, hitR: false, secondCushions: -1, firstHitCushions: -1, scored: false, silent: true };
        var t = 0;
        while (t < 15) {
          physicsStep(bs, DT, ev);
          t += DT;
          if (ev.scored) return ev;
          if (!moving(bs)) break;
        }
        return ev;
      }

      function chooseAIShot() {
        var cfg = aiDiff === 'easy' ? { step: 14, powers: [45, 65, 85], noise: 0.055, sloppy: 0.32 }
                : aiDiff === 'hard' ? { step: 4, powers: [55, 70, 85, 100], noise: 0.002, sloppy: 0 }
                : { step: 6, powers: [50, 75, 100], noise: 0.024, sloppy: 0.05 };
        if (Math.random() < cfg.sloppy) {
          // 초급: 가끔 엉뚱한 샷을 친다
          return { angle: Math.random() * Math.PI * 2, power: 45 + Math.random() * 45 };
        }
        function quality(ev) {
          if (ev.scored) return 100 + (ev.firstHitCushions >= 1 ? 20 : 0) + Math.min(ev.cushions, 6) * 2;
          return (ev.hitY ? 3 : 0) + (ev.hitR ? 3 : 0) + Math.min(ev.cushions, 5) * 0.6;
        }
        var pool = [], best = null;
        for (var deg = 0; deg < 360; deg += cfg.step) {
          var ang = deg * Math.PI / 180;
          for (var pi = 0; pi < cfg.powers.length; pi++) {
            var pw = cfg.powers[pi];
            var ev = simulateShot(ang, pw);
            var q = quality(ev);
            var cand = { angle: ang, power: pw, q: q, good: !!ev.scored };
            if (cand.good) pool.push(cand);
            if (!best || q > best.q) best = cand;
          }
        }
        var pick = null;
        if (pool.length) {
          pool.sort(function (a, b) { return b.q - a.q; });
          pick = aiDiff === 'hard' ? pool[0]
               : aiDiff === 'easy' ? pool[Math.floor(Math.random() * pool.length)]
               : pool[Math.floor(Math.random() * Math.max(1, Math.min(3, pool.length)))];
          if (aiDiff === 'hard' && pool.length > 1) {
            // 고급: 조준이 조금 흔들려도 성공하는 안전한 샷(품질 상위 25%)을 고른다
            var topN = Math.max(1, Math.floor(pool.length * 0.25));
            pick = pool[Math.floor(Math.random() * topN)];
          }
        } else if (best) {
          pick = best;
        }
        if (!pick) return { angle: Math.random() * Math.PI * 2, power: 60 };
        return { angle: pick.angle + (Math.random() - 0.5) * cfg.noise,
                 power: clamp(pick.power + Math.round((Math.random() - 0.5) * (aiDiff === 'easy' ? 16 : 6)), 25, 100) };
      }

      /* ── 그리기 ─────────────────────────────── */
      function drawTable() {
        var c = ctx;
        c.clearRect(0, 0, W, H);
        var fg = c.createLinearGradient(0, 0, 0, H);
        fg.addColorStop(0, '#e0a453'); fg.addColorStop(1, '#a86a2b');
        c.fillStyle = fg;
        c.beginPath();
        if (c.roundRect) c.roundRect(0, 0, W, H, 18); else c.rect(0, 0, W, H);
        c.fill();
        c.lineWidth = 3; c.strokeStyle = '#6b3d12';
        c.stroke();

        // 쿠션 프레임
        c.fillStyle = '#0f5a37';
        c.beginPath();
        c.roundRect(L - 14, T - 14, (R - L) + 28, (B - T) + 28, 10);
        c.fill();
        // 천(플레이 필드)
        var cg = c.createRadialGradient((L + R) / 2, (T + B) / 2, 30, (L + R) / 2, (T + B) / 2, 360);
        cg.addColorStop(0, '#37b476'); cg.addColorStop(1, '#1c814f');
        c.fillStyle = cg;
        c.fillRect(L, T, R - L, B - T);
        // 쿠션 안쪽 라인
        c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 2;
        c.strokeRect(L, T, R - L, B - T);
        c.strokeStyle = 'rgba(6,40,24,.55)'; c.lineWidth = 1;
        c.strokeRect(L - 8, T - 8, (R - L) + 16, (B - T) + 16);

        // 다이아몬드 마커
        c.fillStyle = 'rgba(255,248,220,.92)';
        var i, dx;
        for (i = 1; i <= 6; i++) {
          dx = L + i * (R - L) / 7;
          c.beginPath(); c.arc(dx, T - 17, 2.6, 0, Math.PI * 2); c.fill();
          c.beginPath(); c.arc(dx, B + 17, 2.6, 0, Math.PI * 2); c.fill();
        }
        for (i = 1; i <= 3; i++) {
          var dy = T + i * (B - T) / 4;
          c.beginPath(); c.arc(L - 17, dy, 2.6, 0, Math.PI * 2); c.fill();
          c.beginPath(); c.arc(R + 17, dy, 2.6, 0, Math.PI * 2); c.fill();
        }
        // 풋 스폿
        c.beginPath(); c.arc((L + R) / 2, (T + B) / 2 + 70, 2.6, 0, Math.PI * 2);
        c.fillStyle = 'rgba(255,255,255,.5)'; c.fill();
      }

      /* 수구 위 당점 표시 — 당점 패드와 '같은 방향'으로 보이도록 조준(진행) 방향 기준으로 그린다.
         · spin.y>0(상단·밀어치기) → 공의 앞쪽, spin.y<0(하단·끌어치기) → 뒤쪽
         · spin.x>0(오른쪽 당점) → 진행 방향 기준 오른쪽, spin.x<0(왼쪽 당점) → 왼쪽 */
      function drawSpinDotOnBall(c, b, ang) {
        var th = (typeof ang === 'number' && isFinite(ang)) ? ang : 0;
        var fx = Math.cos(th), fy = Math.sin(th);      // 진행 방향
        var rx = -Math.sin(th), ry = Math.cos(th);     // 진행 방향 기준 오른쪽
        var R = RAD * 0.6;
        var dx = fx * (spin.y * R) + rx * (spin.x * R);
        var dy = fy * (spin.y * R) + ry * (spin.x * R);
        var px = b.x + dx, py = b.y + dy;
        c.save();
        // 진행(앞) 방향 표시 — 상단 당점이 '앞쪽'임을 한눈에 알 수 있게
        c.strokeStyle = 'rgba(70,90,140,.45)'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x + fx * RAD * 0.92, b.y + fy * RAD * 0.92); c.stroke();
        // 중심 → 당점 방향 안내선
        c.strokeStyle = 'rgba(232,54,93,.35)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(px, py); c.stroke();
        c.beginPath(); c.arc(px, py, 2.7, 0, Math.PI * 2);
        c.fillStyle = 'rgba(232,54,93,.95)'; c.fill();
        c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,.95)'; c.stroke();
        c.restore();
      }

      function drawBall(b, aimCue) {
        var c = ctx;
        c.beginPath(); c.ellipse(b.x + 2, b.y + 4, RAD, RAD * 0.9, 0, 0, Math.PI * 2);
        c.fillStyle = 'rgba(0,30,15,.35)'; c.fill();
        // 2026-12-21: 공 둘레 밝은 링 — 초록 천 위에서 세 공 모두 또렷하게
        c.beginPath(); c.arc(b.x, b.y, RAD + 2.4, 0, Math.PI * 2);
        c.fillStyle = 'rgba(255,255,255,.42)'; c.fill();
        var g = c.createRadialGradient(b.x - 4, b.y - 5, 1.5, b.x, b.y, RAD + 1);
        if (b.id === 'cue') { g.addColorStop(0, '#ffffff'); g.addColorStop(0.65, '#f2f5fb'); g.addColorStop(1, '#b9c2d4'); }
        else if (b.id === 'yellow') { g.addColorStop(0, '#fff3a8'); g.addColorStop(0.55, '#ffd23d'); g.addColorStop(1, '#c78a00'); }
        else { g.addColorStop(0, '#ff9aa8'); g.addColorStop(0.55, '#e8365d'); g.addColorStop(1, '#9c0d29'); }
        c.beginPath(); c.arc(b.x, b.y, RAD, 0, Math.PI * 2);
        c.fillStyle = g; c.fill();
        c.lineWidth = 1.2;
        c.strokeStyle = b.id === 'cue' ? '#8994ab' : (b.id === 'yellow' ? '#b47a00' : '#7d0b20');
        c.stroke();
        drawBallDots(c, b);
        if (aimCue) drawSpinDotOnBall(c, b, aimAngle);
      }

      /* 공 표면의 점 3개 — 공이 굴러가고 좌우 회전이 걸리면 점이 빙글빙글 돌아간다 */
      function drawBallDots(c, b) {
        var q = b.q || [1, 0, 0, 0];
        var qw = q[0], qx = q[1], qy = q[2], qz = q[3];
        var col = b.id === 'cue' ? '28,86,196' : (b.id === 'yellow' ? '96,54,6' : '255,246,250');
        c.save();
        c.beginPath(); c.arc(b.x, b.y, RAD - 0.6, 0, Math.PI * 2); c.clip();
        for (var k = 0; k < BALL_DOTS.length; k++) {
          var p = BALL_DOTS[k];
          var tx = 2 * (qy * p[2] - qz * p[1]);
          var ty = 2 * (qz * p[0] - qx * p[2]);
          var tz = 2 * (qx * p[1] - qy * p[0]);
          var rx = p[0] + qw * tx + (qy * tz - qz * ty);
          var ry = p[1] + qw * ty + (qz * tx - qx * tz);
          var rz = p[2] + qw * tz + (qx * ty - qy * tx);
          if (rz <= 0.03) continue;            // 공 뒤(아래) 반구는 가려져 안 보인다
          var px = b.x + rx * RAD * 0.80;
          var py = b.y - ry * RAD * 0.80;
          var rr = 2.5 + 1.75 * rz;
          c.beginPath(); c.arc(px, py, rr, 0, Math.PI * 2);
          c.fillStyle = 'rgba(' + col + ',' + (0.55 + 0.4 * rz).toFixed(2) + ')';
          c.fill();
        }
        c.restore();
      }

      function predict(angle) {
        var pts = [{ x: balls[0].x, y: balls[0].y }];
        var x = balls[0].x, y = balls[0].y;
        var dx = Math.cos(angle), dy = Math.sin(angle);
        var hit = null;
        for (var b = 0; b < 3; b++) {
          var bestT = Infinity, hitIdx = -1;
          for (var i = 1; i < 3; i++) {
            var ox = balls[i].x - x, oy = balls[i].y - y;
            var proj = ox * dx + oy * dy;
            if (proj <= 0) continue;
            var rr = RAD * 2;
            var d2 = ox * ox + oy * oy - proj * proj;
            if (d2 > rr * rr) continue;
            var t = proj - Math.sqrt(rr * rr - d2);
            if (t > 0.01 && t < bestT) { bestT = t; hitIdx = i; }
          }
          var tw = Infinity, nx = 0, ny = 0;
          if (dx > 0.0001) { var t1 = (R - RAD - x) / dx; if (t1 < tw) { tw = t1; nx = 1; ny = 0; } }
          if (dx < -0.0001) { var t2 = (L + RAD - x) / dx; if (t2 < tw) { tw = t2; nx = -1; ny = 0; } }
          if (dy > 0.0001) { var t3 = (B - RAD - y) / dy; if (t3 < tw) { tw = t3; nx = 0; ny = 1; } }
          if (dy < -0.0001) { var t4 = (T + RAD - y) / dy; if (t4 < tw) { tw = t4; nx = 0; ny = -1; } }
          if (bestT < tw) {
            var hx = x + dx * bestT, hy = y + dy * bestT;
            pts.push({ x: hx, y: hy });
            hit = { idx: hitIdx, x: hx, y: hy };
            break;
          }
          var wx = x + dx * tw, wy = y + dy * tw;
          pts.push({ x: wx, y: wy });
          x = wx; y = wy;
          if (nx !== 0) dx = -dx; else dy = -dy;
          if (b === 1) break;
        }
        return { pts: pts, hit: hit };
      }

      function drawAim() {
        if (over) return;
        var playing = (phase === 'aim' && turn === 'player');
        var striking = (phase === 'striking' && !!strike);
        if (!playing && !striking) return;
        var c = ctx, cue = balls[0];
        if (playing) {
          var pr = predict(aimAngle);
          c.save();
          // 2026-12-21: 초록 천 위에서도 선명하게 — 어두운 밑선 + 밝은 점선
          var traceLine = function () {
            c.beginPath();
            c.moveTo(pr.pts[0].x, pr.pts[0].y);
            for (var i = 1; i < pr.pts.length; i++) c.lineTo(pr.pts[i].x, pr.pts[i].y);
          };
          c.lineJoin = 'round'; c.lineCap = 'round';
          c.setLineDash([11, 9]);
          c.lineWidth = 6.5; c.strokeStyle = 'rgba(4,28,18,.55)';
          traceLine(); c.stroke();
          c.lineWidth = 3.4; c.strokeStyle = 'rgba(255,250,200,.98)';
          traceLine(); c.stroke();
          c.setLineDash([]);
          if (pr.hit) {
            c.beginPath(); c.arc(pr.hit.x, pr.hit.y, RAD + 1, 0, Math.PI * 2);
            c.lineWidth = 5.5; c.strokeStyle = 'rgba(4,28,18,.5)'; c.stroke();
            c.beginPath(); c.arc(pr.hit.x, pr.hit.y, RAD + 1, 0, Math.PI * 2);
            c.strokeStyle = 'rgba(255,250,200,.98)'; c.lineWidth = 2.8; c.stroke();
            // 맞을 적구에 금색 강조 링
            var hb = balls[pr.hit.idx];
            if (hb) {
              c.beginPath(); c.arc(hb.x, hb.y, RAD + 5, 0, Math.PI * 2);
              c.strokeStyle = 'rgba(255,214,90,.95)'; c.lineWidth = 2.6; c.stroke();
            }
          }
          c.restore();
        }
        // 큐 스틱 — 당긴 만큼 뒤로 빠지고, 놓으면 앞으로 톡 밀려 들어가 공을 친다 (Carom Billiard 스타일)
        c.save();
        var ang = striking ? strike.angle : aimAngle;
        var ux = Math.cos(ang), uy = Math.sin(ang);
        var back;
        if (striking) {
          var k = clamp(strike.t / strike.dur, 0, 1);
          var e2 = k * k * (3 - 2 * k);
          back = strike.back * (1 - e2);
          if (back < 2) back = 2;
        } else {
          back = 14 + power * 0.9;
        }
        var bx = cue.x - ux * back, by = cue.y - uy * back;
        var ex = cue.x - ux * (back + 145), ey = cue.y - uy * (back + 145);
        c.lineCap = 'round';
        c.lineWidth = 7.5; c.strokeStyle = '#7a4a1e';
        c.beginPath(); c.moveTo(bx, by); c.lineTo(ex, ey); c.stroke();
        c.lineWidth = 3.6; c.strokeStyle = '#e7c183';
        c.beginPath(); c.moveTo(bx, by); c.lineTo(ex, ey); c.stroke();
        c.lineWidth = 5; c.strokeStyle = '#f5f8ff';
        c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - ux * 9, by - uy * 9); c.stroke();
        c.lineWidth = 4; c.strokeStyle = '#3d7be0';
        c.beginPath(); c.moveTo(bx + ux * 1.5, by + uy * 1.5); c.lineTo(bx - ux * 2, by - uy * 2); c.stroke();

        // 파워 게이지 (드래그한 거리 · 슬라이더와 동기화)
        if (!striking) {
          var gw = 320, gh = 20, gx = (W - gw) / 2, gy = H - 58;
          c.fillStyle = 'rgba(10,16,40,.86)';
          c.beginPath();
          if (c.roundRect) c.roundRect(gx - 14, gy - 9, gw + 28, gh + 40, 14); else c.rect(gx - 14, gy - 9, gw + 28, gh + 40);
          c.fill();
          c.strokeStyle = 'rgba(255,226,122,.95)'; c.lineWidth = 2.2; c.stroke();
          c.fillStyle = 'rgba(255,255,255,.18)';
          c.beginPath();
          if (c.roundRect) c.roundRect(gx, gy, gw, gh, 10); else c.rect(gx, gy, gw, gh);
          c.fill();
          var pg = c.createLinearGradient(gx, 0, gx + gw, 0);
          pg.addColorStop(0, '#4be08a'); pg.addColorStop(0.55, '#ffe27a'); pg.addColorStop(1, '#ff4d6d');
          c.fillStyle = pg;
          c.beginPath();
          if (c.roundRect) c.roundRect(gx, gy, Math.max(8, gw * power / 100), gh, 10); else c.rect(gx, gy, gw * power / 100, gh);
          c.fill();
          c.fillStyle = '#ffffff';
          c.font = '900 19px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText((drag && drag.pulling ? '놓으면 샷!  파워 ' : '파워 ') + power + '%', W / 2, gy + gh + 15);
        }
        c.restore();
      }

      function draw() {
        drawTable();
        drawAim();
        var aimCue = ((phase === 'aim' || phase === 'striking') && turn === 'player' && !over) ? balls[0] : null;
        for (var i = 0; i < balls.length; i++) drawBall(balls[i], balls[i] === aimCue);
      }

      function drawSpin() {
        sctx.clearRect(0, 0, 92, 92);
        var g = sctx.createRadialGradient(38, 36, 6, 46, 46, 42);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#eef2fa'); g.addColorStop(1, '#b6c0d4');
        sctx.beginPath(); sctx.arc(46, 46, 40, 0, Math.PI * 2);
        sctx.fillStyle = g; sctx.fill();
        sctx.lineWidth = 2.5; sctx.strokeStyle = '#1c2258'; sctx.stroke();
        sctx.beginPath(); sctx.moveTo(46, 12); sctx.lineTo(46, 80); sctx.moveTo(12, 46); sctx.lineTo(80, 46);
        sctx.strokeStyle = 'rgba(28,34,88,.22)'; sctx.lineWidth = 1.2; sctx.stroke();
        var dx = 46 + spin.x * 30, dy = 46 - spin.y * 30;
        // 당점 강도(중심에서 떨어진 정도)를 점 크기로도 보여 준다
        var mag = Math.min(1, Math.sqrt(spin.x * spin.x + spin.y * spin.y));
        sctx.beginPath(); sctx.arc(dx, dy, 5.4 + mag * 3.6, 0, Math.PI * 2);
        sctx.fillStyle = '#e8365d'; sctx.fill();
        sctx.lineWidth = 2; sctx.strokeStyle = '#fff'; sctx.stroke();
        // 당점 위치 안내 (위=밀기 · 아래=끌기 · 좌/우=회전) — 공 위에 그려 항상 보이게
        sctx.save();
        sctx.font = '900 11px system-ui, "Apple SD Gothic Neo", sans-serif';
        sctx.textAlign = 'center'; sctx.textBaseline = 'middle';
        sctx.fillStyle = 'rgba(30,70,205,.95)'; sctx.fillText('밀기', 46, 16);
        sctx.fillStyle = 'rgba(70,55,140,.92)'; sctx.fillText('끌기', 46, 76);
        sctx.fillStyle = 'rgba(120,80,10,.92)';
        sctx.fillText('좌', 16, 46);
        sctx.fillText('우', 76, 46);
        sctx.restore();
      }

      function updateSpinLabel() {
        var parts = [], tips = [];
        var my = Math.abs(spin.y), mx = Math.abs(spin.x);
        if (spin.y > 0.22) { parts.push('밀어치기(상단)'); tips.push('적구를 맞힌 뒤 앞으로 밀려 나갑니다'); }
        else if (spin.y < -0.22) { parts.push('끌어치기(하단)'); tips.push('적구를 맞힌 뒤 수구가 뒤로 끌려옵니다'); }
        if (spin.x < -0.22) { parts.push('좌회전(시계)'); tips.push('쿠션에서 진행 방향 왼쪽으로 꺾이고 오른쪽 쿠션에서 반사각이 더 길게 뻗습니다 (살살 칠수록 크게)'); }
        else if (spin.x > 0.22) { parts.push('우회전(반시계)'); tips.push('쿠션에서 진행 방향 오른쪽으로 꺾이고 왼쪽 쿠션에서 반사각이 더 길게 뻗습니다 (살살 칠수록 크게)'); }
        if (!parts.length) { spinInfoEl.textContent = '무회전 (중앙)'; spinInfoEl.title = ''; return; }
        spinInfoEl.textContent = parts.join(' · ') + ' · 강도 ' + Math.round(Math.max(my, mx) * 100) + '%';
        spinInfoEl.title = tips.join(' · ');
      }

      function updateRuleLine() {
        if (!ruleEl) return;
        var finishZone = Math.max(scoreP, mode === 'ai' ? scoreA : 0) >= targetScore - BANK_BONUS;
        ruleEl.innerHTML = '목표 <b>' + targetScore + '점</b> · 성공 <b>+1점</b>(쿠션 출발 <b>+2점</b>) · 실패/미스 <b>0점</b>(이닝 교대) · ' +
          (finishZone
            ? '<b class="b3-finish">🏁 마무리 구간! 마지막 득점은 반드시 쿠션을 동반해야 승리!</b>'
            : '마무리 샷은 쿠션 필수');
      }

      function updateHud() {
        updateRuleLine();
        scoreEl.textContent = scoreP + '/' + targetScore;
        aiScoreEl.textContent = mode === 'ai' ? String(scoreA) : '-';
        innEl.textContent = String(innings);
        highEl.textContent = String(highRun);
      }

      function showBanner(text, cls, ms) {
        bannerEl.textContent = text;
        bannerEl.className = 'ac-banner show' + (cls ? ' ' + cls : '');
        clearTimeout(bannerTimer);
        bannerTimer = setTimeout(function () { bannerEl.className = 'ac-banner'; }, ms || 900);
      }

      /* ── 게임 흐름 ─────────────────────────────── */
      function startRoll(angle, pw, sx, sy) {
        shot = { cushions: 0, hitY: false, hitR: false, secondCushions: -1, firstHitCushions: -1, scored: false };
        var cue = balls[0];
        cue.x = clamp(cue.x, L + RAD, R - RAD);
        cue.y = clamp(cue.y, T + RAD, B - RAD);
        var speed = shotSpeed(pw);
        cue.vx = Math.cos(angle) * speed;
        cue.vy = Math.sin(angle) * speed;
        cue.spinX = sx; cue.spinY = sy;
        drag = null;
        SND.play('shot');   // 큐 샷
        phase = 'rolling';
        acc = 0;
        updateHud();
      }

      function shootPlayer() {
        if (phase !== 'aim' || over || turn !== 'player') return;
        beginStrike(aimAngle, power, spin.x, spin.y);
      }

      /* Carom Billiard 스타일: 큐대를 뒤로 당겼다 놓으면 큐대가 앞으로 톡 밀려 들어가 공을 친다 */
      function beginStrike(angle, pw, sx, sy) {
        strike = { t: 0, dur: 0.085, angle: angle, power: pw, sx: sx, sy: sy, back: 14 + pw * 0.9 };
        drag = null;
        phase = 'striking';
      }

      function endGame() {
        var won0 = mode === 'solo' ? true : scoreP > scoreA;
        SND.play(won0 ? 'win' : 'lose');
        over = true;
        phase = 'over';
        var won = mode === 'solo' ? true : scoreP > scoreA;
        var sub = '이닝 ' + innings + ' · 하이런 ' + highRun;
        if (mode === 'ai') sub += ' · AI ' + scoreA + '점';
        ovTitle.textContent = mode === 'solo' ? '🎉 목표 달성! ' + targetScore + '점 (쿠션 마무리)' : (won ? '🎉 승리! ' + scoreP + ' : ' + scoreA : '😢 패배 ' + scoreP + ' : ' + scoreA);
        ovSub.textContent = sub;
        newRecEl.hidden = highRun <= bestBefore;
        newRecEl.textContent = '🏆 새 하이런 ' + highRun + '!';
        overlay.classList.add('show');
      }

      function finishRoll() {
        for (var i = 0; i < balls.length; i++) { balls[i].vx = 0; balls[i].vy = 0; balls[i].spinX = 0; balls[i].spinY = 0; }
        var scored = shot && shot.scored;
        // 2026-12-19: 첫 적구 전에 쿠션을 먼저 맞혔으면 '쿠션 출발' 성공 = +2점, 일반 쓰리쿠션 성공 = +1점
        var isBank = scored && shot.firstHitCushions >= 1;
        var points = scored ? (isBank ? BANK_BONUS : SCORE_STEP) : 0;
        var scoreNow = turn === 'player' ? scoreP : scoreA;
        // 마무리(목표 도달) 샷은 쿠션을 동반해야 인정된다
        var isFinishShot = points > 0 && (scoreNow + points >= targetScore);
        var finishOk = !isFinishShot || ((shot && shot.cushions) || 0) >= 1;
        if (isFinishShot && !finishOk) {
          // 2026-12-22: 3구는 미스 감점 없음(MISS_PENALTY=0) — 마무리 실패도 0점, 이닝만 교대
          SND.play('wrong');
          if (turn === 'player') { scoreP = Math.max(0, scoreP - MISS_PENALTY); run = 0; }
          else scoreA = Math.max(0, scoreA - MISS_PENALTY);
          showBanner((turn === 'ai' ? 'AI ' : '') + '🏁 마무리 실패! 쿠션 없이 끝낼 수 없어요 · 0점 (이닝 교대)', 'boss', 1400);
          if (mode === 'solo') { innings++; phase = 'aim'; updateHud(); }
          else if (turn === 'player') { turn = 'ai'; updateHud(); scheduleAI(850); }
          else { turn = 'player'; innings++; phase = 'aim'; updateHud(); }
          draw();
          return;
        }
        if (scored) {
          if (turn === 'player') {
            scoreP = Math.min(targetScore, scoreP + points);
            run += points;
            if (run > highRun) {
              highRun = run;
              if (highRun > best) { best = highRun; Arcade.storage.set(BEST_KEY, best); }
            }
          } else {
            scoreA = Math.min(targetScore, scoreA + points);
          }
          SND.play('score');   // 득점!
          showBanner((turn === 'ai' ? 'AI ' : '') + '+' + points + '점!' + (isBank ? ' 🎱 쿠션 출발 2점!' : '') +
            (turn === 'player' && run >= 2 ? ' ' + run + '점 연속' : '') +
            (isFinishShot ? ' 🏁 쿠션 마무리!' : ''), 'clear', 1150);
          updateHud();
          if (scoreP >= targetScore || scoreA >= targetScore) { endGame(); return; }
          if (turn === 'ai') scheduleAI(700);
          else { phase = 'aim'; }
        } else {
          var reason = (!shot || !shot.hitY || !shot.hitR)
            ? '적구 미스'
            : ('쿠션 부족 ' + (shot.secondCushions >= 0 ? shot.secondCushions : 0) + '/3');
          // 2026-12-22: 3구는 미스 감점 없음(MISS_PENALTY=0) — 적구 1개만·쿠션 부족·못 맞힘 모두 0점, 이닝만 교대
          if (turn === 'player') { scoreP = Math.max(0, scoreP - MISS_PENALTY); run = 0; }
          else scoreA = Math.max(0, scoreA - MISS_PENALTY);
          SND.play('wrong');
          showBanner((turn === 'ai' ? 'AI ' : '') + reason + ' · 0점 (이닝 교대)', 'boss', 1000);
          if (mode === 'solo') {
            innings++;
            phase = 'aim';
            updateHud();
          } else {
            if (turn === 'player') {
              turn = 'ai';
              updateHud();
              scheduleAI(850);
            } else {
              turn = 'player';
              innings++;
              phase = 'aim';
              updateHud();
            }
          }
        }
        draw();
      }

      function scheduleAI(delay) {
        phase = 'ai';
        draw();
        clearTimeout(aiTimer);
        aiTimer = setTimeout(function () {
          if (destroyed || over) return;
          var choice = chooseAIShot();
          aimAngle = choice.angle;
          power = choice.power;
          powerEl.value = String(power);
          powValEl.textContent = power + '%';
          draw();
          beginStrike(choice.angle, choice.power, 0, 0);
        }, delay || 700);
      }

      function newGame() {
        clearTimeout(aiTimer);
        resetBalls();
        scoreP = 0; scoreA = 0; innings = 1; run = 0; highRun = 0;
        bestBefore = best;
        turn = 'player'; phase = 'aim'; over = false; shot = null;
        strike = null; drag = null;
        aimAngle = 0;
        power = 65; powerEl.value = '65'; powValEl.textContent = '65%';
        spin.x = 0; spin.y = 0;
        overlay.classList.remove('show');
        updateSpinLabel(); drawSpin(); updateHud(); draw();
      }

      /* ── 입력 ─────────────────────────────── */
      function canvasPoint(e) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return {
          x: (e.clientX - rect.left) * (W / rect.width),
          y: (e.clientY - rect.top) * (H / rect.height)
        };
      }

      function aimFromEvent(e) {
        if (phase !== 'aim' || over || turn !== 'player') return;
        var p = canvasPoint(e);
        if (!p) return;
        var cue = balls[0];
        var dx = p.x - cue.x, dy = p.y - cue.y;
        if (dx * dx + dy * dy < 80) return;
        aimAngle = Math.atan2(dy, dx);
      }

      function aimFromPoint(p, force) {
        var cue = balls[0];
        var dx = p.x - cue.x, dy = p.y - cue.y;
        if (!force && dx * dx + dy * dy < 80) return false;
        aimAngle = Math.atan2(dy, dx);
        return true;
      }
      function syncPowerUI() {
        powerEl.value = String(power);
        powValEl.textContent = power + '%';
      }

      /* 큐대(수구 뒤쪽 막대)를 잡았는지 — 큐대를 그대로 뒤로 당길 때는 조준이 뒤집히지 않는다 */
      function cueGrabZone(p) {
        var cue = balls[0];
        var dx = p.x - cue.x, dy = p.y - cue.y;
        var ux = Math.cos(aimAngle), uy = Math.sin(aimAngle);
        var along = dx * ux + dy * uy;
        if (along > -6 || along < -240) return false;
        return Math.abs(dy * ux - dx * uy) < 30;
      }

      canvas.addEventListener('pointerdown', function (e) {
        if (phase !== 'aim' || over || turn !== 'player') return;
        e.preventDefault();
        var p = canvasPoint(e); if (!p) return;
        var onCue = cueGrabZone(p);
        if (!onCue) aimFromPoint(p, false);   // 큐대를 잡았으면 지금 조준을 그대로 유지
        drag = { id: e.pointerId, sx: p.x, sy: p.y, pulling: false, pull: 0, fromCue: onCue };
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        draw();
      }, { signal: ac.signal });
      canvas.addEventListener('pointermove', function (e) {
        if (phase !== 'aim' || over || turn !== 'player') return;
        var p = canvasPoint(e); if (!p) return;
        if (drag && drag.id === e.pointerId) {
          e.preventDefault();
          // 조준 반대 방향(뒤쪽)으로 당긴 거리 → 큐대 후퇴 · 파워
          var ux = Math.cos(aimAngle), uy = Math.sin(aimAngle);
          var pull = -((p.x - drag.sx) * ux + (p.y - drag.sy) * uy);
          if (pull > 3 || drag.pulling) {
            drag.pulling = true;
            drag.pull = Math.max(0, pull);
            power = clamp(Math.round((8 + drag.pull * 0.5) / 5) * 5, 10, 100);
            syncPowerUI();
            draw();
          }
        } else if (e.pointerType === 'mouse' && e.buttons === 0) {
          // 마우스 호버 = 마우스가 가리키는 곳으로 조준 (큐대 위에서는 조준을 유지하고 큐대를 잡을 수 있게)
          if (cueGrabZone(p)) { canvas.style.cursor = 'grab'; }
          else { canvas.style.cursor = 'crosshair'; if (aimFromPoint(p, false)) draw(); }
        }
      }, { signal: ac.signal });
      canvas.addEventListener('pointerup', function (e) {
        e.preventDefault();
        if (!drag || drag.id !== e.pointerId) return;
        var d = drag;
        drag = null;
        if (d.pulling && d.pull > 10) shootPlayer();
        draw();
      }, { signal: ac.signal });
      canvas.addEventListener('pointercancel', function (e) {
        if (drag && drag.id === e.pointerId) { drag = null; draw(); }
      }, { signal: ac.signal });
      canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { signal: ac.signal });

      function spinFromEvent(e) {
        var rect = spinCanvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        // 캔버스 내부 좌표(92×92)로 정확히 변환 — 표시 크기가 달라져도 클릭 위치와 빨간 점이 일치한다
        var CW = spinCanvas.width || 92, CHh = spinCanvas.height || 92;
        var x = (e.clientX - rect.left) * (CW / rect.width);
        var y = (e.clientY - rect.top) * (CHh / rect.height);
        var radX = 30 * CW / 92, radY = 30 * CHh / 92;
        var sx = (x - CW / 2) / radX, sy = -(y - CHh / 2) / radY;
        var m = Math.sqrt(sx * sx + sy * sy);
        if (m < 0.22) { sx = 0; sy = 0; }      // 당점 가운데 클릭 = 무회전 초기화
        else if (m > 1) { sx /= m; sy /= m; }
        spin.x = clamp(sx, -1, 1); spin.y = clamp(sy, -1, 1);
        updateSpinLabel(); drawSpin(); draw();
      }
      spinCanvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        try { spinCanvas.setPointerCapture(e.pointerId); } catch (err) {}
        spinFromEvent(e);
      }, { signal: ac.signal });
      spinCanvas.addEventListener('pointermove', function (e) {
        if (e.buttons === 0 && e.pointerType === 'mouse') return;
        if (!(e.buttons && e.pointerType === 'mouse') && e.pointerId === undefined) return;
        e.preventDefault(); spinFromEvent(e);
      }, { signal: ac.signal });

      powerEl.addEventListener('input', function () {
        power = Number(powerEl.value) || 65;
        powValEl.textContent = power + '%';
        draw();
      }, { signal: ac.signal });

      newBtn.addEventListener('click', function () { newGame(); newBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { newGame(); retryBtn.blur(); }, { signal: ac.signal });

      /* 2026-12-21: 터치·마우스 정밀 조준 버튼 (짧게 = 0.25°, 꾹 누르면 연속 0.6°씩) */
      function nudgeAim(delta) {
        if (phase !== 'aim' || over || turn !== 'player') return;
        aimAngle += delta;
        draw();
      }
      function bindAimHold(btn, dir) {
        var startT = null, repT = null;
        function stop() { clearTimeout(startT); clearInterval(repT); startT = repT = null; }
        btn.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          stop();
          nudgeAim(dir * 0.25 * Math.PI / 180);
          startT = setTimeout(function () {
            repT = setInterval(function () { nudgeAim(dir * 0.6 * Math.PI / 180); }, 45);
          }, 300);
          try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        }, { signal: ac.signal });
        ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'].forEach(function (t) {
          btn.addEventListener(t, stop, { signal: ac.signal });
        });
        btn.addEventListener('click', function (e) {
          if (e.detail === 0) nudgeAim(dir * 0.5 * Math.PI / 180);   // 키보드 Enter/Space
          btn.blur();
        }, { signal: ac.signal });
      }
      bindAimHold(aimLeftBtn, -1);
      bindAimHold(aimRightBtn, 1);

      modesEl.addEventListener('click', function (e) {
        var b = e.target.closest('.b3-opt');
        if (!b) return;
        mode = b.getAttribute('data-mode');
        Array.prototype.forEach.call(modesEl.querySelectorAll('.b3-opt'), function (x) {
          var on = x === b;
          x.classList.toggle('is-active', on);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        newGame();
        if (b.blur) b.blur();
      }, { signal: ac.signal });

      diffEl.addEventListener('click', function (e) {
        var b = e.target.closest('.b3-dif');
        if (!b) return;
        aiDiff = b.getAttribute('data-diff');
        Array.prototype.forEach.call(diffEl.querySelectorAll('.b3-dif'), function (x) {
          var on = x === b;
          x.classList.toggle('is-active', on);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        newGame();
        if (b.blur) b.blur();
      }, { signal: ac.signal });

      targetsEl.addEventListener('click', function (e) {
        var b = e.target.closest('.b3-tg');
        if (!b) return;
        targetScore = Number(b.getAttribute('data-tg')) || DEFAULT_TARGET;
        Array.prototype.forEach.call(targetsEl.querySelectorAll('.b3-tg'), function (x) {
          var on = x === b;
          x.classList.toggle('is-active', on);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        newGame();
        if (b.blur) b.blur();
      }, { signal: ac.signal });

      window.addEventListener('keydown', function (e) {
        if (!document.body.contains(canvas)) return;
        var tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
        if (phase === 'aim' && turn === 'player' && !over) {
          var k = e.key;
          // 방향키 / WASD = 당점(스핀) 미세 조절 (Carom Billiard 스타일)
          if (e.shiftKey && (k === 'ArrowUp' || k === 'ArrowDown')) {
            power = clamp(power + (k === 'ArrowUp' ? 5 : -5), 10, 100);
            syncPowerUI(); draw(); e.preventDefault(); return;
          }
          var step = 0.08, moved = true;
          if (k === 'q' || k === 'Q') { aimAngle -= 0.5 * Math.PI / 180; draw(); e.preventDefault(); return; }
          if (k === 'e' || k === 'E') { aimAngle += 0.5 * Math.PI / 180; draw(); e.preventDefault(); return; }
          if (k === 'ArrowLeft' || k === 'a' || k === 'A') spin.x = clamp(spin.x - step, -1, 1);
          else if (k === 'ArrowRight' || k === 'd' || k === 'D') spin.x = clamp(spin.x + step, -1, 1);
          else if (k === 'ArrowUp' || k === 'w' || k === 'W') spin.y = clamp(spin.y + step, -1, 1);
          else if (k === 'ArrowDown' || k === 's' || k === 'S') spin.y = clamp(spin.y - step, -1, 1);
          else moved = false;
          if (moved) {
            var sm = Math.sqrt(spin.x * spin.x + spin.y * spin.y);
            if (sm > 1) { spin.x /= sm; spin.y /= sm; }
            updateSpinLabel(); drawSpin(); draw();
            e.preventDefault();
            return;
          }
          if (k === ' ' || k === 'Enter') { shootPlayer(); e.preventDefault(); }
        }
      }, { signal: ac.signal });

      function frame(ts) {
        if (destroyed) return;
        if (!lastTs) lastTs = ts;
        var dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        if (phase === 'striking' && strike) {
          // 큐대가 앞으로 들어가 공을 치는 짧은 임팩트 모션
          strike.t += dt;
          if (strike.t >= strike.dur) {
            var st = strike;
            strike = null;
            startRoll(st.angle, st.power, st.sx, st.sy);
          }
        } else if (phase === 'rolling') {
          acc += dt;
          var steps = 0;
          while (acc >= DT && steps < 40) {
            physicsStep(balls, DT, shot);
            acc -= DT; steps++;
          }
          spinVisualStep(balls, dt);
          if (!moving(balls) || !shot) {
            if (shot) finishRoll(); else phase = 'aim';
          }
        } else if (phase === 'aim' && turn === 'player' && !over && Math.abs(spin.x) > 0.02) {
          // 당점 패드에서 좌/우 회전을 고르는 동안 수구가 그 방향으로 천천히 돌며 미리 보여 준다
          rotateBallQuat(balls[0], 0, 0, spin.x * 3.5, dt);
        }
        draw();
        raf = window.requestAnimationFrame(frame);
      }

      newGame();
      raf = window.requestAnimationFrame(frame);

      return {
        destroy: function () {
          destroyed = true;
          clearTimeout(aiTimer);
          clearTimeout(bannerTimer);
          if (raf) window.cancelAnimationFrame(raf);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
