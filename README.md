# AI Outfit Planner

A cross-platform mobile app (React Native + Expo) that digitises your wardrobe. Take or pick a photo of a clothing item and a **Google Gemini** vision model automatically tags it (category, color, seasons, warmth level). The photo is stored in **Supabase Storage** and the item in a **Supabase (PostgreSQL)** table, and you can browse everything in a wardrobe gallery.

> **Status: in development.** Wardrobe management with AI tagging works. Outfit recommendations (the "planner" part) are not built yet, see the roadmap below.

## Features
- Pick a photo from the gallery; Gemini analyses it and pre-fills the form (category, sub-category, color, seasons, warmth 1-5).
- Edit the AI suggestion before saving.
- Upload the image to Supabase Storage and save the item to the database.
- Wardrobe screen: two-column gallery with pull-to-refresh.

## Tech stack
- **App:** React Native, Expo (file-based routing with Expo Router), TypeScript
- **AI:** Google Gemini API (`@google/generative-ai`), structured JSON output
- **Backend:** Supabase (PostgreSQL + Storage)

## How it works
```
Photo (expo-image-picker)
   └─► Gemini vision model ──► JSON: category, color, seasons, warmth
          └─► editable form ──► Supabase Storage (image) + closet_items table (metadata)
                                       └─► Wardrobe screen (FlatList gallery)
```

## Getting started
1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Create a Supabase project** and run [`supabase/schema.sql`](supabase/schema.sql) in the SQL Editor. It creates the `closet_items` table, the public `closet-images` bucket, and demo access policies.
3. **Get a Gemini API key** from [Google AI Studio](https://aistudio.google.com/).
4. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Then fill in `EXPO_PUBLIC_GEMINI_API_KEY`, `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Optionally set `EXPO_PUBLIC_GEMINI_MODEL` if the default model is retired.
5. **Run the app**
   ```bash
   npx expo start
   ```
   Open it in Expo Go on your phone or in an Android / iOS emulator.

## Project structure
```
app/
  _layout.tsx           # bottom tab navigation
  (tabs)/index.tsx      # add item: pick photo, AI tagging, save
  (tabs)/closet.tsx     # wardrobe gallery
src/lib/
  gemini.ts             # Gemini vision call + response validation
  supabase.ts           # Supabase client
supabase/schema.sql     # database table, storage bucket, demo policies
```

## Known limitations
- **No authentication yet.** Items are not tied to a user, and the demo policies let anyone with the anon key read and add rows. Per-user policies are the next step.
- **The Gemini API key is bundled into the app** (`EXPO_PUBLIC_` variables are readable by anyone who has the app). Before a public release the call should move to a server, for example a Supabase Edge Function.
- AI tags can be wrong, which is why the form stays editable.

## Roadmap
- [ ] Supabase Auth and per-user data
- [ ] Outfit recommendations based on category, season and warmth
- [ ] Weather-aware suggestions (`expo-location`)
- [ ] Move the Gemini call to a backend function
