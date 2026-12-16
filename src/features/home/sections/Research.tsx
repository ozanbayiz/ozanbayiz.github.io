/* Research: one citation per project (title, authors, venue), filling
 * both fields two to a row (see .entry-list in globals.css). Each
 * citation is its link; hovering it underlines the title in fuchsia,
 * the only color the page shows, and only on interaction. Entries live
 * in src/features/research/content.tsx. */

import Link from 'next/link'

import { research } from '@/features/research/content'
import Byline from '@/shared/ui/byline'

export default function ResearchSection() {
    return (
        <section aria-label='Research' className='entry-list mt-seam'>
            {research.entries.map(entry => (
                <Link
                    key={entry.slug}
                    href={`/research/${entry.slug}/`}
                    className='group flex flex-col gap-inline font-serif text-paper'
                >
                    <h2 className='entry-title'>
                        <span className='flex-link-group'>{entry.title}</span>
                    </h2>
                    {entry.authors && (
                        <p>
                            <Byline
                                authors={entry.authors}
                                offset='underline-offset-4'
                            />
                        </p>
                    )}
                    <p className='italic'>{entry.context}</p>
                </Link>
            ))}
        </section>
    )
}
