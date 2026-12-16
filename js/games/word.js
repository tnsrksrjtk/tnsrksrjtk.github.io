/* 동구 아케이드 — 게임 3: 가로세로 낱말퍼즐 (사진 속 교차 낱말 퍼즐)
   가로·세로로 교차하는 한국어 낱말/사자성어를 글자 타일로 완성하는 퍼즐 게임 */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;

  var BEST_KEY = 'best_word';
  var CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  var DECOYS = '가나다라마바사아자차카타파하고노도로모보소오조초코토포호구누두루무부수우주추쿠투푸후기니디리미비시이지치키티피히개내대래매배새애재채캐태패해건널펼켠볕꽃봄여름가을겨울별달해산들물불바람'.split('');

  function choOf(ch) {
    var code = ch.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) return CHO[Math.floor((code - 0xAC00) / 588)];
    return ch;
  }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function key(r, c) { return r + ',' + c; }

  /* ── 검증된 교차 퍼즐 세트 18종 ───────────────────
     cells: [행, 열, 정답 글자] · words: {w:낱말, k:종류, m:뜻, r,c:시작칸, d:'A'가로|'D'세로} */
  var SETS = [
  {rows:4,cols:4,cells:[[0,1,"등"],[0,2,"대"],[1,2,"기"],[1,3,"차"],[2,2,"만"],[3,0,"북"],[3,1,"극"],[3,2,"성"]],words:[{w:"등대",k:"일반 낱말",m:"배 길을 비추는 불빛",r:0,c:1,d:"A"},{w:"대기만성",k:"사자성어",m:"큰 그릇은 늦게 이루어진다는 뜻",r:0,c:2,d:"D"},{w:"북극성",k:"일반 낱말",m:"북쪽 하늘의 길잡이 별",r:3,c:0,d:"A"},{w:"기차",k:"일반 낱말",m:"철길 위를 달리는 차",r:1,c:2,d:"A"}]},
  {rows:4,cols:4,cells:[[0,1,"문"],[0,2,"방"],[0,3,"구"],[1,0,"발"],[1,1,"전"],[2,1,"성"],[3,1,"시"],[3,2,"간"]],words:[{w:"시간",k:"일반 낱말",m:"흘러가는 때",r:3,c:1,d:"A"},{w:"문전성시",k:"사자성어",m:"문 앞에 사람이 많아 시장을 이룸",r:0,c:1,d:"D"},{w:"발전",k:"일반 낱말",m:"더 나아짐",r:1,c:0,d:"A"},{w:"문방구",k:"일반 낱말",m:"학용품을 파는 가게",r:0,c:1,d:"A"}]},
  {rows:5,cols:4,cells:[[0,0,"눈"],[1,0,"송"],[1,2,"풍"],[2,0,"이"],[2,1,"심"],[2,2,"전"],[2,3,"심"],[3,2,"등"],[4,0,"무"],[4,1,"궁"],[4,2,"화"]],words:[{w:"무궁화",k:"일반 낱말",m:"우리나라의 나라꽃",r:4,c:0,d:"A"},{w:"풍전등화",k:"사자성어",m:"바람 앞의 등불처럼 위태로움",r:1,c:2,d:"D"},{w:"이심전심",k:"사자성어",m:"말하지 않아도 마음이 통함",r:2,c:0,d:"A"},{w:"눈송이",k:"일반 낱말",m:"눈이 내릴 때 흩날리는 눈",r:0,c:0,d:"D"}]},
  {rows:5,cols:4,cells:[[0,1,"사"],[0,2,"랑"],[1,1,"면"],[2,0,"결"],[2,1,"초"],[2,2,"보"],[2,3,"은"],[3,1,"가"],[3,3,"하"],[4,3,"수"]],words:[{w:"결초보은",k:"사자성어",m:"죽은 뒤에라도 은혜를 잊지 않고 갚는다는 뜻",r:2,c:0,d:"A"},{w:"은하수",k:"일반 낱말",m:"밤하늘에 띠처럼 보이는 별의 무리",r:2,c:3,d:"D"},{w:"사면초가",k:"사자성어",m:"사방이 적에게 둘러싸여 궁지에 몰린 상태",r:0,c:1,d:"D"},{w:"사랑",k:"일반 낱말",m:"아끼고 귀히 여기는 마음",r:0,c:1,d:"A"}]},
  {rows:5,cols:4,cells:[[0,2,"강"],[1,2,"아"],[2,0,"온"],[2,1,"고"],[2,2,"지"],[2,3,"신"],[3,1,"양"],[4,0,"마"],[4,1,"이"],[4,2,"동"],[4,3,"풍"]],words:[{w:"온고지신",k:"사자성어",m:"옛것을 익혀 새것을 앎",r:2,c:0,d:"A"},{w:"강아지",k:"일반 낱말",m:"개의 새끼",r:0,c:2,d:"D"},{w:"고양이",k:"일반 낱말",m:"집에서 기르는 작은 동물",r:2,c:1,d:"D"},{w:"마이동풍",k:"사자성어",m:"남의 말을 귀담아듣지 않음",r:4,c:0,d:"A"}]},
  {rows:4,cols:4,cells:[[0,0,"자"],[0,1,"전"],[0,2,"거"],[1,0,"화"],[2,0,"자"],[2,1,"수"],[2,2,"성"],[2,3,"가"],[3,0,"찬"],[3,3,"방"]],words:[{w:"자전거",k:"일반 낱말",m:"두 바퀴로 달리는 탈것",r:0,c:0,d:"A"},{w:"자화자찬",k:"사자성어",m:"자기 칭찬을 함",r:0,c:0,d:"D"},{w:"자수성가",k:"사자성어",m:"부모 도움 없이 스스로 성공함",r:2,c:0,d:"A"},{w:"가방",k:"일반 낱말",m:"물건을 넣어 들고 다니는 것",r:2,c:3,d:"D"}]},
  {rows:4,cols:5,cells:[[0,1,"안"],[1,1,"하"],[1,2,"늘"],[2,0,"나"],[2,1,"무"],[3,1,"인"],[3,2,"과"],[3,3,"응"],[3,4,"보"]],words:[{w:"하늘",k:"일반 낱말",m:"땅 위로 펼쳐진 공간",r:1,c:1,d:"A"},{w:"안하무인",k:"사자성어",m:"아무도 없는 듯이 거만함",r:0,c:1,d:"D"},{w:"인과응보",k:"사자성어",m:"원인과 결과가 서로 맞물려 돌아온다는 뜻",r:3,c:1,d:"A"},{w:"나무",k:"일반 낱말",m:"줄기와 가지가 있는 식물",r:2,c:0,d:"A"}]},
  {rows:4,cols:3,cells:[[0,1,"천"],[0,2,"둥"],[1,0,"편"],[1,1,"지"],[2,1,"개"],[2,2,"학"],[3,1,"벽"]],words:[{w:"천둥",k:"일반 낱말",m:"번개 뒤에 울리는 소리",r:0,c:1,d:"A"},{w:"천지개벽",k:"사자성어",m:"세상이 완전히 새로 바뀜",r:0,c:1,d:"D"},{w:"개학",k:"일반 낱말",m:"방학이 끝나고 학교에 감",r:2,c:1,d:"A"},{w:"편지",k:"일반 낱말",m:"글로 소식을 전하는 것",r:1,c:0,d:"A"}]},
  {rows:5,cols:3,cells:[[0,2,"연"],[1,1,"분"],[1,2,"필"],[2,0,"시"],[2,1,"골"],[3,1,"쇄"],[4,1,"신"]],words:[{w:"분필",k:"일반 낱말",m:"칠판에 글씨를 쓰는 막대",r:1,c:1,d:"A"},{w:"연필",k:"일반 낱말",m:"글씨 쓰는 도구",r:0,c:2,d:"D"},{w:"분골쇄신",k:"사자성어",m:"뼈를 부수고 몸을 바쳐 힘씀",r:1,c:1,d:"D"},{w:"시골",k:"일반 낱말",m:"도시에서 멀리 떨어진 곳",r:2,c:0,d:"A"}]},
  {rows:3,cols:5,cells:[[0,0,"지"],[1,0,"우"],[1,1,"유"],[1,2,"부"],[1,3,"단"],[2,0,"개"],[2,3,"풍"],[2,4,"선"]],words:[{w:"풍선",k:"일반 낱말",m:"바람을 넣어 부풀린 것",r:2,c:3,d:"A"},{w:"단풍",k:"일반 낱말",m:"가을에 붉게 물든 잎",r:1,c:3,d:"D"},{w:"우유부단",k:"사자성어",m:"어물쩡거리며 결단을 못 내림",r:1,c:0,d:"A"},{w:"지우개",k:"일반 낱말",m:"연필 글씨를 지우는 물건",r:0,c:0,d:"D"}]},
  {rows:5,cols:4,cells:[[0,0,"생"],[0,3,"서"],[1,0,"일"],[1,1,"사"],[1,2,"천"],[1,3,"리"],[2,2,"고"],[3,2,"마"],[4,0,"도"],[4,1,"깨"],[4,2,"비"]],words:[{w:"도깨비",k:"일반 낱말",m:"괴상한 모습의 귀신",r:4,c:0,d:"A"},{w:"천고마비",k:"사자성어",m:"하늘도 높고 말도 살찌는 가을",r:1,c:2,d:"D"},{w:"일사천리",k:"사자성어",m:"한 번 시작하면 거침없이 진행됨",r:1,c:0,d:"A"},{w:"생일",k:"일반 낱말",m:"태어난 날",r:0,c:0,d:"D"},{w:"서리",k:"일반 낱말",m:"추운 밤에 물건 위에 하얗게 끼는 얼음",r:0,c:3,d:"D"}]},
  {rows:5,cols:5,cells:[[0,1,"일"],[0,2,"석"],[0,3,"이"],[0,4,"조"],[1,0,"역"],[1,3,"야"],[2,0,"지"],[2,1,"피"],[2,2,"지"],[2,3,"기"],[3,0,"사"],[3,2,"구"],[4,0,"지"]],words:[{w:"일석이조",k:"사자성어",m:"돌 하나로 두 마리 새를 잡는다는 뜻",r:0,c:1,d:"A"},{w:"이야기",k:"일반 낱말",m:"어떤 사실을 말로 풀어내는 것",r:0,c:3,d:"D"},{w:"지피지기",k:"사자성어",m:"적을 알고 나를 앎",r:2,c:0,d:"A"},{w:"지구",k:"일반 낱말",m:"사람이 사는 행성",r:2,c:2,d:"D"},{w:"역지사지",k:"사자성어",m:"입장을 바꾸어 생각해 봄",r:1,c:0,d:"D"}]},
  {rows:4,cols:5,cells:[[0,3,"새"],[0,4,"해"],[1,3,"옹"],[2,1,"감"],[2,3,"지"],[2,4,"혜"],[3,0,"호"],[3,1,"사"],[3,2,"다"],[3,3,"마"]],words:[{w:"지혜",k:"일반 낱말",m:"사물을 잘 이해하는 능력",r:2,c:3,d:"A"},{w:"새옹지마",k:"사자성어",m:"인생의 길흉화복은 알 수 없다는 뜻",r:0,c:3,d:"D"},{w:"호사다마",k:"사자성어",m:"좋은 일에는 방해가 많음",r:3,c:0,d:"A"},{w:"새해",k:"일반 낱말",m:"새로 시작하는 한 해",r:0,c:3,d:"A"},{w:"감사",k:"일반 낱말",m:"고마운 마음",r:2,c:1,d:"D"}]},
  {rows:4,cols:5,cells:[[0,3,"바"],[0,4,"다"],[1,0,"청"],[1,1,"출"],[1,2,"어"],[1,3,"람"],[2,2,"린"],[3,0,"감"],[3,1,"언"],[3,2,"이"],[3,3,"설"]],words:[{w:"청출어람",k:"사자성어",m:"제자가 스승보다 나음",r:1,c:0,d:"A"},{w:"어린이",k:"일반 낱말",m:"나이가 어린 사람",r:1,c:2,d:"D"},{w:"바람",k:"일반 낱말",m:"공기의 움직임",r:0,c:3,d:"D"},{w:"바다",k:"일반 낱말",m:"지구 표면의 넓은 짠물",r:0,c:3,d:"A"},{w:"감언이설",k:"사자성어",m:"달콤한 말로 남을 꾀는 것",r:3,c:0,d:"A"}]},
  {rows:4,cols:5,cells:[[0,1,"별"],[1,0,"결"],[1,1,"자"],[1,2,"해"],[1,3,"지"],[2,1,"리"],[2,3,"도"],[2,4,"시"],[3,4,"험"]],words:[{w:"도시",k:"일반 낱말",m:"사람과 건물이 많은 곳",r:2,c:3,d:"A"},{w:"시험",k:"일반 낱말",m:"실력을 알아보는 평가",r:2,c:4,d:"D"},{w:"지도",k:"일반 낱말",m:"땅의 모습을 그린 그림",r:1,c:3,d:"D"},{w:"결자해지",k:"사자성어",m:"맺은 사람이 풀어야 한다는 뜻",r:1,c:0,d:"A"},{w:"별자리",k:"일반 낱말",m:"별을 이어 만든 모양",r:0,c:1,d:"D"}]},
  {rows:5,cols:5,cells:[[0,2,"꿈"],[1,2,"나"],[1,3,"침"],[1,4,"반"],[2,0,"소"],[2,1,"나"],[2,2,"무"],[3,0,"나"],[4,0,"기"],[4,1,"상"],[4,2,"천"],[4,3,"외"]],words:[{w:"나침반",k:"일반 낱말",m:"방향을 알려 주는 도구",r:1,c:2,d:"A"},{w:"꿈나무",k:"일반 낱말",m:"장래성이 있는 아이",r:0,c:2,d:"D"},{w:"소나무",k:"일반 낱말",m:"늘 푸른 바늘잎나무",r:2,c:0,d:"A"},{w:"소나기",k:"일반 낱말",m:"갑자기 쏟아지다 금방 그치는 비",r:2,c:0,d:"D"},{w:"기상천외",k:"사자성어",m:"생각하기 어려운 엉뚱함",r:4,c:0,d:"A"}]},
  {rows:5,cols:5,cells:[[0,1,"백"],[1,0,"오"],[1,1,"전"],[1,4,"십"],[2,1,"백"],[2,2,"발"],[2,3,"백"],[2,4,"중"],[3,1,"승"],[3,4,"팔"],[4,3,"친"],[4,4,"구"]],words:[{w:"백발백중",k:"사자성어",m:"백 번 쏘아 백 번 맞힘",r:2,c:1,d:"A"},{w:"십중팔구",k:"사자성어",m:"열 가운데 여덟아홉, 거의 틀림없음",r:1,c:4,d:"D"},{w:"백전백승",k:"사자성어",m:"싸울 때마다 이김",r:0,c:1,d:"D"},{w:"친구",k:"일반 낱말",m:"가깝게 오래 사귄 사람",r:4,c:3,d:"A"},{w:"오전",k:"일반 낱말",m:"낮 열두 시 이전",r:1,c:0,d:"A"}]},
  {rows:5,cols:4,cells:[[0,0,"오"],[0,1,"매"],[0,2,"불"],[0,3,"망"],[1,3,"원"],[2,1,"현"],[2,2,"미"],[2,3,"경"],[3,2,"술"],[4,0,"도"],[4,1,"서"],[4,2,"관"]],words:[{w:"도서관",k:"일반 낱말",m:"책을 모아 둔 곳",r:4,c:0,d:"A"},{w:"미술관",k:"일반 낱말",m:"그림을 보여 주는 곳",r:2,c:2,d:"D"},{w:"현미경",k:"일반 낱말",m:"아주 작은 것을 보는 기구",r:2,c:1,d:"A"},{w:"망원경",k:"일반 낱말",m:"멀리 있는 것을 보는 기구",r:0,c:3,d:"D"},{w:"오매불망",k:"사자성어",m:"자나 깨나 잊지 못한다는 뜻",r:0,c:0,d:"A"}]}
  ];

  var DIFF = {
    easy: { label: '쉬움', decoys: 1, freeMeaning: 3 },
    normal: { label: '보통', decoys: 2, freeMeaning: 2 },
    hard: { label: '어려움', decoys: 4, freeMeaning: 1 }
  };

  var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;

  Arcade.register({
    id: 'word',
    title: '가로세로 낱말퍼즐',
    emoji: '🧩',
    theme: 'word',
    tags: ['낱말', '퍼즐', '사자성어'],
    desc: '가로세로로 교차하는 낱말과 사자성어를 글자 타일로 완성하는 퍼즐! 초성 힌트와 뜻 보기로 막힘없이 풀어 보세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return 'Lv.' + v; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li><strong>가로·세로로 교차하는 낱말</strong>을 글자 타일로 채워 모든 낱말을 완성하세요. 교차하는 칸은 글자 하나를 함께 씁니다.</li>' +
        '<li>칸을 누르면 그 칸이 속한 낱말이 빨간 테두리로 강조되고, 아래 힌트 바에 <strong>사자성어 4글자</strong> 같은 정보가 나옵니다. 같은 칸을 다시 누르면 가로↔세로 낱말이 바뀌어요.</li>' +
        '<li><strong>글자 고르기</strong> 탭에서는 아래 노란 글자 타일을 눌러 선택된 빈칸에 채웁니다. <strong>초성 맞히기</strong> 탭에서는 빈칸마다 초성(ㄱ·ㄴ·ㄷ…) 힌트가 보여요.</li>' +
        '<li>채운 글자는 틀릴 수 있어요. 틀린 글자는 빨갛게 표시되고, 그 칸을 누르면 타일이 되돌아옵니다.</li>' +
        '<li><strong>뜻 보기</strong>는 레벨마다 무료 횟수 안에서 낱말의 뜻을 보여 주고, <strong>글자 열기</strong>는 3번까지 정답 글자 한 칸을 열어 줍니다.</li>' +
        '<li>모든 낱말을 완성하면 <strong>LEVEL CLEAR</strong>! 다음 레벨로 넘어가고, 최고 레벨은 내 브라우저에만 저장됩니다.</li>' +
      '</ul>' +
      '<p>난이도(쉬움·보통·어려움)에 따라 방해 글자 타일과 무료 뜻 보기 횟수가 달라지고, <strong>매번 새 판</strong>을 켜면 다른 퍼즐이 나옵니다.</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🧩 가로세로 낱말퍼즐</h1>' +
              '<p class="sub">가로세로 교차 낱말을 글자 타일로 완성하세요!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">레벨</span><span class="val" id="wd-levelhud">1</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="wd-best">0</span></div>' +
              '<div class="pill"><span class="lbl">완성</span><span class="val" id="wd-progress">0/0</span></div>' +
              '<div class="pill"><span class="lbl">남은 칸</span><span class="val" id="wd-left">0</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="wd-root" id="wd-root">' +
            '<div class="wd-tabs" role="tablist" aria-label="모드 선택">' +
              '<button class="wd-tab is-active" type="button" role="tab" aria-selected="true" data-mode="pick" id="wd-tab-pick">글자 고르기</button>' +
              '<button class="wd-tab" type="button" role="tab" aria-selected="false" data-mode="cho" id="wd-tab-cho">초성 맞히기</button>' +
            '</div>' +
            '<div class="wd-toprow">' +
              '<span class="wd-levelbox">레벨 <b id="wd-level">1</b></span>' +
              '<div class="wd-topbtns">' +
                '<button class="wd-btn" type="button" id="wd-shuffle">섞기</button>' +
                '<button class="wd-btn" type="button" id="wd-reveal">글자 열기 <span id="wd-revealn">3</span></button>' +
                '<button class="wd-btn" type="button" id="wd-redo">다시</button>' +
              '</div>' +
            '</div>' +
            '<div class="wd-board" id="wd-board" role="grid" aria-label="낱말 퍼즐 판"></div>' +
            '<div class="wd-hintbar" id="wd-hintbar">' +
              '<div class="wd-hintrow">' +
                '<span class="wd-wordinfo" id="wd-wordinfo">낱말을 골라 주세요</span>' +
                '<button class="wd-meaning-btn" type="button" id="wd-meaning">뜻 보기 (무료 2번)</button>' +
              '</div>' +
              '<p class="wd-meaningtext" id="wd-meaningtext" hidden></p>' +
            '</div>' +
            '<div class="wd-opts">' +
              '<label class="wd-opt">난이도' +
                '<select id="wd-diff" aria-label="난이도">' +
                  '<option value="easy">쉬움</option>' +
                  '<option value="normal" selected>보통</option>' +
                  '<option value="hard">어려움</option>' +
                '</select>' +
              '</label>' +
              '<label class="wd-opt wd-check"><input type="checkbox" id="wd-newboard" /> <span>매번 새 판</span></label>' +
              '<button class="wd-linkbtn" type="button" id="wd-fromstart">레벨 처음부터</button>' +
            '</div>' +
            '<div class="wd-tiles" id="wd-tiles" aria-label="글자 타일"></div>' +
            '<p class="wd-feedback" id="wd-feedback" aria-live="polite"></p>' +
            '<div class="result-overlay wd-overlay" id="wd-overlay" role="dialog" aria-label="레벨 클리어">' +
              '<h3 id="wd-ovtitle">LEVEL CLEAR!</h3>' +
              '<p id="wd-ovsub"></p>' +
              '<div class="big" id="wd-ovscore"></div>' +
              '<div class="ov-actions"><button class="btn primary" type="button" id="wd-next">다음 레벨 ▶</button></div>' +
            '</div>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var boardEl = $('wd-board'), tilesEl = $('wd-tiles'), fbEl = $('wd-feedback');
      var infoEl = $('wd-wordinfo'), meaningBtn = $('wd-meaning'), meaningTxt = $('wd-meaningtext');
      var revealBtn = $('wd-reveal'), revealNEl = $('wd-revealn');
      var diffSel = $('wd-diff'), newBoardChk = $('wd-newboard');
      var overlay = $('wd-overlay'), ovSub = $('wd-ovsub'), ovScore = $('wd-ovscore');

      var state = {
        level: 1,
        mode: 'pick',
        diff: 'normal',
        newBoard: false,
        puzzle: null,
        words: [],
        grid: null,
        filled: {},
        tiles: [],
        selectedWord: 0,
        selectedCell: null,
        revealed: 3,
        freeMeaning: 2,
        meaningShown: false,
        status: 'playing',
        deck: [],
        deckPos: 0
      };
      var tileSeq = 1;

      function loadPuzzle(level) {
        var idx;
        if (state.newBoard) {
          if (state.deckPos >= state.deck.length) {
            state.deck = shuffle(SETS.map(function (_, i) { return i; }));
            state.deckPos = 0;
          }
          idx = state.deck[state.deckPos++];
        } else {
          idx = (level - 1) % SETS.length;
        }
        var src = SETS[idx];
        var grid = {};
        src.cells.forEach(function (c) { grid[key(c[0], c[1])] = c[2]; });
        var words = src.words.map(function (w, wi) {
          var cells = [];
          for (var i = 0; i < w.w.length; i++) {
            cells.push(w.d === 'A' ? key(w.r, w.c + i) : key(w.r + i, w.c));
          }
          return { w: w.w, k: w.k, m: w.m, r: w.r, c: w.c, d: w.d, cells: cells, solved: false, idx: wi };
        });
        state.puzzle = src;
        state.grid = grid;
        state.words = words;
        resetBoard();
      }

      function resetBoard() {
        var d = DIFF[state.diff];
        state.filled = {};
        state.revealed = 3;
        state.freeMeaning = d.freeMeaning;
        state.meaningShown = false;
        state.status = 'playing';
        state.selectedWord = 0;
        state.selectedCell = null;
        state.words.forEach(function (w) { w.solved = false; });
        var answers = Object.keys(state.grid).map(function (k) { return state.grid[k]; });
        var pool = DECOYS.filter(function (ch) { return answers.indexOf(ch) === -1; });
        shuffle(pool);
        var tiles = answers.map(function (ch) { return { id: tileSeq++, ch: ch, used: false, decoy: false }; });
        for (var i = 0; i < d.decoys && i < pool.length; i++) {
          tiles.push({ id: tileSeq++, ch: pool[i], used: false, decoy: true });
        }
        state.tiles = shuffle(tiles);
        overlay.classList.remove('show');
        fbEl.textContent = '빈칸을 누르고 아래 글자 타일을 골라 채워 보세요.';
        fbEl.className = 'wd-feedback';
        render();
      }

      function wordsAt(k) {
        var out = [];
        state.words.forEach(function (w, i) { if (w.cells.indexOf(k) !== -1) out.push(i); });
        return out;
      }
      function emptyCellsOf(wordIdx) {
        return state.words[wordIdx].cells.filter(function (k) { return !state.filled[k]; });
      }
      function firstEmptyCell(wordIdx) {
        var w = state.words[wordIdx];
        for (var i = 0; i < w.cells.length; i++) {
          if (!state.filled[w.cells[i]]) return w.cells[i];
          // 교차 칸은 다른 낱말이 이미 맞힌 글자일 수 있으므로 '비어 있는' 칸만 대상
        }
        return null;
      }
      function isWordComplete(wordIdx) {
        var w = state.words[wordIdx];
        return w.cells.every(function (k) { return !!state.filled[k]; });
      }
      function isWordCorrect(wordIdx) {
        var w = state.words[wordIdx];
        return w.cells.every(function (k) { return state.filled[k] && state.filled[k].ch === state.grid[k]; });
      }
      function cellIsBad(k) {
        return state.filled[k] && state.filled[k].ch !== state.grid[k];
      }
      function solvedCount() {
        return state.words.filter(function (w) { return w.solved; }).length;
      }
      // 글자를 놓을 때마다 교차하는 모든 낱말을 다시 검사해 완성된 낱말을 저장
      function refreshSolved() {
        var newly = [];
        state.words.forEach(function (w, i) {
          if (!w.solved && isWordComplete(i) && isWordCorrect(i)) { w.solved = true; newly.push(i); }
        });
        return newly;
      }

      function pickNextWord(fromIdx) {
        var n = state.words.length;
        for (var i = 1; i <= n; i++) {
          var idx = ((fromIdx + i) % n + n) % n;
          if (!state.words[idx].solved) return idx;
        }
        return fromIdx;
      }

      function setFeedback(msg, cls) {
        fbEl.textContent = msg;
        fbEl.className = 'wd-feedback' + (cls ? ' ' + cls : '');
      }

      function selectWord(idx, cellKey) {
        if (idx < 0 || idx >= state.words.length) return;
        state.selectedWord = idx;
        if (state.meaningShown) { state.meaningShown = false; }
        var w = state.words[idx];
        if (cellKey && w.cells.indexOf(cellKey) !== -1 && !state.filled[cellKey]) state.selectedCell = cellKey;
        else state.selectedCell = firstEmptyCell(idx);
        render();
      }

      function onCellClick(k) {
        if (state.status !== 'playing') return;
        // 채워진 칸(잠금 아님)을 누르면 글자를 되돌리고 그 칸을 선택
        if (state.filled[k] && !state.filled[k].locked) {
          var t = state.tiles.find(function (x) { return x.id === state.filled[k].tileId; });
          if (t) t.used = false;
          delete state.filled[k];
          state.words.forEach(function (w) { if (w.cells.indexOf(k) !== -1) w.solved = false; });
          state.selectedCell = k;
          var ws0 = wordsAt(k);
          if (ws0.length && ws0.indexOf(state.selectedWord) === -1) state.selectedWord = ws0[0];
          setFeedback('글자를 되돌렸어요. 다시 골라 보세요.', 'info');
          render();
          return;
        }
        var ws = wordsAt(k);
        if (!ws.length) return;
        var cur = ws.indexOf(state.selectedWord);
        var next = ws[0];
        if (ws.length > 1) next = ws[(cur + 1) % ws.length];
        state.selectedWord = next;
        state.meaningShown = false;
        state.selectedCell = (!state.filled[k]) ? k : firstEmptyCell(next);
        render();
      }

      function onTileClick(tileId) {
        if (state.status !== 'playing') return;
        var tile = state.tiles.find(function (x) { return x.id === tileId; });
        if (!tile || tile.used) return;
        // 선택된 낱말 안의 빈칸 → 없으면 다음 미완성 낱말의 빈칸
        var wi = state.selectedWord;
        var target = null;
        if (state.selectedCell && state.words[wi].cells.indexOf(state.selectedCell) !== -1 && !state.filled[state.selectedCell]) {
          target = state.selectedCell;
        } else {
          target = firstEmptyCell(wi);
        }
        if (!target) {
          wi = pickNextWord(wi);
          state.selectedWord = wi;
          target = firstEmptyCell(wi);
        }
        if (!target) { setFeedback('모든 칸이 채워졌어요!', 'info'); return; }
        state.filled[target] = { ch: tile.ch, tileId: tile.id, locked: false };
        tile.used = true;
        var bad = tile.ch !== state.grid[target];
        // 어느 낱말이든 완성되면 바로 정답 처리 (교차 칸으로 다른 낱말도 함께 완성될 수 있음)
        var newly = refreshSolved();
        var hasWrongComplete = state.words.some(function (w, i) { return !w.solved && isWordComplete(i); });
        if (newly.length) {
          var names = newly.map(function (i) { return state.words[i].w; }).join(' · ');
          var lastW = state.words[newly[newly.length - 1]];
          setFeedback('정답! ' + names + ' — ' + lastW.k, 'ok');
          if (state.words.every(function (x) { return x.solved; })) {
            levelClear();
            render();
            return;
          }
          var nxt = pickNextWord(state.selectedWord);
          state.selectedWord = nxt;
          state.selectedCell = firstEmptyCell(nxt);
        } else if (hasWrongComplete) {
          setFeedback('틀린 글자가 있어요. 빨간 칸을 눌러 고쳐 보세요.', 'bad');
          state.selectedCell = null;
        } else {
          if (bad) setFeedback('앗, 이 칸에는 ' + tile.ch + '이(가) 맞지 않아요. 빨간 칸을 눌러 고칠 수 있어요.', 'bad');
          else setFeedback('좋아요! 낱말을 계속 채워 보세요.', 'info');
          state.selectedCell = firstEmptyCell(state.selectedWord);
        }
        render();
      }

      function levelClear() {
        state.status = 'clear';
        if (state.level > storedBest) {
          storedBest = state.level;
          Arcade.storage.set(BEST_KEY, storedBest);
        }
        ovSub.textContent = '레벨 ' + state.level + ' 완성! ' + state.words.length + '개 낱말을 모두 맞혔어요.';
        ovScore.textContent = '🎉 LEVEL ' + state.level + ' CLEAR';
        overlay.classList.add('show');
        setFeedback('LEVEL CLEAR! 다음 레벨에 도전해 보세요.', 'ok');
      }

      function revealLetter() {
        if (state.status !== 'playing') return;
        if (state.revealed <= 0) { setFeedback('글자 열기 횟수를 다 썼어요.', 'bad'); return; }
        var wi = state.selectedWord;
        var target = (state.selectedCell && state.words[wi].cells.indexOf(state.selectedCell) !== -1 && !state.filled[state.selectedCell]) ? state.selectedCell : firstEmptyCell(wi);
        if (!target) {
          for (var i = 0; i < state.words.length; i++) { target = firstEmptyCell(i); if (target) { wi = i; break; } }
        }
        if (!target) { setFeedback('열 수 있는 빈칸이 없어요.', 'info'); return; }
        state.selectedWord = wi;
        state.filled[target] = { ch: state.grid[target], tileId: null, locked: true };
        state.revealed--;
        var newly = refreshSolved();
        if (newly.length) {
          setFeedback('글자를 열었어요! ' + newly.map(function (i) { return state.words[i].w; }).join(' · ') + ' 완성!', 'ok');
          if (state.words.every(function (x) { return x.solved; })) { levelClear(); render(); return; }
          var nxt = pickNextWord(state.selectedWord);
          state.selectedWord = nxt;
          state.selectedCell = firstEmptyCell(nxt);
        } else {
          setFeedback('글자 한 칸을 열었어요. (남은 횟수 ' + state.revealed + '번)', 'info');
          state.selectedCell = firstEmptyCell(wi);
        }
        render();
      }

      function showMeaning() {
        var w = state.words[state.selectedWord];
        if (!w) return;
        if (state.meaningShown) { state.meaningShown = false; render(); return; }
        if (state.freeMeaning <= 0) {
          setFeedback('뜻 보기 무료 횟수를 다 썼어요. 이번 레벨은 직접 생각해 봐요!', 'bad');
          return;
        }
        state.freeMeaning--;
        state.meaningShown = true;
        setFeedback(w.k + ' 「' + w.w + '」의 뜻을 열었어요.', 'info');
        render();
      }

      function shuffleTiles() {
        state.tiles = shuffle(state.tiles.slice());
        setFeedback('글자 타일을 섞었어요.', 'info');
        render();
      }

      function redoLevel() {
        if (state.status === 'clear') return;
        resetBoard();
      }

      function goLevel(n) {
        state.level = Math.max(1, n);
        loadPuzzle(state.level);
      }

      /* ── 화면 그리기 ─────────────────────────── */
      function render() {
        var p = state.puzzle;
        if (!p) return;
        // 상단 모드 탭
        root.querySelectorAll('.wd-tab').forEach(function (b) {
          var on = b.getAttribute('data-mode') === state.mode;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        $('wd-levelhud').textContent = String(state.level);
        $('wd-level').textContent = String(state.level);
        $('wd-best').textContent = String(Math.max(storedBest, state.level));
        $('wd-progress').textContent = solvedCount() + '/' + state.words.length;
        var left = 0;
        Object.keys(state.grid).forEach(function (k) { if (!state.filled[k]) left++; });
        $('wd-left').textContent = String(left);
        revealNEl.textContent = String(state.revealed);
        revealBtn.disabled = state.revealed <= 0 || state.status !== 'playing';
        var sw = state.words[state.selectedWord];
        infoEl.textContent = sw ? (sw.k + ' ' + sw.w.length + '글자') : '낱말을 골라 주세요';
        meaningBtn.textContent = '뜻 보기 (무료 ' + state.freeMeaning + '번)';
        meaningBtn.disabled = state.freeMeaning <= 0 && !state.meaningShown;
        if (state.meaningShown && sw) {
          meaningTxt.hidden = false;
          meaningTxt.textContent = '💡 ' + sw.m;
        } else {
          meaningTxt.hidden = true;
          meaningTxt.textContent = '';
        }

        // 보드
        boardEl.innerHTML = '';
        boardEl.style.setProperty('--cols', p.cols);
        boardEl.style.setProperty('--rows', p.rows);
        var selWord = state.words[state.selectedWord];
        var selSet = {};
        if (selWord) selWord.cells.forEach(function (k) { selSet[k] = true; });
        Object.keys(state.grid).forEach(function (k) {
          var rc = k.split(',');
          var r = Number(rc[0]), c = Number(rc[1]);
          var cell = document.createElement('button');
          cell.type = 'button';
          cell.className = 'wd-cell';
          cell.style.gridRow = (r + 1);
          cell.style.gridColumn = (c + 1);
          cell.setAttribute('data-k', k);
          cell.setAttribute('data-answer', state.grid[k]);
          var f = state.filled[k];
          if (f) {
            cell.classList.add('filled');
            cell.textContent = f.ch;
            if (f.locked) cell.classList.add('locked');
            if (f.ch !== state.grid[k]) cell.classList.add('bad');
            else if (state.words.some(function (w) { return w.solved && w.cells.indexOf(k) !== -1; })) cell.classList.add('good');
            cell.setAttribute('aria-label', '채운 칸 ' + f.ch);
          } else {
            cell.classList.add('empty');
            if (selSet[k]) cell.classList.add('insel');
            if (state.mode === 'cho') {
              var sp = document.createElement('span');
              sp.className = 'wd-chohint';
              sp.textContent = choOf(state.grid[k]);
              cell.appendChild(sp);
              cell.setAttribute('aria-label', '빈칸, 초성 ' + choOf(state.grid[k]));
            } else {
              cell.setAttribute('aria-label', '빈칸');
            }
          }
          if (state.selectedCell === k) cell.classList.add('cursor');
          cell.addEventListener('click', function () { onCellClick(k); });
          boardEl.appendChild(cell);
        });

        // 타일
        tilesEl.innerHTML = '';
        state.tiles.forEach(function (t) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'wd-tile' + (t.used ? ' used' : '');
          b.textContent = t.ch;
          b.disabled = t.used || state.status !== 'playing';
          b.setAttribute('data-tile', String(t.id));
          b.setAttribute('aria-label', '글자 ' + t.ch);
          b.addEventListener('click', function () { onTileClick(t.id); });
          tilesEl.appendChild(b);
        });
      }

      /* ── 입력 이벤트 ─────────────────────────── */
      root.querySelectorAll('.wd-tab').forEach(function (b) {
        b.addEventListener('click', function () {
          state.mode = b.getAttribute('data-mode');
          setFeedback(state.mode === 'cho' ? '초성 맞히기 모드 — 빈칸의 초성 힌트를 보고 글자를 골라 보세요.' : '글자 고르기 모드 — 빈칸을 누르고 글자 타일을 골라 채워 보세요.', 'info');
          render();
        });
      });
      $('wd-shuffle').addEventListener('click', shuffleTiles);
      revealBtn.addEventListener('click', revealLetter);
      $('wd-redo').addEventListener('click', redoLevel);
      meaningBtn.addEventListener('click', showMeaning);
      diffSel.addEventListener('change', function () {
        state.diff = diffSel.value;
        setFeedback('난이도: ' + DIFF[state.diff].label + ' — 방해 타일 ' + DIFF[state.diff].decoys + '개, 무료 뜻 보기 ' + DIFF[state.diff].freeMeaning + '번', 'info');
        resetBoard();
      });
      newBoardChk.addEventListener('change', function () {
        state.newBoard = newBoardChk.checked;
        if (state.newBoard) { state.deck = shuffle(SETS.map(function (_, i) { return i; })); state.deckPos = 0; }
        setFeedback(state.newBoard ? '매번 새 판: 레벨을 새로 시작할 때마다 다른 퍼즐이 나옵니다.' : '매번 새 판 꺼짐: 레벨 순서대로 퍼즐이 나옵니다.', 'info');
      });
      $('wd-fromstart').addEventListener('click', function () {
        goLevel(1);
        setFeedback('레벨 1부터 다시 시작합니다.', 'info');
      });
      $('wd-next').addEventListener('click', function () { goLevel(state.level + 1); });
      // 겹쳐 있는 낱말이 선택 표시와 어긋나지 않게: 칸 클릭으로 선택

      goLevel(1);
      return {
        destroy: function () { /* DOM 정리는 app.js가 담당 */ }
      };
    }
  });
})();
