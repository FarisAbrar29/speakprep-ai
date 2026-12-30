import { ImageResponse } from 'next/og';

export const alt =
  'SpeakPrep AI — Field Journal Persiapan IELTS 4-Skill Berbasis AI';

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

export default function OpenGraphImage() {
  const skills = [
    { label: 'Speaking', score: '7.5', color: '#f57c00', bg: '#fff4e6' },
    { label: 'Writing', score: '7.0', color: '#d6249f', bg: '#fdf0f8' },
    { label: 'Reading', score: '8.0', color: '#3d6bff', bg: '#edf2ff' },
    { label: 'Listening', score: '7.5', color: '#00a57a', bg: '#e6f8f2' },
  ];

  const pills = ['Gratis BYOK', 'Cloud Sync', 'Android & iOS'];

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: '#fbf8f1',
          padding: '56px 64px',
          border: '10px solid #14201c',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Left Column */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: '62%',
            paddingRight: '28px',
          }}
        >
          {/* Brand */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              marginBottom: '28px',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#b5f23d',
                borderRadius: '18px',
                border: '3px solid #14201c',
                boxShadow: '4px 4px 0 0 #14201c',
              }}
            >
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#14201c"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" x2="12" y1="19" y2="22" />
              </svg>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span
                style={{
                  fontSize: '30px',
                  fontWeight: 800,
                  color: '#14201c',
                  letterSpacing: '-0.02em',
                }}
              >
                SpeakPrep AI
              </span>
              <span
                style={{
                  fontSize: '16px',
                  fontWeight: 600,
                  color: '#56625d',
                }}
              >
                4-Skill IELTS Field Journal
              </span>
            </div>
          </div>

          {/* Headline */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              fontSize: '58px',
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: '-0.03em',
              color: '#14201c',
              marginBottom: '22px',
            }}
          >
            <span>Latihan IELTS</span>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <span>4-Skill</span>
              <span
                style={{
                  marginLeft: '14px',
                  backgroundColor: '#b5f23d',
                  color: '#0b0f0e',
                  padding: '2px 14px',
                  borderRadius: '10px',
                  border: '3px solid #14201c',
                }}
              >
                Berbasis AI
              </span>
            </div>
          </div>

          {/* Subtitle */}
          <div
            style={{
              display: 'flex',
              fontSize: '21px',
              fontWeight: 500,
              lineHeight: 1.45,
              color: '#56625d',
              marginBottom: '30px',
            }}
          >
            Speaking • Writing • Reading • Listening • 1v1 AI Talk • Full Mock Exam
          </div>

          {/* Badges */}
          <div style={{ display: 'flex', gap: '12px' }}>
            {pills.map((pill) => (
              <div
                key={pill}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  backgroundColor: '#ffffff',
                  color: '#14201c',
                  fontSize: '16px',
                  fontWeight: 700,
                  padding: '10px 18px',
                  borderRadius: '10px',
                  border: '2.5px solid #14201c',
                  boxShadow: '3px 3px 0 0 #14201c',
                }}
              >
                {pill}
              </div>
            ))}
          </div>
        </div>

        {/* Right Column — Report Preview Card */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: '36%',
            backgroundColor: '#ffffff',
            borderRadius: '24px',
            border: '3px solid #14201c',
            boxShadow: '8px 8px 0 0 #14201c',
            padding: '28px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '18px',
            }}
          >
            <span
              style={{
                fontSize: '13px',
                fontWeight: 800,
                letterSpacing: '0.08em',
                color: '#14201c',
                backgroundColor: '#b5f23d',
                border: '2px solid #14201c',
                borderRadius: '8px',
                padding: '6px 10px',
              }}
            >
              RAPOR EVALUASI AI
            </span>
            <span
              style={{
                fontSize: '13px',
                fontWeight: 700,
                color: '#56625d',
              }}
            >
              DEMO
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: '#f2ecdd',
              borderRadius: '16px',
              border: '2px solid #14201c',
              padding: '18px 20px',
              marginBottom: '20px',
            }}
          >
            <span
              style={{
                fontSize: '14px',
                fontWeight: 700,
                color: '#56625d',
                marginBottom: '4px',
              }}
            >
              Overall Band Score
            </span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
              <span
                style={{
                  fontSize: '58px',
                  fontWeight: 800,
                  lineHeight: 1,
                  color: '#14201c',
                }}
              >
                7.5
              </span>
              <span
                style={{
                  fontSize: '16px',
                  fontWeight: 700,
                  color: '#1b7f3b',
                }}
              >
                / 9.0
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            {skills.map((skill) => (
              <div
                key={skill.label}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: skill.bg,
                  border: `2px solid ${skill.color}`,
                  borderRadius: '12px',
                  padding: '10px 14px',
                }}
              >
                <span
                  style={{
                    fontSize: '17px',
                    fontWeight: 700,
                    color: '#14201c',
                  }}
                >
                  {skill.label}
                </span>
                <span
                  style={{
                    fontSize: '19px',
                    fontWeight: 800,
                    color: skill.color,
                  }}
                >
                  {skill.score}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
