// A picture of the scene, kept for the length of the visit. A reload shows it
// at once, on the same spot of the trail, until the live scene is built.
// STILL_INIT_SCRIPT (in app/layout.tsx) puts it back before the first paint, or
// lets the splash play again when there is no picture that fits.

import type * as THREE from 'three'

const VARS = ['--sky-top', '--sky-low', '--trail', '--intro', '--sun']
/** The same look (month, festival) and window as when the picture was taken. */
const KEY = "[new Date().toDateString(),location.search,localStorage.getItem('world'),innerWidth,innerHeight].join('|')"

export const STILL_INIT_SCRIPT = `try{var h=document.documentElement,s=h.dataset.splashSeen&&JSON.parse(sessionStorage.getItem('still'));if(s&&s.key===${KEY}){var e=document.createElement('style');e.id='still';e.textContent='.trail-still{background-image:url('+s.img+')}';document.head.appendChild(e);for(var k in s.vars)h.style.setProperty(k,s.vars[k]);h.dataset.still='1'}else if(!sessionStorage.getItem('flat'))delete h.dataset.splashSeen}catch(e){}`

export function keepStill(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  try {
    gl.render(scene, camera) // the drawing buffer is only readable right after a render
    const from = gl.domElement
    const c = document.createElement('canvas')
    const k = Math.min(1, 1440 / from.width)
    c.width = Math.round(from.width * k)
    c.height = Math.round(from.height * k)
    c.getContext('2d')!.drawImage(from, 0, 0, c.width, c.height)
    const root = document.documentElement.style
    sessionStorage.setItem('still', JSON.stringify({
      key: [new Date().toDateString(), location.search, localStorage.getItem('world'), innerWidth, innerHeight].join('|'),
      img: c.toDataURL('image/webp', 0.8), // a PNG where the browser cannot write WebP
      vars: Object.fromEntries(VARS.map(v => [v, root.getPropertyValue(v)])),
    }))
  } catch {
    try { sessionStorage.removeItem('still') } catch {} // no room: the next load simply builds up as before
  }
}
