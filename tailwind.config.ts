import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        yellow: { brand: "#F5C842", soft: "#FCE9A8", deep: "#D9A823" },
        green: { brand: "#5DB87C", mid: "#8BC9A1", soft: "#D4EAD9", deep: "#3D8859" },
        red: { dot: "#E8615E" },
        ink: { DEFAULT: "#1F2418", soft: "#5C5C52", faint: "#9C9C90" },
        bg: { DEFAULT: "#F2F0EA" },
      },
      fontFamily: {
        sans: ["var(--font-noto-sc)", "var(--font-inter)", "sans-serif"],
        num: ["var(--font-inter)", "sans-serif"],
      },
      borderRadius: {
        card: "18px",
        pill: "50px",
      },
      boxShadow: {
        card: "0 4px 16px rgba(0,0,0,0.08)",
        cta: "0 4px 12px rgba(93,184,124,0.35)",
        modal: "0 30px 60px -20px rgba(0,0,0,0.25), 0 8px 24px rgba(0,0,0,0.1)",
      },
      animation: {
        "fade-up": "fadeUp 0.4s ease backwards",
        wave: "wave 2.4s ease-in-out infinite",
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        wave: {
          "0%,60%,100%": { transform: "rotate(0)" },
          "10%,30%": { transform: "rotate(14deg)" },
          "20%": { transform: "rotate(-8deg)" },
          "40%": { transform: "rotate(-4deg)" },
          "50%": { transform: "rotate(10deg)" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
