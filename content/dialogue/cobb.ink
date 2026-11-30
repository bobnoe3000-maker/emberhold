// cobb.ink — Brother Cobb, a lay brother of the house at Frosthold (world doc v1.87 §3.4), by the fortress's old barracks
// door, where the house stacks its wood and he keeps the Praetory's keys on a great ring. Not vowed: the woodpile, the
// roof, whatever the goats leave, for the fires. His forebear was the Praetory's serjeant of the night, a living man among
// the Empress's bound guard, who held the key to the guard-lamp's chain and walked down here with it the night of the
// Fall. "A Praetorian's grandson"; he leaves off the greats. Cheerful, practical, unhurried; short sentences. His one
// device (copy-review §8, at most once a knot): he says a thing the guard's way first, as the family drilled it at table,
// then again the house's way, plainly. No ledgers, no "we" for the house (Anselm's), no feet (Hild's).
// Act VI (docs/heights-plan.md §4c): he gives and takes in The Night Key (ch6_the_praetory: the guard-lamp in the
// Barracks Chapel, battle.js guard_lamp; he lets its chain down from the chapel door and is no party member) and Into Her
// Hand (ch6_the_glass_keep: through the Praetor's Door to the Glass Legate, and Aurelle's letter in the case at his belt).
// Entry: cobb_hub. Bound in by src/story/adapter.js from the sim (core.js boss_<id>; lore.js frag_<id>; quests.js q_ =
// −1 locked · 0 available · 1 active · 2 ready · 3 done). Flags: met_cobb.
// (T4, docs/ember-throne-plan.md §5; world doc v1.88) After the finale (flag_finale, the sim's, read-only): a greet line,
// and Brother Luke, the house's new lay brother, who took the Stair before anyone could show him the woodpile.

VAR hero_name = ""
VAR hero_class = ""
VAR hero_origin = ""
VAR hero_level = 1
VAR party_size = 1
VAR fallen_name = ""
VAR day_part = 0
VAR flag_met_cobb = 0
VAR boss_glass_prior = 0
VAR boss_guard_lamp = 0
VAR boss_glass_legate = 0
VAR frag_heights_watch_book = 0
VAR frag_heights_chain_plate = 0
VAR q_ch6_the_praetory = -1
VAR q_ch6_the_glass_keep = -1
VAR flag_finale = 0

== cobb_hub ==
{ flag_met_cobb == 0: -> cobb_first_meet }
{ fallen_name != "": -> cobb_greet_fallen }
-> cobb_greet

// (the first line says nothing to the sim: a line with effects is where the story waits and comes back with the sim's
// variables, and coming back to this knot's first line would send the talk through the hub again, now met)
== cobb_first_meet ==
A stocky lay brother in a leather apron is splitting wood by an iron-banded door in the fortress wall. A ring of old keys hangs at his hip, as big round as a cartwheel's hub. He sets the axe in the block before he turns round.
"Cobb. Brother Cobb, lay brother. The woodpile, the roof, and whatever the goats leave, for the fires." # flag: set met_cobb
"And the keys. Those are the Praetory's. My grandad was a Praetorian." He thinks about it. "There's eleven greats in that. I leave them off. They slow the story down."
{
- hero_origin == "redhand_deserter":
    "Redhand. You'll have stood a watch, then. You stand like you're still on one."
- hero_origin == "deepdelver_fostered":
    "Clan-raised? Then you know a good lock. Have a look at this door sometime. It's not been opened in my life."
- hero_origin == "grey_sisters_ward":
    "From Reedholm? The Sisters write to the prior. He reads me the parts about the weather."
- else:
    "You've come a long way to be cold. Stand by the wood. It's warmer than it looks, the way I stack it."
}
{
- q_ch6_the_praetory == 0:
    "The prior said you'd be along. Good. I want someone who fights. I've been splitting the same log all week."
- else:
    "The Praetory's quiet. It's been quiet since my grandad came down from it. That's how the family likes it."
}
-> cobb_topics

== cobb_greet ==
{&Brother Cobb is stacking logs against the barracks door, each one squared to the last.|"Who goes there? That's the guard's way. Mine's: hello again."|Cobb is sitting on the chopping block, oiling a key the length of his hand.}
// (one line at most, the story as it stands now: the first that holds)
{
- flag_finale == 1: "Stand down. That's what the guard said at the end of a war, when the watch could go home. Mine's: about time."
- q_ch6_the_glass_keep == 3: "The prior has the letter on the altar. I go in and look at it, now and then. I can't read it from the door, but I know what it says."
- q_ch6_the_glass_keep == 2: "You're back from the Keep. Sit on the block. Tell me all of it."
- q_ch6_the_glass_keep == 1: "Through the Praetor's Door, and down into the Keep. Mind the floor."
- q_ch6_the_glass_keep == 0: "The Praetor's Door is open, you said. I've not slept for wondering what's behind it."
- q_ch6_the_praetory == 2: "Is it out? It's out. Sit down."
- q_ch6_the_praetory == 1: "East along the rim to the Praetory. I'll be at the chapel door when you get there. I know the short way."
- q_ch6_the_praetory == 0: "I've a thing to ask you. About the Praetory, and a lamp."
}
-> cobb_topics

== cobb_greet_fallen ==
"{fallen_name}'s not with you." He puts the axe down. "Man down, the guard would say. I'll say: get them up the street to the prior's chapel. He's good with them. I'll mind your gear."
-> cobb_topics

== cobb_topics ==
+ { q_ch6_the_praetory == 2 } [The guard-lamp is broken. #mark: quest ready] -> cobb_praetory_turnin
+ { q_ch6_the_praetory == 0 } [What's at the Praetory? #mark: quest] -> cobb_praetory_offer
+ { q_ch6_the_praetory == 1 } [About the Praetory… #mark: quest active] -> cobb_praetory_active
+ { q_ch6_the_glass_keep == 2 } [The Legate's down. He had this. #mark: quest ready] -> cobb_keep_turnin
+ { q_ch6_the_glass_keep == 0 } [What's through the Praetor's Door? #mark: quest] -> cobb_keep_offer
+ { q_ch6_the_glass_keep == 1 } [About the Glass Keep… #mark: quest active] -> cobb_keep_active
+ { q_ch6_the_praetory == 1 && boss_guard_lamp == 0 } [Tell me about the guard-lamp.] -> cobb_lamp
+ { flag_finale == 1 } [How's Brother Luke?] -> cobb_luke
+ [Who was your grandfather?] -> cobb_grandad
+ [What are all the keys for?] -> cobb_keys
+ [I'll be going.] -> cobb_bye

// ── Act VI, chapter 4: The Night Key (content/quests/ch6_the_praetory.json): his to give and take in. The Praetory's Guard
// House; the guard-lamp over the Barracks Chapel's altar (battle.js guard_lamp, `standing`): he lets its chain down ──
== cobb_praetory_offer ==
"The Praetory. East of the Lip, on the rim. The Empress's guard house. Her guard stood their posts there, bound, and a few living men kept their book and their keys. My grandad was the serjeant of the night. He held the key to the guard-lamp's chain."
"The lamp hangs over the altar in their barracks chapel. While it burns, the guard stand, and a man put down gets up again where he fell. It went out the night of the Fall with all the rest. They lay down at their posts, and my grandad walked down here with the keys. Nobody's asked for them since."
"The week the bell rang all afternoon, I was up on the roof. One of the Cult's lights went off east along the rim, to the Praetory. It came back without its lantern."
"Lamp lit, guard stood to. That's how he'd have put it. I'll put it plainer: someone's lit it, and the Empress's guard are up. They turned the goatherd back at the gate, very politely, he says. He's not been right since."
"And the Praetory's the only way into the Empress's own house, behind it. The Cult didn't go in there. They shut the door on it and went on up. I'd like to know what they're keeping in."
"The chain's locked, and the key's on this ring. I'll come as far as the chapel door and let it down. Keep them off me while I do it, and break the lamp once it's down. They're my grandad's lot. They've stood long enough."
+ [We'll break the lamp. #mark: quest]
    "North on the track from the Hospice toward the Lip, and the turning east along the rim to the Praetory. In at the Watch Gate. The chapel's right at the back. I'll be at its door, the one not trying to kill you." # quest: accept ch6_the_praetory
    { boss_guard_lamp == 1: "You've been in already? Then it's down. Come and tell me, and I'll stop sharpening this." }
    -> cobb_topics
+ [Not yet.]
    "Then I'll split another log. The house has never been so warm."
    -> cobb_topics

== cobb_praetory_active ==
"North from the Hospice, then east along the rim to the Praetory. The Barracks Chapel's at the back. I'll let the chain down. You break the lamp."
-> cobb_topics

== cobb_lamp ==
"Big as a cauldron. Pale iron, on a chain over the altar, and a light in it like the cracks have at night."
"Up on its chain, you can't reach it, and the guard round it won't stay down. Give me a little while at the door with the key. When it comes down, the guard close in round it, and any of them standing close takes a share of what you give the lamp. Pull them off it, then hit it."
-> cobb_topics

== cobb_praetory_turnin ==
You tell Cobb about the Praetory: the Watch Gate with the guard at their posts in the ice, the Guard Hall, the Mess with the bowls still on the tables, and the Barracks Chapel, where the chain came down at his key and the lamp burned on the flagstones with its guard round it. When it broke, the guard lay down where they stood, all through the house. # quest: turnin ch6_the_praetory
He turns the key on its ring for a while.
"Watch relieved." He clears his throat. "That's the guard's word for it. Mine's: good. They can lie down now."
{ frag_heights_chain_plate == 1: You show him the plate off the lamp's chain, and the small C scratched beside the word serjeant. "That'll be him. We were always Cobbs. My dad scratched a C on the woodshed. I did one on the bell. Don't tell the prior." }
{ frag_heights_watch_book == 1: You tell him about the watch-book, and the last lines under the last watch: lamp out, guard down, gone for help. "That's him too. He went for help, and got as far as here, and stayed. It took its time coming. Still. It came." }
"And the Praetor's Door at the back of the chapel stands open now. That's the Empress's house through there. The keys stop at that door. The family never had one for it."
-> cobb_topics

// ── Act VI, chapter 5: Into Her Hand (content/quests/ch6_the_glass_keep.json): his to give and take in. Through the
// Praetor's Door into the Glass Keep, the palace frozen; the Glass Legate (battle.js glass_legate, `attention`), and in the
// case at his belt, Aurelle's last letter (lore.js frag_heights_let_them, found as he falls; world doc §6, word for word) ──
== cobb_keep_offer ==
"The Empress's own house. The Glass Keep, the prior calls it, though it was stone, and the glass came after. My grandad's lot kept its door. Inside was her own guard, and her Legate over them."
"The family tells it the Legate held her hall with a case at his belt he never put down. Bound, like the rest, but an officer. The night watch saluted him going by, and he never looked round."
"Officer present. That's what they said to each other, passing his door. It meant: walk quieter."
"He'll be up, if the rest of the glassed are. The goatherd says there's a light in the Keep's windows at night, and it isn't a fire."
"Whatever the Cult shut in there, the Legate's holding it. I'd like to know what. I'd say the prior would, too, and the Cult, by the hurry they were in."
+ [We'll go through the door. #mark: quest]
    "Back to the chapel, and through the Praetor's Door at the back of it. The Keep's down the other side. Mind the floor. My grandad said it was polished like ice. It'll be ice now." # quest: accept ch6_the_glass_keep
    { boss_glass_legate == 1: "You've been through already? Then you've got what he was holding. Out with it." }
    -> cobb_topics
+ [Not yet.]
    "Then I'll stack. It's a good woodpile, this. Nobody's ever said so, but it is."
    -> cobb_topics

== cobb_keep_active ==
"The Praetor's Door at the back of the chapel, and down into the Keep, to the Legate's hall. When he calls his guard to attention, they can't be touched. Go for him while they're standing still."
-> cobb_topics

== cobb_keep_turnin ==
You tell Cobb about the Glass Keep: the court drifted with snow, the hall of plaques with a name for every one of her guard, the Empress's study with the ink frozen in the well, the long gallery gone to glass, and the Legate in his hall, glass at every joint, calling his guard to attention until he fell. Then he held out the case at his belt. It was addressed to the Lady Livia. # quest: turnin ch6_the_glass_keep
"Livia." He wipes his hands on his apron, and holds them out, and takes them back. "No. You read it me. I read slow, and I'd rather hear it once properly."
You read it to him: "I was a Voice before I was an Empress. Tonight I sang the last verse. It took my voice, as it was always going to. Forgive me. They will call it the Fall. Let them." It's signed with an A.
Cobb sits down on the chopping block.
"So it didn't go out. She put it out." He looks at the keys in his lap. "Since the Fall we've all said the flame failed. My dad said it. I've said it to the novices."
"The Cult took a young man up the Stair. They didn't carry him all that way for his company. If he's what you say he is, he's got the whole song. The last verse with it, same as she had."
"And up at the Throne they're lighting it again." He stands up. "Take that to the prior. Now, not after supper. He'll want to read it sitting down, and then he'll want to stand up."
-> cobb_topics

// ── after the finale: Lucan, a lay brother of the house now, the Stair his ──
== cobb_luke ==
"Lay brother's work, same as mine. I showed him the woodpile, the roof and the goats. He took the Stair. Nobody showed him that."
"He doesn't talk, so I talk for both of us. The prior says he's never heard me so cheerful. I've put Luke down for the woodpile Thursdays. He nodded. I'm taking that as yes."
"He swings an axe like a man who's had lessons. Very pretty. Hits the block every time. We're working on it."
-> cobb_topics

// ── about him and the keys ──
== cobb_grandad ==
"Serjeant of the night, at the Praetory. The guard was bound, so it never slept and never ate and never asked for leave. But somebody still had to keep the book and the keys, and that wants a man who can write. That was him."
"The night the flame went out, the guard dropped where they stood, all at once, like an armful of kindling let go. He wrote it in the book, locked up behind him, and walked down here for help. There wasn't any. So he stayed, and split wood. We've been splitting it since."
-> cobb_topics

== cobb_keys ==
He lifts the ring and goes round it with his thumb. "Watch Gate. Guard Hall. Armoury. Mess. Chapel. That one's the chapel's poor box. And the chain."
The chain key is the smallest on the ring, and the only one that's bright.
"My dad gave me the ring when I could lift it. I was nine. It took both hands. The prior says I could hang them on a nail now. I say they're Praetory keys, and they go where the serjeant goes."
-> cobb_topics

== cobb_bye ==
{&"Off you go. Mind the bridge, the prior will say. I'll say mind the goats."|Cobb has gone back to the woodpile.|"All posts kept. That means I'll be here."}
-> END
