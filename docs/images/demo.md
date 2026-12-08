# Field notes <img src="../../app/icons/icon.svg" width="28" height="28" alt="">

Notes for the **spring survey** :seedling:, kept in plain Markdown and shown the way GitHub renders them. Edit this file in any editor and Downlight shows it again at the same place.

> [!TIP]
> Press Ctrl+F to find a word, Ctrl+Shift+O for the outline, and tick the tasks below as you go.

## Before leaving

- [x] Charge the GPS and the spare batteries
- [x] Print the site maps
- [ ] Check the forecast for the ridge
  - [ ] Pack the rain covers if it turns

## Sites

| Site        | Altitude (m) | Species seen | Visited    |
| :---------- | -----------: | -----------: | :--------- |
| North ridge |        1,240 |           18 | 2026-04-12 |
| Lake shore  |          610 |           31 | 2026-04-14 |
| Old quarry  |          880 |            9 | 2026-04-19 |

Click a column's header to sort the rows; the file stays as it is.

## Tallying the counts

```python
from collections import Counter

def tally(sightings):
    """Count each species once per site."""
    return Counter(species for site, species in set(sightings))
```

<details>
<summary>Equipment list</summary>

- Binoculars, 8x42
- Field guide, 3rd edition
- Notebook and two pencils

</details>

## Next steps

1. Merge the counts into the ~~old~~ shared sheet.[^sheet]
2. Write up the lake shore, which had the most species.

[^sheet]: The one in the team's folder, not the copy on the laptop.
