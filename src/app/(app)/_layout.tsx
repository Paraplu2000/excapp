import type { ReactNode } from 'react';
import { Tabs, usePathname } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { UnreadProvider, useUnread } from '../../context/unread';

function HomeIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H5a1 1 0 01-1-1V9.5z"
        stroke={color} strokeWidth={1.8} strokeLinejoin="round"
      />
      <Path
        d="M9 21V13h6v8"
        stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"
      />
    </Svg>
  );
}

function SearchIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="11" cy="11" r="7" stroke={color} strokeWidth={1.8} />
      <Path d="M16.5 16.5L21 21" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

function BookingsIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="4" width="18" height="17" rx="2" stroke={color} strokeWidth={1.8} />
      <Path d="M3 9h18" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M8 2v4M16 2v4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M7 13h2M11 13h2M15 13h2M7 17h2M11 17h2" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

function MessagesIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2v10z"
        stroke={color} strokeWidth={1.8} strokeLinejoin="round"
      />
    </Svg>
  );
}

function ProfileIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="8" r="4" stroke={color} strokeWidth={1.8} />
      <Path
        d="M4 20c0-4 3.6-7 8-7s8 3 8 7"
        stroke={color} strokeWidth={1.8} strokeLinecap="round"
      />
    </Svg>
  );
}

function EventsIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="5" width="18" height="16" rx="2.5" stroke={color} strokeWidth={1.8} />
      <Path d="M3 9.5h18" stroke={color} strokeWidth={1.8} />
      <Path d="M8 3v4M16 3v4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Circle cx="12" cy="15" r="1.6" fill={color} />
    </Svg>
  );
}

function TabIconWrap({ focused, children }: { focused: boolean; children: ReactNode }) {
  return <View style={focused ? tabS.activeIconWrap : tabS.iconWrap}>{children}</View>;
}

function MessagesTabIcon({ color, size, focused }: { color: string; size: number; focused: boolean }) {
  const { unreadMessages } = useUnread();
  return (
    <View>
      <MessagesIcon color={color} size={size} />
      {unreadMessages > 0 && !focused && (
        <View style={{
          position: 'absolute', top: -2, right: -3,
          width: 8, height: 8, borderRadius: 4,
          backgroundColor: '#208AEF', borderWidth: 1.5, borderColor: '#FFFFFF',
        }} />
      )}
    </View>
  );
}

const ACTIVE_PILL = '#111827';

function AppLayoutInner() {
  const insets = useSafeAreaInsets();
  const tabH = 52 + insets.bottom;
  // An open conversation is a hidden route, so highlight the Messages tab manually
  const inChannel = usePathname().startsWith('/channel');

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#EBEBEB',
          borderTopWidth: 1,
          elevation: 0,
          shadowOpacity: 0,
          height: tabH,
          paddingBottom: insets.bottom + 4,
          paddingTop: 6,
        },
        tabBarActiveTintColor: '#111111',
        tabBarInactiveTintColor: '#CCCCCC',
        tabBarLabelStyle: {
          fontSize: 9,
          fontWeight: '600',
          marginTop: 1,
          fontFamily: 'Inter_600SemiBold',
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused}>
              <HomeIcon color={focused ? '#FFFFFF' : (color as string)} size={20} />
            </TabIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="discover"
        options={{
          title: 'Discover',
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused}>
              <SearchIcon color={focused ? '#FFFFFF' : (color as string)} size={20} />
            </TabIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: 'Bookings',
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused}>
              <BookingsIcon color={focused ? '#FFFFFF' : (color as string)} size={20} />
            </TabIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Messages',
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused || inChannel}>
              <MessagesTabIcon color={focused || inChannel ? '#FFFFFF' : (color as string)} size={20} focused={focused || inChannel} />
            </TabIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused}>
              <ProfileIcon color={focused ? '#FFFFFF' : (color as string)} size={20} />
            </TabIconWrap>
          ),
        }}
      />
      <Tabs.Screen name="professional/[id]" options={{ href: null }} />
      <Tabs.Screen name="booking/[id]" options={{ href: null }} />
      <Tabs.Screen name="channel/[id]" options={{ href: null }} />
      <Tabs.Screen name="new-message" options={{ href: null }} />
    </Tabs>
  );
}

const tabS = StyleSheet.create({
  iconWrap: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  activeIconWrap: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: ACTIVE_PILL },
});

export default function AppLayout() {
  return (
    <UnreadProvider>
      <AppLayoutInner />
    </UnreadProvider>
  );
}
