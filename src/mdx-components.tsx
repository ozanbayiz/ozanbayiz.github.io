/* Components available inside research MDX reports (passed to the
 * compiled report via its `components` prop — see
 * src/app/research/[slug]/page.tsx). Keep this set small: reports should
 * be mostly prose, math, and figures. Article typography lives in the
 * `.paper` block in globals.css.
 *
 * Also available: plain <mark>…</mark> — a report's single load-bearing
 * sentence, underlined in ink. Use at most once per report. */

import type { MDXComponents } from 'mdx/types'
import type { ComponentProps, ReactNode } from 'react'

/* Section spacing is owned entirely by the .paper heading margins;
 * SectionDivider is kept only so existing reports keep compiling. */
const SectionDivider = () => null

const ExternalLink = ({
    href,
    children
}: {
    href: string
    children: ReactNode
}) => (
    <a
        href={href}
        target='_blank'
        rel='noopener noreferrer'
        className='flex-link link-marked'
    >
        {children}
    </a>
)

/* `narrow` caps the image's width, for square or portrait figures (a
 * scatter plot, a stack of text renders) that would otherwise fill the
 * column (.figure-narrow in globals.css). `width` and `height` are the
 * file's pixel size: they give the plate its proportions before the
 * image loads, so the page does not jump when it arrives. */
/* The plate links to the image file: figures are set to a column, and
 * a dense one (a page of rendered text) needs its full resolution to
 * be read. */
export const Figure = ({
    src,
    alt,
    caption,
    narrow,
    width,
    height
}: {
    src: string
    alt: string
    caption?: string
    narrow?: boolean
    width?: number
    height?: number
}) => (
    <figure className={narrow ? 'figure-narrow' : undefined}>
        <a
            href={src}
            target='_blank'
            rel='noopener noreferrer'
            aria-label={`${alt} (full size, opens in a new tab)`}
            className='figure-plate'
        >
            <img
                src={src}
                alt={alt}
                loading='lazy'
                decoding='async'
                width={width}
                height={height}
            />
        </a>
        {caption && <figcaption>{caption}</figcaption>}
    </figure>
)

/* A table with a numbered caption, set as a figure so it shares the
 * figures' width and caption style. Write the table inside it in JSX
 * when it needs a <tfoot> (a summary row, ruled off from the data);
 * a plain markdown table works too. */
export const TableFigure = ({
    caption,
    children
}: {
    caption: string
    children: ReactNode
}) => (
    <figure>
        {children}
        <figcaption>{caption}</figcaption>
    </figure>
)

/* Wide tables scroll inside this box; the table itself stays a real
 * table so it can center at its natural width. */
const Table = (props: ComponentProps<'table'>) => (
    <div className='paper-table'>
        <table {...props} />
    </div>
)

const ImageGrid = ({ children }: { children: ReactNode }) => (
    <div className='my-stack grid gap-stack sm:grid-cols-2 [&_figure]:my-0'>
        {children}
    </div>
)

export const mdxComponents: MDXComponents = {
    a: props => <a {...props} className='flex-link link-marked' />,
    SectionDivider,
    ExternalLink,
    Figure,
    TableFigure,
    ImageGrid,
    table: Table
}
