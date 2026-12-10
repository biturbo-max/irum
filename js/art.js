// 오늘 카드 일러스트: 계절·명절·기념일·학사일정에 맞는 그림 (직접 그린 SVG)
import { HOLIDAYS } from './holidays.js';
import { schoolOn } from './school.js';
import { examSoon } from './cheer.js';

const W = (body, label) => ({ label, svg: `<svg viewBox="0 0 200 140" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${body}</svg>` });
const snow = (pts, c = '#fff') => pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
const flake = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="${c}" stroke-width="1.6" stroke-linecap="round"><path d="M0-7V7M-6-3.5 6 3.5M-6 3.5 6-3.5"/></g>`;

const ART = {
  christmas: W(`
    <circle cx="160" cy="28" r="20" fill="#FBEBD3"/>
    <path d="M0 122 Q60 110 120 120 T200 116 V140 H0Z" fill="#FFFFFF"/>
    <path d="M0 126 Q70 116 130 124 T200 122 V140 H0Z" fill="#EEF2F6"/>
    <rect x="76" y="104" width="14" height="16" rx="2" fill="#8A5A3C"/>
    <path d="M83 20 L52 60 H66 L46 84 H62 L40 106 H126 L104 84 H120 L100 60 H114Z" fill="#3E7D5A"/>
    <path d="M83 20 L64 46 H102Z" fill="#4C9468"/>
    <path d="M55 74 Q83 84 111 72" stroke="#F2C14E" stroke-width="2.5" fill="none"/>
    <path d="M50 96 Q83 106 118 94" stroke="#F2C14E" stroke-width="2.5" fill="none"/>
    ${snow([[70, 56, 4], [96, 62, 4], [62, 88, 4.5], [104, 86, 4.5], [83, 98, 4]], '#D9534F')}
    ${snow([[78, 74, 3.5], [92, 100, 3.5], [74, 44, 3]], '#F2C14E')}
    <path d="M83 8 l3.5 7.5 8 .8-6 5.4 1.8 7.8-7.3-4.2-7.3 4.2 1.8-7.8-6-5.4 8-.8z" fill="#F2C14E"/>
    <rect x="128" y="96" width="30" height="24" rx="3" fill="#D9534F"/><rect x="140" y="96" width="6" height="24" fill="#F2C14E"/>
    <rect x="125" y="90" width="36" height="8" rx="2" fill="#C2453F"/><rect x="140" y="90" width="6" height="8" fill="#F2C14E"/>
    <path d="M143 90 q-10-12-14-2 q4 4 14 2 q10-12 14-2 q-4 4-14 2" fill="#F2C14E"/>
    <rect x="162" y="106" width="20" height="14" rx="2" fill="#4E6F93"/><rect x="170" y="106" width="4" height="14" fill="#fff"/>
    ${flake(24, 30, 1, '#B9C7D6')}${flake(186, 70, .8, '#B9C7D6')}${flake(34, 80, .7, '#B9C7D6')}${flake(128, 54, .6, '#B9C7D6')}
    ${snow([[14, 56, 2], [46, 18, 1.8], [120, 30, 2], [176, 50, 1.6], [190, 98, 2]], '#C9D5E2')}`, '크리스마스'),

  winter: W(`
    <path d="M0 116 Q50 104 100 114 T200 110 V140 H0Z" fill="#fff"/><path d="M0 122 Q70 112 130 120 T200 118 V140 H0Z" fill="#EEF2F6"/>
    <circle cx="96" cy="96" r="24" fill="#fff" stroke="#DCE3EA" stroke-width="2"/>
    <circle cx="96" cy="58" r="17" fill="#fff" stroke="#DCE3EA" stroke-width="2"/>
    <rect x="80" y="34" width="32" height="6" rx="2" fill="#3B3F4A"/><rect x="85" y="18" width="22" height="18" rx="3" fill="#3B3F4A"/><rect x="85" y="30" width="22" height="4" fill="#C2653F"/>
    <circle cx="90" cy="55" r="2" fill="#3B3F4A"/><circle cx="102" cy="55" r="2" fill="#3B3F4A"/>
    <path d="M96 60 l11 3-11 2z" fill="#E8893A"/>
    <path d="M80 70 Q96 78 112 70 L114 76 Q96 84 78 76Z" fill="#C2653F"/><rect x="104" y="74" width="7" height="18" rx="3" fill="#C2653F"/>
    ${snow([[96, 88, 2.4], [96, 98, 2.4], [96, 108, 2.4]], '#3B3F4A')}
    <path d="M72 92 L50 78 M50 78 l-4-6 M50 78 l-7 1" stroke="#8A5A3C" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M120 92 L144 80 M144 80 l3-7 M144 80 l7 2" stroke="#8A5A3C" stroke-width="2.5" stroke-linecap="round"/>
    ${flake(30, 34, 1.1, '#9FB3C8')}${flake(160, 30, .9, '#9FB3C8')}${flake(176, 80, .7, '#9FB3C8')}${flake(40, 92, .6, '#9FB3C8')}
    ${snow([[60, 20, 2], [140, 54, 2], [186, 44, 1.6], [18, 64, 1.8], [128, 16, 1.6]], '#C9D5E2')}`, '겨울'),

  newyear: W(`
    <rect width="200" height="140" fill="#FDF1E3" rx="0"/>
    <g stroke="#F2B35A" stroke-width="3" stroke-linecap="round" opacity=".7">${[...Array(9)].map((_, i) => { const a = Math.PI * (i + 1) / 10; return `<path d="M${100 - 46 * Math.cos(a)} ${96 - 46 * Math.sin(a)} L${100 - 66 * Math.cos(a)} ${96 - 66 * Math.sin(a)}"/>`; }).join('')}</g>
    <circle cx="100" cy="96" r="36" fill="#E8693E"/><circle cx="100" cy="96" r="28" fill="#F08A4B"/>
    <path d="M0 100 Q40 80 80 98 Q120 76 160 96 Q182 88 200 94 V140 H0Z" fill="#5B7F95"/>
    <path d="M0 114 Q50 100 100 112 T200 108 V140 H0Z" fill="#3E5F75"/>
    <path d="M30 40 q8-6 16 0 q8-6 16 0" stroke="#5B7F95" stroke-width="2" fill="none"/><path d="M140 30 q6-5 12 0 q6-5 12 0" stroke="#5B7F95" stroke-width="2" fill="none"/>`, '새해'),

  seollal: W(`
    <path d="M28 32 L74 28 L78 74 L32 78Z" fill="#fff" stroke="#3B3F4A" stroke-width="2"/>
    <circle cx="53" cy="53" r="9" fill="none" stroke="#3B3F4A" stroke-width="2"/>
    <path d="M31 40 L76 36" stroke="#D9534F" stroke-width="5"/><path d="M53 30 V76 M30 55 H77" stroke="#3B3F4A" stroke-width="1.2"/>
    <path d="M55 78 Q60 100 52 120 Q48 132 58 138" stroke="#8C7B6B" stroke-width="1.4" fill="none"/>
    <path d="M118 66 Q104 66 100 92 Q98 124 140 124 Q182 124 180 92 Q176 66 162 66Z" fill="#D9534F"/>
    <path d="M116 66 Q140 58 164 66 L160 74 Q140 68 120 74Z" fill="#B83F3B"/>
    <path d="M118 70 Q140 80 162 70" stroke="#F2C14E" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="140" cy="74" r="4" fill="#F2C14E"/><path d="M137 78 l-5 16 M143 78 l5 16" stroke="#F2C14E" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="140" cy="100" r="11" fill="none" stroke="#F2C14E" stroke-width="2"/>
    <text x="140" y="105" text-anchor="middle" font-size="13" font-weight="700" fill="#F2C14E" font-family="serif">福</text>
    ${snow([[96, 24, 2], [184, 36, 2], [176, 130, 1.6], [20, 110, 1.8]], '#F2C14E')}`, '설날'),

  chuseok: W(`
    <circle cx="140" cy="44" r="30" fill="#F6D57A"/><circle cx="130" cy="38" r="5" fill="#EFC75E"/><circle cx="150" cy="54" r="4" fill="#EFC75E"/>
    <path d="M10 56 Q40 40 70 50" stroke="#C9B48A" stroke-width="2" fill="none" opacity=".7"/>
    <ellipse cx="80" cy="112" rx="62" ry="14" fill="#C9A06A"/><ellipse cx="80" cy="108" rx="62" ry="14" fill="#E2BE85"/>
    ${[[50, 100, '#F7F3EA'], [72, 96, '#F2B8C6'], [94, 100, '#C9E0B8'], [62, 88, '#F7F3EA'], [84, 86, '#F6D57A'], [104, 90, '#F2B8C6']].map(([x, y, c]) => `<path d="M${x - 11} ${y} Q${x - 10} ${y - 13} ${x} ${y - 13} Q${x + 10} ${y - 13} ${x + 11} ${y} Z" fill="${c}" stroke="#D8C9AE" stroke-width="1"/>`).join('')}
    <path d="M160 120 Q164 96 176 88" stroke="#6E8B4E" stroke-width="2" fill="none"/>
    ${[[170, 92], [178, 102], [166, 106]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="3" fill="#8FAE6A" transform="rotate(-30 ${x} ${y})"/>`).join('')}
    ${snow([[30, 22, 1.6], [90, 30, 1.4], [184, 86, 1.4]], '#E8D9B0')}`, '추석'),

  spring: W(`
    <path d="M0 30 Q60 44 110 36 Q150 30 200 46" stroke="#8A5A3C" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M70 40 Q84 58 80 76 M140 36 Q150 54 166 60" stroke="#8A5A3C" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${[[40, 38, 1], [78, 74, .9], [112, 36, 1.1], [166, 60, .9], [186, 44, .8], [96, 54, .7]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-8" rx="6" ry="8" fill="#F6C3D0" transform="rotate(${a})"/>`).join('')}<circle r="3" fill="#E8889E"/></g>`).join('')}
    ${[[30, 96, 20], [70, 118, -30], [120, 104, 40], [160, 126, 10], [186, 94, -20], [96, 88, 60]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="6" fill="#F6C3D0" opacity=".85" transform="rotate(${a} ${x} ${y})"/>`).join('')}`, '봄'),

  newsemester: W(`
    <rect x="52" y="40" width="70" height="84" rx="18" fill="#4E6F93"/>
    <rect x="62" y="74" width="50" height="38" rx="8" fill="#5F84AC"/><rect x="62" y="74" width="50" height="10" rx="5" fill="#3F5E80"/>
    <path d="M70 40 Q70 22 87 22 Q104 22 104 40" stroke="#3F5E80" stroke-width="6" fill="none"/>
    <circle cx="87" cy="90" r="3" fill="#F2C14E"/>
    <rect x="132" y="56" width="40" height="52" rx="3" fill="#F2C14E"/><rect x="132" y="56" width="6" height="52" fill="#E0A93A"/>
    <path d="M144 70 H164 M144 78 H160" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    <g transform="rotate(-35 36 96)"><rect x="18" y="92" width="44" height="9" rx="2" fill="#E8893A"/><path d="M62 92 l10 4.5-10 4.5z" fill="#F3D3B0"/><path d="M68 94.5 l4 2-4 2z" fill="#3B3F4A"/><rect x="14" y="92" width="6" height="9" fill="#F6C3D0"/></g>
    ${snow([[30, 30, 3], [176, 30, 2.5], [184, 120, 2], [128, 24, 2]], '#F6C3D0')}`, '새 학기'),

  carnation: (label) => W(`
    <path d="M100 76 Q98 104 100 130" stroke="#5E8C4A" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M100 104 Q80 96 74 106 Q88 110 100 106 M100 112 Q118 102 126 110 Q112 116 100 114" fill="#6E9E58"/>
    <path d="M86 70 Q100 82 114 70 L110 82 Q100 88 90 82Z" fill="#6E9E58"/>
    <path d="M72 50 Q70 34 82 36 Q84 24 96 30 Q100 18 108 28 Q120 22 120 36 Q132 36 128 50 Q118 66 100 72 Q82 66 72 50Z" fill="#D9534F"/>
    <path d="M80 48 Q88 40 96 46 Q102 36 110 44 Q118 40 122 50" stroke="#B83F3B" stroke-width="2" fill="none"/>
    <path d="M78 54 Q90 60 100 56 Q112 62 124 54" stroke="#F08A87" stroke-width="2" fill="none"/>
    <path d="M100 118 l-18 14 M100 118 l18 14" stroke="#F2C14E" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="118" r="5" fill="#F2C14E"/>
    ${snow([[40, 40, 3], [160, 34, 3], [150, 100, 2.4], [46, 100, 2.4]], '#F6C3D0')}`, label),

  children: W(`
    ${[[60, 52, '#D9534F'], [100, 40, '#F2C14E'], [140, 56, '#4E6F93']].map(([x, y, c]) => `<path d="M${x} ${y + 28} Q${x + 6} ${y + 60} ${x - 4} ${y + 90}" stroke="#8C7B6B" stroke-width="1.4" fill="none"/><ellipse cx="${x}" cy="${y}" rx="20" ry="25" fill="${c}"/><path d="M${x - 4} ${y + 24} h8 l-4 6z" fill="${c}"/><ellipse cx="${x - 7}" cy="${y - 9}" rx="4" ry="7" fill="#fff" opacity=".45"/>`).join('')}
    <g transform="translate(170 100)"><path d="M0 0 L0 38" stroke="#8A5A3C" stroke-width="3"/>${[['#D9534F', 0], ['#F2C14E', 90], ['#4E6F93', 180], ['#6E9E58', 270]].map(([c, a]) => `<path d="M0 0 L0 -18 L12 -6Z" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="2.5" fill="#fff"/></g>
    ${snow([[24, 24, 2.4], [180, 26, 2], [30, 110, 2]], '#F2C14E')}`, '어린이날'),

  summer: W(`
    <circle cx="150" cy="38" r="20" fill="#F6C24E"/>
    <g stroke="#F6C24E" stroke-width="3" stroke-linecap="round">${[...Array(8)].map((_, i) => { const a = Math.PI * i / 4; return `<path d="M${150 + 26 * Math.cos(a)} ${38 + 26 * Math.sin(a)} L${150 + 34 * Math.cos(a)} ${38 + 34 * Math.sin(a)}"/>`; }).join('')}</g>
    <path d="M0 96 Q25 86 50 96 T100 96 T150 96 T200 96 V140 H0Z" fill="#7FB6D6"/>
    <path d="M0 108 Q25 98 50 108 T100 108 T150 108 T200 108 V140 H0Z" fill="#5C9CC2"/>
    <path d="M0 122 Q60 114 120 124 T200 120 V140 H0Z" fill="#F3DDB0"/>
    <path d="M24 120 A30 30 0 0 1 84 120Z" fill="#6E9E58"/><path d="M29 120 A25 25 0 0 1 79 120Z" fill="#F2F0E4"/><path d="M33 120 A21 21 0 0 1 75 120Z" fill="#E8605A"/>
    ${[[44, 112], [54, 106], [64, 112], [54, 116]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.5" ry="2.5" fill="#3B3F4A"/>`).join('')}
    <path d="M40 40 q6-5 12 0 q6-5 12 0" stroke="#5C9CC2" stroke-width="2" fill="none"/>`, '여름'),

  autumn: W(`
    ${[[60, 60, 1.2, -15, '#D9534F'], [120, 44, 1, 20, '#E8893A'], [96, 100, .9, 40, '#F2B035'], [156, 92, 1.1, -30, '#C2653F'], [30, 106, .7, 10, '#E8893A']].map(([x, y, s, a, c]) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M0 22 L0 -2 M0 -22 L5 -10 L16 -14 L11 -3 L22 0 L11 4 L14 14 L4 9 L0 18 L-4 9 L-14 14 L-11 4 L-22 0 L-11 -3 L-16 -14 L-5 -10Z" fill="${c}"/><path d="M0 22 V-14" stroke="#8A5A3C" stroke-width="1.5"/></g>`).join('')}
    <g transform="translate(176 40)"><ellipse cx="0" cy="6" rx="9" ry="11" fill="#B07A45"/><path d="M-11 0 Q0 -10 11 0 Q0 4 -11 0Z" fill="#7A5232"/><path d="M0 -6 v-6" stroke="#7A5232" stroke-width="2.5" stroke-linecap="round"/></g>
    <path d="M0 128 Q60 120 120 128 T200 124 V140 H0Z" fill="#E9D6B5"/>`, '가을'),

  hangeul: W(`
    ${[['ㄱ', 30, 40, '#D9534F'], ['ㄴ', 84, 30, '#F2C14E'], ['ㄷ', 138, 40, '#4E6F93'], ['가', 56, 84, '#6E9E58'], ['나', 110, 80, '#E8893A']].map(([t, x, y, c]) => `<rect x="${x}" y="${y}" width="40" height="40" rx="8" fill="${c}"/><text x="${x + 20}" y="${y + 29}" text-anchor="middle" font-size="26" font-weight="700" fill="#fff" font-family="serif">${t}</text>`).join('')}
    ${snow([[20, 24, 2.4], [186, 26, 2.4], [176, 120, 2], [20, 120, 2]], '#E6D8C2')}`, '한글날'),

  exam: W(`
    <rect x="44" y="26" width="84" height="102" rx="6" fill="#fff" stroke="#E6D8C2" stroke-width="2"/>
    <rect x="70" y="20" width="32" height="12" rx="4" fill="#8C7B6B"/>
    ${[46, 70, 94].map((y, i) => `<rect x="58" y="${y}" width="12" height="12" rx="3" fill="none" stroke="#4E6F93" stroke-width="2"/>${i < 2 ? `<path d="M60 ${y + 6} l4 4 8-10" stroke="#D9534F" stroke-width="3" fill="none" stroke-linecap="round"/>` : ''}<path d="M78 ${y + 6} H114" stroke="#D8CBB6" stroke-width="3" stroke-linecap="round"/>`).join('')}
    <g transform="rotate(35 150 80)"><rect x="140" y="30" width="14" height="70" rx="2" fill="#F2C14E"/><path d="M140 100 l7 16 7-16z" fill="#F3D3B0"/><path d="M144.5 110 l2.5 6 2.5-6z" fill="#3B3F4A"/><rect x="140" y="24" width="14" height="8" rx="2" fill="#F6C3D0"/></g>
    <circle cx="168" cy="34" r="16" fill="#fff" stroke="#C2653F" stroke-width="3"/><path d="M168 24 V34 L175 38" stroke="#3B3F4A" stroke-width="2.5" stroke-linecap="round" fill="none"/>`, '시험 기간'),

  graduation: W(`
    <path d="M100 30 L160 52 L100 74 L40 52Z" fill="#3B3F4A"/><path d="M70 62 V82 Q100 98 130 82 V62 L100 74Z" fill="#2E3139"/>
    <path d="M160 52 V80" stroke="#F2C14E" stroke-width="2.5"/><circle cx="160" cy="84" r="5" fill="#F2C14E"/>
    <g transform="rotate(-12 100 116)"><rect x="50" y="106" width="100" height="20" rx="10" fill="#FBF6EC" stroke="#D8CBB6" stroke-width="2"/><rect x="94" y="104" width="12" height="24" fill="#D9534F"/></g>
    ${[[30, 30, '#D9534F', 20], [176, 24, '#4E6F93', -20], [24, 100, '#F2C14E', 45], [180, 110, '#6E9E58', 10], [140, 20, '#E8893A', 60], [56, 22, '#4E6F93', -40]].map(([x, y, c, a]) => `<rect x="${x}" y="${y}" width="8" height="4" rx="1" fill="${c}" transform="rotate(${a} ${x} ${y})"/>`).join('')}`, '졸업·종업')
};

// 그날에 맞는 그림 고르기 (위에서부터 먼저 맞는 것)
export function artFor(d) {
  const md = d.slice(5), m = +d.slice(5, 7), hol = HOLIDAYS[d] || '', sch = schoolOn(d).map(x => x.name).join(' ');
  if (examSoon(d)) return ART.exam;
  if (/설날/.test(hol)) return ART.seollal;
  if (/추석/.test(hol)) return ART.chuseok;
  if (md === '01-01') return ART.newyear;
  if (md === '05-05') return ART.children;
  if (md === '05-08') return ART.carnation('어버이날');
  if (md === '05-15') return ART.carnation('스승의 날');
  if (md === '10-09') return ART.hangeul;
  if (/졸업|종업/.test(sch)) return ART.graduation;
  if (/개학|입학|시업/.test(sch) || (m === 3 && +d.slice(8) <= 7)) return ART.newsemester;
  if (m === 12) return ART.christmas;
  if (m <= 2) return ART.winter;
  if (m <= 5) return ART.spring;
  if (m <= 8) return ART.summer;
  return ART.autumn;
}
