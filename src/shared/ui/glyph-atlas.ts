/* ── Glyph atlas ──────────────────────────────────────────────────────
 * The organism's ASCII ramp, rasterized ONCE into a strip of cell-sized
 * tiles. Both canvases (the physarum ground and the transition overlay)
 * ink their glyphs by blitting tiles with drawImage instead of calling
 * fillText per cell.
 *
 * Why: fillText is the slowest call a 2D canvas has — every call
 * resolves the font cascade, shapes the string and rasterizes the
 * outline again — and the organism inks thousands of cells a tick. On
 * an iPhone that alone ate the frame budget. A tile blit is a plain
 * pixel copy. It also retires the iOS string problem for good: Safari
 * keeps every distinct string handed to fillText, and after the atlas
 * is built no string is ever drawn again. */

/* density ramp, sparse -> dense (~70 glyphs, classic ASCII-art luminance ramp) */
export const RAMP =
    ' .`\'^",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCQ0OZmwqpdbkhao*#MW&8%B@$'
export const GLYPH_COUNT = RAMP.length

/* transparent gutter between tiles, so a glyph whose ink overhangs its
 * advance can't bleed into its neighbor's tile */
const GUTTER = 4

export type GlyphAtlas = {
    img: HTMLCanvasElement
    /* x of glyph g's tile is g * pitch; tiles are tw × th device px */
    pitch: number
    tw: number
    th: number
}

/* the canvas font both renderers ink with, for a cell `ch` device px tall */
export const glyphFont = (ch: number) =>
    `${ch * 0.9}px ui-monospace, Menlo, monospace`

/** Rasterize the ramp in `ink` for cells of cw × ch device px. Null
 * when a 2D context can't be had — callers then draw nothing. */
export function buildGlyphAtlas(
    cw: number,
    ch: number,
    ink: string
): GlyphAtlas | null {
    const tw = Math.max(1, Math.ceil(cw))
    const th = Math.max(1, Math.ceil(ch))
    const pitch = tw + GUTTER
    const img = document.createElement('canvas')
    img.width = pitch * GLYPH_COUNT
    img.height = th
    const ctx = img.getContext('2d')
    if (!ctx) return null
    ctx.font = glyphFont(ch)
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = ink
    /* Callers blit a cell-sized piece of each tile, and a snapped row
     * can be a pixel shorter than the tile (floor vs ceil of a
     * fractional height). So the ramp's ink is CENTERED vertically in
     * the shortest row: measure the tallest ascent and deepest descent
     * over the ramp and seat the shared baseline so that band sits
     * mid-cell — no descender is shaved unless the ink is taller than
     * the cell itself. Sideways every glyph keeps the font's own
     * placement within its advance (callers snap the cell width to a
     * whole pixel, so a column is always a full tile wide); centering
     * each glyph's ink instead would wreck the monospace rhythm. */
    const minH = Math.max(1, Math.floor(ch))
    let asc = 0
    let desc = 0
    for (let g = 1; g < GLYPH_COUNT; g++) {
        const m = ctx.measureText(RAMP[g]!)
        asc = Math.max(asc, m.actualBoundingBoxAscent)
        desc = Math.max(desc, m.actualBoundingBoxDescent)
    }
    const baseline = Math.round((minH - (asc + desc)) / 2 + asc)
    /* glyph 0 is the space — its tile stays empty */
    for (let g = 1; g < GLYPH_COUNT; g++) {
        ctx.fillText(RAMP[g]!, g * pitch, baseline)
    }
    return { img, pitch, tw, th }
}
