# Going live

What is left between this project and real users. Nothing here is needed to keep
developing; do it when you are ready to share the app.

## 1. Before anyone outside your team signs up

- **Turn email confirmation back on**: Supabase dashboard > Authentication > Email
  provider > Confirm email. Without it, anyone can sign up with an address they do not own.
- **Restrict sign-up to your school**: set `allowed_domain` in the `handle_new_user`
  function (SQL Editor) and `EXPO_PUBLIC_SCHOOL_EMAIL_DOMAIN` in `.env`.
- **Fill in the legal text**: `src/app/legal.tsx` is a template. Replace the bracketed
  parts and have the wording checked.
- **Set the app's name and icon** in `app.json` (`name`, `slug`, `icon`, and
  `android.package` such as `com.yourname.campusmarket`).
- **Remove the database password from `.env`** if it is still there. Never commit `.env`.

## 2. Put the web app online

Build the website:

```bash
npx expo export --platform web
```

This creates a `dist` folder. Any static host can serve it. Two common options
(check their current free plans before relying on them):

- **Vercel**: push the project to GitHub, import it at vercel.com, and add the two
  `EXPO_PUBLIC_...` variables from `.env` in the project settings. `vercel.json` in
  this project already tells Vercel how to build and route it.
- **Netlify**: upload the `dist` folder with Netlify's drag-and-drop deploy. The `public/_redirects`
  file makes links such as `/listing/123` work when opened directly.

Then, in Supabase > Authentication > URL Configuration, set **Site URL** to your new
web address, so confirmation emails link to the live site.

## 3. Build the Android app (APK)

```bash
npm install -g eas-cli
eas login
eas init
eas build --profile preview --platform android
```

When it finishes, EAS gives you a link to download the APK. Share that link, or upload
the file to a GitHub release. Publishing on Google Play or the App Store needs a paid
developer account.

## 4. Payments

Card payment is prepared but switched off. The steps to connect a provider are at the
top of `src/lib/payments.ts`. Until then, orders are paid in person at the meet-up.

## 5. Still to build

- Password reset by email
- Push notifications for orders (the in-app bell already works)
- Admin screen for reports
- Automated tests and a GitHub Actions check
