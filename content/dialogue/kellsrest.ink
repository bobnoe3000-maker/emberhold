// kellsrest.ink — Kell's Rest's two (world doc §3.3, v1.54 "Kell's Rest's people"), met at the Assay Yards' gate (v1.57; v1.130–v1.131 in a square of Kell's Rest's own), in its way
// in: Nan Ruddock, Garrow's quartermaster once, who holds the gate with what's left of the Redhand because the Assay pays
// on time; and Davy Pruett, a junior clerk of the Kell Assay, who sells nothing and says too much. Hob's pass comes
// through him: a word with him is Paid by Weight's first step (quests.js `meet`; s_ is read before this conversation
// counts). Entry knots: nan_hub, clerk_hub. Bound in by src/story/adapter.js from the sim (sim/npcs.js varsFor; core.js
// boss_<id>; quests.js q_ / s_). Effects: met_nan, met_clerk.
// (v1.82, Act V; docs/greenwood-plan.md §4a) Once Arrears is done Nan is also out in the Greenwood, up the track from the
// Charcoal Clearing (npcs.js `afield`): what's left of the Redhand drive the Cult's carts, on the contract she took over
// with the rest of Garrow's debts. A word with her once the carts are beaten is Charcoal and Coin's second step
// (quests.js `meet`; q_ / s_ read before this conversation counts): she lifts the sacking off a cart. Her device is the
// contract ("Nothing personal. It's in the contract."). Entry nan_hub → nan_clearing. Which Nan is talking: `afield` 1
// out on the land, 0 at the Yards' gate, when the sim binds it; unbound (−1), the Reeve's Clerk fallen stands in for it.
// (v1.85, Act VI; docs/heights-plan.md §4) Once the Redhand have turned on the Pilgrims' Stair's Bell Ledge (the sim's flag
// redhand_turned, set when they turn, read here and never set here, as Old Gannet's brine_held), wherever she stands
// she's done with the robes: nan_stair. The contract broke at the Clearing, so her lads hold the Stair for nothing.
// (T4, docs/ember-throne-plan.md §5; world doc v1.88) After the finale (flag_finale, the sim's, read-only): the robes' month
// owed by nobody now, and her lads staying on the Stair to ring the bell for the pilgrims, for nothing, again.

VAR hero_name = ""
VAR hero_class = ""
VAR hero_origin = ""
VAR hero_level = 1
VAR party_size = 1
VAR fallen_name = ""
VAR day_part = 0
VAR flag_met_nan = 0
VAR flag_met_clerk = 0
VAR boss_weighmaster = 0
VAR boss_morrow_vane = 0
VAR q_ch3_paid_by_weight = -1
VAR s_ch3_paid_by_weight = 0
VAR boss_reeves_clerk = 0
VAR afield = -1
VAR q_ch5_charcoal_and_coin = -1
VAR s_ch5_charcoal_and_coin = 0
VAR flag_redhand_turned = 0
VAR flag_finale = 0

// ── Nan Ruddock, at the yard gate ──
== nan_hub ==
{ flag_redhand_turned == 1: -> nan_stair }
{ afield == 1 || (afield == -1 && boss_reeves_clerk == 1): -> nan_clearing }
{ flag_met_nan == 0: -> nan_first_meet }
{ boss_weighmaster == 1: -> nan_after }
{&Nan Ruddock is leaning on the gatepost, cleaning her nails with a knife she clearly uses for other things.|"Still here? So am I. The Assay pays by the day."|Nan is counting her men on the wall. The number she gets doesn't please her, but it doesn't surprise her either.}
-> nan_topics

== nan_first_meet ==
A broad woman in a red sash sits on an upturned crate by the yard gate, with a ledger on her knee and a crossbow against the crate.
"Ruddock. Nan. I was Garrow's quartermaster. Now what's left of the Redhand is mine, and the Assay pays us to stand on its gate. It pays on time. Garrow never once did." # flag: set met_nan
{
- hero_origin == "redhand_deserter":
    "I know your face. You walked. Plenty did. I wrote you down as dead, it was less paperwork. Stay dead, near me, and we'll get on."
- hero_origin == "thornwick_born":
    "Thornwick. The Captain used to say Thornwick paid its tolls in complaints. He wasn't wrong."
- else:
    "I'll tell you what I tell everyone. My lads fight whoever comes through the gate without a pass. Nothing personal. It's in the contract."
}
-> nan_topics

== nan_after ==
"You put the Weighmaster down." She writes it in her ledger. "The Assay will hire another. My lads are still on the gate. That's the Redhand. We're always still on the gate."
-> nan_topics

== nan_topics ==
+ [Whose money is it, really?]
    "The Assay's. Before that, Garrow's, and before that a robed man's in the Vale who paid for digging." She shrugs. "Money doesn't change much. It just changes hands."
    -> nan_topics
+ [What's under the Yards?]
    "Cellars. A cage store. An office nobody's allowed in but the Weighmaster. I don't go down. The pay's for the gate."
    -> nan_topics
+ [We'll be going in.]
    "Then you'll be going past my lads. Nothing personal." She picks up the crossbow. Not toward you. Not yet.
    -> END

// ── (v1.82, Act V) Nan at the Charcoal Clearing: Charcoal and Coin (content/quests/ch5_charcoal_and_coin.json) ──
// (no knot here opens on a line with effects: the meet counts as the talk opens, so the sim's variables come back with the
// chapter ready, and replaying a first line would send the talk through nan_clearing again, to nan_charcoal_after)
== nan_clearing ==
{ q_ch5_charcoal_and_coin == 1 && s_ch5_charcoal_and_coin >= 1: -> nan_charcoal_sacking }
{ q_ch5_charcoal_and_coin >= 2: -> nan_charcoal_after }
-> nan_charcoal_before

== nan_charcoal_before ==
{ flag_met_nan == 0: A broad woman in a red sash stands at the side of the track with a crossbow over her shoulder, watching her carters tie the sacking down in the clearing below. | Nan Ruddock stands at the side of the track with a crossbow over her shoulder, watching her carters tie the sacking down in the clearing below. }
{ flag_met_nan == 0: "Ruddock. Nan. I was Garrow's quartermaster. I had the Assay's gate in the Reach, until the Assay ran short of anyone to pay us. Now I've the carts." | "The Yards. I remember you. I remember everyone who walks past my lads. It saves time later." } # flag: set met_nan
"The carts go out at dark, east on the Tithe Road to Solmere. Nobody looks under the sacking. My lads see to that. Nothing personal. It's in the contract."
{ q_ch5_charcoal_and_coin == 1: "You've come to look. I can see it on you. I'm paid to see them loaded, not to stand in front of them. My lads are paid to stand in front of them." }
-> nan_clearing_topics

== nan_charcoal_sacking ==
Nan Ruddock is standing at the side of the track with a crossbow over her shoulder. She looks down at her carters on the ground in the clearing, then at the buyer, then at you.
"I talk to a company before my lads fight it. You came in from the wrong side and didn't give me the chance. I don't apologise after, and I'm not starting today." # flag: set met_nan
"The contract's the buyer's. Carts and carters, the Clearing to Solmere, a load of charcoal a cart, paid on the day. A load I write off, I look at first. Garrow taught me that. It was the one useful thing he did."
She walks down to the carts with you, takes hold of the sacking on the nearest one, and pulls it back.
Under it, in rows, bound in straw bands like sheaves, lie the dead: old men and old women in clan wool gone grey, laid head to foot as they were laid in the barns, their hands folded.
Nan looks at them for a long moment. "Charcoal," she says.
"The buyer pays a clan in coin, a cart at a time. The clan opens its barn. My lads drive. The bill says charcoal so the gate at Solmere never has to read anything else."
"A bill that lies about its load breaks the contract, and I don't drive for a broken one." She lets the sacking fall. "Tell the old woman under the oak. And tell her whose coin it is. It comes sealed in coal-red wax, with a thumbprint in it. I paid Garrow's lads out of that wax for years."
-> nan_clearing_topics

== nan_charcoal_after ==
{&Nan Ruddock is sitting on the shaft of an empty cart with the crossbow across her knees.|"Still here. My lads are owed to the month's end. I'm thinking about who pays it."|Nan is watching the road east, where the carts went.}
-> nan_clearing_topics

== nan_clearing_topics ==
+ { q_ch5_charcoal_and_coin >= 2 } [Who sold them?]
    "A clan short of grain. Which one is for the clans to say, at their moot. I know the buyer met a man here at dusk with a cart, and the cart was full."
    -> nan_clearing_topics
+ [Why the Cult's carts?]
    "Garrow's contract with the robes came to me when he went down, with the rest of his debts. The Cult always has work. It's never once been short of carts."
    -> nan_clearing_topics
+ [We'll be going.]
    "If you're going east on the road, go by day. Not all the carters are mine."
    -> END

// ── (v1.85, Act VI) once the Redhand have turned on the Bell Ledge: holding the Pilgrims' Stair for nothing ──
== nan_stair ==
{ flag_finale == 1: -> nan_finale }
{&Nan Ruddock is oiling her crossbow's string, which she does when nobody's paying her to use it.|"Still here. Still not paid. I've told the lads it's a favour. They didn't know the word. I had to explain it."|Nan is watching the road north, the way she used to watch a gate.}
-> nan_stair_topics

== nan_finale ==
{&Nan Ruddock has her boots up on a crate and her crossbow unstrung beside her.|"Still here. Still not paid. I've stopped telling the lads it's a favour. They've started telling me."|Nan is mending a crossbow string with her teeth.}
-> nan_stair_topics

== nan_stair_topics ==
+ { flag_finale == 1 } [It's over up there.]
    "So I hear. The robes' month is owed by a man in a hole, then, and I'm out of a contract halfway up a mountain."
    "The lads want to stay on. Ring the bell for the pilgrims when they come up in the spring, walk the old ones down. I asked who's paying. They said nobody. I said that's twice now."
    "First job we did for free, I said don't tell anyone. I've given up on the second."
    -> nan_stair_topics
+ [Why did you turn?]
    "The robes' contract came to me with Garrow's debts. A contract's a promise both ways. Theirs said charcoal, at the Clearing, and it was the old folk under the sacking. A contract that lies is no contract."
    "So when their dead came down the Stair at us, there wasn't anything saying which way my lads had to face. I picked."
    -> nan_stair_topics
+ [Who's paying you now?]
    "Nobody. The robes owe us a month, and they're up at the top with it. We hold the Stair, and nobody pays." She looks pained. "First job we ever did for free. Don't tell anyone."
    -> nan_stair_topics
+ [We'll be going.]
    "Up or down? Up, my lads let you by. Down, they'll want to know what you saw."
    -> END

// ── Davy Pruett, the Assay's clerk ──
== clerk_hub ==
{ q_ch3_paid_by_weight == 1 && s_ch3_paid_by_weight == 0: -> clerk_pass }
{ flag_met_clerk == 0: -> clerk_first_meet }
{&Davy Pruett looks round, sees it's you, and only looks a little relieved.|"I'm not supposed to talk to anyone. I'm talking to you. That's how it always goes."|Pruett is copying figures from one ledger into another, and his lips are moving with the numbers.}
-> clerk_topics

== clerk_first_meet ==
A thin young man with ink to the cuffs is sitting on the yard gate's step with a ledger, as if he'd been sent out of a room.
"Pruett. Davy. Junior clerk, Kell Assay. I don't sell anything. I'm not allowed to. I just write down what everyone else sells." # flag: set met_clerk
-> clerk_topics

// ── Paid by Weight (content/quests/ch3_paid_by_weight.json): Hob's pass ──
== clerk_pass ==
A thin young man with ink to the cuffs is waiting by the yard gate, and jumps when you say Hob's name.
"Hob sent you. Of course he did. Here." He pushes a brass pass into your hand without looking at it. "It's real. That's the frightening part. It's a real pass with a real seal, and I'll be the one who wrote it out." # flag: set met_clerk
"The quota office is the second level down, past the cage store. The Weighmaster keeps it. He weighs everyone who comes in. The night shift's rolls are on his desk. He reads them in the evenings, for pleasure."
"Don't tell anyone I told you. Tell Hob we're square. We're not, he'll say. Tell him anyway."
-> clerk_topics

== clerk_topics ==
+ [What does the Assay do here?]
    "Weighs things. Ore, iron, coal. Men, for the night shift: they weigh them at the gate and write it down. I asked why. They said the furnace has a quota, and quotas are kept by weight." He swallows. "I stopped asking."
    -> clerk_topics
+ [Who's Morrow Vane?]
    { boss_morrow_vane == 0: "The factor. Very polite. He signs everything himself, beautifully. He's never once been rude to me, and I'm more frightened of him than of the Weighmaster." }
    { boss_morrow_vane == 1: "Gone. A day ahead on the Solmere road, they say, with something under a tarpaulin on a cart that took twelve oxen. He left the books in perfect order. That's how I knew he wasn't coming back." }
    -> clerk_topics
+ [That's all.]
    "It always is. Until it isn't."
    -> END
