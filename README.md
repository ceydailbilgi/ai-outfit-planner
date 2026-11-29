# AI Outfit Planner

A mobile closet management app built with React Native (Expo). Sign in, take or pick a photo of a clothing item, let Gemini AI describe it, and save it to your private digital wardrobe backed by Supabase.

## Features

- Email and password authentication (Supabase Auth)
- Each user sees and manages only their own closet (row-level security)
- Pick a clothing photo from your gallery
- Automatic analysis with Google Gemini: category, sub-category, color, seasons and warmth rating (1-5)
- Editable form, so you can correct the AI's suggestions before saving
- Photos stored in Supabase Storage, item data stored in a Supabase Postgres table
- Closet tab that lists your saved items

## Tech Stack

- React Native with Expo and Expo Router (file-based routing, protected routes, tab navigation)
- TypeScript
- Supabase (Auth, Postgres, Storage)
- Google Gemini API (`@google/generative-ai`)

## Getting Started

### 1. Clone and install

```bash
git clone https://github.com/ceydailbilgi/ai-outfit-planner.git
cd ai-outfit-planner
npm install
```

### 2. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Go to **Authentication** and make sure the **Email** provider is enabled. While developing, you can turn off **Confirm email** so new accounts can sign in immediately. Turn it back on before publishing the app.
3. Open **SQL Editor** and run the contents of `supabase/schema.sql`. It creates the `closet_items` table, per-user row-level security policies and the public `closet-images` storage bucket.
4. Copy your **Project URL** and **anon / public key** from **Project Settings → API**.

### 3. Get a Gemini API key

Create a key in [Google AI Studio](https://aistudio.google.com/apikey).

### 4. Configure environment variables

```bash
cp .env.example .env
```

Fill in `.env`:

```
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
EXPO_PUBLIC_GEMINI_API_KEY=your-gemini-key
```

Never commit `.env`. It is listed in `.gitignore`. Variables prefixed with `EXPO_PUBLIC_` are bundled into the app, so never put a Supabase `service_role` key here.

### 5. Run the app

```bash
npx expo start -c
```

Scan the QR code with [Expo Go](https://expo.dev/go) on your phone. Your phone and computer must be on the same network. The `-c` flag clears the cache, which you need whenever `.env` changes.

Create an account on the login screen, then add your first clothing item.

## Project Structure

```
app/
  _layout.tsx          Root Stack navigator, redirects based on auth state
  login.tsx            Sign in / sign up screen
  (tabs)/
    _layout.tsx        Tab navigator
    index.tsx          Add clothing item screen (with sign out)
    closet.tsx         Closet list screen
src/lib/
  supabase.ts          Supabase client
  gemini.ts            Gemini image analysis
supabase/
  schema.sql           Database, policies and storage setup
```

## Known Limitations

- **Photos are publicly readable by URL.** The `closet-images` bucket is public so images can be displayed easily. Only signed-in users can upload, but anyone who knows an image URL can view it. Move to a private bucket with signed URLs if the photos are sensitive.
- **Gemini availability.** AI analysis requires a Gemini API project that has access to the model. If your project returns a `403` error, the free tier may be unavailable for it; try a key from a different project or enable billing. You can still fill in the form manually.

## Roadmap

- Outfit suggestions based on weather and warmth rating
- Edit and delete items
- Private storage with signed image URLs
- Password reset flow

## Author

Ceyda İlbilgi