// The original 960×1280 portraits stay in their own coordinate space. These
// paths describe the outer silhouette only. No face or hair pixels are retouched.
export const portraitCuts=[
 {scale:1.26,x:-404,y:-91,cut:'M315 617L337 472 Q341 446 350 434Q366 406 422 408 Q430 356 426 315 C421 275 429 234 432 207 Q441 167 482 151 L496 152 Q514 141 541 148 C587 156 604 197 612 231 Q622 268 626 294 L640 356 Q644 383 655 401 L670 446 Q710 452 723 504 L740 617Z'},
 {scale:1.76,x:-625,y:-544,cut:'M282 704L319 628 Q331 610 363 602L417 588 Q424 567 444 563 L445 539L439 517 Q429 516 421 495 Q411 470 424 462 L421 433 Q416 406 431 386 Q452 355 486 353 L493 351 Q541 353 559 392 Q571 413 568 467 Q581 458 574 493 Q568 512 555 515 L542 541L543 563 Q556 563 561 578L571 587 Q625 600 656 619L693 704Z'}
];
export const outline=[[5,17],[21,2],[126,2],[147,23],[174,23],[191,14],[444,14],[488,58],[488,721],[450,759],[257,759],[38,759],[2,723],[2,481],[19,465],[19,397],[2,381],[2,81],[5,78]];
export const hull='M'+outline.map(v=>v.join(' ')).join('L')+'Z';
const opening='M16 88L48 58H111L132 40H287L306 29H433L465 61V592L437 625H410L391 615H38L26 603V392L12 377V100Z';
const plaque='M14 644L33 622H383L402 641H477L452 666H400L351 721H235L214 741H43L14 712Z';
const tab='M8 19L24 6H124L145 27H179L190 20H302L285 33H130L109 51H42L8 80Z';
const silver=['#434051','#fbfaff','#827f91','#423f52','#efeaea','#767390','#e1deee','#615b72','#fbfbff','#817887'];
const chrome=['#15141e','#6b657e','#faf8ff','#a071ff','#b1deff','#faf1eb','#797589','#141421','#504a66','#cab3ff','#fbf8ff','#393c56'];
function metal(id,colors,deg=0){
 return `<linearGradient id="${id}" x1="0" y1=".5" x2="1" y2=".5" gradientTransform="rotate(${deg} .5 .5)">${colors.map((v,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${v}"/>`).join('')}</linearGradient>`
}
function svg(markup,kind){
 return `<svg xmlns="http://www.w3.org/2000/svg" class="${kind}" aria-hidden="true" viewBox="0 0 490 762" width="490" height="762">${markup}</svg>`
}
export function portrait(i,url){
 const p=portraitCuts[i],k='portrait-'+i;
 return svg(`<defs>
 <radialGradient id="${k}-smoke" cx=".48" cy=".53" r=".73"><stop stop-color="#202342"/><stop offset=".63" stop-color="#0e1024"/><stop offset="1" stop-color="#03040d"/></radialGradient>
 <clipPath id="${k}-cut"><path d="${p.cut}"/></clipPath>
 <clipPath id="${k}-shell"><path d="${hull}"/></clipPath></defs>
 <g clip-path="url(#${k}-shell)"><path d="${hull}" fill="url(#${k}-smoke)"/>
 <g transform="translate(${p.x} ${p.y}) scale(${p.scale})"><image href="${url}" width="960" height="1280" clip-path="url(#${k}-cut)"/></g></g>`,'portrait')
}
export function reflection(x,pitch){
 return `translate(${x.toFixed(2)} 365) rotate(${(9+pitch*1.9).toFixed(2)})`
}
export function foil(i,pose){
 const k='alloy'+i+'-',f=id=>'url(#'+k+id+')';
 const frame=hull+opening;
 const line=(d,color,w=1,opacity=1)=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" opacity="${opacity}"/>`;
 const rim=(d,color,width=1.8)=>`<path d="${d}" fill="${color}" stroke="${f('edge')}" stroke-width="${width}"/>`;
 const star='M443 687Q445 701 458 703Q445 705 443 718Q441 705 428 703Q441 701 443 687Z';
 return svg(`<defs>
 ${metal(k+'edge',silver,31)}${metal(k+'polish',chrome,-41)}
 ${metal(k+'base',['#2e2e39','#171722','#393846','#14141c','#242430','#0d0e14'],23)}
 ${metal(k+'plate',['#47474d','#262630','#22212b','#1c1b25','#151520'],59)}
 ${metal(k+'inlay',['#69667d','#493776','#ba80ff','#685aa9','#feedff','#98c5ff','#e5beff','#554885','#535167'],-14)}
 <linearGradient id="${k}beam" gradientUnits="userSpaceOnUse" gradientTransform="${reflection(pose.beam,pose.pitch)}" x1="-182" x2="182" y1="0" y2="0">
 <stop stop-color="#705aff" stop-opacity="0"/><stop offset=".2" stop-color="#6750ff" stop-opacity=".28"/><stop offset=".36" stop-color="#af6cff" stop-opacity=".68"/><stop offset=".52" stop-color="#edd4ff" stop-opacity=".91"/><stop offset=".6" stop-color="#d4faff" stop-opacity=".68"/><stop offset=".76" stop-color="#7877ff" stop-opacity=".31"/><stop offset="1" stop-color="#6268ff" stop-opacity="0"/></linearGradient>
 <pattern id="${k}brush" width="59" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-4)"><path d="M0 1h41M23 4h36M4 6h25" stroke="#eeeaff" stroke-width=".42" opacity=".12"/><path d="M0 2h32M26 5h31" stroke="#000" stroke-width=".5" opacity=".35"/></pattern>
 </defs>
 <path d="${frame}" fill-rule="evenodd" fill="${f('base')}" stroke="${f('edge')}" stroke-width="3"/>
 ${line(opening,'#050710',6,.9)}${line(opening,f('edge'),1.8)}
 ${rim(tab,f('plate'))}
 ${rim('M149 27H176L190 16H309L291 32H142Z',f('edge'),1)}
 ${rim('M290 33L307 15H442L485 58L467 76V59L434 26H311Z',f('polish'),1.6)}
 ${rim('M5 83L43 52H109L129 34H286L303 23L289 40H131L111 59H47L13 90V378L25 391L18 394L4 380Z',f('edge'),.8)}
 ${rim('M3 482L19 466V397L25 392V609L3 636Z',f('polish'),1.65)}
 ${rim('M469 150L484 132V281L469 301Z',f('polish'),.9)}
 ${rim('M469 154L481 139V214L469 231Z',f('inlay'),.7)}
 ${rim('M470 80L485 64V129L470 146Z','#1b1a23',.8)}
 ${line('M470 319L483 305M470 333L483 319M470 348L483 333M470 355V584L482 603',f('edge'),.9)}
 ${rim('M426 633L469 588L476 632Z',f('base'))}
 ${rim('M4 644L32 615H388L407 634H478L450 671H405L353 728H240L219 749H42L4 716Z',f('edge'),1.2)}
 ${rim(plaque,f('plate'))}
 ${rim('M16 722L43 744H215L238 721H350L331 737H274L254 757H40Z',f('polish'),.8)}
 ${rim('M352 738L408 674H455L477 649V710L450 738Z',f('base'),1.2)}
 <path d="${frame}" fill-rule="evenodd" fill="${f('brush')}"/>
 ${line('M15 711V645L35 625H380L401 644H468M6 375V85L45 54H111L129 37H284M484 60V718L448 753H265',f('edge'),1.5)}
 ${line('M12 220V373L25 388M471 298L483 283M236 722L213 742H43',f('polish'),2)}
 ${rim(star,f('edge'),.8)}
 <g style="mix-blend-mode:screen"><path d="${frame}" fill-rule="evenodd" fill="${f('beam')}" opacity=".33"/>
 <path d="${frame}" fill="none" stroke="${f('beam')}" stroke-width="4"/>
 ${line(plaque,f('beam'),3)}${line(tab,f('beam'),3)}${line(star,f('beam'),2)}</g>`,'bezel')
}
// Six seconds per round trip. The studio key crosses the normal at ~2.61s
// and 5.61s. Both the focal point and the rim strength follow that normal.
export function cardPose(seconds,i,pointer={x:0,y:0,weight:0},still=false){
 const a=(seconds-i*.93-2.61)*Math.PI/3;
 const weight=still?0:pointer.weight;
 const yaw=still?0:-(1-weight)*11.7*Math.sin(a+.055*Math.sin(2*a))-12*weight*pointer.x;
 const pitch=still?0:(1-weight)*1.77*Math.cos(a+.4)+weight*pointer.y*3;
 const roll=still?0:(1-weight)*.34*Math.sin(a-.83)+weight*.3*pointer.x;
 const beam=still?-490:245-(42.5-17*weight)*yaw+pitch*3;
 const rim=.14+Math.abs(Math.sin(yaw*Math.PI/180))*1.88+.08*weight;
 return {yaw,pitch,roll,beam,rim,distance:weight*16}
}
