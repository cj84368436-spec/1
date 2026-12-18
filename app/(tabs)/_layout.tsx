import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { InMainTabs, colors } from "../../src/features/ui";

const destinations = [
  { name: "home", label: "홈", icon: "home-outline", activeIcon: "home" },
  { name: "report", label: "성적표", icon: "stats-chart-outline", activeIcon: "stats-chart" },
  { name: "store", label: "스토어", icon: "bag-handle-outline", activeIcon: "bag-handle" },
] as const;

export default function MainTabs() {
  const insets = useSafeAreaInsets();
  return (
    <InMainTabs.Provider value>
      <Tabs
        initialRouteName="home"
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          tabBarHideOnKeyboard: true,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarLabelPosition: "below-icon",
          // 라벨 상자가 줄어들면 12px 글씨 아래가 잘려서, 줄 높이만큼은 줄지 않게 고정한다.
          tabBarLabelStyle: { fontSize: 12, lineHeight: 18, flexShrink: 0, fontWeight: "700" },
          // 아이콘 24 + 라벨 16이 기본 높이(49)에 눌리지 않도록 여유를 두고, 홈 인디케이터 여백은 그대로 둔다.
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, paddingTop: 6, height: 64 + insets.bottom },
          sceneStyle: { backgroundColor: colors.background },
        }}
      >
        {destinations.map(tab => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: tab.label,
              tabBarAccessibilityLabel: tab.label,
              tabBarButtonTestID: "tab-" + tab.name,
              tabBarIcon: ({ focused, color, size }) => (
                <Ionicons name={focused ? tab.activeIcon : tab.icon} size={Math.min(size, 24)} color={color} />
              ),
            }}
            listeners={({ navigation, route }) => ({
              tabPress: () => {
                // 상세 링크로 열린 탭도 탭바에서 누르면 주간 성적표·전체 스토어로 돌아간다.
                if (route.params && tab.name !== "home") {
                  navigation.dispatch({
                    type: "SET_PARAMS", source: route.key,
                    payload: { params: { view: undefined, taskId: undefined, pack: undefined } },
                  });
                }
              },
            })}
          />
        ))}
        {/* 오늘 해낸 일은 완료·첫 체험 뒤에만 여는 화면이라 탭바에는 내보내지 않는다. */}
        <Tabs.Screen name="today" options={{ href: null, title: "오늘 해낸 일" }} />
      </Tabs>
    </InMainTabs.Provider>
  );
}
