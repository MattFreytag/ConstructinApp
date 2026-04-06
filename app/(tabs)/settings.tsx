import React, { useCallback, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, Switch,
} from 'react-native';
import * as Notifications from 'expo-notifications';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SettingsStorage, AppSettings, COLOR_THEMES, ColorTheme } from '../../lib/storage';

const BLUE = '#1A56A0';
const BLUE_DARK = '#0F3460';
const BLUE_LIGHT = '#E8F0FB';
const BG = '#F0F4F8';

type Tab = 'business' | 'appearance' | 'integrations' | 'privacy';

const PRIVACY_POLICY = `Privacy Policy
Last updated: April 2026

This app is operated by Matt Freytag Construction for personal business use.

Information We Collect
This app does not collect, transmit, or share any personal information. All data you enter — including customer names, phone numbers, addresses, project descriptions, quotes, and invoices — is stored locally on your device only.

Contacts Access
This app requests access to your iPhone contacts solely to help you fill in customer information when creating quotes and invoices. Contact data is never stored, transmitted, or shared outside of your device.

Data Storage
All app data is stored locally on your device using standard iOS storage. We do not operate any servers or databases. Your data never leaves your device.

Third-Party Sharing
We do not share any data with third parties. We do not use analytics, advertising, or tracking of any kind.

Data Deletion
You can delete any data within the app at any time. Uninstalling the app will remove all locally stored data.

Contact
If you have any questions about this privacy policy, please contact us through the App Store listing.`;

export default function SettingsScreen() {
  const [activeTab, setActiveTab] = useState<Tab>('business');
  const [form, setForm] = useState<AppSettings>({
    businessName: 'Matt Freytag',
    businessType: 'Construction',
    phone: '(423) 504-6127',
    tagline: 'Professional. Reliable. Built Right.',
    colorTheme: 'navy',
    notificationsEnabled: false,
  });

  useFocusEffect(useCallback(() => {
    SettingsStorage.get().then(setForm);
  }, []));

  async function save() {
    await SettingsStorage.save(form);
    Alert.alert('Saved', 'Your settings have been updated.');
  }

  async function toggleNotifications(value: boolean) {
    if (value) {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please allow notifications in your iPhone Settings to enable this feature.');
        return;
      }
    }
    const updated = { ...form, notificationsEnabled: value };
    setForm(updated);
    await SettingsStorage.save(updated);
  }

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>

      {/* Tab bar */}
      <View style={styles.tabBar}>
        {(['business', 'appearance', 'integrations', 'privacy'] as Tab[]).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}>
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'business' ? 'Business' : tab === 'appearance' ? 'Look' : tab === 'integrations' ? 'Features' : 'Privacy'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.body}>

        {activeTab === 'business' && (
          <>
            <Text style={styles.sectionNote}>This information appears on your PDFs and home screen.</Text>

            <Text style={styles.label}>Business Name</Text>
            <TextInput
              style={styles.input}
              value={form.businessName}
              onChangeText={v => setForm(f => ({ ...f, businessName: v }))}
              autoCapitalize="words"
              placeholder="e.g. Matt Freytag"
              placeholderTextColor="#9AA5B4"
            />

            <Text style={styles.label}>Business Type</Text>
            <TextInput
              style={styles.input}
              value={form.businessType}
              onChangeText={v => setForm(f => ({ ...f, businessType: v }))}
              autoCapitalize="words"
              placeholder="e.g. Construction"
              placeholderTextColor="#9AA5B4"
            />

            <Text style={styles.label}>Phone</Text>
            <TextInput
              style={styles.input}
              value={form.phone}
              onChangeText={v => setForm(f => ({ ...f, phone: v }))}
              keyboardType="phone-pad"
              placeholder="e.g. (423) 504-6127"
              placeholderTextColor="#9AA5B4"
            />

            <Text style={styles.label}>Tagline</Text>
            <TextInput
              style={styles.input}
              value={form.tagline}
              onChangeText={v => setForm(f => ({ ...f, tagline: v }))}
              placeholder="e.g. Professional. Reliable. Built Right."
              placeholderTextColor="#9AA5B4"
            />

            <TouchableOpacity style={styles.saveBtn} onPress={save}>
              <Text style={styles.saveBtnText}>Save Settings</Text>
            </TouchableOpacity>
          </>
        )}

        {activeTab === 'appearance' && (
          <>
            <Text style={styles.sectionNote}>Choose a color scheme for your app and PDFs.</Text>

            <View style={styles.swatchGrid}>
              {(Object.entries(COLOR_THEMES) as [ColorTheme, typeof COLOR_THEMES[ColorTheme]][]).map(([key, theme]) => {
                const selected = form.colorTheme === key;
                return (
                  <TouchableOpacity
                    key={key}
                    style={[styles.swatchCard, selected && styles.swatchCardSelected]}
                    onPress={() => setForm(f => ({ ...f, colorTheme: key }))}>
                    <View style={styles.swatchColors}>
                      <View style={[styles.swatchDark, { backgroundColor: theme.dark }]} />
                      <View style={[styles.swatchPrimary, { backgroundColor: theme.primary }]} />
                      <View style={[styles.swatchLight, { backgroundColor: theme.light }]} />
                    </View>
                    <View style={styles.swatchLabel}>
                      <Text style={styles.swatchName}>{theme.name}</Text>
                      {selected && <Ionicons name="checkmark-circle" size={18} color={BLUE} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity style={styles.saveBtn} onPress={save}>
              <Text style={styles.saveBtnText}>Save Settings</Text>
            </TouchableOpacity>
          </>
        )}

        {activeTab === 'integrations' && (
          <>
            <Text style={styles.sectionNote}>Turn features on or off. Notification timing is set per job in the Schedule tab.</Text>

            <View style={styles.toggleCard}>
              <View style={styles.toggleLeft}>
                <Ionicons name="notifications-outline" size={24} color={BLUE} style={{ marginRight: 14 }} />
                <View>
                  <Text style={styles.toggleTitle}>Job Notifications</Text>
                  <Text style={styles.toggleSub}>Get reminded before upcoming jobs</Text>
                </View>
              </View>
              <Switch
                value={form.notificationsEnabled}
                onValueChange={toggleNotifications}
                trackColor={{ false: '#D1DCE8', true: BLUE }}
                thumbColor="#fff"
              />
            </View>
          </>
        )}

        {activeTab === 'privacy' && (
          <>
            <Text style={styles.sectionNote}>This privacy policy is required for App Store submission.</Text>
            <View style={styles.privacyCard}>
              <Text style={styles.privacyText}>{PRIVACY_POLICY}</Text>
            </View>
          </>
        )}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row', backgroundColor: '#fff',
    marginHorizontal: 16, marginTop: 16,
    borderRadius: 12, padding: 4,
    shadowColor: BLUE, shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  tabActive: { backgroundColor: BLUE_DARK },
  tabText: { fontSize: 13, fontWeight: '600', color: '#9AA5B4' },
  tabTextActive: { color: '#fff' },
  body: { padding: 20, paddingBottom: 60 },
  sectionNote: { fontSize: 13, color: '#9AA5B4', marginBottom: 16, lineHeight: 18 },
  label: { fontSize: 13, fontWeight: '700', color: '#4A5568', marginBottom: 6, marginTop: 16, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    borderWidth: 1.5, borderColor: '#D1DCE8', borderRadius: 10,
    padding: 12, fontSize: 15, backgroundColor: '#fff', color: '#1A2332',
  },
  swatchGrid: { gap: 12, marginTop: 8 },
  swatchCard: {
    backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden',
    borderWidth: 2, borderColor: 'transparent',
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  swatchCardSelected: { borderColor: BLUE },
  swatchColors: { flexDirection: 'row', height: 48 },
  swatchDark: { flex: 1 },
  swatchPrimary: { flex: 1 },
  swatchLight: { flex: 1 },
  swatchLabel: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 12,
  },
  swatchName: { fontSize: 15, fontWeight: '600', color: '#1A2332' },
  saveBtn: {
    backgroundColor: BLUE, borderRadius: 12, padding: 16,
    alignItems: 'center', marginTop: 32,
    shadowColor: BLUE, shadowOpacity: 0.3, shadowRadius: 6, elevation: 4,
  },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  toggleCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#fff', borderRadius: 12, padding: 16, marginTop: 8,
    shadowColor: BLUE, shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  toggleLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  toggleTitle: { fontSize: 15, fontWeight: '700', color: '#1A2332' },
  toggleSub: { fontSize: 12, color: '#9AA5B4', marginTop: 2 },
  privacyCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 20,
    shadowColor: BLUE, shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  privacyText: { fontSize: 13, color: '#4A5568', lineHeight: 22 },
});
