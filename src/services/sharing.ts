import { captureRef } from "react-native-view-shot";
import { Platform } from "react-native";
import * as Sharing from "expo-sharing";
import * as MediaLibrary from "expo-media-library";

/** 성적표 카드 비율 — 스토리 9:16, 피드 4:5. */
export const shareSizes = {
  story: { width: 1080, height: 1920, label: "스토리 9:16" },
  feed: { width: 1080, height: 1350, label: "피드 4:5" },
} as const;
export type ShareRatio = keyof typeof shareSizes;

/**
 * 카드 전용 뷰를 PNG로 렌더링한다.
 * 화면 밖(offscreen) 뷰도 잡을 수 있게 화면에 실제로 그린 뒤 호출한다.
 */
export async function captureCard(
  ref: React.RefObject<unknown>,
  ratio: ShareRatio,
): Promise<string> {
  if (!canCaptureCard()) throw new SharePreviewUnsupported();
  const { width, height } = shareSizes[ratio];
  return captureRef(ref as never, {
    format: "png",
    quality: 1,
    width,
    height,
    result: "tmpfile",
  });
}

/** 웹 미리보기는 뷰 캡처(react-native-view-shot)를 지원하지 않는다. */
export const sharePreviewNote =
  "이 웹 미리보기에서는 카드 이미지 저장·공유가 지원되지 않아요. 앱에서 이용해 주세요.";

export class SharePreviewUnsupported extends Error {
  constructor() {
    super("share-preview-unsupported");
    this.name = "SharePreviewUnsupported";
  }
}

export function canCaptureCard() {
  return Platform.OS !== "web";
}

export async function canShare() {
  try {
    return await Sharing.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function shareImage(uri: string) {
  if (!(await canShare())) throw new Error("공유를 지원하지 않는 기기예요.");
  await Sharing.shareAsync(uri, {
    mimeType: "image/png",
    dialogTitle: "게으름 성적표 공유",
    UTI: "public.png",
  });
}

// 이 Expo 모듈은 Android 12L까지 저장 시 WRITE_EXTERNAL_STORAGE를 검사한다.
const noWritePrompt = () => Platform.OS === "android" && Number(Platform.Version) >= 33;

export async function canSaveToLibrary() {
  if (noWritePrompt()) return true;
  try {
    const permission = await MediaLibrary.getPermissionsAsync(true, []);
    return permission.granted || permission.canAskAgain;
  } catch {
    return false;
  }
}

/** 사진 저장은 사용자가 명시적으로 고를 때만 권한을 요청한다. */
export async function saveImageToLibrary(uri: string) {
  if (!noWritePrompt()) {
    const permission = await MediaLibrary.requestPermissionsAsync(true, []);
    if (!permission.granted) throw new Error("사진 저장 권한이 필요해요.");
  }
  await MediaLibrary.saveToLibraryAsync(uri);
}
