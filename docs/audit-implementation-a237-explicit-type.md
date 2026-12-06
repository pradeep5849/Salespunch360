# A237 — unavailable explicit transaction type

An omitted transaction type still opens the first type available to the signed-in user. A type explicitly named in the URL is now preserved only when it is allowed; an unavailable or invalid type produces a clear message and a link back to choose an available entry. It no longer silently opens a different sale, purchase, receipt, or payment form.

The change covers the Web commercial document entry and money entry routes. Existing role checks and server-side type validation remain authoritative; this is a route and user-feedback correction, not a permission change. Regression tests cover default selection and unavailable explicit selections.
