# Vibelo website

Run `npm install` and `npm run dev`. The website uses the Vibelo backend at
`https://129.121.134.79` by default. Set `VITE_API_BASE_URL=` in `.env` to
use Vite's local proxy to `http://localhost:3000` during development.

- `/creator-enquiry` (also `/`) is the public creator form.
- `/admin/enquiries` is the staff enquiry queue.
- `/admin/users` lists users and opens the create and edit forms.

Run the backend migrations before opening the admin pages. Add the website
origin to the Google OAuth web client's authorized JavaScript origins.
A user must already have a verified Google identity linked in the Vibelo
database and be manually assigned the `admin` role before using the dashboard.
Creator login numbers are managed under Users. The creator must have at least
two photos and a voice intro before going online.

For production, run `npm run build` and serve `dist` with an SPA fallback to
`index.html` so direct links work. Set `VITE_API_BASE_URL` at build time if
the hosting environment needs a different backend origin.
