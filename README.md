# 제발좀해 (Phase 2)

마감 10분 전에 담당 캐릭터가 전화하는 할 일 앱. Phase 1의 할 일·집중·완료 인증 위에 재미·리텐션·수익화 기능을 얹었다.

## 실행

```bash
npm install
npm test              # 도메인·화면 테스트
npx tsc --noEmit
npx expo export --platform ios
npx expo export --platform android
```

## 폴더

| 경로 | 역할 |
|---|---|
| `app/` | Expo Router 화면 — 홈, 할 일 등록, 가짜 전화, 집중, 인증, 성적표·공유, 변명, 사채, 복귀 미션, 스토어, 커스텀 캐릭터, 담당 변경 |
| `src/domain/` | 저장 모델(v2)·이관, 행동 집계, 마감 확정, 변명 분류, 대출, 미션, 권한, 주간 지표 |
| `src/features/` | 화면 조각 — 캐릭터 아바타, 홈 걷는 캐릭터 무대(`WalkingCharacterStage`), 3초 양심 체크, 공유 카드 |
| `src/content/` | 대사·미션·주간 한줄평·상품 문구 (화면과 분리) |
| `src/services/` | 저장소, 알림, 수명주기, 위젯 스냅샷, RevenueCat, PNG 저장·공유 |
| `modules/widget-bridge/` | 위젯 스냅샷을 네이티브 저장소로 넘기는 로컬 Expo 모듈 |
| `native-widgets/` | iOS WidgetKit·Android AppWidget 소스 (config plugin이 prebuild 뒤 복사) |
| `docs/` | 이용약관·개인정보처리방침 |

## 저장 형식

- `jebal:v2` 하나를 쓴다. 앱을 열 때 `jebal:v2`가 없고 `jebal:v1`이 있으면 자동 이관한다(할 일·완료·집중 세션·이탈 횟수 보존).
- 이관 시각(`judgedFrom`) 이전에 지나간 마감은 기록만 남기고 연속 실패에 넣지 않는다.
- 행동은 `actionId`로 한 번만 쌓인다 — 알림 재탭·버튼 연타·앱 재시작에도 중복 집계되지 않는다.

## 출시 전 남은 설정

1. **RevenueCat**: `EXPO_PUBLIC_REVENUECAT_API_KEY`를 넣고, 스토어 콘솔에 아래 상품을 같은 ID로 등록한다.
   - 구독: `jebal_pro_monthly`, `jebal_pro_yearly` → entitlement `pro`
   - 단건: `jebal_pack_boss`, `jebal_pack_coach`, `jebal_pack_roommate`, `jebal_pack_ex` → 각 `pack_*` entitlement
2. **위젯**: `npx expo prebuild` 뒤 Xcode에서 Widget Extension 타깃을 한 번 추가한다(`native-widgets/README.md`).
3. **약관·방침**: `src/content/store.ts`의 `legalLinks`를 배포 도메인 주소로 바꾼다.
4. **알림 권한 문구·아이콘**: 스토어 제출용 아이콘·스플래시와 Android 정확한 알람 권한 안내를 확인한다.
