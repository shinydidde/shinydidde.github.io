// tailwind.config.js
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        pine:   '#14302b', // text
        sheet:  '#fffefa', // panels
        collar: '#d91f3c', // accent: Cherry's collar
        berry:  '#ad122c', // accent for small text on the sky
        fire:   '#ffc233',
        dawn:   '#ffd9c0',
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans:    ["var(--font-body)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [({ addVariant }) => {
    addVariant('low', '@media (max-height: 480px)') // phones held sideways
    addVariant('short', '@media (max-height: 640px) and (orientation: portrait)') // small phones
  }],
};
