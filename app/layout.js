import Nav from '@/components/Nav';
import './globals.css';

export const metadata = {
  title: 'InternGuard – Verified Internships & Fraud Detection',
  description: 'AI-powered internship fraud detection and verified internship listings for students. Spot fake offers and discover genuine career opportunities.',
  themeColor: '#F4F1FF',
};

export default function Root({ children }) {
  return (
    <html lang="en">
      <body>
        <Nav />
        <main className="wrap">{children}</main>
      </body>
    </html>
  );
}