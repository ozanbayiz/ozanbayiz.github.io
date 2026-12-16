'use client'

import { useEffect, useState } from 'react'

/* A bare clipboard mark that copies `text`; it turns into a check for
 * a moment to confirm. The status is announced politely for screen
 * readers, since the icon swap alone is silent. */
export default function CopyButton({
    text,
    label
}: {
    text: string
    label: string
}) {
    const [copied, setCopied] = useState(false)

    useEffect(() => {
        if (!copied) return
        const id = setTimeout(() => setCopied(false), 2000)
        return () => clearTimeout(id)
    }, [copied])

    return (
        <button
            type='button'
            onClick={() =>
                navigator.clipboard.writeText(text).then(() => setCopied(true))
            }
            aria-label={label}
            title={label}
            className='-m-inline p-inline text-foreground transition-colors hover:text-accent1'
        >
            <svg
                aria-hidden
                className='h-6 w-6'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth={2}
                strokeLinecap='square'
            >
                {copied ? (
                    <polyline points='4 12 10 18 20 6' />
                ) : (
                    <>
                        <rect x='8' y='8' width='12' height='12' />
                        <path d='M16 8V4H4v12h4' />
                    </>
                )}
            </svg>
            <span role='status' className='sr-only'>
                {copied ? 'Copied' : ''}
            </span>
        </button>
    )
}
