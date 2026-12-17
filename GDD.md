# GRAN THEFT BANANA — Game Design Bible

*An open-world crime satire about a monkey, a city, and the one department that cannot catch him.*

**Pitch:** You are Pockets, a hyper-intelligent, chronically overconfident monkey loose in Port Mango, a sun-bleached
coastal metropolis that runs on vanity, real estate and bad decisions. Steal everything, ransom the expensive stuff,
sell the rest to the animals who actually run this town, and build a hidden empire of treehouses, storm drains and
rooftop nests while Port Mango Animal Control (PMAC) deploys ever more ridiculous hardware to bring you in. No guns.
No cops. One monkey.

Absolute rules: the player is always a monkey · there are zero guns or firearms (Animal Control uses catch poles, nets,
pneumatic net launchers, dart drones and cages) · law enforcement is Animal Control.

---

## 1. Pockets

| | |
|---|---|
| Body | Chimp/macaque hybrid, 1.15 m standing, arms that reach the knees, prehensile feet and a long tail he uses as a fifth hand. Dark chocolate fur by default (golden, silver, midnight, ginger, albino, blue and pink coats unlock), tan face, huge amber eyes under a heavy brow, scruffy crown of hair. |
| Personality | Cocky, street-smart, impulsive, charming, permanently a little unhinged. He narrates his own crimes like a heist movie. He screeches when excited, chatters when lying, and poses for no reason. |
| Voice | Fully voiced in "monkey": pitched chatter and screeches with subtitles (the prototype synthesizes the chatter; the full game casts a comedian doing primate vocal work). |
| Signature abilities | Elite climbing on any vertical surface, wall-running, swinging from anything overhead, galloping on all fours, and **"just a normal monkey" mode**: drop to all fours, scratch, blink innocently, and watch Animal Control walk right past. |
| Customization | Fur colour, belly colour, clothing colour, snapback (backwards, obviously), bandana, shades, gold chain, vest. Later: tech gadgets (grapple cuff, smoke tail, decoy banana) that still read as monkey. |

Origin (told through the story): "Specimen 7" from a Port Mango influencer's exotic-pet unboxing video. Escaped during
a yacht party. Has been robbing the city ever since, mostly out of spite.

## 2. Port Mango

A 1 km × 1 km seamless coastal city (the prototype ships this whole map). Reactive world: pedestrians flee, gossip
and call Animal Control; shops lock up after robberies; traffic honks, swerves and bails; animals flock away from
sprinting monkeys.

| District | Vibe | What you do there |
|---|---|---|
| **Neon Mile** | Downtown towers, glass facades tinted candy colours, neon banana signs, Club Primal, pawn shops, arcades, vape lounges. | Shop robberies, rich pedestrians, rooftop traversal, the water-tower nest. |
| **Midtown + Banyan Park** | Brick walk-ups, bodegas, a huge park of banyans. | The starting treehouse, fruit stalls, the Storm Drain Den under the highway, the raccoon market. |
| **Sunburn Beach** | Boardwalk shops, palms, umbrellas, lifeguard towers, a long pier. | Tourists with handbags, the Pigeon Post at the pier end, coconuts to throw. |
| **The Docks** | Container yards, two gantry cranes, warehouses, delivery trucks. | Truck and warehouse heists, container parkour, seagull buyers, an airboat. |
| **Cul-de-Sac Estates** | Suburban houses with pools and fences; mansions on the hill. | Burglary, mansion raids (paintings, deeds, yacht keys), the Stray Union dog park, golf carts. |
| **The Mangroves** | Murky swamp, boardwalks, mangroves, gators. | The Swamp Lords' market (tools, documents, vehicles), airboats, a swamp-shack hideout. |
| **The Highway** | Elevated loop over Midtown and along the beach. | Billboard camp hideout, traffic carjacking, golden bananas on the deck. |

Day/night cycle (8 minutes). At night the towers light up, lamps pool warm light on the streets, neon buzzes, and
animal buyers in the Night Market skill tree pay more.

## 3. Movement (Rivals-style flow)

Everything is momentum-based and cancels into everything else.

- **Sprint** (hold): 9.5 m/s. Hold it for a second without hard turns and Pockets drops to **all fours**: 12.5 m/s gallop.
- **Jump / short hop**: release early for a short hop. 120 ms coyote time, 150 ms jump buffer.
- **Slide** (crouch while sprinting): keeps momentum, steers a little; **slide-hop** out of it keeps the speed and adds a little more.
- **Dash** (Q): ground or air, in the input direction, two charges (three with Triple Dash), recharges faster at FLOW tier 2+. **Dash-cancel** any melee swing.
- **Wall-run**: hit a wall at speed with the velocity mostly along it; gravity drops to a quarter for 1.2 s (1.7 s upgraded). Jump = **wall kick** away with speed retained.
- **Climb**: push into any building, container, tree, pillar or mast: Pockets grips it. WASD moves on the wall, Space wall-jumps, crouch lets go. **Grip** (stamina) drains while climbing and regenerates on the ground.
- **Ledge scramble**: when the top of a wall is within reach, the mantle is automatic.
- **Swing** (R): any lamp, traffic light, palm crown, crane boom, sign or billboard lamp within 9 m is a swing point. Pendulum physics, W shortens the rope, Space/R releases with a boost.
- **Swim**: Pockets hates it but can do it. Climb out at any wall.
- **Normal-monkey mode** (F): crouched, slow, harmless-looking. Animal Control loses interest twice as fast, pedestrians stop noticing you, pickpockets succeed more often.

**FLOW meter**: every stylish move adds flow with a combo multiplier that grows while moves chain within 2.2 s (dash,
wall-run, wall kick, swing, release, slide, slide-hop, ledge scramble, air time, flushing a flock of pigeons…).
Tiers: GROOVE (25) +5% speed · FLOW (50) +10% speed, faster dash recharge · ON FIRE (80) +15% speed and **every
dollar you earn is doubled**. Flow decays when you stop moving.

## 4. Combat (no guns)

- **Melee combo**: jab → hook → **tail whip** (360°, 2.8 m, 4 m with Tail Cyclone). Each swing lunges at the nearest target.
- **Dive kick**: click while falling. Shockwave on landing with Dive Bomb.
- **Throwing**: pick up cones, bins, boxes, trash bags, dumpsters, coconuts, frying pans — anything not nailed down — and throw it (Cannon Arm: +40% speed). Direct hits knock pedestrians and wranglers flat.
- **Slingshot** (aim with right mouse): pebbles (infinite, stun), marbles (knockdown), paintballs (blind Animal Control for 6 s), stink bombs (pedestrian panic, officers cough), firecrackers (vehicles swerve and stop, small blast). Ammo is crafted at hideouts for $40 a batch.
- **Environment**: run pedestrians down in stolen cars, drop on wranglers from rooftops, lead them under a dive-kicked bin.
- Pedestrians never die. They get flattened, lie there muttering, then flee and tell Animal Control.

## 5. Stealing

| Method | How | Notes |
|---|---|---|
| Pickpocket | Walk up behind a pedestrian, E. | 65% base success (+20% Light Fingers, +10% in monkey mode, −10% on rich marks). Failure = screaming + heat. District decides the loot: phones and laptops downtown, handbags at the beach, jewellery in the Estates. |
| Shops & stalls | Hold E at the door/counter. | Cash from the till + items. Trips the alarm (capture +1). Each shop cools down for 4 minutes. |
| Delivery trucks | Hold E at the back of a truck at the Docks. | Import crates, laptops, drone parts, cash bags. |
| Houses / mansions | Hold E at the front door. | Mansions on the hill: paintings, replica Ming vases, property deeds, yacht keys, celebrity wigs — all ransomable. |
| Warehouses | Hold E at the roll-up doors. | Big hauls, big heat. |
| ATMs & vending machines | Hold E. | Jimmied for cash bags / donuts. |
| Vehicles | Hold E to hotwire a parked car (2× faster with Lockpick), or jump into traffic and the driver bails. | Cars, taxis, SUVs, scooters, golf carts, delivery trucks, airboats, and Animal Control vans. |
| Loose loot | E. | Phones on benches, bags on the sand, briefcases downtown, and ten **golden bananas** hidden on crane tops, billboards, pier ends, mansion roofs and container stacks. |

Carry capacity: 6 items (10 with Deep Pockets). Everything else goes in a hideout stash.

## 6. Item ransom

Any stolen item worth **$400+** (handbags, jewel boxes, briefcases, trophies, laptops, paintings, deeds…) becomes
*ransomable*. Within seconds the owner calls Pockets' phone (Tab → RANSOM):

- **The offer** starts at 60% of value (90% with Silver Tongue) and grows every minute you hold the item, up to 2.2×.
- **Heat** grows too, faster for valuable items and for items you carry rather than stash. Past 60% the owner hires **RetrievCo**, a private recovery team that searches your hideouts and lassos you on sight. At capture level 3+, Animal Control **raids** hideouts holding hot items.
- **ACCEPT** — the owner names a drop point (fountain, pier end, container row, dog park, swamp dock, park gazebo). Bring the item, press E, get paid.
- **DEMAND MORE** — +30%, but 40% chance (15% with Silver Tongue) of +30 heat and an immediate RetrievCo call.
- **RETURN DAMAGED** — 40% of value right now via animal courier. "It's got bite marks."
- **DESTROY** — no cash, heat cleared, +3 reputation with every animal faction. Leverage is a language the city understands.

Moving a hot item between hideouts resets who is searching where. The item must be *on you* at the drop.

## 7. The animal black market

| Faction | Where | Wants | Boss |
|---|---|---|---|
| 🦝 **Trash Panda Syndicate** (raccoons) | Under the highway by the storm drain | Shiny tech ×1.5 | Bandit Dupree, who "don't ask questions" |
| 🐦 **The Pigeon Post** (pigeons, seagull branch at the docks) | Pier end / dock crane | Jewellery ×1.6, gulls also take food | Lady Coo / Captain Squawk |
| 🐕🐈 **The Stray Union** (dogs and cats) | Estates dog park | Food ×3, soft luxury goods ×1.3 | Big Mutt and Duchess |
| 🐊 **The Swamp Lords** (alligators, iguana lookouts) | Mangrove boardwalk | Tools ×1.6, documents ×1.4, vehicles (they eat golf carts) | Grandpa Gums |

Selling (E at a buyer) sells everything in their categories at once. Reputation (+2 per item, ×1.5 with Faction
Friend) raises prices 5% per tier — Stranger → Known → Associate → Family — and unlocks special requests and the
faction mission arcs. Golden bananas fetch double from everyone. Courier Pigeons let you sell small items from the phone.

## 8. Hideouts (base building)

| Hideout | Where | Price |
|---|---|---|
| **Banyan Treehouse** | Up the rope ladder in Banyan Park (tutorial reward) | free |
| **Storm Drain Den** | The outfall under the highway at the park's south edge | $600 |
| **Water Tower Nest** | On a six-storey Midtown roof: climb up | $1,500 |
| **Highway Billboard Camp** | Hammock behind the billboard panel | $2,500 |
| *Full game:* Pier Underside, Mangrove Shack, Crane Cab, Mansion Attic | | |

Every hideout: stash (6 slots, +6 per Storage level, +6 with Vault), ransom lock-up, ammo crafting, bed (save), fast
travel (map). Upgrades: **Storage** (I–III), **Camouflage** (I–III; Animal Control loses you faster nearby, raids
rarer), **Defenses** (I–II; raiders are slowed, Trap Master adds banana-peel traps), **Rent to animals** (I–III; $25 per
level per minute, ×2 with Landlord), **Vehicle hideaway**. The more hideouts you own, the more of a criminal empire you
are — and the more RetrievCo has to search.

## 9. Animal Control (the Capture Level)

Five paws. Heat rises with witnessed crimes; it decays when nobody can see you (faster in monkey mode or near a
camouflaged hideout).

| Level | Response |
|---|---|
| 🐾 | One wrangler van. Two wranglers with catch poles. |
| 🐾🐾 | Two vans, more wranglers. Nets at level 3. |
| 🐾🐾🐾 | Dart drones (tranquilizer darts: slow motion, capture meter fills), net launchers. Hideout raids possible. |
| 🐾🐾🐾🐾 | The **Containment Unit**: armoured wranglers with helmets and pneumatic net launchers. Vans ram. |
| 🐾🐾🐾🐾🐾 | Citywide lockdown. Everything, constantly. (Full game: the AC airship.) |

Wranglers run slower than a galloping monkey but their poles reach. **Lasso**: mash to break free (Pole Reversal makes
it twice as fast). **Net**: shred it or get dragged. **Dart**: the world slows, the capture meter rises. When the capture
meter fills you wake up at the pound (AC HQ, north Midtown) minus loose loot and a "processing fee". Wranglers cannot
climb: up on a roof you are safe from poles but not from drones, and the paws will not fade while they can see you.

Chief Dolores Fetch narrates her own breakdown over the course of the missions.

## 10. Vehicles

Sedan, taxi, SUV, scooter, golf cart, delivery truck, airboat (water only), Animal Control van. Arcade handling with a
handbrake drift. Pockets drives standing on the seat. Horn scatters pedestrians. Traffic drives the road graph, keeps
right, slows at junctions, honks at monkeys and bails when carjacked. Vans navigate the road graph to your nearest
junction, unload a crew, then ram.

## 11. Progression

XP from cash and missions; 1 skill point per level. Six trees (prototype: 4–5 nodes each):

- **Movement Tech**: Triple Dash, Long Wall-run, Air Control, Iron Grip, Quad Burst.
- **Slingshot & Throwing**: Steady Aim, Bigger Pouch, Heavy Pebbles, Cannon Arm.
- **Melee**: Tail Cyclone, Heavy Hands, Dive Bomb, Pole Reversal.
- **Stealing & Ransom**: Light Fingers, Deep Pockets, Lockpick, Silver Tongue, Fence Eye.
- **Animal Black Market**: Haggler, Courier Pigeons, Faction Friend, Night Market.
- **Base Building**: Camo Instinct, Vault, Trap Master, Landlord.

Reputation with the four animal factions and (full game) the human factions: the Flamingo Family (retiree crime
syndicate), the Yacht Bros (crypto influencers), RetrievCo.

## 12. Story and missions

Tone: satirical, over-the-top, ridiculous, with real heart — Pockets is the only honest crook in a city of grifters, and
the animals are the only family he has.

Prototype arc (12 missions, all playable):

1. **Pockets Full** — lift a wallet, climb something tall, build flow, claim the treehouse.
2. **Trash Panda Pact** — two tech items for Bandit Dupree.
3. **The Flamingo Handbag** — burgle the Estates, stash the loot, hold it 60 s, collect the ransom at a drop.
4. **Stray Union Dues** — food for Big Mutt and Duchess.
5. **Hot Potato** — crack a truck or warehouse, survive two minutes, sell to Grandpa Gums.
6. **Rooftop Real Estate** — own two, then three hideouts.
7. **Wrangler Wrangling** — capture level 2, floor six wranglers, vanish.
8. **Raid Night** — bait a raid on a hideout holding a hot item and repel it.
9. **The Pigeon Post** — jewellery from the hill for Lady Coo.
10. **Grand Theft Golf Cart** — steal a vehicle and drive it into the swamp for the gators to eat.
11. **Containment** — reach capture level 4, survive the Containment Unit 90 s, lose them.
12. **The Big Banana** — all ten golden bananas.

Full-game arcs: *The Flamingo Family* (ransom their matriarch's parrot's diamond collar — the parrot joins you),
*Yacht Bros* (steal an NFT that turns out to be a JPEG of a banana), *Chief Fetch's Last Stand* (the AC airship over
the beach), *The Pound* (break every animal out), ending with *Monkey Business*, a heist on the Port Mango Mint where
the take is stashed across every hideout you own and the final choice is what to sell, what to ransom, and what to keep.

## 13. Presentation

- Stylised high-fidelity look built entirely from AssetForge models: sculpted characters with vertex-painted fur, kit
  buildings with window facades that light up at night, palms and banyans with alpha-cut leaf cards, PBR textures.
- Two-cascade sun shadows, hemisphere ambient, night point lights from lamps, neon and sirens, procedural sky with sun,
  stars and clouds, distance fog, reflective water, day/night cycle.
- Fully procedural monkey animation: 29-bone rig with idle fidgets, blinking, look-at, expressions (cocky, fierce,
  stunned), jaw-flap talking, gallop, climb, swing, slide, dash, dive kick, tail whip, and a vehicle pose.
- Synthesized audio: footsteps, whooshes, twangs, screeches, sirens, engines, a synthwave loop whose intensity follows
  the capture level.
- Photo mode: free camera, five filters, PNG export with a watermark.
- HUD: cash, paws, FLOW, GRIP, CAPTURE, ammo, minimap with markers, mission tracker, subtitles, style hits.

## 14. What the prototype ships vs. the full vision

Shipped in `primate-suspect.html`: the whole map, every system above (movement, combat, stealing, ransom, black
market, four hideouts with upgrades and raids, five capture levels with vans / wranglers / nets / darts / drones /
Containment Unit, vehicles and traffic, 12 missions, six skill trees, customization, photo mode, save/load).

Full game adds: voice cast, more hideouts, human faction arcs, the AC airship, interiors, a mission editor, co-op
"two monkeys" mode, and the Mint heist.
