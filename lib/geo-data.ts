// Country → State → City data for the university form
// A representative set of countries with states and cities

export interface GeoData {
  [country: string]: {
    [state: string]: string[]
  }
}

export const geoData: GeoData = {
  "United Kingdom": {
    "England": ["London", "Manchester", "Birmingham", "Leeds", "Liverpool", "Bristol", "Oxford", "Cambridge", "Sheffield", "Newcastle"],
    "Scotland": ["Edinburgh", "Glasgow", "Aberdeen", "Dundee", "Inverness", "Stirling"],
    "Wales": ["Cardiff", "Swansea", "Newport", "Bangor", "Wrexham"],
    "Northern Ireland": ["Belfast", "Derry", "Lisburn", "Newry", "Armagh"],
  },
  "United States": {
    "California": ["Los Angeles", "San Francisco", "San Diego", "Berkeley", "Palo Alto", "San Jose", "Irvine", "Davis"],
    "New York": ["New York City", "Buffalo", "Albany", "Rochester", "Syracuse", "Ithaca"],
    "Massachusetts": ["Boston", "Cambridge", "Worcester", "Springfield", "Amherst"],
    "Texas": ["Houston", "Austin", "Dallas", "San Antonio", "College Station"],
    "Illinois": ["Chicago", "Evanston", "Champaign", "Urbana", "Springfield"],
    "Pennsylvania": ["Philadelphia", "Pittsburgh", "University Park", "Harrisburg"],
    "Michigan": ["Ann Arbor", "Detroit", "East Lansing", "Lansing", "Grand Rapids"],
    "North Carolina": ["Chapel Hill", "Durham", "Raleigh", "Charlotte", "Greensboro"],
    "Washington": ["Seattle", "Spokane", "Tacoma", "Pullman", "Olympia"],
    "Florida": ["Gainesville", "Miami", "Tampa", "Orlando", "Tallahassee"],
  },
  "Canada": {
    "Ontario": ["Toronto", "Ottawa", "Waterloo", "London", "Kingston", "Hamilton"],
    "Quebec": ["Montreal", "Quebec City", "Sherbrooke", "Laval", "Gatineau"],
    "British Columbia": ["Vancouver", "Victoria", "Burnaby", "Kelowna", "Surrey"],
    "Alberta": ["Calgary", "Edmonton", "Lethbridge", "Red Deer"],
    "Manitoba": ["Winnipeg", "Brandon", "Steinbach"],
    "Nova Scotia": ["Halifax", "Sydney", "Truro"],
    "Saskatchewan": ["Saskatoon", "Regina", "Prince Albert"],
  },
  "Australia": {
    "New South Wales": ["Sydney", "Newcastle", "Wollongong", "Parramatta", "Bathurst"],
    "Victoria": ["Melbourne", "Geelong", "Ballarat", "Bendigo", "Melbourne CBD"],
    "Queensland": ["Brisbane", "Gold Coast", "Sunshine Coast", "Cairns", "Townsville"],
    "Western Australia": ["Perth", "Fremantle", "Bunbury", "Geraldton"],
    "South Australia": ["Adelaide", "Mount Gambier", "Whyalla"],
    "Tasmania": ["Hobart", "Launceston", "Devonport"],
    "Australian Capital Territory": ["Canberra", "Belconnen", "Tuggeranong"],
  },
  "Germany": {
    "Bavaria": ["Munich", "Nuremberg", "Augsburg", "Regensburg", "Würzburg"],
    "Berlin": ["Berlin"],
    "Hamburg": ["Hamburg"],
    "Baden-Württemberg": ["Stuttgart", "Heidelberg", "Freiburg", "Karlsruhe", "Tübingen"],
    "North Rhine-Westphalia": ["Cologne", "Düsseldorf", "Bonn", "Münster", "Dortmund", "Aachen"],
    "Saxony": ["Dresden", "Leipzig", "Chemnitz"],
    "Hesse": ["Frankfurt", "Darmstadt", "Marburg", "Gießen"],
    "Lower Saxony": ["Hanover", "Göttingen", "Braunschweig", "Oldenburg"],
  },
  "Singapore": {
    "Central Region": ["Singapore City", "Marina Bay", "Bugis", "Clementi"],
    "West Region": ["Jurong", "Tuas", "Boon Lay"],
    "North Region": ["Woodlands", "Yishun", "Sembawang"],
    "East Region": ["Tampines", "Pasir Ris", "Bedok"],
    "North-East Region": ["Sengkang", "Punggol", "Hougang"],
  },
  "Switzerland": {
    "Zurich": ["Zurich", "Winterthur", "Uster"],
    "Geneva": ["Geneva", "Meyrin", "Carouge"],
    "Basel-Stadt": ["Basel"],
    "Bern": ["Bern", "Biel", "Thun"],
    "Vaud": ["Lausanne", "Montreux", "Yverdon-les-Bains"],
    "Ticino": ["Lugano", "Bellinzona", "Locarno"],
  },
  "Netherlands": {
    "North Holland": ["Amsterdam", "Haarlem", "Zaandam", "Hilversum"],
    "South Holland": ["Rotterdam", "The Hague", "Leiden", "Delft"],
    "Utrecht": ["Utrecht", "Amersfoort", "Zeist"],
    "North Brabant": ["Eindhoven", "Tilburg", "Breda"],
    "Gelderland": ["Nijmegen", "Arnhem", "Apeldoorn"],
    "Groningen": ["Groningen", "Veendam"],
  },
  "France": {
    "Île-de-France": ["Paris", "Versailles", "Boulogne-Billancourt", "Saint-Denis"],
    "Auvergne-Rhône-Alpes": ["Lyon", "Grenoble", "Clermont-Ferrand", "Saint-Étienne"],
    "Provence-Alpes-Côte d'Azur": ["Marseille", "Nice", "Aix-en-Provence", "Toulon"],
    "Occitanie": ["Toulouse", "Montpellier", "Nîmes"],
    "Nouvelle-Aquitaine": ["Bordeaux", "Limoges", "Pau"],
    "Grand Est": ["Strasbourg", "Reims", "Metz", "Nancy"],
    "Bretagne": ["Rennes", "Brest", "Nantes"],
  },
  "Japan": {
    "Tokyo": ["Shinjuku", "Shibuya", "Bunkyo", "Chiyoda", "Minato"],
    "Osaka": ["Osaka City", "Sakai", "Higashiosaka"],
    "Kyoto": ["Kyoto City", "Uji", "Fushimi"],
    "Kanagawa": ["Yokohama", "Kawasaki", "Sagamihara"],
    "Aichi": ["Nagoya", "Toyohashi", "Okazaki"],
    "Hokkaido": ["Sapporo", "Asahikawa", "Hakodate"],
  },
  "China": {
    "Beijing": ["Beijing"],
    "Shanghai": ["Shanghai"],
    "Guangdong": ["Guangzhou", "Shenzhen", "Dongguan", "Foshan"],
    "Zhejiang": ["Hangzhou", "Ningbo", "Wenzhou"],
    "Jiangsu": ["Nanjing", "Suzhou", "Wuxi"],
    "Sichuan": ["Chengdu", "Mianyang", "Leshan"],
    "Hubei": ["Wuhan", "Yichang", "Xiangyang"],
  },
  "India": {
    "Maharashtra": ["Mumbai", "Pune", "Nagpur", "Nashik", "Aurangabad"],
    "Delhi": ["New Delhi", "Dwarka", "Rohini", "Saket"],
    "Karnataka": ["Bangalore", "Mysore", "Hubli", "Mangalore"],
    "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Salem"],
    "Telangana": ["Hyderabad", "Warangal", "Nizamabad"],
    "West Bengal": ["Kolkata", "Howrah", "Durgapur", "Siliguri"],
    "Gujarat": ["Ahmedabad", "Surat", "Vadodara", "Rajkot"],
    "Rajasthan": ["Jaipur", "Jodhpur", "Udaipur", "Kota"],
    "Uttar Pradesh": ["Lucknow", "Kanpur", "Agra", "Varanasi", "Allahabad"],
    "Punjab": ["Chandigarh", "Ludhiana", "Amritsar", "Jalandhar"],
  },
  "New Zealand": {
    "Auckland": ["Auckland City", "North Shore", "Waitakere", "Manukau"],
    "Wellington": ["Wellington City", "Porirua", "Hutt Valley"],
    "Canterbury": ["Christchurch", "Timaru", "Ashburton"],
    "Otago": ["Dunedin", "Queenstown", "Invercargill"],
    "Waikato": ["Hamilton", "Tauranga", "Rotorua"],
  },
  "Ireland": {
    "Leinster": ["Dublin", "Galway", "Kilkenny", "Wexford", "Drogheda"],
    "Munster": ["Cork", "Limerick", "Waterford", "Tralee"],
    "Connacht": ["Galway City", "Sligo", "Castlebar"],
    "Ulster": ["Derry", "Letterkenny", "Monaghan"],
  },
  "Sweden": {
    "Stockholm County": ["Stockholm", "Solna", "Sundbyberg", "Nacka"],
    "Västra Götaland": ["Gothenburg", "Borås", "Trollhättan"],
    "Skåne": ["Malmö", "Lund", "Helsingborg"],
    "Uppsala": ["Uppsala", "Enköping"],
    "Östergötland": ["Linköping", "Norrköping"],
  },
  "Denmark": {
    "Capital Region": ["Copenhagen", "Frederiksberg", "Helsingør"],
    "Central Jutland": ["Aarhus", "Viborg", "Herning"],
    "Southern Denmark": ["Odense", "Esbjerg", "Kolding"],
    "North Jutland": ["Aalborg", "Frederikshavn"],
  },
  "South Korea": {
    "Seoul": ["Seoul"],
    "Busan": ["Busan"],
    "Gyeonggi": ["Suwon", "Seongnam", "Bucheon", "Ansan"],
    "Incheon": ["Incheon City", "Namdong", "Bupyeong"],
    "Daegu": ["Daegu City"],
    "North Chungcheong": ["Cheongju", "Chungju"],
  },
  "Malaysia": {
    "Selangor": ["Shah Alam", "Petaling Jaya", "Subang Jaya", "Klang"],
    "Kuala Lumpur": ["Kuala Lumpur"],
    "Johor": ["Johor Bahru", "Batu Pahat", "Muar"],
    "Penang": ["George Town", "Butterworth"],
    "Sabah": ["Kota Kinabalu", "Sandakan"],
    "Sarawak": ["Kuching", "Miri", "Sibu"],
  },
  "Italy": {
    "Lazio": ["Rome", "Viterbo", "Frosinone"],
    "Lombardy": ["Milan", "Bergamo", "Brescia", "Pavia"],
    "Tuscany": ["Florence", "Siena", "Pisa", "Livorno"],
    "Veneto": ["Venice", "Padua", "Verona", "Treviso"],
    "Emilia-Romagna": ["Bologna", "Parma", "Modena", "Ferrara"],
    "Campania": ["Naples", "Salerno", "Caserta"],
    "Sicily": ["Palermo", "Catania", "Messina"],
  },
  "Spain": {
    "Community of Madrid": ["Madrid", "Alcalá de Henares", "Getafe", "Leganés"],
    "Catalonia": ["Barcelona", "Lleida", "Girona", "Tarragona"],
    "Andalusia": ["Seville", "Málaga", "Granada", "Córdoba"],
    "Community of Valencia": ["Valencia", "Alicante", "Castellón"],
    "Basque Country": ["Bilbao", "San Sebastián", "Vitoria-Gasteiz"],
    "Galicia": ["Santiago de Compostela", "Vigo", "A Coruña"],
  },
}

export const countryList = Object.keys(geoData).sort()

export function getStates(country: string): string[] {
  if (!country || !geoData[country]) return []
  return Object.keys(geoData[country]).sort()
}

export function getCities(country: string, state: string): string[] {
  if (!country || !state || !geoData[country] || !geoData[country][state]) return []
  return [...geoData[country][state]].sort()
}
