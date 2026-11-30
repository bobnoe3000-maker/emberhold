// hild.ink — Sister Hild, the Frozen Hospice's infirmarian (world doc v1.85 §3.4), out on the land at the Hospice, the
// walled court at the Pilgrims' Stair's foot (npcs.js `afield`, as Thane Ivo stands at the Antler Stones). Of the house at
// Frosthold, a pilgrim who never went home, not a Grey Sister. Broad, capable, brisk: short imperatives, then the reason.
// She looks at your feet before your face and tells you what's wrong with them (her one device: copy-review §8, at most
// once a knot). No ledgers, no reading twice, no sums. Act VI (docs/heights-plan.md §3, §4): she takes in The Frozen
// Hospice (Prior Anselm's: the camp round the dray in her yard, camps.js hospice_yard) and tells who went up the Stair: the
// Kindler ("a man in a plain coat, very civil") and the crate, the carts' dead, Lucan, Deacon Sumner left behind, and Nan
// Ruddock after; she gives and takes in The Pilgrims' Stair (up to the Upper Stair, Deacon Sumner on the Last Ledge).
// Entry: hild_hub. Bound in by src/story/adapter.js from the sim (sim/npcs.js varsFor: with_brannoc 0 / 1, party or bench
// (`kin`); core.js boss_<id>; quests.js q_ = −1 locked · 0 available · 1 active · 2 ready · 3 done). Flags: met_hild.
// (H3) The Soulcracks are Prior Anselm's (anselm.ink): she has a word on the glass once the Stair's held, and reads
// boss_glass_prior (Prior Gervase down), not the chapter's q_, which isn't bound for her.
// (T4, docs/ember-throne-plan.md §5; world doc v1.88) After the finale (flag_finale, the sim's, read-only): a greet line,
// and Brother Luke's feet, which she has seen to twice now (the second time in a dead pilgrim's boots, from the Charnel's
// Boot Room: hers).

VAR hero_name = ""
VAR hero_class = ""
VAR hero_origin = ""
VAR hero_level = 1
VAR party_size = 1
VAR fallen_name = ""
VAR day_part = 0
VAR flag_met_hild = 0
VAR with_brannoc = 0
VAR boss_rearguard = 0
VAR boss_glass_prior = 0
VAR q_ch6_the_frozen_hospice = -1
VAR q_ch6_the_pilgrims_stair = -1
VAR flag_finale = 0

== hild_hub ==
{ flag_met_hild == 0: -> hild_first_meet }
{ fallen_name != "": -> hild_greet_fallen }
-> hild_greet

// (the first line says nothing to the sim: a line with effects is where the story waits and comes back with the sim's
// variables, and coming back to this knot's first line would send the talk through the hub again, now met)
== hild_first_meet ==
A broad woman in a madder-brown habit, her sleeves pushed up and a scrip of bandages at her hip, stands at the Hospice's infirmary door with a lantern. She looks at your feet, then your hands, and last of all your face.
"Hild. Infirmarian. I keep the Hospice's beds and the people in them, and since the Cult came I've kept them indoors." # flag: set met_hild
{
- hero_class == "cleric":
    "A cleric. Good. You can hold a basin. Can you hold it still?"
- hero_origin == "redhand_deserter":
    "Redhand, by the way you stand in a doorway: half in. Your old company came through here last week. I'll tell you about it when there's time."
- else:
    "You've a cut over one eye you haven't noticed yet. Later. Sit still when I do it."
}
{
- q_ch6_the_frozen_hospice == 0:
    "Go up the pass road to Frosthold and see the prior. He'll send you back down here with a reason. Then empty my yard."
- q_ch6_the_frozen_hospice == 1:
    "The prior sent you. Good. The camp's round the dray in the middle of the yard. Break it, then come in."
- q_ch6_the_frozen_hospice == -1:
    "The road's empty and the beds are made. That's how I like a winter."
}
-> hild_topics

== hild_greet ==
{&Sister Hild is wringing out bandages over a bucket, hard, as if they owed her money.|"Sit. No, there. Where I can see your feet."|Hild is carrying a basin across the court. She doesn't put it down to talk.}
// (one line at most, the story as it stands now: the first that holds)
{
- flag_finale == 1: "Brother Luke came in with a blister on Tuesday. Sat still for it and didn't say a word. Best patient I've ever had."
- q_ch6_the_frozen_hospice == 1: "The yard. Then me."
- q_ch6_the_pilgrims_stair == 1: "Up the Stair, to the Last Ledge. Keep off the edge, and come down with all your toes."
- boss_glass_prior == 1: "The prior rang the chapel bell last night. Once, for one of ours. He said you'd know who."
- boss_rearguard == 1: "Two of your Redhand came down for soup this morning. They paid for it. I had to sit down."
}
-> hild_topics

== hild_greet_fallen ==
"Where's {fallen_name}?" She's already reaching for the scrip. "If they're slain, it's the prior's chapel in Frosthold. If they're only hurt, they're mine. Either way, don't carry them by the arms."
-> hild_topics

== hild_topics ==
+ { q_ch6_the_frozen_hospice == 2 } [The yard's clear. #mark: quest ready] -> hild_hospice_turnin
+ { q_ch6_the_frozen_hospice == 1 } [About the yard… #mark: quest active] -> hild_hospice_wait
+ { q_ch6_the_pilgrims_stair == 2 } [The deacon's down. #mark: quest ready] -> hild_stair_turnin
+ { q_ch6_the_pilgrims_stair == 0 } [Who's on the Stair? #mark: quest] -> hild_stair_offer
+ { q_ch6_the_pilgrims_stair == 1 } [About the Stair… #mark: quest active] -> hild_stair_active
+ { flag_finale == 1 } [How is Brother Luke?] -> hild_luke
+ { q_ch6_the_frozen_hospice == 3 && flag_finale == 0 } [Tell me about the young man.] -> hild_lucan
+ [What is the Hospice?] -> hild_hospice
+ { boss_rearguard == 1 } [What's down the Soulcracks?] -> hild_cracks
+ [How do we climb the Stair?] -> hild_climb
+ [I'll be going.] -> hild_bye

// ── Act VI, chapter 1: The Frozen Hospice (content/quests/ch6_the_frozen_hospice.json): Prior Anselm's to give, hers to
// take in. The camp round the dray in her yard (camps.js hospice_yard) ──
== hild_hospice_wait ==
"The camp's round the dray in the middle of the yard. Zealots, and a priest who reads to them at meals. Loudly. Break it. Then come in, and I'll tell you who went up."
-> hild_topics

== hild_hospice_turnin ==
Hild comes out into the yard and walks once round the dray, the way she'd walk round a bed, looking at the ruts it left. # quest: turnin ch6_the_frozen_hospice
"They came up the river at the first snow with a crate on this. A man in a plain coat with them, very civil, who called me friend and asked after my patients by name. He'd read them off the doors."
"Then the carts last week, under sacking, the carters swearing it was charcoal. Up here we burn what the goats leave. I looked under the sacking. Old people, laid head to foot and bound in straw."
"Then a young man came up the road on foot, in a coat cut for something grander than walking. No sword. His feet were a disgrace. I did what I could for them. He said he'd come up to tell someone no."
"The civil man found him in my infirmary and was very glad to see him. They went up the Stair that night with the crate slung on poles and the old people on their backs, and the young man between two of the big ones. He walked like a man who'd changed his mind halfway across the yard."
"They left this camp to keep the dray, and one of their priests on the Stair, to hold it behind them. You'll want to hear about him."
-> hild_topics

// ── Act VI, chapter 2: The Pilgrims' Stair (content/quests/ch6_the_pilgrims_stair.json): hers. Up to the Upper Stair; the
// Redhand turn on the Bell Ledge (the sim's banner, not here); Deacon Sumner, the Cult's rearguard, on the Last Ledge ──
== hild_stair_offer ==
"A deacon, they called him. Deacon Sumner. He told me his name as if I'd want it. Black bearskin, an iron crown, and a censer you could boil a ham in. He stood in my door and blessed the bandages. I've boiled them since."
"They left him on the Last Ledge, near the top, under the Lip. Up there the old snow builds out over the drop and freezes, and from above it looks like ground. The pilgrims call it the cornice. He's standing on it, holding the Stair."
"And the Redhand came through behind them. A woman in a red sash and her crossbows, asking where the robes had gone. They owed her lads a month, she said. I said nobody pays anybody up here. She went up anyway, to see."
{ with_brannoc == 1: Brannoc has gone very still. "Nan," he says. "That's Nan Ruddock." Then, to Hild: "Beg pardon. Go on." }
"The young man's up there somewhere past the deacon, and so is whatever they mean to do with him. Go up. Put the deacon down, and the Stair's yours."
+ [We'll climb the Stair. #mark: quest]
    "Out of the north-east gate, and up. The Lower Stair first, then the cut steps at the Cloud Ledge, up to the Upper Stair. The Last Ledge is at its top. Keep your hands out of your sleeves till you need them." # quest: accept ch6_the_pilgrims_stair
    { boss_rearguard == 1: "You've been up already? Then you've put him down. Come and tell me properly, sitting." }
    -> hild_topics
+ [Not yet.]
    "Then sit down and take that boot off. You've a blister coming on the left heel. I can hear it."
    -> hild_topics

== hild_stair_active ==
"North-east gate. Up the Lower Stair, up the cut steps at the Cloud Ledge to the Upper Stair, and on to the Last Ledge. Keep off the cornice."
-> hild_topics

== hild_stair_turnin ==
You tell Hild about the Upper Stair: the switchbacks, the Bell Ledge, where Nan Ruddock's crossbows turned round and held the Stair behind you, the long bridge over the crevasse, and Deacon Sumner on the Last Ledge, swinging his censer while the cornice went over the drop in pieces under anyone who stood on it. # quest: turnin ch6_the_pilgrims_stair
"And past him?"
You tell her: past the Last Ledge the Stair goes on up to the Lip, and the snow there was trodden flat by a great many feet, all of them going up.
"Gone on up to the Throne, then. The crate, the civil man, the old people off the carts, and the young man." She folds a bandage in three, then in three again. "He asked me which way was north, the night he came. I told him. I'd like that back."
You show her the note from the deacon's robe, folded very small: Friend, someone must hold the Stair.
"That's what they tell the one who isn't going." She gives it back. "Go and tell the prior. He'll want to ring the bell for you, and say something over the deacon. He says something over everybody. Somebody has to."
-> hild_topics

// ── about the Hospice and the climb ──
== hild_lucan ==
"Handsome, under the chilblains. He talked like a history read aloud, and then, while I was cutting his stockings off, like anybody. He told me his mother called him Luke. People tell me things while I'm cutting their stockings off."
"He said he'd come up to tell someone no. I hope he gets the chance. He had the feet of a man who means it."
-> hild_topics

// (after the finale: Lucan, Brother Luke now, sweeping the Stair)
== hild_luke ==
She looks out of the infirmary door at the bottom of the Stair, where someone is sweeping.
"He swept it for a week in those coronation boots. Thin soles and a bit of gilt. I took them off him and put him in a pair from the boot room below. A pilgrim's. Good boots. They'd done the Stair before."
"He still has the feet of a man who means it. He's only stopped needing to say so."
-> hild_topics

== hild_hospice ==
"The house built it for the climb. A bed before the Stair and a bed after. The Long Dormitory's for the ones going up. The infirmary's for the ones coming down."
"The ones who don't come down at all, the house keeps below. Ask the prior. He'll tell you about that, or he won't."
-> hild_topics

== hild_climb ==
"Hands out of your sleeves. Eat before you're hungry. Don't sit down in the snow, however good it feels. That's how the Stair keeps people."
"On the high ledges, keep off the edge. The cornice goes when it likes, and it takes whoever's standing on it. When it's going to go, you'll see it crack. Get back."
-> hild_topics

// (H3: the Soulcracks, Prior Anselm's chapter; she reads only whether the prior's down, boss_glass_prior)
== hild_cracks ==
She looks at your boots. "Re-sole those first. Glass goes up through a worn heel, and you won't know till the boot comes off."
"Wrap your hands, too. Down there the glass grows on anything that keeps still. I've had a goatherd in with it on his fingers from leaning on the edge too long. It came off. So did the skin."
-> hild_topics

== hild_bye ==
{&"Go on. Keep your feet dry."|Hild has already turned back to the infirmary door.|"Mind the bridge. The prior will have said so. He says it to everyone, and he's right."}
-> END
