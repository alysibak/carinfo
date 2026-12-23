/** The landing page, methodology and the not-found page. English text to French (fr-CA). */
const fr: Record<string, string> = {
  // Makes, A to Z, and a make's page
  Makes: 'Marques',
  'Every make, A to Z': 'Toutes les marques, de A à Z',
  'Every make, A to Z →': 'Toutes les marques, de A à Z →',
  'Every make with models on file since 1995: open one to see its models, year by year.':
    'Toutes les marques dont des modèles sont au dossier depuis 1995 : ouvrez-en une pour voir ses modèles, année par année.',
  'Open a make to see its models, the ones on sale first.':
    'Ouvrez une marque pour voir ses modèles, ceux en vente d’abord.',
  'Could not load the makes.': 'Impossible de charger les marques.',
  'Selling models now': 'Avec des modèles en vente',
  'Earlier models only': 'Anciens modèles seulement',
  '{models} · {onSale} on sale': '{models} · {onSale} en vente',
  '{count} model': '{count} modèle',
  '{count} models': '{count} modèles',
  '{make}: every model on file': '{make} : tous les modèles au dossier',
  '{count} {make} models from {first} to {last}: fuel use, crash ratings and recalls in Canada, year by year.':
    '{count} modèles {make} de {first} à {last} : consommation, cotes de sécurité et rappels au Canada, année par année.',
  '{count} model on file': '{count} modèle au dossier',
  '{count} models on file': '{count} modèles au dossier',
  '{count} on sale': '{count} en vente',
  SUVs: 'VUS',
  Cars: 'Voitures',
  Vans: 'Fourgonnettes',
  'Hybrid or electric': 'Hybride ou électrique',
  All: 'Tous',
  'On sale': 'En vente',
  'Earlier models': 'Modèles antérieurs',
  'Make not found': 'Marque introuvable',
  'No make by that name is on file.': 'Aucune marque de ce nom n’est au dossier.',
  'Every make': 'Toutes les marques',
  'Make unavailable': 'Marque indisponible',
  'Could not load this make. Check your connection and try again.':
    'Impossible de charger cette marque. Vérifiez votre connexion et réessayez.',
  'Search every {make} version, with filters': 'Chercher toutes les versions {make}, avec filtres',
  // Landing
  'Skip to content': 'Aller au contenu',
  'Public records, in plain words': 'Des documents publics, en mots simples',
  'Compare cars with facts you can check': 'Comparez les véhicules avec des faits vérifiables',
  'Look up 35,000+ versions of cars since 1995: fuel use and range from official EPA tests, NHTSA crash ratings when on file, and rated power, in Canadian units, each marked with its source.':
    'Consultez plus de 35\u00a0000 versions de véhicules depuis 1995\u00a0: consommation et autonomie selon les essais officiels de l’EPA, cotes de sécurité de la NHTSA lorsqu’elles sont au dossier, et puissance nominale, en unités canadiennes, chacune indiquant sa source.',
  'Make, model, or VIN': 'Marque, modèle ou NIV',
  'Page not found': 'Page introuvable',
  'This CarInfo page does not exist.': 'Cette page CarInfo n’existe pas.',
  'The address may be mistyped, or the page has moved. Search for the car instead.':
    'L’adresse est peut-être mal saisie, ou la page a été déplacée. Cherchez plutôt le véhicule.',
  'Start from what you need': 'Partez de ce dont vous avez besoin',
  'Look up a VIN': 'Chercher un NIV',

  // Methodology
  '<0>The cars</0>: every version EPA has rated from {from} to {to}, about 36,000, and the cars sold in Canada that EPA never rated (an Acura CSX, a Chevrolet Orlando, a Kia Magentis), from Natural Resources Canada and marked NRCan.':
    '<0>Les véhicules</0>\u00a0: chaque version cotée par l’EPA de {from} à {to}, environ 36\u00a0000, et les véhicules vendus au Canada que l’EPA n’a jamais cotés (une Acura CSX, une Chevrolet Orlando, une Kia Magentis), provenant de Ressources naturelles Canada et marqués NRCan.',
  'Value, running costs, resale and the five-year cost are <0>always estimates</0>, in Canadian dollars for the province or region you pick — ten on file (ON, BC, AB, QC, MB, SK, NS, NB, PE, NL), each with its own yearly kilometres, fuel and insurance. They are not listing prices, and never shown as a maker’s price.':
    'La valeur, les coûts d’utilisation, la revente et le coût sur cinq ans sont <0>toujours des estimations</0>, en dollars canadiens pour la province ou la région que vous choisissez — dix au dossier (ON, BC, AB, QC, MB, SK, NS, NB, PE, NL), chacune avec ses kilomètres annuels, son carburant et son assurance. Ce ne sont pas des prix d’annonce, et jamais présentés comme le prix d’un fabricant.',
  'Insurance starts from each province’s average premium (FSRA in Ontario, ICBC in B.C., private markets in Alberta, SAAQ plus private collision in Quebec, and private markets in the Prairies and Atlantic provinces), then scales with body style, luxury make, value and age: above $30,000 of value it rises 0.4% for each $1,000, since collision and comprehensive cover grow with the car’s worth. Teslas and other premium EVs cost about a quarter more to insure for their repair costs. Your own quote depends on your record and postal code far more than on the car.':
    'L’assurance part de la prime moyenne de chaque province (FSRA en Ontario, ICBC en C.-B., marchés privés en Alberta, SAAQ plus collision privée au Québec, et marchés privés dans les Prairies et les provinces de l’Atlantique), puis s’ajuste selon le style de carrosserie, la marque de luxe, la valeur et l’âge\u00a0: au-dessus de 30\u00a0000\u00a0$ de valeur, elle augmente de 0,4\u00a0% par tranche de 1\u00a0000\u00a0$, car la collision et tous risques croissent avec la valeur du véhicule. Les Tesla et autres VE premium coûtent environ un quart de plus à assurer en raison de leurs coûts de réparation. Votre propre soumission dépend bien plus de votre dossier et de votre code postal que du véhicule.',
  'Maintenance and tires follow AAA and CAA driving-cost studies, by fuel type and age; exotics (a Ferrari, a Rolls-Royce, a Bentley) cost about $4,000 a year to service and wear through performance tires. Each region has its own registration fee — Ontario $0 (since 2022), B.C. ~$61 by weight, Alberta ~$94, Quebec ~$230, Manitoba $119, Saskatchewan $68, and similar fees in the Atlantic provinces.':
    'L’entretien et les pneus suivent les études de coûts de conduite de l’AAA et de la CAA, selon le type de carburant et l’âge\u00a0; les exotiques (une Ferrari, une Rolls-Royce, une Bentley) coûtent environ 4\u00a0000\u00a0$ par année à entretenir et usent des pneus de performance. Chaque région a ses propres droits d’immatriculation — Ontario 0\u00a0$ (depuis 2022), C.-B. ~61\u00a0$ selon le poids, Alberta ~94\u00a0$, Québec ~230\u00a0$, Manitoba 119\u00a0$, Saskatchewan 68\u00a0$, et des droits semblables dans les provinces de l’Atlantique.',
  'Energy costs from your region’s gas, diesel and home-electricity prices (recent Statistics Canada averages). Hydrogen uses B.C.’s posted pump price (about $16.50/kg); the other regions on file post none, so a fuel-cell car’s fuel is left out there rather than shown as free. Natural gas uses EPA’s own annual fuel-cost figure, converted to CAD.':
    'Les coûts d’énergie selon les prix de l’essence, du diesel et de l’électricité résidentielle de votre région (moyennes récentes de Statistique Canada). L’hydrogène utilise le prix à la pompe affiché en C.-B. (environ 16,50\u00a0$/kg)\u00a0; les autres régions au dossier n’en affichent aucun, donc le carburant d’un véhicule à pile à combustible y est omis plutôt que montré comme gratuit. Le gaz naturel utilise le chiffre annuel de coût de carburant de l’EPA, converti en dollars canadiens.',
  'How we read the records': 'Comment nous lisons les dossiers',
  '<0>Which year to buy</0>: a model’s years are weighed against each other, never against other models. The last three model years are too new to judge: owners’ complaints keep coming in for about three years. A year with at least twice the model’s middle count of owner complaints, and at least 20, is one to watch out for (three at most, the worst first). A best bet is one of the last fifteen years with at most 60% of the middle count and no more recalls in Canada than the middle year (three at most, the newest first). The car and model-year pages say the same of their year.':
    '<0>Quelle année acheter</0> : les années d’un modèle sont comparées entre elles, jamais à d’autres modèles. Les trois dernières années-modèles sont trop récentes pour être jugées : les plaintes des propriétaires continuent d’arriver pendant environ trois ans. Une année qui compte au moins deux fois le nombre médian de plaintes du modèle, et au moins 20, est à surveiller (trois au plus, la pire d’abord). Un meilleur choix est l’une des quinze dernières années avec au plus 60 % du nombre médian et pas plus de rappels au Canada que l’année médiane (trois au plus, la plus récente d’abord). Les pages d’une voiture et d’une année-modèle disent la même chose de leur année.',
  '<0>Search by problem</0>: owners’ complaints to NHTSA by the part NHTSA files them under, grouped in a buyer’s words (its “POWER TRAIN” is the transmission and drivetrain). Each model year’s record keeps the five parts complained of most, so a count is of the years where the part is among those five.':
    '<0>Recherche par problème</0> : les plaintes des propriétaires à la NHTSA selon la pièce sous laquelle la NHTSA les classe, regroupées dans les mots d’un acheteur (son « POWER TRAIN » est la transmission et le rouage d’entraînement). Le dossier de chaque année-modèle garde les cinq pièces les plus visées, donc un chiffre compte les années où la pièce figure parmi ces cinq.',
  '<0>Open investigations</0>: open until NHTSA closes them; one its file has left without a closing date for more than 15 years is not counted as open. Its audits of dealers’ and rental fleets’ paperwork are left out: they say nothing about the car.':
    '<0>Enquêtes en cours</0> : en cours jusqu’à ce que la NHTSA les ferme; une que son fichier laisse sans date de fermeture depuis plus de 15 ans n’est pas comptée comme en cours. Ses vérifications des documents des concessionnaires et des loueurs sont exclues : elles ne disent rien de la voiture.',
  '<0>Recalls by month</0>: Transport Canada’s recalls for the cars on the site, by the day it issued them. A recall covers only some vehicles of the years it names: the VIN says whether it is yours.':
    '<0>Rappels par mois</0> : les rappels de Transports Canada pour les voitures du site, selon le jour où il les a émis. Un rappel ne vise que certains véhicules des années qu’il nomme : le NIV dit si le vôtre en fait partie.',
  'None of the counts is adjusted for sales: a model or a year that sold more gathers more complaints. That is why a model’s years are compared with each other.':
    'Aucun des chiffres n’est ajusté selon les ventes : un modèle ou une année plus vendu accumule plus de plaintes. C’est pourquoi les années d’un modèle sont comparées entre elles.',
};

export default fr;
