import type { ReactElement } from 'react';
import type { NpcKind } from '../game/worlds';

/** Obrázky postav (SVG) – pro minihry a okno s novými postavami. */

/** Veselý chlupatý čertík s růžky a vyplazeným jazýčkem. */
export function DevilPic() {
  return (
    <svg viewBox="0 0 100 100" className="whack-pic" aria-hidden>
      <path d="M30 22 L24 4 L40 16 Z" fill="#f1e3c6" />
      <path d="M70 22 L76 4 L60 16 Z" fill="#f1e3c6" />
      <circle cx="50" cy="48" r="34" fill="#4a3426" />
      <ellipse cx="50" cy="54" rx="24" ry="22" fill="#e8a07a" />
      <circle cx="41" cy="48" r="5" fill="#1b1b1b" />
      <circle cx="59" cy="48" r="5" fill="#1b1b1b" />
      <circle cx="42.5" cy="46.5" r="1.6" fill="#fff" />
      <circle cx="60.5" cy="46.5" r="1.6" fill="#fff" />
      <circle cx="33" cy="58" r="4" fill="#ff8787" />
      <circle cx="67" cy="58" r="4" fill="#ff8787" />
      <path d="M40 62 Q50 72 60 62" stroke="#7a1f1f" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M50 66 q6 0 6 8 q-6 4 -8 -2 z" fill="#e64980" />
      <rect x="22" y="80" width="56" height="20" rx="8" fill="#4a3426" />
    </svg>
  );
}

/** Mikuláš s vysokou čepicí, bílým vousem a zlatou berlou. */
export function NicholasPic() {
  return (
    <svg viewBox="0 0 100 100" className="whack-pic" aria-hidden>
      <path d="M86 98 L86 24 q0 -12 -10 -12 q-8 0 -8 8" stroke="#fab005" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M32 34 L36 6 Q50 -2 64 6 L68 34 Z" fill="#f8f9fa" stroke="#fab005" strokeWidth="2" />
      <rect x="47" y="10" width="6" height="20" fill="#fab005" />
      <rect x="41" y="16" width="18" height="6" fill="#fab005" />
      <rect x="30" y="32" width="40" height="6" rx="2" fill="#fab005" />
      <ellipse cx="50" cy="52" rx="20" ry="16" fill="#f6c9a3" />
      <circle cx="43" cy="49" r="3.6" fill="#1b1b1b" />
      <circle cx="57" cy="49" r="3.6" fill="#1b1b1b" />
      <path d="M30 56 Q50 98 70 56 Q60 66 50 64 Q40 66 30 56 Z" fill="#f8f9fa" stroke="#dee2e6" strokeWidth="1.5" />
      <path d="M40 60 Q50 54 60 60" stroke="#f8f9fa" strokeWidth="6" fill="none" strokeLinecap="round" />
      <circle cx="50" cy="56" r="3.5" fill="#ff8787" />
      <rect x="18" y="84" width="64" height="16" rx="7" fill="#c92a2a" />
    </svg>
  );
}

/** Anděl se svatozáří, zlatými vlásky a křídly. */
export function AngelPic() {
  return (
    <svg viewBox="0 0 100 100" className="whack-pic" aria-hidden>
      <path d="M26 60 Q2 50 8 80 Q18 74 30 76 Z" fill="#e7f5ff" stroke="#a5d8ff" strokeWidth="2" />
      <path d="M74 60 Q98 50 92 80 Q82 74 70 76 Z" fill="#e7f5ff" stroke="#a5d8ff" strokeWidth="2" />
      <ellipse cx="50" cy="12" rx="17" ry="5" fill="none" stroke="#ffd43b" strokeWidth="4" />
      <circle cx="50" cy="44" r="25" fill="#f5d76e" />
      <ellipse cx="50" cy="49" rx="19" ry="18" fill="#f6c9a3" />
      <circle cx="43" cy="47" r="3.6" fill="#1b1b1b" />
      <circle cx="57" cy="47" r="3.6" fill="#1b1b1b" />
      <circle cx="37" cy="55" r="3.5" fill="#ff8787" />
      <circle cx="63" cy="55" r="3.5" fill="#ff8787" />
      <path d="M44 58 Q50 63 56 58" stroke="#c92a2a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M28 100 L36 70 L64 70 L72 100 Z" fill="#f8f9fa" stroke="#dee2e6" strokeWidth="1.5" />
      <rect x="34" y="76" width="32" height="5" fill="#74c0fc" />
    </svg>
  );
}

/** Zoubková víla s křídly, korunkou, hůlkou s hvězdou a zoubkem. */
export function ToothFairyPic() {
  return (
    <svg viewBox="0 0 100 100" className="whack-pic" aria-hidden>
      <ellipse cx="28" cy="52" rx="20" ry="14" fill="#d0ebff" stroke="#a5d8ff" strokeWidth="2" transform="rotate(-25 28 52)" />
      <ellipse cx="72" cy="52" rx="20" ry="14" fill="#d0ebff" stroke="#a5d8ff" strokeWidth="2" transform="rotate(25 72 52)" />
      <path d="M36 96 L42 62 L58 62 L64 96 Z" fill="#f783ac" />
      <rect x="36" y="90" width="28" height="6" rx="3" fill="#fcc2d7" />
      <circle cx="50" cy="38" r="20" fill="#b5651d" />
      <ellipse cx="50" cy="42" rx="15" ry="15" fill="#f6c9a3" />
      <circle cx="44" cy="41" r="3" fill="#1b1b1b" />
      <circle cx="56" cy="41" r="3" fill="#1b1b1b" />
      <circle cx="40" cy="47" r="3" fill="#ff8787" />
      <circle cx="60" cy="47" r="3" fill="#ff8787" />
      <path d="M45 50 Q50 54 55 50" stroke="#c92a2a" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M40 22 L44 14 L50 20 L56 14 L60 22 Z" fill="#ffd43b" />
      <path d="M82 92 L88 40" stroke="#fab005" strokeWidth="3" strokeLinecap="round" />
      <path d="M88 28 l3 8 l8 1 l-6 5 l2 8 l-7 -4 l-7 4 l2 -8 l-6 -5 l8 -1 z" fill="#ffd43b" stroke="#f08c00" strokeWidth="1" />
      <path
        d="M14 70 q0 -8 6 -8 q3 0 4 2 q1 -2 4 -2 q6 0 6 8 q-1 8 -4 12 q-2 2 -3 -2 l-2 -6 l-2 6 q-1 4 -3 2 q-4 -4 -6 -12 z"
        fill="#fff"
        stroke="#adb5bd"
        strokeWidth="1.5"
      />
    </svg>
  );
}

/** Kazík – malá, veselá a trochu nezbedná fialová kulička (žádné strašení). */
export function KazikPic() {
  return (
    <svg viewBox="0 0 100 100" className="kazik-pic" aria-hidden>
      <path d="M30 26 q-4 -14 6 -16" stroke="#7048e8" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M70 26 q4 -14 -6 -16" stroke="#7048e8" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="36" cy="10" r="5" fill="#ffd43b" />
      <circle cx="64" cy="10" r="5" fill="#ffd43b" />
      <ellipse cx="50" cy="58" rx="34" ry="32" fill="#9775fa" />
      <ellipse cx="50" cy="66" rx="20" ry="16" fill="#b197fc" />
      <circle cx="39" cy="50" r="9" fill="#fff" />
      <circle cx="61" cy="50" r="9" fill="#fff" />
      <circle cx="41" cy="52" r="4.5" fill="#1b1b1b" />
      <circle cx="63" cy="52" r="4.5" fill="#1b1b1b" />
      <path d="M40 68 Q50 78 60 68" stroke="#3b2a7a" strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="46" y="69" width="7" height="6" rx="1" fill="#fff" />
      <ellipse cx="34" cy="92" rx="8" ry="5" fill="#7048e8" />
      <ellipse cx="66" cy="92" rx="8" ry="5" fill="#7048e8" />
    </svg>
  );
}

/** Santa Klaus – červená čepice s bambulí, velký bílý vous, růžové tváře. */
export function SantaPic() {
  return (
    <svg viewBox="0 0 100 100" className="whack-pic" aria-hidden>
      <path d="M22 34 Q44 2 78 20 L70 34 Z" fill="#e03131" />
      <circle cx="80" cy="20" r="7" fill="#f8f9fa" />
      <rect x="18" y="30" width="64" height="11" rx="5.5" fill="#f8f9fa" />
      <circle cx="50" cy="54" r="20" fill="#f6c9a3" />
      <circle cx="42" cy="51" r="3.4" fill="#1b1b1b" />
      <circle cx="58" cy="51" r="3.4" fill="#1b1b1b" />
      <circle cx="35" cy="58" r="4" fill="#ff8787" />
      <circle cx="65" cy="58" r="4" fill="#ff8787" />
      <path d="M26 58 Q24 92 50 96 Q76 92 74 58 Q66 70 50 66 Q34 70 26 58 Z" fill="#f8f9fa" />
      <path d="M36 63 Q43 57 50 62 Q57 57 64 63 Q57 66 50 64 Q43 66 36 63 Z" fill="#e9ecef" />
      <circle cx="50" cy="58" r="4" fill="#ffa8a8" />
      <path d="M44 72 Q50 77 56 72" stroke="#c92a2a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Obrázek postavy podle druhu (pro okno s novinkami). */
export const NPC_PIC: Partial<Record<NpcKind, () => ReactElement>> = {
  devil: DevilPic,
  nicholas: NicholasPic,
  angel: AngelPic,
  toothFairy: ToothFairyPic,
  santa: SantaPic,
};
