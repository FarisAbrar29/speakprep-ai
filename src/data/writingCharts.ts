export interface WritingChartPreset {
  id: string;
  chartType: string;
  title: string;
  topic: string;
  prompt: string;
  tipsId: string[];
  svgMarkup: string;
}

export const WRITING_TASK1_CHARTS: WritingChartPreset[] = [
  {
    id: 'preset-line-energy',
    chartType: 'Line Graph',
    title: 'Electricity by Source (2000–2025)',
    topic: 'Energy & Environment',
    prompt:
      'The line graph below shows the amount of electricity generated (in TWh) from four different sources in Country A between 2000 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
    tipsId: [
      'Buka dengan parafrasa soal lalu tulis overview: Coal turun tajam sementara Solar dan Wind melonjak.',
      'Kelompokkan paragraf isi menjadi sumber fosil (Coal, Natural Gas) vs sumber terbarukan (Wind, Solar).',
      'Sebutkan titik potong penting saat Wind menyalip Coal (sekitar 2020) dan angka akhir 2025.',
    ],
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="460" viewBox="0 0 800 460">
      <rect width="800" height="460" fill="#ffffff"/>
      <text x="400" y="34" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#14201c">Electricity Generation by Source in Country A (2000–2025)</text>
      <text x="400" y="54" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#475569">Measured in Terawatt-hours (TWh)</text>
      <g stroke="#e2e8f0" stroke-width="1">
        <line x1="80" y1="360" x2="720" y2="360"/>
        <line x1="80" y1="304" x2="720" y2="304"/>
        <line x1="80" y1="248" x2="720" y2="248"/>
        <line x1="80" y1="192" x2="720" y2="192"/>
        <line x1="80" y1="136" x2="720" y2="136"/>
        <line x1="80" y1="80" x2="720" y2="80"/>
      </g>
      <g stroke="#14201c" stroke-width="1.5">
        <line x1="80" y1="80" x2="80" y2="360"/>
        <line x1="80" y1="360" x2="720" y2="360"/>
      </g>
      <g font-family="Arial, sans-serif" font-size="12" fill="#334155" text-anchor="end">
        <text x="70" y="364">0</text><text x="70" y="308">40</text><text x="70" y="252">80</text>
        <text x="70" y="196">120</text><text x="70" y="140">160</text><text x="70" y="84">200</text>
      </g>
      <g font-family="Arial, sans-serif" font-size="12" fill="#334155" text-anchor="middle">
        <text x="80" y="382">2000</text><text x="208" y="382">2005</text><text x="336" y="382">2010</text>
        <text x="464" y="382">2015</text><text x="592" y="382">2020</text><text x="720" y="382">2025</text>
      </g>
      <!-- Coal: 180, 170, 150, 125, 92, 60 -->
      <polyline fill="none" stroke="#1e293b" stroke-width="3" points="80,108 208,122 336,150 464,185 592,231 720,276"/>
      <!-- Gas: 95, 108, 120, 128, 118, 110 -->
      <polyline fill="none" stroke="#d97706" stroke-width="3" points="80,227 208,209 336,192 464,181 592,195 720,206"/>
      <!-- Wind: 12, 24, 48, 82, 120, 158 -->
      <polyline fill="none" stroke="#0284c7" stroke-width="3" points="80,343 208,326 336,293 464,245 592,192 720,139"/>
      <!-- Solar: 4, 8, 18, 42, 86, 134 -->
      <polyline fill="none" stroke="#16a34a" stroke-width="3" points="80,354 208,349 336,335 464,301 592,240 720,172"/>
      <g font-family="Arial, sans-serif" font-size="11" font-weight="700">
        <text x="86" y="102" fill="#1e293b">180</text><text x="726" y="280" fill="#1e293b">60</text>
        <text x="86" y="220" fill="#d97706">95</text><text x="726" y="210" fill="#d97706">110</text>
        <text x="86" y="336" fill="#0284c7">12</text><text x="726" y="143" fill="#0284c7">158</text>
        <text x="726" y="176" fill="#16a34a">134</text>
      </g>
      <g transform="translate(175,414)" font-family="Arial, sans-serif" font-size="12" fill="#14201c">
        <rect x="0" y="0" width="16" height="4" fill="#1e293b"/><text x="22" y="6">Coal</text>
        <rect x="90" y="0" width="16" height="4" fill="#d97706"/><text x="112" y="6">Natural Gas</text>
        <rect x="225" y="0" width="16" height="4" fill="#0284c7"/><text x="247" y="6">Wind</text>
        <rect x="320" y="0" width="16" height="4" fill="#16a34a"/><text x="342" y="6">Solar</text>
      </g>
    </svg>`,
  },
  {
    id: 'preset-bar-media',
    chartType: 'Bar Chart',
    title: 'Daily Digital Media by Age',
    topic: 'Technology & Lifestyle',
    prompt:
      'The bar chart illustrates the average number of hours spent per day on three types of digital media across four age groups in 2024. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
    tipsId: [
      'Di overview, soroti kelompok 18–24 paling tinggi di Social Media & Streaming, sementara 55+ paling tinggi di Podcasts/News.',
      'Bandingkan pola perubahan dari kelompok termuda ke tertua secara kuantitatif.',
      'Hindari menyalin semua angka secara berurutan tanpa perbandingan antar kelompok.',
    ],
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="460" viewBox="0 0 800 460">
      <rect width="800" height="460" fill="#ffffff"/>
      <text x="400" y="34" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#14201c">Average Daily Digital Media Usage by Age Group (2024)</text>
      <text x="400" y="54" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#475569">Hours per day per person</text>
      <g stroke="#e2e8f0" stroke-width="1">
        <line x1="80" y1="360" x2="720" y2="360"/><line x1="80" y1="304" x2="720" y2="304"/>
        <line x1="80" y1="248" x2="720" y2="248"/><line x1="80" y1="192" x2="720" y2="192"/>
        <line x1="80" y1="136" x2="720" y2="136"/><line x1="80" y1="80" x2="720" y2="80"/>
      </g>
      <g stroke="#14201c" stroke-width="1.5">
        <line x1="80" y1="80" x2="80" y2="360"/><line x1="80" y1="360" x2="720" y2="360"/>
      </g>
      <g font-family="Arial, sans-serif" font-size="12" fill="#334155" text-anchor="end">
        <text x="70" y="364">0</text><text x="70" y="308">1</text><text x="70" y="252">2</text>
        <text x="70" y="196">3</text><text x="70" y="140">4</text><text x="70" y="84">5</text>
      </g>
      <!-- 18-24: 4.1, 3.3, 0.8 -->
      <rect x="120" y="130" width="34" height="230" fill="#0284c7"/>
      <rect x="158" y="175" width="34" height="185" fill="#16a34a"/>
      <rect x="196" y="315" width="34" height="45" fill="#d97706"/>
      <!-- 25-39: 2.9, 2.7, 1.4 -->
      <rect x="275" y="198" width="34" height="162" fill="#0284c7"/>
      <rect x="313" y="209" width="34" height="151" fill="#16a34a"/>
      <rect x="351" y="282" width="34" height="78" fill="#d97706"/>
      <!-- 40-54: 1.8, 2.1, 2.2 -->
      <rect x="430" y="259" width="34" height="101" fill="#0284c7"/>
      <rect x="468" y="242" width="34" height="118" fill="#16a34a"/>
      <rect x="506" y="237" width="34" height="123" fill="#d97706"/>
      <!-- 55+: 0.9, 1.5, 2.8 -->
      <rect x="585" y="310" width="34" height="50" fill="#0284c7"/>
      <rect x="623" y="276" width="34" height="84" fill="#16a34a"/>
      <rect x="661" y="203" width="34" height="157" fill="#d97706"/>
      <g font-family="Arial, sans-serif" font-size="11" font-weight="700" text-anchor="middle" fill="#14201c">
        <text x="137" y="124">4.1</text><text x="175" y="169">3.3</text><text x="213" y="309">0.8</text>
        <text x="292" y="192">2.9</text><text x="330" y="203">2.7</text><text x="368" y="276">1.4</text>
        <text x="447" y="253">1.8</text><text x="485" y="236">2.1</text><text x="523" y="231">2.2</text>
        <text x="602" y="304">0.9</text><text x="640" y="270">1.5</text><text x="678" y="197">2.8</text>
      </g>
      <g font-family="Arial, sans-serif" font-size="12" fill="#334155" text-anchor="middle">
        <text x="175" y="384">18–24</text><text x="330" y="384">25–39</text>
        <text x="485" y="384">40–54</text><text x="640" y="384">55+</text>
      </g>
      <g transform="translate(185,414)" font-family="Arial, sans-serif" font-size="12" fill="#14201c">
        <rect x="0" y="-10" width="14" height="14" fill="#0284c7"/><text x="20" y="1">Social Media</text>
        <rect x="130" y="-10" width="14" height="14" fill="#16a34a"/><text x="150" y="1">Video Streaming</text>
        <rect x="285" y="-10" width="14" height="14" fill="#d97706"/><text x="305" y="1">News &amp; Podcasts</text>
      </g>
    </svg>`,
  },
  {
    id: 'preset-pie-household',
    chartType: 'Pie Charts',
    title: 'Household Spending (1995 vs 2025)',
    topic: 'Economics & Society',
    prompt:
      'The two charts compare the proportion of average household expenditure across five categories in 1995 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
    tipsId: [
      'Soroti pergeseran terbesar: Housing meningkat dari 26% menjadi 38%, sedangkan Food turun dari 28% menjadi 16%.',
      'Gunakan variasi ungkapan proporsi (accounted for, represented, comprised, made up).',
      'Perhatikan bahwa total persentase setiap tahun sama-sama 100%.',
    ],
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="460" viewBox="0 0 800 460">
      <rect width="800" height="460" fill="#ffffff"/>
      <text x="400" y="34" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#14201c">Average Household Spending Breakdown (1995 vs 2025)</text>
      <!-- 1995 Donut (r=90, C=565.49) -->
      <text x="230" y="78" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" font-weight="700" fill="#14201c">1995</text>
      <g transform="translate(230,210) rotate(-90)">
        <!-- Food 28% (158.34) -->
        <circle r="90" cx="0" cy="0" fill="none" stroke="#16a34a" stroke-width="58" stroke-dasharray="158.34 565.49" stroke-dashoffset="0"/>
        <!-- Housing 26% (147.03) -->
        <circle r="90" cx="0" cy="0" fill="none" stroke="#0284c7" stroke-width="58" stroke-dasharray="147.03 565.49" stroke-dashoffset="-158.34"/>
        <!-- Transport 18% (101.79) -->
        <circle r="90" cx="0" cy="0" fill="none" stroke="#d97706" stroke-width="58" stroke-dasharray="101.79 565.49" stroke-dashoffset="-305.37"/>
        <!-- Leisure 14% (79.17) -->
        <circle r="90" cx="0" cy="0" fill="none" stroke="#7c3aed" stroke-width="58" stroke-dasharray="79.17 565.49" stroke-dashoffset="-407.16"/>
        <!-- Healthcare & Other 14% (79.17) -->
        <circle r="90" cx="0" cy="0" fill="none" stroke="#64748b" stroke-width="58" stroke-dasharray="79.17 565.49" stroke-dashoffset="-486.33"/>
      </g>
      <text x="230" y="215" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#14201c">100%</text>
      <g font-family="Arial, sans-serif" font-size="11" fill="#14201c">
        <text x="230" y="346" text-anchor="middle">Food 28% • Housing 26% • Transport 18%</text>
        <text x="230" y="362" text-anchor="middle">Leisure 14% • Healthcare &amp; Other 14%</text>
      </g>
      <!-- 2025 Donut -->
      <text x="570" y="78" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" font-weight="700" fill="#14201c">2025</text>
      <g transform="translate(570,210) rotate(-90)">
        <!-- Food 16% (90.48) -->
        <circle r="90" cx="0" cy="0" fill="none" stroke="#16a34a" stroke-width="58" stroke-dasharray="90.48 565.49" stroke-dashoffset="0"/>
        <!-- Housing 38% (214.89) -->
        <circle r="90" cx="0" cy="0" fill="none" stroke="#0284c7" stroke-width="58" stroke-dasharray="214.89 565.49" stroke-dashoffset="-90.48"/>
        <!-- Transport 15% (84.82) -->
        <circle r="90" cx="0" cy="0" fill="none" stroke="#d97706" stroke-width="58" stroke-dasharray="84.82 565.49" stroke-dashoffset="-305.37"/>
        <!-- Leisure 18% (101.79) -->
        <circle r="90" cx="0" cy="0" fill="none" stroke="#7c3aed" stroke-width="58" stroke-dasharray="101.79 565.49" stroke-dashoffset="-390.19"/>
        <!-- Healthcare & Other 13% (73.51) -->
        <circle r="90" cx="0" cy="0" fill="none" stroke="#64748b" stroke-width="58" stroke-dasharray="73.51 565.49" stroke-dashoffset="-491.98"/>
      </g>
      <text x="570" y="215" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#14201c">100%</text>
      <g font-family="Arial, sans-serif" font-size="11" fill="#14201c">
        <text x="570" y="346" text-anchor="middle">Food 16% • Housing 38% • Transport 15%</text>
        <text x="570" y="362" text-anchor="middle">Leisure 18% • Healthcare &amp; Other 13%</text>
      </g>
      <g transform="translate(105,408)" font-family="Arial, sans-serif" font-size="12" fill="#14201c">
        <rect x="0" y="-10" width="14" height="14" fill="#16a34a"/><text x="20" y="1">Food</text>
        <rect x="85" y="-10" width="14" height="14" fill="#0284c7"/><text x="105" y="1">Housing</text>
        <rect x="190" y="-10" width="14" height="14" fill="#d97706"/><text x="210" y="1">Transport</text>
        <rect x="305" y="-10" width="14" height="14" fill="#7c3aed"/><text x="325" y="1">Leisure</text>
        <rect x="405" y="-10" width="14" height="14" fill="#64748b"/><text x="425" y="1">Healthcare &amp; Other</text>
      </g>
    </svg>`,
  },
  {
    id: 'preset-hbar-students',
    chartType: 'Horizontal Bar',
    title: 'Postgraduate Enrolments (2024)',
    topic: 'Higher Education',
    prompt:
      'The horizontal bar chart displays the number of international postgraduate students (in thousands) enrolled in five academic disciplines in 2024. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
    tipsId: [
      'Soroti dominasi Data & Computer Science dibanding Humanities yang paling kecil.',
      'Kelompokkan jurusan STEM vs Non-STEM saat membangun paragraf body.',
      'Gunakan perbandingan rasio sederhana (misalnya nearly three times as many).',
    ],
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="460" viewBox="0 0 800 460">
      <rect width="800" height="460" fill="#ffffff"/>
      <text x="400" y="36" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#14201c">International Postgraduate Enrolments by Discipline (2024)</text>
      <text x="400" y="56" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#475569">Number of students (in thousands)</text>
      <g stroke="#e2e8f0" stroke-width="1">
        <line x1="230" y1="88" x2="230" y2="380"/><line x1="330" y1="88" x2="330" y2="380"/>
        <line x1="430" y1="88" x2="430" y2="380"/><line x1="530" y1="88" x2="530" y2="380"/>
        <line x1="630" y1="88" x2="630" y2="380"/><line x1="730" y1="88" x2="730" y2="380"/>
      </g>
      <g stroke="#14201c" stroke-width="1.5">
        <line x1="230" y1="88" x2="230" y2="380"/><line x1="230" y1="380" x2="730" y2="380"/>
      </g>
      <g font-family="Arial, sans-serif" font-size="13" fill="#14201c" text-anchor="end">
        <text x="218" y="128">Data &amp; Computer Sci</text>
        <text x="218" y="186">Business &amp; Finance</text>
        <text x="218" y="244">Engineering</text>
        <text x="218" y="302">Health Sciences</text>
        <text x="218" y="360">Humanities &amp; Arts</text>
      </g>
      <rect x="230" y="106" width="460" height="34" fill="#0284c7" rx="4"/>
      <rect x="230" y="164" width="385" height="34" fill="#16a34a" rx="4"/>
      <rect x="230" y="222" width="310" height="34" fill="#d97706" rx="4"/>
      <rect x="230" y="280" width="225" height="34" fill="#7c3aed" rx="4"/>
      <rect x="230" y="338" width="155" height="34" fill="#64748b" rx="4"/>
      <g font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#14201c">
        <text x="698" y="128">92k</text><text x="623" y="186">77k</text>
        <text x="548" y="244">62k</text><text x="463" y="302">45k</text>
        <text x="393" y="360">31k</text>
      </g>
      <g font-family="Arial, sans-serif" font-size="12" fill="#334155" text-anchor="middle">
        <text x="230" y="402">0</text><text x="330" y="402">20k</text>
        <text x="430" y="402">40k</text><text x="530" y="402">60k</text>
        <text x="630" y="402">80k</text><text x="730" y="402">100k</text>
      </g>
    </svg>`,
  },
  {
    id: 'preset-table-transit',
    chartType: 'Data Table',
    title: 'Urban Public Transit (2015 vs 2025)',
    topic: 'Urban Planning & Transport',
    prompt:
      'The table presents data on daily public transit ridership (millions of trips) and on-time performance (%) across five cities in 2015 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
    tipsId: [
      'Soroti bahwa hampir semua kota mengalami kenaikan penumpang dan ketepatan waktu, kecuali 1 kota yang menurun.',
      'Kelompokkan berdasarkan performa tertinggi (Metro A, Metro C) vs pertumbuhan tercepat (Metro B).',
      'Gunakan persentase perubahan atau selisih poin (percentage points) secara akurat.',
    ],
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="460" viewBox="0 0 800 460">
      <rect width="800" height="460" fill="#ffffff"/>
      <text x="400" y="40" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#14201c">Urban Public Transit Performance (2015 vs 2025)</text>
      <text x="400" y="62" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#475569">Daily ridership (millions of trips) and On-Time Arrival Rate (%)</text>
      <g transform="translate(60,92)" font-family="Arial, sans-serif">
        <rect x="0" y="0" width="680" height="48" fill="#14201c" rx="6"/>
        <text x="24" y="30" font-size="13" font-weight="700" fill="#ffffff">City</text>
        <text x="220" y="30" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">2015 Trips (M)</text>
        <text x="355" y="30" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">2025 Trips (M)</text>
        <text x="490" y="30" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">2015 On-Time</text>
        <text x="615" y="30" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">2025 On-Time</text>
        <g font-size="13" fill="#14201c">
          <rect x="0" y="54" width="680" height="52" fill="#f8fafc"/><text x="24" y="85" font-weight="700">Metro A</text>
          <text x="220" y="85" text-anchor="middle">4.2</text><text x="355" y="85" text-anchor="middle">5.6</text>
          <text x="490" y="85" text-anchor="middle">88%</text><text x="615" y="85" text-anchor="middle">94%</text>
          <rect x="0" y="106" width="680" height="52" fill="#ffffff"/><text x="24" y="137" font-weight="700">Metro B</text>
          <text x="220" y="137" text-anchor="middle">1.8</text><text x="355" y="137" text-anchor="middle">3.4</text>
          <text x="490" y="137" text-anchor="middle">74%</text><text x="615" y="137" text-anchor="middle">86%</text>
          <rect x="0" y="158" width="680" height="52" fill="#f8fafc"/><text x="24" y="189" font-weight="700">Metro C</text>
          <text x="220" y="189" text-anchor="middle">3.1</text><text x="355" y="189" text-anchor="middle">3.9</text>
          <text x="490" y="189" text-anchor="middle">91%</text><text x="615" y="189" text-anchor="middle">95%</text>
          <rect x="0" y="210" width="680" height="52" fill="#ffffff"/><text x="24" y="241" font-weight="700">Metro D</text>
          <text x="220" y="241" text-anchor="middle">2.4</text><text x="355" y="241" text-anchor="middle">2.1</text>
          <text x="490" y="241" text-anchor="middle">79%</text><text x="615" y="241" text-anchor="middle">72%</text>
          <rect x="0" y="262" width="680" height="52" fill="#f8fafc"/><text x="24" y="293" font-weight="700">Metro E</text>
          <text x="220" y="293" text-anchor="middle">1.5</text><text x="355" y="293" text-anchor="middle">2.6</text>
          <text x="490" y="293" text-anchor="middle">81%</text><text x="615" y="293" text-anchor="middle">89%</text>
        </g>
        <rect x="0" y="54" width="680" height="260" fill="none" stroke="#cbd5e1" stroke-width="1"/>
      </g>
      <text x="400" y="434" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" fill="#64748b">Source: Simulated Municipal Mobility Dataset for IELTS Writing Practice</text>
    </svg>`,
  },
  {
    id: 'preset-process-recycle',
    chartType: 'Process Diagram',
    title: 'Plastic Bottle Recycling Process',
    topic: 'Sustainability & Industry',
    prompt:
      'The diagram illustrates the six-stage process by which used plastic bottles are recycled into athletic fabric. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
    tipsId: [
      'Gunakan kalimat pasif (Passive Voice) dan penanda urutan (Initially, Subsequently, Following this, Finally).',
      'Sebutkan jumlah total tahapan (6 tahap) serta titik awal & hasil akhir pada overview.',
      'Jelaskan suhu/alat penting yang disebutkan di dalam kotak diagram.',
    ],
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="460" viewBox="0 0 800 460">
      <rect width="800" height="460" fill="#ffffff"/>
      <text x="400" y="38" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#14201c">6-Stage Recycling of Plastic Bottles into Athletic Fabric</text>
      <g font-family="Arial, sans-serif">
        <!-- Row 1 -->
        <rect x="46" y="96" width="200" height="110" rx="14" fill="#ecfdf5" stroke="#16a34a" stroke-width="2"/>
        <text x="146" y="124" text-anchor="middle" font-size="12" font-weight="700" fill="#15803d">STAGE 1</text>
        <text x="146" y="148" text-anchor="middle" font-size="14" font-weight="700" fill="#14201c">Collection &amp; Sorting</text>
        <text x="146" y="170" text-anchor="middle" font-size="11" fill="#334155">PET bottles separated</text>
        <text x="146" y="186" text-anchor="middle" font-size="11" fill="#334155">by colour and cap removed</text>

        <line x1="248" y1="151" x2="294" y2="151" stroke="#14201c" stroke-width="2.5"/>
        <polygon points="294,145 306,151 294,157" fill="#14201c"/>

        <rect x="308" y="96" width="200" height="110" rx="14" fill="#eff6ff" stroke="#0284c7" stroke-width="2"/>
        <text x="408" y="124" text-anchor="middle" font-size="12" font-weight="700" fill="#0369a1">STAGE 2</text>
        <text x="408" y="148" text-anchor="middle" font-size="14" font-weight="700" fill="#14201c">Washing &amp; Crushing</text>
        <text x="408" y="170" text-anchor="middle" font-size="11" fill="#334155">Rinsed in hot water (70°C)</text>
        <text x="408" y="186" text-anchor="middle" font-size="11" fill="#334155">and shredded into flakes</text>

        <line x1="510" y1="151" x2="556" y2="151" stroke="#14201c" stroke-width="2.5"/>
        <polygon points="556,145 568,151 556,157" fill="#14201c"/>

        <rect x="570" y="96" width="184" height="110" rx="14" fill="#fffbeb" stroke="#d97706" stroke-width="2"/>
        <text x="662" y="124" text-anchor="middle" font-size="12" font-weight="700" fill="#b45309">STAGE 3</text>
        <text x="662" y="148" text-anchor="middle" font-size="14" font-weight="700" fill="#14201c">Melting</text>
        <text x="662" y="170" text-anchor="middle" font-size="11" fill="#334155">Flakes heated at 260°C</text>
        <text x="662" y="186" text-anchor="middle" font-size="11" fill="#334155">into liquid polymer</text>

        <!-- Down arrow -->
        <line x1="662" y1="208" x2="662" y2="258" stroke="#14201c" stroke-width="2.5"/>
        <polygon points="656,258 662,270 668,258" fill="#14201c"/>

        <!-- Row 2 (right to left) -->
        <rect x="570" y="272" width="184" height="110" rx="14" fill="#f5f3ff" stroke="#7c3aed" stroke-width="2"/>
        <text x="662" y="300" text-anchor="middle" font-size="12" font-weight="700" fill="#6d28d9">STAGE 4</text>
        <text x="662" y="324" text-anchor="middle" font-size="14" font-weight="700" fill="#14201c">Pelletising</text>
        <text x="662" y="346" text-anchor="middle" font-size="11" fill="#334155">Cooled polymer cut</text>
        <text x="662" y="362" text-anchor="middle" font-size="11" fill="#334155">into uniform chips</text>

        <line x1="568" y1="327" x2="520" y2="327" stroke="#14201c" stroke-width="2.5"/>
        <polygon points="520,321 508,327 520,333" fill="#14201c"/>

        <rect x="308" y="272" width="200" height="110" rx="14" fill="#eff6ff" stroke="#0284c7" stroke-width="2"/>
        <text x="408" y="300" text-anchor="middle" font-size="12" font-weight="700" fill="#0369a1">STAGE 5</text>
        <text x="408" y="324" text-anchor="middle" font-size="14" font-weight="700" fill="#14201c">Fibre Spinning</text>
        <text x="408" y="346" text-anchor="middle" font-size="11" fill="#334155">Reheated chips extruded</text>
        <text x="408" y="362" text-anchor="middle" font-size="11" fill="#334155">into fine polyester yarn</text>

        <line x1="306" y1="327" x2="258" y2="327" stroke="#14201c" stroke-width="2.5"/>
        <polygon points="258,321 246,327 258,333" fill="#14201c"/>

        <rect x="46" y="272" width="200" height="110" rx="14" fill="#ecfdf5" stroke="#16a34a" stroke-width="2"/>
        <text x="146" y="300" text-anchor="middle" font-size="12" font-weight="700" fill="#15803d">STAGE 6</text>
        <text x="146" y="324" text-anchor="middle" font-size="14" font-weight="700" fill="#14201c">Weaving &amp; Apparel</text>
        <text x="146" y="346" text-anchor="middle" font-size="11" fill="#334155">Yarn woven into breathable</text>
        <text x="146" y="362" text-anchor="middle" font-size="11" fill="#334155">fabric for sportswear</text>
      </g>
    </svg>`,
  },
];

export async function svgMarkupToPngFile(
  svgMarkup: string,
  fileName: string
): Promise<File> {
  const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal merender grafik bawaan.'));
      el.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 460;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas tidak tersedia di browser ini.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Gagal mengonversi grafik ke PNG.'));
        },
        'image/png',
        0.95
      );
    });

    return new File([pngBlob], fileName, { type: 'image/png' });
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
