# 네빛 등대 — Island Quest 3D

꺼진 등대에 네 가지 빛을 되찾는 작은 3D 육성·모험 게임입니다. 브라우저에서 바로 돌아가고, 빌드 단계가 없습니다.
섬, 사람, 이야기, 소리까지 모두 이 저장소의 코드가 만들어 냅니다. 이미지·모델·음원 파일은 없습니다.

| 낮의 광장 | 밤의 대화 | 메아리 굴 |
|---|---|---|
| ![낮의 광장](docs/day.jpg) | ![밤의 대화](docs/talk.jpg) | ![메아리 굴](docs/cave.jpg) |

## 30초 시작

```bash
git clone https://github.com/yejinailab-art/island-quest-3d.git
cd island-quest-3d
npm start            # http://localhost:8080 — 설치 없이 Node 20 이상이면 됩니다
```

`npm start` 대신 아무 정적 서버나 써도 됩니다. three.js가 `vendor/`에 들어 있어 인터넷 없이도 돌아갑니다. (`index.html`을 파일로 바로 여는 방법은 브라우저가 막습니다.)

## 하는 법

| 하고 싶은 것 | 키보드·마우스 | 터치 |
|---|---|---|
| 걷기 | 땅 클릭, WASD, 화살표 | 땅 누르기, 왼쪽 아래 끌기 |
| 이야기·들어가기 | E | 아래 버튼 |
| 점프 | Space | 점프 버튼 |
| 하루 일정 | R | 일정 버튼 |
| 힘 쓰기 | 1 물결, 2 불씨, 3 새싹, 4 바람 | 동그란 표식 |
| 구르기 / 물약 | Space / Q | 표식 가운데 / 체력 칸 |
| 둘러보기 | 끌기, 휠 | 끌기 |
| 멈춤 | P, Esc | 메뉴 |

- 하루에 한 가지를 합니다. 네 과목(힘·지혜·손재주·마음) 배우기, 세 가지 일하기, 굴 탐험, 쉬기, 겨루기.
- 28일마다 등불 지기가 한 명씩 옵니다. 넷을 모두 이기면 등대가 켜집니다. 져도 다시 도전할 수 있고, 다시 할 때마다 상대가 조금씩 봐줍니다.
- 상성은 물결 → 불씨 → 새싹 → 바람 → 물결. 마지막에 쓴 힘이 내 몸도 감싸므로 막을 때도 상성이 있습니다.
- 날마다 자동 저장되고, 메뉴에서 저장을 글자 코드나 파일로 옮길 수 있습니다.

## 들어 있는 것

- 40×40 칸 섬, 열두 장소, 길을 따라 하루를 보내는 마을 사람 아홉 명
- 장애물을 돌아가는 A* 길 찾기, 직접 걷기, 점프
- 낮·노을·밤으로 바뀌는 빛, 물결, 흔들리는 나무와 풀, 밤에 켜지는 등불
- JSON 대본을 읽는 타자기 대화 (`data/dialogue/*.json`)
- 네 가지 힘의 실시간 전투, 굴 네 층, 지기 네 명
- 가게, 장비, 기력과 동전, 씨앗값으로 재현되는 난수
- WebAudio로 합성한 효과음과 음악
- 화면이 느리면 해상도를 스스로 낮추고, 메뉴에서 "가볍게"를 고를 수 있음

## 짜임새

```
data/            숫자와 대본 (JSON)
src/rules/       게임 규칙. three.js를 전혀 쓰지 않음 — 봇이 화면 없이 플레이
src/view/        three.js 장면, 인물, 효과, 2D 덧그림
src/app/         입력, 소리, 메뉴, 전체 흐름
tools/           서버, 밸런스 봇, 드로우콜 측정, 영상 만들기
test/            node --test
vendor/          three.js, Pretendard 글꼴 (각 라이선스 포함)
```

- **규칙은 하나의 함수**입니다. `step(state, action, content)`가 상태를 바꾸고, 받아들인 행동을 기록합니다. 씨앗값과 기록만 있으면 전투까지 똑같이 다시 만들어집니다.
- **전투는 1초 30번 고정 간격**으로 돕니다. 한 번의 입력은 정수 하나이고, 화면은 결과를 그리기만 합니다.
- **드로우콜을 아낍니다.** 건물과 소품은 메시 하나로 합치고, 나무·풀·꽃·바위·등불은 인스턴싱, 인물은 한 사람이 스킨드 메시 하나입니다.
- 새 대화를 넣으려면 `data/dialogue/village.json`에 항목을 더하세요. 없는 사람·물건·다음 대사를 가리키면 테스트가 알려 줍니다.

## 직접 잰 값

모두 Node 22, 화면 없는 WebGL2(`gl` 패키지, 소프트웨어 렌더링)에서 이 저장소의 명령으로 잰 값입니다.

### 드로우콜 — `npm run drawcalls`

그림자, 장면, 번짐, 깊이 흐림, 마지막 화면까지 한 프레임의 모든 단계를 더한 `renderer.info` 값입니다.

```
all passes together: shadow map, scene, bloom, depth blur, final picture
plaza 11:00                  57 calls    1429280 triangles
plaza 22:00                  57 calls    1429280 triangles
pier 11:00                   56 calls    1429686 triangles
cave 15:00                   55 calls    1427292 triangles
lighthouse 18:00             52 calls    1422910 triangles
cave fight, last frame       27 calls     102626 triangles
cave fight, highest of 12 samples: 30 calls
```

### 테스트 — `npm test`

```
# tests 41
# pass 41
# fail 0
```

길 찾기(다익스트라와 비교), 전투 계산, 일정과 경제, 저장 옮기기, 대본 검사, 씨앗값 재현, 봇의 엔딩 도달, 장면이 빈 화면이 아닌지, 앱 전체를 jsdom에서 버튼으로 플레이하기, 정적 서버로 모든 파일 받기를 확인합니다.

### 밸런스 — `npm run balance`

봇 세 종류가 씨앗값 1~300으로 엔딩까지 플레이한 결과입니다. `careful`은 상성을 잘 지키고, `average`는 가끔 틀리고, `random`은 계획 없이 움직입니다.

```
seeds 1..300, 4 rivals, one every 28 days

[careful] story finished 300/300, last day avg 112, fights 3265
  rival     first-try  all tries  seconds  hp left  skill sum
  ipsae      99.3%      99.3%     21.6    57.9%     108
  sosori     98.7%      98.7%     31.7    57.2%     189
  bulti      99.7%      99.7%     34.4    68.1%     264
  neoul      96.7%      96.2%     36.4    53.5%     334
  cave wins floor 1: 100.0% of 475, floor 2: 100.0% of 456, floor 3: 100.0% of 619, floor 4: 98.2% of 496
  economy   earned/day 13.1, spent/day 10.8, coins at end 311, energy avg 50, cave runs 6.8

[average] story finished 300/300, last day avg 113, fights 3525
  rival     first-try  all tries  seconds  hp left  skill sum
  ipsae      94.3%      94.0%     15.4    55.1%     108
  sosori     89.0%      86.2%     25.2    47.1%     188
  bulti      79.0%      73.3%     31.3    46.0%     262
  neoul      78.3%      73.9%     35.5    40.2%     330
  cave wins floor 1: 100.0% of 497, floor 2: 100.0% of 451, floor 3: 100.0% of 614, floor 4: 94.8% of 481
  economy   earned/day 13.2, spent/day 11.0, coins at end 310, energy avg 50, cave runs 6.8

[random] story finished 300/300, last day avg 132, fights 12041
  rival     first-try  all tries  seconds  hp left  skill sum
  ipsae      77.0%      75.9%     15.1    44.8%      94
  sosori     25.3%      31.5%     22.5    32.0%     157
  bulti       1.7%      16.2%     24.9    28.6%     211
  neoul       0.0%      12.6%     27.5    26.2%     254
  cave wins floor 1: 100.0% of 2131, floor 2: 100.0% of 1759, floor 3: 91.9% of 1466, floor 4: 59.4% of 1101
  economy   earned/day 15.0, spent/day 8.0, coins at end 989, energy avg 60, cave runs 21.5
```

봇은 사람이 아닙니다. 숫자는 난이도가 뒤로 갈수록 오르는지, 경제가 막히지 않는지 보는 용도입니다.

## 한계

- 실제 브라우저와 휴대전화에서는 아직 확인하지 않았습니다. 화면은 소프트웨어 WebGL2로, 메뉴는 jsdom으로 시험했습니다. 그래서 프레임 속도 값은 적지 않았습니다.
- 메뉴 창(HTML)의 겉모습은 눈으로 확인하지 못했습니다. 대화창·전투 표시·3D 장면은 그림으로 뽑아 확인했습니다.
- 삼각형이 한 프레임에 약 140만 개(그림자 포함)라 오래된 기기에서는 "가볍게"를 권합니다.
- 소리는 브라우저에서 합성되며, 자동 시험에는 들어 있지 않습니다.
- 화면 글자는 한국어만 있습니다.

## Third-party

| 이름 | 쓰임 | 라이선스 |
|---|---|---|
| [three.js](https://www.npmjs.com/package/three) 0.188.0 | 3D 렌더링 (`vendor/three`) | MIT |
| [Pretendard](https://www.npmjs.com/package/pretendard) 1.3.9 | 글꼴 (`vendor/pretendard`) | OFL-1.1 |
| [gl](https://www.npmjs.com/package/gl) 10.0.0-rc.4 | 개발용: 화면 없는 WebGL | BSD-2-Clause |
| [@napi-rs/canvas](https://www.npmjs.com/package/@napi-rs/canvas) 1.2.1 | 개발용: 2D 캔버스 | MIT |
| [jsdom](https://www.npmjs.com/package/jsdom) 31.3.0 | 개발용: DOM 시험 | MIT |

## 라이선스

MIT. `LICENSE`를 보세요.

---

## English

**Four-Light Lighthouse** is a small 3D raising and adventure RPG for the browser, built with three.js and plain ES modules. No build step: run `npm start` (Node 20+) or any static server. three.js is vendored, so it also runs offline.

- One action per day: study four skills, work, explore a cave, rest, or duel. A rival arrives every 28 days; beating all four lights the lighthouse.
- Real-time combat on a four-element wheel: wave > ember > sprout > gale > wave.
- `src/rules` has no three.js import. A seed plus the action log rebuilds a whole game, fights included. `npm run balance` lets bots play hundreds of games.
- All geometry, textures and sounds are generated by code. The interface is in Korean.
- `npm ci && npm test` runs the tests, `npm run drawcalls` counts draw calls, `npm run clip` renders a demo clip (needs ffmpeg).
- Not yet checked in a real browser or on a phone: scenes were tested with an off-screen software WebGL2 renderer and menus with jsdom. No frame rate is claimed.

MIT licence.
