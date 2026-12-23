/** Heavy-duty pickups, car seats, tires and the recall check past the cars. English text to French (fr-CA). */
const fr: Record<string, string> = {
  // The kinds (utils/vehicleKinds.ts)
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
  '(model not named)': '(modèle non nommé)',

  // One of each kind
  'Child car seat': 'Siège d’auto pour enfant',
  Tire: 'Pneu',
  'Heavy-duty pickup or van': 'Camionnette ou fourgon lourd',

  // Every kind (pages/Vehicles.tsx)
  'Search a make or model': 'Chercher une marque ou un modèle',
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
  '{count} make, A to Z': '{count} marque, de A à Z',
  'All {count} makes, A to Z': 'Les {count} marques, de A à Z',
  'Could not load this page': 'Impossible de charger cette page',
  'Check your connection and try again.': 'Vérifiez votre connexion et réessayez.',

  // A make's page (pages/VehicleMake.tsx)
  'Most recalls': 'Le plus de rappels',
  'Filter models': 'Filtrer les modèles',
  'Name or code': 'Nom ou code',
  Order: 'Ordre',
  'No model of this make by that name.': 'Aucun modèle de cette marque sous ce nom.',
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
  'Not a car': 'Pas une voiture',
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

  // EPA's engine records (components/VehicleAbout.tsx)

  // Lists by name and years, not recalls (pages/VehicleKind.tsx, pages/VehicleMake.tsx)
  'Most models on file': 'Le plus de modèles au dossier',
  '{title}: every model': '{title} : tous les modèles',
  '{count} models from {first} to {last}: what each is, what owners report and its recalls in Canada.':
    '{count} modèles de {first} à {last} : ce qu’est chacun, ce que signalent les propriétaires et ses rappels au Canada.',

  // EPA's engine details (components/VehicleAbout.tsx)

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
  'Check a VIN': 'Vérifier un NIV',
  'Help me choose a car': 'M’aider à choisir une voiture',

  // EPA's codes in words (components/VehicleAbout.tsx)

  // EPA's listings folded on a make's page (pages/VehicleMake.tsx)

  // Cars first; the recall check for the rest (pages/Landing.tsx, pages/Vehicles.tsx)
  'Recall check': 'Vérifier les rappels',
  'Heavy-duty pickups and vans, child car seats and tires':
    'Camionnettes et fourgons lourds, sièges d’auto pour enfants et pneus',
  'Recall check: heavy-duty pickups, car seats and tires':
    'Vérifier les rappels\u00a0: camionnettes lourdes, sièges d’auto et pneus',
  'Recalls in Canada and owner complaints for heavy-duty pickups and vans, child car seats and tires.':
    'Rappels au Canada et plaintes de propriétaires pour les camionnettes et fourgons lourds, les sièges d’auto pour enfants et les pneus.',
  'Heavy-duty pickups and vans, child car seats and tires, {count} models: their recalls in Canada, what owners report, and an alert when a new recall comes.':
    'Camionnettes et fourgons lourds, sièges d’auto pour enfants et pneus, {count} modèles\u00a0: leurs rappels au Canada, ce que signalent les propriétaires, et une alerte quand un nouveau rappel arrive.',
  'Heavy-duty pickups and vans, child car seats and tires: their recalls in Canada, what owners report, and an alert when a new recall comes.':
    'Camionnettes et fourgons lourds, sièges d’auto pour enfants et pneus\u00a0: leurs rappels au Canada, ce que signalent les propriétaires, et une alerte quand un nouveau rappel arrive.',
  'e.g. F-250, SnugRide, CrossClimate': 'p. ex. F-250, SnugRide, CrossClimate',
  'A motorcycle, RV, trailer or other vehicle?':
    'Une moto, un VR, une remorque ou un autre véhicule\u00a0?',
  'Search recalls in Canada': 'Chercher les rappels au Canada',
  'No longer covered': 'N’est plus couvert',
  'CarInfo covers cars, heavy-duty pickups and vans, child car seats and tires. The Government of Canada’s recall search covers motorcycles, RVs, trailers and every other kind of vehicle.':
    'CarInfo couvre les voitures, les camionnettes et fourgons lourds, les sièges d’auto pour enfants et les pneus. La recherche de rappels du gouvernement du Canada couvre les motos, les VR, les remorques et tous les autres véhicules.',
  Sedans: 'Berlines',
  Hatchbacks: 'Hayons',
  Minivans: 'Fourgonnettes',
  Hybrids: 'Hybrides',
  'Browse cars': 'Parcourir les voitures',
  'Or browse cars': 'Ou parcourez les voitures',
  'Kept on this device: a new one shows on the Recall check page':
    'Gardé sur cet appareil : un nouveau rappel s’affiche sur la page Vérifier les rappels',
  'Three questions: what it carries, what it runs on, how new.':
    'Trois questions : ce qu’il transporte, son énergie, son âge.',
};

export default fr;
