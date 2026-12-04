# 캐릭터 이미지 자리 (18장)

아직 이미지가 없어서 앱은 이모지(`src/content/characters.ts`의 `icon`)로 그립니다.
GPT로 귀여운 SD 캐릭터를 그린 뒤 이 폴더에 넣고 `src/content/characterImages.ts`의
주석만 풀면 홈·전화·집중·성적표 화면이 한 번에 이미지로 바뀝니다.

## 파일 이름 (정확히 이 이름으로)

| 캐릭터 | 평온 `calm` | 조급 `urgent` | 광기 `frenzy` |
|---|---|---|---|
| 엄마 `mom` | `mom_calm.png` | `mom_urgent.png` | `mom_frenzy.png` |
| 지도교수님 `professor` | `professor_calm.png` | `professor_urgent.png` | `professor_frenzy.png` |
| 팀장님 `boss` | `boss_calm.png` | `boss_urgent.png` | `boss_frenzy.png` |
| 헬스장 관장님 `coach` | `coach_calm.png` | `coach_urgent.png` | `coach_frenzy.png` |
| 결벽증 룸메 `roommate` | `roommate_calm.png` | `roommate_urgent.png` | `roommate_frenzy.png` |
| 전 애인 `ex` | `ex_calm.png` | `ex_urgent.png` | `ex_frenzy.png` |

JPG로 넣어도 됩니다. 그때는 `characterImages.ts`의 require 경로만 `.jpg`로 맞춰 주세요.

## 규격

- **전신**으로 그립니다. 홈 화면 위쪽 무대에서 캐릭터가 이 이미지 그대로 서서 좌우로
  걸어 다니기 때문에, 다리와 발끝까지 다 들어와야 합니다(예: 1024×1536 세로).
- 배경은 **투명 PNG** 권장. 흰 배경 JPG도 무대 위에서 그대로 보입니다.
  (원형으로 잘라 보지 않으므로 모서리를 둥글게 딸 필요 없습니다.)
- 얼굴은 위쪽 1/3에 오게. 전화·집중·성적표의 작은 아바타(56~160px)도 같은 파일을
  쓰므로, 작게 줄여도 누구인지 알아볼 수 있어야 합니다.
- 장당 200KB 이하 권장 → 18장 합계 5MB 이내.
- 평온/조급/광기 세 장은 같은 포즈·같은 구도로 그리고 표정과 소품만 바꾸면
  단계가 바뀔 때 캐릭터가 튀지 않습니다.
- 기존 `work/jebal-assets/characters/opt/`에 실사풍 18장이 있지만 사용하지 않습니다.
  (그 세트의 `trainer_*`는 이 앱의 `coach_*` 자리입니다.)

세로형 기본 캐릭터는 정사각 아바타 안에 전체 이미지가 들어가도록 표시한다. 얼굴이 위에 있는 전신 일러스트도 상단이 보인다. 직접 촬영한 커스텀 프로필은 기존처럼 정사각으로 채운다.
