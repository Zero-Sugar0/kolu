# Legal pages: open items

The Terms of Service (`/terms`) and Privacy Policy (`/privacy`) are live in the
app. Both name Yed as the business. Before launch or when the domain is ready,
finish these items and remove them from this list.

## Still to add

- **Contact email.** Both pages say to use the support option in the Yed app.
  Add a published email address (for example `support@<domain>`) to the Contact
  section of each page once the domain is set up.
- **Postal address.** Not on either page yet. Add it to the Contact section of
  each page when it is ready.
- **Refund policy.** The Terms say refund requests are reviewed individually.
  Write the actual policy and link it from the billing section.

## To confirm

- **Retention period.** The Privacy Policy says closed accounts are purged
  within 30 days of the request. The daily job waits 30 days, and live deletion
  stays off until `ACCOUNT_PURGE_ENABLED=true`. Confirm the flag is on before
  treating that promise as live.
- **Governing law.** The Terms use "the place where Yed is operated". Replace
  this with a named jurisdiction and courts once the company is registered.
- **Analytics.** The Privacy Policy says only session cookies are set and no
  advertising trackers are used. The app currently loads Vercel Analytics
  (`@vercel/analytics` in `app/layout.tsx`). Update the Cookies section, or
  remove Analytics, before treating the policy as final.

## Already decided

- Yed does not use customer information to train AI models. The Privacy Policy
  states this.
- Users can delete their information at any time from within Yed.
