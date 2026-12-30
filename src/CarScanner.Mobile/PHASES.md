# CarScanner Mobile - Plan razvoja (Ionic + Angular + Capacitor)

## Pregled projekta

Mobilna aplikacija za CarScanner sistem, namijenjena zaposlenicima na terenu.
Koristi isti .NET backend API kao i web aplikacija.

- **Framework:** Ionic 8 + Angular 20 (standalone components)
- **Native:** Capacitor 8
- **State Management:** NgRx Signals
- **API URL (dev):** https://localhost:7270/api
- **Platforme:** Android + iOS

---

## Faza 1: Setup projekta i Auth sistem

### Status: ZAVRSENO

### Zadaci:
- [x] Kreirati Ionic Angular projekat sa Capacitor-om
- [x] Postaviti folder strukturu (core/, features/, shared/)
- [x] Kopirati core modele iz web aplikacije (ApiResponse, BaseEntity, PagedResult)
- [x] Kopirati konstante (api-endpoints, app.constants)
- [x] Kopirati environment fajlove
- [x] Implementirati ApiService
- [x] Implementirati TokenService
- [x] Implementirati AuthService
- [x] Implementirati HTTP interceptore (auth, tenant, error)
- [x] Implementirati auth guard i no-auth guard
- [x] Kopirati TenantService
- [x] Kreirati Login stranicu (Ionic UI)
- [x] Kreirati Tab layout (Dashboard, Inspekcije, Rentali, Damage Reports, Profil)
- [x] Postaviti routing sa lazy loading-om
- [x] Kopirati sve feature modele (Vehicle, Rental, Inspection, DamageReport, Client, Profile)
- [x] Kopirati sve feature servise

### Ključni fajlovi:
- `src/app/core/` - Auth, servisi, modeli, interceptori
- `src/app/layout/tabs/` - Tab navigacija
- `src/app/features/auth/login/` - Login stranica
- `src/environments/` - Environment konfiguracija

---

## Faza 2: Dashboard + Vozila (read-only)

### Status: ZAVRSENO

### Zadaci:
- [x] Kreirati Dashboard stranicu sa ključnim metrikama (forkJoin za sve servise)
- [x] Klikabilne stat kartice - navigacija na feature
- [x] Nedavni rentali sekcija na dashboardu
- [x] Kreirati Vehicle list stranicu (Ionic ion-list)
- [x] Kreirati Vehicle detail stranicu (ion-card sa image sliderom)
- [x] Implementirati pull-to-refresh na listama
- [x] Implementirati infinite scroll za paginaciju
- [x] Dodati search functionality na vehicle listu

### Ključni fajlovi:
- `src/app/features/dashboard/pages/dashboard.page.ts`
- `src/app/features/vehicles/pages/vehicle-list/vehicle-list.page.ts`
- `src/app/features/vehicles/pages/vehicle-detail/vehicle-detail.page.ts`

---

## Faza 3: Rentali (pregled + promjena statusa)

### Status: ZAVRSENO

### Zadaci:
- [x] Kreirati Rental list stranicu sa segment filterom (Svi/Aktivni/Zavrseni)
- [x] Kreirati Rental detail stranicu
- [x] Implementirati promjenu statusa rentala (Pending → Pickup → Active → Return → Completed)
- [x] Cancel rental sa potvrdom (AlertController)
- [x] Status badges sa bojama
- [x] Pull-to-refresh i infinite scroll

### Ključni fajlovi:
- `src/app/features/rentals/pages/rental-list/rental-list.page.ts`
- `src/app/features/rentals/pages/rental-detail/rental-detail.page.ts`

---

## Faza 4: Inspekcije + Kamera (core mobile feature)

### Status: ZAVRSENO

### Zadaci:
- [x] Kreirati Inspection list stranicu sa filterom (Sve/Aktivne/Zavrsene)
- [x] Kreirati Inspection detail stranicu sa photo grid-om
- [x] Implementirati CameraService (Capacitor Camera API)
- [x] Photo capture za svaku poziciju (Front, Back, Left, Right)
- [x] Upload fotografija na server sa progress indikatorom
- [x] Označavanje inspekcije kao završene (sa input za current mileage)
- [x] Toast notifikacije za uspjeh/gresku

### Capacitor plugini instalirani:
- `@capacitor/camera` - Pristup kameri

### Ključni fajlovi:
- `src/app/features/inspections/pages/inspection-list/inspection-list.page.ts`
- `src/app/features/inspections/pages/inspection-detail/inspection-detail.page.ts`
- `src/app/core/services/camera.service.ts`

---

## Faza 5: Damage Reports pregled

### Status: ZAVRSENO

### Zadaci:
- [x] Kreirati Damage Report list stranicu sa status ikonama
- [x] Kreirati Damage Report detail stranicu
- [x] Prikazati AI analizu rezultata
- [x] Prikazati damage items sa severity chip-ovima (Minor/Moderate/Severe)
- [x] Estimated cost prikaz (CurrencyPipe EUR)
- [x] Pokretanje AI analize sa mobilne (trigger button)
- [x] Error prikaz za failed analize

### Ključni fajlovi:
- `src/app/features/damage-reports/pages/damage-report-list/damage-report-list.page.ts`
- `src/app/features/damage-reports/pages/damage-report-detail/damage-report-detail.page.ts`

---

## Faza 6: Offline support + Push notifikacije

### Status: NIJE POCETO

### Zadaci:
- [ ] Implementirati NetworkService (Capacitor Network API)
- [ ] Implementirati OfflineQueueService (queue za API pozive kad nema interneta)
- [ ] Keširanje podataka lokalno (Capacitor Preferences)
- [ ] Sync mehanizam - automatski upload kad se internet vrati
- [ ] Offline indikator u UI-u
- [ ] Push notifikacije setup (Firebase Cloud Messaging)
- [ ] Notifikacija kad AI analiza završi
- [ ] Notifikacija za nove inspekcije
- [ ] Badge count na app ikoni

### Capacitor plugini:
- `@capacitor/network` - Network status
- `@capacitor/preferences` - Lokalni storage
- `@capacitor/push-notifications` - Push notifikacije

### Ključni fajlovi:
- `src/app/core/services/network.service.ts`
- `src/app/core/services/offline-queue.service.ts`
- `src/app/core/services/push.service.ts`

---

## Faza 7: Polish, testing, build

### Status: NIJE POCETO

### Zadaci:
- [ ] Biometrijska autentifikacija (Fingerprint/Face ID)
- [ ] Splash screen i app ikona
- [ ] Loading states i skeleton screens
- [ ] Error handling i user-friendly poruke
- [ ] Haptic feedback na akcijama
- [ ] Dark mode podrska
- [ ] Android build (APK/AAB)
- [ ] iOS build (IPA) - potreban macOS
- [ ] End-to-end testiranje na uredjajima
- [ ] Performance optimizacija
- [ ] App store priprema (screenshots, opisi)

### Capacitor plugini:
- `@capacitor/splash-screen`
- `@capacitor/status-bar`
- `@capacitor/haptics`
- `@capacitor-community/biometric-auth`

---

## Napomene

### Reuse iz web aplikacije:
- **100% reuse:** Svi modeli, API servisi, interceptori, guards, konstante
- **Djelimičan reuse:** Auth store (prilagodjen za mobile navigaciju)
- **Novi kod:** Sve komponente (Ionic UI), Camera service, Offline service, Push service

### Environment Setup:
```bash
# Pokretanje u browseru
ionic serve

# Build za Android
ionic cap build android

# Build za iOS (samo na macOS)
ionic cap build ios

# Sync promjene sa native projektima
ionic cap sync
```

### Korisni linkovi:
- Ionic docs: https://ionicframework.com/docs
- Capacitor docs: https://capacitorjs.com/docs
- Capacitor plugins: https://capacitorjs.com/docs/plugins
