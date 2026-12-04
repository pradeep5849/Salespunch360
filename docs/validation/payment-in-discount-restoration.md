# Payment-In discount restoration

The current Web and Android Customer Payment-In screens omitted the existing optional payment discount controls. Restore them in the current layout, gated by the existing payment-discount setting, without changing settlement services, permissions, subscription payments, or accounting rules.

Selecting Apply payment discount enables explicit single-invoice allocation. Cash plus discount must not exceed the selected invoice's outstanding balance; the saved cash amount remains the actual cash received. Normal multi-invoice links and unused credit remain available with discount mode off. Context changes clear incompatible allocations, and Save & New resets discount mode. Android rejects stale nonzero discounts if the setting is disabled before saving.

Regression coverage includes exact decimal allocation, invalid/excessive discounts, invoice context isolation, unchanged normal links, and retry payload stability. The end-to-end A103 test uses the current Payment-In controls on mobile and desktop and checks persisted cash, discount, allocation, journal, print, outstanding balance, duplicate submission, and disabled-setting rejection.

Local validation: 11 focused Web unit tests passed; both A103 browser viewport cases passed; strict production build passed. The parent browser repair passed the other 482 browser cases. These diagnostic results do not replace the unfiltered full validation workflow, including Android compilation, tests, and lint, required before merging.
