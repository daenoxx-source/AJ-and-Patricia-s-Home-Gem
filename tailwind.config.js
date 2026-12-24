/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        sunset: '#f4a261',
        sand: '#fdf6ec',
        cocoa: '#3d2c2e',
      },
    },
  },
  plugins: [],
};
