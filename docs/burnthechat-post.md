# Burn The Chat — submission draft (not posted)

**Name:** Ask Kite mainnet (KitePulse)

**One-liner:** Ask a question about Kite Mainnet and get a real dashboard screen back. OpenUI picks the components, KitePulse code computes every number, and nothing on the screen can move money.

**Track:** Slow Burn (Application)

**Video:** _TODO — paste the YouTube or Loom link (https://youtu.be/VIDEO_ID or https://www.loom.com/share/VIDEO_ID)_

**Repo:** https://github.com/gnanam1990/kitepulse

**Teammates:** _TODO — add teammates, or "solo"_

## X post (draft, not posted)

> Ask Kite mainnet a question, get a real dashboard screen back. Built with @openuidev for Burn The Chat: OpenUI picks the components, KitePulse code computes every number, nothing can move money. Labelled mainnet snapshot.
>
> https://github.com/gnanam1990/kitepulse
>
> VIDEO_LINK

Replace `VIDEO_LINK` with the YouTube or Loom link before posting.

## What it does

- A question box on the KitePulse home page and at `/ask`.
- OpenUI Lang turns the question into a screen made of KitePulse's own components: stat cards, trend charts, leader tables, the transfer feed, the bridge flow and an entity card.
- The figures come from code, from real Kite Mainnet USDC.e transfers. The model only chooses and orders components by id.
- Every program is validated and size-capped. If a program fails validation, a labelled screen built in code is shown instead.
- The only action opens a KitePulse page. It never signs, sends, bridges or writes.

## Honest limits

- The data is a snapshot of real public mainnet data, labelled with its time. It is not a live feed, because no indexer is hosted.
- USDC.e has been paused since 2026-11-12, and the screen says so.
- No bridge events happened in the window, so the bridge screen shows zero.
- The default demo runs in replay mode. The live Thesys mode is wired up and tested with a fake model, but has not been run against Thesys.

## 1-minute video script

| Time | On screen | Voice-over |
|---|---|---|
| 0:00–0:08 | KitePulse home, cursor in the new ask bar | "KitePulse is a dashboard for Kite Mainnet. Now you can just ask it." |
| 0:08–0:20 | Type "How busy is Kite right now compared with yesterday?" → stat cards + hourly chart | "OpenUI picks the screen: four stat cards and the hourly chart. Every number is computed by KitePulse code, not the model." |
| 0:20–0:32 | Click "Top 10 agents by spend this week" → leader table → click "Open the agents leaderboard" | "A different question, a different screen. The one button it may offer only opens a KitePulse page." |
| 0:32–0:42 | Click "How much came across the bridge today?" → bridge flow showing zero + note | "No bridge transfers in this window, so it says zero instead of making something up." |
| 0:42–0:52 | Zoom on the snapshot badge and the "Not live" note; open "View OpenUI Lang" | "It's honest about its data: a labelled mainnet snapshot, and USDC.e has been paused since November. Here's the OpenUI program behind the screen." |
| 0:52–1:00 | Repo README limits section | "Read-only, validated, no wallet. Code's on GitHub: gnanam1990/kitepulse." |
