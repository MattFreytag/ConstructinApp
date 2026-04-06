import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SettingsStorage, AppSettings, COLOR_THEMES } from '../lib/storage';

const BLUE_DARK = '#0F3460';
const BLUE = '#1A56A0';
const BLUE_MID = '#16427A';

const NAV_ITEMS = [
  { label: 'Quotes', icon: 'document-text', route: '/(tabs)/' },
  { label: 'Invoices', icon: 'receipt', route: '/(tabs)/invoices' },
  { label: 'Schedule', icon: 'calendar', route: '/(tabs)/schedule' },
  { label: 'Accounting', icon: 'bar-chart', route: '/(tabs)/accounting' },
] as const;

export default function HomeScreen() {
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings>({
    businessName: 'Matt Freytag',
    businessType: 'Construction',
    phone: '(423) 504-6127',
    tagline: 'Professional. Reliable. Built Right.',
    colorTheme: 'navy',
  });

  useFocusEffect(useCallback(() => {
    SettingsStorage.get().then(setSettings);
  }, []));

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Top branded section */}
      <SafeAreaView style={[styles.hero, { backgroundColor: COLOR_THEMES[settings.colorTheme].dark }]}>
        <TouchableOpacity style={styles.settingsBtn} onPress={() => router.push('/(tabs)/settings')}>
          <Ionicons name="settings-outline" size={22} color="rgba(255,255,255,0.7)" />
        </TouchableOpacity>
        <View style={styles.heroContent}>
          <View style={styles.logoBox}>
            <Ionicons name="construct" size={48} color="#fff" />
          </View>
          <Text style={styles.businessName}>{settings.businessName}</Text>
          <Text style={styles.businessSub}>{settings.businessType}</Text>
          <View style={[styles.divider, { backgroundColor: COLOR_THEMES[settings.colorTheme].primary }]} />
          <Text style={styles.tagline}>{settings.tagline}</Text>
        </View>
      </SafeAreaView>

      {/* Navigation buttons */}
      <View style={styles.navSection}>
        <View style={styles.navGrid}>
          {NAV_ITEMS.map(item => (
            <TouchableOpacity
              key={item.label}
              style={styles.navCard}
              onPress={() => router.push(item.route)}
              activeOpacity={0.75}>
              <View style={styles.navIconBox}>
                <Ionicons name={item.icon as any} size={30} color={BLUE} />
              </View>
              <Text style={styles.navLabel}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={14} color="#9AA5B4" style={styles.navChevron} />
            </TouchableOpacity>
          ))}
        </View>
      </View>
      <Text style={styles.credit}>Created by - Wicked Wild Productions</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4F8' },

  // Hero
  hero: {
    backgroundColor: BLUE_DARK,
    overflow: 'hidden',
  },
  heroContent: {
    alignItems: 'center',
    paddingTop: 70,
    paddingBottom: 70,
    paddingHorizontal: 24,
  },
  logoBox: {
    width: 90, height: 90, borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  businessName: {
    fontSize: 34, fontWeight: '800', color: '#fff',
    letterSpacing: 0.5, textAlign: 'center',
  },
  businessSub: {
    fontSize: 22, fontWeight: '300', color: '#A8C4E0',
    letterSpacing: 4, textTransform: 'uppercase', marginTop: 2,
  },
  divider: {
    width: 50, height: 2, backgroundColor: '#1A56A0',
    borderRadius: 1, marginVertical: 16,
  },
  tagline: {
    fontSize: 13, color: '#7899B8', letterSpacing: 1.5,
    textTransform: 'uppercase', fontWeight: '500',
  },

  // Nav
  navSection: { flex: 1, padding: 24, paddingTop: 28 },
  navGrid: { gap: 10 },
  navCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', borderRadius: 14, padding: 16,
    shadowColor: '#1A56A0', shadowOpacity: 0.07,
    shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 3,
  },
  navIconBox: {
    width: 48, height: 48, borderRadius: 12,
    backgroundColor: '#E8F0FB',
    alignItems: 'center', justifyContent: 'center',
    marginRight: 14,
  },
  navLabel: { flex: 1, fontSize: 17, fontWeight: '700', color: '#1A2332' },
  navChevron: { marginLeft: 4 },
  settingsBtn: { position: 'absolute', top: 56, right: 20, zIndex: 10, padding: 4 },
  credit: { textAlign: 'center', fontSize: 14, color: '#000', paddingBottom: 28 },
});
