# 네이티브 위젯 설정

JS는 `src/services/widget.ts`가 스냅샷을 만들고 `modules/widget-bridge`가 네이티브 저장소에 쓴다.
네이티브 모듈이 없으면(Expo Go·Jest·`expo export`) AsyncStorage에만 저장하고 조용히 넘어간다.

## Android

`plugins/withWidgets.js`가 `expo prebuild` 때 아래를 자동으로 한다.

1. `native-widgets/android/java/...` → `android/app/src/main/java/app/deadline/guide/widget/`
2. `native-widgets/android/res/` → `android/app/src/main/res/`
3. `AndroidManifest.xml`에 `JebalWidgetProvider` receiver 등록

위젯 추가: 홈 화면 길게 누르기 → 위젯 → 제발좀해 → 수치심 위젯.

## iOS

`plugins/withWidgets.js`가 App Group(`group.app.deadline.guide`) entitlement를 넣고
`native-widgets/ios/JebalWidget`을 `ios/JebalWidget`으로 복사한다.

남은 1회 수동 단계 (Xcode):

1. `npx expo prebuild --platform ios` 실행
2. `ios/*.xcworkspace` 열기
3. File → New → Target → **Widget Extension** 선택, 이름 `JebalWidget`
   - "Include Configuration Intent" 해제
4. `ios/JebalWidget/JebalWidget.swift`·`Info.plist`를 만든 타깃에 넣고 기존 템플릿 파일은 삭제
5. 타깃 Signing & Capabilities에서 **App Groups** 추가 → `group.app.deadline.guide` 체크 (앱 타깃도 동일)
6. 앱 타깃이 만든 위젯 타깃을 Embed하도록 확인 후 빌드

> WidgetKit은 React 화면을 그대로 띄울 수 없어서 작은 JSON 스냅샷만 공유 저장소로 넘긴다.
> 갱신 시각은 iOS가 조절하므로 분 단위 실시간 카운트다운을 약속하지 않는다.
