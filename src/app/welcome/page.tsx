import type { Metadata } from 'next';
import { WelcomeLanding } from '@/components/WelcomeLanding';

export const metadata: Metadata = {
  title: 'SpeakPrep AI — Latihan IELTS 4-Skill Berbasis AI (Gratis BYOK)',
  description:
    'Latihan Speaking, Writing, Reading, Listening, 1v1 AI Talk, dan Full Mock Exam dengan evaluasi rubrik resmi IELTS. Gratis selamanya (BYOK), sinkron cloud, jalan di Android & iOS.',
};

export default function WelcomePage() {
  return <WelcomeLanding />;
}
