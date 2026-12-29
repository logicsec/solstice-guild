# WoWSims Forever item data

The planner item catalog is derived from https://github.com/wowsims/forever/blob/57df2a7a5a2bb085bfce15890a33d655bb7fd66f/assets/database/db.json (retrieved November 23, 2026). Item levels and stat totals use the baseline scaling option; random suffixes, buffs, enchants and simulation effects are not included.

MIT License

Copyright (c) 2022 wowsims team

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


## Tabler Icons

Interface icons use [Tabler Icons](https://tabler.io/icons), pinned to commit `85e870dbe8680c2d6deefd062122d30ef1544a41`. Copyright 2020–2026 Paweł Kuna, MIT license. The full license is included at `public/assets/tabler-LICENSE.txt`.

## Google Sans

Google Sans is loaded through the official Google Fonts stylesheet service.

The `solstice-*` symbols in the shared SVG sprite are original outline artwork created for Solstice Guild. They are separate from the bundled Tabler symbols.

## Public soft reserve item data

The raid subset in `src/reserve-items.js` adapts the item, source and stat
data from [ForeverMyBIS](https://forevermybis.com), build 1.60.1.71542.
We selected the three supported raid zones, combined source names, expanded
stat labels and normalized fields. This data subset is available under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
The original data credits and licenses follow.

```
ForeverMyBIS (FMB): data licenses

FMB's data (Data/*.lua) is exported from forevermybis.com. Where items come from is built from open data, merged,
filtered (beta-only, holiday and one-off drops left out) and corrected in a few places by hand:

- AllTheThings, its Forever database (https://github.com/ATTWoWAddon/AllTheThings): MIT License, notice below.
- Data from Efficient Games (https://efficient.games), EG Link output
  (https://github.com/JIVESCORP/eg-link-output-wowf), licensed under CC BY 4.0
  (https://creativecommons.org/licenses/by/4.0/). Changed: merged across client builds and with the other datasets.
- Drop counts from Drop Tables contributors (https://github.com/valcheffnet/DropTables), licensed under CC BY-SA 4.0
  (https://creativecommons.org/licenses/by-sa/4.0/). Changed: summed per creature and merged.
- Quest facts from the Warcraft Wiki (https://warcraft.wiki.gg), licensed under CC BY-SA 4.0.
- The wowsims Forever database and simulator (https://github.com/wowsims/forever): MIT License, notice below.

The item sources built from the share-alike data above are shared under CC BY-SA 4.0. FMB's own code, text and scores
are not covered by this.

World of Warcraft and Blizzard Entertainment are trademarks or registered trademarks of Blizzard Entertainment, Inc.
FMB is a fan project and is not affiliated with or endorsed by Blizzard.

------------------------------------------------------------------------
AllTheThings

MIT License

Copyright (c) 2026 AllTheThings WoW Addon

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

------------------------------------------------------------------------
wowsims

MIT License

Copyright (c) 2022 wowsims team

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

```

### Soft reserve icons and tooltip fields

Missing icon references were matched by item ID using Wowhead Forever
(https://www.wowhead.com/forever/) and Zephras (https://zephras.com/forever/).
Item artwork belongs to Blizzard Entertainment and loads from Wowhead's image CDN.
Binding, level requirements, weapon damage, set names and effect labels use
WoWSims Forever asset data (https://github.com/wowsims/forever/blob/main/assets/database/db.json,
blob 49934582ae17773298ae0d03449f55033822fa2f). The WoWSims MIT notice above applies.

## AtlasLoot Forever Edition

The raid catalog in `src/atlas-loot.js` is a factual extract of AtlasLoot
Forever Edition 1.0.6 by FreezzDev (GPLv2), CurseForge file 10618987,
released December 26, 2026. Raid, boss, item, slot, quality, class and
exchange mappings come from Data/Bridge.lua, Data/Sets.lua and
Data/Sets_Tier1.lua. The import groups facts by raid, associates tokens
with the relevant reward IDs and sorts drops. No add-on code is executed.

- [Original archive and source](https://www.curseforge.com/wow/addons/atlasloot-forever-edition/files/10618987)
- [GPLv2](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html)

To regenerate the snapshot, run
`python3 scripts/import-atlasloot.py path/to/AtlasLoot_Forever_Edition-1.0.6.zip`.
Supplemental item facts in `src/atlas-details.js` use the WoWSims Forever
database, Wowhead Forever and Zephras cited above. The original ForeverMyBIS
snapshot supplies shared tooltip data and preserves preexisting selections.

The Node server checks CurseForge project 1836988 via api.curse.tools and
reads the release ZIP from ForgeCDN. Additional icon, binding, level and
basic stat fields use Wowhead Forever tooltips. No Lua or HTML is executed.

The bundled SR additions in src/wowsims-snapshot.js and subsequent nightly
supplements use WoWSims Forever (MIT, notice above), retrieved from
https://github.com/wowsims/forever/blob/master/assets/database/db.json.
The snapshot dated December 29, 2026 includes five additional drops and
their baseline stats. Field mappings use proto/common.proto.
