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

## EAS 빌드와 앱 이미지

| 프로필 | 용도 |
|---|---|
| `development` | 개발 클라이언트를 포함한 내부 배포 |
| `preview` | 내부 테스트용 iOS 앱과 설치형 Android APK |
| `production` | 스토어 제출용 iOS 앱과 Android App Bundle |

예를 들어 `eas build --profile preview --platform android`로 내부 테스트 빌드를 만든다. 첫 빌드 전에 EAS 프로젝트를 연결하고 빌드할 플랫폼의 서명 자격 증명을 설정한다. iOS 앱과 확장의 App Group 설정은 [네이티브 위젯 문서](native-widgets/README.md)를 참고한다.

`assets/icon.png`·`assets/adaptive-icon.png`·`assets/splash-icon.png`는 확정된 앱 아이콘(스마트폰 의인화 + 확성기 + 체크 카드)이다. 아래 규격만 지키면 같은 경로에서 파일만 교체하면 된다.

| 파일 | 교체 기준 |
|---|---|
| `assets/icon.png` | 1024×1024, 불투명한 앱 아이콘 |
| `assets/adaptive-icon.png` | 1024×1024, 투명 배경의 Android 전경. 주요 도형은 중앙 안전 영역에 배치(아트 폭 70%). `android.adaptiveIcon.backgroundColor`는 아이콘 바탕색(`#FBFBFB`) |
| `assets/splash-icon.png` | 1024×1024, 투명 배경 스플래시 로고. 배경색과 표시 폭은 `app.json`의 `expo-splash-screen` 설정에서 조정(`#20312F`, 168) |

## 폴더

| 경로 | 역할 |
|---|---|
| `app/` | Expo Router 화면 — 홈, 할 일 등록, 가짜 전화, 집중, 인증, 성적표·공유, 변명, 사채, 복귀 미션, 스토어, 커스텀 캐릭터, 담당 변경 |
| `src/domain/` | 저장 모델(v2)·이관, 행동 집계, 마감 확정, 변명 분류, 대출, 미션, 권한, 주간 지표 |
| `src/features/` | 화면 조각 — 캐릭터 아바타, 홈 걷는 캐릭터 무대(`WalkingCharacterStage`), 3초 양심 체크, 공유 카드 |
| `src/content/` | 대사·미션·주간 한줄평·상품 문구 (화면과 분리) |
| `src/services/` | 저장소, 알림, 수명주기, 위젯 스냅샷, RevenueCat, PNG 저장·공유 |
| `modules/widget-bridge/` | 위젯 스냅샷을 네이티브 저장소로 넘기는 로컬 Expo 모듈 |
| `native-widgets/` | iOS WidgetKit·Android AppWidget 소스 및 prebuild 설정 |
| `docs/` | 이용약관·개인정보처리방침 |

## 저장 형식

- `jebal:v2` 하나를 쓴다. 앱을 열 때 `jebal:v2`가 없고 `jebal:v1`이 있으면 자동 이관한다(할 일·완료·집중 세션·이탈 횟수 보존).
- 이관 시각(`judgedFrom`) 이전에 지나간 마감은 기록만 남기고 연속 실패에 넣지 않는다.
- 행동은 `actionId`로 한 번만 쌓인다 — 알림 재탭·버튼 연타·앱 재시작에도 중복 집계되지 않는다.

## 출시 전 남은 설정

1. **RevenueCat** 환경에 iOS용 공개 SDK 키 `EXPO_PUBLIC_REVENUECAT_IOS_KEY`와 Android용 `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`를 설정한다. 단일 플랫폼의 기존 `EXPO_PUBLIC_REVENUECAT_API_KEY`도 지원한다. 스토어 콘솔에 아래 상품을 등록한다.
   - 구독: `jebal_pro_monthly`, `jebal_pro_yearly` → entitlement `pro`
   - 단건: `jebal_pack_boss`, `jebal_pack_coach`, `jebal_pack_roommate`, `jebal_pack_ex` → 각 `pack_*` entitlement
2. **위젯**은 prebuild 때 자동으로 포함된다. 서명된 내부 테스트 빌드에서 위젯 추가·갱신·딥링크를 확인한다.
3. **약관·방침**은 [개인정보처리방침](docs/privacy.html)과 [이용약관](docs/terms.html)으로 제공한다. 정책 변경 시 같은 폴더의 원문 Markdown과 HTML을 함께 갱신한다. GitHub Pages는 `gh-pages` 브랜치 루트를 서비스한다. 웹 앱을 다시 배포할 때에는 배포 전에 `cp docs/{privacy,terms}.html dist/`로 두 문서를 웹 내보내기 결과에 포함한다.
4. **알림 권한 문구·아이콘**: 스토어 제출용 아이콘·스플래시와 Android 정확한 알람 권한 안내를 확인한다.

### Android 화면 위 잔소리 출시 점검

- Android 8 이상 전용입니다. 홈에서 직접 시작한 할 일 한 개만 표시합니다. 웹은 페이지 안에서만 미리 봅니다. 사용자 사진은 Android 오버레이에 전달하지 않고 선택한 말투의 기본 그림을 씁니다.
- 기존에 생성한 android 폴더가 있다면 수동 변경 사항을 먼저 보관하고 깨끗한 체크아웃에서 prebuild합니다. 최종 병합 매니페스트에 SYSTEM_ALERT_WINDOW 제거 지시가 없는지, CompanionService와 FOREGROUND_SERVICE_SPECIAL_USE가 선언됐는지 확인합니다.
- Play Console에서 specialUse 사용 목적과 중단 시 영향, 사용자 시작·종료 동작을 담은 실기기 동영상을 준비하고 심사 결과를 확인합니다. 정책 페이지는 스토어와 함께 갱신합니다.
- 실기기에서 권한 거절·허용 후 재시작, 다른 앱으로 이동, 드래그, × 및 알림 종료, 잠금·해제, 방해금지, 집중 종료, 할 일 완료·삭제, 구독 만료, 최근 앱에서 제거와 절전 모드를 점검합니다. OEM 절전이나 보안 화면에서 표시가 제한될 수 있습니다. 강제 종료 뒤 자동 재시작하지 않습니다.

### Android QA 전용 기록

qa/build.sh에서만 EXPO_PUBLIC_QA_METRICS=1을 지정합니다. 기기 안에 첫 도달 일자만 기록하며 QA funnel 로그에는 단계 이름만 표시합니다. open, onboard, success, preview, offer, checkout, entitled, cancel, failed와 첫 실행 기준 다음 날(d1)·7일 뒤(d7)의 실행을 구분합니다. 결제 권한 획득은 매출 확정이 아닙니다. 제목, 사진, 금액, 사용자 ID를 받지 않고 서버로 전송하지 않습니다. 앱 데이터 초기화 시 삭제합니다. 실제 유료 전환은 스토어 매출과 별도 검증해야 합니다.
