# Transcribeio

A browser-based English audio transcriber with account-based transcript storage and one-time lifetime access. Whisper runs locally in a Web Worker; source audio is never uploaded to the application server.

## SaaS setup

1. Create a Supabase project, run `supabase/schema.sql` in the SQL editor, and set the site URL and `/auth/callback` redirect URL in Supabase Auth settings.
2. Copy `.env.example` to `.env.local` and fill in the Supabase secret key. The public URL and publishable key default to this project's values; set both variables to use another project. The JWKS URL is optional; the Supabase SDK handles session verification.
3. Checkout is currently a placeholder: `/api/checkout` returns 503 and cannot create a Stripe session. Before launch, restore checkout, configure Stripe keys and a webhook for `checkout.session.completed` and `checkout.session.async_payment_succeeded`, and verify the purchase flow.
4. Set your real business contact, refund policy, governing business information, and legal details in the Privacy Policy and Terms before launch. The displayed placeholder price is $49 USD; set the actual checkout price when payments are implemented.

The Supabase secret key is server-only and is used solely to grant paid access after a verified Stripe webhook. Never expose it in a `NEXT_PUBLIC_` variable. Deploy on a platform that supports Next.js server routes. Configure the public site URL and HTTPS before accepting payments. New accounts cannot enter the studio until checkout is restored and access is granted.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The standalone audio-combining page is available at [http://localhost:3000/combine](http://localhost:3000/combine), or from the **Combine audio** link in the app header.

## How it works

- Select an MP3, WAV, M4A, AAC, OGG, FLAC, or WebM file (up to 500 MB), then play it in the built-in player.
- To combine a recording split into multiple files, open the **Combine audio** page, add each part in order, reorder parts with the arrows if needed, then choose **Combine audio parts**. Parts are joined end-to-end with no added silence and converted locally to mono 16 kHz WAV. Download the combined WAV or encode and download a mono 64 kbps MP3 locally in a Web Worker; either file can be opened on the transcription page.
- Choose Whisper Tiny for faster inference or Whisper Base for improved accuracy. Both models are English-only. Whisper Base uses WASM to avoid WebGPU buffer errors; Tiny may use WebGPU.
- The first run downloads model weights from Hugging Face. Model assets are cached in browser IndexedDB; offline use on later visits depends on the cache remaining available and the browser allowing that storage.
- Inference runs in a dedicated Web Worker. Tiny uses WebGPU when the browser and device support it; Base and unsupported devices use WASM. If WebGPU fails while loading or transcribing Tiny, a fresh WASM worker resumes from the failed chunk and keeps already transcribed words.
- Audio is decoded to mono 16 kHz and sent only to the local worker. Long recordings are transcribed in overlapping 30-second chunks. Word timestamps from Whisper are combined on the original timeline, with overlapping words deduplicated.
- Optionally enable **Use a reference script** and paste the script or upload a plain-text `.txt` file. The supplied spelling, capitalization, and punctuation become the transcript; Whisper word timestamps are aligned to the script in order. Extra recognized speech after the script ends is retained with its original timing. The completion status reports direct word matches, while unmatched words get estimated positions that should be reviewed. Reference scripts are processed locally and are not uploaded.
- Set **Transcript starts at** for recordings split into parts (for example, `2:22` or `0:02:22`). The offset applies to displayed timestamps and TXT/SRT/VTT exports; playback and seeking remain relative to the uploaded clip starting at `0:00`.
- The timestamp engine places each word once, by its actual start time, into consecutive configurable intervals (2 seconds by default). Empty intervals are retained by default; the final interval ends at the recording duration.
- Edit, search, copy, delete, and seek through the flowing paragraph transcript. Inline markers use `(m:ss)` format while preserving the 2-second timeline; TXT exports use the same paragraph layout. SRT and WebVTT exports retain their standard timestamp formats.

## Browser and privacy notes

Initial model downloads require internet access and may be large. After a successful download, cached model files can be reused offline if the browser has retained them. Audio files are not included in model downloads and are never transmitted by this application.

WebGPU support depends on the browser, operating system, and device. The WASM fallback is more broadly available but can be slower, particularly with Whisper Base. Audio decoding is provided by the browser's Web Audio codecs, so format support can vary by browser even though all requested extensions are accepted. If decoding fails, try a current browser or convert the file to WAV/MP3 locally.

Very long or high-resolution recordings require substantial memory while the browser decodes audio. The app rejects decoded audio buffers estimated to exceed 768 MiB and reports recoverable decoding, download, worker, and inference errors. Splitting a large file into shorter recordings is the recovery option when device memory is limited.

## Project layout

```text
app/                    Next.js App Router entry and global styles
components/             Upload, player, settings, progress, editor, and exports
components/ui/           Small shadcn-style button, card, and switch primitives
hooks/use-transcription.ts
lib/                    Audio preparation, IndexedDB cache, timestamps, exports
workers/transcription.worker.ts
types/transcription.ts
```

## Checks

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```

The tests cover consecutive intervals, silence, boundary words, duplicate-timestamp suppression, reference-script alignment and mismatch handling, edited transcript output, and SRT/VTT millisecond formatting. To check a browser/device end-to-end, use short and long speech recordings, recordings with pauses, and each target codec; verify the detected word times and transcript against the audio because ASR timestamps and recognition accuracy are model estimates, not studio-grade ground truth.
