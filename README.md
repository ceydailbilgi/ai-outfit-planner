# AI Outfit Planner

A mobile closet management app built with React Native (Expo). Take or pick a photo of a clothing item, let Gemini AI describe it, and save it to your digital wardrobe backed by Supabase.

## Features

- Pick a clothing photo from your gallery
- Automatic analysis with Google Gemini: category, sub-category, color, seasons and warmth rating (1-5)
- Editable form, so you can correct the AI's suggestions before saving
- Photos stored in Supabase Storage, item data stored in a Supabase Postgres table
- Closet tab that lists the saved items

## Tech Stack

- React Native with Expo and Expo Router (file-based routing, tab navigation)
- TypeScript
- Supabase (Postgres, Storage)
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
2. Open **SQL Editor** and run the contents of `supabase/schema.sql`. It creates the `closet_items` table, the public `closet-images` storage bucket and demo access policies.
3. Make sure the `anon` role can use the table:

```sql
grant usage on schema public to anon;
grant select, insert on public.closet_items to anon;
```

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

Never commit `.env`. It is listed in `.gitignore`.

### 5. Run the app

```bash
npx expo start -c
```

Scan the QR code with [Expo Go](https://expo.dev/go) on your phone. Your phone and computer must be on the same network. The `-c` flag clears the cache, which you need whenever `.env` changes.

## Project Structure

```
app/
  _layout.tsx          Root Stack navigator
  (tabs)/
    _layout.tsx        Tab navigator
    index.tsx          Add clothing item screen
    closet.tsx         Closet list screen
src/lib/
  supabase.ts          Supabase client
  gemini.ts            Gemini image analysis
supabase/
  schema.sql           Database and storage setup
```

## Known Limitations

- **No authentication yet.** The Supabase policies are demo-only: anyone with the anon key can read and insert rows. Add login and per-user policies (`auth.uid() = user_id`) before storing real user data.
- **Gemini availability.** AI analysis requires a Gemini API project that has access to the model. If your project returns a `403` error, the free tier may be unavailable for it; try a key from a different project or enable billing. You can still fill in the form manually.

## Roadmap

- User authentication with per-user closets
- Outfit suggestions based on weather and warmth rating
- Edit and delete items

## Author

Ceyda İlbilgi