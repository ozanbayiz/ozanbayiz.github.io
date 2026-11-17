/* ── GlyphSheet ───────────────────────────────────────────────────────
 * Inks a character-cell grid onto a canvas with ONE WebGL draw call.
 *
 * The caller owns a byte buffer of two bytes per cell — which glyph
 * (0 = none) and which fill (0 none, 1 cloud, 2 hot cloud). A draw
 * uploads the rows that changed as a tiny texture (a phone's whole
 * live window is ~15KB) and runs one full-canvas fragment shader that
 * looks every pixel's cell up and samples the glyph from an atlas
 * rasterized once per grid.
 *
 * Why not canvas text: Safari on iOS keeps every distinct string
 * handed to fillText, so row strings that change every tick grew the
 * tab until iOS killed it; and one fillText per glyph — thousands of
 * text calls a tick — kept it alive but made it crawl. Here text is
 * drawn ~70 times per GRID CHANGE, never per frame.
 *
 * Returns null when WebGL isn't available; the caller falls back to
 * drawing glyphs on a 2D context. */

export type GlyphSheet = {
    /** the largest canvas dimension, in device px, this GPU can back */
    maxDim: number
    /** Fit a grid of gw × rows cells of cw × ch device px (call after
     * sizing the canvas). Returns the cell buffer to write: two bytes
     * per cell, [glyph index, fill]. */
    resize(
        gw: number,
        rows: number,
        cw: number,
        ch: number,
        font: string
    ): Uint8Array
    /** upload cell rows [top, bot) and repaint the canvas */
    draw(top: number, bot: number): void
    dispose(): void
}

type Rgba = [number, number, number, number]

const VERT = `
attribute vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`

/* Pixels are addressed as integers from the canvas's top-left. A cell
 * is cw × ch device px, generally fractional: the pixel's cell is
 * floor((px + .5) / cell) and a cell's glyph is stamped at its ROUNDED
 * origin, so glyphs stay pixel-crisp — the same ink a 2D drawImage at
 * integer coordinates would lay down. A glyph box is taller than its
 * cell (descenders), so a pixel also checks the cell above it. */
const FRAG = `
precision highp float;
uniform sampler2D uCells;
uniform sampler2D uAtlas;
uniform vec2 uGrid;
uniform vec2 uCell;
uniform vec2 uGlyph;
uniform float uCount;
uniform float uHeight;
uniform vec4 uInk;
uniform vec4 uCloud;
uniform vec4 uHot;

float coverage(vec2 cell, vec2 px) {
    if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= uGrid.x || cell.y >= uGrid.y)
        return 0.0;
    float g = floor(texture2D(uCells, (cell + 0.5) / uGrid).r * 255.0 + 0.5);
    if (g < 0.5) return 0.0;
    vec2 o = px - floor(cell * uCell + 0.5) + vec2(1.0, 0.0);
    if (o.x < 0.0 || o.y < 0.0 || o.x >= uGlyph.x || o.y >= uGlyph.y)
        return 0.0;
    vec2 uv = vec2(
        (g * uGlyph.x + o.x + 0.5) / (uCount * uGlyph.x),
        (o.y + 0.5) / uGlyph.y
    );
    return texture2D(uAtlas, uv).a;
}

void main() {
    vec2 px = vec2(floor(gl_FragCoord.x), uHeight - 1.0 - floor(gl_FragCoord.y));
    vec2 cell = min(floor((px + 0.5) / uCell), uGrid - 1.0);
    float fill = floor(texture2D(uCells, (cell + 0.5) / uGrid).a * 255.0 + 0.5);
    vec4 base = fill > 1.5 ? uHot : (fill > 0.5 ? uCloud : vec4(0.0));
    float a = max(coverage(cell, px), coverage(cell - vec2(0.0, 1.0), px));
    gl_FragColor = uInk * a + base * (1.0 - uInk.a * a);
}`

/* True when WebGL here is a CPU rasterizer (SwiftShader, llvmpipe, …):
 * the full-canvas shader would crawl, and the 2D fallback is faster.
 * failIfMajorPerformanceCaveat is meant to say this but not every
 * browser honors it, so ask the driver by name too — on a scratch
 * canvas, because a canvas that has handed out a WebGL context can
 * never give a 2D one. */
const softwareGl = (): boolean => {
    try {
        const probe = document.createElement('canvas').getContext('webgl')
        if (!probe) return true
        const info = probe.getExtension('WEBGL_debug_renderer_info')
        const name = String(
            probe.getParameter(
                info ? info.UNMASKED_RENDERER_WEBGL : probe.RENDERER
            )
        )
        probe.getExtension('WEBGL_lose_context')?.loseContext()
        return /swiftshader|llvmpipe|softpipe|software/i.test(name)
    } catch {
        return true
    }
}

/* straight → premultiplied, the canvas's compositing convention */
const premul = ([r, g, b, a]: Rgba): Rgba => [r * a, g * a, b * a, a]

export function createGlyphSheet(
    canvas: HTMLCanvasElement,
    glyphs: readonly string[],
    colors: { ink: Rgba; cloud: Rgba; hot: Rgba }
): GlyphSheet | null {
    if (softwareGl()) return null
    let gl: WebGLRenderingContext | null = null
    try {
        gl = canvas.getContext('webgl', {
            alpha: true,
            premultipliedAlpha: true,
            antialias: false,
            depth: false,
            stencil: false,
            preserveDrawingBuffer: false,
            powerPreference: 'low-power',
            /* software-rendered WebGL would run the full-canvas shader
             * on the CPU — far slower than the 2D fallback */
            failIfMajorPerformanceCaveat: true
        })
    } catch {
        gl = null
    }
    const atlasCanvas = document.createElement('canvas')
    const atlasCtx = atlasCanvas.getContext('2d')
    if (!gl || !atlasCtx || gl.isContextLost()) return null
    const g = gl

    /* the grid last fitted — a restored context rebuilds from it */
    let grid = { gw: 0, rows: 0, cw: 1, ch: 1, font: '' }
    let cells = new Uint8Array(0)
    let program: WebGLProgram | null = null
    let cellTex: WebGLTexture | null = null
    let atlasTex: WebGLTexture | null = null
    let ready = false

    const compile = (type: number, src: string) => {
        const s = g.createShader(type)
        if (!s) return null
        g.shaderSource(s, src)
        g.compileShader(s)
        return g.getShaderParameter(s, g.COMPILE_STATUS) ? s : null
    }

    const texture = (unit: number) => {
        const t = g.createTexture()
        g.activeTexture(g.TEXTURE0 + unit)
        g.bindTexture(g.TEXTURE_2D, t)
        /* non-power-of-two sizes: clamp + nearest, no mipmaps */
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST)
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST)
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE)
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)
        return t
    }

    /* program + buffers: once per context */
    const setup = (): boolean => {
        const vs = compile(g.VERTEX_SHADER, VERT)
        const fs = compile(g.FRAGMENT_SHADER, FRAG)
        program = g.createProgram()
        if (!vs || !fs || !program) return false
        g.attachShader(program, vs)
        g.attachShader(program, fs)
        g.linkProgram(program)
        if (!g.getProgramParameter(program, g.LINK_STATUS)) return false
        g.useProgram(program)
        /* one triangle that covers the whole clip space */
        g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer())
        g.bufferData(
            g.ARRAY_BUFFER,
            new Float32Array([-1, -1, 3, -1, -1, 3]),
            g.STATIC_DRAW
        )
        const loc = g.getAttribLocation(program, 'p')
        g.enableVertexAttribArray(loc)
        g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0)
        g.disable(g.BLEND)
        g.disable(g.DEPTH_TEST)
        g.pixelStorei(g.UNPACK_ALIGNMENT, 1)
        cellTex = texture(0)
        atlasTex = texture(1)
        return true
    }

    /* textures + uniforms: once per grid (and again per context) */
    const fit = () => {
        if (!program || grid.gw === 0) return
        const { gw, rows, cw, ch, font } = grid
        /* a glyph slot: the advance plus a pixel of pad each side, and
         * tall enough for descenders to hang below the cell */
        const aw = Math.ceil(cw) + 2
        const ah = Math.ceil(ch * 1.3)
        atlasCanvas.width = aw * glyphs.length
        atlasCanvas.height = ah
        atlasCtx.font = font
        atlasCtx.textBaseline = 'top'
        atlasCtx.fillStyle = '#fff'
        /* the ONLY text ever drawn: each glyph once per grid */
        glyphs.forEach((glyph, i) => atlasCtx.fillText(glyph, i * aw + 1, 0))
        g.activeTexture(g.TEXTURE1)
        g.bindTexture(g.TEXTURE_2D, atlasTex)
        g.texImage2D(
            g.TEXTURE_2D,
            0,
            g.RGBA,
            g.RGBA,
            g.UNSIGNED_BYTE,
            atlasCanvas
        )
        g.activeTexture(g.TEXTURE0)
        g.bindTexture(g.TEXTURE_2D, cellTex)
        g.texImage2D(
            g.TEXTURE_2D,
            0,
            g.LUMINANCE_ALPHA,
            gw,
            rows,
            0,
            g.LUMINANCE_ALPHA,
            g.UNSIGNED_BYTE,
            cells
        )
        g.viewport(0, 0, g.drawingBufferWidth, g.drawingBufferHeight)
        const u = (name: string) => g.getUniformLocation(program!, name)
        g.uniform1i(u('uCells'), 0)
        g.uniform1i(u('uAtlas'), 1)
        g.uniform2f(u('uGrid'), gw, rows)
        g.uniform2f(u('uCell'), cw, ch)
        g.uniform2f(u('uGlyph'), aw, ah)
        g.uniform1f(u('uCount'), glyphs.length)
        g.uniform1f(u('uHeight'), g.drawingBufferHeight)
        g.uniform4fv(u('uInk'), premul(colors.ink))
        g.uniform4fv(u('uCloud'), premul(colors.cloud))
        g.uniform4fv(u('uHot'), premul(colors.hot))
    }

    ready = setup()
    if (!ready) return null

    /* a lost context (backgrounded tab, GPU reset) is routine on
     * phones: stop drawing, and rebuild everything when it returns —
     * the cell buffer lives on the JS side, so nothing is lost */
    const onLost = (e: Event) => {
        e.preventDefault()
        ready = false
    }
    const onRestored = () => {
        ready = setup()
        if (!ready) return
        fit()
        g.drawArrays(g.TRIANGLES, 0, 3)
    }
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', onRestored)

    return {
        maxDim: Math.min(
            g.getParameter(g.MAX_TEXTURE_SIZE) as number,
            g.getParameter(g.MAX_RENDERBUFFER_SIZE) as number,
            ...(g.getParameter(g.MAX_VIEWPORT_DIMS) as Int32Array)
        ),
        resize(gw, rows, cw, ch, font) {
            grid = { gw, rows, cw, ch, font }
            cells = new Uint8Array(gw * rows * 2)
            if (ready && !g.isContextLost()) fit()
            return cells
        },
        draw(top, bot) {
            if (!ready || g.isContextLost() || bot <= top) return
            const { gw } = grid
            g.activeTexture(g.TEXTURE0)
            g.texSubImage2D(
                g.TEXTURE_2D,
                0,
                0,
                top,
                gw,
                bot - top,
                g.LUMINANCE_ALPHA,
                g.UNSIGNED_BYTE,
                cells.subarray(top * gw * 2, bot * gw * 2)
            )
            /* the drawing buffer isn't preserved between frames, so
             * every draw re-inks the whole canvas — rows outside
             * [top, bot) come back from their unchanged cells */
            g.drawArrays(g.TRIANGLES, 0, 3)
        },
        dispose() {
            ready = false
            canvas.removeEventListener('webglcontextlost', onLost)
            canvas.removeEventListener('webglcontextrestored', onRestored)
        }
    }
}
