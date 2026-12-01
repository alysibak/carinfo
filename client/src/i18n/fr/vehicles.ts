/** Motorcycles, RVs, trailers and the other kinds past the cars. English text to French (fr-CA). */
const fr: Record<string, string> = {
  // The kinds (utils/vehicleKinds.ts)
  Motorcycles: 'Motos',
  '{make} motorcycles': 'Motos {make}',
  'Street, touring, sport and dirt bikes': 'Motos de route, de tourisme, sport et hors route',
  'Street Glide, GL1800, Ninja 650': 'Street Glide, GL1800, Ninja 650',
  Motorhomes: 'Autocaravanes',
  '{make} motorhomes': 'Autocaravanes {make}',
  'Class A, B and C motorhomes and their chassis':
    'Autocaravanes de classe A, B et C et leurs châssis',
  'Bounder, Vista, Greyhawk': 'Bounder, Vista, Greyhawk',
  Trailers: 'Remorques',
  '{make} trailers': 'Remorques {make}',
  'Travel trailers, fifth wheels, tent trailers, boat and utility trailers':
    'Roulottes, caravanes à sellette, tentes-roulottes, remorques à bateau et utilitaires',
  'Jay Flight, Salem, Airstream': 'Jay Flight, Salem, Airstream',
  'Off-road vehicles': 'Véhicules hors route',
  '{make} off-road vehicles': 'Véhicules hors route {make}',
  'ATVs, side-by-sides, off-road bikes and golf carts':
    'VTT, côte à côte, motos hors route et voiturettes de golf',
  'Sportsman, RZR, Outlander': 'Sportsman, RZR, Outlander',
  Snowmobiles: 'Motoneiges',
  '{make} snowmobiles': 'Motoneiges {make}',
  'Trail, mountain and utility sleds': 'Motoneiges de sentier, de montagne et utilitaires',
  'Summit, MXZ, Skandic': 'Summit, MXZ, Skandic',
  'Three-wheelers': 'Trois-roues',
  '{make} three-wheelers': 'Trois-roues {make}',
  'Trikes and three-wheeled roadsters': 'Tricycles à moteur et roadsters à trois roues',
  'Spyder, Ryker, Slingshot': 'Spyder, Ryker, Slingshot',
  'Scooters and mopeds': 'Scooters et cyclomoteurs',
  '{make} scooters and mopeds': 'Scooters et cyclomoteurs {make}',
  'Scooters, mopeds and minibikes': 'Scooters, cyclomoteurs et minimotos',
  'Vespa, Burgman, Giorno': 'Vespa, Burgman, Giorno',
  'Child car seats': 'Sièges d’auto pour enfants',
  '{make} car seats': 'Sièges d’auto {make}',
  'Infant seats, convertible seats and boosters':
    'Sièges pour bébés, sièges transformables et sièges d’appoint',
  'SnugRide, Pavilion, Radian': 'SnugRide, Pavilion, Radian',
  '{make} tires': 'Pneus {make}',
  'Car, truck, motorcycle and trailer tires': 'Pneus d’auto, de camion, de moto et de remorque',
  'Discoverer, CrossClimate, Champiro': 'Discoverer, CrossClimate, Champiro',
  'Heavy-duty pickups and vans': 'Camionnettes et fourgons lourds',
  '{make} heavy-duty pickups and vans': 'Camionnettes et fourgons lourds {make}',
  'The F-250 and up, Ram 2500 and up, Silverado HD, Sprinter, ProMaster, E-Series':
    'Les F-250 et plus, Ram 2500 et plus, Silverado HD, Sprinter, ProMaster, série E',
  'F-250, Ram 3500, Sprinter': 'F-250, Ram 3500, Sprinter',
  'Commercial trucks': 'Camions commerciaux',
  '{make} trucks': 'Camions {make}',
  'Medium and heavy trucks, chassis cabs and fire trucks':
    'Camions moyens et lourds, châssis-cabines et camions d’incendie',
  'Cascadia, W900, LT': 'Cascadia, W900, LT',
  Buses: 'Autobus',
  '{make} buses': 'Autobus {make}',
  'School buses, coaches and transit buses': 'Autobus scolaires, autocars et autobus urbains',
  'Vision, Saf-T-Liner, Nova': 'Vision, Saf-T-Liner, Nova',
  'On the road': 'Sur la route',
  Camping: 'Camping',
  'Off the road': 'Hors route',
  'For the family car': 'Pour l’auto familiale',
  'At work': 'Au travail',
  '(model not named)': '(modèle non nommé)',

  // One of each kind
  Motorcycle: 'Moto',
  Motorhome: 'Autocaravane',
  Trailer: 'Remorque',
  'Off-road vehicle': 'Véhicule hors route',
  Snowmobile: 'Motoneige',
  'Three-wheeler': 'Trois-roues',
  'Scooter or moped': 'Scooter ou cyclomoteur',
  'Child car seat': 'Siège d’auto pour enfant',
  Tire: 'Pneu',
  'Heavy-duty pickup or van': 'Camionnette ou fourgon lourd',
  'Commercial truck': 'Camion commercial',
  Bus: 'Autobus',

  // At a glance (components/VehicleGlance.tsx)
  'What it is': 'Ce que c’est',
  'Made, on file': 'Fabrication, au dossier',
  'Model years on file': 'Années-modèles au dossier',
  'showing {year}': 'affichage : {year}',
  'Maker’s codes': 'Codes du fabricant',
  'None on file': 'Aucun au dossier',
  'the largest took in {count} in Canada': 'le plus vaste touchait {count} au Canada',
  'Recalled most for': 'Rappelé surtout pour',
  'Sizes recalled': 'Dimensions rappelées',
  'Newest recall': 'Rappel le plus récent',
  'Owner complaints (U.S.)': 'Plaintes de propriétaires (É.-U.)',
  'Most about {parts}': 'Surtout : {parts}',
  'Most complaints': 'Le plus de plaintes',
  'the {year} model, {count} complaint': 'le modèle {year}, {count} plainte',
  'the {year} model, {count} complaints': 'le modèle {year}, {count} plaintes',

  // Every kind (pages/Vehicles.tsx)
  'Motorcycles, RVs, trailers and more': 'Motos, VR, remorques et plus',
  'Motorcycles, RVs and more': 'Motos, VR et plus',
  'Recalls in Canada and owner complaints for motorcycles, motorhomes, trailers, off-road vehicles, snowmobiles, heavy-duty pickups, trucks, buses, child car seats and tires.':
    'Rappels au Canada et plaintes de propriétaires pour les motos, autocaravanes, remorques, véhicules hors route, motoneiges, camionnettes lourdes, camions, autobus, sièges d’auto pour enfants et pneus.',
  'Recalls in Canada for {count} models past the cars, and the complaints owners filed: look up the one you have, or the one you are thinking of buying.':
    'Les rappels au Canada pour {count} modèles au-delà des voitures, et les plaintes des propriétaires : cherchez celui que vous avez, ou celui que vous pensez acheter.',
  'Recalls in Canada past the cars, and the complaints owners filed: look up the one you have, or the one you are thinking of buying.':
    'Les rappels au Canada au-delà des voitures, et les plaintes des propriétaires : cherchez celui que vous avez, ou celui que vous pensez acheter.',
  'Search a make or model': 'Chercher une marque ou un modèle',
  'e.g. Street Glide, Jay Flight, F-250': 'p. ex. Street Glide, Jay Flight, F-250',
  'Could not load this page. Check your connection and try again.':
    'Impossible de charger cette page. Vérifiez votre connexion et réessayez.',
  'Looking for a car, SUV, minivan or light pickup?':
    'Vous cherchez une voiture, un VUS, une fourgonnette ou une camionnette légère?',
  'Every car make, A to Z': 'Toutes les marques de voitures, de A à Z',
  '{count} recall': '{count} rappel',
  '{count} recalls': '{count} rappels',

  // The search (components/VehicleSearch.tsx)
  'Nothing on file by that name. Try the make alone, or the maker’s model code.':
    'Rien au dossier sous ce nom. Essayez la marque seule, ou le code de modèle du fabricant.',
  '{count} match': '{count} résultat',
  '{count} matches': '{count} résultats',

  // Where the records come from (components/VehicleSources.tsx)
  'Recalls:': 'Rappels :',
  ', the newest on file {date}': ', le plus récent au dossier le {date}',
  'Owner complaints:': 'Plaintes de propriétaires :',
  NHTSA: 'NHTSA',
  ', filed in the United States, where its names for a model match.':
    ', déposées aux États-Unis, là où ses noms de modèle concordent.',

  // A kind's page (pages/VehicleKind.tsx)
  '{kind}: recalls in Canada by make and model': '{kind} : rappels au Canada par marque et modèle',
  '{recalls} recalls in Canada for {models} models from {makes} makes, year by year.':
    '{recalls} rappels au Canada pour {models} modèles de {makes} marques, année par année.',
  '{recalls} recalls in Canada for {models} models from {makes} makes.':
    '{recalls} rappels au Canada pour {models} modèles de {makes} marques.',
  'Search {kind}': 'Chercher parmi les {kind}',
  'e.g. {examples}': 'p. ex. {examples}',
  'Most recalls on file': 'Le plus de rappels au dossier',
  '{count} make, A to Z': '{count} marque, de A à Z',
  'All {count} makes, A to Z': 'Les {count} marques, de A à Z',
  'Could not load this page': 'Impossible de charger cette page',
  'Check your connection and try again.': 'Vérifiez votre connexion et réessayez.',

  // A make's page (pages/VehicleMake.tsx)
  'Most recalls': 'Le plus de rappels',
  'Latest recall': 'Rappel le plus récent',
  '{title}: recalls by model': '{title} : rappels par modèle',
  '{count} models from {first} to {last}, with {recalls} recalls in Canada on file.':
    '{count} modèles de {first} à {last}, avec {recalls} rappels au Canada au dossier.',
  'Filter models': 'Filtrer les modèles',
  'Name or code': 'Nom ou code',
  Order: 'Ordre',
  'No model of this make by that name.': 'Aucun modèle de cette marque sous ce nom.',
  'latest {date}': 'dernier le {date}',
  '{count} model shown': '{count} modèle affiché',
  '{count} models shown': '{count} modèles affichés',

  // A model's page (pages/VehicleModel.tsx)
  'Year made': 'Année de fabrication',
  none: 'aucun',
  'Filed with NHTSA in the United States, where the same models are sold.':
    'Déposées auprès de la NHTSA aux États-Unis, où les mêmes modèles sont vendus.',
  'By model year': 'Par année-modèle',
  'Filed with NHTSA as: {names}.': 'Déposées auprès de la NHTSA sous : {names}.',
  'The model number and the date it was made are on a label on the seat: match them to the recall.':
    'Le numéro de modèle et la date de fabrication figurent sur une étiquette du siège : comparez-les au rappel.',
  'Register the seat with {make} to be told of a recall.':
    'Enregistrez le siège auprès de {make} pour être avisé d’un rappel.',
  'Ask {make} for the free fix a recall offers before you use a recalled seat.':
    'Demandez à {make} la correction gratuite qu’offre le rappel avant d’utiliser un siège rappelé.',
  'The DOT code on the sidewall ends in the week and year the tire was made: 1722 is the 17th week of 2022.':
    'Le code DOT sur le flanc se termine par la semaine et l’année de fabrication du pneu : 1722 est la 17e semaine de 2022.',
  'A recall names the sizes and the dates it takes in: match both to your tires.':
    'Un rappel indique les dimensions et les dates visées : comparez les deux à vos pneus.',
  'A dealer for {make} replaces recalled tires for free.':
    'Un détaillant {make} remplace gratuitement les pneus rappelés.',
  'Ask the seller for the dealer’s record of each recall’s repair.':
    'Demandez au vendeur la preuve du concessionnaire pour la réparation de chaque rappel.',
  'Or ask a {make} dealer to check the VIN: they see the recalls still open on it.':
    'Ou demandez à un concessionnaire {make} de vérifier le NIV : il voit les rappels encore ouverts.',
  'A recall’s repair is free, whoever owns the vehicle now.':
    'La réparation d’un rappel est gratuite, peu importe qui possède le véhicule aujourd’hui.',
  'Check yours': 'Vérifiez le vôtre',
  'Search Transport Canada’s recalls': 'Chercher dans les rappels de Transports Canada',
  'Look up a VIN with NHTSA': 'Vérifier un NIV auprès de la NHTSA',
  'Nothing by that name is on file.': 'Rien sous ce nom au dossier.',
  '{name} recalls in Canada': 'Rappels au Canada : {name}',
  'Every model of this make': 'Tous les modèles de cette marque',
  'Year not on file': 'Année absente du dossier',
  'made {years}': 'fabriqués en {years}',
  'model years {years}': 'années-modèles {years}',
  'codes {codes}': 'codes {codes}',
  'Each takes in the {year} {name}.': 'Chacun vise le {name} {year}.',
  'Newest first, each with the years it takes in.':
    'Les plus récents d’abord, chacun avec les années visées.',
  'None on file for the {name}.': 'Aucun au dossier pour le {name}.',
  'None on file.': 'Aucun au dossier.',
  '{years} models': 'modèles {years}',
  'Other {make} models': 'Autres modèles {make}',
  'Every {make} model →': 'Tous les modèles {make} →',
  '{count} crash': '{count} accident',
  '{count} crashes': '{count} accidents',
  '{count} fire': '{count} incendie',
  '{count} fires': '{count} incendies',
  '{count} recall in Canada for the {name}, from Transport Canada, and owner complaints to NHTSA.':
    '{count} rappel au Canada pour le {name}, de Transports Canada, et les plaintes de propriétaires à la NHTSA.',
  '{count} recalls in Canada for the {name}, from Transport Canada, and owner complaints to NHTSA.':
    '{count} rappels au Canada pour le {name}, de Transports Canada, et les plaintes de propriétaires à la NHTSA.',
  '{count} recall in Canada for the {name}, {years}, from Transport Canada, and owner complaints to NHTSA.':
    '{count} rappel au Canada pour le {name}, {years}, de Transports Canada, et les plaintes de propriétaires à la NHTSA.',
  '{count} recalls in Canada for the {name}, {years}, from Transport Canada, and owner complaints to NHTSA.':
    '{count} rappels au Canada pour le {name}, {years}, de Transports Canada, et les plaintes de propriétaires à la NHTSA.',

  // Ways in: the front page, the header and footer, Browse
  'It’s not a car': 'Ce n’est pas une voiture',
  'Motorcycles, RVs, trailers, ATVs, snowmobiles, heavy-duty pickups, child seats and tires: their recalls in Canada':
    'Motos, VR, remorques, VTT, motoneiges, camionnettes lourdes, sièges d’auto et pneus : leurs rappels au Canada',
  'Bikes & RVs': 'Motos et VR',
  'Not a car': 'Pas une voiture',
  'Recalls in Canada and owner complaints, make by make and year by year.':
    'Rappels au Canada et plaintes de propriétaires, marque par marque et année par année.',
  'Search them all →': 'Chercher parmi tous →',
  'Not a car? These match “{query}”:': 'Pas une voiture? Ceux-ci correspondent à « {query} » :',
  'Not a car?': 'Pas une voiture?',
  'Recalls in Canada for the {name}': 'Rappels au Canada pour le {name}',
  'Not a car: its make’s recalls in Canada, model by model':
    'Pas une voiture : les rappels au Canada de sa marque, modèle par modèle',
  'Not a car: the {year} model’s recalls in Canada and owner complaints':
    'Pas une voiture : les rappels au Canada et les plaintes de propriétaires du modèle {year}',
  'Not a car: its recalls in Canada and owner complaints':
    'Pas une voiture : ses rappels au Canada et les plaintes de propriétaires',

  // Watching for recalls on this device (components/WatchedVehicles.tsx, pages/VehicleModel.tsx)
  Watching: 'Suivis',
  New: 'Nouveau',
  '{count} new recall': '{count} nouveau rappel',
  '{count} new recalls': '{count} nouveaux rappels',
  'Stop watching the {name}': 'Ne plus suivre le {name}',
  '✓ Watching for new recalls': '✓ Suivi des nouveaux rappels',
  'Watch for new recalls': 'Suivre les nouveaux rappels',
  'Kept on this device: a new one shows on Motorcycles, RVs and more':
    'Gardé sur cet appareil : un nouveau rappel s’affiche dans Motos, VR et plus',

  // The newest recalls (components/RecentRecalls.tsx)
  'Recalled lately': 'Rappels récents',
  '+ {count} more': '+ {count} de plus',

  // The recall row, shared with the car pages (components/RecallItem.tsx)
  ' · {maker}’s number {number}': ' · numéro de {maker} : {number}',

  // What it is, from Wikipedia and NHTSA (components/VehicleAbout.tsx)
  'About the {name}': 'À propos du {name}',
  Class: 'Catégorie',
  Production: 'Production',
  'Built in': 'Assemblé à',
  'Top speed': 'Vitesse maximale',
  'Fuel capacity': 'Réservoir',
  'Dry weight': 'Poids à sec',
  'Seat height': 'Hauteur de selle',
  Capacity: 'Capacité',
  'Sizes graded': 'Dimensions cotées',
  Treadwear: 'Usure de la bande',
  Traction: 'Adhérence',
  Temperature: 'Température',
  'NHTSA’s grades for the {line}, lowest to highest across its sizes: treadwear against a reference tire graded 100, traction from AA (best) to C, temperature from A (best) to C.':
    'Les cotes de la NHTSA pour le {line}, de la plus basse à la plus haute selon ses dimensions : l’usure par rapport à un pneu de référence coté 100, l’adhérence de AA (meilleure) à C, la température de A (meilleure) à C.',
  'About the grades': 'À propos des cotes',
  'From Wikipedia’s article': 'De l’article de Wikipédia',
  ', which may cover more than the {name}.': ', qui peut couvrir plus que le {name}.',
  'Text under': 'Texte sous licence',

  // The flow: what it is first (pages/Vehicles.tsx, pages/VehicleModel.tsx)
  'All years': 'Toutes les années',
  'Look up the one you have, or the one you are thinking of buying: {count} models past the cars, with what owners complain about and their recalls in Canada.':
    'Trouvez celui que vous avez, ou celui que vous pensez acheter : {count} modèles au-delà des voitures, avec les plaintes des propriétaires et leurs rappels au Canada.',
  'Look up the one you have, or the one you are thinking of buying: what owners complain about and its recalls in Canada.':
    'Trouvez celui que vous avez, ou celui que vous pensez acheter : les plaintes des propriétaires et ses rappels au Canada.',

  // EPA's engine records (components/VehicleAbout.tsx)
  'Engine size': 'Cylindrée',
  'Certified by EPA': 'Homologué par l’EPA',
  'Engine size from': 'Cylindrée tirée des',
  'EPA’s certification records': 'dossiers d’homologation de l’EPA',

  // Lists by name and years, not recalls (pages/VehicleKind.tsx, pages/VehicleMake.tsx)
  'Most models on file': 'Le plus de modèles au dossier',
  '{title}: every model': '{title} : tous les modèles',
  '{count} models from {first} to {last}: what each is, what owners report and its recalls in Canada.':
    '{count} modèles de {first} à {last} : ce qu’est chacun, ce que signalent les propriétaires et ses rappels au Canada.',

  // EPA's engine details (components/VehicleAbout.tsx)
  'Engine type': 'Type de moteur',
  '{count} cylinder': '{count} cylindre',
  '{count} cylinders': '{count} cylindres',

  // Who makes it, and where to look (components/VehicleAbout.tsx)
  'Photos on Wikimedia Commons': 'Photos sur Wikimedia Commons',
  'Search the web': 'Chercher sur le Web',
  'For sale on Kijiji': 'À vendre sur Kijiji',
  'No specs on file for the {name} yet. Who makes it, and where to look:':
    'Pas encore de caractéristiques au dossier pour le {name}. Qui le fabrique, et où chercher :',
  'Look it up elsewhere': 'Chercher ailleurs',
  'Who makes it: {make}': 'Qui le fabrique : {make}',
  '{make}’s website': 'Le site de {make}',
  Founded: 'Fondée',
  Founders: 'Fondateurs',
  Headquarters: 'Siège social',
  'Parent company': 'Société mère',

  // The way round the site: every kind of vehicle (components/VehicleTypeGrid.tsx,
  // components/SiteHeader.tsx, pages/Landing.tsx, pages/Browse.tsx)
  RVs: 'VR',
  'More vehicles': 'Autres véhicules',
  'VIN check': 'Vérifier un NIV',
  'Look up a kind of vehicle': 'Choisir un type de véhicule',
  'Cars & SUVs': 'Voitures et VUS',
  'Since 1995, every make': 'Depuis 1995, toutes les marques',
  'Street, touring, dirt': 'Route, tourisme, hors route',
  'RVs & motorhomes': 'VR et autocaravanes',
  'Class A, B and C': 'Classes A, B et C',
  'Travel, fifth wheel, cargo': 'Caravanes, sellettes, cargos',
  'ATVs & side-by-sides': 'VTT et côte à côte',
  'Quads, UTVs, dirt bikes': 'Quads, VTT côte à côte, motocross',
  'Trail and mountain': 'Sentier et montagne',
  'Heavy-duty pickups': 'Camionnettes robustes',
  'F-250 and up, big vans': 'F-250 et plus, grandes fourgonnettes',
  'Work trucks': 'Camions de travail',
  'Medium and heavy trucks': 'Camions moyens et lourds',
  'Car seats': 'Sièges d’auto',
  'Infant, convertible, booster': 'Bébé, transformable, d’appoint',
  'Everything else': 'Tout le reste',
  'Tires, scooters, buses…': 'Pneus, scooters, autobus…',
  'Every kind of vehicle the site covers; then cars, by what you need one for, its shape, its record, a year or a make.':
    'Tous les types de véhicules du site; puis les voitures, selon l’usage, la forme, le dossier, l’année ou la marque.',
  'Look up any car, motorcycle or RV': 'Trouvez toute voiture, moto ou VR',
  'Cars since 1995, and motorcycles, RVs, trailers, ATVs and snowmobiles: what each is, what it costs to run, crash ratings, what owners report and recalls in Canada, each figure with its source.':
    'Les voitures depuis 1995, et les motos, VR, caravanes, VTT et motoneiges : ce qu’est chacun, ce qu’il coûte à utiliser, les cotes de sécurité, ce que signalent les propriétaires et les rappels au Canada, chaque chiffre avec sa source.',
  'Look up any vehicle': 'Trouvez n’importe quel véhicule',
  'Cars since 1995, and motorcycles, RVs, trailers, ATVs, snowmobiles and more: what each is, what it costs to run, what owners report and its recalls in Canada. Every figure says where it came from.':
    'Les voitures depuis 1995, et les motos, VR, caravanes, VTT, motoneiges et plus : ce qu’est chacun, ce qu’il coûte à utiliser, ce que signalent les propriétaires et ses rappels au Canada. Chaque chiffre indique sa source.',
  'Check a VIN': 'Vérifier un NIV',
  'Help me choose a car': 'M’aider à choisir une voiture',
  'Or pick a kind of vehicle': 'Ou choisissez un type de véhicule',

  // EPA's codes in words (components/VehicleAbout.tsx)
  'four-stroke': 'quatre temps',
  'two-stroke': 'deux temps',
  carburetor: 'carburateur',
  'direct injection': 'injection directe',
  'throttle-body injection': 'injection monopoint',
  'fuel injection': 'injection',
  'Street motorcycle': 'Moto de route',
  'ATV or side-by-side': 'VTT ou côte à côte',
  'Side-by-side': 'Côte à côte',
  ATV: 'VTT',
  'Off-road motorcycle': 'Moto hors route',

  // EPA's listings folded on a make's page (pages/VehicleMake.tsx)
  '{count} more model EPA certified': '{count} autre modèle homologué par l’EPA',
  '{count} more models EPA certified': '{count} autres modèles homologués par l’EPA',
  'Engine size and years only, as EPA lists them':
    'Cylindrée et années seulement, comme l’EPA les inscrit',

  // Cars first; the recall check for the rest (pages/Landing.tsx, pages/Vehicles.tsx)
  'Recall check': 'Vérifier les rappels',
  'Not a car? Check its recalls': 'Pas une voiture? Vérifiez ses rappels',
  'Motorcycles, RVs, trailers, ATVs, snowmobiles, car seats and tires':
    'Motos, VR, caravanes, VTT, motoneiges, sièges d’auto et pneus',
  Sedans: 'Berlines',
  Hatchbacks: 'Hayons',
  Minivans: 'Fourgonnettes',
  Hybrids: 'Hybrides',
  'Browse cars': 'Parcourir les voitures',
  'Or browse cars': 'Ou parcourez les voitures',
  'Every way to browse →': 'Toutes les façons de parcourir →',
  'Kept on this device: a new one shows on the Recall check page':
    'Gardé sur cet appareil : un nouveau rappel s’affiche sur la page Vérifier les rappels',
  'Recall check: motorcycles, RVs, trailers and more':
    'Vérifier les rappels : motos, VR, caravanes et plus',
  'Motorcycles, RVs, trailers, ATVs, snowmobiles, car seats, tires and more, {count} models: their recalls in Canada, what owners report, and an alert when a new recall comes.':
    'Motos, VR, caravanes, VTT, motoneiges, sièges d’auto, pneus et plus, {count} modèles : leurs rappels au Canada, ce que signalent les propriétaires, et une alerte quand un nouveau rappel arrive.',
  'Motorcycles, RVs, trailers, ATVs, snowmobiles, car seats, tires and more: their recalls in Canada, what owners report, and an alert when a new recall comes.':
    'Motos, VR, caravanes, VTT, motoneiges, sièges d’auto, pneus et plus : leurs rappels au Canada, ce que signalent les propriétaires, et une alerte quand un nouveau rappel arrive.',
  // The home page's redesign.
  '{count} sold': '{count} vendus',
  '{stars} of 5 stars': '{stars} étoiles sur 5',
  'New vehicles sold in {year}, as counted by': 'Véhicules neufs vendus en {year}, selon',
  'Scan or type it to see the exact car, its recalls and whether the work was done.':
    'Numérisez-le ou tapez-le pour voir le véhicule exact, ses rappels et si les travaux ont été faits.',
  'Three questions: what it carries, what it runs on, how new.':
    'Trois questions : ce qu’il transporte, son énergie, son âge.',
  'Recalls for motorcycles, RVs, trailers, ATVs, snowmobiles, car seats and tires.':
    'Rappels de motos, VR, remorques, VTT, motoneiges, sièges d’auto et pneus.',
  'Recalls issued in Canada': 'Les rappels émis au Canada',
  'Crash tests, owner complaints, defect investigations and service bulletins':
    'Essais de collision, plaintes de propriétaires, enquêtes sur les défauts et bulletins de service',
  'Fuel use, electric range and emissions tests':
    'Consommation, autonomie électrique et essais d’émissions',
  'Pump prices by province, for running costs':
    'Prix à la pompe par province, pour les coûts d’utilisation',
  'The most stolen vehicles in Canada': 'Les véhicules les plus volés au Canada',
  'Know the car before you buy it.': 'Connaissez la voiture avant de l’acheter.',
  'Running costs, crash ratings, owner complaints and recalls for every car sold in Canada since 1995, from public records.':
    'Coûts d’utilisation, cotes de sécurité, plaintes de propriétaires et rappels de chaque voiture vendue au Canada depuis 1995, tirés des registres publics.',
  'Other ways in': 'Autres façons de commencer',
  'Browse by body style': 'Parcourir par carrosserie',
  'Every way to browse': 'Toutes les façons de parcourir',
  'Where the numbers come from': 'D’où viennent les chiffres',
  'Official records only. CarInfo sells no cars, and every figure says where it came from.':
    'Des registres officiels seulement. CarInfo ne vend aucune voiture, et chaque chiffre indique sa source.',
  'How the figures are made': 'Comment les chiffres sont établis',
  'Canada’s no. {rank} seller': 'n° {rank} des ventes au Canada',
  'Pictured: {model}': 'Sur la photo : {model}',
};

export default fr;
