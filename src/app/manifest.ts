import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SpeakPrep AI — Field Journal IELTS',
    short_name: 'SpeakPrep AI',
    description:
      'Jurnal persiapan IELTS 4-skill berbasis Gemini AI: Speaking, Writing, Reading, Listening, 1v1 Talk, dan Vocab Deck.',
    start_url: '/',
    display: 'standalone',
    background_color: '#fbf8f1',
    theme_color: '#b5f23d',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/icon-maskable.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
  };
}
