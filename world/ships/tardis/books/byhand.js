// Titles written one by one, the books someone browsing hopes to come upon: 'title | author | foot'.
// 'library' are spread through its shelves; a room's own are the first it takes down.
const lines = (text) => text.trim().split('\n').map((line) => line.split('|').map((part) => part.trim()));

export const BY_HAND = {
  library: lines(`
    The Time Machine | H. G. Wells | 1895
    Bleak House | Charles Dickens | 1853
    A Christmas Carol | Charles Dickens | 1843
    Our Mutual Friend | Charles Dickens | 1865
    The Mystery of Edwin Drood, Completed | Charles Dickens | 1871
    Emma | Jane Austen | 1816
    Persuasion | Jane Austen | 1818
    Sanditon, Finished | Jane Austen | 1819
    Middlemarch | George Eliot | 1872
    Frankenstein | Mary Shelley | 1818
    The Last Man | Mary Shelley | 1826
    Dracula | Bram Stoker | 1897
    Jane Eyre | Currer Bell | 1847
    Wuthering Heights | Ellis Bell | 1847
    War and Peace | Leo Tolstoy | 1869
    Moby-Dick; or, The Whale | Herman Melville | 1851
    Treasure Island | R. L. Stevenson | 1883
    The Moonstone | Wilkie Collins | 1868
    Three Men in a Boat | Jerome K. Jerome | 1889
    Don Quixote | Cervantes | MADRID
    Gulliver’s Travels | Jonathan Swift | 1726
    Robinson Crusoe | Daniel Defoe | 1719
    A Journal of the Plague Year | Daniel Defoe | 1722
    Tristram Shandy | Laurence Sterne | YORK
    The Canterbury Tales | Geoffrey Chaucer | SOUTHWARK
    Paradise Lost | John Milton | 1667
    Leaves of Grass | Walt Whitman | BROOKLYN
    Songs of Innocence and of Experience | William Blake | LAMBETH
    The Pillow Book | Sei Shōnagon | KYOTO
    The Tale of Genji | Murasaki Shikibu | KYOTO
    The Art of War | Sun Tzu | WU
    The Odyssey | Homer | CHIOS
    The Iliad, with Corrections by One Who Was There | Homer | TROY
    Metamorphoses | Ovid | TOMIS
    Meditations | Marcus Aurelius | ROME
    Natural History | Pliny | ROME
    Opticks | Isaac Newton | 1704
    Principia, First State, with Apple Stain | Isaac Newton | 1687
    On the Origin of Species | Charles Darwin | 1859
    The Formation of Vegetable Mould | Charles Darwin | 1881
    Micrographia | Robert Hooke | 1665
    Sidereus Nuncius | Galileo Galilei | VENICE
    De Revolutionibus | N. Copernicus | NUREMBERG
    The Anatomy of Melancholy | Robert Burton | OXFORD
    A Vindication of the Rights of Woman | Mary Wollstonecraft | 1792
    The Interesting Narrative | Olaudah Equiano | 1789
    The Compleat Angler | Izaak Walton | 1653
    Household Management | Mrs Beeton | 1861
    Notes on Nursing | F. Nightingale | 1860
    Hamlet, First Draft: The Dog Lives | W. Shakespeare | THE GLOBE
    Cardenio | W. Shakespeare & J. Fletcher | THE GLOBE
    Twelfth Night, Prompter’s Copy | W. Shakespeare | THE GLOBE
    Sonnets for a Lady from Freedonia | W. Shakespeare | 1599
    Comedy, Being the Second Book of the Poetics | Aristotle | ALEXANDRIA
    Lost Plays of Sophocles | Sophocles | ALEXANDRIA
    The Collected Sappho, Entire | Sappho | LESBOS
    Alexandria: The Overdue Notices | The Librarian | ALEXANDRIA
    Withdrawn from Stock: Alexandria, Before the Fire | various | ALEXANDRIA
    A Journal of Impossible Things: A Facsimile | John Smith | FARRINGHAM
    Type 40 Handbook (Thrown into a Supernova, Recovered) | The Yard | 40
    Type 40: The Bits They Left Out | anon. | 40
    Why Your Ship Is Not Listening | Mrs Idris Penn | DOCK 7
    It Is Bigger on the Inside: Common Remarks of Visitors | the Pilot | PRIVATE
    Right Place, Wrong Century | the Pilot | PRIVATE
    Aberdeen Is Not Croydon | S. J. Smythe | 1976
    Fingers on Lips | a Mother | 1941
    Are You My Mummy? Gas Drill for Children | A.R.P. | 1941
    Bananas: A Source of Potassium | Villengard Growers | VILLENGARD
    Good Dates in the Banana Trade | Villengard Growers | VILLENGARD
    Don’t Blink: Statues of the British Isles | S. Sparrow-Finch | 2007
    The Easter Egg on Seventeen DVDs | L. Nightingale-Moor | 2007
    Wester Drumlins: A House Agent’s Regrets | Kemp & Kemp | 1969
    Timey-Wimey: Towards a Rigorous Definition | a Working Party | GENEVA
    A Big Ball of It: Lectures on Time to the Easily Bored | anon. | 2007
    Reverse the Polarity: Ninety Things That Will Then Happen | U. Kay | 1973
    Neutron Flow and How to Offend It | U. Kay | 1972
    Venusian Aikido for the Two-Armed | Cmdr. Brisk | 1971
    Venusian Lullabies, with Actions | trad. | VENUS
    Bessie: Eight Hundred Miles to the Gallon | U.N. Motor Pool | WHO 1
    Five Rounds Rapid: A Soldier’s Memoir | A. G. L-S. | 1975
    Chap with Wings: Military Description for Beginners | A. G. L-S. | 1971
    Jelly Babies: A Diplomatic History | T. Baker-Strett | 1978
    Knit One, Purl Forever: The Seventeen-Foot Scarf | Mme Nostradamus | SALON
    Celery Worn Correctly | P. Davis-Onn | 1982
    Cricket by the Fourth Dimension | P. Davis-Onn | 1983
    Brave Heart: Letters to an Air Hostess | anon. | 1984
    Coats of Many Colours, and the Case Against | A Tailor | 1985
    Spoons: A Method | S. McC. | PERIVALE
    Umbrellas with Something to Ask | S. McC. | PERIVALE
    Nitro-Nine: Why Not | Ace, aged 16 | PERIVALE
    These Shoes: They Fit Perfectly | an Amnesiac | 1999
    Fantastic: The Use and Overuse of a Word | an Admirer | THE NORTH
    Lots of Planets Have a North | C. Eccles-Hall | SALFORD
    Allons-y: Finding Your Alonso | the Pilot | 2007
    Brainy Specs: Do They Help? | an Optician | PRIVATE
    Not Ginger: A Disappointment in Ten Parts | the Pilot | PRIVATE
    I’m So Sorry: Collected Apologies | the Pilot | PRIVATE
    I Don’t Want to Go: Last Pages | the Pilot | PRIVATE
    Physics. Physics? Physics! | a Teacher | DEFFRY VALE
    What? What?! What?! | the Pilot | PRIVATE
    A Dalek’s Garden of Verses | Thay the Lesser | SKARO
    Exterminate! and Other Short Poems | Thay the Lesser | SKARO
    Stairs: A Comprehensive Defence | a Ledge | SKARO
    Seventy-Six Totters Lane: A Parish History | the Scrap Man | SHOREDITCH
    I. M. Foreman, Scrap Merchant: Accounts | I. M. F. | 1963
    Coal Hill School Magazine, Lent Term | Form 4B | 1963
    The French Revolution, with Corrections in Pencil | B. Wright (lent) | 1963
    Black Orchid | G. Cranleigh | 1925
    Black Orchid (Another Copy, Better Preserved) | G. Cranleigh, His Own | 1928
    Death in the Clouds, Edition of the Year Five Billion | A. Christie | FACSIMILE
    The Unicorn’s Weekend: Eleven Days Missing | a Hotel Porter | HARROGATE
    The Lone Centurion: A Legend Collected | trad. | ROME
    The Girl Who Waited, and Waited | a Neighbour | LEADWORTH
    Fish Fingers and Custard | A. Pondwater | LEADWORTH
    The Dribbling Teacher | A. Glass-Moor | THE LIBRARY
    Spoilers | R. S. | DO NOT OPEN
    Archaeology: Love a Tomb | R. S. | LUNA
    Hello, Sweetie: Graffiti of the Old Universe | R. S. | LUNA
    The Diary of a Woman Who Knows You Later | R. S. | LUNA
    The Library: Count the Shadows | the Data Core | THE LIBRARY
    Vashta Nerada: A Woodcutter’s Warning | trad. | THE LIBRARY
    Books on Paper: Were They Alive Once? | a Forester | THE LIBRARY
    A Short Trip on the Orient Express, in Space | a Mummy | 2025
    The Ood Song Book | Delta 50 | OOD SPHERE
    Please Do Not Throw the Translator Ball | Friends of the Ood | OOD SPHERE
    Doomsday: Letters Across a Beach | R. T. | BAD WOLF BAY
    Bad Wolf: A Study of Graffiti | anon. | ANYWHEN
    Bad Wolf: A Second Study, Written First | anon. | ANYWHEN
    How Long Are You Going to Stay with Me? | a Shop Girl | PECKHAM
    Shop Dummies of the West End | Henrik’s | 2005
    The Face of Boe: Portraits and Rumours | Boeshane Pub. | BOESHANE
    You Are Not Alone: Notes on an Acrostic | M. Jones-Bligh | 2007
    The Year That Never Was: A Diary | M. Jones-Bligh | NOWHEN
    Best Temp in Chiswick: A Manual of Office Practice | D. Noble-Heart | CHISWICK
    A Hundred Words a Minute | D. Noble-Heart | CHISWICK
    Star Gazing from an Allotment | W. Mott-Hill | CHISWICK
    Turn Left | a Fortune-Teller | SHAN SHEN
    Planet of the Hats: A Haberdasher’s Dream | D. Noble-Heart | CHISWICK
    Adipose: The Fat Just Walks Away | Miss Foster-Child | 2008
    The Runaway Bride: Etiquette for Interruptions | anon. | H.C. CLEMENTS
    An Honest Man’s Guide to the Racnoss | a Spider Man | THAMES BARRIER
    The Shakespeare Code | an Expert in Sonnets | SOUTHWARK
    Blood of the Weird Sisters: Drainage in Southwark | anon. | SOUTHWARK
    New New York: Which One? | Brannigan | THE MOTORWAY
    Twelve Years on the Motorway | Brannigan | THE MOTORWAY
    Carnival of Monsters: The Box Office | Vorg & Shirna | INTER MINOR
    City of Death: Paris on a Table Wine | R. Garron-Smythe | PARIS
    Seven Mona Lisas, One by Felt-Tip | Capt. T. | FLORENCE
    What a Wonderful Butler | Count S. | PARIS
    The Five Hundred Year Diary | the Little Fellow | WELL THUMBED
    When I Say Run | the Little Fellow | RUN
    Recorder Solos for a Crisis | the Little Fellow | 1967
    A Highlander’s Guide to Not Understanding | J. McC. | CULLODEN
    One Day, I Shall Come Back | a Grandfather | 1964
    Hmm? The Unfinished Sentences | a Grandfather | 1963
    Have You Seen This Cat? | K. Mews | CARDIFF
    Logopolis: The Hum | a Monitor | LOGOPOLIS
    Block Transfer for the Tone Deaf | a Monitor | LOGOPOLIS
    Castrovalva on Six Staircases | M. C. Eschew | CASTROVALVA
    The Key to Time: Assembly Instructions (One Piece Missing) | the White Guardian | UNDATED
    Pyramids of Mars: Mind the Traps | M. Scarman-Lee | 1911
    An Unearthly Child: School Reports | Coal Hill | 1963
    The Eye of Harmony: Do Not Look | R. | OLD TIME
    The Record of Rassilon, with Certain Pages Cut Out | anon. | OLD TIME
    The Worshipful and Ancient Law of Gallifrey | anon. | READS ITSELF
    Every Great Decision: Kronkburgers | L. Gin | SATELLITE FIVE
    Reality Television: The Casualty Lists | Bad Wolf Corp. | GAME STATION
    Blue Boxes: A Spotter’s Book | the Lynda Society | LONDON
    Have You Met Him? Eyewitness Drawings, 79 to 1912 | C. Finch-Lane | 2005
    Pompeii: Household Gods with a Familiar Box | L. Caecilius | 79
    TK Maxximus: A Trader’s Handbook | L. Spurius | 79
    Vesuvius: Nothing to Worry About | the Augurs | 79
    How to Say I Am from Sparta | a Tourist | 79
    Santa’s Killer Robots: Shopping Safely | a Survivor | 2006
    Tree Safety at Christmas | J. Tyler-Moss | PECKHAM
    Ham Sandwiches in Moments of Crisis | J. Tyler-Moss | PECKHAM
    Satsumas in the Dressing Gown | H. Mott-Hill | 2005
    Regeneration and Tea: Tannins, Free Radicals | anon. | 2005
    A Fob Watch Is Only a Fob Watch | T. Latimer-Cole | 1913
    The Mirror, the Balloon and the Scarecrow | the Family | 1913
    An Appreciation of the Dance Hall in Sheffield, 1979 | a Fan of Ian D. | SHEFFIELD
    Werewolves in the Royal Line? | a Lady in Black | TORCHWOOD HOUSE
    We Are Not Amused: A Wager | R. & V. | 1879
    Clockwork Men of Versailles | R. Poisson | 1758
    The Slow Path | R. Poisson | VERSAILLES
    Fireplaces of Versailles, with One Omitted | a Page | 1760
    A Horse in Space: Why I May Keep It | Arthur | 5100
    Midnight: What Knocked | a Survivor | MIDNIGHT
    Repeat After Me | a Survivor | MIDNIGHT
    Leisure Palace Rules | the Hostess | MIDNIGHT
    The Impossible Planet: Drill Log | Sanctuary Base 6 | KROP TOR
    A Scooti in the Dark | Sanctuary Base 6 | KROP TOR
    Bowie Base One: The Flood | A. Brooke-Hale | MARS
    Water Is Patient | A. Brooke-Hale | MARS
    Cyber Upgrades: Terms and Conditions | J. Lumic | BATTERSEA
    Delete | J. Lumic | BATTERSEA
    Rickey or Mickey? | a Tin Dog | ANOTHER LONDON
    What to Do with a Tin Dog | K. Mk III | EALING
    Affirmative: The Wisdom of a Metal Dog | K. Mk II | TRANSCRIBED
    Investigative Journalism in Ealing | S. J. Smythe | EALING
    Chips: The Final Hour of Earth | R. T. | PECKHAM
    The Moisturiser Handbook | the Last Human | PLATFORM ONE
    Gifts of Air from My Lungs | a Guest | PLATFORM ONE
    Everybody Lives | Dr Constantine-Low | 1941
    Just This Once | Dr Constantine-Low | 1941
    How to Dance in a Barrage Balloon’s Shadow | Capt. J. H. | 1941
    Bottoms of the Blitz | Capt. J. H. | WITHDRAWN
    Two Weeks in the Agency I Cannot Recall | Capt. J. H. | WITHDRAWN
    A Theory of Everyone I Have Left Behind | the Pilot | PRIVATE
    Names I Have Been Called | the Pilot | PRIVATE
    The Oncoming Storm: A Meteorological Error | Draconian Met Office | DRACONIA
    Lonely Gods and Good Tea | a Tree | PLATFORM ONE
    Hands in Jars | a Hand | CARDIFF
    The Loom and the Cradle: How Were They Born? | a Heretic | LUNGBARROW
    Neither Loom nor Cradle: A Reply | a Second Heretic | LUNGBARROW
    Half Human on Whose Side? | anon. | SAN FRANCISCO
    A Teapot Full of Tea and a Ship Full of Holes | anon. | PRIVATE
    Desktop Themes, with Swatches | the Ship | PRIVATE
    Coral, Its Growth in Confined Spaces | the Ship | PRIVATE
    Rooms I Have Deleted | the Ship | PRIVATE
    I Always Took You Where You Needed to Go | the Ship | PRIVATE
    The Swimming Pool Has Moved Again | a Lodger | PRIVATE
    This Is Not the Way to the Kitchen | a Lodger | PRIVATE
    Books in the Swimming Pool: Recovery | a Conservator | DAMP
    This Book Is a Door | anon. | SHUT
    This Book Is Not Here | anon. | ELSEWHERE
    The Book You Were Looking For | anon. | NOT NOW
    The Book Beside It | anon. | NOR THIS
    The Only Copy | anon. | ONE OF ONE
    Every Book in This Library Is Different | the Cataloguer | COUNTED
    Every Book in This Library Is Different: Errata | the Cataloguer | RECOUNTED
    Do Not Read the Next Book | anon. | WARNING
    You Read It, Didn’t You | anon. | TOLD YOU
    Page Ninety-Four Is Missing | anon. | 1911
    A History of This Shelf | the Cataloguer | IN PROGRESS
    Dust: A Resident’s View | a Moth | HERE
    Bookworms Encountered in the North Gallery | the Cataloguer | HERE
    Things Pressed Between Pages and Forgotten | the Cataloguer | HERE
    Four Hundred Years Overdue | a Borrower | FINE WAIVED
    The Encyclopaedia Gallifreya for Those Who Dislike Liquids | anon. | ARCADIA
    Scarlet Billows: Death of an Emperor’s Tailor | Q. Lung | PEKING
    Marco Polo Lost This at Backgammon | M. Polo | SHANG-TU
    Notes from a Tea Party with the Emperor | anon. | PEKING
    Cocoa with Cameca | an Architect | MEXICO
    You Can’t Rewrite One Line | B. Wright-Hand | MEXICO
    Houdini’s Knots | H. Houdini, His Own | 1911
    Letters to a Post-Impressionist from the Future | V.’s Friend | AUVERS
    Sunflowers for Amy | V. | ARLES
    How I Met Mr. Einstein’s Handwriting | anon. | PRINCETON
    Elvis: That Was a Good Night | anon. | VEGAS
    Being Knighted and Banished in One Evening | the Pilot | 1879
    Queen Bess: Why She Is Cross with Me | the Pilot | WITHDRAWN
    Marilyn: The Chapel Was Not Real | the Pilot | WITHDRAWN
    A Guide to Good Hats, by One Who Was Told No | anon. | PRIVATE
    Fezzes I Have Lost | anon. | FORTHCOMING
    Bow Ties: A Prophecy | anon. | FORTHCOMING
    Attack Eyebrows | anon. | FORTHCOMING
    Pockets: How Deep? | a Tailor | JANIS & DAUGHTER
    String, Yo-Yos and Other Scientific Instruments | T. Baker-Strett | 1975
    Homo Sapiens: What an Inventive, Invincible Species | T. Baker-Strett | 1975
    Talking Nonsense: Is There Any Point Otherwise? | T. Baker-Strett | 1977
    Some Corners Bred the Most Terrible Things | P. Trout-Beck | 1967
    There Are Some Who Would Sleep | P. Trout-Beck | 1967
    There’s No Point Growing Up | T. Baker-Strett | 1974
    A Straight Line Can Be the Longest | anon. | 1974
    Cats of the Tower of London | the Ravens | THE TOWER
    Ravens of the Tower of London | the Cats | THE TOWER
    An Index to Books Not Yet Written | the Cataloguer | PENDING
    An Index to the Index | the Cataloguer | PENDING
    The Unabridged Silence | anon. | ALL PAGES BLANK
    Zero-Gravity Marmalade | Mrs B. Peri-Winkle | LARDER
    A Mouse’s History of the Skirting Board | anon. | SMALL PRESS
    The Lighthouse at Fang Rock: Keeper’s Log | R. Vince-Hawk | FANG ROCK
    The Horror of a Shepherd’s Tuesday | trad. | DEVIL’S END
    Morris Dancing in Devil’s End | O. Hawthorne-Wren | DEVIL’S END
    Maggots: A Miner’s Tale | Prof. C. Jones-Pugh | LLANFAIRFACH
    Edible Fungus and Its Admirers | Prof. C. Jones-Pugh | LLANFAIRFACH
    Giant Rats: A Reply to Mr Holmes | H. G. Jago-Penn | LIMEHOUSE
    Tremendous Tableaux | H. G. Jago-Penn | LIMEHOUSE
    Post Mortems with Professor L. | G. Lightfoot-Lee | LIMEHOUSE
    The Talons: A Theatrical Drain | anon. | LIMEHOUSE
    Yeti on the Underground: Delays | L.T. | COVENT GARDEN
    The Great Intelligence: An Unauthorised Snow Globe | anon. | DETSEN
    The Abominable Snowmen of Tibet | E. Travers-Moor | 1935
    Mr. Punch Was Here | anon. | 1913
    What the Weeping Angel Saw | anon. | IT SAW NOTHING
    Quantum Locks for the Home | a Locksmith | 1969
    Four Things and a Lizard | S. Sparrow-Finch | 2007
    One Thousand and One Ways to Die in Cardiff | G. C. | CARDIFF
    A Brief History of Everything Left Out | anon. | BRIEF
    A Brief History of Tomorrow Morning | anon. | EARLY
    Sleep Tight: The Monsters’ Side of It | R. Poisson, Trans. | VERSAILLES
    What Do Monsters Have Nightmares About? | R. Poisson | VERSAILLES
    Me: That Is What They Have Nightmares About | the Pilot | VERSAILLES
    One Last Look at the Snow | O. S. | OOD SPHERE
    He Will Knock Four Times | a Bus Passenger | THE NUMBER 200
    Gadgets: The Bus That Went to the Desert | Lady C. | SAN HELIOS
    Dodging Policemen in a Double-Decker | Lady C. | SAN HELIOS
    Do You Know Like We Were Saying? About the Earth Revolving? | a Northerner | PECKHAM
    The Turn of the Earth: How to Feel It | a Northerner | PECKHAM
    Every Lonely Monster Needs a Companion | R. T. | THE DARK
    An Abacus for the End of the World | anon. | 100 TRILLION
    Utopia: Tickets, One Way | Prof. Y. | MALCASSAIRO
    Chan-Tho: A Grammar of Two Words | Prof. Y. | MALCASSAIRO
    Drumming Lessons | H. S. | DOWNING STREET
    Voting Saxon: A Pamphlet, with Humming | H. S. | DOWNING STREET
  `),
  zero: lines(`
    What to Read When You Cannot Sleep | a Ship’s Nurse | BEDSIDE
    Dreams, and How to Get Back to Them | Dr E. Slumber-Hay | BEDSIDE
    Goodnight, Constellations | anon. | BEDSIDE
    One Chapter More | anon. | BEDSIDE
    A Thousand and One Nights, and the One After | Scheherazade | BAGHDAD
    The Uses of an Empty Room | a Zero Room Attendant | UNPLUGGED
    Roses: Their Scent as a Remedy | anon. | UNPLUGGED
    Lying Still for the Restless | anon. | BEDSIDE
    A Bedside Book of Nebulae | anon. | BEDSIDE
    Notes on Counting Electric Sheep | anon. | BEDSIDE
    Pillows: Which Side Is Cold | anon. | BEDSIDE
    Warm Milk Through the Ages | anon. | BEDSIDE
  `),
  observatory: lines(`
    Almagest | Ptolemy | ALEXANDRIA
    Somnium | Johannes Kepler | 1634
    Catalogue of Nebulæ | Caroline Herschel, Her Own | SLOUGH
    Kasterborous Through a Small Telescope | anon. | 10-0-11-00
    The Night Sky Is a Very Old Photograph | anon. | LIGHT-YEARS
    Stars That Have Gone Out Since You Began This Sentence | anon. | LATE EDITION
    Who Is Moving the Planets? | C. Jones-Pugh | 27 MISSING
    Twenty-Seven Planets: A Search | Shadow Proc. | MEDUSA
    The Medusa Cascade in Spring | anon. | MEDUSA
    Naming Stars After People You Miss | anon. | PRIVATE
    Black Holes: Please Wipe Your Feet | anon. | KROP TOR
    How the Moon Got Its Dents | anon. | LUNA
  `),
  sickbay: lines(`
    Gray’s Anatomy, with a Second Heart Drawn In | H. Gray | 1858
    Cat Nuns’ Book of Hours and Dosages | Sister J. | NEW EARTH
    Is It Regeneration or Just a Cold? | a Ship’s Doctor | WARD 26
    Doctors Make the Worst Patients | a Companion | WARD 1
    The Doctor Will See You Now, or Possibly Last Week | anon. | WARD 1
    Sutures for Tentacles | Matron Cofelia-Lunn | WARD 10
    Rhinos in the Waiting Room | M. Jones-Bligh | ROYAL HOPE
    Plasters, Large | anon. | WARD 1
  `),
  kitchen: lines(`
    Mrs Beeton’s Guide to Time Travel with a Trifle | Mrs Beeton (attrib.) | LARDER
    The Food Machine Does Not Do Toast | anon. | LARDER
    Edible Ball-Bearings and Other Triumphs | anon. | LARDER
    Fish Custard: Do Not | the Cook | LARDER
    Bananas Are Good | the Cook | LARDER
    Three Hundred Teas and One Coffee | the Cook | LARDER
    Who Finished the Marmalade? | the Cook | LARDER
    Soup Before Battle | anon. | LARDER
  `),
  starcharts: lines(`
    Here Be Dragons: Coordinates | a Cartographer | 10-0-11-00
    Off the Edge of the Map | a Cartographer | MARGIN
    Uncharted: A Complete Set of Charts | anon. | MARGIN
    You Are Here, and Other Errors | a Cartographer | MARGIN
    The Constellation of Kasterborous, Folded Wrongly | anon. | 10-0-11-00
    Lost with Good Instruments | anon. | MARGIN
    Compass Roses of the Outer Dark | anon. | MARGIN
    An Atlas of Places That Moved | anon. | MARGIN
  `),
  under: lines(`
    Hammocks: A Mechanic’s Defence | the Pilot | UNDER THE FLOOR
    If It Sparks, Hit It | the Pilot | UNDER THE FLOOR
    What the Mallet Is For | the Pilot | UNDER THE FLOOR
  `),
  // The great ones, each lying in a place of its own, in the order of LARGE (titles.js).
  large: lines(`
    Of the Turning of the Worlds | Anon. | cxlvii
    The Book That Turns Its Own Pages | The Scribes | GALLIFREY
    Dreams, Set Down Before Breakfast | The Doctor | BY HAND
    An Atlas of Kasterborous, with the Hours | The Observers | THE DOME
    A Journal of Impossible Things | John Smith | 1913
    A Blue Diary, Not Yours to Read | R. S. |
    Love’s Labour’s Won | W. Shakespeare | THE GLOBE
    The Ward’s Day Book | Whoever Was On | SICK BAY
    The Dispensary’s Day Book | Whoever Was On | SICK BAY
  `),
};
