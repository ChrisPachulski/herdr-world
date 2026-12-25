// How the ship's books are named (books/titles.js), subject by subject: 'names' the single volumes', 'sets' those
// that run to several, 'by' who writes them, 'at' who prints them. {slots} are filled from words.js and
// [one|or the other] picks.
const lines = (text) => text.trim().split('\n').map((line) => line.trim()).filter(Boolean);

export const SUBJECTS = {
  history: { names: lines(`
    A Short History of {place}
    A Shorter History of {place}
    {place} under the {people}
    The {people} in {place}
    What the {people} Ate
    How {place} Was Lost
    {place} Before the Fire
    The Siege of {place}, Hour by Hour
    Nine Days in {place}
    A Street in {place}
    {time}: An Eye-Witness Account
    {time} and After
    Life and Death in {time}
    Who Started {time}?
    The {trade} of {place}
    The Guild of {trade}, {year}-{year}
    {year}: The Year Nothing Happened
    {year}, and Who Was to Blame
    The Winter of {year}
    Letters from {place}, {year}
    The {people} at Table
    The {people} at Sea
    The {people}: A Reassessment
    The {people} Reconsidered, Again
    In Defence of the {people}
    The Lost Ledgers of {place}
    The Bread Riots of {place}
    The Night Watch of {place}
    Roads Out of {place}
    The Bishop, the {beast} and the Mob: {place}, {year}
    {place} by Lamplight
    {place} Underground
    The [Bridges|Wells|Gates|Walls|Bells|Markets|Cellars|Clocks] of {place}
    Kings, Queens and {trade}
    A People’s History of {place}
    Everyday Life in {time}
    The Economic Causes of {time}
    {time}: Sources and Documents
    The {adj} Century
    The {adj} Parliament
    The {adj} Queen and Her Enemies
    The Last {people}
    The First {people}
    The Man Who Sold {place}
    The Woman Who Saved {place}
    {place} and the {people}: Eight Lectures
    A Child’s Guide to {time}
    {time}, as Told to My Grandchildren
    The {thing} That Changed History
    How the {thing} Came to {place}
    Taxation in {time}
    Fashion and Hats in {time}
    [Coins|Buttons|Spoons|Shoes|Wigs|Drains] of {time}
    {place} at War
    {place} at Peace, for Once
    They Were There: {time}
    Everything the {people} Got Right
    An Atlas of {time}
    Notes on the Fall of {place}
    Not Quite the End of {place}
  `), sets: ['The Decline of {place}', 'A Complete History of the {people}', 'The Annals of {place}', 'The Cambridge Companion to {time}', 'The State Papers of {place}', 'The Chronicles of {time}', 'The Rise, Fall and Rise of the {people}'], by: 'don', at: ['OXFORD', 'CAMBRIDGE', 'LONDON', 'EDINBURGH', 'LEIDEN', 'BASEL'] },

  worlds: { names: lines(`
    Moons of {world}
    A Traveller’s History of {world}
    {world} and Its Neighbours
    {world}: The Early Settlements
    The Wars of {world}, Abridged
    {world} on Foot
    {world} on Nine Credits a Day
    The {people} of {world}
    The {adj} Kings of {world}
    The {adj} Emperor of {world}
    Etiquette on {world}
    The Constitution of {world}, with Jokes Removed
    The Colony at {world}
    Why Nobody Lives on {world}
    Everybody Out: The Evacuation of {world}
    The Libraries of {world}
    The Seas of {world}
    The {land} Dwellers of {world}
    The Birds of {world}, If They Are Birds
    The Songs of {world}
    Funerals of {world}
    Weather on {world}: A Warning
    Notes Towards a Map of {world}
    The Railways of {world}
    A Winter on {world}
    A {trade_one} on {world}
    My Year Among the {people}
    A Field Guide to the {people}
    How to Lose to the {people}
    How to Talk to {people}
    The {people}: Do Not Feed
    Trade Routes of {world}
    Parish Registers of {world}
    {world} from Orbit
    The Second Moon of {world}
    {world}, Twinned with {place}
    A Schoolroom History of {world}
    Folk Tales from {world}
    The Doors of {world}
    The Ruins of {world} and What Is Living in Them
    Under Three Suns: {world}
    The Long Night of {world}
    A Glossary of {world}
    {world} Revisited, Unwisely
    A Short Stay on {world}
    Gravity and Manners on {world}
    {world}: Is It Safe?
    The Siege Diaries of {world}
    The {world} Question
    Postcards from {world}
    Who Owns {world}?
    A Botanist on {world}
    The Trial of {world}
    The {adj} Archive of {world}
    The Market Towns of {world}
    Before the {people} Came to {world}
    {world}: The Untold Weekend
    The Uninvited: {people} on {world}
    The Census of {world}
    The Lighthouse at {world}
  `), sets: ['The Encyclopaedia of {world}', 'The Fall of {world}', 'The High Council Minutes: {world}', 'A Gazetteer of {world}', 'The Wars of the {people}', 'Proceedings of the {world} Society'], by: 'far', at: ['ARCADIA', 'NEW EARTH', 'THE CAPITOL', 'LUNA', 'KASTERBOROUS', 'OLD HARROW'] },

  time: { names: lines(`
    Time and the {trade_one}
    {study} for Time Travellers
    {num} Paradoxes and How to Leave Them
    An Introduction to {study}
    {study}: The Hard Bits
    Fixed Points in {place}, {year}
    On Meeting Oneself in {place}
    The {thing} Paradox
    The {beast} Paradox
    The Grandfather’s Reply
    Before and After {year}
    Yesterday Week: Essays on {idea}
    Causality in {place}
    The {land} at the End of Time
    The Physics of {idea}
    Tenses for Travellers: {year} to {year}
    Wednesday Did Not Take Place
    Loops, Knots and {things}
    The Vortex in {sky}
    A Theory of {sky}
    Bootstraps and {things}
    When Is {place}?
    The Untempered Schism: {num} Views
    The Slow Path to {year}
    How to Arrive in {year}
    Eight Minutes in {year}
    {year} Will Have Been
    A Calendar for {world}
    The Lost Hour of {place}
    The Missing {sky}
    The Laws of Time, with Exceptions for {trade}
    Clocks That Run Backwards in {place}
    The Hour of the {beast}
    What the {thing} Remembered
    Chronology of {world}, in No Order
    Seven Kinds of Never
    The {people} and the Fourth Dimension
    Time Tables of {place}
    The {adj} Hour
    The {adj} Second
    On the Weight of an Hour in {place}
    Rust, Moth and {year}
    An Hour Ago Tomorrow: {place}
    The Persistence of {idea}
    Eternity: {num} Objections
    Tea Breaks in Eternity
    The Time of the {plant}
    Duration: A Study in {idea}
  `), sets: ['Elements of {study}', 'The Matrix Extracts', 'A Treatise on {study}', 'Collected Paradoxes of {place}', 'The {year} Lectures on Time'], by: 'far', at: ['THE ACADEMY', 'THE CAPITOL', 'PRYDON', 'LONDON', 'GENEVA'] },

  physick: { names: lines(`
    A Treatise on {study}
    First Principles of {study}
    {study} Without Tears
    {study} Made Plain
    {study} in Everyday Life
    {study}, Ancient and Modern
    The Trouble with {study}
    The {adj} Science: {study}
    {study} for the {trade_one}
    {study} for Ladies and Gentlemen
    Experiments in {study}
    Experiments with {things}
    Experiments with {food}
    Conversations on {study}
    Doubts Concerning {study}
    An Enquiry into {sky}
    On the Nature of {sky}
    On the Cause of {sky}
    On the Colour of {sky}
    Six Lectures on {sky}
    The Motion of {things}
    The Chemistry of {food}
    The Chemistry of a {thing}
    The Mathematics of {things}
    The Geometry of the {beast}
    The Vibrations of {things}
    Light, Heat and {food}
    Forces at Work in a {thing}
    Refraction and {idea}
    The Bending of Light at {place}
    Comets over {place}
    Stars over {place}
    A {place} Observer’s Handbook
    The Double Stars of {world}
    Meteorites of {place}
    Atoms, {things} and Other Small Matters
    Electricity and the {beast}
    What Holds the Moon Up
    Why {sky}?
    The Speed of {idea}
    Half-Lives: A Memoir of {study}
    The Error in {study}
    A Correction to {study}
    A Reply to a Correction to {study}
    The {place} Papers on {study}
    Laboratory Notes, {place}, {year}
    How to Weigh a {beast}
    How to Weigh a Planet: {world}
    The Pendulum at {place}
    Air Pressure at {place}
    {num} Things Newton Missed
    Problems in {study}, with Answers
    Problems in {study}, without Answers
    A Natural Philosophy of {things}
    The Universe in a {thing}
    Dark Matter and {food}
  `), sets: ['Transactions of the {place} Philosophical Society', 'A System of {study}', 'Outlines of {study}', 'The Collected Papers of {first} {sur}', 'Annals of {study}'], by: 'don', at: ['LONDON', 'CAMBRIDGE', 'GÖTTINGEN', 'UPPSALA', 'LEIPZIG', 'BOSTON'] },

  nature: { names: lines(`
    The {beast}: A Life
    {beasts} of {place}
    {beasts} of the British Isles
    {beasts} of {world}
    The Secret Life of {beasts}
    A Monograph on {beasts}
    {beasts} I Have Known
    In Search of the {adj} {beast}
    The Year of the {beast}
    Living with {beasts}
    {beasts} at Night
    The Song of the {beast}
    The Case for {beasts}
    Do {beasts} Dream?
    Can {beasts} Count?
    A Field Guide to {beasts}
    A Pocket Book of {beasts}
    The Observer’s Book of {beasts}
    Tracks and Signs of {beasts}
    The {beast} in {sky}
    The Intelligence of {beasts}
    The {plant} and Its Friends
    {plant} and {plant}: A Quarrel
    The {plant} Hunters of {place}
    Flora of {world}
    Flora of {place}
    The Wild Flowers of {place}
    The Mushrooms of {place}, Edible and Otherwise
    Poisonous Plants of {world}
    A History of the {plant}
    The {plant} in {sky}
    The {plant}: Its Cultivation and Revenge
    Carnivorous Plants of {place}
    Trees That Walk: {world}
    The {land} in {sky}
    A Naturalist in {place}
    A Naturalist on {world}
    A Naturalist up a Tree in {place}
    The Shells of {place}
    The Rock Pools of {place}
    The Caves of {place}
    Fossils of {place}
    Eggs of {place}
    Butterflies of {world}
    Hedgerows of {place}
    Pond Life of {place}
    The Migration of {beasts}
    Whatever Happened to the {beast}?
    The {beast} Who Came to Stay
    A {beast} in the House
    Extinct, or Merely Shy? {beasts}
    Slugs, {beasts} and Other Neighbours
    {num} {beasts}
    The {adj} {beast} of {place}
    The Voices of {beasts}
    Soils of {world}
  `), sets: ['The Natural History of {place}', 'The Birds of {place}', 'The Flora of {place}', 'A Bestiary of {world}', 'The Zoology of the Voyage of the {ship}'], by: 'don', at: ['LONDON', 'SELBORNE', 'KEW', 'PARIS', 'LYME REGIS'] },

  cookery: { names: lines(`
    {food} for All Seasons
    {num} Ways with {food}
    {food} and {food}
    The {place} Kitchen
    The {place} Cookery Book
    The {world} Cookery Book
    Cooking for {people}
    Cooking for One {beast}
    Cooking on a {engine}
    Mrs {sur}’s {food}
    Mrs {sur}’s Household Receipts
    Mrs {sur}’s Third-Best {food}
    Aunt {first}’s {food}
    {food}: A Biography
    {food}: Its Use and Abuse
    A Brief History of {food}
    The Perfect {food_one}
    {food} for Beginners
    {food} Without Fear
    {food} in Wartime
    Say It with {food}
    Suppers in {place}
    Breakfast in {place}
    A {place} Larder
    A Baker’s Year in {place}
    Pickling, Potting and {food}
    The Cook’s Quarrel with {food}
    The {trade_one}’s Lunch
    Dinner for {num}
    Leftovers of {world}
    Eating Out on {world}
    Is It Cooked? {world} on a Plate
    {food} by Candlelight
    The {adj} Kitchen
    The {adj} Teapot
    Teas of {place}
    Teas of {world}
    Afternoon Tea on {world}
    Feasts of the {people}
    Food of the {people}
    What to Do with {food}
    The Trouble with {food}
    Enough {food} for an Army
    Sauces of {place}
    Sweets of {place}
    Puddings of {time}
    Invalid Cookery, with {food}
    The {food} Question
    Never Trust {food}
    My Life in {food}
    {place} and Its {food}
    Edible {world}
    A Picnic at {place}
    Banquets of {time}
    One Pan, {num} Guests
    From Our Table in {place}
  `), sets: ['The Complete {place} Cook', 'Mrs {sur}’s Book of the Kitchen', 'The Larder: {food}', 'A Dictionary of {food}'], by: 'cook', at: ['LONDON', 'PARIS', 'LYON', 'BATH', 'NEW YORK', 'NAPLES'] },

  crime: { names: lines(`
    {crime} in the {room}
    {crime} at {sur} Hall
    {crime} on the {place} Express
    {crime} at {num} O’Clock
    {crime} by {thing}
    {crime} Before {food_one}
    {crime} Wore a {adj} Hat
    A {thing} for the Corpse
    A {plant} for the Inspector
    Death of a {trade_one}
    Death in {sky}
    Death at {place}
    Death of the {adj} {beast}
    Death Takes the {room}
    Death Among the {beasts}
    Death Comes to {sur} Parva
    The Body in the {room}
    The Body Under the {plant}
    The {trade_one} Did Not Do It
    The {trade_one} Vanishes
    The {adj} {trade_one}
    The {adj} Alibi
    The {adj} Corpse
    The {adj} Constable
    The {place} Poisoner
    The {place} Affair
    The {place} Diamonds
    The Clue of the {adj} {thing}
    The Case of the {adj} {beast}
    The Case of the {num} {things}
    The Mystery of the {adj} {thing}
    The {thing} Murders
    The {plant} Murders
    The Riddle of {sur} Towers
    The Vicar, the {thing} and the Body
    Inspector {sur} Investigates
    Inspector {sur} Takes the {place} Train
    Inspector {sur} and the {adj} {thing}
    Inspector {sur} Regrets
    Miss {sur} Listens In
    Miss {sur} and the {room} Mystery
    Miss {sur}’s Last Case but One
    Who Killed {first} {sur}?
    Who Moved the {thing}?
    Nobody Liked {first}
    {num} Suspects
    One {thing} Too Many
    Exit a {trade_one}
    Blood on the {thing}
    Blood on the {plant}
    A Bad Night for {trade}
    A Nice Quiet {crime}
    An {crime_an} at {place}
    Not in Front of the Coroner
    Curtains for {first} {sur}
    Goodnight, Constable {sur}
    The Third {thing}
    The {sky} Murders
    Hang Up Your {thing}, Mr {sur}
    The Wasp, the {thing} and the Wardrobe
  `), sets: ['The Casebook of Inspector {sur}', 'Notable Trials: {place}', 'The {sur} Mysteries', 'The Memoirs of a {place} Detective'], by: 'novel', at: ['CRIME CLUB', 'THE GREEN LAMP', 'SIXPENNY', 'NEW YORK', 'LONDON'] },

  verse: { names: lines(`
    {sky} over {place}
    {sky}, {sky} and Other Poems
    Songs of {place}
    Songs for a {trade_one}
    Songs Without {things}
    Sonnets to a {thing}
    Sonnets to a {trade_one}
    Odes to {food}
    Ode on a {adj} {thing}
    Lines Written near {place}
    Lines Written in a {room}
    Lines on the Loss of a {thing}
    Lines on Leaving {world}
    The {adj} {plant}
    The {plant} and the {thing}
    {plant}: Collected Poems
    {num} Poems
    {num} Elegies for {place}
    An Elegy for {beasts}
    An Elegy in {sky}
    A {plant} in {sky}
    Notes from a {adj} {land}
    Verses for the {people}
    Verses Found in a {thing}
    Ballads of {place}
    Ballads of the {people}
    The Ballad of {first} {sur}
    Haiku for {beasts}
    Haiku from {world}
    Limericks of {place}, Unexpurgated
    Nonsense for {beasts}
    Love Poems to a {beast}
    Late Poems, Mostly {sky}
    Early Poems, Chiefly {idea}
    The {beast} at {sky}
    The {beast}’s Lament
    {idea}, and Other Weathers
    {sky} Songs
    To {first}, in {sky}
    To {first}, Who Will Not Read This
    What the {beast} Said to the {plant}
    Rhymes for {idea}
    Psalms of {world}
    Hymns to {god}
    Harvest at {world}
    Minor Moons: Poems
    The {land} Without a Name
    The {land} in {sky}: Verses
    Small Hours at {place}
    Slim Volume, {year}
    Unposted: Poems to {first}
    An Alphabet of {idea}
    {thing}, {thing}, {beast}
    Four Seasons on {world}
    The Bright {sky}
    A Handful of {sky}
  `), sets: ['The Poetical Works of {first} {sur}', 'An Anthology of {place} Verse', 'The Oxford Book of {world} Verse', 'The {adj} Garland'], by: 'poet', at: ['THE HARE PRESS', 'LONDON', 'DUBLIN', 'PARIS', 'THE CUALLIN PRESS', 'BOSTON'] },

  manual: { names: lines(`
    {engine} {part}: Service Manual
    {engine} {part}: Parts List
    {engine} {part}: Fault Finding
    {engine} {part}: Known Faults, Supplement {small}
    {engine} {part}: What Not to Press
    {engine} Handbook
    {engine} Handbook, {place} Edition
    {engine} Owner’s Workshop Manual
    {engine} Wiring Diagrams, Sheet {small}
    {engine} Emergency Procedures
    The {part} and Its Moods
    The {part}: Theory and Practice
    The {part} Explained at Last
    Care of the {part}
    Care and Feeding of the {part}
    Overhauling the {part}
    Replacing the {part} with a {thing}
    The Home {part}
    Your First {part}
    {part}: Do Not Remove
    {part} Tolerances, Table {small}
    {part} Calibration at {world}
    {part} Failure: {num} Case Studies
    Lubrication of the {part}
    Notes on a Leaking {part}
    Recall Notice: {part}, {year}
    Installing Your {part}
    Regulations for {part} Inspectors
    The {trade_one}’s Pocket {part}
    Practical {study}
    Practical {study} for {trade}
    Workshop Practice for {trade}
    Sonic Settings {small}00 to {small}99
    Setting {small}{small}B: Uses and Regrets
    Drains and Sewers of {place}
    Lift Maintenance, {place}
    Escalators of {place}: Lubrication
    Signals and Points, {place} Section
    Bridge Loads, {place}
    Air Locks: {num} Mistakes
    Teleport Etiquette for {trade}
    Robots: A {trade_one}’s Guide
    How to Mend a {thing}
    How to Mend a {thing} in Zero Gravity
    How to Build a {thing} from a {thing}
    The Repair of {things}
    Boiler Room Log, {year}
    Test Card Annual, {year}
    Standing Orders, {place} Depot
    Knots for {trade}
    Knots, Splices and {things}
    Valves I Have Known
    Hyperdrives: Do They Leak?
    Fuses of {world}
    Spanners of {place}
  `), sets: ['{engine} Technical Manual', 'The {part} Compendium', 'Handbook of {study}', 'Workshop Tables: {part}'], by: 'office', at: ['DRAWING OFFICE', 'WORKS DEPT', 'DOCK 7', 'HER MAJESTY’S STATIONERY', 'SWINDON', 'THE YARD'] },

  travel: { names: lines(`
    To {place} by {thing}
    To {place} by {beast}
    To {place} and Back
    From {place} to {place}
    From {place} to {place} in a Bad Temper
    From {place} to {world}
    {place} on Foot
    {place} in {sky}
    {place} in the Rain
    {place} for Pleasure
    {place} with a {thing}
    A Tour of {place}
    A Walk Round {place}
    A Month in {place}
    A Wet Week in {place}
    A Wrong Turning at {place}
    A Guide to {place}
    A Guide to {place}’s Tea Rooms
    A {trade_one} in {place}
    A {trade_one} Abroad
    A Lady’s Ride Through {place}
    An Innocent in {place}
    Across {place} with {num} {beasts}
    Down the River to {place}
    Over the Hills to {place}
    The Road to {place}
    The Slow Train to {place}
    The Night Boat to {place}
    The Last Bus to {place}
    The Back Streets of {place}
    The Rooftops of {place}
    The Inns of {place}
    The Lost Luggage of {place}
    By Balloon to {place}
    By Canal to {place}
    Beyond {place}
    Beyond the {adj} {land}
    Lost in {place}
    Snowed In at {place}
    Letters Home from {world}
    Hitching to {world}
    A Package Holiday to {world}
    Bradshaw’s Guide to {place}, {year}
    Baedeker’s {place}, {year}
    Seaside {place}
    The {adj} Road
    The {adj} Harbour
    The Tourist’s {place}
    Phrases for {place}
    Sketches of {place}
    Sleeping Rough in {place}
    Queues of {place}
    Good Views Near {place}
    Benches of {place}
    Bench to Bench: {place} at Leisure
    I Never Meant to Visit {place}
    We Were Told {place} Was Warm
  `), sets: ['Travels in {place}', 'Voyages of the {ship}', 'The Picturesque Tour of {place}', 'Journeys to {world}'], by: 'person', at: ['JOHN MURTLE', 'LONDON', 'NEW YORK', 'PARIS', 'ALBEMARLE ST'] },

  novel: { names: lines(`
    The {trade_one}’s Daughter
    The {trade_one}’s Apprentice
    The {trade_one}’s Second Wife
    The {trade_one} of {place}
    The {trade_one} and the {beast}
    The {adj} {thing}
    The {adj} {land}
    The {adj} {room}
    The {adj} Sisters
    The House at {place}
    The House on {plant} Street
    The House of {num} {things}
    The {land} Beyond {place}
    The {sur} Inheritance
    The {sur}s of {place}
    The Misses {sur}
    The Tenant of {plant} House
    {first} {sur}
    {first} and {first}
    {first} Alone
    {first} in {sky}
    {first}, or The {adj} {thing}
    {first} Goes to {place}
    Mr {sur} Changes Trains
    Mr {sur}’s {adj} Summer
    Mrs {sur} Requests
    Mrs {sur} Remembers {place}
    Dear {first}
    Poor {first}
    Remember {first} {sur}
    What {first} Knew
    When {first} Came Home
    The Education of {first} {sur}
    The Return of {first} {sur}
    The Second Life of {first} {sur}
    {plant} and {sky}
    {sky} at {place}
    {idea} and {idea}
    {idea} at {place}
    A {thing} for {first}
    A {adj} {sky}
    A House Full of {things}
    A Season of {idea}
    All the {adj} {things}
    All Our {adj} Summers
    {num} {adj} Years
    {num} Winters
    An {idea_an} of Aunts
    Not the {adj} One
    Under the {plant}
    Under {adj} Skies
    Where the {beasts} Go
    The Year of {sky}
    The Winter {trade_one}
    The {beast} in the {room}
    The {thing} in the {room}
    No Letters for {first}
    Nothing but {sky}
    Until the {plant} Flowers
    Two Tickets to {place}
  `), sets: ['The {sur} Chronicles', 'The Novels of {first} {sur}', 'The {plant} House Novels', '{first} {sur}: A Romance'], by: 'novel', at: ['CHAPMAN & HARE', 'LONDON', 'EVERYMOON', 'SMITH, ELDEST', 'NEW YORK', 'THE HARE PRESS'] },

  lives: { names: lines(`
    {first} {sur}: A Life
    {first} {sur}: The Early Years
    {first} {sur}: The Missing Years
    {first} {sur}: An Apology
    {first} {sur} and the {people}
    {first} {sur} in {place}
    The Life and Opinions of {first} {sur}
    The Life of {first} {sur}, {trade_one}
    The Real {first} {sur}
    The Trials of {first} {sur}
    The Diaries of {first} {sur}
    The Letters of {first} {sur}
    The Confessions of a {trade_one}
    The Notebooks of a {trade_one}
    The Making of a {trade_one}
    Memoirs of a {trade_one}
    Memoirs of a {adj} {trade_one}
    Memoirs of an Unreliable {trade_one}
    Recollections of {place}
    Recollections of a {place} {trade_one}
    Forty Years a {trade_one}
    I Was a {place} {trade_one}
    I Married a {trade_one}
    My Father the {trade_one}
    My Mother and Other {beasts}
    My Life with {beasts}
    My {num} Husbands
    My Part in {time}
    Once a {trade_one}
    Always the {trade_one}
    Never the {trade_one}
    From {trade_one} to {trade_one}
    A {trade_one} Remembers
    A {trade_one} Remembers {place}
    A {place} Childhood
    A {place} Boyhood
    A Girl from {place}
    An Unsuitable {trade_one}
    Myself and {trade}
    {idea} and Me
    With {sur} in {place}
    With {sur} to {world}
    Conversations with {first} {sur}
    In Search of {first} {sur}
    {num} Women of {place}
    Eminent {trade}
    Forgotten {trade}
    Great {trade} of {place}
    Lives of the {trade}
    Notes by a Companion: {place} to {world}
    Left Behind in {place}
    The Last Words of {first} {sur}
    So I Bought a {thing}
    Pass the {food}: A Memoir
  `), sets: ['The Diaries of {first} {sur}', 'The Life and Letters of {first} {sur}', 'The Dictionary of {place} Biography', 'Lives of the Eminent {trade}'], by: 'person', at: ['LONDON', 'EDINBURGH', 'JOHN MURTLE', 'DUBLIN', 'NEW YORK'] },

  medicine: { names: lines(`
    Diseases of the {body}
    Diseases of the {body} in {people}
    Diseases of {trade}
    The {body} in Health
    The {body}: An Owner’s Guide
    Surgery of the {body}
    Observations on the {body}
    {ail}: A Cure
    {ail}: Its Cause and Cure
    {ail} and {ail}
    {ail} Among the {people}
    {ail} at {place}
    {ail} in {beasts}
    A Treatise on {ail}
    A Case of {ail}
    A New Theory of {ail}
    Is It {ail}?
    Living with {ail}
    Say Goodbye to {ail}
    Cures for {ail}, Mostly {food}
    {food} as Medicine
    {food} and the {body}
    {plant} as Medicine
    The {plant} Cure
    The {place} Fever Hospital
    The {place} Dispensary
    Taking the Waters at {place}
    Ward Notes, {place}, {year}
    Night Nurse at {place}
    Nursing on {world}
    Nursing the {people}
    Bandaging for {trade}
    First Aid for {beasts}
    First Aid on {world}
    First Aid in {sky}
    Anatomy of the {people}
    Comparative Anatomy: {beast} and {beast}
    Two Hearts: {num} Case Notes
    Plagues of {place}
    Plagues of {world}
    The {adj} Patient
    The {trade_one}’s {body}
    Prescriptions of {time}
    Leeches of {place}
    Bones of {place}
    Bedside Manner for {people}
    Doctors of {place}
    Spare Parts for the {body}
    Teeth of the {people}
    Sleep in {time}
    Regulations for {place} Infirmary
    The Pharmacopoeia of {world}
    Hysterics: {num} Lady Doctors Reply
    An Apple a Day, and Other Threats
  `), sets: ['A System of Medicine: The {body}', 'Clinical Lectures at {place}', 'The {place} Pharmacopoeia', 'Atlas of the {body}'], by: 'doctor', at: ['LONDON', 'EDINBURGH', 'VIENNA', 'NEW NEW YORK', 'PADUA'] },

  thought: { names: lines(`
    On {idea}
    On {idea} and {idea}
    On the Uses of {idea}
    Against {idea}
    In Praise of {idea}
    Essays on {idea}
    Essays in {idea}
    Three Essays on {idea}
    Reflections on {idea}
    Reflections on {food}
    Reflections on {things}
    A Defence of {idea}
    A Dialogue on {idea}
    A Dialogue Between a {trade_one} and a {beast}
    A Critique of {adj} Reason
    An Essay Concerning {idea}
    An Essay Concerning {things}
    The Problem of {idea}
    The Problem of {things}
    The Consolations of {idea}
    The Consolations of {food}
    The Limits of {idea}
    The Origins of {idea}
    The Duty of {idea}
    The Philosophy of {food}
    The Philosophy of {sky}
    The Ethics of {idea}
    The Ethics of {things}
    The {adj} Mind
    The {adj} Self
    The {adj} Republic
    What Is {idea}?
    What Is a {thing}?
    Is {idea} Enough?
    Can a {thing} Think?
    Does the {beast} Exist?
    Meditations in a {room}
    Meditations on a {thing}
    Maxims of a {trade_one}
    Maxims of {world}
    Pensées of a {place} {trade_one}
    Sermons for {trade}
    Sermons Preached at {place}
    Heresies of {place}
    Heresies of {world}
    The Law of {things}
    The Law of {world}, Briefly
    {sur} on Contract
    {sur} on Trespass by {beasts}
    {sur} on {idea}
    {num} Arguments Against {idea}
    Free Will and {food}
    If Not {idea}, Then What?
    Being and {food}
    Being and {sky}
    How to Be Wrong About {idea}
    Stoicism for {trade}
  `), sets: ['The Works of {first} {sur}', 'A Commentary on {idea}', 'Reports of Cases Heard at {place}', 'The Sermons of {first} {sur}'], by: 'don', at: ['AMSTERDAM', 'KÖNIGSBERG', 'OXFORD', 'PARIS', 'LONDON', 'ATHENS'] },

  music: { names: lines(`
    The Art of the {tool}
    The {tool} in {place}
    The {tool}: A Sad History
    The {adj} {tool}
    The {tool} Master’s Daughter
    {num} Studies for {tool}
    {num} Duets for {tool} and {tool}
    {tool} for Beginners
    {tool} for {people}
    {tool} and Consequences
    Teach Yourself the {tool}
    A Tutor for the {tool}
    {play} for {tool}
    {play} in {place}
    {play} for {num} {beasts}
    {play} for a {adj} {thing}
    The {adj} {play}
    The {play} from {time} to Now
    The {place} Hymnal
    The {place} Song Book
    The {world} Song Book
    Songs the {people} Sang
    Sea Shanties of {place}
    Opera at {place}
    Opera for {trade}
    Ballet of {world}
    A Night at the Opera, {place}, {year}
    The {place} Playhouse
    The {place} Mysteries: {num} Plays
    The {trade_one}’s Tragedy
    The {trade_one}’s Revenge
    The {adj} {trade_one}: A Farce
    The {adj} Duchess: A Tragedy
    The Merry {trade} of {place}
    The Taming of the {beast}
    {first} and {first}: A Tragedy
    {first}, Queen of {place}: A Play
    {idea} in Three Acts
    Much Ado at {place}
    All’s Well in {place}
    Exit, Pursued by a {beast}
    Prompt Copy: {place}, {year}
    Stage Machinery of {place}
    Puppets of {place}
    Masks of {place}
    Masks of {world}
    Dances of the {people}
    Dance Steps of {time}
    Music Hall {place}
    Jazz in {place}
    Counterpoint and {idea}
    Harmony for {trade}
    Bells of {place}
    Whistling: {num} Exercises
    The Silence After the {play}
  `), sets: ['The Plays of {first} {sur}', 'The Complete {play}s', 'Studies for the {tool}', 'The Theatre in {place}'], by: 'person', at: ['LEIPZIG', 'VIENNA', 'NOVELLA & CO', 'DRURY LANE', 'MILAN'] },

  sport: { names: lines(`
    {game} for Beginners
    {game} for {trade}
    {game} for {people}
    {game} in {sky}
    {game} in {place}
    {game} on {world}
    {game} Without Tears
    {game}: The Laws
    {game}: The Laws, Disputed
    {game}: A Spectator’s Complaint
    {game}, {game} and {game}
    {game} and How to Cheat at It
    {game} for the Left-Handed
    {game} Against {beasts}
    {num} {game} Problems
    {num} Years of {game}
    My Life in {game}
    My Best {game}, by {first} {sur}
    Better {game}
    Advanced {game}
    Winning at {game}
    Losing at {game}
    The Badminton Book of {game}
    The Art of {game}
    The Psychology of {game}
    The Golden Age of {game}
    The {place} {game} Annual, {year}
    The {place} {game} Club, {year}-{year}
    The {adj} Umpire
    The {adj} Innings
    Unlikely Champions of {game}
    Wisdom’s Almanack, {year}
    County Cricket in {year}
    Teas at the {place} Ground
    Umpires of {place}
    The {place} Regatta
    The {place} Marathon, Lost
    Racing {beasts}
    Racing {beasts} at {place}
    Riding the {beast}
    Wrestling with {beasts}
    Fishing for {beasts}
    Fishing at {place}
    Climbing in {place}
    Climbing the {adj} Mountain
    {num} Card Games for {num} Players
    Card Tricks of {place}
    Parlour Games of {time}
    Parlour Games for {people}
    Kick-Offs: {place} United, {year}
    Jump! {num} Ways Down
    Swimming with {beasts}
    The Rules of Sepulchasm, {place} Variant
    A Field Under {sky}
  `), sets: ['The Encyclopaedia of {game}', 'Wisdom’s {game} Almanack', 'The Annals of {game}'], by: 'person', at: ['LORD’S', 'ST ANDREWS', 'LONDON', 'HENLEY', 'MELBOURNE'] },

  hands: { names: lines(`
    {craft} for Beginners
    {craft} for {trade}
    {craft} for {people}
    {craft} at Home
    {craft} in Bed
    {craft} the {place} Way
    {craft} from {place}
    {craft} on {world}
    {craft}: The Next Step
    {craft}: {num} Patterns
    {craft} and {craft}
    {craft} Under Difficulties
    {craft} for Profit
    {craft} for Two Pairs of Hands
    {craft} for Six Arms
    {craft} with {food}
    {craft} as Therapy
    A History of {craft}
    A {place} Book of {craft}
    A Winter’s {craft}
    Advanced {craft}
    Better {craft}
    Extreme {craft}
    Practical {craft}
    Secrets of {craft}
    Teach Yourself {craft}
    The Art of {craft}
    The {adj} Needle
    The {adj} Thimble
    The {adj} Garden
    The {place} Garden
    The {place} Allotment
    The {world} Allotment
    A Garden on {world}
    A Garden in {sky}
    A Garden of {plant}
    Growing {plant}
    Growing {food}
    Pruning the {plant}
    Pruning, Staking and {idea}
    Greenhouses of {place}
    Compost of {place}
    Small Gardens of {place}
    What to Do in the Garden in {sky}
    Scarves of {place}
    Scarves of Inordinate Length: {num} Patterns
    Hats of {place}
    Hats to Make from {things}
    Things to Make with {things}
    Things to Make with {food}
    Curtains for {place}
    Housekeeping in {place}
    Housekeeping on {world}
    Household Hints from {place}
    Stains of {place}
    The Handyman’s {thing}
    Shelves: {num} Designs
    Mrs {sur} on {craft}
  `), sets: ['The Golden Hands Book of {craft}', 'The Complete {craft}', 'The Gardener’s {place}'], by: 'cook', at: ['LONDON', 'KELMSCOTT', 'BATH', 'WISLEY', 'GOOD WIVES LTD'] },

  children: { names: lines(`
    {first} and the {adj} {beast}
    {first} and the {thing}
    {first} and the {num} {beasts}
    {first} Finds a {beast}
    {first} Has a {adj} Day
    {first} at the {land}
    {first} Won’t Go to Bed
    {first}’s {adj} {thing}
    The {beast} Who Could Not {verb}
    The {beast} Who Ate {place}
    The {beast} Who Forgot
    The {beast} Who Wanted a {thing}
    The {beast} and the {beast}
    The {beast} in the {thing}
    The {beast} with the {adj} Nose
    The {beast}’s Birthday
    The {beast}s’ Picnic
    The {adj} {beast}
    The {adj} Little {beast}
    The {adj} Little {thing}
    The Little {thing} That Did
    The Princess and the {beast}
    The {num} {beasts} of {place}
    The Magic {thing}
    The Magic {food_one}
    The Moon and the {beast}
    The Boy Who Swallowed a {thing}
    The Girl Who Tamed the {beast}
    The Giant of {place}
    The Witch of {place}
    The Island of {adj} {beasts}
    The Secret of the {adj} {land}
    The Secret of {plant} Cottage
    The Ghost of the {room}
    Goodnight, {beast}
    Goodnight, {world}
    Hush, {beast}, Hush
    Where Is My {thing}?
    Where Is the {beast}?
    Who Is in the {thing}?
    How the {beast} Got Its {body}
    How the {beast} Got Home
    A {beast} Called {first}
    A {beast} for {first}
    A Is for {beast}
    {num} {adj} {beasts}
    Mr {beast} and Mrs {beast}
    Old Mother {sur}
    Nursery Rhymes of {world}
    Nursery Rhymes of {place}
    Fairy Tales of {place}
    Bedtime on {world}
    My First {study}
    My First Book of {beasts}
    The Bumper Book of {beasts}
    Look Out, {first}!
    Up the {thing}, {first}!
    Three {beasts} in a {thing}
  `), sets: ['The {adj} {beast} Stories', 'Tales of {plant} Wood', 'The Adventures of {first}', 'The Children’s Encyclopaedia of {world}'], by: 'novel', at: ['PUDDLE LANE', 'LONDON', 'THE TOY PRESS', 'NEW YORK', 'KITTIWAKE'] },

  tongues: { names: lines(`
    {tongue} for Beginners
    {tongue} for {trade}
    {tongue} for the {beast}
    {tongue} in {small} Days
    {tongue} in a Week
    {tongue}, a Little at a Time
    {tongue} Verbs
    {tongue} Verbs, Mostly Irregular
    {tongue} Grammar
    {tongue} Slang of {place}
    {tongue} Curses
    {tongue} Love Letters
    {tongue} Proverbs
    {tongue}: A Primer
    {tongue}: A First Reader
    {tongue}: The Silent Consonants
    A Dictionary of {tongue}
    A Pocket Dictionary of {tongue}
    A Grammar of {tongue}
    A {tongue} Phrase Book
    A {tongue} Phrase Book for {trade}
    An Etymology of {food}
    An Etymology of {idea}
    Teach Yourself {tongue}
    Speak {tongue} Like a {trade_one}
    Say It in {tongue}
    How to Be Rude in {tongue}
    How to Apologise in {tongue}
    Asking for {food} in {tongue}
    Useful {tongue}
    Useless {tongue}
    Spoken {tongue}
    Shouted {tongue}
    Written {tongue}, and Why Not
    The Lost Alphabet of {place}
    The Lost Alphabet of {world}
    The Alphabet in {place}
    The Inscriptions of {place}
    The Inscriptions of {world}
    The Dialects of {place}
    The Dialects of {world}
    The {place} Codex
    The {place} Cipher
    The {adj} Alphabet
    The {adj} Dictionary
    {num} Words for {sky}
    {num} Words for {food}
    {num} Words for {idea}
    Words the {people} Gave Us
    Words Lost in {time}
    Spelling for {trade}
    Synonyms for {idea}
    Punctuation and {idea}
    The Comma in {place}
    Crosswords in {tongue}
    From {tongue} into {tongue}, and Back
  `), sets: ['A Lexicon of {tongue}', 'The Great {tongue} Dictionary', 'Corpus of the Inscriptions of {place}'], by: 'don', at: ['OXFORD', 'LEIDEN', 'LONDON', 'ST PETERSBURG', 'HEIDELBERG'] },

  numbers: { names: lines(`
    The Book of {num}
    {num}, and Other Large Numbers
    {small}: A Prime
    {small},{small}{small}: The Story of a Number
    Tables of {things}
    Tables of {idea}
    Logarithms for {trade}
    Arithmetic for {trade}
    Arithmetic for {people}
    Arithmetic for {beasts}
    Algebra for {trade}
    Sums for {sky}
    Sums from {place}
    The Geometry of {place}
    The Geometry of {things}
    The Geometry of {idea}
    The Topology of a {thing}
    The Topology of {food}
    The Probability of {sky}
    The Probability of {idea}
    The Average {trade_one}
    The Statistics of {idea}
    The Curve of a {thing}
    The {place} Theorem
    The {sur} Conjecture
    The {sur} Conjecture: {num} False Proofs
    The Proof of {sur}’s Theorem
    A Proof, with {things}
    A Proof by {idea}
    Zero in {place}
    Counting in {place}
    Counting on {world}
    Counting {beasts}
    Knots and {things}
    Tilings of {place}
    Maps in {num} Colours
    Magic Squares of {place}
    Infinity for {trade}
    Infinity, and Where to Stop
    Non-Euclidean {game}
    {num} Dimensions of {place}
    Games of Chance at {place}
    Clocks of {place}
    Clocks of {world}
    The Clock at {place}
    The Clockmaker of {place}: His Working Drawings
    {adj} Clocks
    The Repair of Clocks in {time}
    Sundials of {place}
    Codes of {time}
    Ciphers for {trade}
    Puzzles for {sky}
    Puzzles from {place}
    Riddles of {world}
    A {trade_one}’s Ready Reckoner
    Weights and Measures of {world}
  `), sets: ['Mathematical Tables', 'The Elements, after {sur}', 'A Course of {study}', 'Principia: {study}'], by: 'don', at: ['CAMBRIDGE', 'BASEL', 'PARIS', 'LOGOPOLIS', 'GÖTTINGEN'] },

  sea: { names: lines(`
    The Voyage of the {ship}
    The Voyage of the {ship} to {place}
    The Last Voyage of the {ship}
    The Wreck of the {ship}
    The Loss of the {ship} off {place}
    The Mutiny on the {ship}
    The Log of the {ship}
    The Log of the {ship}, {year}
    The Cat of the {ship}
    The Cook of the {ship}
    The Crew of the {ship}
    The {ship} Overdue
    The {ship}: Built {place}, {year}
    Aboard the {ship}
    Adrift from the {ship}
    Raising the {ship}
    {num} Days in the {ship}
    Before the Mast in the {ship}
    To {world} in the {ship}
    Pilot Book of {place}
    Pilot Book of {world}
    Tides of {place}
    Tides of {world}
    Tide Tables, {place}, {year}
    Lighthouses of {place}
    Lighthouses of {world}
    Harbours of {place}
    Wrecks of {place}
    Shipbuilding at {place}
    Smugglers of {place}
    Pirates of {place}
    Pirates of {world}
    Mermaids of {place}
    Monsters off {place}
    Fogs of {place}
    Navigation by {beasts}
    Navigation for {trade}
    Navigation by {sky}
    Solar Sailing off {world}
    Star Charts for {world}
    Submarines of {place}
    Under the Ice at {place}
    Round the Horn with a {beast}
    Round the World with {num} {things}
    Small Boats of {place}
    Knots of {place}
    The {place} Lifeboat
    The {place} Herring Fleet
    The {adj} Anchor
    The {adj} Tide
    The {adj} Mate
    The Sea at {place}
    A Sailor’s {place}
    A Berth to {place}
    Man Overboard: {year}
    Signals at {sky}
  `), sets: ['Voyages and Discoveries of the {ship}', 'The Naval History of {place}', 'Sailing Directions for {place}', 'The Log of the {ship}: Transcripts'], by: 'person', at: ['GREENWICH', 'LONDON', 'BRISTOL', 'HALIFAX', 'THE ADMIRALTY'] },

  myth: { names: lines(`
    The Legend of {god}
    The Return of {god}
    The Children of {god}
    The Daughters of {god}
    The Shadow of {god}
    The Tears of {god}
    The Trickery of {god}
    The Garden of {god}
    {god} and the {beast}
    {god} and the {thing}
    {god} and {god}
    {god} in {place}
    {god}: The Sources
    {god}: Fact or Warning?
    Waiting for {god}
    Legends of {place}
    Legends of {world}
    Legends of the {people}
    Myths of {world}
    Myths of the {people}
    Folk Tales of {place}
    Folk Tales of the {people}
    Folklore of the {beast}
    Folklore of the {plant}
    Ghosts of {place}
    Ghosts of {world}
    Ghosts of the {room}
    The Haunted {room}
    The Haunted {room} of {place}
    The {place} Ghost
    The {place} Witches
    The {place} Werewolf
    The {adj} God
    The {adj} Ghost
    The Curse of {place}
    The Curse of the {adj} {thing}
    The Stones of {place}
    The Oracle at {place}
    Prophecies of {place}
    Prophecies of {world}
    Prophecies of {world}: What Went Wrong
    Dragons of {place}
    Giants of {place}
    Fairies of {place}
    Superstitions of {trade}
    Charms Against {ail}
    Charms Against {people}
    Spells for {sky}
    Omens in {food}
    The Language of {beasts}
    How {sky} Began
    The First {sky}: Creation Stories
    The {land} of the Dead
    Runes of {place}
    Tarot of {world}
    Old Gods of {place}
  `), sets: ['The {adj} Bough', 'Myths and Legends of {world}', 'The Folklore of {place}', 'The Book of {god}'], by: 'person', at: ['LONDON', 'UPPSALA', 'DUBLIN', 'EXETER', 'KARN'] },

  office: { names: lines(`
    Minutes of the {place} Drainage Board
    Minutes of the {place} Parish Council, {year}
    Report on {things}
    Report on {things}, {year}
    Report on the {place} Incident
    Report on the {adj} {thing}
    Report of the {world} Commission
    Enquiry into {food}
    Enquiry into the {place} Tramways
    Railway Accidents, {place}, {year}
    Unexplained: {place}, {year}
    Most Secret: {place}, {year}
    Do Not File: {place}
    Files Relating to {people}
    Files Relating to {things}
    Landing Reports, {year}
    Lost Property, {place}, {year}
    Lost Property of {world}
    The {place} Telephone Directory, {year}
    The {world} Telephone Directory
    Who’s Who in {place}, {year}
    Who’s Who on {world}
    Who’s Who Among {trade}
    Debrett’s {people}
    Census of {beasts}
    Census of {place}, {year}
    Rate Book, {place}, {year}
    Ledger, {sur} & {sur}, {year}
    Ledger, {sur} & Daughters
    Accounts of the {ship}, {year}
    Catalogue of {things}
    Catalogue of the {sur} Bequest
    Catalogue of the {place} Museum
    Catalogue of a Sale at {place}
    Price List, {sur}’s {things}
    Seed Catalogue, {year}
    Theatre Accounts, {place}, {year}
    Income Tax for {trade}
    Income Tax for {people}
    Double Entry for {trade}
    Shop Hours of {place}
    Bylaws of {place}
    Bylaws of {world}
    Parking on {world}
    Fines and Forfeits, {place}
    Standard Weights of {food}
    The Price of {food}
    The Price of {idea}
    The {food} Trade
    The {food} Trade of {place}
    The {place} Stock Exchange, {year}
    Bankruptcy for {trade}
    The Business of {things}
    A Career in {things}
    A Career Among {beasts}
    How to Succeed in {things}
  `), sets: ['Proceedings of the {place} Board of {trade}', 'The {place} Gazette', 'Hansard: {world}', 'Ledgers of {sur} & {sur}', 'The {year} Census'], by: 'office', at: ['H.M.S.O.', 'WHITEHALL', 'GENEVA', 'BY ORDER', 'THE REGISTRY'] },

  arts: { names: lines(`
    The Painters of {place}
    The Painters of {world}
    The Potters of {place}
    The Churches of {place}
    The Staircases of {place}
    The Ceilings of {place}
    The Doorways of {place}
    The Windows of {place}
    The Gardens of {place}
    The Follies of {place}
    The Statues of {place}
    The Statues of {place}, and Where They Were Yesterday
    The Statues of {world}
    The Architecture of {place}
    The Architecture of {world}
    The Architecture of {idea}
    The Ruins of {place}
    The {place} School
    The {place} Mosaics
    The {place} Tapestry
    The {place} Forgeries
    The {adj} Palette
    The {adj} Vase
    Drawing {beasts}
    Drawing {beasts} from Life
    Drawing {things}
    Drawing in {place}
    Watercolours of {place}
    Watercolours of {world}
    Watercolour in {sky}
    Engravings of {beasts}
    Engravings of {place}
    Portraits of {beasts}
    Portraits of {trade}
    Portraits of the {people}
    Portrait of a {trade_one}
    Portrait of a {place} Lady
    Still Life with {food}
    Still Life with {thing} and {beast}
    Perspective for {trade}
    Perspective, and Its Enemies
    Ornament in {place}
    Ornament of the {people}
    {place}: {num} Photographs
    {world}: {num} Photographs
    {sky}: {num} Photographs
    {things}: {num} Photographs
    Wallpapers of {place}
    Wallpapers of {time}
    Carpets of {place}
    Costume of {place}
    Costume of {time}
    Costume of the {people}
    Hats of {time}
    The Colour of {idea}
    Cathedrals of {world}
    Sandcastles of {place}
    First, Buy a {thing}: Modern Art
  `), sets: ['The Antiquities of {place}', 'The Buildings of {place}', 'Lives of the Painters of {place}', 'The Grammar of Ornament: {place}'], by: 'don', at: ['FLORENCE', 'VENICE', 'LONDON', 'PARIS', 'THAMES & TEMS'] },

  pulp: { names: lines(`
    Terror from {world}
    Terror of the {beasts}
    Terror in the {room}
    Beyond {world}
    Beyond the {adj} Star
    Rockets to {world}
    Rocket Girls of {world}
    Robots of {world}
    Robots in Love
    The {people} Are Coming
    The {people} Are Coming Back
    The {people} Strike at {sky}
    The {adj} Planet
    The {adj} Robot
    The {adj} Astronaut
    The {adj} Galaxy
    The Brain of {world}
    The Brides of {world}
    The Claws of {world}
    The Creature from {place}
    The Doom of {world}
    The Doors of {world} Open at {sky}
    The Eyes of {world}
    The Fires of {world}
    The Invisible {trade_one}
    The Man from {world}
    The Woman from {world}
    The Mind of {world}
    The Seeds of {world}
    The Thing in the {room}
    The Thing in the {land}
    The Web of {world}
    The {land} of Fear
    Attack of the {adj} {beasts}
    Attack of the {beasts}
    Captain {sur} of {world}
    Captain {sur} and the {people}
    Captain {sur} Never Sleeps
    Captive of the {people}
    Kiss Me, {people}!
    Last Rocket to {world}
    Love on {world}
    Love Under {num} Moons
    Marooned on {world}
    Midnight on {world}
    Night of the {beasts}
    Night of the {adj} {things}
    {num} Hours to {world}
    Planet of {idea}
    Planet of the {beasts}
    Planet of the {things}
    Prisoner of {world}
    Pyramids of {world}
    Revenge of the {people}
    Slaves of {world}
    Space Pilot {first} {sur}
    Tomb of the {people}
    Voyage to the {adj} Star
  `), sets: ['Amazing Tales of {world}', 'The Captain {sur} Omnibus', 'Strange Orbits: {year}'], by: 'novel', at: ['ACME', 'ROCKET BOOKS', 'NEW YORK', 'SATELLITE', 'TWO BOB'] },

  odd: { names: lines(`
    How to Look After a {beast}
    How to Look After a {adj} {thing}
    How to Hide a {thing}
    How to Hide a {beast}
    How to Escape from a {room}
    How to Escape from {world}
    How to Lose a {thing}
    How to Lie to {people}
    How to Run a {land}
    How to Fold a {thing}
    How to Hum
    A Gentleman’s Guide to {idea}
    A Lady’s Guide to {idea}
    A Beginner’s Guide to {idea}
    A Collector’s Guide to {things}
    A Collector’s Guide to {adj} {things}
    A Cabinet of {things}
    A Museum of {things}
    A History of {things}
    A History of {things} in {place}
    A History of {idea}
    A History of Queuing in {place}
    A Book of {adj} {things}
    An Inventory of {things}
    An Inventory of {place}
    {things} I Have Lost
    {things} and Their Owners
    {things} for {trade}
    {things} of {place}
    {things} of {world}
    {things} of {time}
    {adj} {things}
    {num} {things}
    {num} {adj} {things}
    {num} Uses for a {thing}
    {num} Uses for a {adj} {thing}
    {num} Things to Do in {sky}
    {num} Reasons to Leave {place}
    The {thing}: A Social History
    The {thing} in Fact and Fiction
    The {thing} Collector
    The Dictionary of {idea}
    The Dream Book of {place}
    The Bedside {trade_one}
    The Compleat {trade_one}
    The Bluffer’s Guide to {study}
    The Book of {adj} Mistakes
    The Perfect {trade_one}
    Advice to {trade}
    Advice to a Young {trade_one}
    Interpreting Your {thing}
    Manners for {people}
    Manners for {trade}
    Conjuring with {things}
    Conjuring for {trade}
    Practical Jokes of {place}
    Practical {idea}
    Things Found in {place}
    Things Found in a {thing}
    Things {people} Say
  `), sets: ['The Compendium of {things}', 'The Museum of {place}: A Catalogue', 'Notes and Queries, {place}', 'The {thing} Quarterly'], by: 'person', at: ['LONDON', 'THE HARE PRESS', 'BATH', 'PRIVATELY', 'NEW YORK'] },
};

// Words that some slots take in another shape.
export const VERBS = ['Swim', 'Sleep', 'Sneeze', 'Whistle', 'Count', 'Lie', 'Dance', 'Say No', 'Sit Still', 'Fly', 'Wink', 'Share', 'Hum', 'Spell'];
