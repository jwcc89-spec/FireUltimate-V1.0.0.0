# 2026-12-09 Stage 8 texting

- Operator approved schema, migration and the admin-key route; migration named `20261209100000_add_messaging_settings` (additive: TenantMessagingSettings, PhoneVerification, PersonnelDetails.smsDisabledAt).
- server/notifications: smsProvider (Twilio Messaging Service, log mode default), phoneVerify (bcrypt hash, 10 min, 5 tries, 60 s resend), textLimit (UTC month count), dispatch adds sms rows (confirmed phone + department number + not opted out; quiet hours hold), outboxWorker sends sms, skips at the limit (one in-app admin warning per month), 21610 turns texting off for that person.
- Routes: POST /api/personnel/me/phone/send-code and /verify; preferences GET/PUT now carry sms + text status; rules GET returns text usage; platform route PUT /api/admin/tenants/:slug/messaging (x-platform-admin-key; smsFromNumber E.164, monthlyTextLimit).
- UI: Settings > Profile Send code / Confirm; Settings > Notifications Text checkbox enabled when ready; Admin > Notifications shows "Texts this month: x / limit" and Type column in the outbox.
- Live env vars (Render): MESSAGING_MODE=live, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_MESSAGING_SERVICE_SID. In log mode the confirmation code is printed in the server log only.
- Tests: new unit tests for sms dispatch, limit, 21610, verification. npm test: only the 2 known failures.
