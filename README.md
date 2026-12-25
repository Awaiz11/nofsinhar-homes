# Nofsinhar

A concept site for finding a home in Malta by the sun it gets. Nofsinhar is Maltese for noon, and for south.

Live: https://nofsinhar-homes.vercel.app

## What it does

- A 3D map of Malta and Gozo with real hills, coast, streets and house outlines. Nine places are built house by house.
- 24 invented homes, each a 3D plan you can turn, stand inside, or see on its street.
- One clock for the whole site. Drag the sun and the map, the plans, the list and the pictures follow, for any hour of the year.
- A list that is also a chart: every home shows the hours its living room is in the sun, so you can filter by breakfast, midday or after work.
- Compare up to three homes room by room, and book a viewing for an hour when the sun is in.
- A demo desk for agents: change prices, mark homes reserved or hidden, answer viewings, and add a home by turning it to face its street.

## How the light works

- The position of the sun is computed for Malta for the minute you choose.
- Soft light in the rooms was path traced ahead of time for 16 moments on three days of the year, and is blended for the days between.
- Direct sun and its shadows are drawn live, with the houses across the road in the way.
- The hours of sun in the list come from the same model: rays from every room, through its windows, past balconies, roofs and hills.

Nothing is drawn while nothing moves, so the page stays light on small laptops and phones.

## Built with

Next.js, TypeScript, React, three.js with its own shaders, Drizzle and Postgres (Neon). The type is Familjen Grotesk.

## Run it

```
npm install
npm run dev
```

It works without a database: the demo desk then keeps your changes in your own browser cookie for a day. To keep them in Postgres, set `DATABASE_URL`. The tables are made on first use, and each visitor has their own copy that is thrown away after a day.

## What is real and what is not

The homes, prices and names are invented, and so are the houses they stand in. The streets, hills, coast and sun are real. Where the open map has gaps, blocks were filled with houses of the usual size, and missing heights were estimated.

## Credits

- Map data © OpenStreetMap contributors, available under the Open Database Licence (ODbL) 1.0. Extract of 13 December 2026.
- Hills: Copernicus DEM GLO-30, © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under the Copernicus DEM licence, cropped and reprojected.
- Familjen Grotesk, SIL Open Font Licence 1.1. The licence is in `public/fonts/OFL.txt`.

Designed and built by Muhammad Aawaiz Ijaz.
