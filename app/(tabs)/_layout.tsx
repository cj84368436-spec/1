import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import { InMainTabs, colors } from "../../src/features/ui";

const destinations = [
  { name: "home", label: "홈", icon: "home-outline", activeIcon: "home" },
  { name: "report", label: "성적표", icon: "stats-chart-outline", activeIcon: "stats-chart" },
  { name: "store", label: "스토어", icon: "bag-handle-outline", activeIcon: "bag-handle" },
] as const;

export default function MainTabs() {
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
          tabBarLabelStyle: { fontSize: 12, lineHeight: 16, fontWeight: "700" },
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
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
      </Tabs>
    </InMainTabs.Provider>
  );
}
