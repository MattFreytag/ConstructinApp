# Construction App - Project Notes

## Overview
An iPhone app for a solo construction business owner (Matt Freytag Construction).
Used personally — not distributed to others.
Built with React Native + Expo so it can be developed on a Windows laptop without a Mac.

## Business Name
**Matt Freytag Construction** — configurable via Settings screen (no longer hardcoded).

## Tech Stack
- **React Native** with **Expo** (SDK 54)
- **Expo Router** (file-based routing, `app/` directory structure)
- **TypeScript** (.tsx files)
- **AsyncStorage** — local data storage on the phone (no server/database)
- **expo-print** — generates PDFs from HTML, also used for in-app PDF preview
- **expo-sharing** — opens iOS share sheet (text, email, AirDrop, etc.)
- **expo-contacts** — contact autocomplete when typing customer name
- **@react-native-community/datetimepicker** — native iOS calendar picker used in Schedule and Invoice date
- **@expo/vector-icons** (Ionicons) — icons throughout the app

## Development Setup
- Laptop: Windows 11, Microsoft Surface
- Use **Command Prompt** (not PowerShell — execution policy blocks npm scripts)
- Node.js already installed (v17+)
- To run: `cd C:\Users\mattf\ConstructionApp` then `npx expo start`
- Test on iPhone using **Expo Go** app (scan QR code from terminal)
- Phone and laptop must be on the same WiFi network
- NOTE: Laptop must be running for Expo Go to work. Standalone app installed via TestFlight.

## Project Location
`C:\Users\mattf\ConstructionApp\`

## Key Files
```
app/
  _layout.tsx           — root Stack layout (handles swipe-to-home gesture)
  index.tsx             — Home screen (branded hero + nav cards + gear icon)
  index_backup.tsx      — backup of previous home screen design
  (tabs)/
    _layout.tsx         — inner Stack (handles titles + home button, gesture disabled)
    index.tsx           — Quotes screen
    invoices.tsx        — Invoices screen
    schedule.tsx        — Schedule screen (calendar view)
    schedule_backup.tsx — backup of old list-based schedule
    accounting.tsx      — Accounting screen
    settings.tsx        — Settings screen (Business + Appearance tabs)
lib/
  storage.ts            — all data types, AsyncStorage functions, AppSettings, COLOR_THEMES
```

## Navigation Architecture
- **Two-Stack approach:**
  - **Root Stack** (`app/_layout.tsx`): `headerShown: false`, `gestureEnabled: true` on the `(tabs)` screen — swipe-right returns to home
  - **Inner Stack** (`(tabs)/_layout.tsx`): handles the dark navy header, title, and home button. `gestureEnabled: false` so it doesn't consume the swipe gesture.
- Home button calls `router.dismissAll()` to return to home from any screen
- `headerBackVisible: false` hides the default back arrow
- **Settings** accessed via gear icon (top right of home screen hero) → `router.push('/(tabs)/settings')`

## Data Model (`lib/storage.ts`)
All data stored locally on the phone using AsyncStorage (JSON). No backend, no cloud.

```
Quote {
  id, customerName, customerPhone (optional), customerAddress (optional),
  projectDescription,
  lineItems: [{ id, description, quantity, unitPrice }],
  total, createdAt, status: 'draft' | 'sent'
}

Invoice {
  id, quoteId (optional),
  invoiceNumber (optional — auto-assigned, resets to 1 each year),
  invoiceDate (optional — defaults to today, user can change),
  customerName, customerPhone (optional), customerAddress (optional),
  projectDescription,
  lineItems: [{ id, description, quantity, unitPrice }],
  total, createdAt, status: 'unpaid' | 'paid'
}

Job {
  id, customerName, customerPhone (optional), title,
  date (YYYY-MM-DD), time (HH:MM 24hr, optional), notes
}

AppSettings {
  businessName, businessType, phone, tagline,
  colorTheme: 'navy' | 'green' | 'slate' | 'burgundy' | 'gold'
}
```

### Invoice Counter
- Key: `invoice_counter_{year}` in AsyncStorage
- Auto-increments each time a new invoice is created
- Resets to 1 at the start of each new year
- Gaps in numbering are normal and expected (deleting an invoice does not decrement)

### Color Themes (`COLOR_THEMES` in storage.ts)
Each theme has `name`, `primary`, `dark`, `light` color values.
- **Navy Blue** (default) — #1A56A0 / #0F3460 / #E8F0FB
- **Forest Green** — #2E7D32 / #1B5E20 / #E8F5E9
- **Slate** — #546E7A / #263238 / #ECEFF1
- **Burgundy** — #880E4F / #560027 / #FCE4EC
- **Bronze & Black** — #B8860B / #1C1C1C / #FFF8E7

Themes apply to: home screen hero background + divider, all PDF colors (header text, accent line, table header, totals). App UI screens (buttons, cards, headers) still use hardcoded Navy — full UI theming is a future task.

## Features Built

### Home Screen (index.tsx)
- Dark hero section (color from Settings theme) with construction icon
- Business name and type pulled from Settings
- Gear icon (top right) opens Settings screen
- 4 navigation cards (Quotes, Invoices, Schedule, Accounting)
- Footer: "Created by - Wicked Wild Productions"

### Settings Screen ((tabs)/settings.tsx)
- **Business tab**: Business Name, Business Type, Phone, Tagline
- **Appearance tab**: Color scheme presets shown as 3-color preview cards
- All fields saved to AsyncStorage under key `app_settings`
- Changes apply to home screen hero and all PDFs immediately on next focus

### Quotes Tab ((tabs)/index.tsx)
- List of all quotes, newest first
- Tap + to create: customer name (with contact autocomplete), phone, address, project, line items
- **Contact autocomplete**: start typing a name → shows up to 5 matching contacts with phone; tap to fill name/phone/address
- Phone number auto-formats to (555) 867-5309, strips +1 country code
- Tap a quote to edit it
- Eye icon → PDF preview | Share icon → PDF to iOS share sheet
- Receipt icon → converts quote to invoice (copies all data, assigns invoice number, deletes original)
- Trash icon → delete with confirmation

### Invoices Tab (invoices.tsx)
- List of all invoices, newest first
- Dark banner shows total outstanding balance
- Filter buttons: All / Unpaid / Paid
- Search bar: search by customer name or project
- **Contact autocomplete** on customer name field (same as Quotes)
- **Invoice Date**: defaults to today, optional "Change Date" button opens inline calendar picker
- **Invoice Number**: auto-assigned, sequential per year starting at 1 (e.g., Invoice #1, #2...)
- PAID/UNPAID badge — tap to toggle
- Eye icon → PDF preview | Share icon → PDF | Trash icon → delete

### Schedule Tab (schedule.tsx)
- Monthly calendar grid — navigate months with arrows
- Blue dot on days with jobs; today highlighted; selected day filled
- Tap a day to see jobs for that date
- Jobs sort by time (untimed jobs listed last); past jobs shown at 55% opacity
- Tap + to add a job: title, date, optional time (native scroll-wheel picker), contact autocomplete, notes

### Accounting Tab (accounting.tsx)
- Period filter: This Month / This Year / All Time
- Collected (green) and Outstanding (red) summary cards
- Total invoiced with colored progress bar
- Outstanding invoices list
- **Year-End Close** (bottom of screen):
  - Select any year that has invoices
  - Summary: invoice count, collected, outstanding
  - Export PDF Summary → full year invoice list PDF with themed colors
  - Delete Invoices → double confirmation, permanently deletes all invoices for that year

## PDF Design
All three PDFs (Quote, Invoice, Year-End Summary) share the same header style:
- **Left side logo**: Business Name (bold, large) / Business Type (light, letter-spaced, uppercase) / short accent line / phone number — all in theme dark color
- **Right side**: QUOTE / INVOICE / Year-End Summary label + number (invoices) + date — centered
- **Bill To:** / **Prepared for** on left, **Project:** box on right (side by side)
- Blue table headers (theme primary color)
- Total with colored divider line
- **Footer**: "Make checks payable to: [Business Name] [Business Type]" (bold) + "Thank you for your business!" (italic, centered)
- Paid invoices show green PAID badge on Invoice PDFs
- All colors driven by selected theme from Settings

## Phone Number Formatting
Applied consistently across Quotes, Invoices, and Schedule tabs:
- Auto-formats as user types: `(555) 867-5309`
- Strips all non-digits, then re-applies format
- If number has 11 digits starting with 1 (US +1), strips the leading 1 first
- Works for both typing and contact autocomplete

## Design / UI
- **Color scheme:** Navy blue default — primary `#1A56A0`, dark `#0F3460`, light `#E8F0FB`
- **Background:** Light blue-gray `#F0F4F8`
- **Cards:** White with colored left accent stripe, subtle shadow
- **Forms:** Dark navy header bar with X close button, uppercase section labels
- **"Customer" not "Client"** — terminology for construction industry
- **No customer database** — name typed directly on each record (with contact autocomplete)

## Removed / Decided Against
- **Clients tab** — removed; customer name typed directly on each record
- **expo-mail-composer** — iOS share sheet handles everything
- **expo-file-system PDF renaming** — deprecated, removed
- **"Licensed Contractor" line on PDF** — removed per user preference
- **Tab bar navigation** — replaced with home screen + Stack navigation
- **Single Stack with Slot** — caused titles to stop working; reverted to two-Stack approach
- **"Import from Contacts" button** — replaced by contact autocomplete on name field
- **Collected invoices list in Accounting** — removed; visible in Invoices tab
- **Quote numbers on PDF** — removed per user preference

## Known Limitations / Future Ideas
- **Full UI color theming** — color schemes currently apply to home screen hero and PDFs only; app screens (buttons, headers, cards) still use hardcoded Navy. Requires React Context refactor.
- Date entry for schedule is still manual (YYYY-MM-DD) — date picker could be added
- **Push notifications for upcoming jobs** — possible with `expo-notifications` (local, no server needed). User considering timing.
- No search or filter on quotes
- No photo attachments
- App icon not yet customized — needs 1024x1024 PNG (user creating via Canva)
- **App Store submission** — needs: privacy policy URL, customized app icon, App Store screenshots. Settings screen makes app usable by any contractor (not just Matt Freytag).

## Deployment — LIVE ON TESTFLIGHT
- **Apple Developer Account:** Matthew Freytag (Individual) — Team ID: 3D5URZF587
- **Bundle ID:** com.mattfreytag91980.ConstructionApp
- **Expo Project:** @mattfreytag91980/ConstructionApp
- **Build tool:** EAS Build (Expo cloud build service)
- **Distribution:** TestFlight — app installed on iPhone, works standalone

### To build and deploy a new version:
1. Make changes in VS Code, test in Expo Go
2. Run `eas build --platform ios` in Command Prompt
3. Wait 10-15 minutes for build to complete
4. **On MacBook**: open any browser → go to expo.dev → sign in → find the build → download .ipa directly to Mac (do NOT transfer from Surface)
5. Open Transporter on Mac, drag in .ipa, click Deliver
6. Go to appstoreconnect.apple.com → TestFlight → new build appears automatically
7. Open TestFlight on iPhone → update available → tap Install

## Packages Installed
All in `package.json`. Key ones:
- `@react-native-async-storage/async-storage`
- `@react-native-community/datetimepicker`
- `expo-print`
- `expo-sharing`
- `expo-contacts`
- `@expo/vector-icons`
- `expo-router`
- `react-native-screens`
- `react-native-safe-area-context`
- `eas-cli` (global install)
