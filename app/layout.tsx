import './globals.css';
export const metadata = { title: 'Living Anatomy' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
