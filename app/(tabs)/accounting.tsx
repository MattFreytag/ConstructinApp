import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Storage, Invoice, SettingsStorage, AppSettings, COLOR_THEMES } from '../../lib/storage';

const BLUE = '#1A56A0';
const BLUE_DARK = '#0F3460';
const BLUE_LIGHT = '#E8F0FB';
const BG = '#F0F4F8';

function fmt(n: number) {
  return '$' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

type Period = 'all' | 'year' | 'month';

function buildYearEndHtml(invoices: Invoice[], year: number, s: AppSettings): string {
  const theme = COLOR_THEMES[s.colorTheme] ?? COLOR_THEMES.navy;
  const paid = invoices.filter(i => i.status === 'paid');
  const unpaid = invoices.filter(i => i.status === 'unpaid');
  const totalPaid = paid.reduce((s, i) => s + i.total, 0);
  const totalUnpaid = unpaid.reduce((s, i) => s + i.total, 0);
  const totalAll = totalPaid + totalUnpaid;

  const rows = invoices.map(i => `
    <tr style="border-bottom:1px solid #eee">
      <td style="padding:10px 8px">${i.customerName}</td>
      <td style="padding:10px 8px">${i.projectDescription}</td>
      <td style="padding:10px 8px;text-align:center">${new Date(i.createdAt).toLocaleDateString()}</td>
      <td style="padding:10px 8px;text-align:center">
        <span style="background:${i.status === 'paid' ? '#D4EDDA' : '#FDE8E8'};color:${i.status === 'paid' ? '#1A6B3A' : '#C0392B'};padding:3px 10px;border-radius:20px;font-size:12px;font-weight:700">
          ${i.status === 'paid' ? 'PAID' : 'UNPAID'}
        </span>
      </td>
      <td style="padding:10px 8px;text-align:right;font-weight:600">${fmt(i.total)}</td>
    </tr>`).join('');

  return `<html><body style="font-family:-apple-system,sans-serif;margin:0;padding:0;background:#fff">
    <div style="padding:32px 40px 24px;display:flex;justify-content:space-between;align-items:center">
      <div style="text-align:center">
        <p style="margin:0;color:${theme.dark};font-size:34px;font-weight:800;letter-spacing:0.5px">${s.businessName}</p>
        <p style="margin:4px 0 0;color:${theme.dark};font-size:20px;font-weight:300;letter-spacing:4px;text-transform:uppercase">${s.businessType}</p>
        <hr style="width:120px;border:none;border-top:3px solid ${theme.primary};margin:10px auto 6px">
        <p style="margin:0;color:#555;font-size:13px;text-align:center">${s.phone}</p>
      </div>
      <div style="text-align:center">
        <h2 style="color:#0F3460;margin:0 0 6px;font-size:20px">Year-End Summary</h2>
        <p style="margin:0;color:#555;font-size:15px">${year}</p>
      </div>
    </div>
    <div style="padding:32px 40px">
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">
        <thead>
          <tr style="background:${theme.primary};color:#fff">
            <th style="padding:12px 8px;text-align:left;font-size:13px">Customer</th>
            <th style="padding:12px 8px;text-align:left;font-size:13px">Project</th>
            <th style="padding:12px 8px;text-align:center;font-size:13px">Date</th>
            <th style="padding:12px 8px;text-align:center;font-size:13px">Status</th>
            <th style="padding:12px 8px;text-align:right;font-size:13px">Amount</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div style="text-align:right;margin-top:24px;padding-top:16px;border-top:2px solid ${theme.primary}">
        <span style="font-size:14px;color:#555;margin-right:16px">TOTAL INVOICED ${year}</span>
        <span style="font-size:26px;font-weight:700;color:${theme.dark}">${fmt(totalAll)}</span>
      </div>
      <p style="margin-top:48px;color:#1A2332;font-size:13px;text-align:center;font-weight:600">Matt Freytag Construction — ${year} Annual Summary</p>
    </div>
  </body></html>`;
}

export default function AccountingScreen() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [period, setPeriod] = useState<Period>('all');
  const [yearEndModal, setYearEndModal] = useState(false);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [settings, setSettings] = useState<AppSettings>({ businessName: 'Matt Freytag', businessType: 'Construction', phone: '(423) 504-6127', tagline: 'Professional. Reliable. Built Right.', colorTheme: 'navy' });

  useFocusEffect(useCallback(() => {
    Storage.getInvoices().then(inv =>
      setInvoices(inv.sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
    );
    SettingsStorage.get().then(setSettings);
  }, []));

  function filterByPeriod(inv: Invoice[]) {
    const now = new Date();
    if (period === 'month') {
      return inv.filter(i => {
        const d = new Date(i.createdAt);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      });
    }
    if (period === 'year') {
      return inv.filter(i => new Date(i.createdAt).getFullYear() === now.getFullYear());
    }
    return inv;
  }

  // Get all years that have invoices
  const availableYears = [...new Set(invoices.map(i => new Date(i.createdAt).getFullYear()))].sort((a, b) => b - a);
  const yearInvoices = invoices.filter(i => new Date(i.createdAt).getFullYear() === selectedYear);
  const yearPaid = yearInvoices.filter(i => i.status === 'paid');
  const yearUnpaid = yearInvoices.filter(i => i.status === 'unpaid');
  const yearTotalPaid = yearPaid.reduce((s, i) => s + i.total, 0);
  const yearTotalUnpaid = yearUnpaid.reduce((s, i) => s + i.total, 0);

  async function exportPdf() {
    if (yearInvoices.length === 0) { Alert.alert('No invoices', `No invoices found for ${selectedYear}.`); return; }
    const html = buildYearEndHtml(yearInvoices, selectedYear, settings);
    const { uri } = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `${selectedYear} Invoice Summary` });
  }

  function confirmClear() {
    Alert.alert(
      `Delete ${selectedYear} Invoices`,
      `This will permanently delete all ${yearInvoices.length} invoices from ${selectedYear}. This cannot be undone.\n\nExport the PDF summary first if you need a record.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All', style: 'destructive', onPress: async () => {
            const remaining = invoices.filter(i => new Date(i.createdAt).getFullYear() !== selectedYear);
            await Storage.saveInvoices(remaining);
            setInvoices(remaining);
            setYearEndModal(false);
            Alert.alert('Done', `All ${selectedYear} invoices have been deleted.`);
          },
        },
      ]
    );
  }

  const filtered = filterByPeriod(invoices);
  const paid = filtered.filter(i => i.status === 'paid');
  const unpaid = filtered.filter(i => i.status === 'unpaid');
  const totalPaid = paid.reduce((s, i) => s + i.total, 0);
  const totalUnpaid = unpaid.reduce((s, i) => s + i.total, 0);
  const totalAll = totalPaid + totalUnpaid;
  const periodLabel = period === 'month' ? 'This Month' : period === 'year' ? 'This Year' : 'All Time';

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 80 }}>

      {/* Period selector */}
      <View style={styles.periodRow}>
        {(['month', 'year', 'all'] as Period[]).map(p => (
          <TouchableOpacity
            key={p}
            style={[styles.periodBtn, period === p && styles.periodBtnActive]}
            onPress={() => setPeriod(p)}>
            <Text style={[styles.periodBtnText, period === p && styles.periodBtnTextActive]}>
              {p === 'month' ? 'This Month' : p === 'year' ? 'This Year' : 'All Time'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Summary cards */}
      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, styles.summaryCardPaid]}>
          <Ionicons name="checkmark-circle" size={28} color="#2E9E6B" />
          <Text style={styles.summaryLabel}>Collected</Text>
          <Text style={[styles.summaryAmount, styles.summaryAmountPaid]}>{fmt(totalPaid)}</Text>
          <Text style={styles.summaryCount}>{paid.length} invoice{paid.length !== 1 ? 's' : ''}</Text>
        </View>
        <View style={[styles.summaryCard, styles.summaryCardUnpaid]}>
          <Ionicons name="time" size={28} color="#E05252" />
          <Text style={styles.summaryLabel}>Outstanding</Text>
          <Text style={[styles.summaryAmount, styles.summaryAmountUnpaid]}>{fmt(totalUnpaid)}</Text>
          <Text style={styles.summaryCount}>{unpaid.length} invoice{unpaid.length !== 1 ? 's' : ''}</Text>
        </View>
      </View>

      {/* Total revenue bar */}
      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>Total Invoiced — {periodLabel}</Text>
        <Text style={styles.totalAmount}>{fmt(totalAll)}</Text>
        {totalAll > 0 && (
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { flex: totalPaid / totalAll }]} />
            <View style={[styles.progressEmpty, { flex: totalUnpaid / totalAll }]} />
          </View>
        )}
        {totalAll > 0 && (
          <View style={styles.progressLegend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#2E9E6B' }]} />
              <Text style={styles.legendText}>Collected {Math.round((totalPaid / totalAll) * 100)}%</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#E05252' }]} />
              <Text style={styles.legendText}>Outstanding {Math.round((totalUnpaid / totalAll) * 100)}%</Text>
            </View>
          </View>
        )}
      </View>

      {/* Unpaid invoice list */}
      {unpaid.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Outstanding Invoices</Text>
          {unpaid.map(inv => (
            <View key={inv.id} style={styles.invoiceRow}>
              <View style={styles.invoiceRowLeft}>
                <Text style={styles.invoiceRowName}>{inv.customerName}</Text>
                <Text style={styles.invoiceRowDesc}>{inv.projectDescription}</Text>
                <Text style={styles.invoiceRowDate}>{new Date(inv.createdAt).toLocaleDateString()}</Text>
              </View>
              <Text style={styles.invoiceRowAmountUnpaid}>{fmt(inv.total)}</Text>
            </View>
          ))}
        </View>
      )}

      {filtered.length === 0 && (
        <View style={styles.emptyState}>
          <Ionicons name="bar-chart-outline" size={56} color="#C5D3E0" />
          <Text style={styles.emptyTitle}>No Data Yet</Text>
          <Text style={styles.emptySub}>Invoices you create will show up here.</Text>
        </View>
      )}

      {/* Year-End button */}
      <TouchableOpacity style={styles.yearEndBtn} onPress={() => {
        setSelectedYear(new Date().getFullYear());
        setYearEndModal(true);
      }}>
        <Ionicons name="archive-outline" size={18} color="#92400E" style={{ marginRight: 8 }} />
        <Text style={styles.yearEndBtnText}>Year-End Close</Text>
      </TouchableOpacity>

      {/* Year-End Modal */}
      <Modal visible={yearEndModal} animationType="slide">
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Year-End Close</Text>
          <TouchableOpacity onPress={() => setYearEndModal(false)}>
            <Ionicons name="close" size={26} color="#fff" />
          </TouchableOpacity>
        </View>
        <ScrollView style={{ flex: 1, backgroundColor: BG }} contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>

          {/* Year selector */}
          <Text style={styles.modalSectionLabel}>Select Year</Text>
          {availableYears.length === 0 ? (
            <Text style={styles.noDataText}>No invoices found.</Text>
          ) : (
            <View style={styles.yearRow}>
              {availableYears.map(y => (
                <TouchableOpacity
                  key={y}
                  style={[styles.yearBtn, selectedYear === y && styles.yearBtnActive]}
                  onPress={() => setSelectedYear(y)}>
                  <Text style={[styles.yearBtnText, selectedYear === y && styles.yearBtnTextActive]}>{y}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Year summary */}
          {yearInvoices.length > 0 && (
            <View style={styles.yearSummaryCard}>
              <Text style={styles.yearSummaryTitle}>{selectedYear} Summary</Text>
              <View style={styles.yearSummaryRow}>
                <Text style={styles.yearSummaryLabel}>Total Invoices</Text>
                <Text style={styles.yearSummaryValue}>{yearInvoices.length}</Text>
              </View>
              <View style={styles.yearSummaryRow}>
                <Text style={styles.yearSummaryLabel}>Collected</Text>
                <Text style={[styles.yearSummaryValue, { color: '#2E9E6B' }]}>{fmt(yearTotalPaid)}</Text>
              </View>
              <View style={styles.yearSummaryRow}>
                <Text style={styles.yearSummaryLabel}>Outstanding</Text>
                <Text style={[styles.yearSummaryValue, { color: '#E05252' }]}>{fmt(yearTotalUnpaid)}</Text>
              </View>
              {yearUnpaid.length > 0 && (
                <Text style={styles.unpaidWarning}>
                  ⚠️ {yearUnpaid.length} unpaid invoice{yearUnpaid.length !== 1 ? 's' : ''} will also be deleted if you clear this year.
                </Text>
              )}
            </View>
          )}

          {/* Export PDF */}
          <TouchableOpacity style={styles.exportBtn} onPress={exportPdf}>
            <Ionicons name="document-text-outline" size={20} color="#fff" style={{ marginRight: 10 }} />
            <Text style={styles.exportBtnText}>Export PDF Summary</Text>
          </TouchableOpacity>

          {/* Clear invoices */}
          <TouchableOpacity
            style={[styles.clearBtn, yearInvoices.length === 0 && styles.clearBtnDisabled]}
            onPress={yearInvoices.length > 0 ? confirmClear : undefined}>
            <Ionicons name="trash-outline" size={20} color="#fff" style={{ marginRight: 10 }} />
            <Text style={styles.clearBtnText}>Delete {selectedYear} Invoices</Text>
          </TouchableOpacity>

          <Text style={styles.warningNote}>
            Export the PDF summary before deleting. Deleted invoices cannot be recovered.
          </Text>

        </ScrollView>
      </Modal>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG },
  periodRow: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, padding: 4, marginBottom: 16 },
  periodBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  periodBtnActive: { backgroundColor: BLUE },
  periodBtnText: { fontSize: 13, fontWeight: '600', color: '#9AA5B4' },
  periodBtnTextActive: { color: '#fff' },
  summaryRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  summaryCard: {
    flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 16, alignItems: 'center',
    shadowColor: BLUE, shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 3,
  },
  summaryCardPaid: { borderTopWidth: 3, borderTopColor: '#2E9E6B' },
  summaryCardUnpaid: { borderTopWidth: 3, borderTopColor: '#E05252' },
  summaryLabel: { fontSize: 12, fontWeight: '700', color: '#9AA5B4', marginTop: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  summaryAmount: { fontSize: 22, fontWeight: '800', marginTop: 4 },
  summaryAmountPaid: { color: '#2E9E6B' },
  summaryAmountUnpaid: { color: '#E05252' },
  summaryCount: { fontSize: 12, color: '#9AA5B4', marginTop: 4 },
  totalCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 20,
    shadowColor: BLUE, shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 3,
  },
  totalLabel: { fontSize: 13, fontWeight: '700', color: '#4A5568', textTransform: 'uppercase', letterSpacing: 0.5 },
  totalAmount: { fontSize: 32, fontWeight: '800', color: BLUE_DARK, marginTop: 4, marginBottom: 12 },
  progressBar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: '#eee' },
  progressFill: { backgroundColor: '#2E9E6B' },
  progressEmpty: { backgroundColor: '#E05252' },
  progressLegend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center' },
  legendDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  legendText: { fontSize: 12, color: '#6B7280' },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#4A5568', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  invoiceRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 6,
    shadowColor: BLUE, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  invoiceRowLeft: { flex: 1, marginRight: 12 },
  invoiceRowName: { fontSize: 15, fontWeight: '700', color: '#1A2332' },
  invoiceRowDesc: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  invoiceRowDate: { fontSize: 12, color: '#9AA5B4', marginTop: 2 },
  invoiceRowAmountUnpaid: { fontSize: 16, fontWeight: '800', color: '#E05252' },
  emptyState: { alignItems: 'center', marginTop: 80 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#4A5568', marginTop: 16 },
  emptySub: { fontSize: 14, color: '#9AA5B4', marginTop: 8 },

  // Year-End button
  yearEndBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: BLUE_LIGHT, borderWidth: 1.5, borderColor: BLUE,
    borderRadius: 12, padding: 14, marginTop: 20,
  },
  yearEndBtnText: { color: BLUE, fontWeight: '700', fontSize: 15 },

  // Modal
  modalHeader: {
    backgroundColor: BLUE_DARK, paddingTop: 56, paddingBottom: 18,
    paddingHorizontal: 20, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center',
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#fff' },
  modalSectionLabel: { fontSize: 13, fontWeight: '700', color: '#4A5568', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
  noDataText: { color: '#9AA5B4', fontSize: 14, marginBottom: 20 },

  yearRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 },
  yearBtn: {
    paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10,
    borderWidth: 1.5, borderColor: '#D1DCE8', backgroundColor: '#fff',
  },
  yearBtnActive: { backgroundColor: BLUE, borderColor: BLUE },
  yearBtnText: { fontSize: 16, fontWeight: '700', color: '#4A5568' },
  yearBtnTextActive: { color: '#fff' },

  yearSummaryCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 24,
    shadowColor: BLUE, shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 3,
  },
  yearSummaryTitle: { fontSize: 16, fontWeight: '700', color: BLUE_DARK, marginBottom: 12 },
  yearSummaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F0F4F8' },
  yearSummaryLabel: { fontSize: 14, color: '#6B7280' },
  yearSummaryValue: { fontSize: 14, fontWeight: '700', color: '#1A2332' },
  unpaidWarning: { fontSize: 13, color: '#E05252', marginTop: 12, fontWeight: '600' },

  exportBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: BLUE, borderRadius: 12, padding: 16, marginBottom: 12,
    shadowColor: BLUE, shadowOpacity: 0.3, shadowRadius: 6, elevation: 4,
  },
  exportBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },

  clearBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#E05252', borderRadius: 12, padding: 16, marginBottom: 16,
    shadowColor: '#E05252', shadowOpacity: 0.3, shadowRadius: 6, elevation: 4,
  },
  clearBtnDisabled: { backgroundColor: '#C5D3E0' },
  clearBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },

  warningNote: { fontSize: 13, color: '#9AA5B4', textAlign: 'center', lineHeight: 18 },
});
