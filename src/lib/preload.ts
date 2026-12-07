// Inline script added to index.html at build time (see vite.config.ts). It works out today's
// answer token and starts downloading its shape file (or, for #monument, the photo and its
// credit) straight away, in parallel with the app's JavaScript, which saves one round trip
// before the puzzle appears.
// It repeats the logic of time.ts and daily.ts; preload.test.ts checks they agree.

export interface PreloadOptions {
  daily: string;
  easy: string;
  monument: string;
  /** Day index (days since 1970-01-01) of puzzle #1. */
  startDay: number;
  /** Vite's base URL, ending in "/". */
  base: string;
}

export function shapePreloadScript({ daily, easy, monument, startDay, base }: PreloadOptions): string {
  const b = JSON.stringify(base);
  return `(function(){try{var h=location.hash;if(h==='#practice')return;var m=h==='#monument';var s=(m?${JSON.stringify(monument)}:h==='#easy'?${JSON.stringify(easy)}:${JSON.stringify(daily)}).split(' ');var n=Math.max(1,Math.floor((Date.now()+19800000)/86400000)-${startDay}+1);var t=s[(n-1)%s.length];function p(a,u){var l=document.createElement('link');l.rel='preload';l.as=a;if(a==='fetch')l.crossOrigin='anonymous';l.href=${b}+u;document.head.appendChild(l)}p('fetch',(m?'data/m/':'data/s/')+t+'.json');if(m)p('image','data/m/'+t+'.webp')}catch(e){}})();`;
}
