import { Inter } from "next/font/google";

/** Font modul produksi (beranda, Press, Barrel, PPIC). QA tetap memakai font lamanya. */
export const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
export const fontModul = `${inter.variable} font-modul`;
