import type { Element, ElementContent, Root, RootContent } from 'hast'

/* ── Report layout ───────────────────────────────────────────────────
 * Groups a compiled report into the units the page lays out, so the
 * layout never has to guess them from a flat run of elements:
 *
 *   section.report-section[data-section=<h2 id>]
 *     h2
 *     div.section-body      prose before the first h3
 *     div.section-visual    its tables and <Figure>s, set after it
 *     div.findings          one div.finding per h3:
 *       h3                  the claim, set beside what supports it
 *       div.finding-body
 *         div.finding-text    its prose and display math
 *         div.finding-visual  its tables and <Figure>s, set after it
 *
 * Two or more findings in a row without a visual are wrapped in a
 * div.finding-pairs, so the page can set them side by side. The grid
 * that places all of these is in globals.css ("The report grid"). */

const isElement = (node: RootContent, tag: string): node is Element =>
    node.type === 'element' && node.tagName === tag

const isVisual = (node: RootContent) =>
    isElement(node, 'table') ||
    (node.type === 'mdxJsxFlowElement' &&
        (node.name === 'Figure' || node.name === 'TableFigure'))

const div = (className: string, children: ElementContent[] = []): Element => ({
    type: 'element',
    tagName: 'div',
    properties: { className: [className] },
    children
})

const hasVisual = (finding: Element) =>
    (finding.children[1] as Element).children.length > 1

const pairTextFindings = (findings: Element[]) => {
    const rows: Element[] = []
    let run: Element[] = []
    const flush = () => {
        rows.push(...(run.length > 1 ? [div('finding-pairs', run)] : run))
        run = []
    }
    for (const finding of findings) {
        if (hasVisual(finding)) {
            flush()
            rows.push(finding)
        } else {
            run.push(finding)
        }
    }
    flush()
    return rows
}

export default function rehypeReportLayout() {
    return (tree: Root) => {
        const out: RootContent[] = []
        let section: Element | null = null
        let body: Element | null = null
        let bodyVisual: Element | null = null
        let findings: Element | null = null
        const allFindings: Element[] = []
        let findingBody: Element | null = null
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
                body = bodyVisual = findings = null
                findingBody = text = visual = null
                continue
            }

            if (isElement(node, 'h3') && section) {
                if (!findings) {
                    findings = div('findings')
                    allFindings.push(findings)
                    section.children.push(findings)
                }
                text = div('finding-text')
                findingBody = div('finding-body', [text])
                visual = null
                findings.children.push(div('finding', [node, findingBody]))
                continue
            }

            if (text && findingBody) {
                if (isVisual(node)) {
                    if (!visual) {
                        visual = div('finding-visual')
                        findingBody.children.push(visual)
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

        for (const group of allFindings)
            group.children = pairTextFindings(group.children as Element[])

        tree.children = out
    }
}
