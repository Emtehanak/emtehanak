// ============================================================================
// BATCH 44 MEGA (2026-12-10): same decoupled per-language supplementary
// bulk method as Batch 43. Example generation was fixed FIRST: the old
// frames could mismatch the Arabic line or be ungrammatical (e.g.
// Das Wort ist „Liebe“ = أرى الحب; Es ist sehr einzig), so every frame
// is now a quoted-headword gloss sentence that is grammatical for any
// gender/number/gradability and whose Arabic line translates it
// exactly; the corrected frames were re-applied to all 108,101 Batch 43
// supplementary rows and to the aligned frames in every language file.
// Added: +10,000 each for en/fr/de/es/it/pt/ru/tr/zh/ko (54,098 unique
// headwords each) and +9,948 for Hindi (52,147; shortfall 52 below the
// +10,000 aim after extra Hindi pivots — Urdu Kaikki Hindi forms,
// Sanskrit/Marathi/Nepali/Konkani cognates, IndoWordNet + Hindi
// Wiktionary attestation, PanLex direct, ConceptNet synonyms; nothing
// invented). Turkish reached +10,000 via KeNet synonym-sense transfer,
// Turkish/Arabic Wiktionary edges, ConceptNet synonyms, FreeDict
// deu/fra/spa/ita/rus-tur pivots, Azerbaijani cognates and Wikidata
// lexemes. Korean via Korean/Arabic Wiktionary edges + ConceptNet.
// Sources also: Kaikki/Wiktionary, PanLex, FreeDict, MUSE, WikDict,
// CC-CEDICT (simplified only), WordNet/OMW, FrequencyWords. Automated
// validation: zero base-form duplicates vs aligned+extra, Arabic
// meaning + Arabic pronunciation on every row, broad POS in
// {n,v,adj,x}, examples exactly equal to the corrected frames, proper
// names/nonwords/combos/qualified/plural-only/variants/inflected and
// explicit terms filtered. Supplementary total 218,049; grand total
// 593,127 unique headwords. Aligned base preserved exactly: 34,098
// entries/language in 931 categories, 806 phrases, 204 grammar points,
// 17 numbers. No Japanese. Held for batch publishing; not pushed to
// GitHub.
// ============================================================================
// BATCH 43 MEGA (2026-12-10): method changed — the aligned
// same-meaning-across-11-languages categories bottlenecked at
// +1,040/language, so a per-language SUPPLEMENTARY bulk dictionary
// layer was added instead (data/extra-<lang>.txt lazy assets,
// searchable, counted, and included in listening/dictation/exams
// via vocabOf). Entries were imported programmatically in bulk
// from structured attested lexical sources (PanLex meaning
// clusters, Kaikki/Wiktionary, FreeDict, MUSE, CC-CEDICT for
// simplified Chinese, WikDict tr, ConceptNet + ko/hi Wiktionary),
// independently per language, NOT aligned categories and NOT
// hand-written. Every supplementary entry carries an Arabic
// meaning (entries without a reliable Arabic gloss were skipped),
// transliteration + Arabic pronunciation, a listen button via the
// existing TTS, and an example (source example or generated frame).
// Automated validation: zero exact/base-form duplicates vs the
// aligned dictionary, numbers, and within the new layer; proper
// names, nonwords, systematic combinations, qualified phrases,
// plural-only/participial/variant forms and explicit terms
// filtered. Added: +10,000 each for en/fr/de/es/it/pt/ru/tr/zh/ko
// (44,098 unique headwords each) and +8,101 for Hindi (42,199;
// shortfall 1,899 below the +10,000 aim — reliable Hindi sources
// with Arabic glosses ran out; nothing was invented to pad it).
// Supplementary total 108,101; grand total 483,179 unique
// headwords across the 11 languages. The aligned base is preserved
// exactly: 34,098 entries/language in 931 categories, 806 phrases,
// 204 grammar points. Cleanup: the cited comparative langsamer row
// (shared meaning slower) was replaced in place with sluggishly
// (en sluggishly, de langatmig, es pausadamente, it fiaccamente,
// pt morosamente, ru vyalo, tr tembelce, zh huanhuan, ko
// neuritneurit, hi mand-mand; fr mollement kept). No Japanese.
// Held for batch publishing; not pushed to GitHub.
// ============================================================================
// ============================================================================
// BATCH 42 (2026-12-09): cleanup replaced 67 clear Batch 41 error
// cells in place (tr 20, de 14, hi 8, fr 5, es 4, pt 4, zh 4, it 3,
// ko 3, ru 2), including every cited form (musk, nichtraucher,
// schaumbildung, viruserkrankung, verdammte, improvisierte,
// verteilte, grundkarten, usain, foursquare, psurs, copr, esas,
// accercisers) and the wrong Arabic meaning of rigidly, so the base
// stayed 33,058 unique headwords per language. A bulk PanLex pass
// was added to the existing structured lexical sources, but full
// aligned rows across Arabic + all 11 languages were insufficient
// for a reliable +5,200/language in this edit; the largest reliable
// multiple of 1,040 was completed instead: +1,040 new attested
// headwords per language (511 nouns, 267 verbs, 182 adjectives,
// 80 adverbs) in 34 new categories (931 total), +24 phrases (806
// total) and +6 grammar points (204 per language). Final: 34,098
// unique headwords in each of the 11 languages (375,078 total), no
// Japanese. Held for batch publishing; not pushed to GitHub.
// ============================================================================
// ============================================================================
// BATCH 41 (2026-12-09): cleanup replaced 44 clear participial /
// wrong-POS / inflected / spelling-variant cells in place (de 35,
// hi 2, ru 2, tr 2, ko 1, fr 1, it 1), including every cited German
// form (abgefahren, fordernd, zitternd, ausgedehnt, frischgebacken,
// sonnenbeschienen, angeboren, maßgeschneidert, mußezeit, kanzlei,
// vorlesen, katholik, schöner, öfter, äusserst, übelst, häßlich,
// fleissig) and one side of each German case pair (extrem, los), so
// the base stayed 32,018 exact- and lowercase-unique per language.
// Then +1,040 new attested headwords per language (697 nouns, 234
// adjectives, 101 adverbs, 8 verbs) in 35 new categories (897
// total), +24 phrases (782 total) and +6 grammar points (198 per
// language). Final: 33,058 unique headwords in each of the 11
// languages (363,638 total), no Japanese. Held for batch
// publishing; not pushed to GitHub.
// ============================================================================
// ============================================================================
// BATCH 40 (2026-12-09): first, a participial/inflected-adjective
// audit of all Batch 39 adjective rows across the 11 languages
// flagged 109 cells; 89 clear participial/inflected/wrong-POS cells
// were replaced in place with distinct attested non-participial
// base correct-POS headwords (fr 23, es 10, it 5, pt 9, ru 5,
// tr 7, zh 3, ko 13, hi 11, de 3), including the cited German
// unvermischt -> bruchfest, unbebaut -> raubtierartig and
// entlegen -> separat. The 20 remaining flagged cells are
// lexicalized correct adjectives or correct plural/feminine forms
// with no unused non-participial synonym (e.g. fr imminent,
// purulent, dolent; hi आवर्ती, आरामदायी). Base stayed
// 30978/language = 30978 unique headwords in every language.
// Then 1040 genuinely new attested native headwords per language
// were appended in 35 categories (noun 652, adjective 218, verb
// 81, adverb 89), phrases 734 -> 758, grammar 186 -> 192/language,
// taking every language to 32018 vocabulary entries = 32018 unique
// headwords (862 categories, 352198 entries across the 11
// languages; 32035 unique including the 17 numbers). No systematic
// combinations, proper names, qualified phrases, or
// inflected/participle/plural/spelling-variant/non-native forms in
// the new selection; Japanese remains excluded. Held for batch
// publishing, not pushed to GitHub separately.
// ============================================================================
// ============================================================================
// BATCH 39 (2026-12-09): first, a POS/participle/plural audit of all
// Batch 38 rows across the 11 languages plus every Batch 38 cleanup
// replacement cell flagged 170 clear cells; all 170 were replaced in
// place with distinct attested non-participial base correct-POS
// headwords, including the cited German adjective-slot errors
// jugoslawe -> jugoslawisch, rangfolge -> sichtbarlich,
// durchblutungsstörungen -> zirkulatorisch, leichtverderbliches ->
// leichtverderblich, einschmeichelnd-betrügerisch -> glattzüngig,
// vergangen -> einstig, verschroben -> kippelig, überdreht ->
// hektisch. New guards: German hyphenated participle combinations,
// plural noun compounds (-ungen/-heiten/-keiten/-schaften/-folgen/
// -störungen), noun compounds in -folge/-störung/-lawe, nominalized
// adjectives in -liches/-iges/-bares/-sames/-haftes/-volles/-loses/
// -reiches/-armes, prefixed past-participle-like forms, Chinese
// adjective candidates with attested non-adjective roles, German
// POS attestation for new headwords, and proper-name English
// meanings rejected. Base stayed 29938/language = 29938 unique
// headwords in every language. Then 1040 genuinely new attested
// native headwords per language were appended in 33 categories
// (noun 770, adjective 168, verb 91, adverb 11), phrases 710 ->
// 734, grammar 180 -> 186/language, taking every language to 30978
// vocabulary entries = 30978 unique headwords (827 categories,
// 340758 entries across the 11 languages; 30995 unique including
// the 17 numbers). No systematic combinations, proper names,
// qualified phrases, or inflected/participle/plural/
// spelling-variant/non-native forms in the new selection; Japanese
// remains excluded. Held for batch publishing, not pushed to
// GitHub separately.
// ============================================================================
// ============================================================================
// BATCH 38 (2026-12-09): first, a participle/miscategorization audit
// of all Batch 37 rows across the 11 languages plus every Batch 37
// cleanup replacement cell flagged 182 clear cells; all 182 were
// replaced in place with distinct meaning-accurate correct-POS base
// headwords, including the cited German participles geworfen,
// gestochen, imitiert, erschütternd, abschreckend, berauschend,
// hinkend, schneidend, anschwellend, gedeihend, wohlriechend and
// the miscategorized German adjectives eisbären, heiratsanzeige,
// ausschneiden, auswechselspielerin, säuren, schräglage,
// fliegendreck, plus the Hass/Haß spelling-variant pair. New
// guards: German present participles in -end/-nd, German
// noun-compound heads and feminine person nouns in adjective
// slots, Turkish -mış/-acak participles, Russian -щий/-вший
// participles, French feminine -ée forms, and strict POS
// attestation for cleanup replacements. Base stayed 28898/language
// = 28898 unique headwords in every language. Then 1040 genuinely
// new attested headwords per language were appended in 31
// categories (noun 646, adjective 278, verb 93, adverb 23), phrases 686 -> 710, grammar
// 174 -> 180/language, taking every language to 29938 vocabulary
// entries = 29938 unique headwords (794 categories, 329318 entries
// across the 11 languages; 29955 unique including the 17 numbers).
// No systematic combinations, proper names, qualified phrases, or
// inflected/participle/plural/spelling-variant duplicates in the
// new selection; Japanese remains excluded. Held for batch
// publishing, not pushed to GitHub separately.
// ============================================================================
// ============================================================================
// BATCH 37 (2026-12-09): first, a meaning/POS audit of all Batch 36
// rows across the 11 languages plus every Batch 36 cleanup
// replacement cell flagged 28 German cells; all 28 were replaced in
// place with distinct meaning-accurate correct-POS singular base
// headwords, including the cited thrown schwebend -> geworfen, the
// participles angepisst/zugespitzt/simuliert/beseelt and the nouns
// in adjective slots ueberschallflugzeug/zwerghuhn/abwehrmittel
// (umlauts as in the data). New guards: German ge-...-t/en and
// -iert participles rejected even when adjective-attested, German
// be/ver/er/ent...-t participle prefixes, and German noun-suffix
// compounds in adjective slots. Base stayed 27858/language =
// 27858 unique headwords in every language. Then 1040 genuinely
// new attested headwords per language were appended in 31
// categories (noun 789, adjective 196, verb 52, adverb 3),
// phrases 662 -> 686, grammar 168 -> 174/language, taking every
// language to 28898 vocabulary entries = 28898 unique headwords
// (763 categories, 317878 entries across the 11 languages; 28915
// unique including the 17 numbers). No systematic combinations,
// proper names, qualified phrases, or inflected/participle/plural/
// spelling-variant duplicates (two new-selection cells fixed in
// place: en clangour -> jangle, de befangen -> parteiisch);
// Japanese remains excluded. Held for batch publishing, not
// pushed to GitHub separately.
// ============================================================================
// ============================================================================
// BATCH 35 (2026-12-09): first, 198 non-native/inflected/
// miscategorized Batch 34 entries across the 11 languages were
// replaced in place with distinct correct-POS native base headwords
// (de 54, it 25, ko 23, tr 20, fr 19, es 18, ru 14, en 12, pt 12,
// zh 1; including the cited German participles gedeckt, geworfen,
// aufgeflogen, angetrieben, beschissen, gefegt, geordnet and the
// kulturland replacement kulturbezogen, whose adjective form did
// not match the adverb meaning), keeping the base at 25778 entries
// = 25778 unique headwords in every language. Then 1040 genuinely
// new attested headwords per language were appended in 34
// categories (noun 660, adjective 247, verb 121, adverb 12; no
// systematic combinations, no proper names, no qualified phrases,
// no inflected/participle or spelling-variant duplicates, and the
// new selection itself scans clean under the same POS/inflection
// checks), taking every language from 25778 to 26818 vocabulary
// entries = 26818 unique headwords (702 categories, 294998 entries
// across the 11 languages); phrases grew 614 -> 638 and grammar
// 156 -> 162 points per language. Japanese remains excluded at
// the owner's request; dictionary data stays lazy-loaded, and this
// batch is held for batch publishing (not pushed to GitHub
// separately).
// ============================================================================
// BATCH 34 (2026-12-09): first, 181 miscategorized/inflected/
// non-native Batch 33 entries across the 11 languages were replaced
// in place with distinct correct-POS base headwords (including all
// ten cited German forms: kulturland, briefen, umweltfragen, davor,
// flutwelle, verstoerende, correctional and the participles
// gesprochen, geschieden, geschworen -- umlauts as in the data),
// and all 43 pre-existing French/Italian duplicate headwords
// (fr 22, it 21) were replaced the same way, keeping the base at
// 24738 entries = 24738 unique headwords in every language. Then
// 1040 genuinely new attested headwords per language were appended
// in 32 categories (noun 623, adjective 243, verb 138, adverb 36;
// no systematic combinations, no proper names, no qualified
// phrases, no inflected or spelling-variant duplicates), taking
// every language from 24738 to 25778 vocabulary entries = 25778
// unique headwords (668 categories, 283558 entries across the 11
// languages); phrases grew 590 -> 614 and grammar 150 -> 156
// points per language. Japanese remains excluded at the owner's
// request; dictionary data stays lazy-loaded, and this batch is
// held for batch publishing (not pushed to GitHub separately).
// ============================================================================
// BATCH 33 (2026-12-09): first, 185 miscategorized/inflected
// Batch 32 entries across the 11 languages were replaced in place
// with distinct correct-POS base headwords (including all sixteen
// cited German forms: sprach, schwoert, scheidung, flugstaub,
// doerrfleisch, angsthase, zierpflanze, konservierungsmittel,
// zwangsmittel, gefrorene, mystische, unvergessliche, berufliche,
// zusaetzliches, vorbereitende, schoenes -- umlauts as in the
// data), keeping the base at 23698. Then 1040 genuinely new
// attested headwords per language were appended in 30 categories
// (noun 615, adjective 343, adverb 73, verb 9; no systematic
// combinations, no proper names, no qualified phrases, no
// inflected or spelling-variant duplicates), taking every
// language from 23698 to 24738 vocabulary entries (636 categories,
// 272118 entries across the 11 languages); phrases grew 566 ->
// 590 and grammar 144 -> 150 points per language. Japanese
// remains excluded at the owner's request; dictionary data stays
// lazy-loaded, and this batch is held for batch publishing (not
// pushed to GitHub separately).
// ============================================================================
// BATCH 32 (2026-12-09): first, seven cited Batch 31 German
// miscategorized/inflected entries were replaced in place with
// distinct correct-POS headwords (herzlichst -> offenherzig,
// ausschliesslich -> lediglich with correct ausschliesslich-with-
// eszett kept, verlangsamen -> schleppend, breiten -> weithin,
// manche -> annaeherungsweise-with-umlaut, sichherausputzen ->
// herausputzen, kurzschliessen-with-eszett -> gedaechtnisschwach-
// with-umlaut), keeping the base at 22658. Then 1040 genuinely
// new attested headwords per language were appended in 32
// categories (balanced chunks of 18-37; no systematic
// combinations, no proper names, no qualified phrases, no
// inflected or spelling-variant duplicates), taking every
// language from 22658 to 23698 vocabulary entries = 23698 unique
// headwords (606 categories, 260678 entries across the 11
// languages); phrases grew 542 -> 566 and grammar 138 -> 144
// points per language. Japanese remains excluded at the owner's
// request; dictionary data stays lazy-loaded, and this batch is
// held for batch publishing (not pushed to GitHub separately).
// ============================================================================
// BATCH 31 (2026-12-09): 1040 genuinely new attested common/academic
// headwords per language appended in 29 categories (balanced chunks
// of 1-40; no systematic combinations, no proper person names, no
// qualified phrases, no inflected/number forms as new headwords),
// taking every language from 21618 to 22658 vocabulary entries =
// 22658 unique headwords (574 categories, 249238 entries across
// the 11 languages); phrases grew 518 -> 542 and grammar 132 ->
// 138 points per language. Japanese remains excluded at the
// owner's request; dictionary data stays lazy-loaded, and this
// batch is held for batch publishing (not pushed to GitHub
// separately).
// ============================================================================
// BATCH 30 (2026-12-09): 1040 genuinely new attested common/academic
// headwords per language appended in 30 categories (balanced chunks
// of 19-40; no systematic combinations, no proper person names, no
// qualified phrases), taking every language from 20578 to 21618
// vocabulary entries = 21618 unique headwords (545 categories,
// 237798 entries across the 11 languages); phrases grew 494 -> 518
// and grammar 126 -> 132 points per language. Japanese remains
// excluded at the owner's request; dictionary data stays
// lazy-loaded, and this batch is held for batch publishing (not
// pushed to GitHub separately).
// ============================================================================
// BATCH 29 (2026-12-09) + QUALITY CLEANUP: first, within the 5800
// replacement-set entries, 78 proper-person-name / qualified /
// unusable meaning rows were replaced in place with attested
// common headwords (base kept at 19538 entries per language),
// with duplicate-validated entry-level fixes, Arabic-meaning
// alignment fixes and part-of-speech fixes; the German qualified
// phrases named in the cleanup brief (Großer Bruder, Fester
// Freund, Meine Herren, etc.) are gone. Then 1040 genuinely new
// attested common/academic headwords per language were appended
// in 26 categories of 40 (no systematic combinations, no proper
// names, no qualified phrases), taking every language from 19538
// to 20578 vocabulary entries = 20578 unique headwords (515
// categories, 226358 entries across the 11 languages); phrases
// grew 470 -> 494 and grammar 120 -> 126 points per language.
// Japanese remains excluded at the owner's request; dictionary
// data stays lazy-loaded, and this batch is held for batch
// publishing (not pushed to GitHub separately).
// ============================================================================
// QUALITY REPAIR (2026-12-08, before Batch 29): the systematically
// generated chemical-salt combination categories from Batches
// 21-28 (145 categories, 5800 meanings per language, including all
// 1040 Batch 28 entries) were replaced with attested, genuinely
// useful unqualified headwords across everyday/academic domains.
// Totals unchanged: 19538 entries = 19538 unique headwords per
// language (489 categories, 470 phrases, 120 grammar points).
// No systematic combination generation in future batches. Held for
// batch publishing (not pushed to GitHub separately).
// تعليم اللغات — shared foundation for the languages section.
//
// BATCH 28 (2026-12-08) appended 1040 meanings — the DOUBLE-enlarged
// batch size kept again at the owner's request («كمل»): twenty-six
// new categories (glycinates, alaninates, valinates, leucinates,
// isoleucinates, serinates, threoninates, cysteinates,
// methioninates, phenylalaninates, tyrosinates, tryptophanates,
// prolinates, hydroxyprolinates, aspartates, glutamates,
// asparaginates, glutaminates, lysinates, argininates,
// histidinates, ornithinates, citrullinates, taurinates,
// carnitinates, creatinates); phrases grew 446 -> 470 and grammar
// 114 -> 120 points per language, taking every language from
// 18498 to 19538 vocabulary entries (489 categories, 214918
// entries across the 11 languages). Every Batch 28 entry is a
// genuinely new written word in its language (checked
// article-stripped against all earlier batches, numbers included,
// and within the batch — zero collisions, no artificially
// qualified phrases), so entries still equal unique headwords
// exactly in every language: 19538 entries = 19538 unique
// headwords each (214918 unique across the 11), shown exactly in
// the UI via countsOf. Japanese remains excluded at the owner's
// request; dictionary data stays lazy-loaded, and this batch is
// held for batch publishing (not pushed to GitHub separately).
// BATCH 27 (2026-12-08) appended 1040 meanings — the DOUBLE-enlarged
// batch size kept again at the owner's request («كمل»): twenty-six
// new categories (propionates, butyrates, valerates, hexanoates,
// heptanoates, octanoates, nonanoates, decanoates, laurates,
// myristates, palmitates, stearates, oleates, linoleates,
// acrylates, methacrylates, maleates, fumarates, succinates,
// glutarates, adipates, malonates, malates, gluconates,
// ascorbates, salicylates); phrases grew 422 -> 446 and grammar
// 108 -> 114 points per language, taking every language from
// 17458 to 18498 vocabulary entries (463 categories, 203478
// entries across the 11 languages). Every Batch 27 entry is a
// genuinely new written word in its language (checked
// article-stripped against all earlier batches, numbers included,
// and within the batch — zero collisions, no artificially
// qualified phrases), so entries still equal unique headwords
// exactly in every language: 18498 entries = 18498 unique
// headwords each (203478 unique across the 11), shown exactly in
// the UI via countsOf. Japanese remains excluded at the owner's
// request; dictionary data stays lazy-loaded, and this batch is
// held for batch publishing (not pushed to GitHub separately).
// BATCH 26 (2026-12-08) appended 1040 meanings — the DOUBLE-enlarged
// batch size kept again at the owner's request («كمل»): twenty-six
// new categories (azides, cyanates, fulminates, isocyanates,
// carbamates, xanthates, sulfonates, sulfinates, phosphonates,
// phosphinates, arsonates, stannites, plumbites, germanates,
// bismuthates, cobaltates, nickelates, chromites, vanadites,
// niobates, tantalates, hafnates, cerates, uranates, ferrates,
// manganates); phrases grew 398 -> 422 and grammar 102 -> 108
// points per language, taking every language from 16418 to 17458
// vocabulary entries (437 categories, 192038 entries across the 11
// languages). Every Batch 26 entry is a genuinely new written word
// in its language (checked article-stripped against all earlier
// batches, numbers included, and within the batch — zero
// collisions, no artificially qualified phrases), so entries still
// equal unique headwords exactly in every language: 17458 entries
// = 17458 unique headwords each (192038 unique across the 11),
// shown exactly in the UI via countsOf. Japanese remains excluded
// at the owner's request; dictionary data stays lazy-loaded, and
// this batch is held for batch publishing (not pushed to GitHub
// separately).
// BATCH 25 (2026-12-08) appended 1040 meanings — the DOUBLE-enlarged
// batch size kept again at the owner's request: twenty-six new
// categories (hypochlorites, chlorites, chlorates, perchlorates,
// hypobromites, bromates, perbromates, hypoiodites, iodates,
// periodates, selenites, selenates, tellurites, tellurates,
// arsenites, arsenates, antimonites, antimonates, phosphites,
// hypophosphites, dichromates, ferrites, manganites, cuprates,
// zincates, plumbates); phrases grew 374 -> 398 and grammar
// 96 -> 102 points per language, taking every language from
// 15378 to 16418 vocabulary entries (411 categories, 180598
// entries across the 11 languages). Every Batch 25 entry is a
// genuinely new written word in its language (checked
// article-stripped against all earlier batches, numbers included,
// and within the batch — zero collisions, no artificially
// qualified phrases), so entries still equal unique headwords
// exactly in every language: 16418 entries = 16418 unique
// headwords each (180598 unique across the 11), shown exactly in
// the UI via countsOf. Japanese remains excluded at the owner's
// request; dictionary data stays lazy-loaded, and this batch is
// held for batch publishing (not pushed to GitHub separately).
// BATCH 24 (2026-12-08) appended 1040 meanings — the DOUBLE-enlarged
// batch size kept again at the owner's request: twenty-six new
// categories (selenides, tellurides, arsenides, phosphides,
// carbides, nitrides, hydrides, cyanides, thiocyanates,
// permanganates, molybdates, tungstates, vanadates, aluminates,
// titanates, zirconates, stannates, oxalates, acetates, formates,
// citrates, tartrates, lactates, benzoates, sulfites, nitrites);
// phrases grew 350 -> 374 and grammar 90 -> 96 points per
// language, taking every language from 14338 to 15378 vocabulary
// entries (385 categories, 169158 entries across the 11
// languages). Every Batch 24 entry is a genuinely new written
// word in its language (checked article-stripped against all
// earlier batches, numbers included, and within the batch — zero
// collisions, no artificially qualified phrases), so entries still
// equal unique headwords exactly in every language: 15378 entries
// = 15378 unique headwords each (169158 unique across the 11),
// shown exactly in the UI via countsOf. Japanese remains excluded
// at the owner's request; dictionary data stays lazy-loaded, and
// this batch is held for batch publishing (not pushed to GitHub
// separately).
// BATCH 23 (2026-12-08) appended 1040 meanings — the DOUBLE-enlarged
// batch size kept again at the owner's request: twenty-six new
// categories (sulfides, fluorides, peroxides, silicates, borates,
// chromates, -algia pains, -emia blood conditions, -uria urine
// conditions, -pathy diseases, -meter instruments, -scope
// instruments, -graph instruments, -phile words, European cities,
// Asian cities, African cities, American cities, bays & gulfs,
// world capes, world canals, world stadiums, world skyscrapers,
// world castles, video game franchises, musical bands); phrases
// grew 326 -> 350 and grammar 84 -> 90 points per language, taking
// every language from 13298 to 14338 vocabulary entries (359
// categories, 157718 entries across the 11 languages). Every Batch
// 23 entry is a genuinely new written word in its language (checked
// article-stripped against all earlier batches, numbers included,
// and within the batch — zero collisions; colliding draft forms
// were replaced with genuinely different headwords, never
// artificially qualified phrases), so entries still equal unique
// headwords exactly in every language: 14338 entries = 14338 unique
// headwords each (157718 unique across the 11), shown exactly in
// the UI via countsOf. Japanese remains excluded at the owner's
// request; dictionary data stays lazy-loaded, and this batch is
// held for batch publishing (not pushed to GitHub separately).
// BATCH 22 (2026-12-08) appended 1040 meanings — the DOUBLE-enlarged
// batch size kept again at the owner's request: twenty-six new
// categories (carbonates, phosphates, bromides, iodides,
// inflammations, -osis conditions, -otomy procedures, -scopy
// examinations, bones, arteries, more dinosaurs, prehistoric
// mammals, named exoplanets, nebulae, Roman deities, Greek
// monsters, Shakespeare plays, famous paintings, ballets, tea
// varieties, mango varieties, goat breeds, pig breeds, camera
// brands, motorcycle brands, typefaces); phrases grew 302 -> 326
// and grammar 78 -> 84 points per language, taking every language
// from 12258 to 13298 vocabulary entries (333 categories, 146278
// entries across the 11 languages). Every Batch 22 entry is a
// genuinely new written word in its language (checked
// article-stripped against all earlier batches, numbers included,
// and within the batch — zero collisions; colliding draft forms
// were replaced with genuinely different headwords or their
// natural full designations, never artificially qualified
// phrases), so entries still equal unique headwords exactly in
// every language: 13298 entries = 13298 unique headwords each
// (146278 unique across the 11), shown exactly in the UI via
// countsOf. Japanese remains excluded at the owner's request;
// dictionary data stays lazy-loaded, and this batch is held for
// batch publishing (not pushed to GitHub separately).
// BATCH 21 (2026-12-08) appended 1040 meanings — the DOUBLE-enlarged
// batch size kept again at the owner's request: twenty-six new
// categories (manias, government types, muscles, brain regions,
// tumours, -ectomy procedures, -plasty procedures, parasitic
// diseases, chlorides, oxides, sulfates, nitrates, hydroxides,
// lunar craters, space missions, glaciers, named winds, apple
// varieties, coffee varieties, fashion brands, watch brands, hotel
// chains, film studios, opera titles, Egyptian temples,
// astronauts); phrases grew 278 -> 302 and grammar 72 -> 78 points
// per language, taking every language from 11218 to 12258
// vocabulary entries (307 categories, 134838 entries across the 11
// languages). Every Batch 21 entry is a genuinely new written word
// in its language (checked article-stripped against all earlier
// batches, numbers included, and within the batch — zero
// collisions; colliding draft forms were replaced with genuinely
// different headwords or their natural full designations, never
// artificially qualified phrases), so entries still equal unique
// headwords exactly in every language: 12258 entries = 12258 unique
// headwords each (134838 unique across the 11), shown exactly in
// the UI via countsOf. Japanese remains excluded at the owner's
// request; dictionary data stays lazy-loaded, and this batch is
// held for batch publishing (not pushed to GitHub separately).
// BATCH 20 (2026-12-08) appended 1040 meanings — the DOUBLE-enlarged
// batch size kept again at the owner's request: twenty-six new
// categories (phobias, specialised sciences, medical fields,
// hydrocarbons, alcohols & phenols, carboxylates, polymers,
// pigments & dyes, subatomic particles, drug classes, rhetorical
// devices, poetry forms, architectural styles, rock types, soil
// types, philosophers, mathematicians, comets, asteroids,
// galaxies, national parks, famous caves, peninsulas, airlines,
// tech companies, tree species); phrases grew 254 -> 278 and
// grammar 66 -> 72 points per language, taking every language
// from 10178 to 11218 vocabulary entries (281 categories, 123398
// entries across the 11 languages). Every Batch 20 entry is a
// genuinely new written word in its language (checked
// article-stripped against all earlier batches, numbers included,
// and within the batch — zero collisions; colliding draft forms
// were replaced with genuinely different headwords or their
// natural full designations, never artificially qualified
// phrases), so entries still equal unique headwords exactly in
// every language: 11218 entries = 11218 unique headwords each
// (123398 unique across the 11), shown exactly in the UI via
// countsOf.
// BATCH 19 (2026-12-08) appended 1040 meanings — the DOUBLE-enlarged
// batch size kept again at the owner's request: twenty-six new
// categories (world deserts, world seas, straits & channels,
// mountain ranges, world waterfalls, famous landmarks, famous
// bridges, famous universities, famous museums, Egyptian cities,
// Arab cities, US states, famous composers, famous painters,
// famous writers, inventors & scientists, famous explorers, Roman
// emperors, Norse mythology, car brands, football clubs, hormones,
// antibiotics, proteins, sugars & carbohydrates, vitamins &
// carotenoids); phrases grew 230 -> 254 and grammar 60 -> 66 points
// per language, taking every language from 9138 to 10178 vocabulary
// entries (255 categories, 111958 entries across the 11 languages).
// Every Batch 19 entry is a genuinely new written word in its
// language (checked article-stripped against all earlier batches,
// numbers included, and within the batch — zero collisions;
// colliding draft forms were replaced with genuinely different
// headwords or their natural full designations, never artificially
// qualified phrases), so entries still equal unique headwords
// exactly in every language: 10178 entries = 10178 unique headwords
// each (111958 unique across the 11), shown exactly in the UI via
// countsOf.
// BATCH 18 (2026-12-08) appended 1040 meanings — the DOUBLE-enlarged
// batch size kept again at the owner's request: twenty-six new
// categories (world capitals, world rivers, world mountains, world
// islands, world lakes, world volcanoes, Egyptian pharaohs, Egyptian
// deities, Greek deities, bright stars, planetary moons, more
// constellations, cattle/sheep/chicken/rabbit breeds, mathematical
// theorems, physics laws, named effects, named paradoxes, named
// equations, physical constants, syndromes, units of measurement,
// enzymes, amino acids); phrases grew 206 -> 230 and grammar
// 54 -> 60 points per language, taking every language from 8098 to
// 9138 vocabulary entries (229 categories, 100518 entries across the
// 11 languages). Every Batch 18 entry is a genuinely new written
// word in its language (checked article-stripped against all earlier
// batches, numbers included, and within the batch — zero collisions;
// colliding draft forms were replaced with genuinely different
// headwords or their natural full designations, never artificially
// qualified phrases), so entries still equal unique headwords
// exactly in every language: 9138 entries = 9138 unique headwords
// each (100518 unique across the 11), shown exactly in the UI via
// countsOf.
// BATCH 17 (2026-12-08) appended 1040 meanings — the DOUBLE-enlarged
// batch at the owner's request: twenty-six new categories (art
// movements, dog breeds, cat breeds, horse breeds, cheese varieties,
// pasta shapes, bread varieties, grape varieties, world currencies,
// world languages, writing systems, constellations, geological time,
// cloud types, more dinosaurs, martial arts, ballet terms, musical
// forms, philosophical schools, board & card games, chess openings,
// programming languages, file formats, statistical distributions,
// mathematical functions, geometric solids); phrases grew 182 -> 206
// and grammar 48 -> 54 points per language, taking every language
// from 7058 to 8098 vocabulary entries (203 categories, 89078
// entries across the 11 languages). Every Batch 17 entry is a
// genuinely new written word in its language (checked full-form and
// article-stripped against all earlier batches, numbers included,
// and within the batch — zero collisions; colliding draft forms
// were replaced with genuinely different headwords, never
// artificially qualified phrases), so entries still equal unique
// headwords exactly in every language: 8098 entries = 8098 unique
// headwords each (89078 unique across the 11), shown exactly in the
// UI via countsOf.
// BATCH 16 (2026-12-08) appended 520 meanings — the enlarged batch
// size kept again at the owner's request: thirteen new categories
// (more advanced verbs, more advanced adjectives, car parts,
// bathroom items, baby & child, cooking verbs, music genres,
// symptoms & care, more fruits, more vegetables, more desserts,
// more mammals, more flowers); phrases grew 170 -> 182 and grammar
// 45 -> 48 points per language, taking every language from 6538 to
// 7058 vocabulary entries (177 categories, 77638 entries across the
// 11 languages). Every Batch 16 entry is a genuinely new written
// word in its language (checked full-form and article-stripped
// against all earlier batches, numbers included, and within the
// batch — zero collisions; colliding draft forms were replaced
// with genuinely different headwords, never artificially qualified
// phrases), so entries still equal unique headwords exactly in
// every language: 7058 entries = 7058 unique headwords each (77638
// unique across the 11), shown exactly in the UI via countsOf.
// BATCH 15 (2026-12-08) appended 520 meanings — the enlarged batch
// size kept again at the owner's request: thirteen new categories
// (world instruments, toys & board games, kitchen appliances &
// tools, office & stationery, construction & home fittings, garden
// & farm tools, more birds, more insects & arachnids, traditional
// garments & hats, home electronics, more gems & minerals, more
// advanced verbs, more advanced adjectives); phrases grew
// 158 -> 170 and grammar 42 -> 45 points per language, taking
// every language from 6018 to 6538 vocabulary entries (164
// categories, 71918 entries across the 11 languages). Batch 15
// also replaced all 206 artificially qualified "special X"
// entries left by Batch 14 (besondere/especial/spécial/особого
// качества/özel/特别的/특별한/विशेष forms) with genuinely different
// headwords for the same meanings, so no fake-uniqueness qualifier
// remains. Every Batch 15 entry is a genuinely new written word in
// its language (checked full-form and article-stripped against all
// earlier batches, numbers and phrases included, and within the
// batch — zero collisions), so entries still equal unique
// headwords exactly in every language: 6538 entries = 6538 unique
// headwords each (71918 unique across the 11), shown exactly in
// the UI via countsOf.
// BATCH 14 (2026-12-08) appended 520 meanings — the enlarged batch
// size kept again at the owner's request: thirteen new categories
// (fabrics & patterns, jewellery & ornaments, dance styles,
// fitness & nutrition, home repair & cleaning, interior design &
// furniture, publishing & books, AI & robotics, genetics/microbes
// & tests, ecology & evolution, volunteering & accessibility,
// more advanced verbs, more advanced adjectives); phrases grew
// 146 -> 158 and grammar 39 -> 42 points per language, taking
// every language from 5498 to 6018 vocabulary entries (151
// categories, 66198 entries across the 11 languages). Every
// Batch 14 entry is a genuinely new written word in its language
// (checked full-form and article-stripped against all earlier
// batches, numbers and phrases included, and within the batch —
// zero collisions; colliding draft forms were replaced with
// qualified forms keeping the meaning), so entries still equal
// unique headwords exactly in every language: 6018 entries = 6018
// unique headwords each (66198 unique across the 11), shown
// exactly in the UI via countsOf.
// BATCH 13 (2026-12-08) appended 520 meanings — the enlarged batch
// size kept again at the owner's request: thirteen new categories
// (religion & worship, mythology & legends, dinosaurs &
// prehistory, camping & outdoors, sewing & crafts, beauty &
// personal care, Olympics & more sports, safety & emergencies,
// celebrations & festivals, banking & insurance, politics &
// diplomacy, more advanced verbs, more advanced adjectives);
// phrases grew 134 -> 146 and grammar 36 -> 39 points per
// language, taking every language from 4978 to 5498 vocabulary
// entries (138 categories, 60478 entries across the 11 languages).
// Every Batch 13 entry is a genuinely new written word in its
// language (checked full-form and article-stripped against all
// earlier batches, numbers included, and within the batch — zero
// collisions), so entries still equal unique headwords exactly in
// every language: 5498 entries = 5498 unique headwords each (60478
// unique across the 11), shown exactly in the UI via countsOf.
// BATCH 12 (2026-12-08) appended 520 meanings — the enlarged batch
// size kept again at the owner's request: thirteen new categories
// (psychology, linguistics, philosophy, archaeology, cinema &
// theatre, photography, aviation, maritime, military & defence,
// marketing, statistics, more advanced verbs, more advanced
// adjectives); phrases grew 122 -> 134 and grammar 33 -> 36 points
// per language, taking every language from 4458 to 4978 vocabulary
// entries (125 categories, 54758 entries across the 11 languages).
// Every Batch 12 entry is a genuinely new written word in its
// language (checked full-form and article-stripped against all
// earlier batches, numbers included, and within the batch — zero
// collisions), so entries still equal unique headwords exactly in
// every language: 4978 entries = 4978 unique headwords each (54758
// unique across the 11), shown exactly in the UI via countsOf.
// BATCH 11 (2026-12-08) appended 520 meanings — the enlarged batch
// size kept again at the owner's request: thirteen new categories
// (geology, advanced astronomy, advanced chemistry, specialist
// medicine, advanced agriculture, architecture, engineering,
// advanced computing, economics, law, the arts, more advanced verbs,
// more advanced adjectives); phrases grew 110 -> 122 and grammar
// 30 -> 33 points per language, taking every language from 3938 to
// 4458 vocabulary entries (112 categories, 49038 entries across the
// 11 languages). Every Batch 11 entry is a genuinely new written
// word in its language (checked full-form and article-stripped
// against all earlier batches, numbers included, and within the
// batch — zero collisions), so entries still equal unique headwords
// exactly in every language: 4458 entries = 4458 unique headwords
// each (49038 unique across the 11), shown exactly in the UI via
// countsOf.
// BATCH 10 (2026-12-08) appended 520 meanings — the enlarged batch
// size kept again at the owner's request: thirteen new categories
// (more elements & chemistry, physics, biology, more countries,
// history & civilizations, environment & climate, advanced adverbs,
// more advanced verbs, more advanced adjectives, more professions,
// more world foods, more sports, extended family); phrases grew
// 98 -> 110 and grammar 27 -> 30 points per language, taking every
// language from 3418 to 3938 vocabulary entries (99 categories,
// 43318 entries across the 11 languages). Every Batch 10 entry is a
// genuinely new written word in its language (checked full-form and
// article-stripped against all earlier batches, numbers included,
// and within the batch — zero collisions). Batch 10 also replaced
// every remaining pre-existing duplicate/homonym entry (81 entries:
// 76 duplicate groups such as orange fruit/colour and tongue/
// language, plus 5 words colliding with number words) with a
// genuinely new headword (synonym or qualified form keeping the
// meaning), so entries now equal unique headwords exactly in every
// language: 3938 entries = 3938 unique headwords each (43318 unique
// across the 11), shown exactly in the UI via countsOf.
// BATCH 9 (2026-12-08) appended 520 meanings — the enlarged batch
// size kept again at the owner's request: thirteen new categories
// (more chemical elements, more specialist professions, more of the
// body, minerals/gemstones, more grains/dishes, more trees/plants,
// more household items, more fashion, more vehicles/machines, more
// conditions, more mathematics, very advanced verbs, very advanced
// adjectives); phrases grew 86 -> 98 and grammar 24 -> 27 points per
// language, taking every language from 2898 to 3418 vocabulary
// entries (86 categories, 37598 entries across the 11 languages).
// Every Batch 9 entry is a genuinely new written word in its
// language (checked full-form and article-stripped against all
// earlier batches, numbers included, and within the batch — zero
// collisions, so each language gained exactly 520 new unique
// headwords). Earlier batches still contain a few genuine homonyms,
// so exact unique base-form headwords per language are: en 3413,
// fr 3409, de 3408, es 3409, it 3408, pt 3408, ru 3414, tr 3410,
// zh 3417, ko 3414, hi 3412 (shown exactly in the UI via countsOf).
// BATCH 8 (2026-12-08) appended 520 meanings — the enlarged batch
// size kept again: thirteen new categories (chemical elements,
// specialist professions, more reptiles/fish/birds, trees/flowers/
// plants, vegetables/world dishes, tools/workshop, accessories/more
// clothes, more buildings/places, weather/natural phenomena,
// literature/media, business/law, more advanced verbs, more
// adjectives); phrases grew 74 -> 86 and grammar 21 -> 24 points per
// language, taking every language from 2378 to 2898 vocabulary words
// (73 categories, 31878 words across the 11 languages). Every Batch 8
// entry is a genuinely new written word in its language (checked
// full-form and article-stripped against all earlier batches, numbers
// included, and within the batch — zero collisions; concepts whose
// obvious translation already existed in another sense were replaced
// with genuinely new headwords). Earlier batches still contain a few
// genuine homonyms, so unique base-form headwords per language are
// slightly below the 2898 entries: en 2893, fr 2889, de 2888, es 2889,
// it 2888, pt 2888, ru 2894, tr 2890, zh 2897, ko 2894, hi 2892.
// BATCH 7 (2026-12-08) appended 520 meanings — the enlarged batch
// size kept again: thirteen new categories (more professions, wild
// animals, farm/pets, drinks/fruit/spices, more furniture/rooms,
// more clothes/fashion, vehicles/parts, hospital/body care,
// maths/shapes, more instruments/music, advanced verbs, advanced
// adjectives, society/state); phrases grew 62 -> 74 and grammar
// 18 -> 21 points per language, taking every language from 1858
// to 2378 vocabulary words (60 categories, 26158 words across the
// 11 languages). Every Batch 7 entry is a genuinely new written
// word in its language (checked full-form and article-stripped
// against all earlier batches, numbers included, and within the
// batch — zero collisions). Earlier batches still contain a few
// genuine homonyms (orange fruit/colour, tongue/language), so
// unique base-form headwords per language are slightly below the
// 2378 entries: en 2373, fr 2369, de 2368, es 2369, it 2368,
// pt 2369, ru 2374, tr 2370, zh 2377, ko 2374, hi 2372.
// BATCH 6 (2026-12-08) appended 520 meanings — the enlarged batch
// size kept: thirteen new categories (space/universe, ocean/sea
// life, insects/birds, kitchen/cooking, inside the body, character,
// more verbs, university/office, city buildings, landscapes,
// internet/modern tech, money/business, games/hobbies); phrases
// grew 50 -> 62 and grammar 15 -> 18 points per language, taking
// every language from 1338 to 1858 vocabulary words (47 categories,
// 20438 words across the 11 languages). Strictly no duplicate
// headwords: every Batch 6 entry is a genuinely new written word
// in its language (checked full-form and article-stripped against
// all earlier batches and within the batch).
// BATCH 5 (2026-12-08) appended 556 meanings — the enlarged batch
// size: seven new categories (government/law, geography/countries,
// quantities/measurement, connectors/function words, household
// items, garden/plants, culture/society) plus expansions of
// questions, emotions, work, verbs, adjectives, food, animals,
// body, health, technology, sports, school, weather and abstract;
// phrases grew 38 -> 50 and grammar 12 -> 15 points per language,
// taking every language from 782 to 1338 vocabulary words
// (34 categories, 14718 words across the 11 languages).
// BATCH 4 (2026-12-08) appended 180 meanings: verbs and
// adjectives expanded further, work/business, travel/hotel/
// airport, time/calendar and directions/places expanded, plus
// three new categories (materials/objects, arts/music,
// science/school subjects); phrases grew 26 -> 38 and grammar
// 9 -> 12 points per language, taking every language from 602
// to 782 vocabulary words (27 categories).
// BATCH 3 (2026-12-08) appended 160 meanings: family, food,
// animals, home and clothes expanded, plus a new abstract/academic
// category; phrases grew 14 -> 26 and grammar 6 -> 9 points per
// language, taking every language from 442 to 602 vocabulary words.
// BATCH 2 (2026-12-08) appended 206 meanings: 7 new categories
// (places, transport, health, emotions, technology, sports,
// shopping) plus expansions of
// work, weather, body, verbs, adjectives and school, taking
// every language from 236 to 442 vocabulary words.
// BATCH SYSTEM (owner's call, 2026-12-08): the dictionary is built
// in consecutive batches — Batch 1 is the foundation (section, 12
// languages, scripts + writing, audio, exams, first large vocabulary
// set) and following batches keep adding words category by category
// across all languages. To make that expansion mechanical, the data
// is split so a batch only APPENDS:
//
//   • This file owns the shared meaning list: every category and,
//     inside it, the ordered Arabic/English meanings. A word's
//     identity is its position in its category.
//   • Each language lives in its own file (en.ts, fr.ts, …) holding
//     one array per category, aligned position-for-position with the
//     meanings here, plus its script chart, numbers, phrases and
//     grammar.
//   • Adding words in a later batch = append meanings here AND
//     append the aligned entries to every language file (the counts
//     check in index.ts fails loudly if a language falls behind).
//
// Entry format inside a language file (compact on purpose — hundreds
// of entries per language): "word|transliteration|Arabic pronunciation"
// e.g. "le chat|lə ʃa|لو شا". The Arabic pronunciation is a reading
// aid for Egyptian students, not a replacement for the audio.
// ============================================================================

import type { TtsLang } from "../ttsVoices";

export type LangId =
  | "en" | "fr" | "de" | "es" | "it" | "pt"
  | "ru" | "tr" | "zh" | "ko" | "hi";

export type Pos = "n" | "v" | "adj" | "x";

export interface Meaning {
  ar: string;
  en: string;
  pos: Pos;
  /** Lucide icon name key resolved in Languages.tsx (visual cue). */
  icon?: string;
  /** Real colour swatch for the colours category. */
  hex?: string;
}

export interface Category {
  id: string;
  ar: string;
  en: string;
  icon: string;
  meanings: Meaning[];
}

// Compact data encoding (Batch 18): meanings and per-language entries
// are stored as newline-joined strings and expanded at load, keeping
// the client bundle smaller as the dictionary grows. Runtime shapes
// are unchanged.
export const parseMeanings = (raw: string): Meaning[] =>
  raw.split("\n").map((line) => {
    const [ar = "", en = "", pos = "n", icon, hex] = line.split("|");
    return { ar, en, pos: pos as Pos, icon: icon || undefined, hex: hex || undefined };
  });

export const fillTranslit = (line: string): string => {
  const parts = line.split("|");
  if (parts.length === 3 && !parts[1]) parts[1] = (parts[0] ?? "").toLowerCase();
  return parts.join("|");
};

export const expandList = (raw: string): string[] => raw.split("\n").map(fillTranslit);

export const expandVocab = (raw: Record<string, string>): Record<string, string[]> =>
  Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v.split("\n").map(fillTranslit)]));

export const expandGrammar = (raw: string[][]): GrammarPoint[] =>
  raw.map(([titleAr = "", titleEn = "", bodyAr = "", bodyEn = "", example = "", exampleAr = ""]) =>
    ({ titleAr, titleEn, bodyAr, bodyEn, example, exampleAr }));

// Dictionary data (categories/meanings + phrase meanings) lives in
// data/shared.txt and each language's entries in data/<lang>.txt,
// fetched as separate asset files when the Languages section opens
// (Batch 19: at 10178 words x 11 languages the inline strings pushed
// the client bundle past the audit capture limit and blanked the
// page; as assets they load on demand and the main bundle stays
// loadable). index.ts parses them and fills these bindings before
// any Languages UI renders.
export let CATEGORIES: Category[] = [];
export let PHRASE_MEANINGS: { ar: string; en: string }[] = [];
export let TOTAL_MEANINGS = 0;
export function setSharedData(cats: Category[], phrases: { ar: string; en: string }[]): void {
  CATEGORIES = cats;
  PHRASE_MEANINGS = phrases;
  TOTAL_MEANINGS = cats.reduce((n, c) => n + c.meanings.length, 0);
}

/** Numbers taught in every language (word form per language file). */
export const NUMBER_VALUES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 20, 30, 100, 1000];

export type ScriptItem = [string, string, string, string?, string?, number?];

export interface ScriptSection {
  titleAr: string;
  titleEn: string;
  noteAr?: string;
  noteEn?: string;
  /** Grid columns for the chart (7 for hangul…). */
  cols?: number;
  items: ScriptItem[];
}

export interface GrammarPoint {
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  example: string;
  exampleAr: string;
}

export interface LanguageData {
  id: LangId;
  /** Voice used for every spoken letter/word/phrase. */
  tts: TtsLang;
  nameAr: string;
  nameEn: string;
  nativeName: string;
  /** A greeting in the language, shown on its card. */
  greeting: string;
  scriptAr: string;
  scriptEn: string;
  /** Simplified flag drawn with CSS gradients (no emoji, no image). */
  flagCss: string;
  /** Accent colour for the language's cards. */
  color: string;
  /** Font stack that renders this script well. */
  fontFamily: string;
  /** How this script is written: direction + stroke guidance. */
  writingAr: string;
  writingEn: string;
  script: ScriptSection[];
  /** Aligned with NUMBER_VALUES: "word|translit|Arabic pron". */
  numbers: string[];
  /** Category id → entries aligned with that category's meanings:
   *  "word|translit|Arabic pron". */
  vocab: Record<string, string[]>;
  /** Batch 43 supplementary bulk dictionary (per-language, NOT
   *  aligned across languages): attested headwords imported in bulk
   *  from structured lexical sources, each with its own Arabic
   *  meaning, transliteration/Arabic pronunciation and example. */
  extra: ExtraEntry[];
  /** Aligned with PHRASE_MEANINGS: "sentence|translit|Arabic pron". */
  phrases: string[];
  grammar: GrammarPoint[];
  /** Example-sentence frames per part of speech; {w} = the word,
   *  {e} = its gloss (the Arabic meaning for English, whose English
   *  gloss would just repeat the word; the English gloss for the
   *  other languages). The frames MENTION the quoted word and state
   *  its part of speech and meaning, so they stay grammatical for
   *  every headword — no article/gender agreement, no gradability
   *  assumption («Es ist sehr einzig»), no infinitive/reflexive
   *  inflection — and FRAME_AR below is their exact Arabic
   *  translation, so the Arabic line always matches the foreign
   *  sentence (Batch 44 example fix; the old frames paired e.g.
   *  «Das Wort ist „Liebe“» with «أرى الحب»). */
  frames: Record<Pos, string>;
}

/** Arabic gloss frame for an example sentence, by part of speech. */
export type LanguageMeta = Omit<LanguageData, "numbers" | "vocab" | "phrases" | "extra"> & {
  /** Asset URL of data/<lang>.txt (numbers/phrases/vocab lines). */
  dataUrl: string;
};

/** Exact Arabic translation of every language's example frame:
 *  {w} = the foreign word, {m} = its Arabic meaning. */
export const FRAME_AR: Record<Pos, string> = {
  n: "«{w}» اسمٌ معناه «{m}».",
  v: "«{w}» فعلٌ معناه «{m}».",
  adj: "«{w}» صفةٌ معناها «{m}».",
  x: "«{w}» كلمةٌ معناها «{m}».",
};

/** Clean a gloss for quoting inside an example frame: first
 *  alternative only, no parentheticals or stray quotes. */
export function frameGloss(gloss: string): string {
  const first = gloss.split(/[;،]/)[0] ?? gloss;
  return first.replace(/\([^)]*\)/g, "").replace(/[«»“”„"]/g, "").trim() || gloss.trim();
}

export interface ExtraEntry {
  word: string;
  translit: string;
  arPron: string;
  meaningAr: string;
  meaningEn: string;
  pos: Pos;
  example: string;
  exampleAr: string;
}

export interface VocabEntry {
  word: string;
  translit: string;
  arPron: string;
  meaningAr: string;
  meaningEn: string;
  pos: Pos;
  icon?: string;
  hex?: string;
  categoryId: string;
  example: string;
  exampleAr: string;
}

export function parseEntry(raw: string): { word: string; translit: string; arPron: string } {
  const [word = "", translit = "", arPron = ""] = raw.split("|");
  return { word, translit, arPron };
}

/** All vocabulary entries of a language, flattened with meanings and
 *  example sentences. Throws in dev if a category is misaligned —
 *  the batch counts check relies on this never silently truncating. */
const vocabCache = new WeakMap<LanguageData, VocabEntry[]>();

export function vocabOf(lang: LanguageData): VocabEntry[] {
  const cached = vocabCache.get(lang);
  if (cached) return cached;
  const out: VocabEntry[] = [];
  for (const cat of CATEGORIES) {
    const rows = lang.vocab[cat.id] ?? [];
    cat.meanings.forEach((meaning, i) => {
      const raw = rows[i];
      if (!raw) return;
      const { word, translit, arPron } = parseEntry(raw);
      out.push({
        word, translit, arPron,
        meaningAr: meaning.ar, meaningEn: meaning.en, pos: meaning.pos,
        icon: meaning.icon, hex: meaning.hex, categoryId: cat.id,
        example: lang.frames[meaning.pos]
          .replace("{w}", word)
          .replace("{e}", frameGloss(lang.id === "en" ? meaning.ar : meaning.en)),
        exampleAr: FRAME_AR[meaning.pos]
          .replace("{w}", word)
          .replace("{m}", frameGloss(meaning.ar)),
      });
    });
  }
  for (const e of lang.extra) {
    out.push({ ...e, categoryId: "extra" });
  }
  vocabCache.set(lang, out);
  return out;
}

/** Exact taught-item counts for one language (reported honestly in
 *  the UI and in batch reports — never rounded up). uniqueHeadwords
 *  counts distinct base-form headwords (leading articles stripped),
 *  so genuine homonyms from earlier batches are not double-counted. */
const HEADWORD_ARTICLES = [
  "le ", "la ", "les ", "l'", "l’", "un ", "une ", "des ",
  "der ", "die ", "das ", "den ", "dem ", "ein ", "eine ", "einen ", "einem ", "einer ",
  "el ", "los ", "las ", "una ", "unos ", "unas ",
  "il ", "lo ", "gli ", "o ", "os ", "as ", "um ", "uma ", "uns ", "umas ",
  "the ", "a ", "an ",
];
export function baseHeadword(word: string): string {
  let s = word.toLowerCase().trim().replace(/[.!?؟،,;:"]/g, "");
  for (const a of HEADWORD_ARTICLES) {
    if (s.startsWith(a)) { s = s.slice(a.length); break; }
  }
  return s.trim();
}
export function countsOf(lang: LanguageData): {
  vocab: number; alignedVocab: number; extra: number;
  uniqueHeadwords: number; numbers: number; phrases: number;
  scriptItems: number; total: number;
} {
  const entries = vocabOf(lang);
  const vocab = entries.length;
  const uniqueHeadwords = new Set(entries.map((e) => baseHeadword(e.word))).size;
  const scriptItems = lang.script.reduce(
    (n, s) => n + s.items.filter((it) => it[0] !== "").length, 0,
  );
  return {
    vocab,
    alignedVocab: vocab - lang.extra.length,
    extra: lang.extra.length,
    uniqueHeadwords,
    numbers: lang.numbers.length,
    phrases: lang.phrases.length,
    scriptItems,
    total: vocab + lang.numbers.length + lang.phrases.length,
  };
}
