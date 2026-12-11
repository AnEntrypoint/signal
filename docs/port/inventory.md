# Port inventory (stage 1)

Generated from world/signal-stage by docs/port/inventory.cjs. Source of truth: scripts/lib/data/score.yml, shots.yml, tropes.yml, beings.yml, tracks/, places/, world.config.yaml.

## Score

| section | from s | to s |
|---|---|---|
| seed | 0 | 12.35 |
| pulse | 12.35 | 24.35 |
| bloom | 24.35 | 48.35 |
| deep | 48.35 | 60.35 |
| flight | 60.35 | 84.35 |
| hex | 84.35 | 96.35 |
| reset | 96.35 | 108.35 |
| ascent | 108.35 | 132.35 |
| peak | 132.35 | 180.35 |
| return | 180.35 | 198 |

## Layers (score.yml layers, and the scripts that build each)

| layer | script files |
|---|---|
| eye | 12 |
| rays | 2 |
| field | 9 |
| stalks | 2 |
| orbs | 2 |
| serpents | 17 |
| sky | 6 |
| tunnel | 8 |
| chamber | 16 |
| hands | 2 |

## Script families (scripts/*.js)

| family | files |
|---|---|
| vision | 104 |
| serpents | 17 |
| chamber | 16 |
| eye | 12 |
| field | 9 |
| tunnel | 8 |
| sun | 6 |
| companion | 2 |
| look | 2 |
| arrival | 1 |
| camera | 1 |
| humanoid | 1 |
| lighting | 1 |
| player | 1 |
| stage | 1 |
| ui | 1 |

Total scripts/*.js: 183 files, 1156899 bytes.

## Other pieces

- Camera shots: 21 keys (shots.yml)
- Tracks: 3 (can-you-hear-it.yml, metamoist.yml, where-the-sun-dont-shine.yml)
- Tropes: 0 (tropes.yml)
- Beings: 36 (beings.yml)
- Place cells: 25 (places/main/cells)
- Input blocks in world.config.yaml: 6
- Inputs: cine (key p, gamepad y), jump (space / a), ownSong (buyable), axes moveX (a/d), moveZ (s/w)

## Red check

sections == 10: pass
every layer has at least one script: pass
