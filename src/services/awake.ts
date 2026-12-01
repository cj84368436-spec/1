import { useEffect } from "react";
import {
  activateKeepAwakeAsync,
  deactivateKeepAwake,
} from "expo-keep-awake";

/**
 * 화면이 떠 있는 동안 화면 꺼짐을 막는다(집중 타이머 50분 대비).
 * 네이티브 모듈이 없는 환경(테스트·구형 런타임)에서는 조용히 아무 일도 하지 않는다.
 */
export function useScreenAwake(tag: string) {
  useEffect(() => {
    try {
      void activateKeepAwakeAsync(tag).catch(() => {});
    } catch {
      // 화면 꺼짐 방지는 편의 기능이라 실패해도 타이머는 그대로 돈다.
    }
    return () => {
      try {
        void deactivateKeepAwake(tag).catch(() => {});
      } catch {
        // 무시
      }
    };
  }, [tag]);
}
