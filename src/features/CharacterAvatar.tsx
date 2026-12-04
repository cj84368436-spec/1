import { Image, Text } from "react-native";
import type { Stage } from "../domain/types";
import type { CharacterInfo } from "../content/characters";
import { characterImage } from "../content/characterImages";

/**
 * 캐릭터 한 명을 한 단계로 그린다.
 * 커스텀 캐릭터는 사용자가 고른 사진을, 기본 캐릭터는 준비된 이미지를,
 * 이미지가 없으면 이모지로 그린다.
 */
export function CharacterAvatar({
  info,
  stage,
  size = 56,
  face,
}: {
  info: CharacterInfo;
  stage: Stage;
  size?: number;
  /** 이모지 옆에 붙일 표정(예: "👀"). 이미지가 있으면 쓰지 않는다. */
  face?: string;
}) {
  const source = info.photoUri
    ? { uri: info.photoUri }
    : characterImage(info.tone, stage);
  if (source)
    return (
      <Image
        source={source}
        accessibilityLabel={info.name}
        style={{
          width: size,
          height: size,
          borderRadius: info.photoUri ? Math.round(size * 0.3) : 0,
        }}
        resizeMode={info.photoUri ? "cover" : "contain"}
      />
    );
  return (
    <Text style={{ fontSize: Math.round(size * 0.82), lineHeight: size }}>
      {info.icon}
      {face ? " " + face : ""}
    </Text>
  );
}
