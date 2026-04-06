import React, { useCallback, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, Modal, TextInput, ScrollView, Dimensions, Platform,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Contacts from 'expo-contacts';
import { Storage, Job, newId, SettingsStorage } from '../../lib/storage';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const BLUE = '#1A56A0';
const BLUE_DARK = '#0F3460';
const BLUE_LIGHT = '#E8F0FB';
const BG = '#F0F4F8';
const GREEN = '#2E9E6B';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function localToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function toDateStr(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function fmtDateLong(d: string) {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
}

// "HH:MM" → "9:00 AM"
function fmtTime(t: string) {
  const [h, m] = t.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${period}`;
}

// Date object → "HH:MM"
function dateToTimeStr(d: Date) {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// "HH:MM" → Date object (today's date, just for the picker)
function timeStrToDate(t: string): Date {
  const [h, m] = t.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}

function buildCalendarDays(year: number, month: number): { day: number; dateStr: string }[] {
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: { day: number; dateStr: string }[] = [];
  for (let i = 0; i < firstDow; i++) cells.push({ day: 0, dateStr: '' });
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, dateStr: toDateStr(year, month, d) });
  }
  return cells;
}

function formatPhone(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  digits = digits.slice(0, 10);
  if (digits.length <= 3) return digits.length ? `(${digits}` : '';
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

const NOTIFY_OPTIONS = [
  { label: 'At job time', value: 0 },
  { label: '30 min before', value: 30 },
  { label: '1 hour before', value: 60 },
  { label: '2 hours before', value: 120 },
  { label: 'Day before (9 AM)', value: 1440 },
];

function emptyJob(date: string): Omit<Job, 'id'> {
  return { customerName: '', customerPhone: '', title: '', date, time: undefined, notes: '', notifyBefore: undefined };
}

export default function ScheduleScreen() {
  const today = localToday();
  const todayDate = new Date();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [calYear, setCalYear] = useState(todayDate.getFullYear());
  const [calMonth, setCalMonth] = useState(todayDate.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState(emptyJob(today));
  const [editId, setEditId] = useState<string | null>(null);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [customNotify, setCustomNotify] = useState('');
  const [customUnit, setCustomUnit] = useState<'minutes' | 'hours'>('minutes');
  const [contactSuggestions, setContactSuggestions] = useState<Contacts.Contact[]>([]);
  const [allContacts, setAllContacts] = useState<Contacts.Contact[]>([]);
  const contactsLoaded = useRef(false);

  async function handleNameChange(text: string) {
    setForm(f => ({ ...f, customerName: text }));
    if (!text.trim()) { setContactSuggestions([]); return; }
    let contacts = allContacts;
    if (!contactsLoaded.current) {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status !== 'granted') return;
      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
      });
      contactsLoaded.current = true;
      setAllContacts(data);
      contacts = data;
    }
    const lower = text.toLowerCase();
    const matches = contacts
      .filter(c => {
        const name = [c.firstName, c.lastName].filter(Boolean).join(' ') || c.name || '';
        return name.toLowerCase().includes(lower);
      })
      .slice(0, 5);
    setContactSuggestions(matches);
  }

  function selectSuggestion(contact: Contacts.Contact) {
    const phone = contact.phoneNumbers?.[0]?.number ?? '';
    const name = [contact.firstName, contact.lastName].filter(Boolean).join(' ') || contact.name || '';
    setForm(f => ({ ...f, customerName: name, customerPhone: formatPhone(phone) }));
    setContactSuggestions([]);
  }

  useFocusEffect(useCallback(() => {
    Storage.getJobs().then(setJobs);
    SettingsStorage.get().then(s => setNotificationsEnabled(s.notificationsEnabled));
  }, []));

  const jobDates = new Set(jobs.map(j => j.date));

  const selectedJobs = jobs
    .filter(j => j.date === selectedDate)
    .sort((a, b) => {
      if (!a.time && !b.time) return 0;
      if (!a.time) return 1;
      if (!b.time) return -1;
      return a.time.localeCompare(b.time);
    });

  function prevMonth() {
    if (calMonth === 0) { setCalYear(y => y - 1); setCalMonth(11); }
    else setCalMonth(m => m - 1);
  }

  function nextMonth() {
    if (calMonth === 11) { setCalYear(y => y + 1); setCalMonth(0); }
    else setCalMonth(m => m + 1);
  }

  async function scheduleNotification(job: Job): Promise<string | undefined> {
    if (!notificationsEnabled || job.notifyBefore === undefined || !job.time) return undefined;
    const [y, m, d] = job.date.split('-').map(Number);
    const [h, min] = job.time.split(':').map(Number);
    let triggerDate = new Date(y, m - 1, d, h, min, 0);
    if (job.notifyBefore === 1440) {
      triggerDate = new Date(y, m - 1, d - 1, 9, 0, 0);
    } else {
      triggerDate = new Date(triggerDate.getTime() - job.notifyBefore * 60 * 1000);
    }
    if (triggerDate <= new Date()) return undefined;
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: job.title,
        body: job.customerName ? `Customer: ${job.customerName}` : 'Upcoming job',
      },
      trigger: triggerDate,
    });
  }

  async function cancelNotification(job: Job) {
    if (job.notificationId) {
      await Notifications.cancelScheduledNotificationAsync(job.notificationId);
    }
  }

  async function save() {
    if (!form.title.trim()) { Alert.alert('Job title is required'); return; }
    if (!form.date) { Alert.alert('Date is required'); return; }
    const all = await Storage.getJobs();
    let updated: Job[];
    if (editId) {
      const existing = all.find(j => j.id === editId);
      if (existing) await cancelNotification(existing);
      const notificationId = await scheduleNotification({ id: editId, ...form });
      updated = all.map(j => j.id === editId ? { ...j, ...form, notificationId } : j);
    } else {
      const id = newId();
      const notificationId = await scheduleNotification({ id, ...form });
      updated = [...all, { id, ...form, notificationId }];
    }
    await Storage.saveJobs(updated);
    setJobs(updated);
    setModalVisible(false);
  }

  async function pickContact() {
    const { status } = await Contacts.requestPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission needed', 'Please allow access to contacts in your iPhone settings.'); return; }
    const contact = await Contacts.presentContactPickerAsync();
    if (!contact) return;
    const phone = contact.phoneNumbers?.[0]?.number ?? '';
    const name = [contact.firstName, contact.lastName].filter(Boolean).join(' ') || contact.name || '';
    setForm(f => ({ ...f, customerName: name || f.customerName, customerPhone: formatPhone(phone) }));
  }

  function openNew() {
    setForm(emptyJob(selectedDate));
    setEditId(null);
    setShowTimePicker(false);
    setCustomNotify('');
    setCustomUnit('minutes');
    setContactSuggestions([]);
    setModalVisible(true);
  }

  function openEdit(j: Job) {
    setForm({ customerName: j.customerName, customerPhone: j.customerPhone ?? '', title: j.title, date: j.date, time: j.time, notes: j.notes, notifyBefore: j.notifyBefore });
    setEditId(j.id);
    setShowTimePicker(false);
    setCustomNotify('');
    setCustomUnit('minutes');
    setContactSuggestions([]);
    setModalVisible(true);
  }

  async function deleteJob(id: string) {
    Alert.alert('Delete Job', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          const all = await Storage.getJobs();
          const job = all.find(j => j.id === id);
          if (job) await cancelNotification(job);
          const updated = all.filter(j => j.id !== id);
          await Storage.saveJobs(updated);
          setJobs(updated);
        },
      },
    ]);
  }

  function onTimeChange(event: DateTimePickerEvent, date?: Date) {
    if (Platform.OS === 'android') setShowTimePicker(false);
    if (date) setForm(f => ({ ...f, time: dateToTimeStr(date) }));
  }

  const calCells = buildCalendarDays(calYear, calMonth);
  const isSelectedToday = selectedDate === today;
  const isSelectedPast = selectedDate < today;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>

        {/* Calendar Card */}
        <View style={styles.calCard}>
          <View style={styles.monthNav}>
            <TouchableOpacity onPress={prevMonth} style={styles.navBtn}>
              <Ionicons name="chevron-back" size={22} color={BLUE} />
            </TouchableOpacity>
            <Text style={styles.monthTitle}>{MONTH_NAMES[calMonth]} {calYear}</Text>
            <TouchableOpacity onPress={nextMonth} style={styles.navBtn}>
              <Ionicons name="chevron-forward" size={22} color={BLUE} />
            </TouchableOpacity>
          </View>

          <View style={styles.dayLabelsRow}>
            {DAY_LABELS.map(d => (
              <Text key={d} style={styles.dayLabel}>{d}</Text>
            ))}
          </View>

          <View style={styles.calGrid}>
            {calCells.map((cell, i) => {
              if (cell.day === 0) return <View key={`blank-${i}`} style={styles.calCell} />;
              const isToday = cell.dateStr === today;
              const isSelected = cell.dateStr === selectedDate;
              const hasJob = jobDates.has(cell.dateStr);
              return (
                <TouchableOpacity
                  key={cell.dateStr}
                  style={styles.calCell}
                  onPress={() => setSelectedDate(cell.dateStr)}
                  activeOpacity={0.7}>
                  <View style={[
                    styles.calDayInner,
                    isSelected && styles.calDaySelected,
                    isToday && !isSelected && styles.calDayToday,
                  ]}>
                    <Text style={[
                      styles.calDayText,
                      isSelected && styles.calDayTextSelected,
                      isToday && !isSelected && styles.calDayTextToday,
                    ]}>
                      {cell.day}
                    </Text>
                    {hasJob && (
                      <View style={[
                        styles.jobDot,
                        isSelected ? styles.jobDotSelected : styles.jobDotDefault,
                      ]} />
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Selected Date Header */}
        <View style={[styles.selectedHeader, isSelectedToday && styles.selectedHeaderToday]}>
          <Ionicons
            name={isSelectedToday ? 'today' : 'calendar-outline'}
            size={15}
            color={isSelectedToday ? '#fff' : BLUE}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.selectedHeaderText, isSelectedToday && styles.selectedHeaderTextToday]}>
            {isSelectedToday ? 'TODAY — ' : ''}{fmtDateLong(selectedDate)}
          </Text>
        </View>

        {/* Jobs for selected date */}
        {selectedJobs.length === 0 ? (
          <View style={styles.noJobsBox}>
            <Text style={styles.noJobsText}>No jobs scheduled for this day.</Text>
            <Text style={styles.noJobsHint}>Tap + to add one.</Text>
          </View>
        ) : (
          <View style={{ paddingHorizontal: 12 }}>
            {selectedJobs.map(job => (
              <View key={job.id} style={[styles.card, isSelectedPast && !isSelectedToday && styles.cardPast]}>
                <View style={[styles.cardAccent, isSelectedToday ? styles.cardAccentToday : styles.cardAccentDefault]} />
                <TouchableOpacity style={styles.cardBody} onPress={() => openEdit(job)}>
                  <View style={styles.cardTopRow}>
                    <Text style={styles.cardName}>{job.title}</Text>
                    {!!job.time && (
                      <View style={styles.timeBadge}>
                        <Ionicons name="time-outline" size={12} color={BLUE} style={{ marginRight: 3 }} />
                        <Text style={styles.timeBadgeText}>{fmtTime(job.time)}</Text>
                      </View>
                    )}
                  </View>
                  {!!job.customerName && (
                    <View style={styles.cardCustomerRow}>
                      <Ionicons name="person-outline" size={12} color="#9AA5B4" style={{ marginRight: 4 }} />
                      <Text style={styles.cardSub}>{job.customerName}</Text>
                      {!!job.customerPhone && (
                        <>
                          <Text style={[styles.cardSub, { marginHorizontal: 6, color: '#C5D3E0' }]}>·</Text>
                          <Ionicons name="call-outline" size={12} color="#9AA5B4" style={{ marginRight: 3 }} />
                          <Text style={styles.cardSub}>{job.customerPhone}</Text>
                        </>
                      )}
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
        )}
      </ScrollView>

      <TouchableOpacity style={styles.fab} onPress={openNew}>
        <Ionicons name="add" size={30} color="#fff" />
      </TouchableOpacity>

      {/* Job Form Modal */}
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

          <Text style={styles.label}>Time (optional)</Text>
          <View style={styles.timeRow}>
            <TouchableOpacity
              style={[styles.timeBtn, showTimePicker && styles.timeBtnActive]}
              onPress={() => {
                if (!form.time) {
                  const now = new Date();
                  setForm(f => ({ ...f, time: dateToTimeStr(now) }));
                }
                setShowTimePicker(v => !v);
              }}>
              <Ionicons
                name="time-outline"
                size={18}
                color={showTimePicker ? '#fff' : BLUE}
                style={{ marginRight: 8 }}
              />
              <Text style={[styles.timeBtnText, showTimePicker && styles.timeBtnTextActive]}>
                {form.time ? fmtTime(form.time) : 'Set Time'}
              </Text>
            </TouchableOpacity>
            {!!form.time && (
              <TouchableOpacity
                style={styles.timeClear}
                onPress={() => { setForm(f => ({ ...f, time: undefined })); setShowTimePicker(false); }}>
                <Ionicons name="close-circle" size={22} color="#9AA5B4" />
              </TouchableOpacity>
            )}
          </View>

          {showTimePicker && (
            <DateTimePicker
              value={form.time ? timeStrToDate(form.time) : new Date()}
              mode="time"
              display="spinner"
              onChange={onTimeChange}
              textColor="#1A2332"
              style={{ backgroundColor: '#fff', borderRadius: 12, marginTop: 4 }}
            />
          )}

          {notificationsEnabled && (
            <>
              <Text style={styles.label}>Remind Me <Text style={styles.optional}>(optional)</Text></Text>
              {!form.time && (
                <Text style={styles.notifyNote}>Set a time above to enable reminders.</Text>
              )}
              {!!form.time && (
                <>
                  <View style={styles.notifyOptions}>
                    {NOTIFY_OPTIONS.map(opt => (
                      <TouchableOpacity
                        key={opt.value}
                        style={[styles.notifyOption, form.notifyBefore === opt.value && styles.notifyOptionActive]}
                        onPress={() => {
                          setCustomNotify('');
                          setForm(f => ({ ...f, notifyBefore: f.notifyBefore === opt.value ? undefined : opt.value }));
                        }}>
                        <Text style={[styles.notifyOptionText, form.notifyBefore === opt.value && styles.notifyOptionTextActive]}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.notifyCustomLabel}>Or set custom reminder:</Text>
                  <View style={styles.notifyCustomRow}>
                    <TextInput
                      style={styles.notifyCustomInput}
                      placeholder="e.g. 45"
                      placeholderTextColor="#9AA5B4"
                      value={customNotify}
                      onChangeText={v => {
                        setCustomNotify(v);
                        const num = parseInt(v);
                        if (!isNaN(num) && num > 0) {
                          const mins = customUnit === 'hours' ? num * 60 : num;
                          setForm(f => ({ ...f, notifyBefore: mins }));
                        }
                      }}
                      keyboardType="numeric"
                    />
                    <TouchableOpacity
                      style={[styles.unitBtn, customUnit === 'minutes' && styles.unitBtnActive]}
                      onPress={() => {
                        setCustomUnit('minutes');
                        const num = parseInt(customNotify);
                        if (!isNaN(num) && num > 0) setForm(f => ({ ...f, notifyBefore: num }));
                      }}>
                      <Text style={[styles.unitBtnText, customUnit === 'minutes' && styles.unitBtnTextActive]}>Min</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.unitBtn, customUnit === 'hours' && styles.unitBtnActive]}
                      onPress={() => {
                        setCustomUnit('hours');
                        const num = parseInt(customNotify);
                        if (!isNaN(num) && num > 0) setForm(f => ({ ...f, notifyBefore: num * 60 }));
                      }}>
                      <Text style={[styles.unitBtnText, customUnit === 'hours' && styles.unitBtnTextActive]}>Hours</Text>
                    </TouchableOpacity>
                    {form.notifyBefore !== undefined && (
                      <TouchableOpacity onPress={() => { setCustomNotify(''); setForm(f => ({ ...f, notifyBefore: undefined })); }}>
                        <Ionicons name="close-circle" size={22} color="#9AA5B4" />
                      </TouchableOpacity>
                    )}
                  </View>
                  {form.notifyBefore !== undefined && (
                    <Text style={styles.notifySelected}>
                      Reminder set: {form.notifyBefore === 1440 ? 'Day before at 9 AM' : form.notifyBefore >= 60 ? `${form.notifyBefore / 60} hour${form.notifyBefore / 60 !== 1 ? 's' : ''} before` : `${form.notifyBefore} minutes before`}
                    </Text>
                  )}
                </>
              )}
            </>
          )}

          <Text style={styles.label}>Customer <Text style={styles.optional}>(optional)</Text></Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. John Smith"
            placeholderTextColor="#9AA5B4"
            value={form.customerName}
            onChangeText={handleNameChange}
            autoCapitalize="words"
          />
          {contactSuggestions.length > 0 && (
            <View style={styles.suggestionList}>
              {contactSuggestions.map(contact => {
                const name = [contact.firstName, contact.lastName].filter(Boolean).join(' ') || contact.name || '';
                const phone = contact.phoneNumbers?.[0]?.number ?? '';
                return (
                  <TouchableOpacity key={contact.id} style={styles.suggestionItem} onPress={() => selectSuggestion(contact)}>
                    <Text style={styles.suggestionName}>{name}</Text>
                    {phone ? <Text style={styles.suggestionPhone}>{formatPhone(phone)}</Text> : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <Text style={styles.label}>Phone <Text style={styles.optional}>(optional)</Text></Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 555-867-5309"
            placeholderTextColor="#9AA5B4"
            value={form.customerPhone}
            onChangeText={v => setForm(f => ({ ...f, customerPhone: formatPhone(v) }))}
            keyboardType="phone-pad"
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

const CELL_SIZE = Math.floor((Dimensions.get('window').width - 48) / 7);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG },

  calCard: {
    margin: 12, backgroundColor: '#fff', borderRadius: 16, padding: 12,
    shadowColor: BLUE, shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  navBtn: { padding: 6 },
  monthTitle: { fontSize: 17, fontWeight: '700', color: BLUE_DARK },
  dayLabelsRow: { flexDirection: 'row', marginBottom: 4 },
  dayLabel: { width: CELL_SIZE, textAlign: 'center', fontSize: 11, fontWeight: '700', color: '#9AA5B4', textTransform: 'uppercase' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: { width: CELL_SIZE, alignItems: 'center', marginBottom: 4 },
  calDayInner: {
    width: CELL_SIZE - 4, height: CELL_SIZE - 4,
    borderRadius: (CELL_SIZE - 4) / 2,
    alignItems: 'center', justifyContent: 'center',
  },
  calDaySelected: { backgroundColor: BLUE },
  calDayToday: { backgroundColor: BLUE_LIGHT },
  calDayText: { fontSize: 14, color: '#1A2332', fontWeight: '500' },
  calDayTextSelected: { color: '#fff', fontWeight: '700' },
  calDayTextToday: { color: BLUE, fontWeight: '700' },
  jobDot: { width: 5, height: 5, borderRadius: 3, marginTop: 1 },
  jobDotDefault: { backgroundColor: BLUE },
  jobDotSelected: { backgroundColor: '#fff' },

  selectedHeader: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: BLUE_LIGHT, borderRadius: 8, marginHorizontal: 12,
    paddingHorizontal: 12, paddingVertical: 9, marginBottom: 8,
  },
  selectedHeaderToday: { backgroundColor: BLUE },
  selectedHeaderText: { fontWeight: '700', color: BLUE, fontSize: 13 },
  selectedHeaderTextToday: { color: '#fff' },

  noJobsBox: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 40 },
  noJobsText: { fontSize: 14, color: '#6B7280', fontWeight: '600' },
  noJobsHint: { fontSize: 13, color: '#9AA5B4', marginTop: 4 },

  card: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    borderRadius: 12, marginBottom: 8,
    shadowColor: BLUE, shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 3, overflow: 'hidden',
  },
  cardPast: { opacity: 0.55 },
  cardAccent: { width: 4, alignSelf: 'stretch' },
  cardAccentDefault: { backgroundColor: BLUE },
  cardAccentToday: { backgroundColor: GREEN },
  cardBody: { flex: 1, padding: 14 },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardName: { fontSize: 15, fontWeight: '700', color: '#1A2332', flex: 1 },
  timeBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: BLUE_LIGHT, borderRadius: 6,
    paddingHorizontal: 7, paddingVertical: 3, marginLeft: 8,
  },
  timeBadgeText: { fontSize: 12, fontWeight: '600', color: BLUE },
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

  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginBottom: 6 },
  optional: { fontWeight: '400', color: '#9AA5B4', textTransform: 'none', letterSpacing: 0 },
  contactsBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  contactsBtnText: { color: BLUE, fontSize: 13, fontWeight: '600' },

  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  timeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: BLUE, borderRadius: 10,
    padding: 12, backgroundColor: '#fff',
  },
  timeBtnActive: { backgroundColor: BLUE },
  timeBtnText: { fontSize: 15, color: BLUE, fontWeight: '600' },
  timeBtnTextActive: { color: '#fff' },
  timeClear: { padding: 4 },

  notifyNote: { fontSize: 13, color: '#9AA5B4', fontStyle: 'italic', marginTop: 4 },
  notifyOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  notifyOption: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1.5, borderColor: '#D1DCE8', backgroundColor: '#fff',
  },
  notifyOptionActive: { backgroundColor: BLUE, borderColor: BLUE },
  notifyOptionText: { fontSize: 13, fontWeight: '600', color: '#4A5568' },
  notifyOptionTextActive: { color: '#fff' },
  notifyCustomLabel: { fontSize: 12, color: '#9AA5B4', marginTop: 12, marginBottom: 6 },
  notifyCustomRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  notifyCustomInput: {
    flex: 1, borderWidth: 1.5, borderColor: '#D1DCE8', borderRadius: 10,
    padding: 10, fontSize: 15, backgroundColor: '#fff', color: '#1A2332',
  },
  unitBtn: {
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10,
    borderWidth: 1.5, borderColor: '#D1DCE8', backgroundColor: '#fff',
  },
  unitBtnActive: { backgroundColor: BLUE, borderColor: BLUE },
  unitBtnText: { fontSize: 13, fontWeight: '600', color: '#4A5568' },
  unitBtnTextActive: { color: '#fff' },
  notifySelected: { fontSize: 12, color: BLUE, fontWeight: '600', marginTop: 8, fontStyle: 'italic' },
  suggestionList: {
    backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#D1DCE8',
    borderRadius: 10, marginTop: 2, marginBottom: 4, overflow: 'hidden',
  },
  suggestionItem: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#F0F4F8' },
  suggestionName: { fontSize: 15, fontWeight: '600', color: '#1A2332' },
  suggestionPhone: { fontSize: 13, color: '#9AA5B4', marginTop: 2 },
  saveBtn: {
    backgroundColor: BLUE, borderRadius: 12, padding: 16,
    alignItems: 'center', marginTop: 24,
    shadowColor: BLUE, shadowOpacity: 0.3, shadowRadius: 6, elevation: 4,
  },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
