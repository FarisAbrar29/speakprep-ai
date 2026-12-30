import { Analytics } from '@vercel/analytics/next';
import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Inter, Source_Serif_4 } from 'next/font/google';
import { AuthSyncProvider } from '@/components/AuthSyncProvider';
import './globals.css';

const bricolage = Bricolage_Grotesque({
  variable: '--font-display-face',
  subsets: ['latin'],
  display: 'swap',
  weight: ['700', '800'],
});

const inter = Inter({
  variable: '--font-ui',
  subsets: ['latin'],
  display: 'swap',
});

const sourceSerif = Source_Serif_4({
  variable: '--font-reading',
  subsets: ['latin'],
  display: 'swap',
  style: ['normal', 'italic'],
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || 'https://speakprep-ai.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'SpeakPrep AI — Field Journal Persiapan IELTS',
  description:
    'Jurnal persiapan IELTS berbasis Gemini AI: simulasi Speaking, AI Writing Evaluator, Reading & Listening Lab, 1v1 AI Talk, dan Personal Vocab Deck.',
  openGraph: {
    title: 'SpeakPrep AI — Field Journal Persiapan IELTS 4-Skill',
    description:
      'Latihan Speaking, Writing, Reading, Listening, 1v1 AI Talk, dan Full Mock Exam berbasis Gemini AI. Gratis BYOK, sinkron cloud, siap Android & iOS.',
    url: '/',
    siteName: 'SpeakPrep AI',
    locale: 'id_ID',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SpeakPrep AI — Field Journal Persiapan IELTS 4-Skill',
    description:
      'Latihan Speaking, Writing, Reading, Listening, 1v1 AI Talk, dan Full Mock Exam berbasis Gemini AI. Gratis BYOK, sinkron cloud, siap Android & iOS.',
  },
  appleWebApp: {
    capable: true,
    title: 'SpeakPrep AI',
    statusBarStyle: 'default',
  },
  icons: {
    icon: '/icon.svg',
  },
};

export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbf8f1' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0f0e' },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('ielts_theme_v1');if(t==='dark'){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${bricolage.variable} ${inter.variable} ${sourceSerif.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <AuthSyncProvider>{children}</AuthSyncProvider>
        <Analytics />
      </body>
    </html>
  );
}
