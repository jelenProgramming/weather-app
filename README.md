# Consensus Weather

**Live:** https://weather-app-jelen.vercel.app

A forecast built from many models at once instead of trusting one. Every
reading is a robust average over the operational models of national weather
services (ECMWF, NOAA, DWD, Meteo-France, UK Met Office, JMA, KNMI, DMI,
MeteoSwiss and others), all fetched in one call through Open-Meteo.

## How the number is made

- One vote per weather service, duplicates removed. The list lives in
  `src/models.js` and is the only place to add or drop a source.
- Regional high-res runs only count where they cover the location. A model
  that returns nothing simply sits out, so no single source can break the
  forecast.
- The highest and lowest sample are dropped before averaging (from six
  samples up), then the result is blended 50/50 with the freshest single
  "now" reading so the headline temperature tracks the current hour.
- A prediction only shows when at least 60 % of the
  covering models agree; the shown chance is that agreement.
- CMA GRAPES was dropped after it sat about 1.8 C off the ensemble across
  16 cities.

OpenWeatherMap is used as an extra source when `VITE_API_KEY` is set.

## Stack

React + Vite, plain CSS, anime.js for the sky. No backend; the browser
talks to Open-Meteo directly. EN, DE and SL.

## Run locally

```bash
npm install
npm run dev
```

`npm run build` for a static build in `dist/`, `npm run lint` for ESLint.
