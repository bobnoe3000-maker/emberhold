// anselm.ink — Prior Anselm of Frosthold (world doc v1.85 §3.4), at the Monastery Chapel's door. The monks are pilgrims
// who never went home: every one came up to see the crater and meant to go back down after. Old, spare, hospitable and a
// little grim; he has buried more pilgrims than he has fed. He speaks for the house, "we", and never says "I" (his one
// device, all through: copy-review §8). Medium sentences, unhurried; he asks you things. No ledgers, no counting, no
// quoting an Office (Agnes's). Act VI (docs/heights-plan.md §3, §4): he gives The Frozen Hospice (the Cult's camp round the
// dray in the Hospice's yard, camps.js hospice_yard), which Sister Hild takes in out at the Hospice (hild.ink); he speaks
// to Act V's end as the Heights open (the carts up the Sol, the Cult gone up the Stair), and after the Stair to the
// deacon left on it and the young man taken on up. Entry: anselm_hub. Bound in by src/story/adapter.js from the sim
// (core.js boss_<id>; quests.js q_ = −1 locked · 0 available · 1 active · 2 ready · 3 done). The Pilgrims' Stair is Hild's,
// so he reads it by boss_rearguard. A company kept the Heights from before Act V's end (regions.js `kept`) finds The
// Frozen Hospice locked (−1): the Cult hasn't come up yet, as he tells it. Flags: met_anselm.
// (H3, docs/heights-plan.md §4b; world doc v1.86) Home by Supper (ch6_the_soulcracks), his after the Stair: the Cult's
// lantern-bearers filling pale-iron lanterns from the light in the Soulcracks' rock, the glassed pilgrims walking home,
// and Prior Gervase, prior of this house in the first winter after the Fall, who went down to bring them up and sat down
// in front of them instead. Given and taken in here (q_ch6_the_soulcracks); his heirloom Gervase's Key.
// (H4, H5, docs/heights-plan.md §4c; world doc v1.87) His turn-in of Home by Supper sends the company to Brother Cobb
// (cobb.ink: the Praetory and the Glass Keep). He reads boss_guard_lamp and boss_glass_legate for a greet line each (the
// Praetory's chapters are Cobb's, so their q_ aren't bound for him), and frag_heights_count: once the Heights' Chronicle
// is whole, anselm_charnel tells the way into the Hospice Charnel (lore.js SET_REVEALS, sites.js hospice_charnel).
// (T4, docs/ember-throne-plan.md §5; world doc v1.88) The Last Verse (ch6_the_last_verse), the last chapter: his to give
// once Into Her Hand is in (Cobb sends the company to him with Aurelle's letter), and his to take in after the finale:
// into the Ember Throne, down to the Ember Pit, the vessel broken (battle.js the_vessel). He reads flag_finale (the sim's,
// bound read-only for every NPC, never set by Ink): after it, the house's word, and the Undervaults below the pit.

VAR hero_name = ""
VAR hero_class = ""
VAR hero_origin = ""
VAR hero_level = 1
VAR party_size = 1
VAR fallen_name = ""
VAR day_part = 0
VAR flag_met_anselm = 0
VAR boss_tithe_reeve = 0
VAR boss_rearguard = 0
VAR boss_guard_lamp = 0
VAR boss_glass_legate = 0
VAR frag_heights_count = 0
VAR q_ch6_the_frozen_hospice = -1
VAR q_ch6_the_soulcracks = -1
VAR q_ch6_the_last_verse = -1
VAR flag_finale = 0

== anselm_hub ==
{ flag_met_anselm == 0: -> anselm_first_meet }
{ fallen_name != "": -> anselm_greet_fallen }
-> anselm_greet

// (the first line says nothing to the sim: a line with effects is where the story waits and comes back with the sim's
// variables, and coming back to this knot's first line would send the talk through the hub again, now met)
== anselm_first_meet ==
An old man in undyed dark wool stands in the chapel door with a grey fleece over his shoulders and a pilgrim's staff, a little bell hung in its crook. He looks at your boots before he looks at you.
"Anselm. Prior of this house, such as the house is in winter. We're the monks of Frosthold. Every one of us came up to see the crater, and meant to go home after." # flag: set met_anselm
{
- hero_origin == "grey_sisters_ward":
    "A Sisters' ward. Reedholm sends us a novice now and then, to see the crater. We send them back with chilblains and a kinder opinion of the Fens."
- hero_origin == "redhand_deserter":
    "Redhand, once, by the way you stand. Some of your old company went by on the road this week. We offered them soup. They asked what it cost."
- hero_origin == "deepdelver_fostered":
    "Clan-raised. The house says the clans cut the first steps of the Stair. The clans say they sent a bill for them. Both are probably true."
- hero_origin == "thornwick_born":
    "Thornwick. We had a brother from Thornwick once. He said the cold up here was nothing to a Thornwick spring, and was home inside the week."
- else:
    "You'll have come up the Sol. The road has had more on it this winter than in twenty, and none of it has stopped for soup."
}
{
- q_ch6_the_frozen_hospice == -1:
    "The Stair is quiet. Nobody climbs it now but weather. The house doesn't mind."
- else:
    "The Cult came up the frozen river at the first snow, with a crate on a dray, and camped in our Hospice's yard at the foot of the Stair. Carts came up after them, from the south, under sacking. Then most of them went up the Stair, and the yard is still theirs."
}
-> anselm_topics

== anselm_greet ==
{&Prior Anselm is knocking the snow off the chapel step with his staff. The bell in its crook rings each time, and he lets it.|"You again. Come in out of it. The chapel is no warmer, but the wind is somewhere else."|Anselm is standing at the chapel door, looking east, toward the Stair.}
// (one line at most, the story as it stands now: the first that holds)
{
- flag_finale == 1 && q_ch6_the_last_verse == 3: "The house sleeps better. Not much better. The bell still rings every hour, and nobody has told the Redhand they can stop."
- q_ch6_the_last_verse == 2 || flag_finale == 1: "You've come down off the Throne. Sit. Tell the house all of it, slowly. We have the time now."
- q_ch6_the_last_verse == 1: "Up the Stair track to the Lip, and over the glass to the Throne. The house is ringing for you. Once going up."
- q_ch6_the_last_verse == 0: "The house has read the letter. Come in out of the wind, and we'll tell you what we'd ask of you."
- boss_glass_legate == 1: "Brother Cobb says you've brought something down from the Glass Keep for the house. Sit down first. We think we'll want to stand up after."
- boss_guard_lamp == 1: "Brother Cobb has stopped splitting that log. The house is glad. It was a very small log by the end."
- q_ch6_the_soulcracks == 3: "The house has left Prior Gervase's door open. We walk past it more slowly than we used to."
- q_ch6_the_soulcracks == 2: "You've come up out of the cracks. Sit down, and tell the house all of it."
- q_ch6_the_soulcracks == 1: "Out along the Stair track and east, to the Soulcracks' edge. Then down."
- q_ch6_the_soulcracks == 0: "The house hears the Soulcracks at night now. Come in, and we'll tell you what we hear."
- boss_rearguard == 1: "The bell on the ledge has rung every hour since you came down. Someone up there has a sense of humour, or very cold hands."
- q_ch6_the_frozen_hospice == -1: "Nothing has come up the Sol this season but weather. The house is glad of it."
- q_ch6_the_frozen_hospice == 0: "The Hospice is at the foot of the Stair, where the road comes up the river. The house would like its yard back."
- q_ch6_the_frozen_hospice == 1: "Down the pass road and over the bridge, to the Hospice. Its yard."
- q_ch6_the_frozen_hospice == 2: "The yard's clear? Then go and tell Sister Hild yourself, out at the Hospice. She'll look at your feet while you do."
- q_ch6_the_frozen_hospice == 3: "Sister Hild says you're going up the Stair. The house will ring for you. Once going up, and once coming down."
}
-> anselm_topics

== anselm_greet_fallen ==
"{fallen_name} isn't with you." He steps aside from the door. "Bring them in here, then. This is the chapel. The house has sat up with worse, and we're good at it. We've had the practice."
-> anselm_topics

== anselm_topics ==
+ { q_ch6_the_last_verse == 2 } [The flame is out. #mark: quest ready] -> anselm_verse_turnin
+ { q_ch6_the_last_verse == 0 } [What's at the Throne? #mark: quest] -> anselm_verse_offer
+ { q_ch6_the_last_verse == 1 } [About the Throne… #mark: quest active] -> anselm_verse_active
+ { flag_finale == 1 && q_ch6_the_last_verse == 3 } [What will the house do now?] -> anselm_after_finale
+ { flag_finale == 1 } [What's below the pit?] -> anselm_below
+ { q_ch6_the_frozen_hospice == 0 } [What's at the Hospice? #mark: quest] -> anselm_hospice_offer
+ { q_ch6_the_frozen_hospice == 1 } [About the Hospice… #mark: quest active] -> anselm_hospice_active
+ { q_ch6_the_soulcracks == 2 } [Your pilgrims are still. #mark: quest ready] -> anselm_cracks_turnin
+ { q_ch6_the_soulcracks == 0 } [What's in the Soulcracks? #mark: quest] -> anselm_cracks_offer
+ { q_ch6_the_soulcracks == 1 } [About the Soulcracks… #mark: quest active] -> anselm_cracks_active
+ { boss_rearguard == 1 } [The Stair is held.] -> anselm_after
+ { q_ch6_the_soulcracks >= 1 } [Who was Prior Gervase?] -> anselm_gervase
+ { frag_heights_count >= 8 } [What does the house keep below the Long Dormitory?] -> anselm_charnel
+ [Who are the monks of Frosthold?] -> anselm_house
+ [What's up the Stair?] -> anselm_stair
+ [What's the bell for?] -> anselm_bell
+ [I'll be going.] -> anselm_bye

// ── Act VI, chapter 1: The Frozen Hospice (content/quests/ch6_the_frozen_hospice.json): his to give, Sister Hild's to take
// in, out at the Hospice (hild.ink hild_hospice_turnin). The camp round the dray in its yard (camps.js hospice_yard) ──
== anselm_hospice_offer ==
"The Frozen Hospice. The house built it at the foot of the Stair, where the road comes up the river, so a pilgrim has a bed before the climb and another after it. Most want the second one more."
"The Cult has had its yard since the first snow. A man in a plain coat, very civil, with a crate on a dray. Then the carts. Then last week they went up the Stair, all but a camp to keep the dray, and they left our infirmarian inside with her patients and told her to stay there."
"Sister Hild keeps the infirmary. She sends word down with the goatherd. The word is that the yard is full of men in charcoal and would we please empty it. She put it more briskly than that."
{ boss_tithe_reeve == 1: "The carts came up from your way, didn't they? The goatherd says the drivers called it charcoal. The house has never seen charcoal lie so still." }
"Break that camp, and go in to Sister Hild. She saw who went up, and what they took. The house would go itself, but the house is mostly old men with sticks."
+ [We'll empty the yard. #mark: quest]
    "Back out of the gate and down the pass road, over the bridge on the river, to the walled court at the Stair's foot. The camp's round the dray. Mind the ice on the bridge. We've lost more pilgrims to that bridge than to the Stair." # quest: accept ch6_the_frozen_hospice
    -> anselm_topics
+ [Not yet.]
    "Then the house will pray for the yard tonight. It hasn't helped so far, but it passes the evening."
    -> anselm_topics

== anselm_hospice_active ==
"Down the pass road, over the bridge, to the Hospice at the Stair's foot. Break the camp in its yard. Then Sister Hild."
-> anselm_topics

// ── after The Pilgrims' Stair (Hild's): the deacon on the Last Ledge, and the young man taken on up ──
== anselm_after ==
"Sister Hild sent the goatherd down with all of it. The deacon on the Last Ledge, the snow going out from under him, and the Redhand on the Bell Ledge holding the Stair behind you for nothing. The goatherd had to say that part twice. The first time, the house didn't believe him."
"The house will say something over the deacon, since his own people went on up without him."
"And the young man in the good coat went on past the Lip with them, to the Throne in the glass. The house keeps a cell aired for every pilgrim who went up the Stair and didn't come down. It's a long corridor. We'll air one more."
{ q_ch6_the_soulcracks == 0: -> anselm_cracks_offer }
-> anselm_topics

// ── Act VI, chapter 3: Home by Supper (content/quests/ch6_the_soulcracks.json): his to give and take in. The dead at the
// Soulcracks' edge (camps.js heights_cracks), down the Split into the Deep Crack, and Prior Gervase in the Choir
// (battle.js glass_prior, the choir) ──
== anselm_cracks_offer ==
"There's another thing, and it's older. The Soulcracks, east of the Stair, where the ground split on the night of the Fall. The light went down into the splits that night, and some of it is still in the rock. Glass grows out of it, slowly, over anything that keeps still."
"There were pilgrims under the Lip that night, come up to see the flame. They went down with the ground, and the glass had them where they sat. The house calls them ours. We keep their cells aired with the rest."
"This winter the Cult went down there with lanterns, and dug the light out of the seams to fill them. Since then the glassed have been getting up. The dead come up out of the splits after dark and stand at the edge, looking this way. Coming home, we think. The house would let them in, but not like that."
"The first winter after the Fall, the prior of this house went down on a rope to bring them up. Prior Gervase. He found them in rows, and couldn't move them, so he sat down in front of them as if in choir, to keep them company till the light went out. It never did. If they're walking, he'll be walking with them."
"Will you go down and lay them still? The house has prayed over the edge every night this week. They don't stop to listen."
+ [We'll lay them still. #mark: quest]
    "Out along the Stair track from the Hospice, and the turning east to the edge. Then down the cut, through the Split, and on down into the Deep Crack. He'll be at the bottom, we think. He always did sit at the front." # quest: accept ch6_the_soulcracks
    "And if you find one of ours still sitting, the house would ask you to let them sit."
    -> anselm_topics
+ [Not yet.]
    "Then the house will sit up and listen to them another night. We've the practice."
    -> anselm_topics

== anselm_cracks_active ==
"East off the Stair track to the Soulcracks' edge, and the dead standing there. Then down the cut into the Split, and down again into the Deep Crack, to Prior Gervase."
-> anselm_topics

== anselm_cracks_turnin ==
You tell Anselm about the Soulcracks: the Lantern Camp under the rim with its racks of lanterns left half filled, the seams hacked out of the rock, the garden of glass, and at the bottom of the Deep Crack the pilgrims in their rows and an old prior in front of them, glass to the breast, waking them two at a time to stand. # quest: turnin ch6_the_soulcracks
"And now?"
You tell him they're all sitting still again, the prior with them. You show him what was hung at the prior's belt, in the glass: an iron key on a cord.
"His cell. The first door in the long corridor." He turns it over, and gives it back. "The house never locks a cell. He'll have taken it down out of habit. Keep it. The door has stood open since he went, and we'll leave it so."
"Half filled. Then the rest were full, and they're gone." He's quiet a while. "The week the bell rang all afternoon, the house saw lights going up the Stair after dark, a long line of them, and took it for the Cult lighting its own way. It was carrying the light up. Whatever they mean to set burning at the Throne, they've been feeding it."
"The house will go down when the snow lets us, and say something over each of them. It will take a while. We've the time."
"And Brother Cobb has been asking after you. He keeps the old barracks door, and the Praetory's keys behind it. He's split the same log all week, waiting to ask you something. Go and let him."
-> anselm_topics

== anselm_gervase ==
"Prior of this house the first winter after the Fall. The house tells it that he was a heavy man, who went down the cracks on a rope with a sack of bread, and the rope came up without him."
"We've kept his cell aired ever since. His bread too, for a while. Then a novice ate it."
-> anselm_topics

// ── the Hospice Charnel, once the Heights' Chronicle is whole (lore.js frag_heights_count; sites.js hospice_charnel, world
// doc v1.87 §3.4). He doesn't say who the quiet sister was: the house never wrote it down, and the vault's keepsake is hers ──
== anselm_charnel ==
"Below the Long Dormitory, at the Hospice. The house keeps everyone it has buried there. Pilgrims, mostly, and the house's own, and whoever we found on the Stair that first winter, whatever they'd been. Nobody is sent away from this house. That goes for after, as well."
"There's a shelf at the far end for the ones who came down off the Lip the night the flame went out. Most of them died that winter, in the infirmary. One didn't. She couldn't speak, and wrote on a slate that she had no name to give, so the house didn't ask her for one. She swept the Stair every morning after, as long as she lived."
"The Cult went down there while they held the yard, looking for anything with writing on it. The ones the house laid down that first winter got up for them, and some of the Cult are down there still. Will you go and put them back? Mind the shelves."
"The door is off the Hospice's court, under the dormitory. It isn't locked. It sticks. Put your shoulder to it. The house always has."
-> anselm_topics

// ── Act VI, the last chapter: The Last Verse (content/quests/ch6_the_last_verse.json): his to give and take in. Into the
// Ember Throne by the road of plates across the crater's glass; down to the Ember Pit; the vessel (battle.js the_vessel):
// the faithful walking in rank by rank, the Kindler last, Lucan's verse, and the company breaking it dark. The ending's
// cards (content/ending.json) play as it breaks; this turn-in comes after, back at the chapel door ──
== anselm_verse_offer ==
"The house has read it. Sitting down, as we said, and then standing up, and then sitting down again."
"Three hundred years we've told pilgrims the flame failed. It didn't fail. She stopped it, and it cost her what it costs. And the young man with the good coat and the bad feet has the same song in him, all of it, up there with the man in the plain coat."
"The Ember Throne is in the crater past the Lip, half sunk in the glass. The empire burned the tithed there. The house has never been inside it. We go up as far as the Last Ledge, and come down without looking."
"He has his crate up there now, and his lanterns full, and his own people. Whatever he lights, he'll want a Voice to rule it, and he took one up the Stair between two of his big men. Will you go up and stand between them?"
"The goatherd says the Throne's gate stood open this morning, for the first time this winter. The man in the plain coat wants it seen, whatever it is."
"We won't ask what you mean to do when you get there. The house thinks you may not know yet. That's all right. Neither did she, until she did."
+ [We'll go up to the Throne. #mark: quest]
    "Up the Stair track to the Lip, and over. There's a road of iron plates across the glass from the Lip's foot to the Throne's gate. The house has seen it from the Last Ledge, glinting. Go round the half hour, not on it. You know why." # quest: accept ch6_the_last_verse
    "The house will ring for you. Once going up. We'll ring again when you come down."
    -> anselm_topics
+ [Not yet.]
    "Then the house will put the soup on and pray, and see which is ready first."
    -> anselm_topics

== anselm_verse_active ==
"Up to the Lip and over, across the plates to the Throne's gate. Then down, through the palace, to the pit where the flame was. That's where he'll be. He'd want to be near it."
-> anselm_topics

== anselm_verse_turnin ==
You tell Anselm about the Throne: the court of plates, the Rite Hall with the Kindler's spark still warm on its altar, the Voices' empty stalls and a new chair at the end of their row, the seat half under the glass, and the pit. The faithful walking up out of their ranks to the vessel, two at a time. The Kindler folding his coat on the rim and going in last. Lucan singing, and the dark after, and the vessel breaking like old iron. # quest: turnin ch6_the_last_verse
Anselm is quiet for a long time. The bell in his staff's crook doesn't ring.
"And the young man?"
You tell him what he already knows: Lucan came down the Stair with you and didn't go any further.
"The house gave him a cell and asked if he wanted anything. He wrote on the slate that he'd like a broom. We gave him the good one." He almost smiles. "He wrote his name for us too. Luke. The house can manage Luke."
"We'll go up when the snow lets us, and bring the faithful down. All of them, and the man in the plain coat with them. Nobody is sent away from this house. That goes for after, as well. It goes for him."
"He'd have called us friend, and meant it. That was the trouble with him, from start to finish. The house will say his name over him. He'd have hated it on a roll."
"The house rang the bell for you. Twice. We said we would."
-> anselm_topics

== anselm_after_finale ==
"What it always does. Feed whoever comes up, bury whoever doesn't go down, and air the cells. There are fewer to air. The house has closed a door or two in the long corridor this week, for the first time anyone can remember."
"Sister Hild has the faithful's boots. Brother Cobb has a lay brother to split wood with, who doesn't argue. And the pilgrims will come up again in the spring to look at the crater, and there'll be nothing in it to see. The house thinks that's the best thing that's ever been in it."
-> anselm_topics

== anselm_below ==
"The goatherd says there's a stair going down out of the pit now, where the vessel stood. The plates go down with it, and then the plates stop and the cutting goes on."
"The empire dug its pale iron out of the crater for six hundred years, with hands that never got tired. Nobody told them where to stop. The house has always thought it best not to ask how far they got."
"Some of his people didn't volunteer. Most did. The rest took the last lanterns and went down that stair, and they haven't come up. The house would rather you didn't follow them. The house knows you will."
-> anselm_topics

// ── about the house and the Stair ──
== anselm_house ==
"Pilgrims. All of us. We came up to look at the crater, where the light was found, and meant to stay a night. The soup was good, the way down was long, and there was always somebody who needed carrying. So we stayed, and carried them."
"The house has buried more pilgrims than it has fed, and it has fed a great many. Nobody is sent away from Frosthold, and nobody is asked to stay. It comes to much the same thing."
-> anselm_topics

== anselm_stair ==
"The Pilgrims' Stair. Out of the Hospice's north-east gate, and up to the Lip, the one break in the crater's rim. Ledges and switchbacks, and steps cut up the rock where the path gives out. Cairns all the way: every pilgrim adds a stone, going up."
"At the top, at half past every hour, the First Pilgrim. The house goes up as far as the Last Ledge and no further, and comes down without having looked. Have you looked? Don't."
-> anselm_topics

== anselm_bell ==
He lifts the staff a little, and the bell in its crook rings once.
"Halfway up the Stair there's a ledge with a bell on a post. A pilgrim rings it once, so the house knows they got that far. On a still day we hear it in here, and somebody puts the soup on."
"The week the Cult went up, it rang all afternoon, once for each of them. After a while the house stopped listening. It seemed rude to keep count."
-> anselm_topics

== anselm_bye ==
{&"Go carefully. The house would rather feed you than bury you, but it can do either."|Anselm nods and goes back into the chapel, the bell in his staff's crook ringing once.|"Mind the bridge."}
-> END
