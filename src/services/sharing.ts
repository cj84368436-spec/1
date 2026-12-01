import { captureRef } from "react-native-view-shot";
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
  const { width, height } = shareSizes[ratio];
  return captureRef(ref as never, {
    format: "png",
    quality: 1,
    width,
    height,
    result: "tmpfile",
  });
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

export async function canSaveToLibrary() {
  try {
    const permission = await MediaLibrary.getPermissionsAsync();
    return permission.granted || permission.canAskAgain;
  } catch {
    return false;
  }
}

/** 사진 저장은 사용자가 명시적으로 고를 때만 권한을 요청한다. */
export async function saveImageToLibrary(uri: string) {
  const permission = await MediaLibrary.requestPermissionsAsync();
  if (!permission.granted) throw new Error("사진 접근 권한이 필요해요.");
  await MediaLibrary.saveToLibraryAsync(uri);
}
