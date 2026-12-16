import { footer } from '@/features/home/content'
import AboutSection from '@/features/home/sections/About'
import HeroSection from '@/features/home/sections/Hero'
import ResearchSection from '@/features/home/sections/Research'

const CURRENT_YEAR = new Date().getFullYear()

const personJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Ozan Bayiz',
    url: 'https://ozanbayiz.github.io',
    email: 'mailto:ozanbayiz@berkeley.edu',
    affiliation: {
        '@type': 'CollegeOrUniversity',
        name: 'UC Berkeley'
    },
    sameAs: [
        'https://github.com/ozanbayiz',
        'https://linkedin.com/in/ozanbayiz'
    ]
}

/* The homepage is set on the report page's grid and type, so the two
 * read as one publication: a Helvetica title, serif text, two equal
 * fields with text on the left and pictures on the right. No section
 * headings: the name, the bio and the research list announce
 * themselves. */
export default function Home() {
    return (
        <main
            id='main'
            className='page-column container mx-auto max-w-[64rem] px-inset py-seam'
        >
            <script
                type='application/ld+json'
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(personJsonLd)
                }}
            />
            <HeroSection />
            <AboutSection />
            <ResearchSection />
            <footer className='mt-seam text-center'>
                <p className='font-script text-4xl leading-none text-foreground'>
                    {footer.signature} {CURRENT_YEAR}
                </p>
            </footer>
        </main>
    )
}
