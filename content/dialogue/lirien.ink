// lirien.ink — Lirien, an elf (world doc v1.83 §3.8), who has come to the Greenwood every seventy years since the Fall to
// see whether the barns are open yet. Teasel, a girl of the Antlers she taught a song to, went into the Root Granary in
// the last tithe before the dark, and Lirien said she'd see her out. At the Antler Stones once Paid in Full is done (Act
// V's end), on the stone nobody's using. Unhurried, courteous, longer sentences than the wood's; she asks after people
// from her last visit as if they'd still be here, and takes the answer calmly (her one device: copy-review §8, at most
// once a knot). Elves are rare and aloof and lightly used (world doc §4): nothing cosmic, nothing prophetic. Gives no
// quest. Entry: lirien_hub. Bound in by src/story/adapter.js from the sim (sim/npcs.js varsFor: with_moth 0 / 1 (`kin`);
// lore.js frag_greenwood_count; core.js boss_<id>). Flags: met_lirien.

VAR hero_name = ""
VAR hero_class = ""
VAR hero_origin = ""
VAR hero_level = 1
VAR party_size = 1
VAR fallen_name = ""
VAR day_part = 0
VAR flag_met_lirien = 0
VAR with_moth = 0
VAR frag_greenwood_count = 0

== lirien_hub ==
{ flag_met_lirien == 0: -> lirien_first_meet }
{ fallen_name != "": -> lirien_greet_fallen }
-> lirien_greet

// (the first line says nothing to the sim: a line with effects is where the story waits and comes back with the sim's
// variables, and coming back to this knot's first line would send the talk through the hub again, now met)
== lirien_first_meet ==
A tall woman in travel-grey sits on the one stone in the ring that no clan has claimed, her boots off and drying beside her. She has the stillness of someone who has walked a long way in order to sit down.
"Lirien. I come to the wood every seventy years, to see whether the barns are open yet." # flag: set met_lirien
"They are. I went and looked this morning. I walked down into the Root Granary and nobody stopped me, and they were all lying down."
{ with_moth == 1: Moth asks her leave to sit. She gives it, gravely, and he sits. }
"Was it you? Then thank you. I've been saying that in my head the whole walk back, and it's better out loud."
-> lirien_topics

== lirien_greet ==
{&Lirien is watching the clans go by on the track below the Stones, each with a bundle carried between two of them.|"You again. Sit, if you'd like. The stone isn't anyone's."|Lirien is whistling through a blade of grass, badly, and doesn't stop when she sees you.}
-> lirien_topics

== lirien_greet_fallen ==
"You've come up the hill one short." She looks past you, down the track. "Your {fallen_name}. Take them to the steading's shrine. The callers there sit with people. I've seen them do it for longer than you'd think."
-> lirien_topics

== lirien_topics ==
+ [Why seventy years?] -> lirien_seventy
+ [Who were you waiting for?] -> lirien_teasel
+ [What will you do now?] -> lirien_now
+ { frag_greenwood_count >= 8 } [Have you seen the First Barn?] -> lirien_first_barn
+ [I'll be going.] -> lirien_bye

== lirien_seventy ==
"Because it's as long as I can bear to stay away, and as short as I can bear to come back. And the walk from where I live takes most of a year, and I like to arrive in the spring."
"The first time I came after the dark, the barns were shut and the clans had set their seal on every door. The next time, the seals had moss on them. The time after, the clans had forgotten what the seals were for, and the time after that, they remembered."
"Is the old ferryman still at the ford? The one who sang? No. Seventy years. He'd have been very old." She doesn't seem upset, only interested. "Who keeps the ford now? Nobody? Then it'll be wet."
-> lirien_topics

== lirien_teasel ==
"A girl of the Antlers called Teasel. She taught me to whistle through a grass blade, and I taught her a song, which she sang wrong for the rest of her life and wouldn't be told."
"She went into the Root Granary in the last tithe before the dark. I told her I'd see her out. I didn't say when. Neither of us thought it would be like this."
"Did you see her? A small sheaf, nearer the lamp than the stair. No? There were a great many, I know. It doesn't matter. I did."
-> lirien_topics

== lirien_now ==
"Stay until the clans have carried them all home. I'd like to see that, having come all this way to see the opposite so many times."
"Then I'll walk out by the Tithe Road. It's the only straight thing in the wood, and I've never once used it. It seems the right day to start."
"And in seventy years I'll come back and see what you've all done with the place. Will you still be here? No. Of course not. I'll ask anyway."
-> lirien_topics

== lirien_first_barn ==
"The one in the south-west, under the brambles. I've walked past it four times. The clans walk round it, and I've never asked why. It seemed rude."
"If you've been in, don't tell me what's there. I'd like to keep one thing in the wood I don't know."
-> lirien_topics

== lirien_bye ==
{&"Go well. Mind the roots on the track. They've moved since I last came."|Lirien has gone back to her grass blade.|"Goodbye. I'll remember you. That isn't a threat, whatever it sounds like."}
-> END
