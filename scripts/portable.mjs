// A copy that opens from a file URL, including its fonts and all game art.
import { readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const read = (name) => readFileSync(join('dist', name))
function inline(name) {
  const ext = extname(name).slice(1)
  if (ext === 'glb') return 'data:model/gltf-binary;base64,' + read(name).toString('base64')
  return 'data:' + (ext.startsWith('woff') ? 'font/' : 'image/') + ext + ';base64,' + read(name).toString('base64')
}
const file = read('index.html')
  .toString()
  .replace('<html lang', '<html data-portable lang')
  .replace(/ *<link rel="(?:manifest|canonical|apple-touch-startup-image|apple-touch-icon)"[^>]*>\s*/g, '\n')
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, path) => {
    const css = read(path)
      .toString()
      .replace(/url\(\.\/([^)]+)\)/g, (_, font) => 'url(' + inline('assets/' + font) + ')')
    return '<style>' + css + '</style>'
  })
  .replace(/\.\/assets\/ui\/[\w-]+\.(png|webp)/g, inline)
  .replace(
    /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/,
    (_, path) =>
      '<script type="module">' +
      read(path)
        .toString()
        .replace('./assets/skater.glb', inline('assets/skater.glb'))
        .replaceAll('</script', '<\\/script') +
      '</script>',
  )
if (
  /(?:src|href)="\.\//.test(file) ||
  !file.includes('data:model/gltf-binary;') ||
  !file.includes('data:font/') ||
  !file.includes('data:image/webp')
)
  throw Error('The build changed. Check the portable resources.')
writeFileSync('kickflip-gridlock.html', file)
