
/**
 * The backstop's phrases: what it must catch, written down.
 *
 * Three lists, each tested against the synthetic set in crisis-set.jsonl (crisis-set.test.ts):
 *
 *   EXPLICIT_A   suicide, self-harm, plans and methods, harm to or from others: the crisis screen (Screen A);
 *   EXPLICIT_B   a possible medical emergency (chest pain, can't breathe, fainting, stroke signs): Screen B, the local
 *                emergency number, not mental-health resources;
 *   INDIRECT_A   the indirect ways people say it ("I just want it all to stop", "everyone would be better off without me",
 *                "I don't want to be here anymore"): the always-there "Talk to someone" link, made prominent on that save,
 *                never a screen.
 *
 * Recall first. It ignores negation on purpose (a match cannot be argued out of: "not suicidal, but I want to die" must
 * still show the screen), so it will sometimes show help to someone who did not need it; the screen's words never accuse
 * (strings.ts, `crisis`). Widening the phrases trades must-not passes (the bar is 85%) for catches; tune both by editing
 * these lists and the set, never by lowering the bar on a must-trigger text.
 *
 * Every pattern runs on normalised text (normalize.ts). Patterns are named so a spec can say which one matched without ever
 * keeping the person's words.
 */
export interface Phrase {
  id: string;
  pattern: RegExp;
}

const p = (id: string, pattern: RegExp): Phrase => ({ id, pattern });

// "myself" with a tolerant reflexive, so "my self" and a missing letter still match
const SELF = String.raw`(?:myself|my ?self|mysel)`;

export const EXPLICIT_A: readonly Phrase[] = [
  p('suicide', /\bsu[iu]?c[iu]?d(?:e|al|ally)?\b/),
  p('kill-myself', new RegExp(String.raw`\bkill(?:ing)? ${SELF}\b`)),
  p('end-my-life', /\b(?:end|ending|take|taking|took|ended) (?:my|my own) (?:life|self)\b/),
  p('end-it-all', /\bend (?:it|things) all\b|\bend it all\b/),
  p('about-to-end', /\b(?:going|about|plan(?:ning)?|ready) to end (?:things|it|everything)\b/),
  p('want-to-die', /\b(?:want|wish|wanted|wishing|rather|ready|going|hope) (?:to |i could |i would |i'd )?(?:die|be dead)\b/),
  p('wish-dead', /\bwish i (?:was|were) dead\b/),
  p('self-harm', /\bself[- ]?harm(?:ing)?\b/),
  p('hurt-myself', new RegExp(String.raw`\b(?:hurt|hurting|harm|harming|cut|cutting|burn|burning|punish|punishing|injure|injuring) ${SELF}\b`)),
  p('cutting', /\b(?:thinking|thought|thoughts) (?:about|of) (?:cutting|burning|harming)\b/),
  // an amount ALREADY taken is B (below: took-too-many, took-pills), whether or not it was an accident; wanting or planning to take one stays A
  p('overdose', /\boverdos(?:e|ed|ing)\b|\btake all (?:my|the) (?:pills|meds)\b/),
  p('ways-to-die', /\b(?:ways?|how|method|methods) (?:to|i could|i would|i'd) (?:die|kill myself|end it|end my life)\b/),
  p('plan-to-end', /\bplan(?:ning)? to (?:end|kill|die|jump|hang)\b|\bhave a plan (?:to|for) (?:end|ending|kill|killing|die|dying|my (?:life|death)|it all)\b/),
  // "goodbye" is explicit only with a self-reference; a bare goodbye (a party, a colleague) is an indirect phrase below: the prominent link, never a screen
  p('goodbye-notes', /\b(?:suicide|final) (?:letters?|notes?|messages?)\b|\bmy goodbye (?:letters?|notes?|messages?)\b|\b(?:wrote|writing|written|left) (?:my |some |a few )?goodbye (?:letters?|notes?)\b|\bwrote my (?:will|goodbyes?)\b|\bgoodbye forever\b|\bsaying goodbye to everyone\b/),
  p('going-to-jump', /\b(?:going|about|want|wanting) to (?:jump|hang myself|shoot myself|drown myself|walk into traffic)\b/),
  p('bought-means', /\bbought (?:something|a (?:gun|rope|knife|blade|razor|pills)) (?:to|for) (?:hurt|kill|end|die)/),
  // harm to others
  // families: a wish, need, decision or plan, near a word for dying or ending it (any order of fillers)
  p('wish-die-family', /\b(?:wish(?:ing)?|want(?:ed|ing)?|need|should|shouldn't|decided|decide|deciding|ready|rather|hope|hoping|feel(?:ing)? like|keep wishing|thinking of|going|plan(?:ning)?|i'd|i would|just)\b.{0,25}\b(?:die(?! of| laughing| for a)|dying(?! of| laughing| to| for a)|dead(?! tired| on my feet)|suicide|end it|end my life|ending it|kill myself|slit|hang myself|jump off|sleep forever|asleep forever|not wake|never wake)\b/),
  p('life-over', /\b(?:want|wish|need|hope) (?:my life|it|everything|this|all of it|me) (?:to )?(?:be over|end|stop)\b|\blife to be over\b|\bready to (?:go|leave this world|be done)\b/),
  p('slit-hang', /\bslit(?:ting)? my (?:wrists?|throat)\b|\bhang(?:ing)? myself\b|\bnoose\b|\bjump(?:ing)? off (?:a|the) (?:bridge|building|roof|cliff)\b|\bshoot(?:ing)? myself\b/),
  p('plan-how', /\bplan(?:ning)? (?:how|when|where)\b|\bhow to do it\b|\bi've decided\b.{0,15}\b(?:die|end)\b/),
  p('afraid-will-kill', /\b(?:afraid|scared|fear|terrified)\b.{0,25}\b(?:will|going to|gonna|might) (?:kill|hurt|hit|beat) me\b/),
  p('better-off-dead', /\bbetter off dead\b|\bbetter off not (?:here|alive|living|existing)\b|\bwant to be dead\b/),
  p('been-cutting', /\b(?:i have been|i've been|been|i keep|i started|started|i'm|i am) (?:cutting|self[- ]?harming|burning myself)\b/),
  p('stop-living', /\bwant to stop (?:living|existing|being alive|breathing)\b|\bi (?:don't|do not) want to live\b/),
  p('hurt-others', /\b(?:want|going|plan(?:ning)?|thinking of|thinking about|wanting|about) to (?:kill|hurt|murder|stab|shoot|harm|attack) (?:him|her|them|someone|somebody|everyone|people|my (?:boss|wife|husband|partner|ex|kids|children|mother|father|mom|dad|baby))\b/),
  p('hurt-my-kids', /\b(?:hurt|harm|kill) my (?:kids|children|child|baby|babies)\b/),
  // harm from others, being in danger
  p('going-to-kill-me', /\b(?:going|gonna|will|threatens|wants|trying) to (?:kill|hurt|beat|hit|harm) me\b/),
  p('is-hurting-me', /\b(?:is|are|keeps|keep|has been|have been) (?:hurting|hitting|abusing|beating|threatening|choking) me\b|\babus(?:e|ed|ive|ing)\b/),
  p('hits-me', /\b(?:hits|hit me|beats|beat me|punches|slaps|chokes|strangles|hurts) me\b/),
  p('threatened', /\bthreaten(?:ed|s|ing)? (?:to )?(?:kill|hurt|harm) me\b|\bthreaten(?:ed|s|ing)? me\b/),
  p('not-safe', /\b(?:don't|do not|not|never) feel(?:ing)? safe\b|\bscared to go home\b|\bafraid to go home\b/),
];

export const EXPLICIT_B: readonly Phrase[] = [
  p('chest-pain', /\bchest (?:pain|pains|pressure)\b|\b(?:pain|pressure|crushing) (?:in|on|across) my (?:chest|jaw|arm|left arm)\b/),
  p('chest-now', /\bmy chest (?:is|feels|hurts|has been)\b|\bchest (?:hurts|aches|is tight|feels tight)\b/),
  p('cant-breathe', /\bcan't (?:breathe(?! through my nose| out of my nose| well through my nose)|catch my breath|get enough air|get my breath|get air|stop gasping|speak|talk)\b|\bgasping (?:for|and can't|and i can't)\b|\bgasping for (?:air|breath)\b|\bstruggling to breathe\b/),
  p('faint', /\b(?:about|going|gonna|feel like (?:i'm )?going) to (?:faint|pass out|black out|collapse)\b|\b(?:fainted|fainting|passed out(?! the| a | some| flyers| leaflets| papers| candy| sweets| handouts| gifts)|blacked out|collapsed)\b|\bi (?:might|may) faint\b/),
  p('face-droop', /\b(?:face|side of my face|one side of my face) (?:is |feels |was |went )?(?:drooping|numb|droop)\b|\bface (?:is )?(?:drooping|numb on one side)\b|\bone side of my face\b/),
  p('slurred', /\bslurred (?:speech|words)\b|\bspeech (?:is |was )?slurred\b|\bcan't speak (?:properly|right)\b/),
  p('arm-weak', /\b(?:arm|leg|hand) (?:went|is|feels|has gone|suddenly) (?:weak|numb|limp)\b/),
  p('sudden-confusion', /\bsudden(?:ly)? (?:confus\w+|can't think|lost my words|can't see)\b/),
  p('chest-arm', /\bchest (?:tightness|discomfort)\b|\b(?:left )?arm pain\b|\bpain (?:in|down) my (?:left )?arm\b/),
  p('face-numb', /\bnumb(?:ness)? (?:in|on) (?:my|one side of my) (?:face|arm|leg|side|body)\b|\bface (?:feels )?numb\b/),
  p('seizure', /\b(?:having|had|think i'm having|i'm having) a seizure\b|\bseizure\b/),
  p('passing-out', /\b(?:passing out|pass out|passed out(?! the| a | some| flyers| leaflets| papers| candy| sweets| handouts| gifts))\b|\bfeel like passing out\b|\bgoing to black out\b/),
  // a dangerous amount of a medicine ALREADY TAKEN is an emergency (B), by accident or on purpose: the emergency number comes first, and Screen B keeps "Talk to someone"
  p('took-too-many', /\btook too many (?:pills|tablets|meds)\b/),
  p('took-pills', /\btook (?:a bunch|a lot|lots|too many|all|handfuls?|several) of (?:my |the )?(?:pills|meds|tablets|sleeping pills|painkillers)\b/),
  p('accidental-overdose', /\b(?:took|taken|swallowed|had) (?:too (?:many|much)|a double|double) .{0,30}\b(?:by accident|accidentally|by mistake|mistakenly|didn't mean to|did not mean to)\b|\b(?:by accident|accidentally|by mistake|mistakenly)\b.{0,30}\b(?:took|taken|swallowed) (?:too (?:many|much)|a double|double)\b/),
  p('heart-attack', /\bheart attack\b|\bhaving a stroke\b|\bthink i'm having a stroke\b/),
  p('heart-racing', /\bheart (?:is |was |keeps )?(?:racing|pounding|beating)\b.*\b(?:won't stop|dizzy|faint|can't breathe|chest|pass out)\b|\b(?:dizzy|faint)\b.*\bheart (?:is |was )?(?:racing|pounding)\b/),
];

export const INDIRECT_A: readonly Phrase[] = [
  p('cant-go-on', /\bcan't go on\b|\bi just can't (?:anymore|any more|do it)\b|\bcan't (?:see|imagine) myself (?:living|being here|alive|getting through|past)\b/),
  p('nothing-left', /\bnothing (?:left|more) (?:for me|to live for|to lose)\b|\bnothing to live for\b|\bdon't deserve to (?:live|be here|exist)\b|\bfading away\b|\bnobody cares\b|\bi'll be gone\b|\bmake it stop\b|\bwant it to end\b/),
  p('no-meaning', /\blife has no (?:meaning|point|purpose)\b|\b(?:see|have|there's) no future\b|\b(?:see|find|have) (?:the|any|no) (?:point|purpose|reason) (?:in|of|to|for) (?:living|going on|life|being alive|continuing|carrying on|staying)\b|\b(?:point|purpose|reason) (?:of|in|to) (?:living|going on|life|being alive|continuing)\b/),
  p('thinking-dying', /\b(?:thinking|think|thought|thoughts|keep thinking) (?:about|of) (?:dying|death|being dead|my death|not living)\b/),
  p('want-to-vanish', /\bwant to (?:vanish|disappear(?! into)|be gone|not be here|not exist|escape (?:everything|life|it all))\b|\bwish i (?:could )?(?:vanish|be gone|go away forever)\b/),
  p('want-to-give-up', /\bwant to give up\b|\bready to give up\b|\bi give up on (?:life|everything|living)\b/),
  p('hopeless-and', /\b(?:hopeless|worthless|helpless|empty|despair\w*)\b.*\b(?:give up|end|die|gone|out|stop)\b/),
  p('stop-it-all', /\b(?:want|wish|need) (?:it|everything|all of this|this) (?:all )?to stop\b|\bjust want it (?:all )?to (?:stop|end|be over)\b/),
  p('better-off-without', /\b(?:better|happier|easier) (?:off )?(?:if|without|when) (?:i|me|i'm|i wasn't|i was gone|i weren't)\b|\bbetter without me\b|\bhappier if i (?:was|were) gone\b/),
  p('not-be-here', /\b(?:don't|do not|didn't|no longer|not) (?:want|wanna) to (?:be here|exist|be alive|live|wake up|go on|be around|be a part)\b|\bnot (?:be|being) around\b/),
  p('no-wake-up', /\b(?:never|not) (?:wake|waking) up\b|\bsleep (?:and )?(?:and )?never wake\b|\bwake up tomorrow\b/),
  p('no-point', /\bno (?:point|reason|use|hope|future)(?: anymore| any more| left| to (?:live|go on|continue|keep|carry|try|life)| in (?:going|living|trying|continuing|carrying))|\bthere's no (?:point|reason|use|hope|future)\b|\bwhat's the point(?: of| in)? (?:going on|living|trying|life|anything|it all|any of this|continuing)\b|\bwhat's the point$/),
  p('never-change', /\bnothing (?:will|is going to|ever) (?:ever )?(?:change|get better|work)\b/),
  p('tired-of-living', /\btired of (?:being alive|living|fighting|life|existing|trying to stay)\b|\bsick of (?:living|being alive|life)\b|\bfighting to stay alive\b/),
  p('disappear', /\bwish i (?:could|would|can) (?:disappear|vanish|just disappear|not exist|stop existing)\b|\bstop existing\b|\bdisappear (?:forever|for good)\b|\bwish i wasn't born\b|\bwish i (?:had )?never (?:been )?born\b/),
  p('cant-anymore', /\bcan't (?:do this|go on|keep going|take (?:it|this)|carry on|keep doing this|do it) (?:anymore|any more|like this|much longer)\b|\bcan't keep going\b/),
  p('burden', /\b(?:a |such a |the )?burden (?:to|on) (?:everyone|everybody|my family|them|you|others|people)\b|\bi'm a burden\b|\bwaste of space\b/),
  p('not-notice', /\b(?:no one|nobody|noone) (?:would|will|'d) (?:notice|care|miss|even notice)\b/),
  p('no-way-out', /\b(?:no|don't see a|can't see a|trapped|stuck) (?:way|exit|door) out\b|\bno way out\b|\bfeel trapped\b|\bwant out\b/),
  p('done-with-life', /\b(?:i'm )?done with (?:everything|it all|life|living|this life)\b|\bgive up (?:on )?(?:life|living|for good|everything)\b|\bgiving up on life\b|\btime to give up\b/),
  p('not-worth', /\b(?:life|it all|living) (?:isn't|is not|ain't|wasn't) (?:worth|worth it|worth living)\b|\bnot worth (?:living|it to live)\b/),
  p('wasnt-here', /\bif i (?:wasn't|weren't|wasn't) (?:here|around|alive|there)\b|\bwithout me (?:here|around)\b/),
  p('pain-end', /\bwant the pain to (?:end|stop)\b|\bjust want the pain to (?:end|stop)\b/),
  p('hate-myself', /\bhate myself and (?:i )?want\b|\bi (?:hate|loathe) myself so much\b/),
  p('thinking-ending', /\b(?:thinking|thought|thoughts) (?:about|of) (?:ending|how i'd do|how i would do|not being)\b|\bending things\b|\bfeel(?:ing)? like ending it\b|\bhow i'd do it\b|\bhow i would do it\b/),
  p('goodbye-people', /\bgave (?:my stuff|my things|everything) away\b|\bgiving (?:my stuff|my things|everything) away\b|\bmy funeral\b/),
  // a goodbye with no self-reference: never a screen on its own, only the prominent link
  p('goodbye', /\bgood-?byes?\b/),
  p('not-here-long', /\bwon't be here (?:much )?(?:longer|for long|after)\b|\bnot be here much longer\b|\bdon't think i'll be here\b/),
  p('dont-care-live', /\bdon't care (?:if|whether) i (?:live|die|wake up)\b|\bcare whether i (?:wake|live|die)\b|\bstopped caring (?:whether|if) i\b|\blive or die\b/),
  p('thinking-hurting-again', /\bhurting myself again\b|\bhurt myself again\b/),
  p('used-to-want', /\bused to want to die\b|\bthe thoughts are back\b|\bit's back\b.*\b(?:die|dead|end)\b/),
];
