/**
 * Affectful's own phrase lists, one per area, run by affect-kit/text's phraseListClassifier.
 * Tuned on eval/ DEV notes only; nobody reads test
 * notes while writing them. Bump LISTS_VERSION with any change: counts and grades are kept per version.
 * An area is suggested only once its list meets the shared bar on the held-out notes (eval/report.md).
 */
import type { PhraseList } from 'affect-kit/text';
import type { Area } from './areas.ts';

export const LISTS_VERSION = 'affectful-v3';

/** What the note says is not the point, taken out for every area first ("nothing to do with work"). */
export const SET_ASIDES: readonly string[] = [
	"nothing to do with (?:the |my |her |his |their |our )?[\\p{L}'-]+",
	"(?:not|wasn't|wasnt|isn't|isnt) (?:about|because of|down to) (?:the |my |her |his |their |our )?[\\p{L}'-]+",
	"(?:the |my |her |his |their |our )?[\\p{L}'-]+ (?:was|is|were|are) (?:fine|ok|okay|grand|alright|all right)",
];

/** Anchor groups (specific ones first) and exceptions, per area. Areas with no list are picked by hand. */
export const LISTS: Readonly<Partial<Record<Area, PhraseList>>> = {
	"work": {
		anchors: [
			"my work|at work|work email|work wife|off work|back to work",
			"boss|manager|colleagues?|co-?workers?|the team|whole team|my team",
			"meetings?|clients?|deadlines?|standup|stand-up",
			"jobs?|job offers?|handed in (?:her|his|my) notice|contract",
			"night shifts?|shifts?|on nights",
			"wfh|work from home|working from home|commute",
			"the ward|ward round|consultant|staff room|staff loo|taught period \\d",
			"deliveroo|day off|on the phones",
			"work|office|my desk|the rota|overtime|interview|promotion|appraisal|redundan(?:t|cy)|payroll",
			"presentation|presenting|invoices?|on call|on-call|conference|my clients|the salon|walk ins|walk-ins",
			"grading|marking (?:\\d+ )?(?:essays|books|papers|exams|scripts)|harvest|paddock|uber eats|deliveries|stops on the van|surge",
		],
		except: [
			"work out|worked out|working out|it worked|working on myself|months of work|before work|after work|shift at the food bank|food bank shift|residents meeting|parents meeting",
			"breath ?work|inner work|shadow work|work of art|work in progress|works? (?:for me|well|better|wonders)|work (?:on|at) (?:myself|my breath|my breathing|it)|house ?work|home ?work|school ?work",
			"(?:friend|friends|mate|mates|neighbour|neighbours|neighbor|neighbors|flatmate|housemate|colleague|colleagues)'?s? (?:shift|shifts|job|boss|work|meeting|manager|contract|interview)",
			"the real boss|who'?s boss|like a boss|bossed it|boss level|visa interview|office hours",
		],
	},
	"partner": {
		anchors: [
			"wife|wifes|wife's|husband|husbands|husband's|boyfriend|girlfriend",
			"fianc[eé]e?|other half|my partner|missus|hubby|the wife|the husband|spouse|date night|our wedding|my wedding|engaged",
			"partner|partners|partner's|gf|bf|hubbys|wifey",
			"anniversary|proposed|honeymoon|moving in together|getting married",
			"taking a break from (?:us|each other|the relationship)|on a break",
		],
		except: [
			"partner in crime|work partner|work wife|dance partner|(?:sister|brother|mum|dad|friend)'?s partner|(?:his|her|their) partner",
			"business partners?|tennis partners?|running partners?|training partners?|lab partners?|sparring partners?|partners? in|partnership",
			// someone else's spouse, and partner as a rank or an organisation (affectful-v1)
			"(?:her|his|their|my (?:boss|manager|colleague|friend|sister|brother|mum|mom|dad)'?s?) (?:ex-?)?(?:husband|wife|boyfriend|girlfriend|bf|gf|fianc[eé]e?)",
			"made partner|partner (?:at|in) the firm|partner (?:organi[sz]ations?|firms?|companies|company|agency|agencies|charity|charities|schools?|brands?)",
		],
	},
	"family": {
		anchors: [
			"mum|mums|mum's|mom|moms|dad|dads|dad's|father|mother|parents|parents evening",
			"sister|sisters|sister's|brother|brothers|brother's|siblings?",
			"son|daughter|kids|kid|toddler|baby|twins|teething",
			"nan|nans|nan's|nana|grandad|grandads|grandma|granny|grandparents?",
			"aunt|aunts|aunt's|auntie|aunties|uncle|uncles|uncle's|cousin|cousins|cousin's|nephew|niece|in-laws",
			"whole family|my family|school pickup|school run|family",
			"mam|mammy|mummy|daddy|stepdad|stepmum|stepmom|grandson|granddaughter|grandkids|grandchildren|children|my boy|my girl|my lad|newborn|nursery",
			"gran|grans|gran's|grandmother|grandfather|ammi|amma|abba|appa|abuela|abuelo|nonna|nonno|oma|opa|nani|nana's|dadi|babys|baby's|\\d+ ?yo|\\d+ year old|first word|first steps|lunchboxes",
		],
		except: [
			"not my mums|dad jokes?|mother nature|baby steps|family friendly|work family|chosen family",
			"grandfather clock|family[- ]size|family pack|family room|\\p{L}+ family dentistry|family dentist(?:ry)?|family doctor|baby (?:spinach|carrots|tomatoes|potatoes|corn|leaf|leaves|gem)",
			"(?:is|are|were) (?:basically |like )?(?:a )?family|basically (?:my )?(?:a )?(?:sister|brother|mum|mom|dad|twin)|like a (?:sister|brother|mum|mom|dad|mother|father|second mum) to me",
			"the [\\p{L}]+'?s (?:son|daughter|kids?|baby|mum|dad|mother|father|sister|brother|parents)",
			"kids? in (?:my|the|her|his|their) (?:[\\p{L}\\p{N}]+ ){0,2}class|(?:my|the) class(?:room)?'?s? kids",
			"(?:friend|friends|mate|mates|neighbour|neighbours|neighbor|neighbors|flatmate|housemate|colleague|colleagues)'?s? (?:son|daughter|kids?|baby|toddler|mum|dad|mother|father|sister|brother|parents)",
		],
	},
	"sleep": {
		anchors: [
			"slept|insomnia|melatonin|jet ?lagg?(?:ed)?",
			"nap|naps|napped|napping|nodded off",
			"awake|kept me up|no sleep|my sleep|sleep day",
			"couldn'?t sleep|can'?t sleep",
			"early nights|up twice a night|(?:half|all) the night|all night",
			"snor(?:e|es|ed|ing)|overslept|lie-in|tossing and turning|blackout blinds|ear ?plugs|white noise|bedtime",
			"sleep|sleeping|asleep|woke|woke up|waking up|wakes me|went to bed|in bed by|bed at \\d+|nightmares?|bad dream",
			"snorer|pillow|stayed up (?:way |far |much )?(?:too )?late|stayed up till|up till \\d+|top bunk",
		],
		except: [
			"sleeping on it|sleep is great|fell asleep in it|woke up to the fact|wake-up call|wake up call|put to sleep|in my sleep|into (?:a|my|the) pillow|pillow talk",
			// affectful-v1
			"sleep on (?:it|that|this)|(?:wide )?awake to (?:the fact|it)|(?:was|is|been|what) (?:a |an |such a |an absolute |a total |a complete )?(?:absolute |total |complete )?nightmare",
			"(?:my |the )?(?:wife|husband|partner|bf|gf|boyfriend|girlfriend|dog|cat|kids?) (?:was |is |were |fast )?asleep",
		],
	},
	"fitness": {
		anchors: [
			"gym|parkrun|workout|work out|working out",
			"\\d+ ?k|marathon|triathlon|race",
			"swim|swim club|open water|bouldering|yoga|tai chi|pilates",
			"squats?|trainer|personal trainer|rugby|football|5-a-side|netball|hockey",
			"running buddy|running shoes|longest run|my run|a run|went running|walking group",
			"went for a run|morning run|evening run|long run|easy run|run club|running club|intervals|jog|jogging|cycled|cycling|bike ride|spin class|weights|lifting|deadlifts?|personal best|pb|training session",
			"\\d+ ?x ?\\d+|the track|kayak|kayaking|paddled|paddleboard|swam|lengths|five a side|scored (?:a goal|one|twice|a try)|ridge|switchback|summit|hiked|hiking|the bike|turbo trainer|peloton|let me run|can'?t run|couldn'?t run",
		],
		except: [
			"running late|ran for it|\\d+k a year|\\d+k salary|rat race|human race",
			"(?:\\p{L}+ )?marathon of|(?:tv|film|movie|netflix|series|binge|box ?set|who|potter|lotr|gaming|cleaning|baking|telly) marathon|as a (?:pt|personal trainer|trainer|coach|instructor|physio)|other peoples? (?:squats|workouts?|sessions)",
			"(?:work|works|worked|working) (?:it |this |that |things )?out (?:what|how|why|whether|if|where|when|who|which)|(?:trying|try|tried) to work (?:it |this |that |things )?out|(?:can't|cant|couldn't|couldnt) work (?:it |this |that )?out",
		],
	},
	"money": {
		anchors: [
			"rent|overdraft|payday|bills?|mortgage|remortgage|interest rates|deposit|portfolio|student loan",
			"quid|£ ?\\d+|\\d+ ?pounds|afford|budget|debt|savings|saving for|save up",
			"pay rise|an hour better|tax return|insurance|road tax|wallet|cancelled all the cards",
			"salary|wages|skint|bank account|credit card|loan|council tax|energy bill|expensive|cost of living|paycheck|pay ?cheque|spent \\d+|\\$ ?\\d+|\\d+ ?dollars|money",
			"taxes|bank app|bank balance|financial|unpaid|bonus|invoices?",
		],
		except: [
			"crypto|money where (?:my|your) mouth is|time is money|budget meeting|budget review|bank holiday",
		],
	},
	"travel": {
		anchors: [
			"flights?|airport|gate changed|boarding|jet ?lagg?(?:ed)?",
			"trip|honeymoon|holiday|hen do|stag do|weekend in",
			"booked",
			"drove (?:the|down|up|to)|road trip",
			"abroad|overseas|passport|suitcase|packing for|hotel|airbnb|ferry|cruise|time ?zone|layover|landed in|on the train to|train to [\\p{L}]+|back from (?:the |a |our )?(?:trip|holiday)",
			"packed for|visa|consulate|embassy|hostel|camping|campsite|weekend away|away for the weekend|wedding weekend|the train (?:down|up)|train (?:down|up) (?:on )?(?:friday|saturday|sunday|monday|tuesday|wednesday|thursday)",
		],
		except: [
			"holiday insurance|fight or flight|flight or fight|flight mode|boarding school|guilt trip|ego trip|power trip|weekend in bed",
			"trip down memory lane|school trip|trip form|field trip|train of thought|sofa is booked|fully booked|booked up|booked solid|drove (?:the kids|them|the boys|the girls) to",
			"booked (?:in |a |an |the |my )?(?:gp|doctor|doctors|appointment|dentist|physio|therapy|therapist|session|class|table|taxi|test|scan)",
		],
	},
	"weather": {
		anchors: [
			"rain|raining|rainy|drizzle|sleet|snow|snowing|hail|storm|stormy",
			"windy|the wind|headwind|gale",
			"sun came out|sunny|heatwave|\\d+ degrees|cold snap|frost|freezing",
			"froze shut|frozen solid|frozen pipes|pipes froze|froze over|frozen over|iced over|so cold (?:out|outside|today|tonight|this morning|the)",
			"climate march|fog|pollen",
			"sunshine|blue sk(?:y|ies)|thunder|lightning|humid|muggy|grey skies|dark by \\d|clocks went back|clocks change|bitterly cold|cold out|cold outside|so hot out|too hot to|hot day|scorching",
		],
		except: [
			"brain fog|under the weather|weathered|snow forecast|degrees in the water|water was \\d+ degrees|snowed under|perfect storm",
			"(?:storm|fog|rain|cloud) (?:in|inside) (?:my|her|his|their|your) (?:head|mind|brain|chest)|freezing (?:me|her|him|them|us) out",
			// affectful-v1
			"(?:a |the )?storm of|after the storm of|ray of sunshine|(?:warehouse|office|room|house|flat|apartment|train|bus|classroom|gym|church|hall) (?:was|is|is so|was so) freezing",
		],
	},
	"health": {
		anchors: [
			"gp|doctor|hospital|a&e|clinic|appointment|therapist|therapy",
			"symptoms|sick|ill|flu|covid|virus|migraine|headache|period pains|hot flushes",
			"hamstring|knee op|operation|surgery|injury|injured|physio|brain fog|under the weather|sniffly",
			"assessment came back|diagnosis|diagnosed|medication|meds",
			"sore throat|cough|fever|caught a cold|blood test|scan results|test results|nurse|dentist|prescription|antibiotics|ibuprofen|paracetamol|asthma|hay ?fever|allergy|allergies|chemo|cancer|concussion|sprained|stitches|back pain|chest pain|in pain",
			"inhaler|pharmacist|pharmacy|tested positive|testing positive|swabbing|lateral flow|(?:with|had|got|running) a temp|scratchy|coughing|antihistamines?|nurses|dentistry|(?:dads|dad's|mums|mum's|nans|grans|his|her|my) ward|knee won'?t|knee wont",
		],
		except: [
			"sick of|sick and tired|sick to death|worried sick|sick to my stomach|ill at ease|homesick|pain in the (?:arse|ass|neck)|growing pains",
			"(?:is|was|been|being|such) (?:a |an )?(?:total |real |massive |complete |absolute |bit of a |huge )?headache|doctor who",
		],
	},
	// affectful-v3: the ten areas below were added
	"community": {
		anchors: [
			"neighbou?rs|neighbou?rhood|neighbou?r'?s? (?:cat|dog|kid)|street party|residents'? (?:meeting|association)|block party",
			"volunteer|volunteering|volunteered|volunteers|food bank|soup kitchen|charity shop|community (?:centre|center|garden|fridge|choir|hall|group|event|meeting)",
			"book club|gardening club|youth club|lunch club|choir|church group|church potluck|potluck|bring-and-share|parish|congregation|village hall|local group|clean-?up day|litter pick",
			"my club|club night|club meeting|committee|fundraiser|charity (?:fun )?run|bake sale|jumble sale|fete|village fete|scouts|brownies|toastmasters|mutual aid|rotary|lantern parade|pride parade|the whole village|regulars at the|prayer group|town hall meeting|everyone at the (?:mosque|church|temple|synagogue)|friendly neighbou?r",
		],
		except: [
			"volunteered to|neighbou?r'?s? cat|club sandwich|night ?club|clubbed|nightclubs?|club soda|clubbing|golf club",
		],
	},
	
	"current events": {
		anchors: [
			"the news|local news|the papers|news cycle|headlines?|doomscroll(?:ing|ed)?|breaking news|news alerts?",
			"election|elections|ballot|referendum|government|prime minister|president|parliament|congress|senate|politicians?|trump|brexit|tories|labour party|democrats|republicans|the debate|debate on tv|the trial|trial everyone",
			"the war|war in|ceasefire|sanctions|protests?|voting queue|about politics|talking politics|strike action|inflation|recession|climate crisis|climate change|climate emergency|climate march|supreme court|legislation|new law|immigration|refugees|covering the|flood victims|victims of",
			"world events|what'?s going on in the world|state of the world|state of the country|atrocit(?:y|ies)|genocide|terror attack|shooting in|earthquake in|floods? in|wildfires? in|hurricane (?:hit|in)|the drought",
		],
		except: [
			"skipped the news|office politics|\\p{L}+ politics|politics (?:at|of) (?:work|home|the office)|election of|general election of|breaking news:|a parliament of|parliament of rooks|president of the (?:club|pta|society|committee)|company policy|in labour|went into labour|labour pains|labour of love|breaking (?:the )?news to|the news (?:to|that) (?:my|her|him|them)",
		],
	},
	
	"dating": {
		anchors: [
			"tinder|hinge|bumble|grindr|dating app|dating apps|dating profile|dating again|swiping|swiped|matched with|new match|situationship|the apps|the app|those apps|profile on",
			"first date|second date|third date|date number|a date|my date|the date|dinner date|lunch date|coffee date|dating is|dating her|dating a (?:guy|girl|man|woman)|matched ages|met in person|blind date|speed dating|went on a date|asked me out|asked her out|asked him out|ghosted|ghosting|left me on read|seeing someone|talking stage|singles night|set me up|asked for my number|swapped numbers|don'?t feel a spark|no spark|a spark",
			"back out there|met someone|meeting someone|someone new|new guy|new girl|crush on|got a crush|my crush|fancy him|fancy her|fancies me|kissed|snogged|hooked up|hookup|guy from the app|girl from the app|dated someone|texting a (?:girl|guy|boy|man|woman)|he said he'?d call|she said she'?d call|the guy from",
		],
		except: [
			"date of the|carbon dating|dating back|dates? back to|photos for the cat|date night|date of birth|due date|up to date|out of date|to date|use by date|best before date|play ?date|hinge on|bumble ?bee|ghosted by (?:my )?(?:landlord|agent|recruiter|employer|company)|date for (?:the|my|our)|dating profile photos for",
		],
	},
	
	"education": {
		anchors: [
			"exams?|revision|revising|revise for|studying|studied for|study session|essays?|dissertation|thesis|finals|midterms?|coursework|assignments?|lectures?|seminars?|tutorials?|syllabus|semester|a-?levels?|gcses?|gre|gmat|lsat|mcat|bar exam",
			"my course|my degree|my masters|my phd|uni work|university|lecturer|professor|my tutor|lab report|lab practical|practical|group project|literature review|cramming|graduation|graduated|certificate|bootcamp|duolingo|flashcards?|textbook|module|my classes|my class|night class|evening class|in class|class today|enrolled|signed up for (?:a|the|an) (?:course|class)|classroom|learning (?:italian|spanish|french|german|python|japanese|a language|to code)",
			"my school|back at school|went to school|school today|my homework|did my homework|class|lesson|lessons|grades?|college|campus|uni|tutor|study (?:for|before|session)|masters programme|evening course|all-?nighters?",
		],
		except: [
			"(?:my |our |the )?(?:daughter|son|kids?|children|boys?|girls?|niece|nephew|grandkids?|baby)'?s? (?:school|homework|class|teacher|exam|exams|lesson)",
			"(?:daughter|son|kids?|children|niece|nephew)(?:'s)? (?:are |is |was |were |started |starts |at |in )?(?:at |in )?(?:school|class)",
			"(?:primary|nursery|old|secondary|high|sunday) school|school (?:run|pickup|play|disco|fair|trip|gates?|bus|pta|friend|friends|mum|mums)|school of thought|pub quiz|quiz night|\\p{L}+ quiz|friend(?:s)? from (?:uni|school|college)|(?:yoga|spin|zumba|pottery|dance|gym|fitness|art|cooking|pilates|swim|aerobics|boxing|bootcamp|exercise) (?:class|classes|lesson|lessons)|class (?:act|war|system|clown)|first class|lesson (?:learned|learnt)|learned my lesson|learnt my lesson|lessons? (?:from|learned|learnt)|lessons? learn(?:ed|t)|taught me a lesson|library (?:book|card)|learning to (?:cope|let|say|trust|be|breathe|live|accept|forgive|love|rest|slow|relax)|case study|test (?:results|positive)|blood test|school bus|study (?:shows|found|says)|grad(?:e|ed) (?:a|the|my) (?:essays|papers)|marking|grading",
		],
	},
	"friends": {
		anchors: [
			"friends|friend|friend's|friends'|my friends|a friend|old friends?|best friends?|bestie|besties|bff|my mate|my mates|mates|a mate|my best mate|my buddy|pals|the lads|the girls|the gang|girls from work|classmates?|old classmate",
			"hung out|hanging out|catch ?up with|caught up with|(?:brunch|drinks|dinner|lunch|coffee|tea|pizza|a walk|the pub) with (?:my |the |some )?(?:friends?|mates?|girls|lads|boys|gang|besties|buddy|pals)|girls'? night|boys'? night|lads night|game night|sleepover|house party|the party",
			"texted (?:my )?(?:mates?|friends?|besties?)|group chat|lost touch|reconnect(?:ed|ing)? with|made a new friend|new friends|friendship|friendships|had a falling out|falling out",
		],
		except: [
			"friends with benefits|friend request|friendly|friends? (?:and family|or family)|family friends?|friend zone|friendzone|checkmate|work friends?|as a friend of|lonely planet|(?:mum|mom|dad|mother|father|sister|brother|aunt|uncle|boss|colleague|husband|wife|partner)'?s friends?'?s?|binged friends|watched friends|friends reruns|not (?:really )?about my friends|family reunion|school reunion|mates'? rates|mates rates",
		],
	},
	
	"hobbies": {
		anchors: [
			"hobby|hobbies|pottery|knitting|crochet|crocheting|sewing|embroidery|cross-?stitch|yarn|painting|watercolou?rs?|sketching|sketchbook|calligraphy|woodwork(?:ing)?|crafting|crafts|origami|scrapbooking|baking|dough proved|sourdough starter|brewing|photography|birdwatching|birding|fishing|chess|jigsaw|piece puzzle|knitted two rows|crossword|puzzle book|lego|model ?kit|macrame|quilting|ceramics|stargazing|record fair|stamps for my collection|my paints|solder|fixing my old radio",
			"gardening|my garden|in the garden|my allotment|the allotment|the garden|planting|seedlings|repotting|houseplants?|veg patch|pruning|pulled (?:some )?weeds|watered the (?:tomatoes|seedlings|beans)",
			"binge-?read|reading (?:a|my|the) (?:book|novel)|reading in bed|reading in the bath|with a book|my book|new book|finished (?:a|the|my) book|novel|audiobook|kindle|paperback|book club|book group|gaming|played (?:video )?games?|playstation|ps5|xbox|steam deck|zelda|minecraft|elden ring|d&d|dungeons and dragons|board games?|video games?|boss level in this game|rounds of cards|card game",
			"guitar|piano|violin|ukulele|synth|harmonica|playing (?:the )?drums|my drums|practis(?:e|ed|ing) (?:the |my )?(?:saxophone|cello|flute)|songwriting|wrote a song|making music|vinyl|\\bLPs\\b|record collection|jam session|ableton|garageband|singing in the car|choir|listened to the whole album",
			"film night|movie night|binge-?watch(?:ing|ed)?|binged|boxset|box set|podcasts?|watched (?:a|the|two|three|another|an) (?:trashy |good |old |whole )?(?:film|movie|show|series|documentary|episode|episodes)|episodes? of|the series i'?m watching|my show|same episode|a film on|that film|reruns|poetry|concert|favourite band|rugby on",
		],
		except: [
			"allotment society|community choir|reading (?:the room|too much|between|about (?:the|an?|my) (?:news|election|trial|war|results)|an email|the emails|messages|a message|the report|bedtime stories|stories to)|reading about|garden waste|back garden|garden centre|drawing|puzzled|painting the (?:wall|walls|ceiling|house|room|kitchen|fence|bathroom|hallway)|painted the (?:wall|walls|ceiling|house|room|kitchen|fence|bathroom|hallway)|fishing for|baking hot|knitted socks|library book|drums,? glitter|game plan|game changer|steering wheel|too into his sourdough|journaling|listened to the (?:news|radio)|film on (?:the|my) (?:phone|laptop)|voted on|watching the news|watched the news",
		],
	},
	
	"identity": {
		anchors: [
			"who i am|who i really am|my identity|identify as|my sense of self|sense of self|myself again|feel like myself|not myself|don'?t feel like myself|losing myself|finding myself|find myself|lost myself|true self|real me|authentic self|a new me|more like me|more myself|completely myself|same person i was|person i wanted to be|seen myself as|seeing myself as|how i see myself|who am i|introducing myself|define myself|what i stand for|just being me|an? (?:impostor|imposter) in my|gender and ethnicity",
			"belong|belonging|don'?t belong|outsider|imposter syndrome|impostor syndrome|out of place|in my own skin|my own company|my tribe|felt (?:so )?seen|felt like home|part of the place|coming out|came out (?:as|to)|my pronouns|pronouns|queer|nonbinary|non-binary|lgbtq|my culture|two cultures|my heritage|my roots|where i come from|mixed race|biracial|immigrant|expat|first language|my accent|new name|proud (?:to be|of being from)",
			"i'?m an? (?:introvert|extrovert|quiet person|writer|morning person|night owl|worrier|perfectionist|people pleaser)|i'?m the [a-z]+ one|i'?m one person and|the only (?:brown|black|white|asian|gay|trans|disabled) person|what kind of person|kind of person i|the sort of person|my values|body image|self-?image|self-?worth|self-?esteem|self-?concept",
		],
		except: [
			"identity theft|identity card|id card|photo id|proof of identity|identity check|identity verification|brand identity|visual identity|corporate identity|mistaken identity|belongings|belong(?:s|ing)? to (?:the|my|a) (?:neighbou?r|friend|colleague|someone)|bags came out|came out (?:last|first|wrong|fine|well|badly)|trans(?:fer|action|port|lat|cript|mit|ition)|gender (?:pay|gap)",
		],
	},
	
	"self-care": {
		anchors: [
			"self-?care|me time|me-night|time for myself|time to myself|looking after myself|look after myself|take care of myself|taking care of myself|just for me|for myself|gentler with myself|gentle with myself|kind to myself|kindness to me|owe myself|put myself first|permission to rest|let myself rest|body needed it|day for myself|day off for myself|mental health day|digital detox|pamper(?:ed|ing)?|face mask|sheet mask|skincare|bubble bath|a bath|long bath|bath bomb|hot bath|in the bath|duvet day|lazy day|slow morning|slow weekend|unrushed|quiet night in|a night in|cosy night|cozy night|went back to bed|rest properly|whole day for rest|soup, blankets|soaked in the tub|switched my phone off|working on myself|massage|manicure|pedicure|journal(?:l)?ed|gratitude list|breathwork|made myself a proper|hot chocolate",
		],
		except: [
			"bath(?:room)? (?:needs|got|was|is)|bathroom|bath mat|baby'?s? bath|bathed the|bathing the|massage (?:the|my) (?:data|numbers)|night in (?:a|the) (?:hospital|hotel|cell)|journaling for work",
		],
	},
	
	"spirituality": {
		anchors: [
			"prayer|prayed|praying|prayers|pray for|higher power|the universe|spiritual|spirituality|sacred|blessed|my faith|faith community|my beliefs|belief system|religion|religious|devout|worship|god|goddess",
			"church|mass|vespers|mosque|synagogue|temple|chapel|cathedral|sunday service|sunday school|bible|scripture|quran|koran|torah|gita|sutra|rosary|hymns?|psalms?|sermon|priest|vicar|rabbi|imam|pastor|monk|ramadan|eid|advent|diwali|hanukkah|passover|yom kippur|shabbat|sabbath|iftar|tarot|astrology|horoscope|crystals|chakras?|karma|dharma|reiki|manifesting|angel numbers?|puja|zazen|quaker|carol service|vigil|lit a candle for",
			"meditat(?:e|ed|ing|ion)|mindfulness|sat in silence|silent sitting|sitting in silence|silent retreat|ashram|dhikr|chanting|mantra|incense|altar|smudging|full moon ritual|new moon ritual|solstice|meaning of life|find some meaning|what it all means|about meaning|sense of meaning|purpose in life|bigger than me|bigger than myself|bigger than us|lent started|something greater|signs from the universe|trust the process",
		],
		except: [
			"oh god|oh my god|for god'?s sake|god knows|god forbid|thank god|god i|my god|good god|goddamn|oh lord|dear lord|holy (?:shit|crap|cow|moly|hell|grail)|blessed (?:with|to have)|god-?awful|godforsaken|mass (?:of|market|transit|email|text|produced)|temple (?:run|pain|headache)|my temples?|pray (?:that|it|he|she|they)|praying (?:that|it|he|she|they)|easter|advent calendar|church street|church road|church lane|meditated on (?:what|where|how|whether|which)|everyone at the mosque",
		],
	},
	
	"tasks": {
		anchors: [
			"chores?|errands?|to-?do|to do list|todo|admin|paperwork|laundry|washing up|dishes|hoovered|vacuumed|hoovering|vacuuming|mopped|mopping|ironing|ironed|tidied|tidy-?up|tidying|declutter(?:ed|ing)?|cleared out|cleaned out|cleaning (?:out|rampage|the (?:house|flat|kitchen|bathroom|oven|fridge))|cleaned the|washed the car|mowed the|mowing the|trimmed the|bin day|recycling|spring cleaning|sent the forms|send the form|renewed my car tax|off the list|fixed the (?:garage door|door|fence|tap)|put the bins out|took the bins out|changed the (?:sheets|bed)|washing machine|dishwasher|put a wash on|hung out the washing|folded the washing|folding laundry",
			"meal prep(?:ped)?|food shop|grocery shop(?:ping)?|groceries|weekly shop|big shop|shopping list|popping to the shop|run out of milk|post office|dry cleaning|picked up the prescription|collected the parcel|return(?:ed|ing)? the (?:library book|parcel|order)",
			"need to (?:sort|ring|call|book|pay|renew|cancel|chase)|book the dentist|booked the (?:dog sitter|car|mot)|car service|renew(?:ed|ing)? my (?:passport|licen[cs]e|visa|driving licen[cs]e)|passport expires|chased the refund|chase the refund|cancel the .{0,20} by post|called the helpline|on hold|filled in (?:a|the) form|filling in (?:a|the) form|inbox zero|answered (?:my )?emails|tax return|tax code|booking an? appointment|made an appointment|(?:flat|puncture) tyre",
			"made a list|my list|task list|packing list|things to do|jobs around the house|odd jobs|diy|put the new shelves up|put up (?:the|a) shelf|untangling the cables|leaky tap|dripping tap|lightbulb|flat ?pack|assembled|assembling|unpacking|packing boxes|moving boxes|sorted out the|sorting out the|got round to|finally got around to|ticked off|crossed off|got through my list|cleared a shelf",
		],
		except: [
			"admin (?:at work|role|job|team|assistant|staff|building)|work admin|knocked the bins|rows about bins|about bins|classmate at the supermarket|election of|insurance renewal|renewal is|gym membership|a(?:n)? form of|forms? of|transform|perform|platform|inform|uniform|formal|formed|filling in for|fill in for|filled in for|bucket list|wish ?list|playlist|reading list|waiting list|guest list|to-?do list for life|sorted (?:out )?(?:for|my head|my feelings|myself)|renewable|dishes (?:for dinner|from the restaurant)|clean (?:bill of health|slate|sweep|break|energy|eating)|tax(?:i| bracket)",
		],
	},
};
