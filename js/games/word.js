/* 동구 아케이드 — 게임 3: 낱말 맞추기 (한국어 초성·뜻 퀴즈) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var BEST_KEY = 'best_word';
  var CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

  function choOf(ch) {
    var code = ch.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) {
      return CHO[Math.floor((code - 0xAC00) / 588)];
    }
    return ch;
  }

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  /* [낱말, 뜻 힌트, 갈래, (선택) 다른 정답] */
  var WORDS = [
    // 동물
    ['호랑이', '산속의 맹수, 이마에 왕 무늬가 있다는 동물의 왕', '동물'],
    ['기린', '목이 아주 길어 높은 나뭇잎을 먹는 아프리카 동물', '동물'],
    ['펭귄', '남극에 사는, 날지 못하고 헤엄을 잘 치는 새', '동물'],
    ['고래', '바다에서 가장 큰 포유류', '동물'],
    ['코끼리', '긴 코로 물을 뿜는 육지 최대 동물', '동물'],
    ['다람쥐', '도토리를 모으는 작은 설치류', '동물'],
    ['거북이', '등에 단단한 껍데기를 지고 느리게 걷는 동물', '동물'],
    ['두루미', '한 다리로 서서 자는 긴 목의 새, 천연기념물', '동물'],
    ['해파리', '우산 모양 몸으로 떠다니며 쏘는 바다 생물', '동물'],
    ['악어', '물가에 사는, 이빨이 날카로운 파충류', '동물'],
    ['타조', '날지 못하지만 가장 빠르게 달리는 새', '동물'],
    ['박쥐', '동굴에 살며 밤에 날아다니는 포유류', '동물'],
    ['사슴', '뿔이 있고 숲에서 뛰노는 동물', '동물'],
    ['고슴도치', '등에 가시가 빽빽하게 난 작은 동물', '동물'],
    ['물개', '앞발이 날개처럼 생겨 헤엄을 잘 치는 바다 포유류', '동물'],
    ['판다', '대나무를 좋아하는 흑백 무늬 곰', '동물'],
    ['독수리', '높이 날아오르며 먹이를 노리는 큰 맹금류', '동물'],
    ['개구리', '연못에서 폴짝 뛰고 개굴개굴 우는 동물', '동물'],
    ['소', '우유를 주고 논밭을 가는 가축', '동물', '황소'],
    // 음식
    ['김치', '배추를 양념에 버무려 발효시킨 한국 음식', '음식'],
    ['떡볶이', '고추장 양념에 떡을 볶은 분식', '음식'],
    ['비빔밥', '밥에 여러 나물과 고추장을 넣고 비벼 먹는 음식', '음식'],
    ['삼겹살', '돼지 뱃살 부위로 구워 먹는 고기', '음식'],
    ['냉면', '시원한 육수에 메밀국수를 말아 먹는 여름 음식', '음식'],
    ['김밥', '밥과 여러 재료를 김으로 말아 썬 음식', '음식'],
    ['된장찌개', '발효된 콩으로 만든 장을 넣어 끓인 찌개', '음식'],
    ['라면', '끓는 물에 넣어 3~4분 만에 먹는 면 요리', '음식'],
    ['빵', '밀가루 반죽을 구워 만든 음식', '음식'],
    ['수박', '여름철 크고 달콤한, 초록 껍질에 빨간 속살 과일', '음식'],
    ['딸기', '봄철 새빨갛고 표면에 씨앗이 박힌 과일', '음식'],
    ['감자', '땅속에서 캐는 둥근 채소, 밥 대신 먹기도 한다', '음식'],
    ['옥수수', '껍질을 벗기면 노란 알갱이가 빽빽한 여름 작물', '음식'],
    ['떡', '찹쌀이나 멥쌀 가루를 쪄서 만드는 전통 간식', '음식'],
    ['불고기', '양념한 고기를 구워 먹는 한국 대표 요리', '음식'],
    ['붕어빵', '겨울 길거리에서 팥을 넣어 구워 파는 물고기 모양 간식', '음식'],
    ['아이스크림', '차갑고 달콤한 얼음 디저트', '음식'],
    ['호떡', '설탕과 견과 소를 넣은 달콤한 겨울 길거리 간식', '음식'],
    ['두부', '콩을 갈아 굳힌 하얀 음식', '음식'],
    // 자연
    ['무지개', '비 갠 뒤 하늘에 뜨는 일곱 빛깔 줄', '자연'],
    ['태풍', '여름과 가을 사이 바다에서 생기는 강한 열대 저기압', '자연'],
    ['번개', '구름 사이에서 번쩍이는 전기 불꽃', '자연'],
    ['화산', '땅속 마그마가 뿜어 나오는 산', '자연'],
    ['사막', '비가 거의 오지 않고 모래가 펼쳐진 곳', '자연'],
    ['빙하', '오랜 세월 쌓여 천천히 흐르는 얼음덩어리', '자연'],
    ['폭포', '절벽에서 물이 세차게 떨어지는 곳', '자연'],
    ['구름', '하늘에 떠 있는 물방울과 얼음 알갱이 덩어리', '자연'],
    ['노을', '해 질 무렵 하늘이 붉게 물드는 현상', '자연'],
    ['별똥별', '밤하늘을 스쳐 떨어지는 별', '자연'],
    ['안개', '수증기가 공중에 퍼져 앞이 잘 보이지 않는 현상', '자연'],
    ['서리', '추운 새벽에 풀잎에 하얗게 내려앉은 얼음 결정', '자연'],
    ['우박', '갑자기 콩알만 한 얼음 덩어리가 떨어지는 현상', '자연'],
    ['단풍', '가을에 나뭇잎이 빨갛고 노랗게 물드는 것', '자연'],
    ['소나무', '사계절 내내 푸른 잎을 유지하는 바늘잎나무', '자연'],
    ['장마', '여름철 여러 날 계속해서 오는 비', '자연'],
    // 장소
    ['도서관', '책을 빌려 읽고 공부하는 곳', '장소'],
    ['박물관', '옛 유물과 예술품을 전시하는 곳', '장소'],
    ['병원', '아플 때 가서 진료받는 곳', '장소'],
    ['놀이공원', '회전목마와 롤러코스터가 있는 곳', '장소'],
    ['시장', '물건을 팔고 사는 상인들이 모인 곳', '장소'],
    ['지하철', '도시 지하를 달리는 대중교통', '장소'],
    ['공항', '비행기가 뜨고 내리는 시설', '장소'],
    ['등대', '밤바다에서 배를 이끄는 불빛을 비추는 탑', '장소'],
    ['우체국', '편지를 보내고 소포를 부치는 곳', '장소'],
    ['약국', '처방전을 받아 약을 사는 곳', '장소'],
    ['미용실', '머리를 자르고 염색하는 곳', '장소'],
    ['은행', '돈을 맡기고 찾을 수 있는 곳', '장소'],
    ['목욕탕', '탕에 들어가 때를 미는 곳', '장소'],
    ['영화관', '큰 화면으로 영화를 보는 곳', '장소'],
    ['화장실', '볼일을 보는 곳', '장소'],
    // 사물
    ['우산', '비 올 때 펴서 머리 위로 드는 물건', '사물'],
    ['시계', '시간을 알려 주는 바늘 달린 물건', '사물'],
    ['냉장고', '음식을 차갑게 보관하는 가전제품', '사물'],
    ['세탁기', '빨래를 물로 돌려 빨아 주는 기계', '사물'],
    ['자전거', '두 바퀴를 발로 밟아 타는 탈것', '사물'],
    ['망원경', '멀리 있는 것을 크게 보기 위한 기구', '사물'],
    ['청소기', '먼지를 빨아들이는 기계', '사물'],
    ['거울', '내 얼굴을 비춰 보는 물건', '사물'],
    ['가위', '종이를 두 손가락 구멍에 끼워 오리는 도구', '사물'],
    ['연필', '지우개로 지울 수 있는 필기도구', '사물'],
    ['컴퓨터', '전자 부품으로 계산과 작업을 하는 기계', '사물'],
    ['텔레비전', '영상과 소리를 내보내는 가전제품', '사물'],
    ['베개', '잠잘 때 머리 아래에 베는 물건', '사물'],
    ['선풍기', '더울 때 바람을 일으키는 날개 달린 가전제품', '사물'],
    ['지우개', '연필로 쓴 글씨를 지우는 물건', '사물'],
    ['비누', '거품을 내서 손을 씻는 물건', '사물'],
    ['수첩', '메모를 적는 작은 공책', '사물'],
    ['달력', '날짜와 요일이 적혀 있는 종이', '사물'],
    ['여권', '해외여행 때 신분을 증명하는 책자', '사물'],
    ['소화기', '불이 났을 때 끄는 빨간 통', '사물'],
    ['신문', '매일 아침 새로운 소식을 전하는 종이', '사물'],
    ['잡지', '사진과 글이 실린 정기 간행물', '사물'],
    ['도장', '종이에 이름 대신 찍는 물건', '사물'],
    ['테이프', '끈적한 면으로 물건을 붙이는 띠', '사물'],
    ['그네', '줄에 판자를 매달아 앞뒤로 흔드는 놀이 기구', '사물'],
    ['미끄럼틀', '올라갔다가 미끄러져 내려오는 놀이 기구', '사물'],
    ['회전목마', '동물 모형을 타고 빙글빙글 도는 놀이 기구', '사물'],
    ['관람차', '큰 바퀴에 객실을 매단 놀이 기구', '사물'],
    ['스케이트', '얼음판에서 신고 미끄러지는 신발', '사물'],
    ['스키', '눈 위를 미끄러져 내려가는 운동 도구', '사물'],
    // 직업
    ['소방관', '불을 끄고 사람을 구조하는 사람', '직업'],
    ['의사', '병을 진단하고 치료하는 사람', '직업'],
    ['요리사', '음식을 만드는 전문가', '직업'],
    ['우체부', '편지와 소포를 배달하는 사람', '직업', '집배원'],
    ['경찰관', '범죄를 막고 질서를 지키는 사람', '직업'],
    ['과학자', '실험과 연구로 새로운 사실을 밝히는 사람', '직업'],
    ['건축가', '건물을 설계하는 전문가', '직업'],
    ['화가', '그림을 그리는 예술가', '직업'],
    ['선생님', '학교에서 학생을 가르치는 사람', '직업'],
    // 스포츠·놀이
    ['태권도', '발차기와 주먹 지르기 중심의 한국 무술', '스포츠'],
    ['줄넘기', '줄을 돌리며 뛰어넘는 운동', '스포츠'],
    ['축구', '발로 공을 차서 골대에 넣는 운동', '스포츠'],
    ['야구', '방망이로 공을 치고 베이스를 도는 운동', '스포츠'],
    ['수영', '물속에서 팔다리를 움직여 나아가는 운동', '스포츠'],
    ['볼링', '무거운 공을 굴려 핀을 쓰러뜨리는 경기', '스포츠'],
    ['장기', '한자 말을 판 위에서 움직이는 한국 전통 놀이', '스포츠'],
    ['윷놀이', '네 개의 막대를 던져 말을 움직이는 전통 놀이', '스포츠'],
    ['낚시', '낚싯대로 물고기를 잡는 취미', '스포츠'],
    ['제기차기', '발로 차서 몇 번을 차는지 겨루는 민속 놀이', '스포츠'],
    ['탁구', '작은 공을 라켓으로 주고받는 실내 운동', '스포츠'],
    ['배드민턴', '셔틀콕을 라켓으로 넘기는 운동', '스포츠'],
    // 일상
    ['숙제', '집에서 해 오는 학교 과제', '일상'],
    ['생일', '태어난 날을 해마다 기념하는 날', '일상'],
    ['소풍', '날 좋은 날 도시락을 싸서 놀러 가는 학교 행사', '일상'],
    ['설날', '음력 1월 1일, 떡국을 먹는 명절', '일상'],
    ['추석', '음력 8월 15일, 송편을 먹는 명절', '일상'],
    ['한글', '세종대왕이 창제한 우리 문자', '일상'],
    ['신호등', '빨강·노랑·초록불로 길을 안내하는 등', '일상'],
    ['엘리베이터', '층 사이를 빠르게 오르내리는 상자', '일상'],
    ['에스컬레이터', '계단처럼 층을 오르내리는 자동 계단', '일상'],
    ['선물', '기념일에 주고받는 물건', '일상'],
    ['편지', '봉투에 넣어 우체통에 부치는 글', '일상'],
    ['약속', '다른 사람과 만나기로 정한 일', '일상'],
    ['방학', '학교 수업이 쉬는 긴 휴식 기간', '일상'],
    ['장난감', '아이들이 가지고 노는 물건', '일상']
  ].map(function (r) {
    return { w: r[0], h: r[1], c: r[2], alts: r[3] ? [r[3]] : [] };
  });

  Arcade.register({
    id: 'word',
    title: '낱말 맞추기',
    emoji: '🔤',
    theme: 'word',
    tags: ['퀴즈', '두뇌'],
    desc: '초성과 뜻 힌트를 보고 한국어 낱말을 맞혀 보세요! 연속 정답 콤보로 점수를 쌓아 가세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '점'; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li>화면에 나오는 <strong>초성</strong>과 <strong>뜻 힌트</strong>를 보고 알맞은 낱말을 입력해 <strong>확인</strong>을 누르세요.</li>' +
        '<li>정답을 맞히면 기본 100점에 <strong>남은 시간 보너스</strong>와 <strong>연속 정답 콤보 보너스</strong>가 더해집니다.</li>' +
        '<li>막히면 <strong>힌트</strong> 버튼으로 글자를 하나씩 공개할 수 있어요(정답 시 힌트 1번당 20점 감점).</li>' +
        '<li>틀리거나 시간이 다 되면 기회가 하나 줄어듭니다. 기회 3번을 모두 잃으면 게임 오버!</li>' +
        '<li>5문제를 맞힐 때마다 레벨이 오르고, 제한 시간이 조금씩 짧아집니다.</li>' +
      '</ul>' +
      '<p>PC와 모바일 모두에서 입력칸에 낱말을 쓰고 <span class="kbd">Enter</span>를 누르면 제출됩니다. 최고 점수는 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🔤 낱말 맞추기</h1>' +
              '<p class="sub">초성과 뜻 힌트를 보고 한국어 낱말을 맞혀 보세요!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">점수</span><span class="val" id="wd-score">0</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="wd-best">0</span></div>' +
              '<div class="pill"><span class="lbl">콤보</span><span class="val" id="wd-combo">x0</span></div>' +
              '<div class="pill"><span class="lbl">기회</span><span class="val" id="wd-chances">3</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="wd-root" id="wd-root">' +
            '<div class="wd-cabinet">' +
              '<div class="wd-marquee"><span>WORD QUIZ</span><span class="wd-lv" id="wd-lv">LEVEL 1</span></div>' +
              '<div class="wd-screen">' +
                '<div class="wd-top"><span class="wd-cat" id="wd-cat">동물</span><span class="wd-hearts" id="wd-lives" aria-label="남은 기회">♥♥♥</span></div>' +
                '<div class="wd-cho" id="wd-cho" aria-label="초성 힌트"></div>' +
                '<p class="wd-hint" id="wd-hint"></p>' +
                '<div class="wd-timer" role="progressbar" aria-label="남은 시간"><div class="wd-timer-fill" id="wd-timerfill"></div></div>' +
                '<div class="wd-time-row"><span id="wd-time">25.0초</span></div>' +
              '</div>' +
            '</div>' +
            '<form class="wd-form" id="wd-form" autocomplete="off" novalidate>' +
              '<input class="wd-input" id="wd-input" type="text" placeholder="낱말을 입력하세요" aria-label="낱말 입력" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" maxlength="20" />' +
              '<button class="btn primary" type="submit" id="wd-submit">확인</button>' +
            '</form>' +
            '<div class="wd-tools">' +
              '<button class="btn" type="button" id="wd-hintbtn">💡 힌트 (−20)</button>' +
              '<button class="btn" type="button" id="wd-skip">⏭ 건너뛰기</button>' +
              '<button class="btn" type="button" id="wd-new">🔄 새 게임</button>' +
            '</div>' +
            '<p class="wd-feedback" id="wd-feedback" aria-live="polite"></p>' +
            '<div class="result-overlay" id="wd-overlay" role="dialog" aria-label="게임 결과">' +
              '<h3 id="wd-ovtitle">GAME OVER</h3>' +
              '<p id="wd-ovsub"></p>' +
              '<div class="new-record" id="wd-newrec" hidden>🏆 새 기록!</div>' +
              '<div class="big" id="wd-ovscore">0</div>' +
              '<div class="ov-actions"><button class="btn primary" type="button" id="wd-retry">다시 도전</button></div>' +
            '</div>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var rootEl = $('wd-root');
      var scoreEl = $('wd-score');
      var bestEl = $('wd-best');
      var comboEl = $('wd-combo');
      var chancesEl = $('wd-chances');
      var lvEl = $('wd-lv');
      var catEl = $('wd-cat');
      var livesEl = $('wd-lives');
      var choEl = $('wd-cho');
      var hintEl = $('wd-hint');
      var timerFill = $('wd-timerfill');
      var timeEl = $('wd-time');
      var form = $('wd-form');
      var input = $('wd-input');
      var hintBtn = $('wd-hintbtn');
      var skipBtn = $('wd-skip');
      var newBtn = $('wd-new');
      var fbEl = $('wd-feedback');
      var overlay = $('wd-overlay');
      var ovSub = $('wd-ovsub');
      var ovScore = $('wd-ovscore');
      var ovNewRec = $('wd-newrec');
      var retryBtn = $('wd-retry');

      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var S = null;
      var queue = [];
      var lastWord = null;
      var destroyed = false;
      var composing = false;
      var tickId = 0;
      var nextTimer = 0;
      var fbTimer = 0;
      var shakeTimer = 0;
      var ac = new AbortController();

      function refillQueue() {
        queue = shuffle(WORDS.slice());
        if (lastWord && queue.length > 1 && queue[queue.length - 1] === lastWord) {
          var tmp = queue[queue.length - 1];
          queue[queue.length - 1] = queue[0];
          queue[0] = tmp;
        }
      }

      function setFeedback(text, kind) {
        fbEl.textContent = text || '';
        fbEl.className = 'wd-feedback' + (text && kind ? ' ' + kind : '');
        if (fbTimer) clearTimeout(fbTimer);
        if (text) {
          fbTimer = setTimeout(function () {
            if (!destroyed && fbEl.textContent === text) {
              fbEl.textContent = '';
              fbEl.className = 'wd-feedback';
            }
          }, 2200);
        }
      }

      function updateHud() {
        if (!S) return;
        scoreEl.textContent = Arcade.fmtNumber(S.score);
        bestEl.textContent = Arcade.fmtNumber(S.best);
        comboEl.textContent = 'x' + S.combo;
        chancesEl.textContent = String(Math.max(0, S.lives));
        lvEl.textContent = 'LEVEL ' + S.level;
        var hearts = '';
        for (var i = 0; i < 3; i++) hearts += i < S.lives ? '♥' : '♡';
        livesEl.textContent = hearts;
        if (S.current) {
          catEl.textContent = S.current.c;
          hintEl.textContent = '“' + S.current.h + '”';
        }
        var ratio = S.timeMax > 0 ? Math.max(0, S.timeLeft / S.timeMax) : 0;
        timerFill.style.width = (ratio * 100).toFixed(1) + '%';
        timerFill.className = 'wd-timer-fill' + (ratio <= 0.2 ? ' danger' : ratio <= 0.45 ? ' warn' : '');
        timeEl.textContent = S.timeLeft.toFixed(1) + '초';
      }

      function renderCho(mode) {
        choEl.innerHTML = '';
        if (!S || !S.current) return;
        var w = S.current.w;
        var ans = mode === 'ans' || S.showAnswer;
        for (var i = 0; i < w.length; i++) {
          var sp = document.createElement('span');
          sp.className = 'wd-cho-char';
          if (ans) {
            sp.classList.add('ans');
            sp.textContent = w[i];
          } else if (S.revealed[i]) {
            sp.classList.add('rev');
            sp.textContent = w[i];
          } else {
            sp.textContent = choOf(w[i]);
          }
          choEl.appendChild(sp);
        }
        if (ans) choEl.setAttribute('aria-label', '정답 공개');
        else choEl.setAttribute('aria-label', '초성 힌트');
        var hidden = 0;
        for (var j = 0; j < w.length; j++) if (!S.revealed[j]) hidden++;
        hintBtn.disabled = !!S.locked || hidden <= 1 || ans;
      }

      function focusInput() {
        try { input.focus({ preventScroll: true }); } catch (e) { try { input.focus(); } catch (e2) {} }
      }

      function nextQuestion(focus) {
        if (destroyed || !S || S.status !== 'playing') return;
        if (queue.length === 0) refillQueue();
        var entry = queue.pop();
        lastWord = entry;
        S.current = entry;
        S.revealed = [];
        for (var i = 0; i < entry.w.length; i++) S.revealed.push(false);
        S.hintUsed = 0;
        S.showAnswer = false;
        S.locked = false;
        S.level = Math.floor(S.correct / 5) + 1;
        S.timeMax = Math.max(15, 26 - (S.level - 1) * 2);
        S.timeLeft = S.timeMax;
        input.value = '';
        setFeedback('', '');
        renderCho();
        updateHud();
        if (focus !== false) focusInput();
      }

      function scheduleNext(delay) {
        if (nextTimer) clearTimeout(nextTimer);
        nextTimer = setTimeout(function () {
          nextTimer = 0;
          if (destroyed || !S) return;
          if (S.status === 'playing') nextQuestion(true);
        }, delay);
      }

      function onCorrect() {
        var cur = S.current;
        S.locked = true;
        S.showAnswer = true;
        var timeBonus = Math.round(S.timeLeft * 4);
        S.combo++;
        var comboBonus = Math.min(S.combo - 1, 10) * 20;
        var hintPenalty = S.hintUsed * 20;
        var gained = Math.max(30, 100 + timeBonus + comboBonus - hintPenalty);
        S.score += gained;
        S.correct++;
        if (S.score > S.best) {
          S.best = S.score;
          storedBest = S.best;
          Arcade.storage.set(BEST_KEY, S.best);
        }
        S.level = Math.floor(S.correct / 5) + 1;
        input.value = '';
        renderCho('ans');
        var msg = '정답! "' + cur.w + '" +' + gained + '점';
        if (S.combo > 1) msg += ' · 🔥 ' + S.combo + '콤보';
        if (S.hintUsed > 0) msg += ' (힌트 −' + hintPenalty + ')';
        setFeedback(msg, 'ok');
        updateHud();
        scheduleNext(780);
      }

      function onWrong(val) {
        if (!S || S.status !== 'playing' || S.locked) return;
        S.lives--;
        S.combo = 0;
        rootEl.classList.remove('shake');
        void rootEl.offsetWidth;
        rootEl.classList.add('shake');
        if (shakeTimer) clearTimeout(shakeTimer);
        shakeTimer = setTimeout(function () {
          if (!destroyed && rootEl) rootEl.classList.remove('shake');
        }, 320);
        updateHud();
        if (S.lives <= 0) {
          setFeedback('아쉬워요! 정답은 "' + S.current.w + '"', 'bad');
          S.showAnswer = true;
          renderCho('ans');
          gameOver();
        } else {
          setFeedback('아쉬워요! "' + val + '" — 다시 생각해 보세요 (기회 ' + S.lives + '번 남음)', 'bad');
          input.select();
        }
      }

      function onTimeout() {
        if (!S || S.status !== 'playing' || S.locked) return;
        S.lives--;
        S.combo = 0;
        S.locked = true;
        S.showAnswer = true;
        renderCho('ans');
        updateHud();
        setFeedback('시간 초과! 정답은 "' + S.current.w + '"', 'bad');
        if (S.lives <= 0) gameOver();
        else scheduleNext(1100);
      }

      function useHint() {
        if (!S || S.status !== 'playing' || S.locked) return;
        var w = S.current.w;
        var hidden = [];
        for (var i = 0; i < w.length; i++) if (!S.revealed[i]) hidden.push(i);
        if (hidden.length <= 1) {
          setFeedback('더 이상 드러낼 글자가 없어요!', 'info');
          hintBtn.disabled = true;
          return;
        }
        S.revealed[hidden[0]] = true;
        S.hintUsed++;
        renderCho();
        updateHud();
        setFeedback('힌트! ' + S.hintUsed + '글자 공개 (정답 시 −' + (S.hintUsed * 20) + '점)', 'info');
      }

      function skipQuestion() {
        if (!S || S.status !== 'playing' || S.locked) return;
        S.combo = 0;
        S.locked = true;
        S.showAnswer = true;
        renderCho('ans');
        updateHud();
        setFeedback('건너뛰었어요. 정답은 "' + S.current.w + '"', 'info');
        scheduleNext(950);
      }

      function gameOver() {
        if (!S) return;
        S.status = 'over';
        S.locked = true;
        if (nextTimer) { clearTimeout(nextTimer); nextTimer = 0; }
        var isNew = S.score > S.startBest && S.score > 0;
        ovSub.textContent = '정답 ' + S.correct + '개 · 최고 점수 ' + Arcade.fmtNumber(S.best) + '점';
        ovScore.textContent = Arcade.fmtNumber(S.score) + '점';
        ovNewRec.hidden = !isNew;
        overlay.classList.add('show');
        updateHud();
      }

      function newGame(focus) {
        if (nextTimer) { clearTimeout(nextTimer); nextTimer = 0; }
        storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
        S = {
          current: null, revealed: [], hintUsed: 0, showAnswer: false,
          timeLeft: 26, timeMax: 26,
          lives: 3, score: 0, best: storedBest, startBest: storedBest,
          combo: 0, correct: 0, level: 1, locked: false, status: 'playing'
        };
        queue = [];
        refillQueue();
        overlay.classList.remove('show');
        nextQuestion(focus !== false);
      }

      /* ── 입력 이벤트 ─────────────────────────── */
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (composing) return;
        if (!S || S.status !== 'playing' || S.locked) return;
        var val = (input.value || '').replace(/\s+/g, '').trim();
        if (!val) { focusInput(); return; }
        var cur = S.current;
        if (val === cur.w || (cur.alts && cur.alts.indexOf(val) >= 0)) onCorrect();
        else onWrong(val);
      }, { signal: ac.signal });

      input.addEventListener('compositionstart', function () { composing = true; }, { signal: ac.signal });
      input.addEventListener('compositionend', function () { composing = false; }, { signal: ac.signal });

      hintBtn.addEventListener('click', function () { useHint(); hintBtn.blur(); }, { signal: ac.signal });
      skipBtn.addEventListener('click', function () { skipQuestion(); skipBtn.blur(); }, { signal: ac.signal });
      newBtn.addEventListener('click', function () { newGame(true); newBtn.blur(); }, { signal: ac.signal });
      retryBtn.addEventListener('click', function () { newGame(true); retryBtn.blur(); }, { signal: ac.signal });

      tickId = setInterval(function () {
        if (destroyed || !S || S.status !== 'playing' || S.locked) return;
        S.timeLeft = Math.max(0, S.timeLeft - 0.1);
        updateHud();
        if (S.timeLeft <= 0) onTimeout();
      }, 100);

      newGame(false);

      return {
        destroy: function () {
          destroyed = true;
          if (tickId) clearInterval(tickId);
          if (nextTimer) clearTimeout(nextTimer);
          if (fbTimer) clearTimeout(fbTimer);
          if (shakeTimer) clearTimeout(shakeTimer);
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
