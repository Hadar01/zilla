// Inline script added to index.html at build time (see vite.config.ts). It works out today's
// answer token and starts downloading its shape file straight away, in parallel with the
// app's JavaScript, which saves one round trip before the silhouette appears.
// It repeats the logic of time.ts and daily.ts; preload.test.ts checks they agree.

export interface PreloadOptions {
  daily: string;
  easy: string;
  /** Day index (days since 1970-01-01) of puzzle #1. */
  startDay: number;
  /** Vite's base URL, ending in "/". */
  base: string;
}

export function shapePreloadScript({ daily, easy, startDay, base }: PreloadOptions): string {
  return `(function(){try{var h=location.hash;if(h==='#practice')return;var s=(h==='#easy'?${JSON.stringify(easy)}:${JSON.stringify(daily)}).split(' ');var n=Math.max(1,Math.floor((Date.now()+19800000)/86400000)-${startDay}+1);var l=document.createElement('link');l.rel='preload';l.as='fetch';l.crossOrigin='anonymous';l.href=${JSON.stringify(base)}+'data/s/'+s[(n-1)%s.length]+'.json';document.head.appendChild(l)}catch(e){}})();`;
}
