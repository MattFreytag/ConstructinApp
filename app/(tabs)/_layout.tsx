import { Stack, useRouter } from 'expo-router';
import React from 'react';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function ScreenLayout() {
  const router = useRouter();

  const homeButton = (
    <TouchableOpacity onPress={() => router.dismissAll()} style={{ paddingLeft: 16 }}>
      <Ionicons name="home" size={22} color="#fff" />
    </TouchableOpacity>
  );

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#0F3460' },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold', fontSize: 18 },
        headerLeft: () => homeButton,
        headerBackVisible: false,
        gestureEnabled: false,
      }}>
      <Stack.Screen name="index" options={{ title: 'Quotes' }} />
      <Stack.Screen name="invoices" options={{ title: 'Invoices' }} />
      <Stack.Screen name="schedule" options={{ title: 'Schedule' }} />
      <Stack.Screen name="accounting" options={{ title: 'Accounting' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
    </Stack>
  );
}
