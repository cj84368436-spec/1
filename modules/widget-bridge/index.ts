/**
 * 이 파일은 네이티브 개발 빌드에서만 쓰인다.
 * JS 쪽은 `src/services/widget.ts`가 `requireOptionalNativeModule("WidgetBridge")`로
 * 조용히 찾아 쓰고, 없으면(Expo Go·Jest·export) AsyncStorage 폴백만 남긴다.
 */
import { requireOptionalNativeModule } from "expo-modules-core";

export default requireOptionalNativeModule("WidgetBridge");
