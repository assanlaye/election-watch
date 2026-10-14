import { View } from "react-native";
import { Tabs } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { useThemeColors } from "@/hooks/useThemeColors";

export default function TabsLayout() {
  const { colors } = useThemeColors();

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.card }}>
        <AppHeader />
      </SafeAreaView>

      <View className="flex-1">
        <Tabs
          tabBar={() => null}
          screenOptions={{
            headerShown: false,
          }}
        >
          <Tabs.Screen name="home" />
          <Tabs.Screen name="candidates" />
          <Tabs.Screen name="results" />
          <Tabs.Screen name="parties" />
          <Tabs.Screen
            name="announcements"
            options={{ href: null }}
          />
          <Tabs.Screen name="faq" options={{ href: null }} />
          <Tabs.Screen name="about" options={{ href: null }} />
        </Tabs>

        <BottomNav />
      </View>
    </View>
  );
}
