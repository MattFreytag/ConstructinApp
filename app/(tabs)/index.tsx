import React, { useCallback, useRef, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Alert, Modal, TextInput, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as Contacts from 'expo-contacts';
import { Storage, Quote, LineItem, newId, calcTotal, getNextInvoiceNumber, SettingsStorage, AppSettings, COLOR_THEMES } from '../../lib/storage';

const BLUE = '#1A56A0';
const BLUE_DARK = '#0F3460';
const BLUE_LIGHT = '#E8F0FB';
const BG = '#F0F4F8';

function emptyItem(): LineItem {
  return { id: newId(), description: '', quantity: 1, unitPrice: 0 };
}

function emptyForm() {
  return { customerName: '', customerPhone: '', customerAddress: '', projectDescription: '', lineItems: [emptyItem()], status: 'draft' as const };
}

function formatPhone(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  digits = digits.slice(0, 10);
  if (digits.length <= 3) return digits.length ? `(${digits}` : '';
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function fmt(n: number) {
  return '$' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function buildHtml(quote: Quote, s: AppSettings): string {
  const theme = COLOR_THEMES[s.colorTheme] ?? COLOR_THEMES.navy;
  const showQty = s.showLineItemQty ?? true;
  const rows = quote.lineItems.map(i => {
    const desc = i.description.replace(/\n/g, '<br>');
    return i.unitPrice === 0
      ? `<tr style="border-bottom:1px solid #eee">
          <td style="padding:10px 8px;font-style:italic;color:#555" colspan="${showQty ? 4 : 2}">${desc}</td>
        </tr>`
      : showQty
      ? `<tr style="border-bottom:1px solid #eee">
          <td style="padding:10px 8px">${desc}</td>
          <td style="padding:10px 8px;text-align:center">${i.quantity > 1 ? i.quantity : ''}</td>
          <td style="padding:10px 8px;text-align:right">${fmt(i.unitPrice)}</td>
          <td style="padding:10px 8px;text-align:right;font-weight:600">${fmt(i.quantity * i.unitPrice)}</td>
        </tr>`
      : `<tr style="border-bottom:1px solid #eee">
          <td style="padding:10px 8px">${desc}</td>
          <td style="padding:10px 8px;text-align:right;font-weight:600">${fmt(i.quantity * i.unitPrice)}</td>
        </tr>`;
  }).join('');
  return `<html><body style="font-family:-apple-system,sans-serif;margin:0;padding:0;background:#fff">
    <div style="padding:32px 40px 32px;display:flex;justify-content:space-between;align-items:center">
      <div style="text-align:center">
        <p style="margin:0;color:${theme.dark};font-size:34px;font-weight:800;letter-spacing:0.5px">${s.businessName}</p>
        <p style="margin:4px 0 0;color:${theme.dark};font-size:20px;font-weight:300;letter-spacing:4px;text-transform:uppercase">${s.businessType}</p>
        <hr style="width:120px;border:none;border-top:3px solid ${theme.primary};margin:10px auto 6px">
        <p style="margin:0;color:#555;font-size:13px;text-align:center">${s.phone}</p>
      </div>
      <div style="text-align:center">
        <h2 style="color:${theme.dark};margin:0 0 6px;font-size:22px">QUOTE</h2>
        <p style="margin:2px 0;color:#555;font-size:13px">${new Date(quote.createdAt).toLocaleDateString()}</p>
      </div>
    </div>
    <div style="padding:20px 40px 32px">
      <div style="display:flex;gap:24px;margin-bottom:28px">
        <div style="flex:1;padding-top:16px">
          <p style="margin:0 0 6px;color:#555;font-size:13px;text-transform:uppercase;letter-spacing:1px;font-weight:600">Prepared for</p>
          <p style="margin:4px 0;color:#1A2332;font-size:16px;font-weight:600">${quote.customerName}</p>
          ${quote.customerPhone ? `<p style="margin:4px 0;color:#555;font-size:14px">${quote.customerPhone}</p>` : ''}
          ${quote.customerAddress ? `<p style="margin:4px 0;color:#555;font-size:14px">${quote.customerAddress}</p>` : ''}
        </div>
        <div style="flex:1;background:${theme.light};border-radius:8px;padding:16px;text-align:right">
          <p style="margin:0 0 8px;color:#555;font-size:14px;font-weight:700">Project:</p>
          <p style="margin:0;color:#1A2332;font-size:15px">${quote.projectDescription}</p>
        </div>
      </div>
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">
        <thead>
          <tr style="background:${theme.primary};color:#fff">
            <th style="padding:12px 8px;text-align:left;font-size:13px">Description</th>
            ${showQty ? '<th style="padding:12px 8px;text-align:center;font-size:13px">Qty</th><th style="padding:12px 8px;text-align:right;font-size:13px">Unit Price</th>' : ''}
            <th style="padding:12px 8px;text-align:right;font-size:13px">Amount</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div style="text-align:right;margin-top:24px;padding-top:16px;border-top:2px solid ${theme.primary}">
        <span style="font-size:14px;color:#555;margin-right:16px">TOTAL</span>
        <span style="font-size:26px;font-weight:700;color:${theme.dark}">${fmt(quote.total)}</span>
      </div>
      <p style="margin-top:48px;color:#1A2332;font-size:16px;text-align:center;font-weight:700">Make checks payable to: ${s.businessName} ${s.businessType}</p>
      <p style="margin-top:8px;color:#555;font-size:13px;text-align:center;font-style:italic">Thank you for your business!</p>
    </div>
  </body></html>`;
}

export default function QuotesScreen() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [editId, setEditId] = useState<string | null>(null);
  const [priceInputs, setPriceInputs] = useState<string[]>(['']);
  const [settings, setSettings] = useState<AppSettings>({ businessName: 'Matt Freytag', businessType: 'Construction', phone: '(423) 504-6127', tagline: 'Professional. Reliable. Built Right.', colorTheme: 'navy', notificationsEnabled: false, showLineItemQty: true });

  useFocusEffect(useCallback(() => {
    Storage.getQuotes().then(q =>
      setQuotes(q.sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
    );
    SettingsStorage.get().then(setSettings);
  }, []));

  async function save() {
    if (!form.customerName.trim()) { Alert.alert('Customer name is required'); return; }
    if (!form.projectDescription.trim()) { Alert.alert('Project description is required'); return; }
    const items = form.lineItems.filter(i => i.description.trim());
    if (items.length === 0) { Alert.alert('Add at least one line item'); return; }
    const total = calcTotal(items);
    const all = await Storage.getQuotes();
    let updated: Quote[];
    if (editId) {
      updated = all.map(q => q.id === editId ? { ...q, ...form, lineItems: items, total } : q);
    } else {
      const newQuote: Quote = { id: newId(), createdAt: new Date().toISOString(), ...form, lineItems: items, total };
      updated = [newQuote, ...all];
    }
    await Storage.saveQuotes(updated);
    setQuotes(updated.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setModalVisible(false);
  }

  function openNew() {
    setForm(emptyForm());
    setEditId(null);
    setPriceInputs(['']);
    setModalVisible(true);
  }

  function openEdit(q: Quote) {
    setForm({ customerName: q.customerName, customerPhone: q.customerPhone ?? '', customerAddress: q.customerAddress ?? '', projectDescription: q.projectDescription, lineItems: q.lineItems, status: q.status });
    setEditId(q.id);
    setPriceInputs(q.lineItems.map(i => i.unitPrice === 0 ? '' : String(i.unitPrice)));
    setModalVisible(true);
  }

  async function deleteQuote(id: string) {
    Alert.alert('Delete Quote', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          const all = await Storage.getQuotes();
          const updated = all.filter(q => q.id !== id);
          await Storage.saveQuotes(updated);
          setQuotes(updated);
        },
      },
    ]);
  }

  async function convertToInvoice(quote: Quote) {
    Alert.alert(
      'Convert to Invoice',
      `Convert the quote for ${quote.customerName} to an invoice?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Convert & Keep Quote', onPress: async () => {
            const allInvoices = await Storage.getInvoices();
            const invoiceNumber = await getNextInvoiceNumber(new Date().getFullYear());
            const inv = {
              id: newId(), quoteId: quote.id, invoiceNumber, customerName: quote.customerName,
              customerPhone: quote.customerPhone, customerAddress: quote.customerAddress,
              projectDescription: quote.projectDescription, lineItems: quote.lineItems,
              total: quote.total, createdAt: new Date().toISOString(), status: 'unpaid' as const,
            };
            await Storage.saveInvoices([inv, ...allInvoices]);
            Alert.alert('Done', 'Invoice created. Quote has been kept.');
          },
        },
        {
          text: 'Convert & Remove Quote', onPress: async () => {
            const allInvoices = await Storage.getInvoices();
            const invoiceNumber = await getNextInvoiceNumber(new Date().getFullYear());
            const inv = {
              id: newId(), quoteId: quote.id, invoiceNumber, customerName: quote.customerName,
              customerPhone: quote.customerPhone, customerAddress: quote.customerAddress,
              projectDescription: quote.projectDescription, lineItems: quote.lineItems,
              total: quote.total, createdAt: new Date().toISOString(), status: 'unpaid' as const,
            };
            await Storage.saveInvoices([inv, ...allInvoices]);
            const allQuotes = await Storage.getQuotes();
            const updated = allQuotes.filter(q => q.id !== quote.id);
            await Storage.saveQuotes(updated);
            setQuotes(updated);
            Alert.alert('Done', 'Converted to Invoice. Quote has been removed.');
          },
        },
      ]
    );
  }

  async function sendPdf(quote: Quote) {
    const html = buildHtml(quote, settings);
    const { uri } = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `Quote for ${quote.customerName}` });
  }

  function updateItem(idx: number, field: keyof LineItem, val: string) {
    if (field === 'unitPrice') {
      setPriceInputs(prev => { const next = [...prev]; next[idx] = val; return next; });
    }
    setForm(f => {
      const items = [...f.lineItems];
      if (field === 'quantity') {
        items[idx] = { ...items[idx], quantity: parseFloat(val) || 0 };
      } else if (field === 'unitPrice') {
        items[idx] = { ...items[idx], unitPrice: parseFloat(val) || 0 };
      } else {
        items[idx] = { ...items[idx], [field]: val };
      }
      return { ...f, lineItems: items };
    });
  }

  function addItem() {
    setForm(f => ({ ...f, lineItems: [...f.lineItems, emptyItem()] }));
    setPriceInputs(prev => [...prev, '']);
  }

  function removeItem(idx: number) {
    setForm(f => ({ ...f, lineItems: f.lineItems.filter((_, i) => i !== idx) }));
    setPriceInputs(prev => prev.filter((_, i) => i !== idx));
  }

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
        fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers, Contacts.Fields.Addresses],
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
    const addr = contact.addresses?.[0];
    const address = addr ? [addr.street, addr.city, addr.state].filter(Boolean).join(', ') : '';
    const name = [contact.firstName, contact.lastName].filter(Boolean).join(' ') || contact.name || '';
    setForm(f => ({ ...f, customerName: name, customerPhone: formatPhone(phone), customerAddress: address }));
    setContactSuggestions([]);
  }

  const runningTotal = calcTotal(form.lineItems);

  return (
    <View style={styles.container}>
      <FlatList
        data={quotes}
        keyExtractor={q => q.id}
        contentContainerStyle={{ padding: 12, paddingBottom: 100 }}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="document-text-outline" size={56} color="#C5D3E0" />
            <Text style={styles.emptyTitle}>No Quotes Yet</Text>
            <Text style={styles.emptySub}>Tap the + button to create your first quote.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardAccent} />
            <TouchableOpacity style={styles.cardBody} onPress={() => openEdit(item)}>
              <Text style={styles.cardName}>{item.customerName}</Text>
              <Text style={styles.cardSub}>{item.projectDescription}</Text>
              <Text style={styles.cardMeta}>{new Date(item.createdAt).toLocaleDateString()}</Text>
            </TouchableOpacity>
            <View style={styles.cardRight}>
              <Text style={styles.cardTotal}>{fmt(item.total)}</Text>
              <View style={styles.cardActions}>
                <TouchableOpacity onPress={() => Print.printAsync({ html: buildHtml(item, settings) }).catch(() => {})} style={styles.iconBtn}>
                  <Ionicons name="eye-outline" size={20} color={BLUE} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => sendPdf(item)} style={styles.iconBtn}>
                  <Ionicons name="share-social-outline" size={20} color={BLUE} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => convertToInvoice(item)} style={styles.iconBtn}>
                  <Ionicons name="receipt-outline" size={20} color="#2E9E6B" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => deleteQuote(item.id)} style={styles.iconBtn}>
                  <Ionicons name="trash-outline" size={20} color="#E05252" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      />
      <TouchableOpacity style={styles.fab} onPress={openNew}>
        <Ionicons name="add" size={30} color="#fff" />
      </TouchableOpacity>

      <Modal visible={modalVisible} animationType="slide">
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>{editId ? 'Edit Quote' : 'New Quote'}</Text>
          <TouchableOpacity onPress={() => setModalVisible(false)}>
            <Ionicons name="close" size={26} color="#fff" />
          </TouchableOpacity>
        </View>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView style={{ flex: 1, backgroundColor: BG }} contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">

          <Text style={styles.label}>Customer Name</Text>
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

          <Text style={styles.label}>Address <Text style={styles.optional}>(optional)</Text></Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 123 Main St, Springfield"
            placeholderTextColor="#9AA5B4"
            value={form.customerAddress}
            onChangeText={v => setForm(f => ({ ...f, customerAddress: v }))}
            autoCapitalize="words"
          />

          <Text style={styles.label}>Project</Text>
          <TextInput
            style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
            placeholder="Describe the project..."
            placeholderTextColor="#9AA5B4"
            value={form.projectDescription}
            onChangeText={v => setForm(f => ({ ...f, projectDescription: v }))}
            multiline
          />

          <Text style={styles.label}>Line Items</Text>
          <View style={styles.lineItemsHeader}>
            <Text style={[styles.lineItemsHeaderText, { flex: 1 }]}>Description</Text>
            {settings.showLineItemQty && <Text style={[styles.lineItemsHeaderText, { width: 50, textAlign: 'center' }]}>Qty</Text>}
            <Text style={[styles.lineItemsHeaderText, { width: 86, textAlign: 'right' }]}>Price</Text>
            <View style={{ width: 30 }} />
          </View>
          {form.lineItems.map((item, idx) => (
            <View key={item.id} style={styles.lineItem}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0, marginRight: 6, minHeight: 44, textAlignVertical: 'top' }]}
                placeholder="Description"
                placeholderTextColor="#9AA5B4"
                value={item.description}
                onChangeText={v => updateItem(idx, 'description', v)}
                multiline
              />
              {settings.showLineItemQty && (
                <TextInput
                  style={[styles.input, { width: 50, marginBottom: 0, marginRight: 6, textAlign: 'center' }]}
                  placeholder="1"
                  placeholderTextColor="#9AA5B4"
                  value={item.quantity === 0 ? '' : String(item.quantity)}
                  onChangeText={v => updateItem(idx, 'quantity', v)}
                  keyboardType="numeric"
                />
              )}
              <TextInput
                style={[styles.input, { width: 86, marginBottom: 0, marginRight: 6 }]}
                placeholder="0.00"
                placeholderTextColor="#9AA5B4"
                value={priceInputs[idx] ?? (item.unitPrice === 0 ? '' : String(item.unitPrice))}
                onChangeText={v => updateItem(idx, 'unitPrice', v)}
                keyboardType="decimal-pad"
              />
              <TouchableOpacity onPress={() => removeItem(idx)} style={{ width: 24 }}>
                <Ionicons name="close-circle" size={22} color="#E05252" />
              </TouchableOpacity>
            </View>
          ))}
          <TouchableOpacity style={styles.addItemBtn} onPress={addItem}>
            <Ionicons name="add-circle-outline" size={20} color={BLUE} />
            <Text style={styles.addItemText}>Add Line Item</Text>
          </TouchableOpacity>

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>TOTAL</Text>
            <Text style={styles.totalAmount}>{fmt(runningTotal)}</Text>
          </View>

          <TouchableOpacity style={styles.saveBtn} onPress={save}>
            <Text style={styles.saveBtnText}>Save Quote</Text>
          </TouchableOpacity>
        </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG },
  emptyState: { alignItems: 'center', marginTop: 80, paddingHorizontal: 40 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#4A5568', marginTop: 16 },
  emptySub: { fontSize: 14, color: '#9AA5B4', textAlign: 'center', marginTop: 8, lineHeight: 20 },
  card: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderRadius: 12, marginBottom: 10,
    shadowColor: '#1A56A0', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 3, overflow: 'hidden',
  },
  cardAccent: { width: 4, backgroundColor: BLUE },
  cardBody: { flex: 1, padding: 14 },
  cardName: { fontSize: 16, fontWeight: '700', color: '#1A2332' },
  cardSub: { fontSize: 13, color: '#6B7280', marginTop: 3, lineHeight: 18 },
  cardMeta: { fontSize: 12, color: '#9AA5B4', marginTop: 6 },
  cardRight: { padding: 14, alignItems: 'flex-end', justifyContent: 'space-between' },
  cardTotal: { fontSize: 17, fontWeight: '700', color: BLUE_DARK },
  cardActions: { flexDirection: 'row', marginTop: 8 },
  iconBtn: { padding: 5, marginLeft: 2 },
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
  optional: { fontWeight: '400', color: '#9AA5B4', textTransform: 'none', letterSpacing: 0 },
  input: {
    borderWidth: 1.5, borderColor: '#D1DCE8', borderRadius: 10,
    padding: 12, marginBottom: 4, fontSize: 15, backgroundColor: '#fff', color: '#1A2332',
  },
  lineItemsHeader: { flexDirection: 'row', marginBottom: 6, paddingHorizontal: 2 },
  lineItemsHeaderText: { fontSize: 11, fontWeight: '700', color: '#9AA5B4', textTransform: 'uppercase' },
  lineItem: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  addItemBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  addItemText: { color: BLUE, marginLeft: 8, fontWeight: '700', fontSize: 14 },
  totalRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: BLUE_LIGHT, borderRadius: 10, padding: 16, marginTop: 8,
  },
  totalLabel: { fontSize: 13, fontWeight: '700', color: BLUE, letterSpacing: 1 },
  totalAmount: { fontSize: 24, fontWeight: '800', color: BLUE_DARK },
  saveBtn: {
    backgroundColor: BLUE, borderRadius: 12, padding: 16,
    alignItems: 'center', marginTop: 20,
    shadowColor: BLUE, shadowOpacity: 0.3, shadowRadius: 6, elevation: 4,
  },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  suggestionList: {
    backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#D1DCE8',
    borderRadius: 10, marginTop: 2, marginBottom: 4, overflow: 'hidden',
  },
  suggestionItem: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#F0F4F8' },
  suggestionName: { fontSize: 15, fontWeight: '600', color: '#1A2332' },
  suggestionPhone: { fontSize: 13, color: '#9AA5B4', marginTop: 2 },
});
