// The line motifs echo the existing printed illustrations in the 2026 edition.
const group={
 wave:'chromesthesia vampirebyte airforge ahead',
 board:'data-center-tycoon memlens lpc-simulator environment-monitor air-mouse engineering-roadmap url-shortener nirmaan',
 orbit:'orbit-warden creamyhat nourishnet findress pairstreak frostredeem',
 ridge:'sunset-reborn roadread kisaanconnect stillroom northstep unfold fieldnotes',
 frame:'netparty girlogram anasec scene-trace signal',
 paper:'paperpal prompt-workshop ipdf sahi-kadam nyayaai nutriknow'
};
const themeByID=new Map(Object.entries(group).flatMap(([motif,ids])=>ids.split(' ').map(id=>[id,motif])));
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const designs={
 wave:repeat(16,i=>`<path d="M-20 ${122+i*5}C120 ${260-i*7} 150 ${-70+i*7} 268 ${110+i*3}S382 ${180-i*5} 465 ${35+i*6}"/>`),
 board:repeat(13,i=>{const x=i*34,y=(i%3)*49+28;return `<path d="M${x} 0v${y}l18 18v29"/><circle cx="${x+18}" cy="${y+50}" r="3"/><path d="M${x-5} 252v-36l-20 -20v-18"/><circle cx="${x-25}" cy="175" r="3"/>`}),
 ridge:repeat(11,i=>`<path d="M-10 ${188+i*6}C86 ${165+i*7} 134 ${18-i*4} 217 ${138+i*6}S330 ${70+i*6} 472 ${49+i*6}"/>`)+'<circle cx="350" cy="55" r="24"/>',
 frame:repeat(7,i=>`<rect x="${20+13*i}" y="${15+7*i}" width="${400-26*i}" height="${210-14*i}" rx="4" transform="rotate(${i*3-9} 220 120)"/>`),
 paper:repeat(8,i=>`<rect x="${52+i*7}" y="${15+i*4}" width="285" height="201" transform="rotate(${2*i-13} 210 150)"/>`)
};
export function engraving(p){
 const pattern=themeByID.get(p.id)||['board','orbit','paper','board','wave','frame','ridge','orbit'][p.chapter];
 if(!designs[pattern])return '';
 return `<svg class="etching" viewBox="0 0 440 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" stroke="currentColor" stroke-width=".75">${designs[pattern]}</svg>`;
}
