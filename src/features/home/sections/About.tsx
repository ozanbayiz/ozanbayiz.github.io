/* About: the bio in the left field, set in the report's serif, and the
 * photo in the right field, a figure hanging from the bio's top line.
 * Below 1024px the photo comes first and the bio runs beneath it.
 * Text and photo live in ../content.tsx. */

import ExportedImage from 'next-image-export-optimizer'

import { about } from '../content'

/* Intrinsic size of the source asset (public/ozan_rumi.jpg): the photo
 * renders at its natural 4:3, uncropped, one field wide. */
const PHOTO_W = 1400
const PHOTO_H = 1050

export default function AboutSection() {
    return (
        <section aria-label='About' className='report-grid paper mt-seam'>
            <div className='report-aside mb-inset lg:mb-0'>
                <ExportedImage
                    src={about.photo.src}
                    alt={about.photo.alt}
                    width={PHOTO_W}
                    height={PHOTO_H}
                    className='h-auto w-full'
                    priority
                    sizes='(min-width: 1024px) 28rem, (min-width: 640px) 34rem, 100vw'
                />
            </div>
            <div className='home-prose'>
                {about.paragraphs.map((paragraph, i) => (
                    <p key={i}>{paragraph}</p>
                ))}
            </div>
        </section>
    )
}
