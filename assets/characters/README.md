# 캐릭터 이미지 자리 (18장)

아직 이미지가 없어서 앱은 이모지(`src/content/characters.ts`의 `icon`)로 그립니다.
GPT로 귀여운 SD 캐릭터를 그린 뒤 이 폴더에 넣고 `src/content/characterImages.ts`의
주석만 풀면 홈·전화·집중·성적표 화면이 한 번에 이미지로 바뀝니다.

## 파일 이름 (정확히 이 이름으로)

| 캐릭터 | 평온 `calm` | 조급 `urgent` | 광기 `frenzy` |
|---|---|---|---|
| 엄마 `mom` | `mom_calm.jpg` | `mom_urgent.jpg` | `mom_frenzy.jpg` |
| 지도교수님 `professor` | `professor_calm.jpg` | `professor_urgent.jpg` | `professor_frenzy.jpg` |
| 팀장님 `boss` | `boss_calm.jpg` | `boss_urgent.jpg` | `boss_frenzy.jpg` |
| 헬스장 관장님 `coach` | `coach_calm.jpg` | `coach_urgent.jpg` | `coach_frenzy.jpg` |
| 결벽증 룸메 `roommate` | `roommate_calm.jpg` | `roommate_urgent.jpg` | `roommate_frenzy.jpg` |
| 전 애인 `ex` | `ex_calm.jpg` | `ex_urgent.jpg` | `ex_frenzy.jpg` |

## 규격

- 1024×1024 JPG(정사각), 장당 200KB 이하 권장 → 18장 합계 3MB 이내
- 얼굴이 중앙에 오게. 화면에서 56~160px 원형/둥근 사각으로 잘려 보입니다.
- 배경은 단색 계열(투명 PNG는 필요 없음)
- 기존 `work/jebal-assets/characters/opt/`에 실사풍 18장이 있지만 사용하지 않습니다.
  (그 세트의 `trainer_*`는 이 앱의 `coach_*` 자리입니다.)
