'use strict';
// The mouse pointer for each guild, drawn here so that there are no files to load. A wizard's
// wand is in style.css, and so is the pointer for anyone who has not yet said what they are.
// Each thing is drawn standing on its point, which is at 0,0, and then leant over to the left.
const Cursors = (() => {
  const OUT = '#150d08';
  const shape = (d, fill) => `<path d='${d}' fill='${fill}' stroke='${OUT}' stroke-width='1.6' stroke-linejoin='round'/>`;
  const rod = (d, colour, width) => [[OUT, width + 2.6], [colour, width]]
    .map(([c, w]) => `<path d='${d}' fill='none' stroke='${c}' stroke-width='${w}' stroke-linecap='round'/>`).join('');
  const line = (d, colour, width = 1) => `<path d='${d}' fill='none' stroke='${colour}' stroke-width='${width}' stroke-linecap='round'/>`;

  // [the thing, the colour of the spark when it is over something to click]
  const ART = {
    // A sword.
    warrior: [shape('M0 0L3.4 5.5V21H-3.4V5.5Z', '#dbe4ec') + line('M0 4V19.5', '#8496a8', 1.2)
      + shape('M-7.5 21H7.5V24.5H-7.5Z', '#e0ab3e') + rod('M0 26V31', '#8a4d2a', 3)
      + `<circle cx='0' cy='33.2' r='2.6' fill='#e0ab3e' stroke='${OUT}' stroke-width='1.4'/>`, '#ffa45c'],
    // A broom, stick first.
    witch: [rod('M0 1.5V21', '#a86c38', 3.4) + shape('M-2.8 21H2.8L7 33L3.8 31.8L1.6 35.4L-.4 32.4L-3.4 35L-4 31.8L-7 32.6Z', '#e3bd5e')
      + line('M-1.4 24L-4 31M0 24V31M1.4 24L4 31', '#8a6a24') + shape('M-3.4 19.5H3.4V23H-3.4Z', '#8b3f8f'), '#c98cff'],
    // A glove, pointing.
    thief: [shape('M-2.9 2.8A2.9 2.9 0 0 1 2.9 2.8V14.5C3.2 12.4 6.4 12.6 6.2 15.2C7.6 13.8 10 15.2 9.2 17.6C11.2 17.8 11.4 20.6 9.6 21.8L7.4 27H-3.6L-5 23L-9.2 18.6C-10.2 16.4 -7.4 14.8 -5.8 16.4L-2.9 19.4Z', '#b87d48')
      + line('M2.9 14.5V19M6.2 15.4L5.8 19.6M9.2 17.8L8.4 21', '#5c3a20') + line('M-1 3.5V14', '#e2ab72', 1.2)
      + shape('M-5 27H8.6V32.6H-5Z', '#5f3a24') + `<path d='M-3.6 29.8H7.2' stroke='#e0ab3e' stroke-width='1' stroke-dasharray='1.6 1.6'/>`, '#8cffb0'],
    // A throwing knife, with a ring to hold it by.
    assassin: [shape('M0 0C4.6 6 5.8 13 1.9 21H-1.9C-5.8 13 -4.6 6 0 0Z', '#cdd6e0') + line('M0 4V18.5', '#7d8c9d', 1.2)
      + rod('M0 22V28', '#3a4150', 3.4) + line('M-1.8 23.4L1.8 24.6M-1.8 26.2L1.8 27.4', '#c0404c', 1.1)
      + `<circle cx='0' cy='32' r='3.2' fill='none' stroke='${OUT}' stroke-width='4'/><circle cx='0' cy='32' r='3.2' fill='none' stroke='#cdd6e0' stroke-width='1.8'/>`, '#ff6b6b'],
    // An ankh.
    priest: [`<g transform='translate(0 1.8)'>` + rod('M0 14.6C-3 12 -5.6 9 -5.6 6.4C-5.6 3 -3.2 1.2 0 1.2C3.2 1.2 5.6 3 5.6 6.4C5.6 9 3 12 0 14.6', '#f0c04c', 3)
      + rod('M-8.2 16.5H8.2', '#f0c04c', 3.4) + rod('M0 18V33', '#f0c04c', 3.4) + line('M-.8 20V31', '#fff0b0') + '</g>', '#fff4b8'],
  };

  const url = (body, x, fallback) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'>${body}</svg>`)}") ${x} ${x}, ${fallback}`;
  const leant = (art, at, size) => `<g transform='translate(${at} ${at}) rotate(-45) scale(${size})'>${art}</g>`;
  const spark = (colour) => shape('M7 1L8.6 5.4L13 7L8.6 8.6L7 13L5.4 8.6L1 7L5.4 5.4Z', colour) + `<circle cx='7' cy='7' r='1.4' fill='#fff'/>`;

  // The two pointers for a guild, or null for the ones in style.css.
  const css = (guild) => {
    if (!Object.hasOwn(ART, guild)) return null;
    const [art, colour] = ART[guild];
    return { '--arrow': url(leant(art, 2, 0.85), 2, 'auto'), '--point': url(leant(art, 7, 0.72) + spark(colour), 7, 'pointer') };
  };
  return { css };
})();
