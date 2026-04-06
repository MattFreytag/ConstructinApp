import AsyncStorage from '@react-native-async-storage/async-storage';

export type LineItem = {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
};

export type Quote = {
  id: string;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  projectDescription: string;
  lineItems: LineItem[];
  total: number;
  createdAt: string;
  status: 'draft' | 'sent';
};

export type Invoice = {
  id: string;
  quoteId?: string;
  invoiceNumber?: number;
  invoiceDate?: string;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  projectDescription: string;
  lineItems: LineItem[];
  total: number;
  createdAt: string;
  status: 'unpaid' | 'paid';
};

export type Job = {
  id: string;
  customerName: string;
  customerPhone?: string;
  title: string;
  date: string;
  time?: string; // "HH:MM" 24-hr, optional
  notes: string;
  notifyBefore?: number; // minutes before job to notify (e.g. 60, 1440)
  notificationId?: string; // expo notification identifier for cancellation
};

export type ColorTheme = 'navy' | 'green' | 'slate' | 'burgundy' | 'gold';

export const COLOR_THEMES: Record<ColorTheme, { name: string; primary: string; dark: string; light: string }> = {
  navy:    { name: 'Navy Blue',      primary: '#1A56A0', dark: '#0F3460', light: '#E8F0FB' },
  green:   { name: 'Forest Green',   primary: '#2E7D32', dark: '#1B5E20', light: '#E8F5E9' },
  slate:   { name: 'Slate',          primary: '#546E7A', dark: '#263238', light: '#ECEFF1' },
  burgundy:{ name: 'Burgundy',       primary: '#880E4F', dark: '#560027', light: '#FCE4EC' },
  gold:    { name: 'Bronze & Black', primary: '#B8860B', dark: '#1C1C1C', light: '#FFF8E7' },
};

export type AppSettings = {
  businessName: string;
  businessType: string;
  phone: string;
  tagline: string;
  colorTheme: ColorTheme;
  notificationsEnabled: boolean;
};

const DEFAULT_SETTINGS: AppSettings = {
  businessName: 'Matt Freytag',
  businessType: 'Construction',
  phone: '(423) 504-6127',
  tagline: 'Professional. Reliable. Built Right.',
  colorTheme: 'navy',
  notificationsEnabled: false,
};

export const SettingsStorage = {
  get: async (): Promise<AppSettings> => {
    const raw = await AsyncStorage.getItem('app_settings');
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  },
  save: async (s: AppSettings): Promise<void> => {
    await AsyncStorage.setItem('app_settings', JSON.stringify(s));
  },
};

const KEYS = {
  quotes: 'quotes',
  invoices: 'invoices',
  jobs: 'jobs',
};

async function load<T>(key: string): Promise<T[]> {
  const raw = await AsyncStorage.getItem(key);
  return raw ? JSON.parse(raw) : [];
}

async function save<T>(key: string, data: T[]): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(data));
}

export const Storage = {
  getQuotes: () => load<Quote>(KEYS.quotes),
  saveQuotes: (d: Quote[]) => save(KEYS.quotes, d),

  getInvoices: () => load<Invoice>(KEYS.invoices),
  saveInvoices: (d: Invoice[]) => save(KEYS.invoices, d),

  getJobs: () => load<Job>(KEYS.jobs),
  saveJobs: (d: Job[]) => save(KEYS.jobs, d),
};

export async function getNextInvoiceNumber(year: number): Promise<number> {
  const key = `invoice_counter_${year}`;
  const raw = await AsyncStorage.getItem(key);
  const next = (raw ? parseInt(raw, 10) : 0) + 1;
  await AsyncStorage.setItem(key, String(next));
  return next;
}

export function newId(): string {
  return Date.now().toString() + Math.random().toString(36).slice(2, 7);
}

export function calcTotal(items: LineItem[]): number {
  return items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
}
