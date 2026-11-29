import type { Metadata } from 'next';
import { Cinzel, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const cinzel = Cinzel({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Neemias: Corrida pelos Muros',
  description:
    'Jogo 3D Endless Runner ambientado na antiga Jerusalém onde Neemias corre pela estrada de pedra desviando de obstáculos durante a reconstrução das muralhas.',
  openGraph: {
    title: 'Neemias: Corrida pelos Muros',
    description:
      'Corra pelas estradas de pedra da antiga Jerusalém, desvie de andaimes e colete pergaminhos dourados na reconstrução das muralhas.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Neemias: Corrida pelos Muros',
    description:
      'Jogo 3D Endless Runner ambientado na antiga Jerusalém.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={`${cinzel.variable} ${jakarta.variable}`}>
      <body
        data-state="title"
        className="m-0 h-dvh w-screen overflow-hidden bg-[#1a130d] font-sans text-[#f6ebd8] antialiased select-none"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
