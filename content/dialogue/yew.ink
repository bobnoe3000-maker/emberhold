// yew.ink — Grandmother Yew, Rookstead's eldest hedge-caller (world doc v1.82 §3.8), on the roots of the great oak by the
// moot-stone. "Grandmother" is the steading's word for her, not kinship: Moth is her boy, her apprentice, not her
// grandson. She tells time in grandmothers, never in years (her one device: copy-review §8, at most once a knot). She
// calls the barns' dead the grandparents, as every clan does. Act V's giver (docs/greenwood-plan.md §3, §4a): Arrears
// (Hollin Ford Barn: Moth, counted by the Reeve's Clerk in its loft) and Charcoal and Coin (the carts at the Charcoal
// Clearing, and Nan Ruddock); the Thornway and Paid in Full are to come (G5). Entry: yew_hub. Bound in by
// src/story/adapter.js from the sim (sim/npcs.js varsFor: with_moth 0 / 1, her boy with you, party or bench (`kin`);
// core.js boss_<id>; quests.js q_ = −1 locked · 0 available · 1 active · 2 ready · 3 done). Flags: met_yew.

VAR hero_name = ""
VAR hero_class = ""
VAR hero_origin = ""
VAR hero_level = 1
VAR party_size = 1
VAR fallen_name = ""
VAR day_part = 0
VAR flag_met_yew = 0
VAR with_moth = 0
VAR boss_reeves_clerk = 0
VAR q_ch5_arrears = -1
VAR q_ch5_charcoal_and_coin = -1

== yew_hub ==
{ flag_met_yew == 0: -> yew_first_meet }
{ fallen_name != "": -> yew_greet_fallen }
-> yew_greet

// (the first line says nothing to the sim: a line with effects is where the story waits and comes back with the sim's
// variables, and coming back to this knot's first line would send the talk through the hub again, now met)
== yew_first_meet ==
An old woman in undyed wool sits on the roots of the great oak with her back to the moot-stone and a staff across her knees, hung with bones and faded ribbon. She watches you all the way across the steading.
"Yew. They call me Grandmother. Nine of them have the right. The rest picked it up." # flag: set met_yew
{
- with_moth == 1:
    Moth steps out from behind you. Yew looks at him for a long while, then at you. "You've brought him. Then sit down, the lot of you, and tell it properly."
- hero_class == "shaman":
    "You've the old breath on you. Whoever taught you, their teacher's teacher sat under this oak. Sit where you like. You're family, of a kind."
- hero_origin == "grey_sisters_ward":
    "A Sisters' ward. Your mothers came and sat under this oak once, to learn what we knew. They paid in salt. We've still got some."
- hero_origin == "redhand_deserter":
    "Redhand. Your old company drives carts on our road these days. I won't hold that against you. I'll hold it against them."
- else:
    "You'll have come in on the Tithe Road. The empire ruled it straight through the wood twelve grandmothers back, so its carts wouldn't have to think."
}
-> yew_topics

== yew_greet ==
{&Grandmother Yew is retying a ribbon on her staff that has come loose. She uses her teeth.|"You again. Sit, if you're stopping. The roots don't mind."|Yew is watching the gate stones, the way she watches anything that might come between them.}
{ with_moth == 1: {&"Moth. Have you eaten?"|"Moth. Stand up straight. You're out of the loft."|"Moth, show me your wrists. Hm. They'll do."} }
{ q_ch5_arrears == -1: "The lamp's lit in the barn at the ford. Stay away from it a while yet. Whatever lit it is counting, and you'd count for more than you'd like." }
{ q_ch5_arrears == 1: "Hollin Ford. The barn's loft. My boy. Go on." }
{ q_ch5_arrears == 3 && q_ch5_charcoal_and_coin <= 0: "I went down the cart track and looked at those doors. The seal was cut with a knife. Ours are always cut with a knife. You see my trouble." }
{ q_ch5_charcoal_and_coin == 1: "The Charcoal Clearing. The carts. Look under the sacking, whatever it costs you to get to it." }
{ q_ch5_charcoal_and_coin == 3: "The moot's to be called at the Antler Stones. Thane Ivo calls it. He'll put it off as long as I let him, which isn't long." }
-> yew_topics

== yew_greet_fallen ==
"You've left {fallen_name} somewhere behind you." She points her staff at the stones. "The Hedge Shrine. The callers there will sit with them until they're back on their feet. Sitting with people is most of what we do."
-> yew_topics

== yew_topics ==
+ { q_ch5_arrears == 2 } [The Clerk's down. #mark: quest ready] -> yew_arrears_turnin
+ { q_ch5_arrears == 0 } [What's wrong at the ford? #mark: quest] -> yew_arrears_offer
+ { q_ch5_arrears == 1 } [About Hollin Ford… #mark: quest active] -> yew_arrears_active
+ { q_ch5_charcoal_and_coin == 2 } [We've seen under the sacking. #mark: quest ready] -> yew_charcoal_turnin
+ { q_ch5_charcoal_and_coin == 0 } [Where do the carts go? #mark: quest] -> yew_charcoal_offer
+ { q_ch5_charcoal_and_coin == 1 } [About the carts… #mark: quest active] -> yew_charcoal_active
+ [What's in the barns?] -> yew_grandparents
+ [What does a hedge-caller do?] -> yew_hedge
+ [Tell me about Rookstead.] -> yew_rookstead
+ [I'll be going.] -> yew_bye

// ── Act V, chapter 1: Arrears (content/quests/ch5_arrears.json): Hollin Ford Barn, its loft, and her boy ──
== yew_arrears_offer ==
"Hollin Ford. You crossed it coming in, if you came by the road. Past the fen south of it there's a barn, the empire's, long as a longhouse and high in the roof, with its doors shut and our seal on them. You'll have seen it from the road. You can't get to it from the road. The fen's in the way."
"The clans sealed every barn in the wood the night the carts didn't come, twelve grandmothers back. No one has opened one since. No one was meant to."
"This last month the lamp in its loft has been lit. You can see it from the causeway at night, a little yellow eye up under the roof."
"My boy Moth takes the courtesies down to its door-stone at every new moon, bread and salt. Three nights ago he took them down and didn't come back. The bread's still on the stone. I went and looked."
+ [We'll go to the Barn. #mark: quest]
    "Cross at Hollin Ford. On the east bank there's the reeve's waymark, and the old cart track going south off the road into the alders. Follow the ruts through the carr. They end at the barn doors. Whatever lit that lamp, it's up in the loft with him." # quest: accept ch5_arrears
    { boss_reeves_clerk == 1 && with_moth == 0: "You've been in already? Then you've seen the loft, and he's still up there. Go back for him." }
    { boss_reeves_clerk == 0: "He'll be polite to it. Bring him back before it takes the politeness for a yes." }
    -> yew_topics
+ [Not yet.]
    "Then I'll go down to the ford again tonight and look at the lamp. It gives my hands something to do."
    -> yew_topics

== yew_arrears_active ==
"Cross at Hollin Ford, and take the cart track south off the east bank, through the alder carr to the barn doors. Then the loft. Moth."
-> yew_topics

== yew_arrears_turnin ==
{ with_moth == 1: Moth comes across the steading behind you and stops in front of the oak. Yew looks at the red marks the straw bands left on his wrists for a long time. }
{ with_moth == 1: "By your leave, Grandmother." "You have it. Sit down before you fall down." }
{ with_moth == 0: "And my boy?" You tell her about the loft, the straw bands, and the boy laid in the row with the sheaves, still up there. Yew shuts her eyes. "Asking the barn's leave to go. He would be. Fetch him when you're back that way." }
You tell her the rest: the cart track through the alders, the barn doors standing open, bays of sheaves that aren't grain with gaps in their rows and drag marks to the doors, and the Reeve's Clerk under the lamp, cutting a notch for everything he counted. # quest: turnin ch5_arrears
"Gaps in the rows." She turns the staff in her hands. "Someone's been carting our grandparents out of Hollin Ford. The Clerk counted, came up short, and made the sum up with my boy."
"And the doors open. Our seals are cut with a knife, and I've only ever seen one kind of hand hold it. Come back to me. I'm slower at thinking than I was."
-> yew_topics

// ── Act V, chapter 2: Charcoal and Coin (content/quests/ch5_charcoal_and_coin.json): the carts at the Charcoal Clearing ──
== yew_charcoal_offer ==
"The burners at the Charcoal Clearing, south of the road, load their carts at dusk. Charcoal goes to Solmere in sacks, by day, with the carters singing. It always has."
"This month the carts go out after dark, east on the Tithe Road, with sacking tied down over the load. The carters don't sing. They wear iron hats."
"Go and look under the sacking. They won't show you for the asking."
+ [We'll go to the Charcoal Clearing. #mark: quest]
    "The track south off the Tithe Road, this side of the ford. You'll smell the kilns before you see them. Look in a cart, and come and tell me it was charcoal. I'd like to be wrong." # quest: accept ch5_charcoal_and_coin
    -> yew_topics
+ [Not yet.]
    "They load again tonight. They load every night."
    -> yew_topics

== yew_charcoal_active ==
"The track south off the road, this side of the ford. The Charcoal Clearing, the carts, and what's under the sacking."
-> yew_topics

== yew_charcoal_turnin ==
{ with_moth == 1: Moth hangs back by the gate stones. He hasn't said much since the clearing. }
You tell Yew about the clearing: the Redhand on the carts, the Cult's buyer with his purse of coin sealed in coal-red wax, and Nan Ruddock pulling the sacking off a cart. Under it, bound in straw bands like sheaves, a cartload of the grandparents, lying the way they lay in the barns. # quest: turnin ch5_charcoal_and_coin
Yew says nothing for a while. A hen walks over her foot, and she lets it.
"The buyer pays coin. Coin buys grain. A clan that's short of grain this winter has opened its own barn, and it's selling its grandparents to the Cult a cart at a time, and telling itself they were only waiting anyway."
"Half the wood is short of grain this winter. It'll be one clan, or two. The moot will have to hear it, at the Antler Stones, and Thane Ivo will have to call it. No thane ever wants that moot."
-> yew_topics

// ── about the wood ──
== yew_grandparents ==
"A tithe is a tenth. The empire took a tenth of the wood's grain, and when the grain ran short, a tenth of its people. The reeves did the taking at the barns."
"They gave them to the Guest there, the thing your Sisters call the Ember, and it kept them. Then the reeves laid them in rows under the oaks, bound like sheaves, with a clerk and a lamp to watch them, to wait for the carts to the works."
"The night the Fall came, no carts came. We sealed the barns on them. The Sisters' books call them the Unpaid. We call them the grandparents, because they are. Every clan in the wood has someone in a barn."
"Put your ear to a barn door some night. It sounds like hay settling."
-> yew_topics

== yew_hedge ==
"We talk to what was here first. The hedge, the hearth, the ford. The thing in the fire, we call the Guest, and we're polite to it, the way you're polite to a guest who won't go home."
"The Sisters learned the Unbinding from us, under this oak, my grandmother's grandmother's day. They wrote it down. We asked them not to. They're very good at writing things down."
"We never have. What I know, I'll put in Moth, and he'll put it in someone. It's slower than a book. It doesn't burn."
-> yew_topics

== yew_rookstead ==
"Rookstead. No wall. The stones were here before the empire, and it walked through them anyway. We've kept them standing, so it knows we noticed."
"The Antler's the mead-hall. Drink there, talk there, start your fights there. The Long Hearth for a bed. The Horn and Hide for what you need, the Oak Forge if it's broken, and the Hedge Shrine if you are."
-> yew_topics

== yew_bye ==
{&"Go on. Mind the road. It's straighter than it looks, and it looks very straight."|Yew has gone back to her ribbon.|"Come back before dark. The Tithe Road still keeps the empire's hours."}
-> END
