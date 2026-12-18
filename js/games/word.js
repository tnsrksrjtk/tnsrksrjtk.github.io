/* 동구 아케이드 — 게임 3: 가로세로 낱말퍼즐 (대형 교차 낱말 퍼즐)
   가로·세로로 교차하는 한국어 낱말/사자성어를 글자 타일로 완성하는 퍼즐 게임
   · 9×9 ~ 11×11 대형 격자 · 스테이지마다 10~12개 낱말 · 넓은 PC 2단(보드 + 힌트 목록/타일) 화면 */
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

  /* ── 검증된 대형 교차 퍼즐 12 스테이지 (9×9 ~ 11×11 · 10~12단어) ────
     cells: [행, 열, 정답 글자] · words: {w:낱말, k:종류, m:뜻, r,c:시작칸, d:'A'가로|'D'세로} */
  var SETS = [
  {rows:9,cols:9,cells:[[4,2,"사"],[4,3,"면"],[4,4,"초"],[4,5,"가"],[1,5,"자"],[2,5,"수"],[3,5,"성"],[3,2,"호"],[5,2,"다"],[6,2,"마"],[1,6,"화"],[1,7,"자"],[1,8,"찬"],[6,0,"천"],[6,1,"고"],[6,3,"비"],[4,0,"일"],[5,0,"사"],[7,0,"리"],[2,3,"은"],[2,4,"하"],[2,7,"전"],[3,7,"거"],[4,7,"길"],[0,6,"영"],[7,3,"행"],[8,3,"기"]],words:[{w:"사면초가",k:"사자성어",m:"사방이 적에게 둘러싸여 궁지에 몰린 상태",r:4,c:2,d:"A"},{w:"자수성가",k:"사자성어",m:"부모 도움 없이 스스로 성공함",r:1,c:5,d:"D"},{w:"호사다마",k:"사자성어",m:"좋은 일에는 방해가 많음",r:3,c:2,d:"D"},{w:"자화자찬",k:"사자성어",m:"자기 칭찬을 함",r:1,c:5,d:"A"},{w:"천고마비",k:"사자성어",m:"하늘도 높고 말도 살찌는 가을",r:6,c:0,d:"A"},{w:"일사천리",k:"사자성어",m:"한 번 시작하면 거침없이 진행됨",r:4,c:0,d:"D"},{w:"은하수",k:"일반 낱말",m:"밤하늘에 띠처럼 보이는 별의 무리",r:2,c:3,d:"A"},{w:"자전거길",k:"일반 낱말",m:"자전거로 달리도록 만든 길",r:1,c:7,d:"D"},{w:"영화",k:"일반 낱말",m:"화면으로 보는 이야기",r:0,c:6,d:"D"},{w:"비행",k:"일반 낱말",m:"하늘을 날아감",r:6,c:3,d:"D"},{w:"비행기",k:"일반 낱말",m:"하늘을 날아다니는 탈것",r:6,c:3,d:"D"}]},
  {rows:9,cols:10,cells:[[4,3,"청"],[4,4,"출"],[4,5,"어"],[4,6,"람"],[5,5,"린"],[6,5,"이"],[6,2,"연"],[6,3,"필"],[6,4,"깎"],[3,6,"바"],[3,7,"람"],[3,8,"개"],[3,9,"비"],[0,9,"천"],[1,9,"고"],[2,9,"마"],[5,2,"호"],[7,2,"지"],[8,2,"기"],[8,0,"전"],[8,1,"화"],[7,0,"도"],[1,7,"냉"],[1,8,"장"]],words:[{w:"청출어람",k:"사자성어",m:"제자가 스승보다 나음",r:4,c:3,d:"A"},{w:"어린이",k:"일반 낱말",m:"나이가 어린 사람",r:4,c:5,d:"D"},{w:"연필깎이",k:"일반 낱말",m:"연필을 깎는 기구",r:6,c:2,d:"A"},{w:"바람",k:"일반 낱말",m:"공기의 움직임",r:3,c:6,d:"D"},{w:"바람개비",k:"일반 낱말",m:"바람에 돌아가는 장난감",r:3,c:6,d:"A"},{w:"천고마비",k:"사자성어",m:"하늘도 높고 말도 살찌는 가을",r:0,c:9,d:"D"},{w:"호연지기",k:"사자성어",m:"하늘과 땅 사이에 가득 찬 넓고 큰 기운",r:5,c:2,d:"D"},{w:"전화기",k:"일반 낱말",m:"멀리 있는 사람과 말하는 기계",r:8,c:0,d:"A"},{w:"도전",k:"일반 낱말",m:"맞서 해 보는 것",r:7,c:0,d:"D"},{w:"냉장고",k:"일반 낱말",m:"음식을 차게 보관하는 가전",r:1,c:7,d:"A"}]},
  {rows:10,cols:10,cells:[[4,3,"불"],[4,4,"로"],[4,5,"장"],[4,6,"생"],[5,3,"꽃"],[6,3,"놀"],[7,3,"이"],[1,5,"일"],[2,5,"취"],[3,5,"월"],[1,6,"사"],[1,7,"천"],[1,8,"리"],[7,1,"감"],[7,2,"언"],[7,4,"설"],[5,6,"일"],[5,1,"고"],[6,1,"진"],[8,1,"래"],[6,0,"사"],[0,8,"서"],[0,6,"감"],[2,7,"둥"],[5,7,"석"],[5,8,"이"],[5,9,"조"]],words:[{w:"불로장생",k:"사자성어",m:"늘지 않고 영원히 삶",r:4,c:3,d:"A"},{w:"불꽃놀이",k:"일반 낱말",m:"밤하늘에 불꽃을 터뜨리는 놀이",r:4,c:3,d:"D"},{w:"일취월장",k:"사자성어",m:"날로 달로 발전함",r:1,c:5,d:"D"},{w:"일사천리",k:"사자성어",m:"한 번 시작하면 거침없이 진행됨",r:1,c:5,d:"A"},{w:"감언이설",k:"사자성어",m:"달콤한 말로 남을 꾀는 것",r:7,c:1,d:"A"},{w:"생일",k:"일반 낱말",m:"태어난 날",r:4,c:6,d:"D"},{w:"고진감래",k:"사자성어",m:"고생 끝에 낙이 옴",r:5,c:1,d:"D"},{w:"사진",k:"일반 낱말",m:"빛으로 찍은 모습",r:6,c:0,d:"A"},{w:"서리",k:"일반 낱말",m:"추운 밤에 물건 위에 하얗게 끼는 얼음",r:0,c:8,d:"D"},{w:"감사",k:"일반 낱말",m:"고마운 마음",r:0,c:6,d:"D"},{w:"천둥",k:"일반 낱말",m:"번개 뒤에 울리는 소리",r:1,c:7,d:"D"},{w:"일석이조",k:"사자성어",m:"돌 하나로 두 마리 새를 잡는다는 뜻",r:5,c:6,d:"A"}]},
  {rows:10,cols:11,cells:[[4,3,"동"],[4,4,"고"],[4,5,"동"],[4,6,"락"],[3,4,"천"],[5,4,"마"],[6,4,"비"],[6,2,"도"],[6,3,"깨"],[2,6,"도"],[3,6,"시"],[7,2,"서"],[8,2,"관"],[2,7,"전"],[8,0,"미"],[8,1,"술"],[1,7,"오"],[1,8,"매"],[1,9,"불"],[1,10,"망"],[2,9,"꽃"],[3,9,"놀"],[4,9,"이"],[4,8,"종"],[0,10,"희"]],words:[{w:"동고동락",k:"사자성어",m:"괴로움도 즐거움도 함께 겪음",r:4,c:3,d:"A"},{w:"천고마비",k:"사자성어",m:"하늘도 높고 말도 살찌는 가을",r:3,c:4,d:"D"},{w:"도깨비",k:"일반 낱말",m:"괴상한 모습의 귀신",r:6,c:2,d:"A"},{w:"도시락",k:"일반 낱말",m:"싸 들고 다니는 밥",r:2,c:6,d:"D"},{w:"도서관",k:"일반 낱말",m:"책을 모아 둔 곳",r:6,c:2,d:"D"},{w:"도전",k:"일반 낱말",m:"맞서 해 보는 것",r:2,c:6,d:"A"},{w:"미술관",k:"일반 낱말",m:"그림을 보여 주는 곳",r:8,c:0,d:"A"},{w:"오전",k:"일반 낱말",m:"낮 열두 시 이전",r:1,c:7,d:"D"},{w:"오매불망",k:"사자성어",m:"자나 깨나 잊지 못한다는 뜻",r:1,c:7,d:"A"},{w:"불꽃놀이",k:"일반 낱말",m:"밤하늘에 불꽃을 터뜨리는 놀이",r:1,c:9,d:"D"},{w:"종이",k:"일반 낱말",m:"글씨를 쓰거나 접는 얇은 물질",r:4,c:8,d:"A"},{w:"희망",k:"일반 낱말",m:"앞일에 대한 기대",r:0,c:10,d:"D"}]},
  {rows:11,cols:11,cells:[[5,3,"괄"],[5,4,"목"],[5,5,"상"],[5,6,"대"],[6,6,"기"],[7,6,"만"],[8,6,"성"],[8,3,"이"],[8,4,"구"],[8,5,"동"],[9,3,"야"],[10,3,"기"],[2,5,"설"],[3,5,"상"],[4,5,"가"],[2,2,"감"],[2,3,"언"],[2,4,"이"],[10,0,"호"],[10,1,"연"],[10,2,"지"],[0,4,"눈"],[1,4,"송"],[3,6,"상"],[3,2,"사"],[6,7,"상"],[6,8,"천"],[6,9,"외"]],words:[{w:"괄목상대",k:"사자성어",m:"눈을 비비고 다시 본다는 뜻으로, 크게 달라짐",r:5,c:3,d:"A"},{w:"대기만성",k:"사자성어",m:"큰 그릇은 늦게 이루어진다는 뜻",r:5,c:6,d:"D"},{w:"이구동성",k:"사자성어",m:"입을 모아 한목소리로 말함",r:8,c:3,d:"A"},{w:"이야기",k:"일반 낱말",m:"어떤 사실을 말로 풀어내는 것",r:8,c:3,d:"D"},{w:"설상가상",k:"사자성어",m:"어려운 일이 겹쳐서 생김",r:2,c:5,d:"D"},{w:"감언이설",k:"사자성어",m:"달콤한 말로 남을 꾀는 것",r:2,c:2,d:"A"},{w:"호연지기",k:"사자성어",m:"하늘과 땅 사이에 가득 찬 넓고 큰 기운",r:10,c:0,d:"A"},{w:"눈송이",k:"일반 낱말",m:"눈이 내릴 때 흩날리는 눈",r:0,c:4,d:"D"},{w:"상상",k:"일반 낱말",m:"머릿속으로 그려 보는 것",r:3,c:5,d:"A"},{w:"감사",k:"일반 낱말",m:"고마운 마음",r:2,c:2,d:"D"},{w:"기상천외",k:"사자성어",m:"생각하기 어려운 엉뚱함",r:6,c:6,d:"A"}]},
  {rows:9,cols:11,cells:[[4,3,"이"],[4,4,"구"],[4,5,"동"],[4,6,"성"],[2,6,"문"],[3,6,"전"],[5,6,"시"],[3,3,"마"],[5,3,"동"],[6,3,"풍"],[3,7,"화"],[3,8,"기"],[0,8,"호"],[1,8,"연"],[2,8,"지"],[2,9,"도"],[2,10,"자"],[0,10,"자"],[1,10,"화"],[3,10,"찬"],[5,7,"계"],[6,2,"소"],[7,2,"나"],[8,2,"기"],[3,0,"새"],[3,1,"옹"],[3,2,"지"]],words:[{w:"이구동성",k:"사자성어",m:"입을 모아 한목소리로 말함",r:4,c:3,d:"A"},{w:"문전성시",k:"사자성어",m:"문 앞에 사람이 많아 시장을 이룸",r:2,c:6,d:"D"},{w:"마이동풍",k:"사자성어",m:"남의 말을 귀담아듣지 않음",r:3,c:3,d:"D"},{w:"전화기",k:"일반 낱말",m:"멀리 있는 사람과 말하는 기계",r:3,c:6,d:"A"},{w:"호연지기",k:"사자성어",m:"하늘과 땅 사이에 가득 찬 넓고 큰 기운",r:0,c:8,d:"D"},{w:"지도자",k:"일반 낱말",m:"앞장서서 이끄는 사람",r:2,c:8,d:"A"},{w:"자화자찬",k:"사자성어",m:"자기 칭찬을 함",r:0,c:10,d:"D"},{w:"시계",k:"일반 낱말",m:"시간을 알려 주는 기구",r:5,c:6,d:"A"},{w:"소풍",k:"일반 낱말",m:"놀이를 하러 밖으로 나가는 일",r:6,c:2,d:"A"},{w:"소나기",k:"일반 낱말",m:"갑자기 쏟아지다 금방 그치는 비",r:6,c:2,d:"D"},{w:"새옹지마",k:"사자성어",m:"인생의 길흉화복은 알 수 없다는 뜻",r:3,c:0,d:"A"}]},
  {rows:10,cols:9,cells:[[4,2,"결"],[4,3,"자"],[4,4,"해"],[4,5,"지"],[5,3,"수"],[6,3,"성"],[7,3,"가"],[3,5,"천"],[5,5,"개"],[6,5,"벽"],[6,0,"대"],[6,1,"기"],[6,2,"만"],[3,0,"괄"],[4,0,"목"],[5,0,"상"],[7,1,"차"],[8,1,"역"],[3,6,"고"],[3,7,"마"],[3,8,"비"],[0,8,"바"],[1,8,"람"],[2,8,"개"],[1,6,"냉"],[2,6,"장"],[4,7,"법"],[7,4,"위"]],words:[{w:"결자해지",k:"사자성어",m:"맺은 사람이 풀어야 한다는 뜻",r:4,c:2,d:"A"},{w:"자수성가",k:"사자성어",m:"부모 도움 없이 스스로 성공함",r:4,c:3,d:"D"},{w:"천지개벽",k:"사자성어",m:"세상이 완전히 새로 바뀜",r:3,c:5,d:"D"},{w:"대기만성",k:"사자성어",m:"큰 그릇은 늦게 이루어진다는 뜻",r:6,c:0,d:"A"},{w:"괄목상대",k:"사자성어",m:"눈을 비비고 다시 본다는 뜻으로, 크게 달라짐",r:3,c:0,d:"D"},{w:"기차역",k:"일반 낱말",m:"기차가 서는 곳",r:6,c:1,d:"D"},{w:"천고마비",k:"사자성어",m:"하늘도 높고 말도 살찌는 가을",r:3,c:5,d:"A"},{w:"바람개비",k:"일반 낱말",m:"바람에 돌아가는 장난감",r:0,c:8,d:"D"},{w:"냉장고",k:"일반 낱말",m:"음식을 차게 보관하는 가전",r:1,c:6,d:"D"},{w:"마법",k:"일반 낱말",m:"신비한 힘으로 이루어지는 일",r:3,c:7,d:"D"},{w:"가위",k:"일반 낱말",m:"종이를 자르는 도구",r:7,c:3,d:"A"}]},
  {rows:11,cols:10,cells:[[4,3,"호"],[4,4,"연"],[4,5,"지"],[4,6,"기"],[5,4,"목"],[6,4,"구"],[7,4,"어"],[1,5,"역"],[2,5,"지"],[3,5,"사"],[5,6,"상"],[6,6,"천"],[7,6,"외"],[2,2,"결"],[2,3,"자"],[2,4,"해"],[6,2,"문"],[6,3,"방"],[0,3,"지"],[1,3,"도"],[7,2,"전"],[8,2,"성"],[9,2,"시"],[6,7,"고"],[6,8,"마"],[6,9,"비"],[0,1,"온"],[0,2,"고"],[0,4,"신"],[3,8,"새"],[4,8,"옹"],[5,8,"지"],[8,0,"자"],[8,1,"수"],[8,3,"가"]],words:[{w:"호연지기",k:"사자성어",m:"하늘과 땅 사이에 가득 찬 넓고 큰 기운",r:4,c:3,d:"A"},{w:"연목구어",k:"사자성어",m:"나무에 올라가 물고기를 구함, 불가능한 일",r:4,c:4,d:"D"},{w:"역지사지",k:"사자성어",m:"입장을 바꾸어 생각해 봄",r:1,c:5,d:"D"},{w:"기상천외",k:"사자성어",m:"생각하기 어려운 엉뚱함",r:4,c:6,d:"D"},{w:"결자해지",k:"사자성어",m:"맺은 사람이 풀어야 한다는 뜻",r:2,c:2,d:"A"},{w:"문방구",k:"일반 낱말",m:"학용품을 파는 가게",r:6,c:2,d:"A"},{w:"지도자",k:"일반 낱말",m:"앞장서서 이끄는 사람",r:0,c:3,d:"D"},{w:"문전성시",k:"사자성어",m:"문 앞에 사람이 많아 시장을 이룸",r:6,c:2,d:"D"},{w:"천고마비",k:"사자성어",m:"하늘도 높고 말도 살찌는 가을",r:6,c:6,d:"A"},{w:"온고지신",k:"사자성어",m:"옛것을 익혀 새것을 앎",r:0,c:1,d:"A"},{w:"새옹지마",k:"사자성어",m:"인생의 길흉화복은 알 수 없다는 뜻",r:3,c:8,d:"D"},{w:"자수성가",k:"사자성어",m:"부모 도움 없이 스스로 성공함",r:8,c:0,d:"A"}]},
  {rows:9,cols:9,cells:[[4,1,"결"],[4,2,"자"],[4,3,"해"],[4,4,"지"],[2,4,"지"],[3,4,"피"],[5,4,"기"],[2,2,"자"],[3,2,"화"],[5,2,"찬"],[2,5,"우"],[2,6,"개"],[0,6,"천"],[1,6,"지"],[3,6,"벽"],[0,4,"기"],[0,5,"상"],[0,7,"외"],[2,0,"지"],[2,1,"도"],[0,0,"새"],[1,0,"옹"],[3,0,"마"],[0,1,"해"],[5,5,"차"],[5,6,"역"],[6,6,"지"],[7,6,"사"],[8,6,"지"]],words:[{w:"결자해지",k:"사자성어",m:"맺은 사람이 풀어야 한다는 뜻",r:4,c:1,d:"A"},{w:"지피지기",k:"사자성어",m:"적을 알고 나를 앎",r:2,c:4,d:"D"},{w:"자화자찬",k:"사자성어",m:"자기 칭찬을 함",r:2,c:2,d:"D"},{w:"지우개",k:"일반 낱말",m:"연필 글씨를 지우는 물건",r:2,c:4,d:"A"},{w:"천지개벽",k:"사자성어",m:"세상이 완전히 새로 바뀜",r:0,c:6,d:"D"},{w:"기상천외",k:"사자성어",m:"생각하기 어려운 엉뚱함",r:0,c:4,d:"A"},{w:"지도자",k:"일반 낱말",m:"앞장서서 이끄는 사람",r:2,c:0,d:"A"},{w:"새옹지마",k:"사자성어",m:"인생의 길흉화복은 알 수 없다는 뜻",r:0,c:0,d:"D"},{w:"새해",k:"일반 낱말",m:"새로 시작하는 한 해",r:0,c:0,d:"A"},{w:"기차역",k:"일반 낱말",m:"기차가 서는 곳",r:5,c:4,d:"A"},{w:"역지사지",k:"사자성어",m:"입장을 바꾸어 생각해 봄",r:5,c:6,d:"D"}]},
  {rows:10,cols:10,cells:[[5,3,"청"],[5,4,"출"],[5,5,"어"],[5,6,"람"],[2,5,"연"],[3,5,"목"],[4,5,"구"],[2,4,"호"],[2,6,"지"],[2,7,"기"],[0,7,"전"],[1,7,"화"],[0,6,"문"],[0,8,"성"],[0,9,"시"],[1,9,"계"],[6,3,"소"],[7,3,"기"],[7,0,"지"],[7,1,"피"],[7,2,"지"],[6,0,"천"],[8,0,"개"],[9,0,"벽"],[8,2,"식"]],words:[{w:"청출어람",k:"사자성어",m:"제자가 스승보다 나음",r:5,c:3,d:"A"},{w:"연목구어",k:"사자성어",m:"나무에 올라가 물고기를 구함, 불가능한 일",r:2,c:5,d:"D"},{w:"호연지기",k:"사자성어",m:"하늘과 땅 사이에 가득 찬 넓고 큰 기운",r:2,c:4,d:"A"},{w:"전화기",k:"일반 낱말",m:"멀리 있는 사람과 말하는 기계",r:0,c:7,d:"D"},{w:"문전성시",k:"사자성어",m:"문 앞에 사람이 많아 시장을 이룸",r:0,c:6,d:"A"},{w:"시계",k:"일반 낱말",m:"시간을 알려 주는 기구",r:0,c:9,d:"D"},{w:"청소기",k:"일반 낱말",m:"먼지를 빨아들이는 가전",r:5,c:3,d:"D"},{w:"지피지기",k:"사자성어",m:"적을 알고 나를 앎",r:7,c:0,d:"A"},{w:"천지개벽",k:"사자성어",m:"세상이 완전히 새로 바뀜",r:6,c:0,d:"D"},{w:"지식",k:"일반 낱말",m:"배워서 아는 것",r:7,c:2,d:"D"}]},
  {rows:11,cols:9,cells:[[5,2,"자"],[5,3,"전"],[5,4,"거"],[5,5,"길"],[4,2,"결"],[6,2,"해"],[7,2,"지"],[7,0,"호"],[7,1,"연"],[7,3,"기"],[8,3,"차"],[9,3,"역"],[8,0,"사"],[9,0,"다"],[10,0,"마"],[3,4,"자"],[4,4,"전"],[3,3,"별"],[3,5,"리"],[0,5,"일"],[1,5,"사"],[2,5,"천"],[0,6,"취"],[0,7,"월"],[0,8,"장"],[2,6,"고"],[2,7,"마"],[2,8,"비"],[3,8,"행"],[4,8,"기"],[4,6,"세"],[4,7,"탁"]],words:[{w:"자전거길",k:"일반 낱말",m:"자전거로 달리도록 만든 길",r:5,c:2,d:"A"},{w:"결자해지",k:"사자성어",m:"맺은 사람이 풀어야 한다는 뜻",r:4,c:2,d:"D"},{w:"호연지기",k:"사자성어",m:"하늘과 땅 사이에 가득 찬 넓고 큰 기운",r:7,c:0,d:"A"},{w:"기차역",k:"일반 낱말",m:"기차가 서는 곳",r:7,c:3,d:"D"},{w:"호사다마",k:"사자성어",m:"좋은 일에는 방해가 많음",r:7,c:0,d:"D"},{w:"자전거",k:"일반 낱말",m:"두 바퀴로 달리는 탈것",r:3,c:4,d:"D"},{w:"별자리",k:"일반 낱말",m:"별을 이어 만든 모양",r:3,c:3,d:"A"},{w:"일사천리",k:"사자성어",m:"한 번 시작하면 거침없이 진행됨",r:0,c:5,d:"D"},{w:"일취월장",k:"사자성어",m:"날로 달로 발전함",r:0,c:5,d:"A"},{w:"천고마비",k:"사자성어",m:"하늘도 높고 말도 살찌는 가을",r:2,c:5,d:"A"},{w:"비행기",k:"일반 낱말",m:"하늘을 날아다니는 탈것",r:2,c:8,d:"D"},{w:"세탁기",k:"일반 낱말",m:"빨래를 하는 가전",r:4,c:6,d:"A"}]},
  {rows:10,cols:11,cells:[[5,2,"일"],[5,3,"석"],[5,4,"이"],[5,5,"조"],[2,4,"연"],[3,4,"필"],[4,4,"깎"],[2,5,"목"],[2,6,"구"],[2,7,"어"],[6,2,"취"],[7,2,"월"],[8,2,"장"],[8,0,"불"],[8,1,"로"],[8,3,"생"],[0,7,"청"],[1,7,"출"],[3,7,"람"],[9,3,"일"],[3,3,"분"],[0,8,"소"],[0,9,"기"],[1,9,"상"],[2,9,"천"],[3,9,"외"],[6,0,"오"],[7,0,"매"],[9,0,"망"],[9,4,"사"],[9,5,"천"],[9,6,"리"]],words:[{w:"일석이조",k:"사자성어",m:"돌 하나로 두 마리 새를 잡는다는 뜻",r:5,c:2,d:"A"},{w:"연필깎이",k:"일반 낱말",m:"연필을 깎는 기구",r:2,c:4,d:"D"},{w:"연목구어",k:"사자성어",m:"나무에 올라가 물고기를 구함, 불가능한 일",r:2,c:4,d:"A"},{w:"일취월장",k:"사자성어",m:"날로 달로 발전함",r:5,c:2,d:"D"},{w:"불로장생",k:"사자성어",m:"늘지 않고 영원히 삶",r:8,c:0,d:"A"},{w:"청출어람",k:"사자성어",m:"제자가 스승보다 나음",r:0,c:7,d:"D"},{w:"생일",k:"일반 낱말",m:"태어난 날",r:8,c:3,d:"D"},{w:"분필",k:"일반 낱말",m:"칠판에 글씨를 쓰는 막대",r:3,c:3,d:"A"},{w:"청소기",k:"일반 낱말",m:"먼지를 빨아들이는 가전",r:0,c:7,d:"A"},{w:"기상천외",k:"사자성어",m:"생각하기 어려운 엉뚱함",r:0,c:9,d:"D"},{w:"오매불망",k:"사자성어",m:"자나 깨나 잊지 못한다는 뜻",r:6,c:0,d:"D"},{w:"일사천리",k:"사자성어",m:"한 번 시작하면 거침없이 진행됨",r:9,c:3,d:"A"}]}
  ];

  var DIFF = {
    easy: { label: '쉬움', decoys: 2, freeMeaning: 4 },
    normal: { label: '보통', decoys: 4, freeMeaning: 3 },
    hard: { label: '어려움', decoys: 6, freeMeaning: 2 }
  };

  var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;

  Arcade.register({
    id: 'word',
    title: '가로세로 낱말퍼즐',
    emoji: '🧩',
    theme: 'word',
    tags: ['낱말', '퍼즐', '사자성어'],
    desc: '가로세로로 교차하는 낱말과 사자성어를 글자 타일로 완성하는 퍼즐! 9×9 대형 보드에서 스테이지마다 10~12개 낱말을 풀어 보세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return 'Lv.' + v; },
    guide:
      '<h2>게임 방법</h2>' +
      '<ul>' +
        '<li><strong>9×9 ~ 11×11 대형 보드</strong>에 가로·세로로 교차하는 낱말이 <strong>10~12개</strong> 숨어 있어요. 모든 낱말을 완성하면 다음 스테이지!</li>' +
        '<li>칸을 누르면 그 칸이 속한 낱말이 강조되고 아래 힌트 바에 정보가 나옵니다. 같은 칸을 다시 누르면 <strong>가로↔세로</strong>가 바뀌어요.</li>' +
        '<li>오른쪽 <strong>힌트 목록</strong>에서 낱말을 눌러 바로 고를 수도 있어요(번호·방향·종류·글자 수 표시).</li>' +
        '<li><strong>글자 고르기</strong> 탭은 아래 노란 글자 타일을 눌러 빈칸을 채우고, <strong>초성 맞히기</strong> 탭은 빈칸마다 초성(ㄱ·ㄴ·ㄷ…) 힌트를 보여 줘요.</li>' +
        '<li><strong>뜻 보기</strong>는 스테이지마다 무료 횟수 안에서 낱말의 뜻을, <strong>글자 열기</strong>는 3번까지 정답 글자 한 칸을 열어 줘요. 틀린 글자는 빨갛게 표시되고, 누르면 되돌아옵니다.</li>' +
        '<li>난이도(쉬움·보통·어려움)에 따라 방해 타일과 무료 뜻 보기 횟수가 달라지고, <strong>매번 새 판</strong>을 켜면 다른 스테이지가 나옵니다.</li>' +
      '</ul>' +
      '<p>최고 레벨은 내 브라우저에만 저장됩니다.</p>',

    mount: function (root) {
      root.innerHTML =
        '<div class="game-shell">' +
          '<div class="game-head">' +
            '<div>' +
              '<h1>🧩 가로세로 낱말퍼즐</h1>' +
              '<p class="sub">9×9 대형 보드 · 스테이지마다 10~12개 낱말을 완성하세요!</p>' +
            '</div>' +
            '<div class="hud">' +
              '<div class="pill hot"><span class="lbl">레벨</span><span class="val" id="wd-levelhud">1</span></div>' +
              '<div class="pill"><span class="lbl">최고</span><span class="val" id="wd-best">0</span></div>' +
              '<div class="pill"><span class="lbl">완성</span><span class="val" id="wd-progress">0/0</span></div>' +
              '<div class="pill"><span class="lbl">남은 칸</span><span class="val" id="wd-left">0</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="wd-root" id="wd-root">' +
            '<div class="wd-main">' +
              '<div class="wd-toprow">' +
                '<span class="wd-levelbox">레벨 <b id="wd-level">1</b></span>' +
                '<span class="wd-cat" id="wd-cat">사자성어 · 일반 낱말</span>' +
                '<div class="wd-topbtns">' +
                  '<button class="wd-btn" type="button" id="wd-shuffle">섞기</button>' +
                  '<button class="wd-btn" type="button" id="wd-reveal">글자 열기 <span id="wd-revealn">3</span></button>' +
                  '<button class="wd-btn" type="button" id="wd-redo">다시</button>' +
                '</div>' +
              '</div>' +
              '<div class="wd-boardwrap" id="wd-boardwrap">' +
                '<div class="wd-board" id="wd-board" role="grid" aria-label="낱말 퍼즐 판"></div>' +
              '</div>' +
              '<div class="wd-hintbar" id="wd-hintbar">' +
                '<div class="wd-hintrow">' +
                  '<span class="wd-wordinfo" id="wd-wordinfo">낱말을 골라 주세요</span>' +
                  '<button class="wd-meaning-btn" type="button" id="wd-meaning">뜻 보기 (무료 3번)</button>' +
                '</div>' +
                '<p class="wd-meaningtext" id="wd-meaningtext" hidden></p>' +
                '<p class="wd-feedback" id="wd-feedback" aria-live="polite"></p>' +
              '</div>' +
            '</div>' +
            '<div class="wd-side">' +
              '<div class="wd-tabs" role="tablist" aria-label="모드 선택">' +
                '<button class="wd-tab is-active" type="button" role="tab" aria-selected="true" data-mode="pick" id="wd-tab-pick">글자 고르기</button>' +
                '<button class="wd-tab" type="button" role="tab" aria-selected="false" data-mode="cho" id="wd-tab-cho">초성 맞히기</button>' +
              '</div>' +
              '<div class="wd-tiles" id="wd-tiles" aria-label="글자 타일"></div>' +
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
            '</div>' +
            '<div class="wd-words" id="wd-words" aria-label="힌트 목록">' +
              '<div class="wd-words-head"><span>📋 힌트 목록</span><small id="wd-words-sub">가로 · 세로</small></div>' +
              '<div class="wd-across"><h4>가로 ➡</h4><ul id="wd-across"></ul></div>' +
              '<div class="wd-down"><h4>세로 ⬇</h4><ul id="wd-down"></ul></div>' +
            '</div>' +
            '<div class="result-overlay wd-overlay" id="wd-overlay" role="dialog" aria-label="레벨 클리어">' +
              '<h3 id="wd-ovtitle">LEVEL CLEAR!</h3>' +
              '<p id="wd-ovsub"></p>' +
              '<div class="big" id="wd-ovscore"></div>' +
              '<div class="ov-actions"><button class="btn primary" type="button" id="wd-next">다음 레벨 ▶</button></div>' +
            '</div>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var boardEl = $('wd-board'), boardWrap = $('wd-boardwrap'), tilesEl = $('wd-tiles'), fbEl = $('wd-feedback');
      var infoEl = $('wd-wordinfo'), meaningBtn = $('wd-meaning'), meaningTxt = $('wd-meaningtext');
      var revealBtn = $('wd-reveal'), revealNEl = $('wd-revealn');
      var diffSel = $('wd-diff'), newBoardChk = $('wd-newboard');
      var overlay = $('wd-overlay'), ovSub = $('wd-ovsub'), ovScore = $('wd-ovscore');
      var acrossEl = $('wd-across'), downEl = $('wd-down'), wordsSub = $('wd-words-sub');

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
        freeMeaning: 3,
        meaningShown: false,
        status: 'playing',
        deck: [],
        deckPos: 0,
        cellPx: 48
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
          return { w: w.w, k: w.k, m: w.m, r: w.r, c: w.c, d: w.d, cells: cells, solved: false, idx: wi, num: 0 };
        });
        // 번호 매기기 (행→열 순, 시작칸 기준)
        var numbering = {};
        var next = 1;
        var starts = words.map(function (w) { return { r: w.r, c: w.c, i: w.idx }; }).sort(function (a, b) {
          return a.r - b.r || a.c - b.c;
        });
        starts.forEach(function (s) {
          var kk = s.r + ',' + s.c;
          if (!numbering[kk]) numbering[kk] = next++;
          words[s.i].num = numbering[kk];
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
        fbEl.textContent = '빈칸을 누르고 오른쪽 글자 타일을 골라 채워 보세요.';
        fbEl.className = 'wd-feedback';
        render();
      }

      function wordsAt(k) {
        var out = [];
        state.words.forEach(function (w, i) { if (w.cells.indexOf(k) !== -1) out.push(i); });
        return out;
      }
      function firstEmptyCell(wordIdx) {
        var w = state.words[wordIdx];
        for (var i = 0; i < w.cells.length; i++) {
          if (!state.filled[w.cells[i]]) return w.cells[i];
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
      function solvedCount() {
        return state.words.filter(function (w) { return w.solved; }).length;
      }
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

      function selectWord(idx) {
        if (idx < 0 || idx >= state.words.length) return;
        state.selectedWord = idx;
        state.meaningShown = false;
        state.selectedCell = firstEmptyCell(idx);
        render();
      }

      function onCellClick(k) {
        if (state.status !== 'playing') return;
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
        setFeedback(w.k + ' ' + w.w.length + '글자 낱말의 뜻을 열었어요.', 'info');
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

      /* ── 보드 크기 계산: 화면(또는 왼쪽 칸)에 꽉 차고 세로로 넘치지 않게 ── */
      function layoutBoard() {
        var p = state.puzzle;
        if (!p) return;
        var w = boardWrap.clientWidth || 520;
        var mobile = window.innerWidth < 860;
        var budgetH = mobile ? Math.max(260, window.innerHeight * 0.5) : Math.max(300, window.innerHeight - 345);
        var gap = 4;
        var px = Math.floor(Math.min((w - gap * (p.cols - 1)) / p.cols, (budgetH - gap * (p.rows - 1)) / p.rows));
        px = Math.max(28, Math.min(px, 92));
        state.cellPx = px;
        boardEl.style.setProperty('--cell', px + 'px');
        boardEl.style.setProperty('--cols', p.cols);
        boardEl.style.setProperty('--rows', p.rows);
        boardEl.style.setProperty('--cell-font', Math.round(px * 0.5) + 'px');
      }

      /* ── 화면 그리기 ─────────────────────────── */
      function render() {
        var p = state.puzzle;
        if (!p) return;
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
        infoEl.textContent = sw ? (sw.num + '번 ' + (sw.d === 'A' ? '가로 ➡' : '세로 ⬇') + ' · ' + sw.k + ' ' + sw.w.length + '글자') : '낱말을 골라 주세요';
        meaningBtn.textContent = '뜻 보기 (무료 ' + state.freeMeaning + '번)';
        meaningBtn.disabled = state.freeMeaning <= 0 && !state.meaningShown;
        if (state.meaningShown && sw) {
          meaningTxt.hidden = false;
          meaningTxt.textContent = '💡 (' + sw.w.length + '글자) ' + sw.m;
        } else {
          meaningTxt.hidden = true;
          meaningTxt.textContent = '';
        }
        layoutBoard();

        // 보드
        boardEl.innerHTML = '';
        var selWord = state.words[state.selectedWord];
        var selSet = {};
        if (selWord) selWord.cells.forEach(function (k) { selSet[k] = true; });
        // 시작칸 번호
        var numAt = {};
        state.words.forEach(function (w) { numAt[w.r + ',' + w.c] = w.num; });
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
          if (numAt[k]) {
            var nm = document.createElement('span');
            nm.className = 'wd-num';
            nm.textContent = String(numAt[k]);
            cell.appendChild(nm);
          }
          var f = state.filled[k];
          if (f) {
            cell.classList.add('filled');
            var ftxt = document.createElement('span');
            ftxt.className = 'wd-ch';
            ftxt.textContent = f.ch;
            cell.appendChild(ftxt);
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

        // 힌트 목록
        acrossEl.innerHTML = '';
        downEl.innerHTML = '';
        var acN = 0, dnN = 0;
        state.words.slice().sort(function (a, b) { return a.num - b.num; }).forEach(function (w) {
          var li = document.createElement('li');
          li.className = 'wd-worditem' + (w.solved ? ' solved' : '') + (state.words[state.selectedWord] === w ? ' sel' : '');
          li.setAttribute('data-wi', String(w.idx));
          li.innerHTML = '<span class="wd-wnum">' + w.num + '</span>' +
            '<span class="wd-wmeta"><b>' + (w.solved ? w.w : (w.d === 'A' ? '가로' : '세로') + ' ' + w.w.length + '글자') + '</b><small>' + w.k + (w.solved ? ' · ' + w.w.length + '글자 ✔' : '') + '</small></span>';
          li.addEventListener('click', function () { selectWord(w.idx); });
          if (w.d === 'A') { acrossEl.appendChild(li); acN++; } else { downEl.appendChild(li); dnN++; }
        });
        wordsSub.textContent = '가로 ' + acN + ' · 세로 ' + dnN + ' · ' + state.words.length + '개 낱말';

        // 보드 스크롤로 선택 칸 보이게
        var cur = boardEl.querySelector('.cursor');
        if (cur && cur.scrollIntoView) {
          try { cur.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
        }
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

      var ro = new ResizeObserver(function () { layoutBoard(); });
      ro.observe(boardWrap);
      window.addEventListener('resize', layoutBoard);
      var ac = new AbortController();
      window.addEventListener('resize', layoutBoard, { signal: ac.signal });

      goLevel(1);
      // __WD_HOOK_ANCHOR__
      return {
        destroy: function () {
          try { ro.disconnect(); } catch (e) {}
          try { ac.abort(); } catch (e) {}
        }
      };
    }
  });
})();
