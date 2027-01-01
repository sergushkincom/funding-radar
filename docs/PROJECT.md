# Funding radar

Which Munich-area startups just raised, who is hiring, and where a product designer's chances are best. Live at [funding-radar.sergushkin.dev](https://funding-radar.sergushkin.dev).

Hosted on Cloudflare Pages, static files only. Build command `pnpm build`, output directory `out`. No server code.

One screen: round date across, chance up, round size as the bubble. Open roles, news and a private application tracker sit on the same page. The data is public (rounds, Ashby, Personio, Google News) and the tracking stays in the browser.

Owner: Denys Sergushkin.

## Done

- Round date × chance chart, search, quick filters, company panel and in-browser tracking, with export to a file and import from it.
- Front page reads like a financial paper: the headline and deck are computed from the latest radar rows and role counts, the stats sit on one ruled line, and the chart runs full width without a card.
- Chance ring and factor bars draw in when a company opens. Reduced motion shows the finished score.
- README demo and an Open Graph preview of the chart.
- Filtering or searching the chart shrinks leaving bubbles away and pops returning ones in. The "N on the radar" count under the title rolls. Reduced motion updates both instantly.
- Search, filters, the role and the open company stay in the link. Opening it restores that view, and anything in it that doesn't fit is ignored. Copy link copies the URL and confirms.
- Header badge reads "Updated today" when the roles and news snapshot is from today, otherwise "Updated" and that date. Roles and news dated after the last visit get a New dot and a short highlight. The last visit stays in this browser; a first visit marks nothing. Reduced motion skips the highlight.
- The company panel's hiring signal draws a sparkline of the stored daily open-role counts for the selected family. One stored day shows the number. Two draw a line. Days the feed does not have are left out.
