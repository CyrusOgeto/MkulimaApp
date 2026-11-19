import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Icon, Label, NativeTabs } from 'expo-router/native-tabs';
import { useColorScheme } from 'react-native';

export default function AppTabs() {
  const scheme = useColorScheme();
  
  // Dark theme to match the Xbox app look
  const activeColor = '#ffffff';
  const inactiveColor = '#888888';
  const backgroundColor = '#121212';

  return (
    <NativeTabs
      backgroundColor={backgroundColor}
      indicatorColor={backgroundColor}
      labelStyle={{ selected: { color: activeColor } }}
    >
      {/* 1. Home Tab (index.tsx) */}
      <NativeTabs.Trigger name="index">
        <Label>Home</Label>
        <Icon sf="house.fill" drawable="ic_menu_home">
          <Ionicons name="home" size={24} color={activeColor} />
        </Icon>
      </NativeTabs.Trigger>

      {/* 2. Badges Tab (badges.tsx) */}
      <NativeTabs.Trigger name="badges">
        <Label>Badges</Label>
        <Icon sf="rosette" drawable="ic_menu_badges">
          <MaterialCommunityIcons name="shield-star-outline" size={26} color={inactiveColor} />
        </Icon>
      </NativeTabs.Trigger>

      {/* 3. Courses Tab (courses.tsx) */}
      <NativeTabs.Trigger name="courses">
        <Label>Courses</Label>
        <Icon sf="book.fill" drawable="ic_menu_courses">
          <Ionicons name="book-outline" size={24} color={inactiveColor} />
        </Icon>
      </NativeTabs.Trigger>

      {/* 4. Call / About Tab (about.tsx) */}
      <NativeTabs.Trigger name="about">
        <Label>Call</Label>
        <Icon sf="phone.fill" drawable="ic_menu_call">
          <Ionicons name="call-outline" size={24} color={inactiveColor} />
        </Icon>
      </NativeTabs.Trigger>

    </NativeTabs>
  );
}