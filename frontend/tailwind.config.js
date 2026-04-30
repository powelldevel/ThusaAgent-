/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#071629",
        midnight: "#0B1F3A",
        harbour: "#123A5F",
        emerald: "#10B981",
        mint: "#A7F3D0",
      },
      boxShadow: {
        fintech: "0 24px 80px rgba(7, 22, 41, 0.18)",
      },
    },
  },
  plugins: [],
};
