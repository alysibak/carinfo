/** What an estimate rests on, in the server's own sentences (utils/vehicle-valuation.ts, ownership-economics.ts, unvalued.ts). */
const fr: Record<string, string> = {
  'Distance: {km} km a year': 'Distance : {km} km par année',
  'Fuel: ${regular}/L regular and ${diesel}/L diesel, {city}’s average from {from} to {through} (Statistics Canada). Premium adds ${premium}/L.':
    'Carburant : {regular} $/L pour l’ordinaire et {diesel} $/L pour le diesel, moyenne de {city}, {from} à {through} (Statistique Canada). Le super ajoute {premium} $/L.',
  'In {month} alone, regular was ${price}/L.':
    'En {month} seulement, l’ordinaire était à {price} $/L.',
  'Home charging: ${rate}/kWh': 'Recharge à domicile : {rate} $/kWh',
  'Insurance: costed as {tier}': 'Assurance : calculée comme pour {tier}',
  'Loss of value: {curve}. New prices are US stickers × {ratio}.':
    'Perte de valeur : {curve}. Les prix neufs sont les prix affichés aux États-Unis × {ratio}.',
  'an aged car, mostly liability cover':
    'un véhicule âgé, assuré surtout pour la responsabilité civile',
  'a heavy electric truck': 'une grosse camionnette électrique',
  'a luxury coupe or convertible': 'un coupé ou une décapotable de luxe',
  'a coupe or convertible': 'un coupé ou une décapotable',
  'a truck': 'une camionnette',
  'an everyday car': 'un véhicule de tous les jours',
  'EV age curve fitted to Canadian listings; battery health sets the condition range':
    'courbe d’âge des VE ajustée aux annonces canadiennes ; la santé de la batterie fixe la fourchette d’état',
  'FCEV curve with infrastructure risk penalty':
    'courbe des véhicules à pile à combustible, abaissée pour le risque lié aux stations',
  'Segment age curve (economy / luxury / utility)':
    'courbe d’âge de sa catégorie (économique, luxe ou utilitaire)',
  'Very aged or low-value vehicle. Repair costs can spike unpredictably. Annual baseline understates tail-risk.':
    'Véhicule très âgé ou de faible valeur. Une réparation peut coûter cher sans prévenir, et la base annuelle sous-estime ce risque.',
  'Hydrogen fueling is sparse outside a few regions. Fuel and resale costs are highly uncertain.':
    'Les stations d’hydrogène sont rares hors de quelques régions. Les coûts de carburant et de revente sont très incertains.',
  'Large EV truck. Plan for home charging, tire wear, and higher insurance.':
    'Grosse camionnette électrique. Prévoyez la recharge à domicile, l’usure des pneus et une assurance plus chère.',
  'Short-range EV. Battery health strongly affects usable range and resale.':
    'VE à faible autonomie. La santé de la batterie influe beaucoup sur l’autonomie réelle et la revente.',
  'Battery condition and charging access materially affect real-world ownership cost.':
    'L’état de la batterie et l’accès à la recharge influent beaucoup sur le coût réel.',
  'Annual costs are time-based estimates. Resale value is separate from day-to-day running costs.':
    'Les coûts annuels sont des estimations par année. La valeur de revente est distincte des coûts d’utilisation courants.',
  'Beater-tier vehicle: maintenance baseline may not capture sudden repair bills.':
    'Véhicule en fin de vie : la base d’entretien peut ne pas tenir compte de réparations soudaines.',
  'Hydrogen fuel costs and infrastructure vary sharply. Energy costs may be incomplete.':
    'Le prix de l’hydrogène et l’accès aux stations varient beaucoup. Le coût de l’énergie peut être incomplet.',
  'Heavy EV trucks carry high insurance, tire, and depreciation costs beyond efficiency alone.':
    'Les grosses camionnettes électriques coûtent cher en assurance, en pneus et en dépréciation, quelle que soit leur consommation.',
  'Derived comparison metric only. Fuel/energy is usage-based; insurance, maintenance, and depreciation are annual lifecycle costs divided by mileage for ranking, not how you pay for them.':
    'Mesure de comparaison seulement. L’énergie dépend de l’usage ; l’assurance, l’entretien et la dépréciation sont des coûts annuels divisés par la distance pour classer les véhicules, pas la façon dont vous les payez.',
  'Depreciation is realized when you sell, not a per-mile driving expense. Projected resale assumes typical condition.':
    'La dépréciation se paie à la revente ; ce n’est pas un coût par kilomètre. La revente projetée suppose un état typique.',
  'Depreciation is realized when you sell, not a per-mile driving expense. Resale projection assumes typical condition. High uncertainty for this vehicle; resale band is illustrative only.':
    'La dépréciation se paie à la revente ; ce n’est pas un coût par kilomètre. La revente projetée suppose un état typique. Grande incertitude pour ce véhicule ; la fourchette de revente n’est donnée qu’à titre indicatif.',
  'Model estimate, not a live listing quote':
    'Estimation de notre modèle, pas le prix d’une annonce',
  'Model-anchored CAD value with age and condition curve':
    'Estimation de notre modèle en $ CA, selon l’âge et l’état',
  'Model-anchored, but a thin market where options and history matter':
    'Estimation de notre modèle, dans un marché étroit où les options et l’historique comptent',
  'Model estimate. Older EV values vary by battery health':
    'Estimation de notre modèle. La valeur des VE plus âgés varie selon la santé de la batterie',
  'Rare FCEV. Thin market, infrastructure risk, high value uncertainty':
    'Rare véhicule à pile à combustible. Marché étroit, risque lié aux stations, valeur très incertaine',
  'Thin-market vehicle. Estimate uses segment baseline':
    'Véhicule au marché étroit. L’estimation part de la base de sa catégorie',
  'Aged vehicle. Condition affects value more than age curve':
    'Véhicule âgé. L’état compte plus que l’âge dans sa valeur',
  'Limited comparable data for low-volume vehicles. Estimate is approximate.':
    'Peu de données comparables pour un véhicule vendu en petit nombre. L’estimation est approximative.',
  'Valued as the car it is built on: the conversion’s premium is not on file, so it is likely worth more.':
    'Évalué comme le véhicule d’origine : le supplément de la conversion n’est pas au dossier, alors il vaut probablement plus.',
  'Low battery condition': 'Batterie en mauvais état',
  'Average condition': 'État moyen',
  'Excellent condition': 'Excellent état',
  '90–100% (excellent)': '90–100 % (excellente)',
  '75–89% (good)': '75–89 % (bonne)',
  '60–74% (fair)': '60–74 % (passable)',
  'Below 60% (poor)': 'Moins de 60 % (mauvaise)',
  'Modern lithium-ion pack (estimated)': 'Batterie lithium-ion moderne (estimation)',
  'Early Leaf. Air-cooled pack, higher degradation risk':
    'Leaf des premières années. Batterie refroidie à l’air, risque de dégradation plus élevé',
  'Leaf. Moderate battery aging expected with age':
    'Leaf. Vieillissement modéré de la batterie à prévoir avec l’âge',
  'Compliance-era EV. Limited range and aging chemistry':
    'VE des premières années, construit pour satisfaire aux normes. Autonomie limitée et chimie vieillissante',
  'Covered by GM’s 2021 battery recall, under which many had battery modules replaced. Check the service record':
    'Visé par le rappel des batteries de GM en 2021, qui a fait remplacer les modules de nombreux véhicules. Vérifiez le dossier d’entretien',
  'Tesla pack. Relatively strong retention vs early EVs':
    'Batterie Tesla. Conserve assez bien sa capacité par rapport aux premiers VE',
  'Short-range pack. Degradation weighs heavily on value':
    'Batterie à faible autonomie. La dégradation pèse lourd sur la valeur',
  'Collector car': 'Voiture de collection',
  'Lease or fleet only': 'Location ou parcs seulement',
  'Collector car. Its price follows auction results, condition and provenance, and often rises with age, so a depreciation model cannot estimate it. We do not value it, and running costs depend on how it is stored, insured and driven.':
    'Voiture de collection. Son prix suit les encans, son état et sa provenance, et monte souvent avec l’âge : un modèle de dépréciation ne peut pas l’estimer. Nous ne l’évaluons pas, et ses coûts d’utilisation dépendent de la façon dont elle est entreposée, assurée et conduite.',
  'Never sold to the public: {why}. With no used market to price it from, we do not value it or estimate its running costs.':
    'Jamais vendu au public : {why}. Sans marché d’occasion pour en établir le prix, nous ne l’évaluons pas et n’estimons pas ses coûts d’utilisation.',
  'GM leased it only, then recalled and crushed almost every one':
    'GM l’a seulement loué, puis a repris et broyé presque tous les exemplaires',
  'Honda leased it only, and took every one back':
    'Honda l’a seulement loué, et a repris tous les exemplaires',
  'Chevrolet built it for utility and government fleets':
    'Chevrolet l’a construit pour les parcs de services publics et de gouvernements',
  'Ford leased it, mostly to fleets': 'Ford l’a loué, surtout à des parcs',
  'Chrysler leased its EPIC electric minivans to government and utility fleets':
    'Chrysler a loué ses fourgonnettes électriques EPIC à des parcs de gouvernements et de services publics',
  'Nissan leased it to fleets only': 'Nissan l’a loué à des parcs seulement',
  'Nissan built it for city and campus fleets':
    'Nissan l’a construit pour des parcs de villes et de campus',
  'Ford leased it in station-car trials in California and New York':
    'Ford l’a loué lors d’essais d’autopartage en Californie et à New York',
  'Ford built it for the US Postal Service': 'Ford l’a construit pour le service postal américain',
  'BMW leased it for a year-long field trial and took every one back':
    'BMW l’a loué pour un essai d’un an, et a repris tous les exemplaires',
  'BMW leased it for a two-year field trial': 'BMW l’a loué pour un essai de deux ans',
  'smart leased 250 in a US field trial, most to company fleets':
    'smart en a loué 250 lors d’un essai aux États-Unis, la plupart à des parcs d’entreprises',
  'Honda leased it only, in southern California':
    'Honda l’a seulement loué, dans le sud de la Californie',
  'Honda leased it only, in California': 'Honda l’a seulement loué, en Californie',
  'Honda leased it only, in California and Oregon':
    'Honda l’a seulement loué, en Californie et en Oregon',
  'Honda leased it only, with no option to buy': 'Honda l’a seulement loué, sans option d’achat',
  'Hyundai leased it only, in California': 'Hyundai l’a seulement loué, en Californie',
  'Toyota built about 90 for car-sharing and campus fleets':
    'Toyota en a construit environ 90 pour des parcs d’autopartage et de campus',
  'BYD sold it in North America to taxi and ride-hailing fleets only':
    'BYD l’a vendu en Amérique du Nord à des parcs de taxis et de transport par application seulement',
  'Lordstown built 31 and delivered six before it went bankrupt in 2023':
    'Lordstown en a construit 31 et livré six avant de faire faillite en 2023',
  'Hyundai builds it for Motional’s driverless ride-hailing fleet':
    'Hyundai le construit pour le parc de taxis sans conducteur de Motional',
};

export default fr;
