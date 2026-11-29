// moth.ink — Moth, Grandmother Yew's boy: her apprentice, not her grandson ("Grandmother" is a title), and the
// Greenwood's found companion (shaman; world doc v1.82 §3.8). Every new moon he takes the courtesies, bread and salt, to
// Hollin Ford Barn's door-stone. Three nights before the company comes he found the clans' seal cut, the doors open and
// the loft lamp lit, and went up to see; the Reeve's Clerk, whose count was short, counted him, and he lies bound in
// straw bands at the end of a row of sheaves in the loft (floor 2's end). His device: he asks leave of the dead and of
// places before he does anything ("By your leave"; copy-review §8, at most once a knot). Entry: moth_hub: in the loft
// while he lies there, and from his party card once he's with you. Bound in by src/story/adapter.js from the sim
// (sim/npcs.js varsFor: joined 0 / 1, in_party 0 / 1; core.js: boss_<id> 0 / 1). Effects: flags: met_moth;
// `# companion: join` (heroes.js: only once the Reeve's Clerk has fallen). (v1.83) His chain, The Courtesies (bread and
// salt at Hollin Ford Barn, the charms from the Tally-House, Sloe in the Root Granary's row nine), is Grandmother Yew's
// to give and take in (yew.ink: no companion gives a quest); he follows Act V by its bosses (boss_<id>), and his
// great-great-grandmother Sloe is in the Root Granary (he stops at two greats; Yew says twelve grandmothers).

VAR hero_name = ""
VAR hero_class = ""
VAR hero_origin = ""
VAR hero_level = 1
VAR party_size = 1
VAR fallen_name = ""
VAR day_part = 0
VAR flag_met_moth = 0
VAR joined = 0
VAR in_party = 0
VAR boss_reeves_clerk = 0
VAR boss_the_tally = 0
VAR boss_green_warden = 0
VAR boss_tithe_reeve = 0

== moth_hub ==
{ joined == 0 && boss_reeves_clerk == 0: -> moth_held_early }
{ joined == 0: -> moth_held }
{ fallen_name != "": -> moth_greet_fallen }
-> moth_greet

// ── in the loft ──
== moth_held_early ==
At the end of a row of sheaves under the lamp lies one smaller than the rest, and breathing: a boy in undyed wool, bound at the wrists and ankles in straw bands like the others. He turns his head. # flag: set met_moth
"By your leave," he whispers to the sheaf beside him, and then, to you, "Moth. Grandmother Yew's. Don't stand where he points. He points his tally at you and cuts a notch, and then everything in here wants you."
"I'd get up, but I'm counted. You can't get up until he's finished counting."
-> END

== moth_held ==
// (one branch or the other, not two conditional lines: the flag's line is replayed with the flag set, and a second
// line asking `== 1` would then show as well)
{ flag_met_moth == 0:
    At the end of a row of sheaves under the lamp lies one smaller than the rest: a boy in undyed wool, bound at the wrists and ankles in straw bands like the others. Up on its beam, the tithe-lamp is guttering. # flag: set met_moth
- else:
    Moth has worked one hand out of the straw bands and is picking at the other with his teeth. Up on its beam, the tithe-lamp is guttering.
}
"Moth. Grandmother Yew's boy. She sent you. She'll have said I'd be polite to it. I was. It didn't help."
{
- hero_class == "shaman":
    "You've the breath on you. Who taught you? Grandmother says every caller in the Provinces learned from someone who learned under her oak. She says it about most things."
- hero_origin == "grey_sisters_ward":
    "A Sisters' ward? Your Sisters came to learn from us, once. Grandmother says they took notes. She says it the way you'd say they took the spoons."
- else:
    "The bread's on the door-stone, if you passed it. I put it down, saw the doors open and the lamp lit, and came up to see. That was the wrong way round."
}
-> moth_ask

== moth_ask ==
"He'd counted the bays and come up short. Whole rows gone from the far end, and drag marks to the doors. So he counted what came in, and that was me."
"Someone cut our seal and carted them off. I'd like to know whose knife it was. And I'd like to see them let go, properly, the way Grandmother says it ought to be done."
"I can help with that. I can help with you, too, when you're hurt. She taught me the breath."
+ [Come with us. #mark: quest]
    He gets the last band off with his teeth, stands, and bows to the row of sheaves. "By your leave. I'll be back for you." # companion: join
    -> moth_joined
+ [Not yet.]
    "Then I'll sit with them a while. They shouldn't be on their own with the lamp going out."
    -> END

== moth_joined ==
{ in_party == 1: "I'll walk behind. If you're hurt, I'll breathe it back into you. Grandmother says I'm better at that than at bread." }
{ in_party == 0: "You've two with you already. I'll be at the Long Hearth in Rookstead, by the fire. Grandmother will want to look me over first anyway." }
-> END

// ── with you ──
== moth_greet ==
{&Moth is walking beside you, saying something under his breath to each tree as he passes it.|"I'm listening. Grandmother says I listen better than I talk. She means it as a complaint."|Moth stops to put back a stone your boot kicked, and runs to catch up.}
// (one line at most, Act V as it stands: the first that holds)
{
- boss_tithe_reeve == 1: "They're all lying down now, every row. I keep wanting to go back and check. Grandmother says that's most of being a caller: going back to check."
- boss_green_warden == 1: "My great-great-grandmother's down there, under the oak, Grandmother says. In the rows by the lamp. I'm trying not to think about the lamp."
- boss_the_tally == 1: "The beads have stopped. I didn't like the sound of them. I liked the quiet less, at first. I'm getting used to it."
}
-> moth_topics

== moth_greet_fallen ==
Moth keeps looking back along the road for {fallen_name}.
"I can breathe a little into a hurt. Not into that. Take them to a shrine, the nearest one. They'll stand up again there. I've seen enough people lying down this month."
-> moth_topics

== moth_topics ==
+ [Why do you ask leave of everything?] -> moth_leave
+ [What did the Clerk want with you?] -> moth_clerk
+ [Tell me about Grandmother Yew.] -> moth_yew
+ [Why Moth?] -> moth_name
+ { boss_tithe_reeve == 1 } [What happens to them now?] -> moth_after
+ [That's all.] -> moth_bye

== moth_leave ==
"Because it was here first. The hedge, the ford, the barn, the grandparents in it. You ask, and if nothing says no, you go on."
"Grandmother says the empire never asked anything's leave. It counted it instead. She says that's the whole difference between us and them, and I should write it on my hand. I can't write."
-> moth_topics

== moth_clerk ==
"He kept the barn's count. A notch on his tally for every soul in the bays, and the reeve's book to check it against. Every night under the lamp he'd count them out loud, all of them."
"Then he'd come to the far end, where the rows were gone, and stop. He'd stand there a long time. Then he'd turn round and look at me."
"When he pointed his tally at one of you, in the fight, that was him counting you. I don't think he meant anything by it. He was a clerk. He wanted the sum to come out."
-> moth_topics

== moth_yew ==
"She's not my grandmother. She's not anyone's, mostly. She's Grandmother, the way the oak's the oak."
"She took me in when I was small enough to carry. She says I came with the calling already in me, and a great deal of noise. She says the noise went first."
-> moth_topics

== moth_name ==
"When I was small I'd go to any lamp. Out of bed and across the steading to whoever had a light. Grandmother said I was a moth, and it stuck."
"Then I saw the lamp in the barn loft from the causeway. I'm trying not to think about that."
-> moth_topics

== moth_after ==
"We carry them home. Every clan, every barn, a row at a time. Two to a pole, with the bundle slung between, and you talk to them the whole way so they know where they're going."
"Grandmother says a few carts got out first, north to the Heights. I'd like to go after them." He stops. "By your leave. I mean, if you'll have me. I've been asking trees so long I forget how to ask people."
-> moth_topics

== moth_bye ==
{&"I'll catch up. I have to ask this stile's leave."|Moth has gone back to talking to the trees.|"Mind the roots. They were here first too."}
-> END
