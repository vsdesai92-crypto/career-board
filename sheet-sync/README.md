# Sheet sync setup (once, about 5 minutes)

The site can copy your Kanban board, job statuses and People list to a Google Sheet you own, a moment after each change. It is off until you set it up. Nothing else can read or write the sheet: the web app only accepts requests that carry your token.

1. Create a new Google Sheet, for example "Career board".
2. **Extensions → Apps Script**. Delete what is there, paste the whole of [`Code.gs`](Code.gs), and save.
3. **Deploy → New deployment → type: Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone** (the site calls it from your browser; the token is what keeps others out)
   - Deploy, allow the permissions, and copy the **Web app URL** (it ends in `/exec`).
4. Reload the sheet. A **Career sync** menu appears. Choose **Show token** and copy it.
5. On the site, click **Sheet sync**, paste the URL and the token, click **Test**, then **Save**.
6. Repeat step 5 on each device (phone, laptop). The URL and token stay in that browser only.

Tabs: `Kanban`, `Jobs` (only roles you gave a status), `People`. Each sync rewrites its tab, so edit in the site, not in the sheet.

If the token leaks, use **Career sync → Make a new token** and paste the new one on each device.

If you change `Code.gs` later, use **Deploy → Manage deployments → Edit → Version: New version** so the URL stays the same.
