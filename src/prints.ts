import { helmets, type Gear } from './gear'

function svg(w: number, h: number, content: string, scale = 1) {
  return (
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * scale}" height="${h * scale}">${content}</svg>`,
    )
  )
}

// The same local vector artwork is used for the shop thumbnails and the
// underside of the curved maple deck. Coordinates run from nose to tail.
const hand = `
<defs>
  <linearGradient id="grain" x2=".9" y2=".18">
    <stop stop-color="#482277"/><stop offset=".22" stop-color="#6a3f99"/>
    <stop offset=".75" stop-color="#533081"/><stop offset="1" stop-color="#382060"/>
  </linearGradient>
</defs>
<path fill="url(#grain)" d="M0 0h240v1000H0z"/>
<g fill="none" stroke="#f4d3ff" opacity=".1">
  ${Array.from({ length: 41 }, (_, i) => `<path d="M${i * 6} 0q${8 * Math.sin(i)} 98 0 340t1 660"/>`).join('')}
</g>
<g transform="translate(-1 265) scale(1.02)" stroke="#151934" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
  <path fill="#e72d47" d="M118 357q-17 22 1 38l-2 37 10-38 10 11 12-15q31 10 52-19l22 4-10-23 19-10-23-12-40 9z"/>
  <path fill="#00a5d3" d="M120 379q3-42-26-52L35 296Q-5 271 3 243l9-15 30 3-21-28 14-12 39 16-10-64-11-35q-7-38 10-50 13-7 22 14l9 29-1-61q2-30 26-27 23 5 13 57l-2 25 17-48q9-21 26-13 26 10 0 65l-6 22q22-23 41-2 12 16-13 51l-23 39q3 36 23 51 36 29 32 70l-26 3 10 13-33-3-14 18-23-9-10 21z"/>
  <path fill="#0079a7" stroke="none" d="M120 379q5-40-35-63l-37-19q53 8 68-13 44-24 53-90l28 89 27 47-36-8 9 14-35-5-6 15-21-10z"/>
  <path fill="#42e4ff" stroke="none" d="M59 99q-8-41 12-31l8 25 12 57-12 5zM103 108l0-63q1-22 13-23 15 2 8 36l-11 63zM141 121l12-58q11-30 22-16 9 11-8 38zM167 176q20-68 35-56 12 9-14 34z"/>
  <path fill="none" stroke-width="3.5" d="M59 79l14 6m-10 24 13-4m25-61 15 6m-11 27 12 4m34-16 12 8m-66 30 5 21m25-31 4 22m37 5-10 30m-7-36 8 4m23 16 13 9m-26 32 16 3m-30 73q-20 32-53 33m32 5 27-24m-12 36 24-20m-42 31 11-20m26-4 20 16"/>
  <path fill="#102034" d="M23 232Q50 218 72 170q22-66 45-36 22 27 29 94-10 57-89 40l-36-24z"/>
  <path fill="#e63046" d="M32 247q55-39 74-26l19 15q-44 42-93 11z"/>
  <path fill="#fffdeb" stroke-width="2.4" d="M77 165q13-34 27-30l9 4 7 19-11-5-2 10-12-6-7 16zM25 240l14 8 6-11 10 12 6-10 8 12 9-8 6 14 12-8 5 12q-40 12-76-11z"/>
  <path fill="#0ab9d6" stroke-width="3.5" d="M53 180Q17 153 14 177q3 14 27 10l14 2M38 202q-27-6-24 7 4 8 13-1M13 211l-9-2M54 164l-9-16M87 271q-11 33-20 22-2-8 7-9z"/>
  <path fill="#16b8df" d="M51 266q-46-27-43-11-3 28 46 41l18 5"/>
  <path fill="none" stroke="#74eafa" stroke-width="5" d="M88 121l-9-21m57 38 8 23m16 33-2 17m-98 69 11 3m80 37 5 9"/>
</g>`

const designs: Record<Gear['deck'], string> = {
  hand,
  element: `<path fill="#fffaf0" d="M0 0h240v1000H0z"/><path fill="#ba152e" d="M0 0h240v301H0z"/>
    <g transform="translate(120 164)" stroke="#fffaf0" fill="none">
      <circle r="92" stroke-width="16" stroke-dasharray="131 13" transform="rotate(4)"/>
      <circle r="68" stroke-width="9"/><path stroke-width="9" d="M-61 0H62M-31-44-6 0l-25 44M-1-44 23 0-1 44M29-44 54 0 29 44"/>
    </g>
    <path fill="#101012" d="M69 301h171v699H69z"/>
    <g transform="translate(0 301) rotate(90)">
      <text x="25" y="-88" textLength="615" lengthAdjust="spacingAndGlyphs" fill="white" font-family="Georgia,serif" font-weight="bold" font-size="179">Element</text>
      <text x="28" y="-20" textLength="570" lengthAdjust="spacingAndGlyphs" fill="#b81431" font-family="Georgia,serif" font-size="44">wind.water.fire.earth</text>
    </g>`,
  birdhouse: `<path fill="#0064b2" d="M0 0H240V1000H0z"/>
    <g transform="translate(120 500) rotate(-90)" text-anchor="middle" stroke-linejoin="round" font-family="Arial Black, sans-serif" font-size="154" font-weight="1000">
    ${Array.from({ length: 11 }, (_, i) => `<text x="${24 - i * 3}" y="${78 - i * 2.9}" textLength="799" lengthAdjust="spacingAndGlyphs" fill="${i === 10 ? '#ffb527' : '#e64218'}" stroke="${i === 10 ? '#ffb527' : '#e64218'}" stroke-width="8">birdhouse</text>`).join('')}</g>`,
  monster: `<path fill="#ce1d29" d="M0 0H240V1000H0z"/>
    <g stroke="#110c15" stroke-width="9" fill="#fff230">
      <ellipse cx="61" cy="409" rx="50" ry="27" transform="rotate(35 61 409)"/>
      <ellipse cx="179" cy="409" rx="50" ry="27" transform="rotate(-35 179 409)"/>
    </g><path fill="#0e0b10" d="M14 516l17-39 23 39 21-39 22 39 22-39 22 39 22-39 22 39 22-39 19 39v48l-18 40-23-39-22 39-22-39-22 39-22-39-22 39-22-39-22 39-17-40z"/>`,
  girl: `<path fill="#bf1c20" d="M0 0h240v1000H0z"/>
    <g fill="#bfe6e1" stroke="#0b2331" stroke-width="10">
      <rect x="23" y="284" width="194" height="63" rx="12"/><rect x="23" y="363" width="194" height="279" rx="12"/>
      <rect x="23" y="657" width="194" height="59" rx="12"/>
    </g><g fill="#0b2331">
    <circle cx="120" cy="410" r="25"/><path d="M91 443q29-10 58 0l35 77-17 7-24-52 29 82h-26v64h-23v-64h-6v64H94v-64H68l29-82-24 52-17-7z"/>
    <g font-family="Arial Black,sans-serif" font-weight="900" text-anchor="middle"><text x="120" y="331" font-size="44" letter-spacing="4">GIRL</text><text x="120" y="694" font-size="19" letter-spacing="2">SKATEBOARDS</text></g></g>`,
  enjoi: `<path fill="#f9f9f5" d="M0 0h240v1000H0z"/>
    <g transform="translate(120 570) rotate(-90)" fill="#101016">
     <path d="M-281 64Q-273 9-214-2l101-26 23 71-70 20-19 27-72-6z"/>
     <ellipse cx="-71" cy="8" rx="139" ry="85" fill="white"/>
     <path d="M-131-57q89-62 184-7l48 35 22 85Q46 104-10 86l-19-46 18-89q-67-18-120-8z"/>
     <path d="M-45 63q122-17 183 1l8 24-64 10-115-8z"/>
     <ellipse cx="74" cy="-63" rx="28" ry="26"/><ellipse cx="169" cy="-56" rx="28" ry="24"/>
     <ellipse cx="118" cy="-12" rx="71" ry="73" fill="white"/>
     <ellipse cx="80" cy="-15" rx="16" ry="23" transform="rotate(26 80 -15)"/>
     <ellipse cx="144" cy="-23" rx="18" ry="25" transform="rotate(-34 144 -23)"/>
     <path d="M98 8q14-9 30-2l-13 14zM97 23q21 11 36-6-11 25-36 6"/>
     <path d="M111 77q49-34 83-30l16 21q-23 29-107 23z"/>
     <text x="209" y="88" font-size="42" font-weight="bold" font-family="sans-serif">enjoi</text>
    </g>`,
}

export function deckPrint(id: Gear['deck'], thumbnail = false) {
  // A thumbnail must never share its cached SVG viewport with the WebGL print.
  return svg(240, 1000, designs[id], thumbnail ? 0.4 : 1)
}

function decal(id: Gear['helmet']) {
  const check = id === 'black' ? '#d4af7d' : id === 'yellow' ? '#201d24' : '#fffef7'
  switch (id) {
    case 'blue':
      return '<path d="M216 0v107M4 0v80" stroke="#f6fbff" stroke-width="8"/><path d="M207 0v107M13 0v80" stroke="#84bef1" stroke-width="4"/>'
    case 'silver':
      return '<circle cx="108" cy="63" r="24" fill="#20212a"/><text x="108" y="73" text-anchor="middle" font-family="sans-serif" font-size="28" font-weight="900" fill="white">73</text>'
    case 'red':
      return '<text x="73" y="80" font-family="sans-serif" font-size="24" font-style="italic" font-weight="900" fill="white">superr</text>'
    case 'bolt':
    case 'white':
      return `<path d="M28 35h121l-16 15h54l-49 26 11-15h-50l13-14H28z" fill="${id === 'bolt' ? 'white' : '#065039'}"/>`
    case 'teal':
      return '<path d="M0 43H114q18 0 22 19t22 19h62" stroke="white" stroke-width="22" fill="none"/><path d="M0 43H114q18 0 22 19t22 19h62" stroke="#f7b809" stroke-width="13" fill="none"/>'
    default:
      return `<g fill="${check}">${Array.from({ length: 22 }, (_, i) => `<rect x="${i * 10}" y="${i % 2 ? 54 : 44}" width="10.2" height="10.2"/>`).join('')}</g>
      ${id === 'green' ? '<path d="M0 76H220" stroke="#ffb300" stroke-width="13"/>' : ''}`
  }
}

// Two mirrored sides meet at the back of the helmet. Numerals and
// lettering on the far side are printed facing the other way round.
export function helmetPrint(id: Gear['helmet']) {
  const art = decal(id)
  const left = id === 'silver' || id === 'red' ? `<g transform="translate(218 0) scale(-1 1)">${art}</g>` : art
  return svg(
    1320,
    330,
    `<g transform="scale(3)">
    <path fill="${helmets[id][1]}" d="M0 0H440V110H0z"/>
    ${art}<g transform="translate(440 0) scale(-1 1)">${left}</g>
    <path d="M0 107H440" stroke="#12161a" stroke-width="6"/>
  </g>`,
  )
}
export function helmetIcon(id: Gear['helmet']) {
  const shape = 'M6 51C5 22 28 6 57 6C91 6 107 33 102 70L97 80L90 73Q83 66 72 67L59 69Q36 51 6 51Z'
  return svg(
    220,
    200,
    `<g transform="scale(2)">
    <clipPath id="lid"><path d="${shape}"/></clipPath>
    <path d="M33 49L42 77L78 61M42 77Q45 98 63 88L86 68" stroke="#23242a" stroke-width="4" stroke-linejoin="round" fill="none"/>
    <path fill="${helmets[id][1]}" d="${shape}"/>
    <g clip-path="url(#lid)"><g transform="translate(-4 -1) scale(.55 .7)">${decal(id)}</g></g>
    ${id === 'blue' ? '<path d="M27 22Q39 14 53 12" stroke="white" stroke-width="6" fill="none"/>' : ''}
    <path d="${shape}" fill="none" stroke="#15171e" stroke-width="3"/>
    <path d="M28 19Q61-3 89 25" stroke="white" stroke-opacity=".4" stroke-width="3" fill="none"/>
    <g fill="#1d2025"><ellipse cx="14" cy="37" rx="3" ry="4.8" transform="rotate(25 14 37)"/><circle cx="28" cy="36" r="4"/><ellipse cx="65" cy="13" rx="5" ry="2.2"/></g>
  </g>`,
  )
}
