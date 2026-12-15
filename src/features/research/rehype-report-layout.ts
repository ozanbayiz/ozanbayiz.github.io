import type { Element, ElementContent, Root, RootContent } from 'hast'

/* ── Report layout ───────────────────────────────────────────────────
 * Groups a compiled report into the units the page lays out, so the
 * layout never has to guess them from a flat run of elements:
 *
 *   section.report-section[data-section=<h2 id>]
 *     h2
 *     div.section-body      prose before the first h3
 *     div.section-visual    its tables and <Figure>s, set beside it
 *     div.findings          one div.finding per h3:
 *       div.finding-text    the h3 and its prose and display math
 *       div.finding-visual  its tables and <Figure>s, set beside it
 *
 * Every unit fills the page's two fields one of three ways (globals.css,
 * the report grid). Prose with a visual pairs with it; the h2 then moves
 * into the prose so the visual hangs from the heading, as a finding's
 * hangs from its h3. Prose without a visual is marked .section-solo:
 * the heading keeps the left field and the prose takes the right. A
 * finding without a visual
 * is marked .finding-solo and takes one field, so two in a row pair up. */

const isElement = (node: RootContent, tag: string): node is Element =>
    node.type === 'element' && node.tagName === tag

const isVisual = (node: RootContent) =>
    isElement(node, 'table') ||
    (node.type === 'mdxJsxFlowElement' &&
        (node.name === 'Figure' || node.name === 'TableFigure'))

const hasClass = (node: Element, name: string) =>
    (node.properties.className as string[] | undefined)?.includes(name) ?? false

const addClass = (node: Element, name: string) => {
    const classes = node.properties.className as string[]
    classes.push(name)
}

const div = (className: string, children: ElementContent[] = []): Element => ({
    type: 'element',
    tagName: 'div',
    properties: { className: [className] },
    children
})

export default function rehypeReportLayout() {
    return (tree: Root) => {
        const out: RootContent[] = []
        let section: Element | null = null
        let body: Element | null = null
        let bodyVisual: Element | null = null
        let findings: Element | null = null
        let text: Element | null = null
        let visual: Element | null = null

        for (const node of tree.children) {
            if (node.type === 'text' && !node.value.trim()) continue

            if (isElement(node, 'h2')) {
                section = {
                    type: 'element',
                    tagName: 'section',
                    properties: {
                        className: ['report-section'],
                        dataSection: String(node.properties.id ?? '')
                    },
                    children: [node]
                }
                out.push(section)
                body = bodyVisual = findings = text = visual = null
                continue
            }

            if (isElement(node, 'h3') && section) {
                if (!findings) {
                    findings = div('findings')
                    section.children.push(findings)
                }
                text = div('finding-text', [node])
                visual = null
                findings.children.push(div('finding', [text]))
                continue
            }

            if (text && findings) {
                if (isVisual(node)) {
                    if (!visual) {
                        visual = div('finding-visual')
                        const finding = findings.children.at(-1) as Element
                        finding.children.push(visual)
                    }
                    visual.children.push(node as ElementContent)
                } else {
                    text.children.push(node as ElementContent)
                }
                continue
            }

            if (section && isVisual(node)) {
                if (!bodyVisual) {
                    bodyVisual = div('section-visual')
                    section.children.push(bodyVisual)
                }
                bodyVisual.children.push(node as ElementContent)
                continue
            }

            if (section) {
                if (!body) {
                    body = div('section-body')
                    section.children.push(body)
                }
                body.children.push(node as ElementContent)
                continue
            }

            out.push(node)
        }

        for (const node of out) {
            if (!isElement(node, 'section')) continue
            const parts = node.children.filter(
                (child): child is Element => child.type === 'element'
            )
            const prose = parts.find(part => hasClass(part, 'section-body'))
            const visual = parts.find(part => hasClass(part, 'section-visual'))
            if (prose && visual) {
                const heading = node.children.shift() as Element
                prose.children.unshift(heading)
            } else if (prose) addClass(prose, 'section-solo')
            for (const finding of parts
                .filter(part => hasClass(part, 'findings'))
                .flatMap(findings => findings.children as Element[]))
                if (finding.children.length === 1)
                    addClass(finding, 'finding-solo')
        }

        tree.children = out
    }
}
