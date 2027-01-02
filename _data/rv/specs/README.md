# RV model specs (first pass)

status: unverified (first pass, needs a fresh-session check against the maker pages)
updated: 2026-12-26
by: duet (Claude Duet, cloud)
issue: Subcida1/mcp-bridge #58 (RV maker and model database)

One file per brand: `<brand-slug>.json`. Each file holds model lines; each model line holds
the floorplans read for one model year. Specs are copied only from the maker's own pages
(floorplan spec pages, brochures, owner's manuals). Nothing is guessed: a figure that is not
on the maker page is `null`.

Built to merge with the names-and-years database on the laptop (branch data/rv-makers,
files `_data/rv/makers.json`, `models-*.json`, `years-*.json`, not pushed as of 2026-12-26).
Model lines may also carry a `notes` field.
Join key: `brand` + `model` (the maker's own spelling); `id` is a slug of the two.

## File shape

```json
{
  "status": "unverified",
  "updated": "2026-12-26",
  "by": "duet",
  "brand": "Jayco",
  "maker": "Jayco",
  "models": [
    {
      "id": "jayco-jay-flight",
      "brand": "Jayco",
      "model": "Jay Flight",
      "type": "travel-trailer",
      "model_year": 2027,
      "name_confirmed": true,
      "lineup_url": "https://...",
      "lineup_read": "2026-12-26",
      "floorplans_listed": 14,
      "floorplans_complete": false,
      "floorplans": [ { "...": "see fields below" } ]
    }
  ]
}
```

`type` uses the site's slugs: travel-trailer, fifth-wheel, toy-hauler, destination,
tent-camper, truck-camper, class-a, class-b, class-c.

## Floorplan fields

Every figure in a floorplan record comes from that record's `src` page, read on `read`.
If a figure came from somewhere else (a brochure PDF, a standard-features list), it is
named in `notes` with its own URL.

| field | meaning |
|---|---|
| floorplan | the maker's floorplan code, as printed |
| type | only where the maker calls this one floorplan another type than its line, such as a toy hauler in a travel trailer line |
| src, read | the page the figures came from, and the date it was read |
| length_overall | exterior length as printed (text, e.g. `31' 1"`) |
| length_in | the same in inches (number) |
| dry_weight_lb | unloaded vehicle weight / dry weight |
| shipping_weight_lb | Keystone only: Keystone prints Shipping Weight, not dry weight or GVWR, so it is kept apart |
| gvwr_lb | gross vehicle weight rating |
| hitch_weight_lb | hitch weight (travel trailer) or pin weight (fifth wheel), dry |
| cargo_lb | cargo carrying capacity |
| fresh_gal, gray_gal, black_gal | tank sizes in gallons; a combined tank is noted in `notes` |
| lp | propane capacity as printed (text, e.g. `40 lbs`, `2 x 30 lb`) |
| fridge | refrigerator as printed (text) |
| fridge_type | `12v`, `absorption` (gas/electric), `residential` (120V) or null, only when the page says so |
| water_heater | water heater as printed (text) |
| water_heater_type | `tankless`, `tank` or null |
| sleeps | sleeping count as printed (number, "up to" taken as the number) |
| chassis | motorhomes only: chassis and engine as printed |
| notes | anything a reader would need to trust the row |
