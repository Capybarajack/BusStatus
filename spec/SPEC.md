# BusStatus app spec

## Goal

Build a mobile-first HTML + JavaScript app (PWA-ish) to search Taiwan bus routes and view live arrival status.

## Non-negotiables

- TDX secrets live in `.env` and are never exposed to the browser.
- Use an Express backend proxy with token caching.

## Views

1) Home/Search
- Search bar: placeholder “今天搭哪輛公車呢？”
- Ad banner placeholder
- Results list (favorites pinned)
- Bottom keypad for quick filtering

2) Route detail
- Header with route number
- Direction tabs (去程/返程)
- Stop list with ETA badges + timeline dots
- Last updated timestamp + refresh action
