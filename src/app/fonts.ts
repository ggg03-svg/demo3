import { Cormorant_Garamond, Manrope } from "next/font/google";

// cyrillic-ext carries the Kazakh letters ә ғ қ ң ө ұ ү һ
export const cormorant = Cormorant_Garamond({ subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: ["400", "500"], variable: "--font-cormorant", display: "swap" });
export const manrope = Manrope({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-manrope", display: "swap" });
