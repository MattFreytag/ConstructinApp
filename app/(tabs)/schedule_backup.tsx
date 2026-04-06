import React, { useCallback, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Alert, Modal, TextInput, ScrollView,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Storage, Job, newId } from '../../lib/storage';

const BLUE = '#1A56A0';
const BLUE_DARK = '#0F3460';
const BLUE_LIGHT = '#E8F0FB';
const BG = '#F0F4F8';

function emptyJob(): Omit<Job, 'id'> {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return { customerName: '', title: '', date: today, notes: '' };
}

function groupByDate(jobs: Job[]): { date: string; jobs: Job[] }[] {
  const map: Record<string, Job[]> = {};
  jobs.forEach(j => {
    if (!map[j.date]) map[j.date] = [];
    map[j.date].push(j);
  });
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, jobs]) => ({ date, jobs }));
}

function fmtDate(d: string) {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

function localToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function isToday(d: string) {
  return d === localToday();
}

function isPast(d: string) {
  return d < localToday();
}

export default function ScheduleScreen() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState(emptyJob());
  const [editId, setEditId] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    Storage.getJobs().then(setJobs);
  }, []));

  async function save() {
    if (!form.title.trim()) { Alert.alert('Job title is required'); return; }
    if (!form.date) { Alert.alert('Date is required'); return; }
    const all = await Storage.getJobs();
    let updated: Job[];
    if (editId) {
      updated = all.map(j => j.id === editId ? { ...j, ...form } : j);
    } else {
      updated = [...all, { id: newId(), ...form }];
    }
    await Storage.saveJobs(updated);
    setJobs(updated);
    setModalVisible(false);
  }

  function openNew() {
    setForm(emptyJob());
    setEditId(null);
    setModalVisible(true);
  }

  function openEdit(j: Job) {
    setForm({ customerName: j.customerName, title: j.title, date: j.date, notes: j.notes });
    setEditId(j.id);
    setModalVisible(true);
  }

  async function deleteJob(id: string) {
    Alert.alert('Delete Job', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          const all = await Storage.getJobs();
          const updated = all.filter(j => j.id !== id);
          await Storage.saveJobs(updated);
          setJobs(updated);
        },
      },
    ]);
  }

  const grouped = groupByDate(jobs);

  return (
    <View style={styles.container}>
      <FlatList
        data={grouped}
        keyExtractor={g => g.date}
        contentContainerStyle={{ padding: 12, paddingBottom: 100 }}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={56} color="#C5D3E0" />
            <Text style={styles.emptyTitle}>No Jobs Scheduled</Text>
            <Text style={styles.emptySub}>Tap the + button to add a job to your schedule.</Text>
          </View>
        }
        renderItem={({ item: group }) => {
          const today = isToday(group.date);
          const past = isPast(group.date);
          return (
            <View style={styles.group}>
              <View style={[styles.dateHeader, today && styles.dateHeaderToday]}>
                <Ionicons
                  name={today ? 'today' : 'calendar-outline'}
                  size={14}
                  color={today ? '#fff' : BLUE}
                  style={{ marginRight: 6 }}
                />
                <Text style={[styles.dateHeaderText, today && styles.dateHeaderTextToday]}>
                  {today ? 'TODAY — ' : ''}{fmtDate(group.date)}
                </Text>
              </View>
              {group.jobs.map(job => (
                <View key={job.id} style={[styles.card, past && !today && styles.cardPast]}>
                  <View style={[styles.cardAccent, today ? styles.cardAccentToday : styles.cardAccentDefault]} />
                  <TouchableOpacity style={styles.cardBody} onPress={() => openEdit(job)}>
                    <Text style={styles.cardName}>{job.title}</Text>
                    {!!job.customerName && (
                      <View style={styles.cardCustomerRow}>
                        <Ionicons name="person-outline" size={12} color="#9AA5B4" style={{ marginRight: 4 }} />
                        <Text style={styles.cardSub}>{job.customerName}</Text>
                      </View>
                    )}
                    {!!job.notes && <Text style={styles.cardNotes}>{job.notes}</Text>}
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => deleteJob(job.id)} style={styles.iconBtn}>
                    <Ionicons name="trash-outline" size={20} color="#E05252" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          );
        }}
      />
      <TouchableOpacity style={styles.fab} onPress={openNew}>
        <Ionicons name="add" size={30} color="#fff" />
      </TouchableOpacity>

      <Modal visible={modalVisible} animationType="slide">
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>{editId ? 'Edit Job' : 'New Job'}</Text>
          <TouchableOpacity onPress={() => setModalVisible(false)}>
            <Ionicons name="close" size={26} color="#fff" />
          </TouchableOpacity>
        </View>
        <ScrollView style={{ flex: 1, backgroundColor: BG }} contentContainerStyle={styles.modalBody}>

          <Text style={styles.label}>Job Title</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Roof repair, Drywall install..."
            placeholderTextColor="#9AA5B4"
            value={form.title}
            onChangeText={v => setForm(f => ({ ...f, title: v }))}
          />

          <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
          <TextInput
            style={styles.input}
            placeholder="2025-06-15"
            placeholderTextColor="#9AA5B4"
            value={form.date}
            onChangeText={v => setForm(f => ({ ...f, date: v }))}
            keyboardType="numbers-and-punctuation"
          />

          <Text style={styles.label}>Customer Name (optional)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. John Smith"
            placeholderTextColor="#9AA5B4"
            value={form.customerName}
            onChangeText={v => setForm(f => ({ ...f, customerName: v }))}
            autoCapitalize="words"
          />

          <Text style={styles.label}>Notes</Text>
          <TextInput
            style={[styles.input, { height: 100, textAlignVertical: 'top' }]}
            placeholder="Any notes about this job..."
            placeholderTextColor="#9AA5B4"
            value={form.notes}
            onChangeText={v => setForm(f => ({ ...f, notes: v }))}
            multiline
          />

          <TouchableOpacity style={styles.saveBtn} onPress={save}>
            <Text style={styles.saveBtnText}>Save Job</Text>
          </TouchableOpacity>
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG },
  emptyState: { alignItems: 'center', marginTop: 80, paddingHorizontal: 40 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#4A5568', marginTop: 16 },
  emptySub: { fontSize: 14, color: '#9AA5B4', textAlign: 'center', marginTop: 8, lineHeight: 20 },
  group: { marginBottom: 8 },
  dateHeader: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: BLUE_LIGHT, borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 8, marginBottom: 6,
  },
  dateHeaderToday: { backgroundColor: BLUE },
  dateHeaderText: { fontWeight: '700', color: BLUE, fontSize: 13 },
  dateHeaderTextToday: { color: '#fff' },
  card: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    borderRadius: 12, marginBottom: 6,
    shadowColor: '#1A56A0', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 3, overflow: 'hidden',
  },
  cardPast: { opacity: 0.55 },
  cardAccent: { width: 4, alignSelf: 'stretch' },
  cardAccentDefault: { backgroundColor: BLUE },
  cardAccentToday: { backgroundColor: '#2E9E6B' },
  cardBody: { flex: 1, padding: 14 },
  cardName: { fontSize: 15, fontWeight: '700', color: '#1A2332' },
  cardCustomerRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  cardSub: { fontSize: 13, color: '#6B7280' },
  cardNotes: { fontSize: 13, color: '#9AA5B4', marginTop: 4, fontStyle: 'italic' },
  iconBtn: { padding: 14 },
  fab: {
    position: 'absolute', bottom: 28, right: 24,
    backgroundColor: BLUE, borderRadius: 32, width: 58, height: 58,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: BLUE, shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  modalHeader: {
    backgroundColor: BLUE_DARK, paddingTop: 56, paddingBottom: 18,
    paddingHorizontal: 20, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center',
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#fff' },
  modalBody: { padding: 20, paddingBottom: 60 },
  label: { fontSize: 13, fontWeight: '700', color: '#4A5568', marginBottom: 6, marginTop: 16, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    borderWidth: 1.5, borderColor: '#D1DCE8', borderRadius: 10,
    padding: 12, marginBottom: 4, fontSize: 15, backgroundColor: '#fff', color: '#1A2332',
  },
  saveBtn: {
    backgroundColor: BLUE, borderRadius: 12, padding: 16,
    alignItems: 'center', marginTop: 24,
    shadowColor: BLUE, shadowOpacity: 0.3, shadowRadius: 6, elevation: 4,
  },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
