# N156-F02 — native settlement application destination

Settlement application records now carry the linked commercial document type alongside their existing generic Web href. Android uses that type to map generic transaction hrefs to the existing native Purchase or Sales detail route. Existing specific hrefs and unsupported document types are unchanged.

The Web href remains unchanged. No API authorization, tenant or branch scope, payment state, or settlement mutation behavior changes. Regression tests cover purchase and sales routing plus preservation of specific and unknown destinations.
