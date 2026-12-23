# Android Release Register

| Version name / code | Requirements | Signed APK & AAB | Internal / Device Tests | Submission / Review | Rollout | Notes | Production Evidence |
|---|---|---|---|---|---|---|---|
| `0.9.0` / `4` | Pre-post-launch baseline (API 36, Google Ads attribution) | Prior signed release | 11 physical-device items deferred | Prior Play baseline | — | Do not disturb prior review | Baseline |
| `0.9.1` / `5` | PL-001, PL-002, PL-003 (`ReportEmployeePicker`), PL-005 (Sale editor parity), PL-006, PL-007, PL-008 (`CASH_TO_CASH`), PL-016 (GPS freeze fix), PL-019 (error mapping + `moneyAccountId`), PL-022 (3 editions) | Interim signed build: Run `50660388854`, artifact `SalesPunch360-play-release` (`20,430,733` bytes, ID `17380815080`) | Accepted as interim testing candidate only | Not published | — | Superseded by `0.9.2` / `6` | Interim |
| `0.9.2` / `6` | All `0.9.1` scope plus PL-003 (`LeadsScreen` pickers), PL-004 (`DateField` `showModeToggle`), PL-018 (stable `FollowUpDialog` key), and PR #407 memory optimisations | Interim signed build: Run `50713361202`, artifact `SalesPunch360-play-release` (`20,426,504` bytes, ID `17401288233`) | Accepted as testing candidate | Not published | — | Superseded by `0.9.3` / `7` | Interim |
| `0.9.3` / `7` | All `0.9.2` scope plus PL-005 (separate **Add Image** / **Add Document** pickers in `SaleAttachmentControls.kt` + backend atomic inline `newParty`), PL-009 (backend/Web direct non-cash owner asset contribution), PL-010–015 (More Transactions persistent toggles, SVG sales trend, Cheques/Loans cards) | Building via `android-play-store-release.yml` after merge | Pending physical-device testing (PL-001 nav bars, PL-007 Privacy dialog, PL-016 dense GPS route map, PL-017 live telecaller attendance, PL-018 E2E lead assign/delete, PL-019 bank/UPI sale & reversal, PL-021/PL-022 live OTP, plus 11 prior deferred physical-device items) | **Approval required before Play upload** | Pending | No Play Store publication performed | Pending |

> Note: Memory optimisation PR #407 (`f0dbfcd`) passed all 7/7 checks (including `native-rendering` with `nativeMapAndLargeInventoryComposeMemory`) and merged into `main` with `.github/workflows/android-memory-audit-suite.yml` set to manual-only (`workflow_dispatch`). OSMDroid tile cache and streaming upload optimisations remain deferred pending physical-device evidence.
>
> **Unreleased `main` changes since `0.9.3` / `7` (no new APK/AAB generated, version unchanged):** #416 (`MoneyEditor` / `LoginScreen`), #417–#418 (`FullScreenDialog` safe areas), #419 (`ParityFakeApi` + 26 VM screens), #420 (`DateField`, `PurchaseScreen`, PL-009 `AssetFundingScreen`), #421 (`RegistrationPhoneOtp` Firebase `errorCode` diagnostics, `AccountSalesScreen`, `TeamAttendanceScreen`), #422 (`Print Amount on Challan` via shared server PDF), #423 (atomic `newParty` on Android Sale Save, Android `SalesTrendLineChart` / `Open Cheques` / `Active Loans`, all 7 More Transactions toggles), #424 (`ChallanReturnDialog`, `ApiClient.challanReturnOptions/createChallanReturn`, `DELIVERY_CHALLAN_RETURN` PDF preview, updated `Goods Return` settings copy), #425 (register reconciliation + multi-partner opening balance tests), and this PR (`pwa-install` overlap fix + `b2_vm_account_dashboard` & `b2_vm_general_settings` parity captures, **40 total emulator PNGs**).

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

