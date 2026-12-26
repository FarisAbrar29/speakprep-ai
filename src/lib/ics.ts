function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function escapeIcsText(val: string): string {
  return val.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
}

function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

function toIcsStamp(dateKey: string, timeHHMM: string): string {
  const [hh, mm] = timeHHMM.split(':').map(Number);
  return `${dateKey.replace(/-/g, '')}T${pad2(Number.isFinite(hh) ? hh : 19)}${pad2(Number.isFinite(mm) ? mm : 0)}00`;
}

const STUDY_PLAN_ROTATION = [
  { dayCode: 'MO', focus: 'Speaking Part 1 & 2 + Vocab Review' },
  { dayCode: 'TU', focus: '1v1 AI Talk (Pronunciation & Idioms)' },
  { dayCode: 'WE', focus: 'Writing Task 2 Essay Practice' },
  { dayCode: 'TH', focus: 'Speaking Part 3 Discussion + Follow-up' },
  { dayCode: 'FR', focus: 'Writing Task 1 (Chart/Diagram Analysis)' },
  { dayCode: 'SA', focus: 'Full Speaking Simulation + Flashcard Drill' },
];

export function buildStudyPlanIcs(params: {
  targetBand: number;
  dailySessions: number;
  reminderTime: string;
  fromDateKey: string;
}): string {
  const time = params.reminderTime || '19:00';
  const startDate = addDaysToDateKey(params.fromDateKey, 1);

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SpeakPrep AI//IELTS Field Journal//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  STUDY_PLAN_ROTATION.forEach((item, idx) => {
    const eventDate = addDaysToDateKey(startDate, idx);
    lines.push(
      'BEGIN:VEVENT',
      `UID:speakprep-study-${item.dayCode.toLowerCase()}@speakprep.local`,
      `DTSTAMP:${toIcsStamp(params.fromDateKey, '00:00')}Z`,
      `DTSTART:${toIcsStamp(eventDate, time)}`,
      'DURATION:PT30M',
      `SUMMARY:${escapeIcsText(`SpeakPrep IELTS: ${item.focus}`)}`,
      `DESCRIPTION:${escapeIcsText(
        `Target Band ${params.targetBand.toFixed(1)} — Selesaikan ${params.dailySessions} sesi latihan hari ini di SpeakPrep AI.`
      )}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${item.dayCode}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT10M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText('Jadwal latihan IELTS dimulai 10 menit lagi!')}`,
      'END:VALARM',
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadStudyPlanIcs(params: {
  targetBand: number;
  dailySessions: number;
  reminderTime: string;
  fromDateKey: string;
}): void {
  if (typeof window === 'undefined') return;
  const content = buildStudyPlanIcs(params);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `speakprep-study-plan-${params.fromDateKey}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
