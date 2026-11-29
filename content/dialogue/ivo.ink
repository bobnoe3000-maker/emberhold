// ivo.ink — Thane Ivo of the Antlers (world doc v1.83 §3.8), on the tallest of the Antler Stones, north-west of
// Rookstead: the clan that keeps the Stones, where the wood's moot sits. A big man, short with words and shorter with
// patience, who asks you what you'd do before he says what he'd do. He says what he'd burn, and then doesn't (his one
// device: copy-review §8, at most once a knot); Grandmother Yew talks him down and he lets her. No ledgers, no counting:
// the count is the dead empire's. Act V (docs/greenwood-plan.md §4c): he takes in The Moot of Antlers (Yew's: the moot at
// the Stones broken up by the Cult's carters and the thorn-wardens, a stand, camps.js antler_moot, held with three of the
// Antlers), and gives and takes in The Tally (the Tally-House on the Tithe Road). Entry: ivo_hub. Bound in by
// src/story/adapter.js from the sim (sim/npcs.js varsFor: with_moth 0 / 1 (`kin`); core.js boss_<id>; quests.js q_ =
// −1 locked · 0 available · 1 active · 2 ready · 3 done). Flags: met_ivo.

VAR hero_name = ""
VAR hero_class = ""
VAR hero_origin = ""
VAR hero_level = 1
VAR party_size = 1
VAR fallen_name = ""
VAR day_part = 0
VAR flag_met_ivo = 0
VAR with_moth = 0
VAR boss_the_tally = 0
VAR boss_green_warden = 0
VAR boss_tithe_reeve = 0
VAR q_ch5_moot_of_antlers = -1
VAR q_ch5_the_tally = -1

== ivo_hub ==
{ flag_met_ivo == 0: -> ivo_first_meet }
{ fallen_name != "": -> ivo_greet_fallen }
-> ivo_greet

// (the first line says nothing to the sim: a line with effects is where the story waits and comes back with the sim's
// variables, and coming back to this knot's first line would send the talk through the hub again, now met)
== ivo_first_meet ==
A big man in a deerskin, the antlers still on its hood, sits on the tallest of the standing stones with a spear across his knees. He watches the trees the way a dog watches a door.
"Ivo. Thane of the Antlers. When the moot sits, I sit on this stone. When it doesn't, I sit on it anyway, and people bring me their arguments." # flag: set met_ivo
{
- with_moth == 1:
    He looks Moth up and down like a calf come home on its own. "Yew's boy. Out of the barn. Good. Did you thank it for having you?" Moth nods. "Course you did."
- hero_origin == "redhand_deserter":
    "Redhand. Your old company drives carts on our road. If you've come for your job back, they're hiring at the clearing. If you haven't, sit down."
- hero_origin == "thornwick_born":
    "Thornwick. I hear you've a wall round your town. What for? Who'd want to come in?"
- hero_origin == "deepdelver_fostered":
    "Clan-raised, under a hill. We've a word in the wood for your lot: neighbours we've never had to fight. Shall we keep it that way?"
- hero_origin == "grey_sisters_ward":
    "A Sisters' ward. Your mothers came and sat under Yew's oak once, taking notes. You've the look. You're taking notes now, in your head."
- else:
    "You came up from the Tithe Road. Everyone does, now. Twenty years ago nobody walked on it but wolves."
}
-> ivo_topics

== ivo_greet ==
{&Ivo is sitting on his stone, sharpening a spear that's sharp already.|"You. Sit. Or don't, and tell me why not."|Ivo is talking to a crow on the next stone. The crow is winning.}
{ with_moth == 1: {&"Moth. Has Yew fed you?"|"Moth. Stand where I can see you. You're a hard boy to keep track of."|"Yew's boy. You've grown. No, you haven't. You look it, though."} }
{
- q_ch5_moot_of_antlers == 1: "The thanes are coming in. So is something else, by how quiet the east track's gone. Stand by the stones."
- q_ch5_moot_of_antlers == 3 && q_ch5_the_tally <= 0: "The Otters' thane went home with his first cartload this morning. He's not a young man. He's not getting any help."
- q_ch5_the_tally == 1: "The Tally-House. West on the road. Stop it counting."
- q_ch5_the_tally == 3 && boss_tithe_reeve == 0: "The burners don't hear the beads at night any more. They say the quiet's worse. I've told them to sing."
- boss_tithe_reeve == 1: "Every clan in the wood is carrying someone home this winter. The Antlers had eleven in the barns. We've brought back four. The Stones will see us all at the next moot, and nobody's going to argue."
}
-> ivo_topics

== ivo_greet_fallen ==
"Where's {fallen_name}?" He doesn't wait for an answer. "The Hedge Shrine, in the steading. The callers will sit with them. Go on. A thane counts his own people home. So should you."
-> ivo_topics

== ivo_topics ==
+ { q_ch5_moot_of_antlers == 2 } [The Stones held. #mark: quest ready] -> ivo_moot_turnin
+ { q_ch5_moot_of_antlers == 1 } [About the moot… #mark: quest active] -> ivo_moot_wait
+ { q_ch5_the_tally == 2 } [The Tally's down. #mark: quest ready] -> ivo_tally_turnin
+ { q_ch5_the_tally == 0 } [What was counting you? #mark: quest] -> ivo_tally_offer
+ { q_ch5_the_tally == 1 } [About the Tally-House… #mark: quest active] -> ivo_tally_active
+ [Who are the Antlers?] -> ivo_antlers
+ [What is a moot?] -> ivo_moot
+ { q_ch5_moot_of_antlers >= 2 } [What are the thorn-wardens?] -> ivo_wardens
+ [I'll be going.] -> ivo_bye

// ── Act V, chapter 3: The Moot of Antlers (content/quests/ch5_moot_of_antlers.json): Yew's to give, his to take in. The
// stand: the moot at the Stones broken up, the company and three of the Antlers holding it (camps.js antler_moot) ──
== ivo_moot_wait ==
"Yew sent you. Good. The thanes are coming in from every side, each to their own stone, and they're all being very polite to each other. That's how you know a moot's going to be bad."
"The track from the east has gone too quiet. Stand by the stones with my three, and if anything comes up it that isn't a thane, put it back."
-> ivo_topics

== ivo_moot_turnin ==
Ivo gets down off his stone to talk to you, which he hasn't done before.
"You saw it. Every thane in the wood on their stone, nobody yet said a word, and up the east track come the carters with their cudgels and the thorn-wardens walking behind them. Walking along the ring of us like a man walks his herd on market day." # quest: turnin ch5_moot_of_antlers
"They weren't come to fight a moot. They were come to count it. Every thane in the wood in one ring, and the wardens going down it one by one."
"You and my three held the Stones. When the last of them went back into the trees I blew the moot-horn, the clans came out from behind their stones, and we sat down again in the mess they'd made."
"Then the Otters' thane stood up. The ford-clan, Hollin Ford's. Stood up with a warden's thorn still in his shield and said it was his barn."
"Two winters short of grain. The Cult's man told him the old ones were only waiting anyway, and paid in coin, and the Otters bought seed with it. He wasn't proud of it. He was hungry."
"The moot gave him what a moot gives. He's to carry every one of them home himself, on his own back, when there's a home to carry them to."
{ with_moth == 1: Moth says something under his breath to the Otters' empty stone. Ivo lets him finish. }
"Thorn-wardens don't come off the Tithe Road. They didn't in my grandfather's day, or his. Something's told them who's owed."
-> ivo_topics

// ── Act V, chapter 4: The Tally (content/quests/ch5_the_tally.json): the Tally-House on the Tithe Road ──
== ivo_tally_offer ==
"There's a house on the Tithe Road, west of the steading's track. Stone, in a wood of oak, with its door right on the road so the carts needn't stop. The empire kept the wood's count in it. The Tally-House."
"The burners at the clearing say they hear it at night, clack, clack, like a loom. Its beads are moving again. A bead for every soul, and somebody's been reading the count off it and sending wardens to our moot."
"I'd burn the Tally-House with the tallymen in it. Yew says stone doesn't burn. Yew's right, which is the worst thing about Yew."
"So go in and stop the count. Whatever keeps it, put it down. Then come and tell me what it was counting."
+ [We'll stop the count. #mark: quest]
    "West on the road past our track. You'll know it. It's the only stone house in the wood, and the only one with a door that doesn't face the oak." # quest: accept ch5_the_tally
    { boss_the_tally == 1: "You've been in? Then you've stopped it already. Come and tell me what it was counting." }
    -> ivo_topics
+ [Not yet.]
    "Then it counts another night. What do you suppose it's up to now? Seven hundred? Eight?"
    -> ivo_topics

== ivo_tally_active ==
"The Tally-House. West on the Tithe Road, the stone house. Down to where the count's kept. Stop it."
-> ivo_topics

== ivo_tally_turnin ==
You tell Ivo about the Tally-House: the counting hall's desks, the Bead Stair, rails of stone beads the size of fists along every wall, and the great frame at the end with a reckoner chained to its foot, a tallyman stepping out of the frame for every bead it moved. When the reckoner went down, every bead in the house stopped. # quest: turnin ch5_the_tally
"Stopped." He sits down on his stone. "What was it counting?"
You tell him: a bead for every soul the wood owed, and at the far end of every rail, beads that never went over. And a brass plate on the frame's foot: the count went west, to the Tithe-Reeve, at the Root Granary.
"The Tithe-Reeve." He laughs once, without much in it. "My grandmother used him to get me to bed. So he's real, and he's at the road's end, and he's been getting his count from that frame."
"With the frame stopped, he doesn't know who owes him. So he'll take whoever's nearest. That's what a reeve does when his count goes wrong. Ask the Otters."
"Go to Yew. She knows what's at the road's end better than I do. Tell her I didn't burn anything. She'll want to hear it twice."
-> ivo_topics

// ── about the wood ──
== ivo_antlers ==
"The Antlers. Rookstead's clan. The Stones are ours to keep, which means we sweep them before a moot and get the blame after."
"We hunt, mostly. This hood was my grandfather's stag. He shot it the year I was born, and I've been wearing it since I was big enough not to trip on it. Do you think it suits me? Don't answer that."
-> ivo_topics

== ivo_moot ==
"The thanes of the wood, each on their clan's stone, in a ring. The Antlers' stone is the tall one, because we keep the place. Everyone speaks, everyone's heard, and no one's allowed a weapon inside the ring, which is why there are so many outside it."
"It's the only law the wood has that the empire didn't bring. We're fond of it, the way you're fond of a dog that bites."
-> ivo_topics

== ivo_wardens ==
"The reeves set them at the granary doors to let the carts in and nothing else. Then the carts stopped coming, and the wood grew over them. Bark, thorn, holly. You'll see one at the edge of the Tithe Road sometimes, standing in the hollies, and you'll take it for a holly until it turns its head."
"They kept to the road. You could set your hunting by it: north of the road, deer; on it, wardens. Now they come to our moot, counting. Something told them to."
-> ivo_topics

== ivo_bye ==
{&"Go on. If you meet the Otters' thane on the road with his cart, help him with it. Not much."|Ivo has gone back to his spear.|"Mind the east track. I do."}
-> END
