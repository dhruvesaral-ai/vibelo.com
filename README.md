# Vibelo website

Run `npm install` and `npm run dev`. Vite proxies API calls to the Vibelo backend
at `http://localhost:3000` in development.

- `/creator-enquiry` (also `/`) is the public creator form.
- `/admin/enquiries` is the staff enquiry queue.
- `/admin/users` lists users and opens the create and edit forms.

Run the backend migrations before opening the admin pages. The pages and
their APIs currently open without sign-in.

For production, run `npm run build` and serve `dist` with an SPA fallback to
`index.html` so direct links work. Route `/api` to the backend at the same origin,
or set `VITE_API_BASE_URL` to the backend origin at build time.
