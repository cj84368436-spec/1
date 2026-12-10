# 네이티브 위젯 설정

JS는 `src/services/widget.ts`가 스냅샷을 만들고 `modules/widget-bridge`가 네이티브 저장소에 쓴다.
네이티브 모듈이 없으면(Expo Go·Jest·`expo export`) AsyncStorage에만 저장하고 조용히 넘어간다.

## Android

`plugins/withWidgets.js`가 `expo prebuild` 때 아래를 자동으로 한다.

1. `native-widgets/android/java/...` → `android/app/src/main/java/app/deadline/guide/widget/`
2. `native-widgets/android/res/` → `android/app/src/main/res/`
3. `AndroidManifest.xml`에 `JebalWidgetProvider` receiver 등록

앱의 `WidgetBridge` 모듈이 앱 전용 SharedPreferences `jebal_widget`의 `widget` 키에 JSON을 쓰고 등록된 위젯 ID를 갱신한다. JS의 AsyncStorage 키는 `jebal:widget`이다.

위젯 추가: 홈 화면 길게 누르기 → 위젯 → 제발좀해 → 수치심 위젯.

## iOS

prebuild에서 `plugins/withWidgets.js`가 `@bacons/apple-targets`를 통해 `JebalWidget` 확장 타깃을 만들고 앱에 포함한다. Swift 소스와 Info.plist는 `native-widgets/ios/JebalWidget/`에서 수정한다.

- 앱 번들 ID는 `app.deadline.guide`, 확장 번들 ID는 `app.deadline.guide.JebalWidget`이다. 두 App ID에 `group.app.deadline.guide`를 활성화하고 해당 App Group을 허용하는 프로비저닝 프로필로 서명한다.
- Apple 개발팀 등록 후 EAS `production` 환경에 실제 `APPLE_TEAM_ID`를 설정한다. `app.config.js`가 이를 앱과 위젯 확장의 공통 `ios.appleTeamId`로 적용한다. 값이 없으면 `app.json`에 지정한 값을 따르며 Android 빌드에는 Team ID가 필요 없다. `npx expo config --type public`의 `extra.eas.build.experimental.ios.appExtensions`에서 확장 서명 설정을 확인할 수 있다.
- 로컬 프로젝트 생성은 `npx expo prebuild --no-install`로 확인한다. 네이티브 iOS 컴파일에는 Xcode 16 이상과 CocoaPods 1.16.2 이상이 필요하다.
- 앱에서 할 일을 바꾼 뒤 홈 화면의 위젯이 새 스냅샷을 읽는지 확인한다. 실제 갱신 시각은 WidgetKit이 관리한다.
