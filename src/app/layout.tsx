import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const newsreader = localFont({ src: '../../public/brand/Newsreader-variable.ttf', variable: '--font-newsreader', display: 'swap', weight: '200 800' });
const inter = localFont({ src: '../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', variable: '--font-inter', display: 'swap', weight: '100 900' });
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  title: { default: 'Welcly | Your shop, ready to answer.', template: '%s | Welcly' },
  description: 'Paste your website. Get a welcoming shop clerk that answers from your pages and takes an email when it should not guess.',
  alternates: { canonical: './' },
  openGraph: { title: 'Your shop, ready to answer.', description: 'A little welcome. A lot off your plate.', type: 'website', siteName: 'Welcly', images: ['/opengraph-image'] },
  twitter: { card: 'summary_large_image' },
  icons: { icon: '/brand/favicon.ico', apple: '/brand/welcly-app-icon-512.png' },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${newsreader.variable} ${inter.variable}`}><body><a className="skip-link" href="#main">Skip to content</a>{children}</body></html>;
}
