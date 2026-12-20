/** Iconografía minimalista (trazo fino), sin dependencias. */
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export const IconHome = () => (<svg viewBox="0 0 24 24" {...base}><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v10h13V10" /><path d="M10 20v-5h4v5" /></svg>);
export const IconCalendar = () => (<svg viewBox="0 0 24 24" {...base}><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>);
export const IconMoon = () => (<svg viewBox="0 0 24 24" {...base}><path d="M19 14.5A8 8 0 1 1 9.5 5a6.5 6.5 0 0 0 9.5 9.5Z" /></svg>);
export const IconBook = () => (<svg viewBox="0 0 24 24" {...base}><path d="M5 4.5h10a4 4 0 0 1 4 4V20H9a4 4 0 0 1-4-4Z" /><path d="M5 16a4 4 0 0 1 4-4h10" /></svg>);
export const IconStar = () => (<svg viewBox="0 0 24 24" {...base}><circle cx="12" cy="12" r="8.5" /><path d="m12 7 1.4 3.3 3.6.3-2.7 2.3.8 3.5L12 14.6 8.9 16.4l.8-3.5L7 10.6l3.6-.3Z" /></svg>);
export const IconPlus = () => (<svg viewBox="0 0 24 24" width="18" height="18" {...base}><path d="M12 5v14M5 12h14" /></svg>);
export const IconTrash = () => (<svg viewBox="0 0 24 24" width="16" height="16" {...base}><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13" /></svg>);
export const IconEdit = () => (<svg viewBox="0 0 24 24" width="16" height="16" {...base}><path d="m4 20 4.5-1 10-10-3.5-3.5-10 10Z" /></svg>);
export const IconCheck = () => (<svg viewBox="0 0 24 24" width="14" height="14" {...base} strokeWidth={2.4}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>);
export const IconChevron = ({ dir = 'right' }: { dir?: 'left' | 'right' }) => (<svg viewBox="0 0 24 24" width="18" height="18" {...base} style={{ transform: dir === 'left' ? 'scaleX(-1)' : undefined }}><path d="m9 5 7 7-7 7" /></svg>);
export const IconSpark = () => (<svg viewBox="0 0 24 24" width="22" height="22" {...base}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" /></svg>);
export const IconHeart = () => (<svg viewBox="0 0 24 24" width="22" height="22" {...base}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>);
export const IconCompass = () => (<svg viewBox="0 0 24 24" width="22" height="22" {...base}><circle cx="12" cy="12" r="8.5" /><path d="m15.5 8.5-2 5-5 2 2-5Z" /></svg>);
