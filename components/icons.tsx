// Simple line icons (stroke = currentColor).
const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
export const I = {
  menu: <svg viewBox="0 0 24 24" {...P}><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" strokeWidth="2" /></svg>,
  search: <svg viewBox="0 0 24 24" {...P} strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>,
  track: <svg viewBox="0 0 24 24" {...P}><path d="M4 3l17 7-7.5 2.5L11 20z" /></svg>,
  bolt: <svg viewBox="0 0 24 24" {...P}><path d="M13 2L5 14h6l-1 8 8-12h-6z" /></svg>,
  cart: <svg viewBox="0 0 24 24" {...P}><path d="M2 3h3l2.6 12.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21 7H6" /><circle cx="9.5" cy="20" r="1.4" /><circle cx="17.5" cy="20" r="1.4" /><path d="M9 11h9" /></svg>,
  list: <svg viewBox="0 0 24 24" {...P}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 3v2h6V3M9 10h6M9 14h6M9 18h3" /></svg>,
  chev: <svg viewBox="0 0 24 24" {...P} strokeWidth="2"><path d="M9 6l6 6-6 6" /></svg>,
  grid: <svg viewBox="0 0 24 24" {...P}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>,
  rows: <svg viewBox="0 0 24 24" {...P}><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" strokeWidth="2" /></svg>,
  gst: <svg viewBox="0 0 24 24" {...P}><path d="M12 2l2.4 1.8 3-.2.9 2.9 2.5 1.7-1 2.8 1 2.8-2.5 1.7-.9 2.9-3-.2L12 22l-2.4-1.8-3 .2-.9-2.9-2.5-1.7 1-2.8-1-2.8 2.5-1.7.9-2.9 3 .2z" /><path d="M9 15l6-6M9.5 9.5h.01M14.5 14.5h.01" strokeWidth="2.2" /></svg>,
  box: <svg viewBox="0 0 24 24" {...P}><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M3 7l9 5 9-5M12 12v10M7.5 4.5l9 5" /></svg>,
  truck: <svg viewBox="0 0 24 24" {...P}><path d="M2 6h12v10H2zM14 9h4l3 3.5V16h-7" /><circle cx="6" cy="17.5" r="1.8" /><circle cx="17.5" cy="17.5" r="1.8" /></svg>,
  tag: <svg viewBox="0 0 24 24" {...P}><path d="M3 12.6V4.5A1.5 1.5 0 0 1 4.5 3h8.1a1.5 1.5 0 0 1 1.06.44l6.9 6.9a1.5 1.5 0 0 1 0 2.12l-8.1 8.1a1.5 1.5 0 0 1-2.12 0l-6.9-6.9A1.5 1.5 0 0 1 3 12.6z" /><circle cx="8" cy="8" r="1.6" /><path d="M9.5 16.5l6-6" /></svg>,
  shield: <svg viewBox="0 0 24 24" {...P}><path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z" /><path d="M8.5 12l2.5 2.5 4.5-5" strokeWidth="2" /></svg>,
  wrench: <svg viewBox="0 0 24 24" {...P}><path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L3 17.7 6.3 21l6.3-6.3a4 4 0 0 0 5.1-5.4l-2.4 2.4-2.8-.6-.6-2.8z" /></svg>,
  upload: <svg viewBox="0 0 24 24" {...P}><path d="M12 15V3M7 8l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" /></svg>,
};
