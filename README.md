# Vibelo website

Run `npm install` and `npm run dev`. The website uses the Vibelo backend at
`https://129.121.134.79` by default. Set `VITE_API_BASE_URL=` in `.env` to
use Vite's local proxy to `http://localhost:3000` during development.

- `/creator-enquiry` (also `/`) is the public creator form.
- `/admin/enquiries` is the staff enquiry queue.
- `/admin/users` lists users and opens the create and edit forms.

Run the backend migrations before opening the admin pages. The admin pages
and their APIs currently allow access without signing in.
Creator login numbers are managed under Users. The creator must have at least
two photos and a voice intro before going online.

For production, run `npm run build` and serve `dist` with an SPA fallback to
`index.html` so direct links work. Set `VITE_API_BASE_URL` at build time if
the hosting environment needs a different backend origin.
