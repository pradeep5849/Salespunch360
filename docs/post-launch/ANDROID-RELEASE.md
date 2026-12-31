# Android Release Register

| Version name / code | Requirements | Signed APK & AAB | Internal / Device Tests | Submission / Review | Rollout | Notes | Production Evidence |
|---|---|---|---|---|---|---|---|
| `0.9.0` / `4` | Pre-post-launch baseline (API 36, Google Ads attribution) | Prior signed release | 11 physical-device items deferred | Prior Play baseline | — | Do not disturb prior review | Baseline |
| `0.9.1` / `5` | PL-001, PL-002, PL-003 (`ReportEmployeePicker`), PL-005 (Sale editor parity), PL-006, PL-007, PL-008 (`CASH_TO_CASH`), PL-016 (GPS freeze fix), PL-019 (error mapping + `moneyAccountId`), PL-022 (3 editions) | Interim signed build: Run `50660388854`, artifact `SalesPunch360-play-release` (`20,430,733` bytes, ID `17380815080`) | Accepted as interim testing candidate only | Not published | — | Superseded by `0.9.2` / `6` | Interim |
| `0.9.2` / `6` | All `0.9.1` scope plus PL-003 (`LeadsScreen` pickers), PL-004 (`DateField` `showModeToggle`), PL-018 (stable `FollowUpDialog` key), and PR #407 memory optimisations | Interim signed build: Run `50713361202`, artifact `SalesPunch360-play-release` (`20,426,504` bytes, ID `17401288233`) | Accepted as testing candidate | Not published | — | Superseded by `0.9.3` / `7` | Interim |
| `0.9.3` / `7` | All `0.9.2` scope plus PL-005 (separate **Add Image** / **Add Document** pickers in `SaleAttachmentControls.kt` + backend atomic inline `newParty`), PL-009 (backend/Web direct non-cash owner asset contribution), PL-010–015 (More Transactions persistent toggles, SVG sales trend, Cheques/Loans cards) | Prior signed build: Run `50724078688`, artifact `17404869761` | Superseded by `0.9.4` / `8` | Not published | — | Superseded testing candidate | Interim |
| `0.9.4` / `8` | All merged post-launch improvements through `5f51583` (#416–#429): `FullScreenDialog` safe areas, PL-009 Android `AssetFundingScreen`, `DateField`/`PurchaseScreen`/`AccountSalesScreen`/`TeamAttendanceScreen` fixes, Firebase OTP `errorCode` diagnostics (`RegistrationPhoneOtp.kt`), atomic Android `newParty` on Sale Save, `SalesTrendLineChart`, `Open Cheques`, `Active Loans`, all 7 More Transactions toggles, `ChallanReturnDialog` + `DELIVERY_CHALLAN_RETURN` PDF preview, `Print Amount on Challan`, and 43/43 emulator parity captures | **Signed APK built:** Run `51257596839`, artifact `17631037916` (`6,442,387` bytes, **APK only — no AAB**) | Physical-device testing confirmed OTP delivery works; flagged 4 fixes (product explanation, country code selector, `Resend OTP` safe-area overlap, company-wide onboarding gate) — **fixed in PR #430 & #431** | **Not published** | — | Superseded by `0.9.5` / `9` | Tested on device |
| `0.9.5` / `9` | All `0.9.4` scope plus PR #430 (`04b53dc`) & PR #431 (`71bc4a9`): inline product explanation below product selector, global reusable `CountryPhoneField` (`[🇮🇳 +91 ▼]`, E.164, `91`-prefix preserved), registration/login safe-area fix (`Resend OTP` clear of gesture & 3-button nav bars), company-wide onboarding restriction requiring BOTH email verification and company setup across all 3 editions + HTTP `403 ONBOARDING_REQUIRED` consistency + 4×3 unit test matrices (Firebase OTP/reCAPTCHA/Play Integrity/SMS policies unchanged) | **Signed APK built:** Run `51343812409`, artifact `17668786298` (`6,451,934` bytes, **APK only — no AAB**) | Physical-device testing flagged login block when email unverified & blank light-blue GPS route map — **fixed in PR #433 (`926b4a8`)** | **Not published** | — | Superseded by `0.9.6` / `10` | Tested on device |
| `0.9.6` / `10` | All `0.9.5` scope plus PR #433 (`926b4a8`): sequential company onboarding across all 3 editions + OSMDroid blank GPS map fix + Retry map | **Signed `0.9.6` APK built:** Run `51525195798`, artifact `17744665129` (`6,459,148` bytes, **APK only — no AAB**) | `0.9.6` physical-device testing flagged unlocked/empty primary mobile & need for Change Mobile Number — **fixed in PR #435 (`d690b2e`)** | **Not published** | — | Superseded by `0.9.61` / `11` | Tested on device |
| `0.9.61` / `11` | All `0.9.6` scope plus PR #435 (`d690b2e`): auto-populated & locked verified primary mobile (`✓ Verified \| Change Mobile Number`), new-number-only Firebase OTP Change Mobile dialog (`POST /api/v1/mobile/auth/change-mobile`), atomic user+company+branch phone sync, `PRIMARY_PHONE_LOCKED` backend guard, editable alternate `CountryPhoneField`, email+password login & sequential onboarding preserved (Firebase OTP/reCAPTCHA/Play Integrity/SMS policies unchanged). *(PR #437 dependency security remediation is Web/backend-only; Android version stays `0.9.61` / `11`.)* | **Signed `0.9.61` APK built:** Run `51903241739`, artifact `17895188210` (`7,366,078` bytes APK / `6,465,626` bytes ZIP, **APK only — no AAB**) | Physical-device UI & Firebase OTP verification **pending** | **Not published** | — | Current signed testing APK; no new APK generated in PR #437 | Built (`51903241739`); device test pending |

> Note: Memory optimisation PR #407 (`f0dbfcd`) passed all 7/7 checks (including `native-rendering` with `nativeMapAndLargeInventoryComposeMemory`) and merged into `main` with `.github/workflows/android-memory-audit-suite.yml` set to manual-only (`workflow_dispatch`). OSMDroid tile cache and streaming upload optimisations remain deferred pending physical-device evidence.

## Consolidated Physical-Device Testing Checklist

### A. Post-Launch Physical-Device Checks (PL-001 to PL-022)
1. **PL-001 (Safe areas):** Verify gesture nav & 3-button nav, IME keyboard, rotation, and app resume across all 10 full-screen dialogs and 6 fixed bars.
2. **PL-002 (Expandable menus):** Tap-through expand/collapse and role-gated visibility across Sales, Accounts, and Plus.
3. **PL-003 / PL-004 (Selectors & date pickers):** Scroll/touch ergonomics on long dropdown lists and FY/timezone date range selection.
4. **PL-005 (Transaction editor & atomic `newParty`):** Camera/PDF attachment picker, inline party creation rollback on forced error, GST/stock/ledger E2E.
5. **PL-006 (Pricing handoff):** Tap "View Plans & Pricing" → external browser opens `https://www.salespunch360.com/pricing`.
6. **PL-007 (Privacy & Attribution Choices):** Uncheck toggles, force-close & reopen app, confirm `(false, false)` persists and gates Firebase.
7. **PL-008 (Cash & Bank):** Post live `CASH_TO_CASH`, Deposit, Withdraw transfers and inspect history.
8. **PL-009 (Owner Capital & Non-Cash Asset Contribution):** Post direct non-cash owner asset contribution and verify `DR FIXED_ASSETS / CR Owner Capital` + Asset register entry.
9. **PL-010–PL-015 (Challan Return, Print Amount on Challan & Dashboard):** Post full & partial Delivery Challan Return to original & alternate same-branch warehouse; verify excess/invoiced blocks, `DELIVERY_CHALLAN_RETURN` PDF with `Print Amount on Challan` ON and OFF, and live Dashboard chart/Cheques/Loans cards.
10. **PL-016 (GPS route report):** Load dense 355-pt / 61.53 km route; verify smooth pan/zoom/scroll with zero freeze.
11. **PL-017 (Telecaller attendance):** Live punch-in/out and geofence enforcement for an active telecaller.
12. **PL-018 (Leads E2E):** Create, assign, delete, and retry lead/follow-up on flaky network without duplicates.
13. **PL-019 (Sale posting & `moneyAccountId`):** Live Bank/UPI sale posting and reversal.
14. **PL-021 / PL-022 (Firebase Phone OTP — OPEN):** Install next signed build on a physical Android device, run registration OTP, capture exact non-PII `FirebasePhoneOtp` `errorCode` if any failure occurs, and complete E2E sign-up + login across all 3 editions.

### B. 11 Prior Deferred Master Audit Physical-Device Certification Items
1. Background Field Force Tracking across 30–60 minutes with screen locked and Doze mode active.
2. Hardware camera capture for attendance selfie with GPS metadata & EXIF rotation.
3. Hardware camera barcode/QR scanning in Inventory/Sales on multiple lighting conditions.
4. OEM battery-optimisation / foreground service notification survival (Samsung / Xiaomi / OnePlus / Pixel).
5. Play Integrity attestation token verification on real GMS-certified hardware.
6. Biometric / device passcode screen-lock handoff and session re-auth.
7. Large file/image upload over real mobile LTE/4G with interruption & retry.
8. Offline queue / flaky-network duplicate prevention on live sales & expense submission.
9. Push notification / FCM delivery while app is backgrounded or killed.
10. Bluetooth/OS system PDF print & share intent handoff to real WhatsApp/SMS/print apps.
11. Low-RAM physical device memory profiling (OSMDroid tile cache & streaming upload check).



---

## Post-0.9.61 Corrections Merged to `main` (No New APK Built Yet — Version Held at `0.9.61` / `versionCode 11`)

- **PR #438 (`f0398a7`):** C01 Verified Email Lock, C02 Change Email Address (`ChangeEmailDialog` + atomic backend), C03 Sales Team Structure hierarchy cards, C04 Privacy Choices moved from Billing to Operational Settings & Account General Settings, C05/C06 Primary Admin / Primary Account Admin Included + Additional Admin / Additional Account Admin seat labels.
- **PR #439 (`ed48afd`):** C10 Operational Settings persistence (`Double?` coordinates, `ApiClient` `encodeDefaults = true`, decoupled `office_geofence` / `office_location` / `customer_geofence` / `travel` updates, locked `Edit / Save / Cancel` controls, GPS-only `Load Current Location` office coordinates), C11 Dashboard GPS synchronization (`CompanySettingsEvents` + `LaunchedEffect` reload + Live Track empty states). Passed `Targeted validation` (`web`, `migration`, `android`), `Production build Lighthouse`, and `Android rendering validation` (emulator instrumentation).
- **PR #440 (`efab05e`, Wave 3):** C07 Global `DateField` calendar picker applied across Add/Edit User and 20+ Android Account/Sales/Inventory/Money/Report screens; C08 reusable `PasswordField` with independent eye toggles & immediate mismatch indication; C09 global `AppFeedback` + `AppFeedbackSnackbarHost` in `AppShell` & `NativeAccountApp` plus inline dialog errors and confirmed action-specific feedback on Edit User (`Save Details`, `Save Role`, `Travel Expense`) and Operational Settings.
- **PR #441 (`49acc5b`, Pre-APK Completion Batch):** C07 completed across the final **7** manual date screens (`VendorPaymentScreen`, `AccountReportsScreen`, `FinancialYearScreen`, `SalesDocumentEditor`, `AssetScreen`, `JournalScreen`, `AccountMasterScreen`) using `DateField` — **0** manual date-only inputs remain. C09 completed via reusable `mirrorActionFeedback` (`ActionFeedbackMirror.kt`) wired into **26** mutation ViewModels (joining `LeadsViewModel`, `AccountMasterViewModel`, `CompanyViewModel`, `EmployeesViewModel`).
- **Release `0.9.62` (`versionCode 12`) — Automated Keyless Google Play Release (WIF):**
  - Configured `.github/workflows/android-play-store-release.yml` (manual `workflow_dispatch` only — never auto-publishes on merge) using `google-github-actions/auth@9f7340860df7cdfaba9f643d21e26ff0024a5e77` (`v3.1.0`) Workload Identity Federation (`projects/410233931276/locations/global/workloadIdentityPools/salespunch360-github/providers/github-actions`, service account `salespunch360-play-publisher@salespunch360-ee059.iam.gserviceaccount.com`, scope `https://www.googleapis.com/auth/androidpublisher`). Zero service account JSON keys used.
  - Added `scripts/android-signing/google-play-publisher.py` to verify Play Store access & `versionCode 12` availability before build, upload the signed AAB to `production`, and commit (submit for review).
  - Bumped `android/app/build.gradle.kts` to `versionName = "0.9.62"`, `versionCode = 12` (preserving `com.salespunch360.mobile`, permanent signing certificate, Firebase config, and upgrade compatibility).
  - **Physical-Device Testing Waiver:** Waived for `0.9.62` (`versionCode 12`) by repository owner; post-release testing will continue via the Google Play Store update.
  - Artifacts: Signed APK, signed AAB, certificate verification txt, and `SalesPunch360-play-release.sha256` (90-day retention).

## 2026-12-31 · Compatibility check

0.9.62 (12) unchanged. Isolated Kotlin serialization reproduced the null location metadata. Six JVM sync engine tests passed including HTTP 503 replay. PR #444 used a temporary unsigned CI build only. The owner confirmed End Attendance worked on a physical device with the existing Play Store installation after the backend rollout. No app update was needed. This confirmation covers checkout only.
