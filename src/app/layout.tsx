import type { Metadata, Viewport } from "next";
import { siteUrl } from "@/lib/site";
import { Gilda_Display, IBM_Plex_Mono, Literata } from "next/font/google";
import "./globals.css";
import { displayScript } from "@/lib/display";

// Margin Notes type: Gilda Display for big moments (it matches the wordmark), Literata for reading
// and writing, IBM Plex Mono for references and dates (JHN 5:8, DAY 012 OF 419).
const gilda = Gilda_Display({ variable: "--font-gilda", subsets: ["latin"], weight: "400" });
const literata = Literata({ variable: "--font-literata", subsets: ["latin"], style: ["normal", "italic"] });
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  // Makes share-image and canonical URLs absolute, on OneJoy's own address.
  metadataBase: new URL(siteUrl()),
  title: { default: "OneJoy — read the Bible together", template: "%s · OneJoy" },
  description:
    "A daily Bible reading companion: read in your own Bible, log what you read, and talk about it with friends.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1528" },
  ],
};

// Sets the theme before first paint (stored choice, else system preference).
const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${gilda.variable} ${literata.variable} ${plexMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: displayScript }} />
      </head>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
