const fs = require('node:fs')
const path = require('node:path')
const { loadImage } = require('@napi-rs/canvas')
// Only the shipped scalar shader is translated. Project data never becomes code.
const source = fs.readFileSync(path.join(__dirname, 'planet.inc'), 'utf8')
const cpu = new Function(
  'data',
  'W',
  'H',
  't',
  'shot',
  `
 const {sin,cos,floor,sqrt,abs,max,pow,min}=Math,S=min(W,H)
 let k=0
 for(let py=.5;py<H;py++)for(let px=.5;px<W;px++){
 ${source.replace(/\bfloat /g, 'let ')}
 data[k++]=red*255; data[k++]=green*255; data[k++]=blue*255; data[k++]=255
 }`,
)
function paint(canvas, t, shot = 0) {
  const g = canvas.getContext('2d'),
    im = g.createImageData(canvas.width, canvas.height)
  cpu(im.data, canvas.width, canvas.height, t, shot)
  g.putImageData(im, 0, 0)
}
async function gpu(width, height) {
  const executablePath = [
    process.env.REEL_BROWSER,
    ...['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'].flatMap((k) =>
      ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].map((s) =>
        path.join(process.env[k] || '/', s),
      ),
    ),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].find((p) => p && fs.existsSync(p))
  if (!executablePath) throw Error('Chrome or Edge unavailable')
  const browser = await require('puppeteer-core').launch({
    executablePath,
    timeout: 15000,
    args: ['--enable-gpu', '--disable-software-rasterizer'],
  })
  try {
    const page = await browser.newPage()
    const name = await page.evaluate(
      (w, h, body) => {
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const gl = c.getContext('webgl2', {
          failIfMajorPerformanceCaveat: true,
          preserveDrawingBuffer: true,
        })
        if (!gl) throw Error('Hardware WebGL2 unavailable')
        const ext = gl.getExtension('WEBGL_debug_renderer_info')
        const device = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'WebGL2'
        if (/swiftshader|llvmpipe|software|warp/i.test(device)) throw Error('Software adapter')
        const prog = gl.createProgram()
        function shader(type, s) {
          const sh = gl.createShader(type)
          gl.shaderSource(sh, '#version 300 es\n' + s)
          gl.compileShader(sh)
          if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh))
          gl.attachShader(prog, sh)
        }
        shader(
          gl.VERTEX_SHADER,
          'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}',
        )
        shader(
          gl.FRAGMENT_SHADER,
          `precision highp float;uniform float t,shot;out vec4 color;void main(){
 float W=${w}.0,H=${h}.0,S=min(W,H),px=gl_FragCoord.x,py=H-gl_FragCoord.y;
 ${body}
 color=vec4(red,green,blue,1.);}`,
        )
        gl.linkProgram(prog)
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog))
        gl.useProgram(prog)
        const time = gl.getUniformLocation(prog, 't'),
          line = gl.getUniformLocation(prog, 'shot')
        window.draw = (t, shot) => {
          gl.uniform1f(time, t)
          gl.uniform1f(line, shot)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          if (gl.isContextLost() || gl.getError()) throw Error('GPU context lost')
          return c.toDataURL('image/jpeg', 0.97).split(',')[1]
        }
        return device
      },
      width,
      height,
      source,
    )
    return {
      name,
      close: () => browser.close(),
      image: async (t, shot = 0) =>
        loadImage(Buffer.from(await page.evaluate((x, y) => window.draw(x, y), t, shot), 'base64')),
    }
  } catch (e) {
    await browser.close()
    throw e
  }
}
module.exports = { gpu, paint }
