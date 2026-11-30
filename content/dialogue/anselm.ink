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
VAR q_ch6_the_frozen_hospice = -1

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
+ { q_ch6_the_frozen_hospice == 0 } [What's at the Hospice? #mark: quest] -> anselm_hospice_offer
+ { q_ch6_the_frozen_hospice == 1 } [About the Hospice… #mark: quest active] -> anselm_hospice_active
+ { boss_rearguard == 1 } [The Stair is held.] -> anselm_after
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
