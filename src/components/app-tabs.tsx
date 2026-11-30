import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function AppTabs() {
  const insets = useSafeAreaInsets();
  const activeColor = '#ffffff';
  const inactiveColor = '#8e8e8e';
  const backgroundColor = '#121212';
  const bottomInset = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarActiveTintColor: activeColor,
        tabBarInactiveTintColor: inactiveColor,
        tabBarStyle: {
          backgroundColor,
          borderTopColor: '#242424',
          borderTopWidth: 1,
          height: 54 + bottomInset,
          paddingTop: 8,
          paddingBottom: bottomInset,
        },
        tabBarItemStyle: {
          justifyContent: 'center',
          alignItems: 'center',
        },
      }}
    >
      {/* 1. Home Tab (index.tsx) */}
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarAccessibilityLabel: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={26}
              color={color}
            />
          ),
        }}
      />

      {/* 2. Badges Tab (badges.tsx) */}
      <Tabs.Screen
        name="badges"
        options={{
          title: 'Badges',
          tabBarAccessibilityLabel: 'Badges',
          tabBarIcon: ({ color, focused }) => (
            <MaterialCommunityIcons
              name={focused ? 'shield-star' : 'shield-star-outline'}
              size={28}
              color={color}
            />
          ),
        }}
      />

      {/* 3. AI Tab (AI.tsx) */}
      <Tabs.Screen
        name="AI"
        options={{
          title: 'AI',
          tabBarAccessibilityLabel: 'AI',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'chatbox-ellipses' : 'chatbox-ellipses-outline'}
              size={26}
              color={color}
            />
          ),
        }}
      />

      {/* 4. Courses Tab (courses.tsx) */}
      <Tabs.Screen
        name="courses"
        options={{
          title: 'Courses',
          tabBarAccessibilityLabel: 'Courses',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'book' : 'book-outline'}
              size={26}
              color={color}
            />
          ),
        }}
      />

      {/* 5. Call / About Tab (about.tsx) */}
      <Tabs.Screen
        name="about"
        options={{
          title: 'Call',
          tabBarAccessibilityLabel: 'Call',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'call' : 'call-outline'}
              size={26}
              color={color}
            />
          ),
        }}
      />
    </Tabs>
  );
}

export default AppTabs;