# Gran Theft Banana

A GTA-style open-world game where you play a monkey on the run in Port Mango: steal, drive, climb, swing, fight
Animal Control and pull off heists, across a city, wilds and islands.

**Play it in your browser:** https://btbeep-luftikuss.github.io/gran-theft-babana-/ (once GitHub Pages is on; the
site's front page opens the game too, whichever folder GitHub Pages publishes from: the repository root or `/docs`).

Everything here was made with AssetForge: the hero sculpt, the rigs, the vehicles, the prop kit, the city
layout, and the game that loads them. The design bible is in `GDD.md`, and `FEATURES.md` lists the features
borrowed from other games.

![Ocean Drive at golden hour](renders/game-ocean-drive.png)

## Play it

`docs/index.html` is the whole game in one file (WebGL2; Chrome, Edge, Firefox or Safari 15+). To rebuild it from
`game/src`, run `python3 game/build.py` and copy `game/dist/primate-suspect.html` over `docs/index.html`.
Open it, click PLAY, and the mouse locks to the game.

| | |
|---|---|
| Move / sprint / jump | WASD (runs on all fours) · Shift sprints, hold it half a second to break into a full gallop · Space |
| Slide / dash / swing | C or Ctrl while sprinting · Q · R near lamps, palms, cranes, signs |
| Climb | run or jump into any wall and hold toward it; WASD on the wall, Space wall-jumps |
| Steal | E behind pedestrians, at shop doors, trucks, houses, mansions, ATMs; E grabs loose loot |
| Fight | left click melee combo, click while falling = dive kick, right click aims the slingshot, 1-5 ammo, G throws |
| Vehicles | V enter/exit (hold E to hotwire parked cars), Space handbrake, H horn · flick the handbrake, then hold the throttle and countersteer to drift · jump onto a bus or car roof to ride it |
| Aircraft | V enter/exit (bail out up high = parachute) · helicopters, the Sky Scooter and the blimp: Space climb, C descend, W/S fly, A/D turn · planes: W/S throttle, A/D bank, Space pull up, C dive, Shift afterburner (jet) · balloon: Space burner, C vent |
| Submarines | W/S thrust, A/D turn, Space rise, C dive; they can't leave the water |
| Monkey mode | F (act like a normal monkey; Animal Control loses interest) |
| Movement extras | hold Space while falling = leaf glider (after your first viewpoint) · Ctrl in mid-air = ground pound · Q while aiming in mid-air = bullet time |
| Combat | officers flash red before a pole swing; dash (Q) at the last moment for slow motion, then click to counter · click a downed enemy to finish · hit from behind unseen = silent takedown |
| Cars | Shift = nitro · drift, near-miss and slipstream for cash and nitro · R = radio station · B = side job (taxi fares, scooter pizza runs, airboat island tours) or a time trial at a ⚑ start line |
| Out in the world | E at viewpoints ◆ (sync), ziplines ⇘, fishing spots on piers, the groomer ✂, businesses $ for sale, chests, boat rentals ⛵ · type cheat codes (see FEATURES.md) |
| Phone / map / photo | Tab, N or ` (or click the 📱 button by the minimap, or PHONE in the pause menu) (the Journal tab has challenges, progress, achievements) · M: drag to pan, wheel to zoom, click to set a GPS waypoint, fast travel from owned hideouts · P (Enter takes a photo; some subjects pay bounties) |
| Online | O opens the online menu (players, PvP slaps, Banana Tag, private session codes, Go to) · T chat · Y wave |
| Stuck? | U puts you back on the last open ground you stood on (also GET UNSTUCK in the pause menu); the game offers it if you push and go nowhere |
| Photo / Bananagram | P: photo mode · F flips to a selfie · B snaps and posts to Bananagram · E pose |
| Cabs | phone: Contacts → Banana Cabs, or the Cabs app; pick a place, the cab drives you there · Enter or SKIP gets you there now |
| Pause | Esc: Settings (graphics presets Low / Medium / High / Ultra and a dozen individual options, FPS counter), sound, save |

## Online play

When the game is opened as a claude.ai artifact, every player who has it open lands in one public lobby, and
nobody needs to set anything up. A private session code puts you in a separate room with only the people who
type the same code. Friends need the game shared with them first (Share button on the artifact page).

- Each player's monkey, its outfit, its moves (gallop, climb, swing, rolls, melee) and the car they drive are
  sent about ten times a second and smoothed 150 ms behind. Your car can bump into theirs.
- Press O or click ONLINE on the title screen. Chat (T) shows a speech bubble over the speaker. Y waves. Name tags show wanted stars and who is IT.
- PvP slaps and car knockdowns only happen when both players have PvP turned on.
- In Banana Tag, whoever is IT wears a spinning golden banana. Touch another player to pass it on; you can't
  tag straight back for 3 seconds.
- Go to warps you next to a player. It is blocked while you are wanted or when they are indoors.
- Traffic, pedestrians, Animal Control, money and missions stay local to each player.
- On GitHub Pages (or anywhere outside claude.ai), the game tries two ways to connect, in this order:
  1. **PeerJS**, peer to peer through the free PeerJS cloud server, with public TURN relays for strict networks. The
     first player hosts and the others connect to them.
  2. **Nostr relays through Trystero (the backup).** If PeerJS can't be reached, players find each other through
     public Nostr relays and then connect directly.

  Neither needs an account, and there is no server of ours in between. The online menu says which one you're on.
  Private session codes work on both. If neither can be reached (a school or office network that blocks them), the
  game says so and plays solo.

### Ways to run online play (what was looked at)

| Option | What it needs | Used for |
|---|---|---|
| claude.ai shared room | nothing: built into claude.ai artifacts | the claude.ai copy |
| PeerJS cloud + TURN | nothing; the PeerJS cloud server is free and community-run, with no uptime promise | GitHub, first choice |
| Trystero over Nostr | nothing; matchmaking runs over public Nostr relays (Trystero can also use MQTT, BitTorrent trackers, Supabase or Firebase) | GitHub, backup |
| Open Relay TURN (Metered) | a free API key; 20 GB a month | not set up: helps players behind very strict networks |
| Your own PeerServer or TURN server | a small always-on server | not set up: the most reliable choice if the free services go down; put its address in `game/src/p2p.js` |
| Firebase or Supabase | an account and project keys | not used |

## A big all-round update: sound, light, streets, missions

![Estates streets back on the hill, speed blur in a long fall, a rainy night street, and the what's-new card](renders/update-sound-light-missions.jpg)

- **A new soundscape.** Everything is still made in the browser with no sound files, but now in layers that follow
  where you are, the time of day, the weather and what you're doing:
  - **The city:** a traffic rumble and tyre hiss that rise with the cars around you, a murmur where people crowd,
    and distant horns. Cars that pass you have their own engines, panned left and right, with a doppler slide as
    they go by.
  - **Nature:** birdsong by day, crickets and frogs at night, gulls and surf on the shore, insects and howler
    monkeys in the jungle.
  - **Wind** gets up on high ground, out at sea and whenever you move fast: falling, gliding, flying or driving.
  - **Rain** you hear on the street and muffled once you're indoors. Rooms have an echo, and everything is muffled
    under water.
  - **Footsteps** sound like what you walk on: grass, sand, pavement, wood, metal or water.
  - **New music** that keeps time properly. It's calm and sparse while you explore by day, moodier at night, and
    drums and bass come in when Animal Control is after you, louder with each paw. It steps aside when the car
    radio is on.
  - A limiter on the whole mix, so big crashes don't distort.
  - Settings has new **Volume**, **Music** and **Ambience** sliders.
- **Light:**
  - **Eye adaptation:** the picture adjusts to bright and dark places the way your eyes do, gently, and only when a
    frame is much brighter or darker than that time of day should be.
  - **Wet streets:** when it rains, the ground darkens and turns glossy, with puddles, and dries slowly after.
  - **The monkey at night:** a soft light follows it after dark, so its fur doesn't disappear against a dark sky.
  - **Speed blur:** the edges of the screen blur when you go fast.
  - Eye adaptation and speed blur can each be turned off in Settings.
- **Streets on the hills fixed.** In Cul-de-Sac Estates, the Mangroves and on the slopes to the shore, each block of
  street used to be laid flat at one height. Where the ground rose, the street was buried and grass grew where the
  road should be. Those streets now follow the ground, and grass can't grow on any street. Eight Estates houses and
  the mansions' pools that stood on streets the hill had been hiding are gone.
- **Dust:** hard landings kick up dust, and so does galloping or sliding across sand and dirt.
- **Four new missions** (Journal or phone), open once you've finished Pockets Full:
  - **Off the Grid:** get spotted, break line of sight, slip into a building unseen and wait out the search.
  - **Island Hopper:** get a boat, sail to Keyport, and post a photo from the islands.
  - **Influencer Monkey:** post a wild animal, a selfie from up high, and a shot taken mid-chase.
  - **Rooftop Runner:** hold out on the rooftops for 20 seconds against the net launchers, then lose them.
- A **what's new** card the first time an updated game opens.

## A GTA-style wanted level, Bananagram World, island towns and boats

![Spotted (red cones on the minimap) and searching (flashing paws, the blue search area)](renders/wanted.jpg)

- **A wanted level that works like GTA's.**
  - Officers, vans and drones each have a cone of vision. Walls, buildings and hills block it. The cones show on
    the minimap and turn red when one of them is on you.
  - While anyone can see you, the paws stay solid and the HUD says SPOTTED.
  - Break the line of sight and the paws flash. Animal Control radio where you were last seen and guess where you
    went from how you were moving. The circle on the minimap is the area they're searching. It grows the longer
    you stay hidden.
  - Stay out of sight long enough and the whole level drops at once: 10 seconds at one paw, up to 42 at five. It
    goes faster outside the circle, inside a building they didn't see you enter, in monkey mode or at an owned
    hideout. Get seen again and the clock starts over. A new crime that someone calls in puts them back on you.
  - **Buildings:** go in where nobody sees you and they lose you. They search the streets and try the doors near
    where they think you went. If they pick yours, they come in. If they see you go in, they follow you inside.
  - **Roofs:** on a roof, a wall or the highway, officers back off for a clear shot and lob nets at you, two at a
    time. Get tangled in one up there and an officer climbs up after you.
  - **More like real officers:** they shout commands when they spot you and radio what they see. They walk the
    search area, check corners and look around. From three paws they also hold a perimeter. At night they carry
    torches. They radio for backup when one of them goes down, and they say so when they give up and leave. Vans
    and drones head for where they think you are, not where you are.

![Bananagram World on the phone, and a post from another player](renders/bananagram_world.jpg)

- **Bananagram World: one feed for every player.**
  - What you post on Bananagram also goes to everyone playing the game, wherever they are. Open Bananagram →
    Bananagram World to see their posts.
  - React with ❤️ 😂 😮 🔥 🐒, comment, add players as friends (they get their own Friends feed) or hide them.
    You get a notice when someone reacts to your post.
  - On GitHub Pages, posts travel over public Nostr relays (relay.damus.io, nos.lol, relay.primal.net,
    relay.nostr.band), so other players don't need to be online at the same time as you. There's no account or
    sign-in: each copy of the game makes its own random key. Players in your online room also get your posts live,
    which is how they reach other players in the claude.ai copy.
  - **Only pictures from the game.** A shared post carries no image at all. It carries the photo's recipe: where the
    camera was, what it looked at, the time of day, the filter and where your monkey stood. Each player's game
    then takes the photo again. Captions, reactions and comments are picked from the game's own lists, and
    nicknames are short plain names. So nothing anyone types or uploads ever reaches another player's screen.
  - You can turn sharing off in Bananagram to keep your posts to yourself.

  ![Left: a photo as it was taken. Right: the same photo taken again from its recipe in another player's game](renders/photo_recipe.jpg)

- **Every outer island has a small town now**, with at least two boats at its pier: Keyport (Lighthouse Key),
  Smugglers' Cove (Skull Key), Dig Camp Landing, Cay Beach Bar, Gull Rock Hut, Banana Village in the jungle, Mango
  Research Station, Turtle Rescue Station, Sandbar Shack, Little Sandbar and Far Point Landing. Five new boats to
  drive: a dinghy, a fishing boat, a sailboat, a jet ski and a yacht. There are more at the Grove and Heights
  harbors and at the resort.

  ![Island towns](renders/island_towns.jpg)

- **A better camera in vehicles.** It sits farther back and higher for bigger vehicles. In planes and jets it
  follows the climb and the dive. It no longer gets stuck inside tall vehicles like the bus and the jet.

  ![The vehicle camera: jet, climbing jet, bus and yacht](renders/vehicle_camera.jpg)

- **More people:** up to 56 pedestrians, neighbors chatting in their yards, and walkers and joggers on the
  neighborhood sidewalks.
- **Bridges:** every bridge was driven end to end in both directions and no invisible walls turned up. Highway
  cars now brake for traffic ahead and only loop back round where you can't see them.
- **The phone looks like a phone again:** a tall phone that reaches from the top of the screen to the bottom.

## Wildlife, a full-screen phone and smarter traffic

![An elephant herd in Big Banana Jungle, a silverback and wild boars, deer in the wilds, flamingos off Turtle Island](renders/wildlife.jpg)

- **19 kinds of animal live in the wild**, each where it belongs:
  - **Monkey Mountain Wilds:** deer, wild boar, rabbits, capybaras, mountain goats on the steep slopes, and eagles
    over the peaks.
  - **Big Banana Jungle:** gorillas (the silverback beats his chest, then charges), elephant herds with calves,
    parrots and toucans, a jaguar that stalks you, and snakes.
  - **Mount Mango:** goats and eagles.
  - **Shores and water:** crabs on every beach, tortoises on Turtle Island, flamingos wading in the warm shallows
    (they fly off if you rush them), and ducks on the lakes and the park pond.
  - **By time of day:** butterflies by day; fireflies, bats and croaking frogs at night.

  Shy animals run from you and from fast cars. Boars, goats, gorillas, the jaguar and crowded elephants knock you
  flying. Each new kind you see pays $60; seeing all of them pays a $2000 bonus. The phone's Wildlife app lists what
  you've seen and where to look for the rest. Photos with an animal in them do much better on Bananagram. Big Banana
  Jungle is now a real jungle, with banyans, palms and banana plants.
- **The phone got bigger**, with big apps and a ✕ to close it. Pockets' menus (Jobs, Fences, Ransom,
  Hideouts, Skills, Wardrobe, Journal, Stats, Help) now open inside the phone as apps instead of a separate window.
- **Smarter traffic:**
  - Cars follow their lane properly and keep a safe gap.
  - They slow down for corners.
  - They take turns at junctions without lights.
  - They overtake parked or broken-down cars when the other lane is clear.
  - If they get boxed in, they back up and try again.

  Cars stay solid. Parked cars now sit right at the kerb, out of the traffic lanes. The traffic setting goes up to
  twice the old number of cars.
- **The mouse cursor shows whenever a menu is open:** pause, phone, map, court, online, or a cab ride's Skip button.
  The court's buttons can be clicked again.

## Three times the map, two neighborhoods, cabs, Bananagram, jail and court

![Palm Heights, the archipelago map, a Banana Cabs ride and a Bananagram selfie](renders/islands_cabs_bananagram.jpg)

- **The map is about three times bigger.** Nine new islands sit out in the open sea, which now goes on for
  kilometers in every direction:
  - **Coconut Grove** is a flat island suburb with curving streets, 80-odd houses with yards, pools, palms and
    parked cars, a little shopping plaza and a harbor that rents boats.
  - **Palm Heights** is a hill suburb with streets winding up the slopes, mansions round the top and a lookout.
  - **Big Banana Jungle** (the biggest island, with an explorer's camp), **Mount Mango** (a volcano with a glowing
    lava crater), **Pearl Resort**, **Turtle Island**, **Sandbar Atoll** and the **Far Point** lighthouse.
  - Every new house has a front door, an inside and can be burgled.
  - The map (M) zooms out far enough to show the whole archipelago, with the new islands named.
- **The ocean.** The sea floor has rocks, seaweed, kelp forests and coral in different places, and fish, jellyfish,
  turtles, rays, sharks, dolphins and whales live in it. Spotting a new animal pays.
- **Traffic.** There are about twice as many cars and more buses. Traffic slows down for corners instead of
  sweeping into shop fronts, and cars now bump into each other instead of driving through.
- **Drifting.** Flick the handbrake at speed, then hold the throttle and countersteer to hold the slide. The rear
  tyres bite again before the car spins.
- **Riding on roofs.** Jump onto a bus or a car and you stay on: it carries you and turns with you, and when you
  jump off you keep its speed.
- **Banana Cabs.** Call one from the phone (Contacts or the Cabs app) and pick a destination: your map waypoint,
  banks, hideouts, parks, shops, the beach, or any place you've found out of town.
  - A cab drives over; walk up to it and you get in the back.
  - The driver takes the streets there (a cab with you in it runs red lights and squeezes past other cars).
  - **Skip** (or Enter) gets you there at once; V gets you out early.
  - Places past the city's streets (the wilds, the islands) get the highway and ferry for the last part.
- **Bananagram.** It's a phone app for posting photos.
  - Take a photo with P; F flips the camera round for a selfie, and B snaps and posts in one go. You can also
    post any photo from your Gallery.
  - Likes, comments and followers depend on what's in the picture: a selfie on top of a moving bus with Animal
    Control after you does far better than a sunset.
  - Followers bring sponsors who pay you, from 50 up to 100,000 followers.
  - Strangers post about your crimes, sometimes with a photo they took of you. Online players' posts show up in
    your feed.
- **Jail and court.** When Animal Control catches you, you can:
  - serve your time;
  - pay $150 bail;
  - try to dig your way out;
  - or go to court. You can hire a lawyer: a free public defender, Lawyer Lou ($300), or Silverback & Sons
    ($1200), who hints at the best answers. The judge asks four questions with answers to choose from.
  - A not-guilty verdict refunds the fine and gives your stuff back.

  Animal Control also ramps up more slowly now. Drones only spot you (no more tranquilizer darts), and nothing
  works on you underwater.
- **The phone opens more ways now.** As well as Tab, you can use N, the backquote key, the 📱 button next to the
  minimap, or PHONE in the pause menu.
- **Fixes.** The vape store is gone (those shops are now a café, tacos, books and so on). Leaving a building can no
  longer drop you into an empty, invisible city. Moving cars are now solid everywhere, not only near where they
  were first placed, so you can stand on them and they bump into each other.

## Animation, a less square city, a coral reef, drivers and touch controls

**Animation.**
- *People:* they walk with a proper gait cycle: about 1.8 steps a second instead of a slow lunge, the hip swinging further forward than back, the knee folding after toe-off, the foot landing heel first and pushing off, the pelvis rising and turning, the shoulders counter-rotating, and the arms swinging a beat behind. Runners lean in and pump their arms at 90 degrees. Everyone walks a bit differently (stride, bounce, hip sway, arm swing, posture). Standing people shift their weight from leg to leg and breathe.
- *The monkey:* it looks at things: Animal Control first, then cars coming at it, other players and people nearby (eyes lead, the head follows). It tilts with hills, leans when it speeds up or brakes, dips and springs back on landing, swings its tail out of turns and lifts it when falling, and pants when it's out of stamina.

**A city that isn't one big square.**
- Banyan Park lost the four streets that cut it into nine blocks. It's now one park with winding gravel paths, a pond with an uneven shore, reeds and lily pads, low hills and trees in clumps.
- Three streets became pedestrian promenades: Neon Walk, the Midtown Greenway and Palm Walk.
- Street trees no longer stand in perfect rows, the mangrove shore is ragged, and grass no longer grows through sidewalks.

**Coral reef.** Rainbow Reef rings Ruins Isle, and a smaller reef sits off Coconut Cay. They have brain coral, staghorn, table coral, lacy sea fans, tube sponges, swaying anemones and sea grass, starfish, schools of fish that scatter when you swim or drive a sub through them, and sea turtles. Discovering a reef pays $150. Quick GPS on the phone finds it, and Captain Coco brings a sub.

**People driving the traffic.** Cars now have their windows down, and someone is at the wheel, steering, looking around, and waving a fist when stuck. Carjack a car and the driver is dragged out, runs off, and remembers you. Hit a car hard and the driver may get out to have words, leaving the car where it stopped.

**Touch controls.** These turn on by themselves on phones and tablets (👆 bottom-right toggles them).
- Left thumb: a floating joystick (push to the rim to gallop or floor it).
- Right thumb: drag to look.
- Buttons change with what you're doing: on foot (jump, hit, dash, swing, slide, use, aim, throw, car), driving or flying (brake/up, down, boost, horn, exit), and photo mode (snap).
- A top row has pause, phone, map, online, chat, emotes, photo and unstuck.

## The phone, Online+, smarter people, rain and the highway junction

**Phone (Tab).** A handset slides up in the corner and the game keeps running: WASD still moves you, the arrow keys,
Enter and Backspace (or the mouse) work the phone. 25 apps over three home screens:

- **Contacts.** Gus drops your last car on the road nearby ($150), Banana Cabs drives you to your waypoint, Lawyer Lou
  makes Animal Control go away (for a fee), Doc Chimp heals you, Pizza Pal delivers, Gorilla Air lands a helicopter
  behind you, Captain Coco leaves a boat (or a sub) at the nearest water, Bandit Dupree tips you off about a bank,
  Bongo starts a fireworks party after dark, and 911 is a prank call that may or may not work. Online players are in
  your contacts too: ring them and you both get each other on the GPS.
- **Messages.** Contacts text you tips and job offers; contacts ring you now and then (Enter answers, Backspace
  declines); missed calls become texts. An unread badge sits in the corner.
- **Exports.** Gus has a list of three cars. Deliver them to Gus's Garage (🔧 on the map); dents lower the price,
  a full list pays a bonus.
- **BANQ** is a stock market whose prices react to what you do: rob a bank and MBNK drops, stunts lift Coconut Motors.
- **Mango Bank** (cash, shares, statement), **Radio** (with headphones on foot), **Weather** (order sunshine or a storm),
  **Trackify** (nearest stunt jump, graffiti spot, business, viewpoint, place), **Quick GPS** (nearest bank, shop,
  fence, hideout, airfield...), **Camera** and **Gallery** (your photos), **Peel Snake** (a phone game), **Dialer**
  (cheat numbers: 1-999 and the cheat word on a phone keypad, plus a few phone-only ones), **Settings** (wallpaper,
  phone colour, ringtone, do not disturb, big phone), and Jobs, Fences, Ransom, Hideouts, Skills, Wardrobe, Journal,
  Stats, Online, Controls and Help.

**Online+ (O, or ONLINE on the title and pause menus).** Emote wheel (X), quick chat, /me /roll /coin, typing dots,
mute, block, favourites, profile cards, name colours and titles, pings (Z), shared waypoints, off-screen arrows,
crews with crew chat, gifts, rescues, riding in a friend's car, summon, a taxi call, a crew heist bonus, explosions,
shots, horns, fireworks, graffiti and dropped cash that everyone sees, synced time and weather in private sessions,
spectating, a scoreboard (hold L), stats and achievements. Games with a lobby, invites (J/K), a podium and prizes:
races on 8 routes (streets, rally, coast, highway, air rings, regatta, on foot, to a waypoint), Banana Hunt, King of
the Hill, Hide & Seek, Monkey Ball, Demolition Derby, Sumo, Slap Duel, Bounty, Stunt Challenge, Follow the Leader,
Peel Fight, and a vote for the next game.

**Smarter people.** People see (a cone in front of them, blocked by walls) and hear. They remember the monkey after it
robs them, bumps them or does something they see, and keep remembering, even after they wander off and turn up again
later, until something knocks them out (then they get up with no idea who you are). When they spot you again the brave
ones come at you swinging a handbag (dash through it for a perfect dodge), the snitches phone it in, the scared ones run
and warn everyone near them. People who remember you guard their pockets and show as orange dots on the map. Everyone
runs away smarter (away from walls and traffic) and dives out of the way of cars earlier.

**Smarter Animal Control.** Officers work as a team: a chaser, a flanker and one who runs to where you're going. They
radio your last known position and search there when they lose you, dive-tackle you when you run, sidestep when you
aim the slingshot at them, and sometimes block a slap and shove you back (dash through, counter, or hit them from behind).

**Also:** arrow keys move you like WASD (and drive), a CONTROLS menu on the title and pause screens, new rain (fine
streaks over the picture, drops you move through, splashes, none indoors or under a bridge), and the highway junction:
the Skull Key highway used to stop 17 m short of the east-west highway with a wall across the join. It now has a deck and
an opening, so you can drive from one highway onto the other. Car collisions with low walls push back instead of lifting
the car over them.

## Banana Bay, the new coast, windows and 20 vehicles

![Banana Bay from the air](renders/banana-bay.jpg)

- **Banana Bay**, a new region south of the city. A dirt coast road leaves the end of the Mangroves' road, runs
  down the west shore and over a land bridge into it. It has:
  - a banana plantation with rows of banana plants, a farmhouse and a barn (both have interiors; the barn hides
    the plantation's strongbox)
  - Banana Ridge, with a fire lookout to sync
  - a tidal creek running into a lagoon, with a stilt village (enterable huts) and a pier where you can rent a boat
  - Monkey Beach and its tiki bar
  - a chest on the lagoon shore
  - jungle everywhere else, with gators, iguanas, seagulls and a farm dog
- **A natural coastline.** The city's island used to be a square. Now it has beaches, dunes, grassy knolls and
  rocky headlands, plus a deep sea past the shallows. The city also has more trees, flowers, ferns and reeds, and
  the grass varies in colour.
- **Windows on every tall building.** The towers have glass curtain walls, and the apartments and shops have
  framed windows with curtains. After dark, about half the rooms light up.
- **20 new vehicles:**
  - cars: Banana GT, Gorilla SS muscle car, Pip hatchback, Stretch Limo, Hot Rod
  - trucks and vans: Rancher pickup, Jungle Jeep, City Bus, Mister Swirly ice cream truck (H plays its tune),
    Fire Engine, Ambulance, Big Mama monster truck, Tractor, Cement Mixer
  - small and off-road: Go-Kart, Dune Buggy, Quad Bike, Viper 600 motorbike, Tuk-Tuk
  - on the water: Speedboat

  Some of them drive around in traffic. You'll find the rest at bus stops, by the docks and the beach, in
  Banana Bay and in the wilds.

![The new vehicles](renders/new-vehicles.jpg)
![Lit windows after dark](renders/night-windows.jpg)

## Grass that moves, fixed lookouts, and a way out of tight spots

![Thick grass parting around the monkey](renders/grass.jpg)

- **Thick grass** grows around you on every grassy patch (parks, meadows, hillsides, Banana Bay), coloured by the
  ground it grows from. It, and the grass clumps, ferns, flowers, reeds, bushes and banana plants, **bend out of the
  way** of the monkey, the trail it leaves, cars, people, animals and a low helicopter's downwash. The Grass setting
  in Esc → Settings controls how far and thick it is.
- **Fire lookouts fixed:** the ladder used to end under the cabin floor and the cabin's tall railing and glass walls
  had no way out. Now the ladder arrives at a gap in a waist-high railing on an open deck, so you can climb up, sync,
  and jump, glide or climb back down. The lighthouse gallery railing is lower too, and the gyrocopter no longer
  sits under the Banana Ridge lookout.
- **Get unstuck (U):** the game remembers the last few places you stood on open ground; if you push in a direction
  and go nowhere for a few seconds it offers U to put you back, in a car too.

## Airfield, aircraft, submarines, on-ramps and breakable buildings

![Port Mango Airfield](renders/airfield.jpg)

- **Port Mango Airfield**, a concrete platform out over the sea east of the Docks (you can drive straight onto it):
  a runway with lights and markings, three hangars, a control tower, two helipads and a windsock.
- **10 aircraft:** the Bananacopter (on a rooftop helipad downtown), the Animal Control Chopper (stealing it raises
  your capture level), the Sky Scooter hoverbike, the Coconut Cub, the Barnstormer biplane, the Lagoon Hopper
  seaplane (takes off from the water), the Silverback Jet (Shift = afterburner), the Gyrocopter (Banana Ridge), a hot
  air balloon (Sunburn Beach) and the Banana Blimp. Planes stall when slow, land softly or crash; helicopters spool
  up; anything left in the air falls. Bail out up high and the monkey opens a parachute.
- **5 submarines:** the Banana Sub and the Sea Scooter at the Docks, the Coral Explorer at Coconut Cay, the
  Barracuda off Lighthouse Key and the Deep Grouper by Ruins Isle. Under water the world turns blue-green and murky.
- **On-ramps to the highway:** three ramps climb from the streets onto the elevated highway (the beach east of
  Ocean Drive, under the Skull Key bridge, and the west end of the estates).
- **Breakable buildings:** houses, apartments, shops, warehouses and cabins take damage from crashes, explosions
  and fists; they crack, shake and collapse into rubble with dust and debris, raise your capture level, and are
  rebuilt a few minutes later. Banks, hideouts and mission buildings can't be knocked down.
- **Animal Control arrests you in a car:** stop or crawl along near officers and they run to the driver's door and
  drag you out (catch pole on), unless you drive off first.
- **Settings and optimisation:** Esc → Settings picks a graphics preset automatically for your computer (Low on
  weak or software graphics) and lets you change render scale, dynamic resolution, frame cap, anti-aliasing,
  shadows, ambient occlusion, sun shafts, bloom, view distance, foliage, grass, traffic, crowds and fur quality.
- **A better map:** hill shading and contour lines, smooth coastlines, the highway, ramps and airfield drawn in,
  aircraft and submarine markers, a key where you click a marker type to hide or show it, hover labels with
  distances, a scale bar, a compass, and zoom / centre buttons.

![A submarine at the bottom of the sea](renders/submarine.jpg)

## The source files (all `forge.py` sources)

The asset sources need AssetForge (`forge.py`, `forge3d.py` and friends), which is not part of this repository.
The game itself (`game/` and `docs/`) needs nothing else.

| File | What |
|---|---|
| `pockets.model.py` | Pockets, the flagship sculpt (`forge.py hero` bakes it) **and** the game rig: `rig(p)` returns one sculpt per bone with pivots at the joints; `outfit_bones()` adds the cap, bandana, shades, chain and vest. A white-faced capuchin: black cap and coat, cream mantle over the face, throat and shoulders, bare pink face with a flat nose and lidded brown eyes, opposable thumbs and big toes, long tail. `FUR_LEN` gives each paint its coat length for the game's shell fur. The old cartoon Pockets is gone. |
| `human.model.py` | The human rig: pedestrians and Animal Control wranglers (cap + vest), Containment Unit (helmet + armour), tourists (hat), shades. Shirt / pants / skin are tinted per NPC in the game. |
| `city.model.py` | Port Mango's architecture: Art Deco hotels (pastel stucco, eyebrow ledges over window bands, rounded corner towers, a stepped fin with the hotel's name in neon), glass towers with setbacks / crowns / antennas, apartment blocks with balconies and water tanks, shop rows, the mainland skyline across the bay, a container ship, grass clumps and street palms. Window glass is dark by day; lit windows live only in the emissive map. |
| `animals.model.py` | Raccoon, pigeon, seagull, dog, cat, alligator, iguana — tiny body/head/tail rigs. |
| `vehicles.model.py` | The Animal Control van (hard-surface sculpt), sedan / taxi / SUV bodies from the City kit with wheels split out, scooter, golf cart, delivery truck, airboat, dart drone. `WHEELS[kind]` is what the game uses. |
| `props.model.py` | Hideouts (treehouse, storm drain, water tower, billboard), loot (handbag, phone, jewel box, watch, briefcase, trophy, laptop, golden banana…), tools (slingshot, catch pole, net launcher, net, dart), city dressing (containers, crane, warehouse, pier, lifeguard tower, umbrellas, stalls, houses, mansions, pools, fences, dumpsters, ATMs, vending machines, neon banana sign, highway deck and pillars, bus stop, boardwalk, mangrove, banyan). `text_tex()` makes square sign textures with a text band. |
| `district.model.py` | A slice of the city composed from the real layout and kit, with cameras — `forge.py view … --camera street --light sunset`. |
| `rigkit.py` | `Rig` / `Bone`: a rig is a list of bones with pivots and sculpt builders; `whole()` blends them for `look` / `hero`, `export()` meshes them one by one for the game. |
| `ps_kit.py` | The registry the game export reads: every model id, its builder, collision boxes, swing anchors, pick-up values. Building archetypes (`bld_deco_*`, `bld_tower_*`, `bld_apt_*`, `bld_shops_*`) come from `city.model.py`; the generators return their own colliders and anchors. |
| `ps_world.py` | Port Mango's layout: streets, blocks (fronts face the street), Ocean Drive's hotel row, palm-lined boulevards, districts, hideouts, markets, loot, the highway and its causeways, the terrain height function (the island sinks into the sea past ~540 m). Deterministic (seed 7). |
| `export_game.py` | Bakes everything to `game/assets.js` (gallery mesh transport: float16 positions / normals / colours, data-URI textures, per-material groups, rigs with bone offsets). `python3 examples/primate-suspect/export_game.py` (about a minute). `splice_world.py` regenerates only the layout. |
| `game/src/*.js` | The game: `engine.js` (WebGL2 renderer: HDR into 4x MSAA, GGX sun + sky reflections, two stabilised shadow cascades, procedural sky with clouds / sun / moon / stars, screen-space refraction water with foam, SSAO, bloom, sun shafts, ACES + grading, instancing, GPU skinning, dynamic resolution), `rig.js` (bone hierarchy, skinned or per-bone), `world.js` (splat-textured terrain, curbed sidewalks, crosswalks, roads, the sea, frustum culling, colliders, anchors), `player.js` (movement tech + procedural animation), `npc.js` (pedestrians, Animal Control, goons, animals, combat), `vehicles.js`, `systems.js` (economy, stealing, ransom, markets, hideouts, capture level, missions, save), `ui.js`, `audio.js`, `main.js`. `python3 game/build.py` inlines them into `game/dist/primate-suspect.html`. |
| `game/shot.py` | Headless Chrome test harness (Playwright + SwiftShader) used to screenshot and script the game. |

Review the assets the usual way:

```
python3 forge.py look examples/primate-suspect/pockets.model.py --all-variants
python3 forge.py hero examples/primate-suspect/pockets.model.py          # flagship sheet, LODs, turntable
python3 forge.py look examples/primate-suspect/vehicles.model.py --variant truck
python3 forge.py gallery examples/primate-suspect/ --light sunset --bg '#1b2a44'
python3 forge.py view examples/primate-suspect/district.model.py --camera drone --light night --size 1280x720
```

## How a character gets from a sculpt into the game

1. `rig(p, tintable=True)` builds every bone as a sculpt in world rest space. Regions the game recolours per instance
   (fur, belly, shirt, pants, skin) are painted near-white and carry a mask value in the paint's `metal` channel
   (~0.35 tint A, ~0.55 tint B, ~0.9 tint C).
2. `export_game.pack_skinned_rig()` blends the bones into one body, adds fur detail, and hero-bakes it
   (`forge_sculpt.hero`): a QEM-simplified mesh with one atlas (albedo, a normal map with every sculpted strand, ORM with
   the masks in blue). Each vertex is weighted to its four nearest bones by distance to the bones' own sculpts (eyes are
   exclusive, so they can look around). Outfit bones stay rigid meshes the game toggles. With `fur_len`, each vertex
   also gets a coat length from its paint (it tapers to nothing toward bare skin) and the group gets a strand density,
   and the renderer draws the coat as up to 18 shells of strands over the body (fewer with distance, none past 50 m).
3. The game's `RigInstance` multiplies the hierarchy every frame from per-bone Euler targets set by the animation code
   (`player.js animate()`); `draw()` turns them into skinning matrices (`world_i * T(-pivot_i)`) for the GPU.

The same path works for any new character: add a `.model.py` with `rig()` and register it in `ps_kit.GAME_RIGS`
(`pack_rig()` is still there for simple per-bone rigs such as the animals).

## Beyond the city

The map is about twice the size it was. The highway's causeways used to run out over open sea; now each one lands
somewhere:

- **West: the Monkey Mountain Wilds.** About a square kilometre of hills, with:
  - Mt. Primate and Howler Peak
  - Lake Bonobo and two rivers
  - forests and dirt roads
  - Camp Kumbaya, a ranger station with a fire lookout, the hermit's hut, the old banana mine, a crashed bush
    plane, the summit radio mast, and Strait Beach with a boat rental
- **East: Lighthouse Key**, with the lighthouse and the keeper's cottage.
- **South: Skull Key**, with Skull Rock (a cave) and the wreck of the Salty Banana.

Three more islands can only be reached by boat or by swimming:

- Ruins Isle, with the Temple of the Golden Ape
- Coconut Cay
- Gull Rock

Everything out there is generated by the game at load time:

- `game/src/wild.js` builds the terrain, roads, lake and rivers.
- `game/src/outdoors.js` builds the procedural trees, rocks and buildings, decides where they go, and adds their
  interiors.
- Distant forests are drawn as one merged mesh per 100 m cell.

Every building in the game has an interior. Banks have a vault heist with guards, cameras and tellers.
`FEATURES.md` lists the 50 features borrowed from other games and how each one connects to cash, heat, the map, the
phone and the save file.

## How the city is built

`city.model.py` generators return `(model, colliders, anchors)`. `ps_kit` registers a few dozen archetypes from them;
`ps_world.fill_block()` picks archetypes by district (towers in Neon Mile, apartments / shops / Deco in Midtown, a
continuous row of Deco hotels on Ocean Drive) and gives every instance a pastel wall tint, a trim tint and a neon colour
(`"#trim:#neon"`, packed into the instance data). The renderer lights windows only after dusk and multiplies neon up
at night.
